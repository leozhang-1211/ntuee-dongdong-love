// CL（女主角，含心願禮物與當面告白）、小岑／紫微聖人／黃昱翔（雙壞人防卡牆 AI）與友善客串 NPC
window.NTUEE_AI = (function () {
  const C = window.NTUEE_CONSTANTS;
  const P = window.NTUEE_PHYSICS;

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function say(actor, text, duration = 2.4) {
    actor.bubble = text;
    actor.bubbleTimer = duration;
  }

  function getVillainQuotes(xc, kind) {
    if (xc.variant === "yuxiang") {
      const map = {
        patrol: C.QUOTES.yuxiangPatrol,
        suspicious: C.QUOTES.yuxiangSuspicious,
        chase: C.QUOTES.yuxiangChase,
        lunge: C.QUOTES.yuxiangLunge,
        decoy: C.QUOTES.yuxiangDecoy,
        stun: C.QUOTES.yuxiangStun,
        pitch: C.QUOTES.yuxiangPitch,
      };
      return map[kind] || C.QUOTES.yuxiangChase;
    }
    const map = {
      patrol: C.QUOTES.xiaocenPatrol,
      suspicious: C.QUOTES.xiaocenSuspicious,
      chase: C.QUOTES.xiaocenChase,
      lunge: C.QUOTES.xiaocenLunge,
      decoy: C.QUOTES.xiaocenDecoy,
      stun: C.QUOTES.xiaocenStun,
      pitch: C.QUOTES.xiaocenPitch,
    };
    return map[kind] || C.QUOTES.xiaocenChase;
  }

  function updateStuckTracker(actor, dt, moving, isPatrol, waypoints) {
    if (actor.slideLock > 0) actor.slideLock = Math.max(0, actor.slideLock - dt);
    if (actor.unstuckTimer > 0) actor.unstuckTimer = Math.max(0, actor.unstuckTimer - dt);
    if (!moving) {
      actor.stuckCheckTimer = 0.4;
      actor.stuckAnchorX = actor.x;
      actor.stuckAnchorY = actor.y;
      return;
    }
    if (actor.stuckAnchorX === undefined) {
      actor.stuckAnchorX = actor.x;
      actor.stuckAnchorY = actor.y;
      actor.stuckCheckTimer = 0.42;
      actor.stuckCount = 0;
      return;
    }
    actor.stuckCheckTimer -= dt;
    if (actor.stuckCheckTimer <= 0) {
      const moved = P.dist(actor.x, actor.y, actor.stuckAnchorX, actor.stuckAnchorY);
      actor.stuckAnchorX = actor.x;
      actor.stuckAnchorY = actor.y;
      actor.stuckCheckTimer = 0.42;
      if (moved < 16) {
        actor.stuckCount = (actor.stuckCount || 0) + 1;
        actor.slideSign = actor.slideSign === -1 ? 1 : -1;
        actor.slideLock = 0.9;
        actor.unstuckTimer = 0.72;
        if (isPatrol && waypoints && waypoints.length && actor.stuckCount >= 2) {
          actor.wpIndex = (actor.wpIndex + 1 + Math.floor(Math.random() * 2)) % waypoints.length;
          actor.stuckCount = 0;
        }
      } else {
        actor.stuckCount = 0;
      }
    }
  }

  function updateCL(cl, dt, ctx) {
    const { dong, xiaocens, stage, isAttract, worldW, worldH, confessPhase } = ctx;
    if (cl.bubbleTimer > 0) cl.bubbleTimer = Math.max(0, cl.bubbleTimer - dt);
    if (cl.shyTimer > 0) cl.shyTimer = Math.max(0, cl.shyTimer - dt);
    if (cl.loveCooldown > 0) cl.loveCooldown = Math.max(0, cl.loveCooldown - dt);
    if (cl.pauseTimer > 0) cl.pauseTimer = Math.max(0, cl.pauseTimer - dt);
    if (cl.slideLock > 0) cl.slideLock = Math.max(0, cl.slideLock - dt);
    if (cl.unstuckTimer > 0) cl.unstuckTimer = Math.max(0, cl.unstuckTimer - dt);

    // 告白最終階段：CL 停在原地朝董董招手等待當面告白！
    if (confessPhase) {
      cl.vx = 0;
      cl.vy = 0;
      cl.angle = Math.atan2(dong.y - cl.y, dong.x - cl.x);
      cl.walkPhase += dt * 3.5;
      if (cl.bubbleTimer <= 0.1) {
        say(cl, pickRandom(C.QUOTES.clConfessReady), 2.5);
      }
      return;
    }

    const dDong = P.dist(cl.x, cl.y, dong.x, dong.y);
    let nearestXiao = null;
    let dXiao = Infinity;
    for (let i = 0; i < xiaocens.length; i++) {
      const dd = P.dist(cl.x, cl.y, xiaocens[i].x, xiaocens[i].y);
      if (dd < dXiao) {
        dXiao = dd;
        nearestXiao = xiaocens[i];
      }
    }

    if (!isAttract && dXiao < 145 && cl.bubbleTimer <= 0.1) {
      say(cl, "蛤～你們兩個不要在這包夾啦！", 1.8);
    }

    let moveX = 0;
    let moveY = 0;
    let speed = stage.clIdleSpeed;

    if (!isAttract && dDong < 185 && cl.loveCooldown <= 0 && dong.holdingGift) {
      const isWish = cl.wishGift && dong.holdingGift === cl.wishGift;
      if (isWish) {
        speed = stage.clIdleSpeed * 0.25;
        cl.angle = Math.atan2(dong.y - cl.y, dong.x - cl.x);
      }
      if (cl.bubbleTimer <= 0) {
        const wg = C.ITEMS[cl.wishGift];
        say(cl, isWish ? `對！就是${wg.icon}${wg.short}，快拿給我💖` : `不是這個啦～我想要${wg.icon}${wg.short}！`, 1.8);
      }
    } else if (cl.shyTimer > 0) {
      speed = stage.clShySpeed;
      const steer = P.steerAroundObstacles(cl, cl.escapeTarget.x, cl.escapeTarget.y, stage.obstacles, worldW, worldH);
      moveX = steer.x;
      moveY = steer.y;
      if (steer.distToTarget < 52) cl.shyTimer = 0;
    } else if (!isAttract && nearestXiao && dXiao < 135) {
      speed = stage.clShySpeed * 0.85;
      const away = P.normalize(cl.x - nearestXiao.x, cl.y - nearestXiao.y);
      const tx = P.clamp(cl.x + away.x * 220, 120, worldW - 120);
      const ty = P.clamp(cl.y + away.y * 220, 120, worldH - 120);
      const steer = P.steerAroundObstacles(cl, tx, ty, stage.obstacles, worldW, worldH);
      moveX = steer.x;
      moveY = steer.y;
    } else if (cl.pauseTimer <= 0) {
      const wp = stage.clWaypoints[cl.wpIndex % stage.clWaypoints.length];
      const steer = P.steerAroundObstacles(cl, wp.x, wp.y, stage.obstacles, worldW, worldH);
      if (steer.distToTarget < 42) {
        cl.wpIndex = (cl.wpIndex + 1 + Math.floor(Math.random() * 2)) % stage.clWaypoints.length;
        cl.pauseTimer = 1.0 + Math.random() * 1.2;
        if (Math.random() < 0.55 && cl.bubbleTimer <= 0) {
          say(cl, pickRandom(C.QUOTES.clIdle), 2.5);
        }
      } else {
        moveX = steer.x;
        moveY = steer.y;
      }
    }

    cl.vx = moveX * speed;
    cl.vy = moveY * speed;
    cl.x += cl.vx * dt;
    cl.y += cl.vy * dt;
    P.resolveObstacles(cl, stage.obstacles, worldW, worldH);
    updateStuckTracker(cl, dt, Math.hypot(moveX, moveY) > 0.2, cl.shyTimer <= 0, stage.clWaypoints);

    const spd = Math.hypot(cl.vx, cl.vy);
    if (spd > 8) {
      cl.angle = Math.atan2(cl.vy, cl.vx);
      cl.walkPhase += dt * (spd * 0.065);
    } else {
      cl.walkPhase += dt * 1.6;
    }
  }

  function updateXiaocen(xc, dt, ctx) {
    const {
      dong, stage, decoys, isAttract, sound,
      spawnParticles, addShake, addFloat, worldW, worldH,
      speedScale = 1.0, sightBonus = 0, lungeCdScale = 1.0,
      allowEnemyPitch = false, enemyPitchCd = 5.0, onEnemyPitch = null,
    } = ctx;

    if (xc.bubbleTimer > 0) xc.bubbleTimer = Math.max(0, xc.bubbleTimer - dt);
    if (xc.chatterTimer > 0) xc.chatterTimer = Math.max(0, xc.chatterTimer - dt);
    if (xc.lungeCooldown > 0) xc.lungeCooldown = Math.max(0, xc.lungeCooldown - dt);
    if (xc.pitchCooldown > 0) xc.pitchCooldown = Math.max(0, xc.pitchCooldown - dt);
    if (xc.slowTimer > 0) xc.slowTimer = Math.max(0, xc.slowTimer - dt);
    if (xc.stunImmuneTimer > 0) xc.stunImmuneTimer = Math.max(0, xc.stunImmuneTimer - dt);
    if (xc.nearMissCooldown > 0) xc.nearMissCooldown = Math.max(0, xc.nearMissCooldown - dt);

    const roleMult = xc.variant === "yuxiang" ? 1.05 : xc.isPhantom ? 0.96 : 1.0;
    const speedFactor = (xc.slowTimer > 0 ? 0.68 : 1.0) * speedScale * roleMult;
    const sightRange = C.XIAOCEN.sightRange + sightBonus;

    if (xc.state === "stun") {
      xc.stateTimer -= dt;
      xc.vx = 0;
      xc.vy = 0;
      xc.walkPhase += dt * 2.0;
      updateStuckTracker(xc, dt, false, false, stage.xiaocenWaypoints);
      if (xc.stateTimer <= 0) {
        xc.state = "patrol";
        xc.stateTimer = 0;
        xc.stunImmuneTimer = C.XIAOCEN.stunImmuneDuration;
      }
      return;
    }

    // 檢查「maj? 誘餌」
    let nearestDecoy = null;
    let bestDecoyDist = 340;
    for (let i = 0; i < decoys.length; i++) {
      const dc = decoys[i];
      if (!dc.active) continue;
      const d = P.dist(xc.x, xc.y, dc.x, dc.y);
      if (d < bestDecoyDist) {
        bestDecoyDist = d;
        nearestDecoy = dc;
      }
    }

    if (nearestDecoy && xc.state !== "lunge" && xc.state !== "lunge_prep") {
      if (xc.state !== "decoy") {
        xc.state = "decoy";
        xc.decoyTarget = nearestDecoy;
        xc.stateTimer = C.XIAOCEN.decoyDuration;
        say(xc, pickRandom(getVillainQuotes(xc, "decoy")), 2.3);
        sound.playDecoy();
      }
    }

    if (xc.state === "decoy") {
      const dc = xc.decoyTarget;
      if (!dc || !dc.active) {
        xc.state = "patrol";
        return;
      }
      const d = P.dist(xc.x, xc.y, dc.x, dc.y);
      if (d > 48) {
        const steer = P.steerAroundObstacles(xc, dc.x, dc.y, stage.obstacles, worldW, worldH);
        xc.vx = steer.x * stage.xiaocenChaseSpeed * 0.92 * speedFactor;
        xc.vy = steer.y * stage.xiaocenChaseSpeed * 0.92 * speedFactor;
        xc.x += xc.vx * dt;
        xc.y += xc.vy * dt;
        P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
        updateStuckTracker(xc, dt, true, false, stage.xiaocenWaypoints);
        xc.angle = Math.atan2(xc.vy, xc.vx);
        xc.walkPhase += dt * 11;
      } else {
        xc.vx = 0;
        xc.vy = 0;
        xc.stateTimer -= dt;
        xc.walkPhase += dt * 3;
        updateStuckTracker(xc, dt, false, false, stage.xiaocenWaypoints);
        if (xc.stateTimer <= 0) {
          dc.active = false;
          spawnParticles(dc.x, dc.y, "#94a3b8", 8, "spark");
          xc.state = "patrol";
          say(xc, xc.variant === "yuxiang" ? "切，繼續抓董！" : "甚麼，又流局", 1.8);
        }
      }
      return;
    }

    if (xc.state === "lunge_prep") {
      xc.vx = 0;
      xc.vy = 0;
      xc.stateTimer -= dt;
      updateStuckTracker(xc, dt, false, false, stage.xiaocenWaypoints);
      if (xc.stateTimer <= 0) {
        xc.state = "lunge";
        xc.stateTimer = C.XIAOCEN.lungeDuration;
        sound.playDash();
        spawnParticles(xc.x, xc.y, xc.variant === "yuxiang" ? "#f87171" : "#a855f7", 10, "dust");
      }
      return;
    }

    if (xc.state === "lunge") {
      const lSpd = C.XIAOCEN.lungeSpeed * Math.min(1.48, speedFactor);
      xc.vx = Math.cos(xc.lungeAngle) * lSpd;
      xc.vy = Math.sin(xc.lungeAngle) * lSpd;
      xc.x += xc.vx * dt;
      xc.y += xc.vy * dt;
      const bonked = P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
      xc.stateTimer -= dt;
      xc.walkPhase += dt * 20;
      spawnParticles(xc.x, xc.y, xc.variant === "yuxiang" ? "#fca5a5" : "#c084fc", 1, "spark");

      const baseCd = (stage.xiaocenLungeCooldown || C.XIAOCEN.lungeCooldownBase) * lungeCdScale * (xc.variant === "yuxiang" ? 0.92 : 1.0);
      if (bonked) {
        xc.state = "stun";
        xc.stateTimer = C.XIAOCEN.stunDuration;
        xc.lungeCooldown = Math.max(1.6, baseCd);
        xc.slideSign = xc.slideSign === -1 ? 1 : -1;
        addShake(8);
        addFloat(xc.x, xc.y - 42, "撞牆暈眩！", xc.variant === "yuxiang" ? "#dc2626" : "#a855f7");
        say(xc, pickRandom(getVillainQuotes(xc, "stun")), 1.6);
        sound.playStun();
        spawnParticles(xc.x, xc.y, "#fde047", 11, "star");
        return;
      }

      if (xc.stateTimer <= 0) {
        xc.state = "chase";
        xc.lungeCooldown = Math.max(1.6, baseCd);
      }
      return;
    }

    const dDong = P.dist(xc.x, xc.y, dong.x, dong.y);
    const angleToDong = Math.atan2(dong.y - xc.y, dong.x - xc.x);
    const inCone = dDong < sightRange && Math.abs(P.angleDiff(angleToDong, xc.angle)) < C.XIAOCEN.sightHalfAngle;
    const hearsDash = dong.dashTimer > 0 && dDong < C.XIAOCEN.hearDashRange;
    const canSee = !isAttract && (dDong < 145 || inCone || hearsDash) && P.hasLineOfSight(xc.x, xc.y, dong.x, dong.y, stage.obstacles);

    if (xc.state === "patrol") {
      if (canSee) {
        xc.state = "suspicious";
        xc.stateTimer = C.XIAOCEN.suspiciousDuration;
        xc.lastSeen = { x: dong.x, y: dong.y };
        xc.angle = angleToDong;
        say(xc, pickRandom(getVillainQuotes(xc, "suspicious")), 1.2);
        sound.playAlert();
      } else {
        // 小岑持續跟董董告白、黃昱翔持續喊「我姓岑」「嘿嘿」騷擾！
        if (!isAttract && (xc.chatterTimer || 0) <= 0 && xc.bubbleTimer <= 0) {
          xc.chatterTimer = xc.variant === "yuxiang" ? 3.2 + Math.random() * 1.1 : 3.6 + Math.random() * 1.3;
          say(xc, pickRandom(getVillainQuotes(xc, "patrol")), 2.4);
        }
        const wp = stage.xiaocenWaypoints[xc.wpIndex % stage.xiaocenWaypoints.length];
        const steer = P.steerAroundObstacles(xc, wp.x, wp.y, stage.obstacles, worldW, worldH);
        if (steer.distToTarget < 44) {
          xc.wpIndex = (xc.wpIndex + (xc.variant === "yuxiang" ? 2 : 1)) % stage.xiaocenWaypoints.length;
          if (!isAttract && Math.random() < 0.35 && xc.bubbleTimer <= 0) {
            say(xc, pickRandom(getVillainQuotes(xc, "patrol")), 2.2);
          }
        }
        const spd = stage.xiaocenPatrolSpeed * speedFactor;
        xc.vx = steer.x * spd;
        xc.vy = steer.y * spd;
        xc.x += xc.vx * dt;
        xc.y += xc.vy * dt;
        P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
        updateStuckTracker(xc, dt, true, true, stage.xiaocenWaypoints);
        if (Math.hypot(xc.vx, xc.vy) > 5) {
          xc.angle = Math.atan2(xc.vy, xc.vx);
          xc.walkPhase += dt * 7.8;
        }
      }
      return;
    }

    if (xc.state === "suspicious") {
      xc.vx = 0;
      xc.vy = 0;
      xc.angle = angleToDong;
      xc.stateTimer -= dt;
      updateStuckTracker(xc, dt, false, false, stage.xiaocenWaypoints);
      if (xc.stateTimer <= 0) {
        xc.state = "chase";
        xc.chaseMemory = 3.8;
        say(xc, pickRandom(getVillainQuotes(xc, "chase")), 1.9);
      }
      return;
    }

    if (xc.state === "chase") {
      if (!isAttract && (xc.chatterTimer || 0) <= 0 && xc.bubbleTimer <= 0) {
        xc.chatterTimer = xc.variant === "yuxiang" ? 2.5 + Math.random() * 0.9 : 2.9 + Math.random() * 1.0;
        say(xc, pickRandom(getVillainQuotes(xc, "chase")), 2.2);
      }
      if (canSee) {
        xc.lastSeen = { x: dong.x, y: dong.y };
        xc.chaseMemory = 3.8;
      } else {
        xc.chaseMemory -= dt;
      }

      if (
        stage.xiaocenLungeEnabled
        && xc.lungeCooldown <= 0
        && canSee
        && dDong > 130
        && dDong < 380
        && P.hasLineOfSight(xc.x, xc.y, dong.x, dong.y, stage.obstacles)
      ) {
        xc.state = "lunge_prep";
        xc.stateTimer = C.XIAOCEN.lungeTelegraph;
        xc.lungeAngle = angleToDong;
        xc.angle = angleToDong;
        say(xc, pickRandom(getVillainQuotes(xc, "lunge")), 0.9);
        sound.playLungeWarn();
        return;
      }

      if (
        allowEnemyPitch
        && onEnemyPitch
        && (xc.pitchCooldown || 0) <= 0
        && canSee
        && dDong > 155
        && dDong < 490
      ) {
        xc.pitchCooldown = enemyPitchCd * (0.85 + Math.random() * 0.3);
        say(xc, pickRandom(getVillainQuotes(xc, "pitch")), 1.3);
        onEnemyPitch(xc, angleToDong);
      }

      // 黃昱翔會預判董董跑動方向進行包夾！
      let tx = xc.lastSeen ? xc.lastSeen.x : dong.x;
      let ty = xc.lastSeen ? xc.lastSeen.y : dong.y;
      if (xc.variant === "yuxiang" && canSee) {
        tx = P.clamp(dong.x + dong.vx * 0.28, 80, worldW - 80);
        ty = P.clamp(dong.y + dong.vy * 0.28, 80, worldH - 80);
      }

      const steer = P.steerAroundObstacles(xc, tx, ty, stage.obstacles, worldW, worldH);
      const spd = stage.xiaocenChaseSpeed * speedFactor;
      xc.vx = steer.x * spd;
      xc.vy = steer.y * spd;
      xc.x += xc.vx * dt;
      xc.y += xc.vy * dt;
      P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
      updateStuckTracker(xc, dt, true, false, stage.xiaocenWaypoints);

      if (Math.hypot(xc.vx, xc.vy) > 5) {
        xc.angle = Math.atan2(xc.vy, xc.vx);
        xc.walkPhase += dt * 12.5;
      }

      if (xc.chaseMemory <= 0 && !canSee) {
        xc.state = "patrol";
        say(xc, xc.variant === "yuxiang" ? "先放你一馬，別鬆懈" : "Yeh，算你跑得快", 1.7);
      }
    }
  }

  // 友善／混沌客串 NPC（小元、小翔、小宇、駱奕、小邱）
  function updateNPC(npc, dt, ctx) {
    const { dong, xiaocens, npcs, stage, isAttract, worldW, worldH, sound, spawnParticles, addFloat, bumpScore, onXiaoQiuPitch } = ctx;
    const def = C.NPCS[npc.id];
    if (!def) return;

    if (npc.bubbleTimer > 0) npc.bubbleTimer = Math.max(0, npc.bubbleTimer - dt);
    if (npc.actionCd > 0) npc.actionCd = Math.max(0, npc.actionCd - dt);
    if (npc.pauseTimer > 0) npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);
    if (npc.bonkTimer > 0) npc.bonkTimer = Math.max(0, npc.bonkTimer - dt);
    if (npc.slideLock > 0) npc.slideLock = Math.max(0, npc.slideLock - dt);
    if (npc.unstuckTimer > 0) npc.unstuckTimer = Math.max(0, npc.unstuckTimer - dt);

    const speedMult = npc.bonkTimer > 0 ? 0.25 : 1.0;

    // 彩蛋：被叫去打麻將時，直接走去系 K 麻將桌就座！
    if (npc.mahjongSeat) {
      const seat = npc.mahjongSeat;
      const distSeat = P.dist(npc.x, npc.y, seat.x, seat.y);
      if (distSeat > 16) {
        const steer = P.steerAroundObstacles(npc, seat.x, seat.y, stage.obstacles, worldW, worldH);
        const spd = Math.max(125, def.speed * 1.6);
        npc.vx = steer.x * spd;
        npc.vy = steer.y * spd;
        npc.x += npc.vx * dt;
        npc.y += npc.vy * dt;
        P.resolveObstacles(npc, stage.obstacles, worldW, worldH);
        updateStuckTracker(npc, dt, true, false, stage.clWaypoints);
        npc.angle = Math.atan2(npc.vy, npc.vx);
        npc.walkPhase += dt * 9;
      } else {
        npc.vx = 0;
        npc.vy = 0;
        npc.angle = seat.angle;
        npc.walkPhase += dt * 3.5;
      }
      return;
    }

    if (npc.pauseTimer <= 0) {
      const wp = stage.clWaypoints[npc.wpIndex % stage.clWaypoints.length];
      const steer = P.steerAroundObstacles(npc, wp.x, wp.y, stage.obstacles, worldW, worldH);
      if (steer.distToTarget < 52) {
        npc.wpIndex = (npc.wpIndex + 1 + Math.floor(Math.random() * 2)) % stage.clWaypoints.length;
        npc.pauseTimer = 1.4 + Math.random() * 1.8;
        if (Math.random() < 0.4 && npc.bubbleTimer <= 0) {
          say(npc, pickRandom(def.quotes), 2.2);
        }
      } else {
        npc.vx = steer.x * def.speed * speedMult;
        npc.vy = steer.y * def.speed * speedMult;
        npc.x += npc.vx * dt;
        npc.y += npc.vy * dt;
        P.resolveObstacles(npc, stage.obstacles, worldW, worldH);
        updateStuckTracker(npc, dt, true, true, stage.clWaypoints);
        npc.angle = Math.atan2(npc.vy, npc.vx);
        npc.walkPhase += dt * 6.5 * speedMult;
      }
    }

    if (isAttract || npc.bonkTimer > 0) return;

    // 小邱：戴帽踢、一直亂打瓶蓋棒球，可能打到 NPC、董董或壞人！
    if (npc.id === "xiaoqiu") {
      if (npc.actionCd <= 0 && onXiaoQiuPitch) {
        npc.actionCd = def.cooldown * (0.82 + Math.random() * 0.4);
        const candidates = [];
        if (dong && P.dist(npc.x, npc.y, dong.x, dong.y) < 620) candidates.push(dong);
        for (let i = 0; i < (xiaocens || []).length; i++) {
          const xc = xiaocens[i];
          if (P.dist(npc.x, npc.y, xc.x, xc.y) < 620) candidates.push(xc);
        }
        for (let i = 0; i < (npcs || []).length; i++) {
          const other = npcs[i];
          if (other !== npc && P.dist(npc.x, npc.y, other.x, other.y) < 620) candidates.push(other);
        }
        let ang = Math.random() * Math.PI * 2;
        if (candidates.length) {
          const pick = candidates[Math.floor(Math.random() * candidates.length)];
          // 稍微加入隨機偏移，營造「亂打」的爆笑感
          ang = Math.atan2(pick.y - npc.y, pick.x - npc.x) + (Math.random() - 0.5) * 0.24;
        }
        npc.angle = ang;
        say(npc, pickRandom(def.quotes), 1.8);
        onXiaoQiuPitch(npc, ang);
      }
      return;
    }

    if (npc.actionCd > 0) return;

    const dDong = P.dist(npc.x, npc.y, dong.x, dong.y);
    if (dDong < 72) {
      npc.actionCd = def.cooldown;
      if (npc.id === "yuan") {
        dong.chickenTimer = Math.max(dong.chickenTimer, 2.8);
        say(npc, "有沒有人要吃好吃雞排？", 2.2);
        const pts = bumpScore(120);
        addFloat(npc.x, npc.y - 38, `🍗 小元請雞排加速！+${pts}`, "#0f766e");
        sound.playPickup(2);
      } else if (npc.id === "zixiang") {
        dong.decoys = Math.min(C.PLAYER.maxDecoys, dong.decoys + 1);
        say(npc, "maj?", 2.0);
        const pts = bumpScore(100);
        addFloat(npc.x, npc.y - 38, `🀄 小翔給誘餌 +1！+${pts}`, "#ea580c");
        sound.playPickup(2);
      } else if (npc.id === "haoyu") {
        dong.stamina = C.PLAYER.staminaMax;
        say(npc, "讓三追四！幫你留位子", 2.2);
        addFloat(npc.x, npc.y - 38, `⚡ 小宇幫回滿體力！`, "#0284c7");
        sound.playPickup(2);
      } else if (npc.id === "luoyi") {
        say(npc, "抓到現行犯！拍 reaction", 2.2);
        const pts = bumpScore(260);
        addFloat(npc.x, npc.y - 38, `📹 駱奕流量爆棚 +${pts}`, "#4f46e5");
        spawnParticles(npc.x, npc.y, "#fef08a", 12, "star");
        sound.playNearMiss();
      }
    }
  }

  return {
    say,
    updateCL,
    updateXiaocen,
    updateNPC,
    updateStuckTracker,
    pickRandom,
  };
})();
