// CL（女主角）、小岑／紫微聖人（壞人）與台大電機群組客串 NPC 狀態機 AI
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

  function updateCL(cl, dt, ctx) {
    const { dong, xiaocens, stage, isAttract, worldW, worldH } = ctx;
    if (cl.bubbleTimer > 0) cl.bubbleTimer = Math.max(0, cl.bubbleTimer - dt);
    if (cl.shyTimer > 0) cl.shyTimer = Math.max(0, cl.shyTimer - dt);
    if (cl.loveCooldown > 0) cl.loveCooldown = Math.max(0, cl.loveCooldown - dt);
    if (cl.pauseTimer > 0) cl.pauseTimer = Math.max(0, cl.pauseTimer - dt);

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
      say(cl, "蛤～不要在這裡壓面積啦！", 1.8);
    }

    let moveX = 0;
    let moveY = 0;
    let speed = stage.clIdleSpeed;

    if (!isAttract && dDong < 175 && cl.loveCooldown <= 0 && dong.holdingGift) {
      speed = stage.clIdleSpeed * 0.3;
      cl.angle = Math.atan2(dong.y - cl.y, dong.x - cl.x);
      if (cl.bubbleTimer <= 0) {
        say(cl, "欸？你手上拿什麼～", 1.6);
      }
    } else if (cl.shyTimer > 0) {
      speed = stage.clShySpeed;
      const steer = P.steerAroundObstacles(cl, cl.escapeTarget.x, cl.escapeTarget.y, stage.obstacles);
      moveX = steer.x;
      moveY = steer.y;
      if (steer.distToTarget < 52) {
        cl.shyTimer = 0;
      }
    } else if (!isAttract && nearestXiao && dXiao < 130) {
      speed = stage.clShySpeed * 0.85;
      const away = P.normalize(cl.x - nearestXiao.x, cl.y - nearestXiao.y);
      const tx = P.clamp(cl.x + away.x * 200, 120, worldW - 120);
      const ty = P.clamp(cl.y + away.y * 200, 120, worldH - 120);
      const steer = P.steerAroundObstacles(cl, tx, ty, stage.obstacles);
      moveX = steer.x;
      moveY = steer.y;
    } else if (cl.pauseTimer <= 0) {
      const wp = stage.clWaypoints[cl.wpIndex % stage.clWaypoints.length];
      const steer = P.steerAroundObstacles(cl, wp.x, wp.y, stage.obstacles);
      if (steer.distToTarget < 38) {
        cl.wpIndex = (cl.wpIndex + 1 + Math.floor(Math.random() * 2)) % stage.clWaypoints.length;
        cl.pauseTimer = 1.1 + Math.random() * 1.4;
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
      allowEnemyPitch = false, enemyPitchCd = 5.8, onEnemyPitch = null,
    } = ctx;

    if (xc.bubbleTimer > 0) xc.bubbleTimer = Math.max(0, xc.bubbleTimer - dt);
    if (xc.lungeCooldown > 0) xc.lungeCooldown = Math.max(0, xc.lungeCooldown - dt);
    if (xc.pitchCooldown > 0) xc.pitchCooldown = Math.max(0, xc.pitchCooldown - dt);
    if (xc.slowTimer > 0) xc.slowTimer = Math.max(0, xc.slowTimer - dt);
    if (xc.nearMissCooldown > 0) xc.nearMissCooldown = Math.max(0, xc.nearMissCooldown - dt);

    const speedFactor = (xc.slowTimer > 0 ? 0.62 : 1.0) * speedScale * (xc.isPhantom ? 0.94 : 1.0);
    const sightRange = C.XIAOCEN.sightRange + sightBonus;

    if (xc.state === "stun") {
      xc.stateTimer -= dt;
      xc.vx = 0;
      xc.vy = 0;
      xc.walkPhase += dt * 2.0;
      if (xc.stateTimer <= 0) {
        xc.state = "patrol";
        xc.stateTimer = 0;
      }
      return;
    }

    // 檢查「麻將桌／考古題」誘餌
    let nearestDecoy = null;
    let bestDecoyDist = 380;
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
        say(xc, pickRandom(C.QUOTES.xiaocenDecoy), 2.8);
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
        const steer = P.steerAroundObstacles(xc, dc.x, dc.y, stage.obstacles);
        xc.vx = steer.x * stage.xiaocenChaseSpeed * 0.9 * speedFactor;
        xc.vy = steer.y * stage.xiaocenChaseSpeed * 0.9 * speedFactor;
        xc.x += xc.vx * dt;
        xc.y += xc.vy * dt;
        P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
        xc.angle = Math.atan2(xc.vy, xc.vx);
        xc.walkPhase += dt * 11;
      } else {
        xc.vx = 0;
        xc.vy = 0;
        xc.stateTimer -= dt;
        xc.walkPhase += dt * 3;
        if (xc.stateTimer <= 0) {
          dc.active = false;
          spawnParticles(dc.x, dc.y, "#94a3b8", 8, "spark");
          xc.state = "patrol";
          say(xc, "甚麼，又流局", 2.0);
        }
      }
      return;
    }

    if (xc.state === "lunge_prep") {
      xc.vx = 0;
      xc.vy = 0;
      xc.stateTimer -= dt;
      if (xc.stateTimer <= 0) {
        xc.state = "lunge";
        xc.stateTimer = C.XIAOCEN.lungeDuration;
        sound.playDash();
        spawnParticles(xc.x, xc.y, "#a855f7", 10, "dust");
      }
      return;
    }

    if (xc.state === "lunge") {
      const lSpd = C.XIAOCEN.lungeSpeed * Math.min(1.42, speedFactor);
      xc.vx = Math.cos(xc.lungeAngle) * lSpd;
      xc.vy = Math.sin(xc.lungeAngle) * lSpd;
      xc.x += xc.vx * dt;
      xc.y += xc.vy * dt;
      const bonked = P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
      xc.stateTimer -= dt;
      xc.walkPhase += dt * 20;
      spawnParticles(xc.x, xc.y, "#c084fc", 1, "spark");

      const baseCd = (stage.xiaocenLungeCooldown || C.XIAOCEN.lungeCooldownBase) * lungeCdScale;
      if (bonked) {
        xc.state = "stun";
        xc.stateTimer = C.XIAOCEN.stunDuration;
        xc.lungeCooldown = Math.max(1.8, baseCd);
        addShake(9);
        addFloat(xc.x, xc.y - 42, "撞牆暈眩！", "#a855f7");
        say(xc, pickRandom(C.QUOTES.xiaocenStun), 1.8);
        sound.playStun();
        spawnParticles(xc.x, xc.y, "#fde047", 12, "star");
        return;
      }

      if (xc.stateTimer <= 0) {
        xc.state = "chase";
        xc.lungeCooldown = Math.max(1.8, baseCd);
      }
      return;
    }

    const dDong = P.dist(xc.x, xc.y, dong.x, dong.y);
    const angleToDong = Math.atan2(dong.y - xc.y, dong.x - xc.x);
    const inCone = dDong < sightRange && Math.abs(P.angleDiff(angleToDong, xc.angle)) < C.XIAOCEN.sightHalfAngle;
    const hearsDash = dong.dashTimer > 0 && dDong < C.XIAOCEN.hearDashRange;
    const canSee = !isAttract && (dDong < 120 || inCone || hearsDash) && P.hasLineOfSight(xc.x, xc.y, dong.x, dong.y, stage.obstacles);

    if (xc.state === "patrol") {
      if (canSee) {
        xc.state = "suspicious";
        xc.stateTimer = C.XIAOCEN.suspiciousDuration;
        xc.lastSeen = { x: dong.x, y: dong.y };
        xc.angle = angleToDong;
        say(xc, pickRandom(C.QUOTES.xiaocenSuspicious), 1.0);
        sound.playAlert();
      } else {
        const wp = stage.xiaocenWaypoints[xc.wpIndex % stage.xiaocenWaypoints.length];
        const steer = P.steerAroundObstacles(xc, wp.x, wp.y, stage.obstacles);
        if (steer.distToTarget < 34) {
          xc.wpIndex = (xc.wpIndex + 1) % stage.xiaocenWaypoints.length;
          if (!isAttract && Math.random() < 0.35 && xc.bubbleTimer <= 0) {
            say(xc, pickRandom(C.QUOTES.xiaocenPatrol), 2.3);
          }
        }
        const spd = stage.xiaocenPatrolSpeed * speedFactor;
        xc.vx = steer.x * spd;
        xc.vy = steer.y * spd;
        xc.x += xc.vx * dt;
        xc.y += xc.vy * dt;
        P.resolveObstacles(xc, stage.obstacles, worldW, worldH);
        if (Math.hypot(xc.vx, xc.vy) > 5) {
          xc.angle = Math.atan2(xc.vy, xc.vx);
          xc.walkPhase += dt * 7.5;
        }
      }
      return;
    }

    if (xc.state === "suspicious") {
      xc.vx = 0;
      xc.vy = 0;
      xc.angle = angleToDong;
      xc.stateTimer -= dt;
      if (xc.stateTimer <= 0) {
        xc.state = "chase";
        xc.chaseMemory = 3.2;
        say(xc, pickRandom(C.QUOTES.xiaocenChase), 2.0);
      }
      return;
    }

    if (xc.state === "chase") {
      if (canSee) {
        xc.lastSeen = { x: dong.x, y: dong.y };
        xc.chaseMemory = 3.2;
      } else {
        xc.chaseMemory -= dt;
      }

      if (
        stage.xiaocenLungeEnabled
        && xc.lungeCooldown <= 0
        && canSee
        && dDong > 135
        && dDong < 360
        && P.hasLineOfSight(xc.x, xc.y, dong.x, dong.y, stage.obstacles)
      ) {
        xc.state = "lunge_prep";
        xc.stateTimer = C.XIAOCEN.lungeTelegraph;
        xc.lungeAngle = angleToDong;
        xc.angle = angleToDong;
        say(xc, pickRandom(C.QUOTES.xiaocenLunge), 1.0);
        sound.playLungeWarn();
        return;
      }

      // 高難度／無限波數：小岑投出可揮棒反擊的「maj? 麻將干擾球」
      if (
        allowEnemyPitch
        && onEnemyPitch
        && (xc.pitchCooldown || 0) <= 0
        && canSee
        && dDong > 165
        && dDong < 470
      ) {
        xc.pitchCooldown = enemyPitchCd * (0.85 + Math.random() * 0.3);
        say(xc, pickRandom(C.QUOTES.xiaocenPitch), 1.4);
        onEnemyPitch(xc, angleToDong);
      }

      const tx = xc.lastSeen ? xc.lastSeen.x : dong.x;
      const ty = xc.lastSeen ? xc.lastSeen.y : dong.y;
      const steer = P.steerAroundObstacles(xc, tx, ty, stage.obstacles);
      const spd = stage.xiaocenChaseSpeed * speedFactor;
      xc.vx = steer.x * spd;
      xc.vy = steer.y * spd;
      xc.x += xc.vx * dt;
      xc.y += xc.vy * dt;
      P.resolveObstacles(xc, stage.obstacles, worldW, worldH);

      if (Math.hypot(xc.vx, xc.vy) > 5) {
        xc.angle = Math.atan2(xc.vy, xc.vx);
        xc.walkPhase += dt * 12;
      }

      if (xc.chaseMemory <= 0 && !canSee) {
        xc.state = "patrol";
        say(xc, "Yeh，算你跑得快", 1.8);
      }
    }
  }

  // 台大電機群組客串 NPC（巡邏互動＋黃昱翔剋小岑！）
  function updateNPC(npc, dt, ctx) {
    const { dong, xiaocens, stage, isAttract, worldW, worldH, sound, spawnParticles, addFloat, bumpScore } = ctx;
    const def = C.NPCS[npc.id];
    if (!def) return;

    if (npc.bubbleTimer > 0) npc.bubbleTimer = Math.max(0, npc.bubbleTimer - dt);
    if (npc.actionCd > 0) npc.actionCd = Math.max(0, npc.actionCd - dt);
    if (npc.pauseTimer > 0) npc.pauseTimer = Math.max(0, npc.pauseTimer - dt);

    // 自由漫步於校園景點
    if (npc.pauseTimer <= 0) {
      const wp = stage.clWaypoints[npc.wpIndex % stage.clWaypoints.length];
      const steer = P.steerAroundObstacles(npc, wp.x, wp.y, stage.obstacles);
      if (steer.distToTarget < 52) {
        npc.wpIndex = (npc.wpIndex + 1 + Math.floor(Math.random() * 2)) % stage.clWaypoints.length;
        npc.pauseTimer = 1.6 + Math.random() * 2.0;
        if (Math.random() < 0.4 && npc.bubbleTimer <= 0) {
          say(npc, pickRandom(def.quotes), 2.2);
        }
      } else {
        npc.vx = steer.x * def.speed;
        npc.vy = steer.y * def.speed;
        npc.x += npc.vx * dt;
        npc.y += npc.vy * dt;
        P.resolveObstacles(npc, stage.obstacles, worldW, worldH);
        npc.angle = Math.atan2(npc.vy, npc.vx);
        npc.walkPhase += dt * 6.5;
      }
    }

    if (isAttract || npc.actionCd > 0) return;

    // 黃昱翔專屬絕招：「你姓岑！」直接定住小岑 2.2 秒！
    if (npc.id === "yuxiang") {
      for (let i = 0; i < xiaocens.length; i++) {
        const xc = xiaocens[i];
        if (xc.state !== "stun" && P.dist(npc.x, npc.y, xc.x, xc.y) < 120) {
          xc.state = "stun";
          xc.stateTimer = 2.2;
          npc.actionCd = def.cooldown;
          say(npc, "你姓岑", 2.2);
          say(xc, "甚麼…", 1.8);
          const pts = bumpScore(220);
          addFloat(xc.x, xc.y - 46, `黃昱翔神救援！+${pts}`, "#b91c1c");
          sound.playStun();
          spawnParticles(xc.x, xc.y, "#fca5a5", 14, "star");
          return;
        }
      }
    }

    // 董董經過其他隊友 NPC 旁邊觸發助攻對話與小補給！
    const dDong = P.dist(npc.x, npc.y, dong.x, dong.y);
    if (dDong < 72) {
      npc.actionCd = def.cooldown;
      if (npc.id === "yuan") {
        dong.chickenTimer = Math.max(dong.chickenTimer, 2.8);
        say(npc, "有沒有人要吃好吃雞排？", 2.2);
        const pts = bumpScore(120);
        addFloat(npc.x, npc.y - 38, `🍗 元請雞排加速！+${pts}`, "#0f766e");
        sound.playPickup(2);
      } else if (npc.id === "zixiang") {
        dong.decoys = Math.min(C.PLAYER.maxDecoys, dong.decoys + 1);
        say(npc, "maj?", 2.0);
        const pts = bumpScore(100);
        addFloat(npc.x, npc.y - 38, `🀄 子翔給誘餌 +1！+${pts}`, "#ea580c");
        sound.playPickup(2);
      } else if (npc.id === "haoyu") {
        dong.stamina = C.PLAYER.staminaMax;
        say(npc, "讓三追四！幫你留位子", 2.2);
        addFloat(npc.x, npc.y - 38, `⚡ 皓宇幫回滿體力！`, "#0284c7");
        sound.playPickup(2);
      } else if (npc.id === "luoyi") {
        say(npc, "抓到現行犯！拍 reaction", 2.2);
        const pts = bumpScore(260);
        addFloat(npc.x, npc.y - 38, `📹 流量爆棚 +${pts}`, "#4f46e5");
        spawnParticles(npc.x, npc.y, "#fef08a", 12, "star");
        sound.playNearMiss();
      } else if (npc.id === "yuxiang") {
        say(npc, "庭維順起來，冠逸自然來", 2.2);
        dong.stamina = Math.min(C.PLAYER.staminaMax, dong.stamina + 40);
        addFloat(npc.x, npc.y - 38, `✨ 順起來！`, "#b91c1c");
        sound.playPickup(1);
      }
    }
  }

  return {
    say,
    updateCL,
    updateXiaocen,
    updateNPC,
    pickRandom,
  };
})();
