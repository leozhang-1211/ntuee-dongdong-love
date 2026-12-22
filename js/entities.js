// 幾何碰撞、動態邊界、牆面滑行、視線遮擋與 AI 閃障工具函式
window.NTUEE_PHYSICS = (function () {
  const { WORLD_W, WORLD_H, WALL_MARGIN } = window.NTUEE_CONSTANTS;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function normalize(x, y) {
    const len = Math.hypot(x, y);
    if (len < 1e-6) return { x: 0, y: 0, len: 0 };
    return { x: x / len, y: y / len, len };
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function resolveWorldBounds(entity, worldW = WORLD_W, worldH = WORLD_H) {
    const minX = WALL_MARGIN + entity.radius;
    const maxX = worldW - WALL_MARGIN - entity.radius;
    const minY = WALL_MARGIN + entity.radius;
    const maxY = worldH - WALL_MARGIN - entity.radius;
    let hit = false;
    if (entity.x < minX) { entity.x = minX; hit = true; }
    if (entity.x > maxX) { entity.x = maxX; hit = true; }
    if (entity.y < minY) { entity.y = minY; hit = true; }
    if (entity.y > maxY) { entity.y = maxY; hit = true; }
    return hit;
  }

  function resolveCircleRect(entity, rect) {
    const cx = clamp(entity.x, rect.x, rect.x + rect.w);
    const cy = clamp(entity.y, rect.y, rect.y + rect.h);
    const dx = entity.x - cx;
    const dy = entity.y - cy;
    const dSq = dx * dx + dy * dy;
    const r = entity.radius;
    if (dSq >= r * r) return false;

    if (dSq > 1e-5) {
      const d = Math.sqrt(dSq);
      const push = r - d;
      entity.x += (dx / d) * push;
      entity.y += (dy / d) * push;
    } else {
      const left = entity.x - rect.x;
      const right = rect.x + rect.w - entity.x;
      const top = entity.y - rect.y;
      const bottom = rect.y + rect.h - entity.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) entity.x = rect.x - r;
      else if (m === right) entity.x = rect.x + rect.w + r;
      else if (m === top) entity.y = rect.y - r;
      else entity.y = rect.y + rect.h + r;
    }
    return true;
  }

  function resolveObstacles(entity, obstacles, worldW = WORLD_W, worldH = WORLD_H) {
    let collided = false;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obstacles.length; i++) {
        if (resolveCircleRect(entity, obstacles[i])) collided = true;
      }
      if (resolveWorldBounds(entity, worldW, worldH)) collided = true;
    }
    return collided;
  }

  function segmentIntersectsRect(x1, y1, x2, y2, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;
    const checks = [
      [-dx, x1 - r.x],
      [dx, r.x + r.w - x1],
      [-dy, y1 - r.y],
      [dy, r.y + r.h - y1],
    ];
    for (let i = 0; i < 4; i++) {
      const p = checks[i][0];
      const q = checks[i][1];
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return false;
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return true;
  }

  function hasLineOfSight(ax, ay, bx, by, obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.type === "lake" || ob.type === "fountain") continue;
      if (segmentIntersectsRect(ax, ay, bx, by, ob)) return false;
    }
    return true;
  }

  function isPointClear(x, y, radius, obstacles, worldW, worldH) {
    if (
      x < WALL_MARGIN + radius
      || x > worldW - WALL_MARGIN - radius
      || y < WALL_MARGIN + radius
      || y > worldH - WALL_MARGIN - radius
    ) {
      return false;
    }
    for (let i = 0; i < obstacles.length; i++) {
      const r = obstacles[i];
      const cx = clamp(x, r.x, r.x + r.w);
      const cy = clamp(y, r.y, r.y + r.h);
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < radius * radius) return false;
    }
    return true;
  }

  function rayClearance(x, y, ang, distLen, radius, obstacles, worldW, worldH) {
    // 沿射線取 3 個採樣點評估可通行深度，避免壞人貼牆抖動或卡死在建築角落
    const steps = [0.35, 0.68, 1.0];
    let clearScore = 0;
    for (let i = 0; i < steps.length; i++) {
      const px = x + Math.cos(ang) * distLen * steps[i];
      const py = y + Math.sin(ang) * distLen * steps[i];
      if (!isPointClear(px, py, radius + 4, obstacles, worldW, worldH)) break;
      clearScore += 1;
    }
    return clearScore / steps.length;
  }

  function steerAroundObstacles(entity, targetX, targetY, obstacles, worldW = WORLD_W, worldH = WORLD_H) {
    const desired = normalize(targetX - entity.x, targetY - entity.y);
    if (desired.len < 1e-4) {
      return { x: 0, y: 0, distToTarget: 0 };
    }

    const baseAng = Math.atan2(desired.y, desired.x);
    const probeDist = Math.min(115, Math.max(68, desired.len));
    const directClear = rayClearance(entity.x, entity.y, baseAng, probeDist, entity.radius, obstacles, worldW, worldH);

    // 若正前方完全暢通，直接高效前進（減少無意義繞圈）
    if (directClear >= 0.99 && !entity.unstuckTimer) {
      return { x: desired.x, y: desired.y, distToTarget: desired.len };
    }

    // 固定 slideSign 記憶，避免在矩形建築正中央左右搖擺卡牆
    const prefSign = entity.slideSign === -1 ? -1 : 1;
    const offsets = [0, 0.5, -0.5, 0.95, -0.95, 1.45, -1.45, 2.05, -2.05, 2.75, -2.75];
    let bestAng = baseAng;
    let bestScore = -999;

    for (let i = 0; i < offsets.length; i++) {
      const off = offsets[i];
      const ang = baseAng + off;
      const clear = rayClearance(entity.x, entity.y, ang, 108, entity.radius, obstacles, worldW, worldH);
      const progress = Math.cos(off);
      const sameSideBonus = off === 0 ? 0.08 : (Math.sign(off) === prefSign ? 0.24 : -0.05);
      const unstuckBonus = entity.unstuckTimer > 0 && Math.abs(off) >= 0.9 && Math.abs(off) <= 2.1 ? 0.35 : 0;
      const score = clear * 2.2 + progress * 0.95 + sameSideBonus + unstuckBonus;
      if (score > bestScore) {
        bestScore = score;
        bestAng = ang;
      }
    }

    const chosenOff = angleDiff(bestAng, baseAng);
    if (Math.abs(chosenOff) > 0.25 && (!entity.slideLock || entity.slideLock <= 0)) {
      entity.slideSign = chosenOff >= 0 ? 1 : -1;
      entity.slideLock = 0.7;
    }

    let sx = Math.cos(bestAng);
    let sy = Math.sin(bestAng);

    // 額外微距防貼牆斥力
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const pad = entity.radius + 20;
      const cx = clamp(entity.x, ob.x, ob.x + ob.w);
      const cy = clamp(entity.y, ob.y, ob.y + ob.h);
      const vx = entity.x - cx;
      const vy = entity.y - cy;
      const d = Math.hypot(vx, vy);
      if (d < pad && d > 1e-4) {
        const push = (pad - d) / pad;
        sx += (vx / d) * push * 0.95;
        sy += (vy / d) * push * 0.95;
      }
    }

    const out = normalize(sx, sy);
    return { x: out.x, y: out.y, distToTarget: desired.len };
  }

  return {
    clamp,
    dist,
    normalize,
    angleDiff,
    resolveWorldBounds,
    resolveObstacles,
    hasLineOfSight,
    steerAroundObstacles,
  };
})();
