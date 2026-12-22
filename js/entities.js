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

  function steerAroundObstacles(entity, targetX, targetY, obstacles) {
    const desired = normalize(targetX - entity.x, targetY - entity.y);
    let sx = desired.x;
    let sy = desired.y;

    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      const pad = entity.radius + 36;
      const cx = clamp(entity.x, ob.x, ob.x + ob.w);
      const cy = clamp(entity.y, ob.y, ob.y + ob.h);
      const vx = entity.x - cx;
      const vy = entity.y - cy;
      const d = Math.hypot(vx, vy);
      if (d < pad && d > 1e-4) {
        const strength = (pad - d) / pad;
        const nx = vx / d;
        const ny = vy / d;
        sx += nx * strength * 1.45;
        sy += ny * strength * 1.45;
        const tx = -ny;
        const ty = nx;
        const dot = tx * desired.x + ty * desired.y;
        const sign = dot >= 0 ? 1 : -1;
        sx += tx * sign * strength * 0.9;
        sy += ty * sign * strength * 0.9;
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
