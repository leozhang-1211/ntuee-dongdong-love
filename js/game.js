// 《董董追愛大作戰》v3：難度選擇、手機流暢優化、瓶蓋棒球（三球種＋跑壘＋Jerry櫃子＋揮棒反擊）與雙模式
(function () {
  const C = window.NTUEE_CONSTANTS;
  const STAGES = window.NTUEE_STAGES;
  const ENDLESS_MAP = window.NTUEE_ENDLESS_MAP;
  const P = window.NTUEE_PHYSICS;
  const AI = window.NTUEE_AI;
  const R = window.NTUEE_RENDERER;

  const STORAGE_KEY = "ntuee_love_chase_board_v1";
  const DIFF_KEY = "ntuee_love_chase_diff_v1";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const sound = new window.SoundEngine();

  // DOM 參考
  const elHud = document.getElementById("hud");
  const elHp = document.getElementById("hud-hp");
  const elStage = document.getElementById("hud-stage");
  const elDiffPill = document.getElementById("hud-diff");
  const elWavePill = document.getElementById("hud-wave-pill");
  const elScore = document.getElementById("hud-score");
  const elCombo = document.getElementById("hud-combo");
  const elAffLabel = document.getElementById("hud-affection-label");
  const elAffPct = document.getElementById("hud-affection-pct");
  const elAffFill = document.getElementById("hud-affection-fill");
  const elGiftPill = document.getElementById("hud-gift");
  const elGiftIcon = document.getElementById("hud-gift-icon");
  const elGiftName = document.getElementById("hud-gift-name");
  const elStrikeouts = document.getElementById("hud-strikeouts");
  const elNextBase = document.getElementById("hud-next-base");
  const elStaminaFill = document.getElementById("hud-stamina-fill");
  const elDecoys = document.getElementById("hud-decoys");
  const elDecoyBtn = document.getElementById("btn-decoy-hud");
  const elCaps = document.getElementById("hud-caps");
  const elCapLabel = document.getElementById("hud-cap-label");
  const elCapBtn = document.getElementById("btn-cap-hud");
  const elBuffSpeed = document.getElementById("hud-buff-speed");
  const elBuffShield = document.getElementById("hud-buff-shield");

  // 手機專屬精簡列與觸控鈕
  const elMobileBar = document.getElementById("mobile-status-bar");
  const elMobileStamina = document.getElementById("mobile-stamina-fill");
  const elMobileSpeed = document.getElementById("mobile-buff-speed");
  const elMobileShield = document.getElementById("mobile-buff-shield");
  const elMobileCapType = document.getElementById("mobile-cap-type");
  const elTouch = document.getElementById("touch-controls");
  const elTouchCap = document.getElementById("touch-cap");
  const elTouchCapCount = document.getElementById("touch-cap-count");
  const elTouchCapIcon = document.getElementById("touch-cap-icon");
  const elTouchCapText = document.getElementById("touch-cap-text");
  const elTouchDecoyCount = document.getElementById("touch-decoy-count");

  const elStoryPicker = document.getElementById("story-stage-picker");
  const elEndlessInfo = document.getElementById("endless-info-box");

  const scrTitle = document.getElementById("screen-title");
  const scrInter = document.getElementById("screen-intermission");
  const scrPause = document.getElementById("screen-pause");
  const scrBoard = document.getElementById("screen-leaderboard");
  const scrEnd = document.getElementById("screen-ending");

  const isTouchDevice = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  const isCoarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  const isMobile = isTouchDevice || isCoarsePointer;

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let selectedMode = "story"; // "story" | "endless"
  let selectedDiff = loadSavedDiff();
  let selectedStartStage = 0;
  let prevOverlayBeforeBoard = scrTitle;
  let lastRunRecord = null;
  let enemyIdCounter = 1;

  const state = {
    mode: "title", // title / playing / paused / intermission / victory / defeat
    gameMode: "story",
    difficulty: selectedDiff,
    isMobile,
    stageIndex: 0,
    stage: STAGES[0],
    worldW: C.WORLD_W,
    worldH: C.WORLD_H,
    maxHp: C.PLAYER.maxHp,
    wave: 1,
    speedScale: 1.0,
    sightBonus: 0,
    lungeCdScale: 1.0,
    waveBannerText: "",
    waveBannerTimer: 0,
    time: 0,
    runTime: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    affection: 0,
    giftsDelivered: 0,
    nearMisses: 0,
    hitsTaken: 0,
    strikeouts: 0,
    hitStreak: 0,
    hitStreakTimer: 0,
    homeRuns: 0,
    nextBaseIndex: 0,
    lockerCd: 0,
    shake: 0,
    hitstop: 0,
    cam: { x: C.WORLD_W / 2, y: C.WORLD_H / 2, scale: 1 },
    dong: null,
    cl: null,
    xiaocens: [],
    npcs: [],
    items: [],
    decoys: [],
    projectiles: [],
    enemyProjectiles: [],
    particles: [],
    floats: [],
    itemRespawnTimer: 0,
    petalTimer: 0,
  };

  // 輸入狀態
  const keys = new Set();
  const touchVec = { x: 0, y: 0 };
  let dashQueued = false;
  let decoyQueued = false;
  let capQueued = false;
  let capManualAngle = null;

  function loadSavedDiff() {
    try {
      const saved = localStorage.getItem(DIFF_KEY);
      if (saved && C.DIFFICULTIES[saved]) return saved;
    } catch (_) {
      // ignore storage failure
    }
    return "normal";
  }

  function saveDiff(diff) {
    try {
      localStorage.setItem(DIFF_KEY, diff);
    } catch (_) {
      // ignore storage failure
    }
  }

  function getDiff() {
    return C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
  }

  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    // 手機上限 1.5 DPR，維持畫面俐落同時大幅減輕 GPU 負載
    const maxDpr = isMobile ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  function addCap(d, capType = "straight") {
    if (!d) return false;
    if (d.capQueue.length < C.PLAYER.maxCaps) {
      d.capQueue.push(capType);
    } else if (capType !== "straight") {
      // 滿袋時自動替換一顆普通直球，絕不浪費曲球／全壘打金蓋！
      const plainIdx = d.capQueue.indexOf("straight");
      if (plainIdx >= 0) {
        d.capQueue.splice(plainIdx, 1);
        d.capQueue.push(capType);
      } else {
        d.capQueue[d.capQueue.length - 1] = capType;
      }
    } else {
      return false;
    }
    d.caps = d.capQueue.length;
    return true;
  }

  function nextCapType(d) {
    if (!d || !d.capQueue.length) return "straight";
    return d.capQueue[d.capQueue.length - 1];
  }

  function makeXiaocen(x, y, isPhantom = false) {
    return {
      uid: enemyIdCounter++,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: C.XIAOCEN.radius,
      angle: Math.PI / 2,
      walkPhase: 0,
      wpIndex: Math.floor(Math.random() * Math.max(1, state.stage.xiaocenWaypoints.length)),
      state: "patrol",
      stateTimer: 0,
      lastSeen: null,
      chaseMemory: 0,
      lungeAngle: 0,
      lungeCooldown: 2.0,
      pitchCooldown: 2.4 + Math.random() * 1.4,
      slowTimer: 0,
      nearMissCooldown: 0,
      decoyTarget: null,
      isPhantom,
      bubble: "",
      bubbleTimer: 0,
    };
  }

  function createActors(stage) {
    const diff = getDiff();
    const d = {
      x: stage.spawns.dong.x,
      y: stage.spawns.dong.y,
      vx: 0,
      vy: 0,
      radius: C.PLAYER.radius,
      angle: 0,
      walkPhase: 0,
      hp: diff.hp,
      stamina: C.PLAYER.staminaMax,
      dashTimer: 0,
      dashDir: { x: 1, y: 0 },
      invulnTimer: 0,
      coffeeTimer: 0,
      chickenTimer: 0,
      baseBurstTimer: 0,
      swingTimer: 0,
      swingCd: 0,
      shield: false,
      holdingGift: null,
      decoys: C.PLAYER.startDecoys,
      decoyCd: 0,
      capQueue: [],
      caps: 0,
      capCd: 0,
      bubble: "",
      bubbleTimer: 0,
    };
    for (let i = 0; i < C.PLAYER.startCaps; i++) addCap(d, "straight");

    const cl = {
      x: stage.spawns.cl.x,
      y: stage.spawns.cl.y,
      vx: 0,
      vy: 0,
      radius: C.CL.radius,
      angle: Math.PI,
      walkPhase: 0,
      wpIndex: 0,
      pauseTimer: 0.6,
      shyTimer: 0,
      escapeTarget: { x: stage.spawns.cl.x, y: stage.spawns.cl.y },
      loveCooldown: 0,
      bubble: "",
      bubbleTimer: 0,
    };
    const xc = makeXiaocen(stage.spawns.xiaocen.x, stage.spawns.xiaocen.y, false);
    xc.wpIndex = 0;

    const npcs = (stage.cameos || []).map((cm, idx) => ({
      id: cm.id,
      x: cm.x,
      y: cm.y,
      vx: 0,
      vy: 0,
      radius: 19,
      angle: 0,
      walkPhase: 0,
      wpIndex: idx % Math.max(1, stage.clWaypoints.length),
      pauseTimer: 0.8 + idx * 0.4,
      actionCd: 0,
      bubble: "",
      bubbleTimer: 0,
    }));

    return { d, cl, xc, npcs };
  }

  function pickItemType() {
    const pool = [];
    for (const key of Object.keys(C.ITEMS)) {
      const def = C.ITEMS[key];
      if (key === "cap_gold" && state.gameMode === "story" && state.stageIndex === 0) continue;
      for (let i = 0; i < def.respawnWeight; i++) pool.push(key);
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function spawnItem(forceType = null) {
    const spots = state.stage.itemSpots;
    const candidates = spots.filter((sp) => {
      const busy = state.items.some((it) => P.dist(it.x, it.y, sp.x, sp.y) < 62);
      const nearDong = state.dong && P.dist(sp.x, sp.y, state.dong.x, state.dong.y) < 92;
      return !busy && !nearDong;
    });
    const list = candidates.length ? candidates : spots;
    const sp = list[Math.floor(Math.random() * list.length)];
    const type = forceType || pickItemType();
    state.items.push({
      x: sp.x,
      y: sp.y,
      type,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function spawnParticles(x, y, color, count = 8, kind = "dot") {
    const cap = state.isMobile ? 64 : 135;
    if (state.particles.length >= cap) return;
    const n = state.isMobile ? Math.max(2, Math.round(count * 0.65)) : count;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = kind === "heart" ? 45 + Math.random() * 85 : kind === "ribbon" ? 70 + Math.random() * 190 : 55 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (kind === "heart" || kind === "ribbon" ? 55 : 0),
        size: kind === "heart" ? 13 + Math.random() * 9 : kind === "star" ? 12 + Math.random() * 8 : kind === "ribbon" ? 9 + Math.random() * 7 : 3 + Math.random() * 4,
        color,
        kind,
        rot: Math.random() * Math.PI,
        life: kind === "ribbon" ? 0.9 + Math.random() * 0.5 : 0.45 + Math.random() * 0.45,
        maxLife: kind === "ribbon" ? 1.4 : 0.9,
      });
    }
  }

  function spawnYellowRibbons(x, y, count = 20) {
    spawnParticles(x, y, "#facc15", Math.round(count * 0.65), "ribbon");
    spawnParticles(x, y, "#fef08a", Math.round(count * 0.35), "ribbon");
  }

  function addFloat(x, y, text, color = "#ec4899") {
    if (state.floats.length > 18) state.floats.shift();
    state.floats.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
  }

  function addShake(amount) {
    state.shake = Math.max(state.shake, state.isMobile ? amount * 0.7 : amount);
  }

  function showOnlyOverlay(target) {
    for (const el of [scrTitle, scrInter, scrPause, scrBoard, scrEnd]) {
      if (el === target) el.classList.remove("hidden");
      else el.classList.add("hidden");
    }
  }

  function applyDifficultyAndWave(wave) {
    const diff = getDiff();
    state.wave = wave;
    state.maxHp = diff.hp;
    const waveSpeed = state.gameMode === "endless" ? Math.min(1.5, 1 + (wave - 1) * 0.08) : 1.0;
    const waveSight = state.gameMode === "endless" ? Math.min(115, (wave - 1) * 16) : 0;
    const waveLunge = state.gameMode === "endless" ? Math.max(0.58, 1 - (wave - 1) * 0.08) : 1.0;
    state.speedScale = Math.min(1.72, diff.speedMult * waveSpeed);
    state.sightBonus = Math.max(-45, diff.sightDelta + waveSight);
    state.lungeCdScale = Math.max(0.45, diff.lungeCdMult * waveLunge);
  }

  function isEnemyPitchActive() {
    const diff = getDiff();
    if (!diff.allowEnemyPitch) return false;
    if (state.gameMode === "endless") return state.wave >= diff.endlessPitchWave;
    return diff.id === "hard" ? state.stageIndex >= 1 : state.stageIndex >= 2;
  }

  function seedStageItems() {
    spawnItem("boba");
    spawnItem("rose");
    spawnItem("hotpot");
    spawnItem("ticket");
    spawnItem("chicken");
    spawnItem("bottlecap");
    spawnItem("cap_curve");
    if (state.gameMode === "endless") {
      spawnItem("cap_gold");
      spawnItem("dice");
      spawnItem("decoy");
      spawnItem("mahjong_card");
    } else {
      spawnItem("candy");
      spawnItem("coffee");
    }
    while (state.items.length < state.stage.targetItems) {
      spawnItem();
    }
  }

  function computeTargetScale() {
    if (vw < vh) {
      // 手機直向：拉遠一點，確保看得見四周與來襲小岑！
      return Math.max(0.56, Math.min(0.84, vw / 690));
    }
    return Math.max(0.70, Math.min(1.08, Math.min(vw / 1080, vh / 680)));
  }

  function loadStage(idx, resetRunStats = false, gameMode = selectedMode) {
    state.gameMode = gameMode;
    state.difficulty = selectedDiff;
    const isEndless = gameMode === "endless";
    state.stageIndex = isEndless ? 0 : idx;
    state.stage = isEndless ? ENDLESS_MAP : STAGES[idx];
    state.worldW = state.stage.worldW || C.WORLD_W;
    state.worldH = state.stage.worldH || C.WORLD_H;

    const prevHp = state.dong ? state.dong.hp : getDiff().hp;
    const prevQueue = state.dong ? state.dong.capQueue.slice() : [];
    const { d, cl, xc, npcs } = createActors(state.stage);

    if (!resetRunStats) {
      d.hp = Math.min(getDiff().hp, prevHp + 1);
      d.capQueue = prevQueue.slice(0, C.PLAYER.maxCaps);
      if (d.capQueue.length < 2) addCap(d, "curve");
      d.caps = d.capQueue.length;
    } else if (isEndless) {
      addCap(d, "curve");
    }

    state.dong = d;
    state.cl = cl;
    state.xiaocens = [xc];
    state.npcs = npcs;
    state.affection = 0;
    state.items = [];
    state.decoys = [];
    state.projectiles = [];
    state.enemyProjectiles = [];
    state.particles = [];
    state.floats = [];
    state.nextBaseIndex = 0;
    state.lockerCd = 0;
    state.itemRespawnTimer = 1.6;
    state.comboTimer = 0;
    state.waveBannerText = "";
    state.waveBannerTimer = 0;

    if (resetRunStats) {
      state.score = 0;
      state.combo = 0;
      state.runTime = 0;
      state.giftsDelivered = 0;
      state.nearMisses = 0;
      state.hitsTaken = 0;
      state.strikeouts = 0;
      state.hitStreak = 0;
      state.hitStreakTimer = 0;
      state.homeRuns = 0;
      applyDifficultyAndWave(1);
    } else {
      applyDifficultyAndWave(state.wave);
    }

    seedStageItems();

    state.cam.scale = computeTargetScale();
    state.cam.x = state.mode === "title" ? state.worldW / 2 : d.x;
    state.cam.y = state.mode === "title" ? state.worldH / 2 : d.y;
    clampCamera();
    syncHUD();
  }

  function clampCamera() {
    const halfW = (vw / 2) / state.cam.scale;
    const halfH = (vh / 2) / state.cam.scale;
    if (halfW * 2 >= state.worldW) {
      state.cam.x = state.worldW / 2;
    } else {
      state.cam.x = P.clamp(state.cam.x, halfW, state.worldW - halfW);
    }
    if (halfH * 2 >= state.worldH) {
      state.cam.y = state.worldH / 2;
    } else {
      state.cam.y = P.clamp(state.cam.y, halfH, state.worldH - halfH);
    }
  }

  function startGame(stageIdx = selectedStartStage, mode = selectedMode) {
    sound.unlock();
    sound.playClick();
    selectedMode = mode;
    state.mode = "playing";
    loadStage(stageIdx, true, mode);
    showOnlyOverlay(null);
    elHud.classList.remove("hidden");
    elTouch.classList.toggle("hidden", !isMobile);
    elMobileBar.classList.toggle("hidden", !isMobile);
    sound.startBgm(state.stage.theme);
    AI.say(state.dong, AI.pickRandom(C.QUOTES.dongStart), 2.5);
    if (mode === "endless") {
      state.waveBannerText = `♾️ Wave 1 開戰！（${getDiff().label}）`;
      state.waveBannerTimer = 2.4;
    }
  }

  function startNextStage() {
    sound.unlock();
    sound.playClick();
    const nextIdx = state.stageIndex + 1;
    state.mode = "playing";
    loadStage(nextIdx, false, "story");
    showOnlyOverlay(null);
    elHud.classList.remove("hidden");
    elTouch.classList.toggle("hidden", !isMobile);
    elMobileBar.classList.toggle("hidden", !isMobile);
    sound.startBgm(state.stage.theme);
    AI.say(state.dong, AI.pickRandom(C.QUOTES.dongStart), 2.2);
  }

  function restartCurrentStage() {
    sound.unlock();
    sound.playClick();
    if (state.gameMode === "endless") {
      startGame(0, "endless");
      return;
    }
    state.mode = "playing";
    loadStage(state.stageIndex, state.stageIndex === 0, "story");
    showOnlyOverlay(null);
    elHud.classList.remove("hidden");
    elTouch.classList.toggle("hidden", !isMobile);
    elMobileBar.classList.toggle("hidden", !isMobile);
    sound.startBgm(state.stage.theme);
    AI.say(state.dong, AI.pickRandom(C.QUOTES.dongStart), 2.2);
  }

  function goHome() {
    sound.playClick();
    sound.stopBgm();
    sound.bgmPlaying = false;
    state.mode = "title";
    elHud.classList.add("hidden");
    elTouch.classList.add("hidden");
    elMobileBar.classList.add("hidden");
    loadStage(selectedStartStage, true, selectedMode);
    showOnlyOverlay(scrTitle);
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      sound.pauseBgm();
      showOnlyOverlay(scrPause);
    } else if (state.mode === "paused") {
      state.mode = "playing";
      sound.resumeBgm();
      showOnlyOverlay(null);
    }
  }

  function updateMuteLabels() {
    const icon = sound.muted ? "🔇" : "🔊";
    document.getElementById("btn-mute").textContent = icon;
    document.getElementById("btn-title-mute").textContent = sound.muted ? "🔇 音效關" : "🔊 音效開";
  }

  function tryDash() {
    const d = state.dong;
    if (!d || state.mode !== "playing") return;
    if (d.dashTimer > 0 || d.stamina < C.PLAYER.dashCost) return;
    d.stamina -= C.PLAYER.dashCost;
    d.dashTimer = C.PLAYER.dashDuration;
    const mv = getMoveInput();
    d.dashDir = mv.len > 0.1 ? { x: mv.x, y: mv.y } : { x: Math.cos(d.angle), y: Math.sin(d.angle) };
    sound.playDash();
    spawnParticles(d.x, d.y, "#38bdf8", 7, "dot");
  }

  function tryDropDecoy() {
    const d = state.dong;
    if (!d || state.mode !== "playing") return;
    if (d.decoys <= 0 || d.decoyCd > 0) return;
    d.decoys -= 1;
    d.decoyCd = C.PLAYER.decoyCooldown;
    state.decoys.push({
      x: d.x - Math.cos(d.angle) * 18,
      y: d.y - Math.sin(d.angle) * 18,
      active: true,
    });
    sound.playDecoy();
    AI.say(d, AI.pickRandom(C.QUOTES.dongDecoy), 1.8);
    addFloat(d.x, d.y - 36, "丟出 maj? 誘餌！", "#0f766e");
    syncHUD();
  }

  function findNearestEnemy(fromX, fromY, maxDist, ignoreStun = true) {
    let target = null;
    let best = maxDist;
    for (let i = 0; i < state.xiaocens.length; i++) {
      const xc = state.xiaocens[i];
      if (ignoreStun && xc.state === "stun") continue;
      const dist = P.dist(fromX, fromY, xc.x, xc.y);
      if (dist < best) {
        best = dist;
        target = xc;
      }
    }
    return target;
  }

  // 揮棒反擊附近的 maj? 球，或投出瓶蓋棒球（直球 / 曲球 / 黃彩全壘打金蓋）
  function tryPitchOrSwing(manualAngle = null) {
    const d = state.dong;
    if (!d || state.mode !== "playing") return;

    // 1. 若有敵人 maj? 球飛到揮棒範圍內（或空蓋時按 F/⚾），優先觸發揮棒反殺！
    let deflected = false;
    for (let i = 0; i < state.enemyProjectiles.length; i++) {
      const ep = state.enemyProjectiles[i];
      if (ep.reflected) continue;
      if (P.dist(d.x, d.y, ep.x, ep.y) < C.PLAYER.swingRadius && d.swingCd <= 0) {
        const tgt = findNearestEnemy(ep.x, ep.y, 900, false);
        const ang = tgt ? Math.atan2(tgt.y - ep.y, tgt.x - ep.x) : Math.atan2(ep.y - d.y, ep.x - d.x);
        ep.reflected = true;
        ep.vx = Math.cos(ang) * 650;
        ep.vy = Math.sin(ang) * 650;
        ep.life = 1.6;
        d.angle = ang;
        d.swingTimer = 0.22;
        d.swingCd = C.PLAYER.swingCooldown;
        deflected = true;
        const pts = bumpScore(220);
        addShake(7);
        state.hitstop = 0.05;
        sound.playBatCrack(true);
        spawnYellowRibbons(ep.x, ep.y, 14);
        addFloat(ep.x, ep.y - 34, `💥 反殺揮擊！+${pts}`, "#d97706");
        AI.say(d, AI.pickRandom(C.QUOTES.dongHomeRun), 1.8);
      }
    }
    if (deflected) return;

    // 2. 無瓶蓋時，揮空一下提示去 Jerry 櫃子補貨
    if (d.capQueue.length <= 0) {
      if (d.swingCd <= 0) {
        d.swingTimer = 0.18;
        d.swingCd = C.PLAYER.swingCooldown;
        addFloat(d.x, d.y - 38, "去 Jerry 櫃子補瓶蓋⚾！", "#1d4ed8");
        sound.playClick();
      }
      return;
    }

    if (d.capCd > 0) return;
    const capType = d.capQueue.pop();
    d.caps = d.capQueue.length;
    const cap = C.CAP_TYPES[capType] || C.CAP_TYPES.straight;
    d.capCd = C.PLAYER.capCooldown;

    let ang = manualAngle;
    if (ang === null) {
      const target = findNearestEnemy(d.x, d.y, 560, true);
      ang = target ? Math.atan2(target.y - d.y, target.x - d.x) : d.angle;
    }
    d.angle = ang;
    d.swingTimer = 0.14;

    state.projectiles.push({
      x: d.x + Math.cos(ang) * 20,
      y: d.y + Math.sin(ang) * 20,
      vx: Math.cos(ang) * cap.speed,
      vy: Math.sin(ang) * cap.speed,
      speed: cap.speed,
      radius: capType === "homerun" ? 13 : 11,
      life: capType === "homerun" ? 1.7 : 1.45,
      capType,
      homing: cap.homing,
      pierce: cap.pierce,
      stun: cap.stun,
      slow: cap.slow,
      score: cap.score,
      hitIds: new Set(),
    });
    sound.playCapThrow(capType === "curve");
    AI.say(d, AI.pickRandom(C.QUOTES.dongThrowCap), 1.6);
    addFloat(d.x, d.y - 38, `${cap.icon} 投出${cap.short}！`, cap.rim);
    syncHUD();
  }

  function spawnEnemyPitch(xc, ang) {
    state.enemyProjectiles.push({
      x: xc.x + Math.cos(ang) * 22,
      y: xc.y + Math.sin(ang) * 22,
      vx: Math.cos(ang) * (state.difficulty === "hard" ? 375 : 315),
      vy: Math.sin(ang) * (state.difficulty === "hard" ? 375 : 315),
      radius: 12,
      life: 2.3,
      reflected: false,
    });
    sound.playEnemyPitch();
    spawnParticles(xc.x, xc.y, "#c084fc", 6, "dot");
  }

  function getMoveInput() {
    let x = touchVec.x;
    let y = touchVec.y;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
    if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) y -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) y += 1;
    return P.normalize(x, y);
  }

  function bumpScore(basePts) {
    state.combo = Math.min(8, state.combo + 1);
    state.comboTimer = 5.5;
    const mult = (1 + (state.combo - 1) * 0.25) * getDiff().scoreMult;
    const gained = Math.round(basePts * mult);
    state.score += gained;
    return gained;
  }

  function spawnPhantomXiaoCen() {
    const wps = state.stage.xiaocenWaypoints;
    let bestWp = wps[0];
    let bestDist = -1;
    for (let i = 0; i < wps.length; i++) {
      const dist = P.dist(wps[i].x, wps[i].y, state.dong.x, state.dong.y);
      if (dist > bestDist) {
        bestDist = dist;
        bestWp = wps[i];
      }
    }
    const clone = makeXiaocen(bestWp.x, bestWp.y, true);
    AI.say(clone, "紫微聖人降臨！", 2.6);
    state.xiaocens.push(clone);
    spawnParticles(clone.x, clone.y, "#c084fc", 16, "star");
    addFloat(clone.x, clone.y - 46, "⚠ 紫微聖人分身出現！", "#7c3aed");
    sound.playAlert();
  }

  function advanceWave() {
    const d = state.dong;
    applyDifficultyAndWave(state.wave + 1);
    state.affection = 0;
    d.hp = Math.min(state.maxHp, d.hp + 1);
    addCap(d, state.wave % 2 === 0 ? "homerun" : "curve");
    const waveBonus = Math.round(500 * state.wave * getDiff().scoreMult);
    state.score += waveBonus;

    for (let i = 0; i < state.xiaocens.length; i++) {
      const xc = state.xiaocens[i];
      xc.state = "stun";
      xc.stateTimer = 1.6;
      spawnParticles(xc.x, xc.y, "#fde047", 10, "star");
    }

    let extraBanner = "";
    if (state.wave === 3 && state.xiaocens.length < 2) {
      spawnPhantomXiaoCen();
      extraBanner = " · 紫微聖人分身參戰！";
    } else if (state.wave === 5 && state.xiaocens.length < 3) {
      spawnPhantomXiaoCen();
      extraBanner = " · 第二尊紫微聖人現身！";
    }

    if (!state.items.some((it) => C.ITEMS[it.type].isGift)) spawnItem("hotpot");
    spawnItem("bottlecap");
    spawnItem("cap_curve");
    while (state.items.length < state.stage.targetItems) spawnItem();

    state.waveBannerText = `🔥 Wave ${state.wave}！+${waveBonus} · 回 1❤${extraBanner}`;
    state.waveBannerTimer = 2.6;
    spawnYellowRibbons(d.x, d.y, 18);
    addShake(7);
    sound.playStageClear();
    AI.say(d, "即將入帳🥳", 2.0);
    AI.say(state.cl, `Wave ${state.wave} 開始～繼續衝喔！`, 2.2);
    syncHUD();
  }

  function handleAffectionThreshold() {
    if (state.affection < 100) return false;
    if (state.gameMode === "endless") {
      advanceWave();
      return false;
    }
    syncHUD();
    completeStage();
    return true;
  }

  function completeStage() {
    sound.pauseBgm();
    if (state.stageIndex < STAGES.length - 1) {
      sound.playStageClear();
      state.mode = "intermission";
      elTouch.classList.add("hidden");
      elMobileBar.classList.add("hidden");
      document.getElementById("inter-badge").textContent = `Stage ${state.stageIndex + 1} Clear! · ${getDiff().label}`;
      document.getElementById("inter-title").textContent = `${state.stage.shortName} 心動達成！`;
      document.getElementById("inter-quote").textContent = state.stage.clearQuote;
      document.getElementById("inter-stats").innerHTML = `
        <div class="stat-box"><small>目前分數</small><strong>${state.score.toLocaleString()}</strong></div>
        <div class="stat-box"><small>三振 K / 全壘打</small><strong>K${state.strikeouts} / ${state.homeRuns}</strong></div>
      `;
      showOnlyOverlay(scrInter);
    } else {
      finishRun(true);
    }
  }

  function computeRank(won) {
    if (state.gameMode === "endless") {
      if (state.wave >= 7 || state.score >= 12000) return { rank: "S+", title: "系 K 麻將＋瓶蓋棒球傳說！" };
      if (state.wave >= 5 || state.score >= 7500) return { rank: "S", title: "紫微聖人剋星・太舒服啦" };
      if (state.wave >= 3 || state.score >= 4000) return { rank: "A", title: "博理看球全場 MVP" };
      if (state.wave >= 2) return { rank: "B", title: "順利熱身・下次再拼" };
      return { rank: "C", title: "血虧！被 maj? 留住了" };
    }
    if (!won) return { rank: "C", title: "血虧！差一點就告白成功" };
    if (state.hitsTaken === 0 && state.score >= 4500) return { rank: "S+", title: "台大電機傳說・純愛戰神" };
    if (state.hitsTaken <= 1 && state.score >= 3000) return { rank: "S", title: "醉月湖畔真愛贏家" };
    if (state.score >= 2000) return { rank: "A", title: "博理館人氣情聖" };
    return { rank: "B", title: "驚險告白成功！" };
  }

  function finishRun(won) {
    const isEndless = state.gameMode === "endless";
    const diff = getDiff();
    state.mode = won ? "victory" : "defeat";
    sound.stopBgm();
    elTouch.classList.add("hidden");
    elMobileBar.classList.add("hidden");
    elHud.classList.add("hidden");

    const { rank, title } = computeRank(won);
    if (won || (isEndless && state.wave >= 4)) sound.playVictory();
    else sound.playDefeat();

    const badge = document.getElementById("end-badge");
    if (isEndless) {
      badge.className = "badge-pill gold";
      badge.textContent = `♾️ 無限結算 · ${diff.icon}${diff.label} · Wave ${state.wave}`;
    } else {
      badge.className = won ? "badge-pill gold" : "badge-pill danger";
      badge.textContent = won ? `🎉 告白成功！（${diff.label}）` : `💔 被小岑攔截了…（${diff.label}）`;
    }

    document.getElementById("end-title").textContent = title;
    const rankEl = document.getElementById("end-rank");
    rankEl.textContent = rank;
    rankEl.className = won || isEndless ? "rank-stamp" : "rank-stamp fail";

    document.getElementById("end-subtitle").textContent = isEndless
      ? `董董：「血虧，我可能起不來🥲」小岑冷笑：「Yeh，還不來系 K 陪我嗎？」撐到 Wave ${state.wave}，三振 ${state.strikeouts} 次！`
      : won
        ? "夕陽映著醉月湖波光，全場拋出黃色彩帶！CL 笑著接過禮物：「真！謝謝董董，我們在一起吧！」"
        : "小岑擋在路中間：「maj? 想跟 CL 告白？先陪我壓面積再說！」董董：「Nahhh 我下跪…」";

    const sec = state.runTime.toFixed(1);
    document.getElementById("end-stats").innerHTML = `
      <div class="stat-box"><small>總分數 (${diff.scoreMult}×)</small><strong>${state.score.toLocaleString()}</strong></div>
      <div class="stat-box"><small>${isEndless ? "最高波 / 存活" : "通關耗時"}</small><strong>${isEndless ? `W${state.wave} · ` : ""}${sec}s</strong></div>
      <div class="stat-box"><small>三振 K / 全壘打</small><strong>K${state.strikeouts} / ${state.homeRuns}</strong></div>
      <div class="stat-box"><small>送禮 / 險閃</small><strong>${state.giftsDelivered} / ${state.nearMisses}</strong></div>
    `;

    lastRunRecord = {
      score: state.score,
      rank,
      won: isEndless ? false : won,
      mode: isEndless ? "無限" : "破關",
      diff: diff.label,
      wave: isEndless ? state.wave : state.stageIndex + 1,
      strikeouts: state.strikeouts,
      timeSec: Number(sec),
      stageName: isEndless ? `Wave ${state.wave}` : state.stage.shortName,
      at: new Date().toLocaleDateString("zh-TW"),
    };
    document.getElementById("save-score-form").classList.remove("hidden");
    document.getElementById("save-msg").classList.add("hidden");
    showOnlyOverlay(scrEnd);
  }

  function loadBoard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveBoard(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 10)));
    } catch (_) {
      // ignore storage failure
    }
  }

  function renderBoard() {
    const list = loadBoard();
    const container = document.getElementById("board-list");
    if (!list.length) {
      container.innerHTML = `<div class="story-quote" style="text-align:center;margin:16px 0;">還沒有紀錄～快搶下台大電機第一名！</div>`;
      return;
    }
    container.innerHTML = list.map((row, idx) => {
      const diffTxt = row.diff ? `[${row.diff}] ` : "";
      const kTxt = typeof row.strikeouts === "number" ? ` · K${row.strikeouts}` : "";
      const modeText = row.mode === "無限"
        ? `${diffTxt}無限 W${row.wave || 1}${kTxt}`
        : `${diffTxt}破關 ${row.won ? "成功" : "落敗"} (${row.stageName || "校園"})${kTxt}`;
      return `
        <div class="board-item">
          <span class="pos">#${idx + 1}</span>
          <div>
            <strong>${escapeHtml(row.name)}</strong>
            <div class="meta">${escapeHtml(modeText)} ・ ${row.timeSec}s</div>
          </div>
          <span class="badge-pill ${row.won || row.mode === "無限" ? "gold" : ""}" style="margin:0;">${escapeHtml(row.rank)}</span>
          <span class="pts">${Number(row.score).toLocaleString()}</span>
        </div>
      `;
    }).join("");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function syncHUD() {
    if (!state.dong) return;
    const d = state.dong;
    const diff = getDiff();
    const isEndless = state.gameMode === "endless";

    elHp.textContent = "❤️".repeat(d.hp) + "🤍".repeat(Math.max(0, state.maxHp - d.hp));
    elStage.textContent = isEndless ? `無限 · W${state.wave}` : state.stage.name;
    elDiffPill.textContent = `${diff.icon} ${diff.label}`;
    elWavePill.classList.toggle("hidden", !isEndless);
    if (isEndless) {
      elWavePill.textContent = `${Math.floor(state.runTime)}s · 敵×${state.xiaocens.length}`;
    }
    elAffLabel.textContent = isEndless ? `❤ Wave ${state.wave} 心動進度` : "❤ CL 心動值";

    elScore.textContent = state.score.toLocaleString();
    if (state.combo >= 2 && state.comboTimer > 0) {
      elCombo.textContent = `×${(1 + (state.combo - 1) * 0.25).toFixed(2).replace(/\.00$/, "")}`;
      elCombo.classList.remove("hidden");
    } else {
      elCombo.classList.add("hidden");
    }

    const pct = Math.min(100, Math.round(state.affection));
    elAffPct.textContent = `${pct}%`;
    elAffFill.style.width = `${pct}%`;

    if (d.holdingGift) {
      const g = C.ITEMS[d.holdingGift];
      elGiftIcon.textContent = g.icon;
      elGiftName.textContent = `送給 CL：${g.short}`;
      elGiftPill.classList.add("holding");
    } else {
      elGiftIcon.textContent = "🎁";
      elGiftName.textContent = "空手";
      elGiftPill.classList.remove("holding");
    }

    const nextBase = state.stage.bases && state.stage.bases[state.nextBaseIndex];
    elStrikeouts.textContent = `K${state.strikeouts}`;
    elNextBase.textContent = nextBase ? (state.nextBaseIndex === 3 ? "衝🏠" : `跑${nextBase.label}`) : "";

    const staminaPct = `${Math.round((d.stamina / C.PLAYER.staminaMax) * 100)}%`;
    elStaminaFill.style.width = staminaPct;
    elMobileStamina.style.width = staminaPct;

    elDecoys.textContent = `×${d.decoys}`;
    elDecoyBtn.classList.toggle("empty", d.decoys <= 0);
    elTouchDecoyCount.textContent = String(d.decoys);

    const curCap = C.CAP_TYPES[nextCapType(d)] || C.CAP_TYPES.straight;
    elCaps.textContent = `×${d.caps}`;
    elCapLabel.textContent = `${curCap.icon} ${curCap.short} (F)`;
    elCapBtn.classList.toggle("empty", d.caps <= 0);

    elTouchCapCount.textContent = String(d.caps);
    elTouchCapIcon.textContent = d.caps > 0 ? curCap.icon : "🏏";
    elTouchCapText.textContent = d.caps > 0 ? curCap.short : "揮擊";
    elTouchCap.classList.toggle("empty", d.caps <= 0);

    const speedActive = d.coffeeTimer > 0 || d.chickenTimer > 0 || d.baseBurstTimer > 0;
    const speedTxt = d.coffeeTimer > 0 ? "☕ 咖啡加速" : d.chickenTimer > 0 ? "🍗 雞排加速" : "🏃 跑壘衝刺";
    elBuffSpeed.classList.toggle("hidden", !speedActive);
    elMobileSpeed.classList.toggle("hidden", !speedActive);
    if (speedActive) {
      elBuffSpeed.textContent = speedTxt;
      elMobileSpeed.textContent = speedTxt;
    }

    elBuffShield.classList.toggle("hidden", !d.shield);
    elMobileShield.classList.toggle("hidden", !d.shield);
    elMobileCapType.textContent = d.caps > 0 ? `${curCap.icon} ${curCap.short}` : "🏏 揮擊";
  }

  function applyDiceBuff(d, it) {
    const roll = Math.floor(Math.random() * 5);
    if (roll === 0) {
      d.coffeeTimer = Math.max(d.coffeeTimer, 4.0);
      addFloat(it.x, it.y - 28, "🎲 咖啡衝鋒加速！", "#7c3aed");
    } else if (roll === 1) {
      d.decoys = Math.min(C.PLAYER.maxDecoys, d.decoys + 1);
      addFloat(it.x, it.y - 28, "🎲 一當任意點！誘餌 +1", "#0f766e");
    } else if (roll === 2) {
      addCap(d, "homerun");
      addFloat(it.x, it.y - 28, "🎲 擲出金蓋全壘打球！", "#d97706");
    } else if (roll === 3) {
      state.affection = Math.min(100, state.affection + 12);
      addFloat(it.x, it.y - 28, "🎲 順起來！心動 +12%", "#ec4899");
    } else {
      for (let i = 0; i < state.xiaocens.length; i++) {
        state.xiaocens[i].state = "stun";
        state.xiaocens[i].stateTimer = 2.0;
        spawnParticles(state.xiaocens[i].x, state.xiaocens[i].y, "#fde047", 10, "star");
      }
      addFloat(it.x, it.y - 28, "🎲 槓上開花！全體暈眩", "#b91c1c");
      sound.playStun();
    }
  }

  function registerCapHit(xc, pr) {
    xc.state = "stun";
    xc.stateTimer = Math.max(xc.stateTimer, pr.stun);
    if (pr.slow > 0) xc.slowTimer = Math.max(xc.slowTimer, pr.slow);

    state.strikeouts += 1;
    state.hitStreak += 1;
    state.hitStreakTimer = 8.0;

    const isHR = pr.capType === "homerun" || state.hitStreak >= 4;
    let streakLabel = "安打！1B";
    if (isHR) {
      streakLabel = "全壘打！拋黃色彩帶！";
      state.homeRuns += 1;
      state.hitStreak = 0;
      state.affection = Math.min(100, state.affection + 10);
      spawnYellowRibbons(xc.x, xc.y, 24);
      AI.say(state.dong, AI.pickRandom(C.QUOTES.dongHomeRun), 2.1);
    } else if (state.hitStreak === 2) {
      streakLabel = "二壘安打！2B";
    } else if (state.hitStreak === 3) {
      streakLabel = "三壘安打！3B";
    }

    const pts = bumpScore(pr.score + (isHR ? 220 : 0));
    addShake(isHR ? 10 : 7);
    state.hitstop = isHR ? 0.06 : 0.04;
    sound.playBatCrack(isHR);
    AI.say(xc, AI.pickRandom(C.QUOTES.xiaocenStun), 1.9);
    addFloat(xc.x, xc.y - 46, `⚾ ${streakLabel} +${pts}`, isHR ? "#d97706" : "#1d4ed8");
    spawnParticles(xc.x, xc.y, "#fde047", 14, "star");
  }

  function updateProjectiles(dt) {
    // 1. 董董的瓶蓋球
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life -= dt;

      // 曲球與金蓋微幅追蹤
      if (pr.homing > 0) {
        const tgt = findNearestEnemy(pr.x, pr.y, 440, false);
        if (tgt && !pr.hitIds.has(tgt.uid)) {
          const curAng = Math.atan2(pr.vy, pr.vx);
          const desAng = Math.atan2(tgt.y - pr.y, tgt.x - pr.x);
          const diff = P.angleDiff(desAng, curAng);
          const maxTurn = pr.homing * dt;
          const nextAng = curAng + P.clamp(diff, -maxTurn, maxTurn);
          pr.vx = Math.cos(nextAng) * pr.speed;
          pr.vy = Math.sin(nextAng) * pr.speed;
        }
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (
        pr.life <= 0
        || pr.x < C.WALL_MARGIN
        || pr.x > state.worldW - C.WALL_MARGIN
        || pr.y < C.WALL_MARGIN
        || pr.y > state.worldH - C.WALL_MARGIN
      ) {
        state.projectiles.splice(i, 1);
        continue;
      }

      // 撞到建築物或樹就碎掉（但可以飛越醉月湖！）
      let hitWall = false;
      for (let k = 0; k < state.stage.obstacles.length; k++) {
        const ob = state.stage.obstacles[k];
        if (ob.type === "lake") continue;
        const cx = P.clamp(pr.x, ob.x, ob.x + ob.w);
        const cy = P.clamp(pr.y, ob.y, ob.y + ob.h);
        if (Math.hypot(pr.x - cx, pr.y - cy) < pr.radius) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        spawnParticles(pr.x, pr.y, "#93c5fd", 6, "star");
        state.projectiles.splice(i, 1);
        continue;
      }

      // 瓶蓋擊爆敵方 maj? 麻將球！
      let clashed = false;
      for (let k = state.enemyProjectiles.length - 1; k >= 0; k--) {
        const ep = state.enemyProjectiles[k];
        if (ep.reflected) continue;
        if (P.dist(pr.x, pr.y, ep.x, ep.y) < pr.radius + ep.radius + 4) {
          state.enemyProjectiles.splice(k, 1);
          const pts = bumpScore(200);
          sound.playBatCrack(false);
          spawnParticles(pr.x, pr.y, "#fde047", 10, "star");
          addFloat(pr.x, pr.y - 30, `💥 界外擊爆！+${pts}`, "#7c3aed");
          if (!pr.pierce) {
            clashed = true;
            break;
          }
        }
      }
      if (clashed) {
        state.projectiles.splice(i, 1);
        continue;
      }

      // 命中任何一隻小岑／紫微聖人
      let consumed = false;
      for (let k = 0; k < state.xiaocens.length; k++) {
        const xc = state.xiaocens[k];
        if (pr.hitIds.has(xc.uid)) continue;
        if (P.dist(pr.x, pr.y, xc.x, xc.y) < pr.radius + xc.radius + 4) {
          pr.hitIds.add(xc.uid);
          registerCapHit(xc, pr);
          if (handleAffectionThreshold()) return true;
          if (!pr.pierce) {
            consumed = true;
            break;
          }
        }
      }
      if (consumed) {
        state.projectiles.splice(i, 1);
      }
    }

    // 2. 小岑的 maj? 麻將球（或被董董揮棒反殺的球）
    const d = state.dong;
    for (let i = state.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = state.enemyProjectiles[i];
      ep.life -= dt;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;

      if (
        ep.life <= 0
        || ep.x < C.WALL_MARGIN
        || ep.x > state.worldW - C.WALL_MARGIN
        || ep.y < C.WALL_MARGIN
        || ep.y > state.worldH - C.WALL_MARGIN
      ) {
        state.enemyProjectiles.splice(i, 1);
        continue;
      }

      let hitWall = false;
      for (let k = 0; k < state.stage.obstacles.length; k++) {
        const ob = state.stage.obstacles[k];
        if (ob.type === "lake") continue;
        const cx = P.clamp(ep.x, ob.x, ob.x + ob.w);
        const cy = P.clamp(ep.y, ob.y, ob.y + ob.h);
        if (Math.hypot(ep.x - cx, ep.y - cy) < ep.radius) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        spawnParticles(ep.x, ep.y, "#c084fc", 5, "dot");
        state.enemyProjectiles.splice(i, 1);
        continue;
      }

      if (ep.reflected) {
        let hitEnemy = false;
        for (let k = 0; k < state.xiaocens.length; k++) {
          const xc = state.xiaocens[k];
          if (P.dist(ep.x, ep.y, xc.x, xc.y) < ep.radius + xc.radius + 5) {
            xc.state = "stun";
            xc.stateTimer = 2.6;
            state.strikeouts += 1;
            const pts = bumpScore(360);
            sound.playBatCrack(true);
            spawnYellowRibbons(xc.x, xc.y, 18);
            addFloat(xc.x, xc.y - 46, `💥 反殺三振！+${pts}`, "#d97706");
            AI.say(xc, "甚麼…被反打？", 1.8);
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) {
          state.enemyProjectiles.splice(i, 1);
        }
      } else if (P.dist(ep.x, ep.y, d.x, d.y) < ep.radius + d.radius - 4) {
        state.enemyProjectiles.splice(i, 1);
        if (d.dashTimer > 0) {
          const pts = bumpScore(160);
          sound.playNearMiss();
          addFloat(d.x, d.y - 42, `⚡ 衝刺閃球！+${pts}`, "#0284c7");
        } else if (d.invulnTimer <= 0) {
          if (damageDong(ep.x, ep.y, "被 maj? 砸中！")) return true;
        }
      }
    }
    return false;
  }

  function damageDong(fromX, fromY, label = "血虧 -1❤") {
    const d = state.dong;
    if (d.shield) {
      d.shield = false;
      d.invulnTimer = 1.25;
      addShake(7);
      sound.playShieldBreak();
      addFloat(d.x, d.y - 42, "🛡 免死金牌擋下！", "#0284c7");
      spawnParticles(d.x, d.y, "#38bdf8", 12, "star");
      return false;
    }
    d.hp -= 1;
    state.hitsTaken += 1;
    state.combo = 0;
    d.invulnTimer = C.PLAYER.invulnDuration;
    const push = P.normalize(d.x - fromX, d.y - fromY);
    d.vx = push.x * 340;
    d.vy = push.y * 340;
    addShake(11);
    state.hitstop = 0.06;
    sound.playHit();
    const hitQuote = d.hp === 1 ? AI.pickRandom(C.QUOTES.dongLowHp) : AI.pickRandom(C.QUOTES.dongHit);
    AI.say(d, hitQuote, 1.9);
    addFloat(d.x, d.y - 44, `💔 ${label}`, "#dc2626");
    spawnParticles(d.x, d.y, "#ef4444", 11, "dot");
    if (d.hp <= 0) {
      syncHUD();
      finishRun(false);
      return true;
    }
    return false;
  }

  function updateBasesAndLocker(dt) {
    const d = state.dong;
    if (state.lockerCd > 0) state.lockerCd = Math.max(0, state.lockerCd - dt);

    // 1. Jerry 櫃子瓶蓋補給站
    if (state.stage.locker && state.lockerCd <= 0) {
      const lk = state.stage.locker;
      if (P.dist(d.x, d.y, lk.x, lk.y) < 56) {
        state.lockerCd = C.PLAYER.lockerCooldown;
        addCap(d, "straight");
        addCap(d, state.gameMode === "endless" || state.stageIndex >= 1 ? "curve" : "straight");
        sound.playLockerOpen();
        spawnParticles(lk.x, lk.y, "#fde047", 12, "star");
        addFloat(lk.x, lk.y - 40, "⚾ Jerry 櫃子補 +2 瓶蓋！", "#1d4ed8");
        AI.say(d, "Jerry 櫃子裡有瓶蓋！", 1.8);
      }
    }

    // 2. 跑壘系統（1B → 2B → 3B → HOME）
    const bases = state.stage.bases;
    if (bases && bases.length >= 4) {
      const b = bases[state.nextBaseIndex];
      if (P.dist(d.x, d.y, b.x, b.y) < 44) {
        const baseNum = state.nextBaseIndex + 1;
        sound.playBaseStep(baseNum);
        d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + 38);
        d.baseBurstTimer = Math.max(d.baseBurstTimer, C.PLAYER.baseBurstDuration);

        if (baseNum < 4) {
          const pts = bumpScore(100);
          addFloat(b.x, b.y - 34, `✅ 踩到 ${b.label}！+${pts}`, "#d97706");
          spawnParticles(b.x, b.y, "#facc15", 8, "star");
          state.nextBaseIndex = baseNum;
        } else {
          // 跑回本壘！HOME RUN!
          state.homeRuns += 1;
          state.nextBaseIndex = 0;
          state.affection = Math.min(100, state.affection + 15);
          addCap(d, "homerun");
          const pts = bumpScore(450);
          spawnYellowRibbons(b.x, b.y, 26);
          addFloat(b.x, b.y - 46, `🏠 跑回本壘！+15%心動 +金蓋 +${pts}`, "#be185d");
          AI.say(d, AI.pickRandom(C.QUOTES.dongHomeRun), 2.3);
          addShake(6);
          if (handleAffectionThreshold()) return true;
        }
      }
    }
    return false;
  }

  function update(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);

    // 飄落花瓣 / 銀杏葉氛圍粒子（手機自動減量）
    state.petalTimer -= dt;
    const petalCap = state.isMobile ? 48 : 115;
    if (state.petalTimer <= 0 && state.particles.length < petalCap) {
      state.petalTimer = state.stage.theme === "sunset" ? (state.isMobile ? 0.34 : 0.16) : (state.isMobile ? 0.72 : 0.42);
      state.particles.push({
        x: Math.random() * state.worldW,
        y: -15,
        vx: 18 + Math.random() * 24,
        vy: 30 + Math.random() * 32,
        size: 6 + Math.random() * 4,
        color: state.stage.theme === "sunset" ? "#fda4af" : "#fef08a",
        kind: "petal",
        rot: Math.random() * Math.PI * 2,
        life: 6.0,
        maxLife: 6.0,
      });
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind !== "petal") {
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.kind === "ribbon") {
          p.vy += 60 * dt;
          p.rot += dt * 6;
        }
      } else {
        p.rot += dt * 1.4;
      }
    }
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 38 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }

    if (state.mode === "paused" || state.mode === "intermission" || state.mode === "victory" || state.mode === "defeat") {
      return;
    }

    // 首頁背景動態展示
    if (state.mode === "title") {
      const d = state.dong;
      const t = state.time;
      const cx = state.worldW / 2;
      const cy = state.worldH / 2 + 40;
      d.x = cx + Math.cos(t * 0.45) * 300;
      d.y = cy + Math.sin(t * 0.9) * 130;
      d.angle = Math.atan2(Math.cos(t * 0.9) * 117, -Math.sin(t * 0.45) * 135);
      d.walkPhase += dt * 8;
      P.resolveObstacles(d, state.stage.obstacles, state.worldW, state.worldH);

      AI.updateCL(state.cl, dt, {
        dong: d, xiaocens: state.xiaocens, stage: state.stage,
        isAttract: true, worldW: state.worldW, worldH: state.worldH,
      });
      for (let i = 0; i < state.xiaocens.length; i++) {
        AI.updateXiaocen(state.xiaocens[i], dt, {
          dong: d, stage: state.stage, decoys: [], isAttract: true,
          sound, spawnParticles, addShake, addFloat,
          worldW: state.worldW, worldH: state.worldH,
        });
      }
      for (let i = 0; i < state.npcs.length; i++) {
        AI.updateNPC(state.npcs[i], dt, {
          dong: d, xiaocens: state.xiaocens, stage: state.stage,
          isAttract: true, worldW: state.worldW, worldH: state.worldH,
          sound, spawnParticles, addFloat, bumpScore,
        });
      }

      const fitScale = state.gameMode === "endless" ? 0.50 : 0.68;
      state.cam.scale = Math.max(fitScale, Math.min(1.02, Math.min(vw / 1380, vh / 860)));
      state.cam.x = state.worldW / 2;
      state.cam.y = state.worldH / 2;
      clampCamera();
      return;
    }

    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return;
    }

    state.runTime += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (state.hitStreakTimer > 0) {
      state.hitStreakTimer -= dt;
      if (state.hitStreakTimer <= 0) state.hitStreak = 0;
    }

    const d = state.dong;
    if (d.invulnTimer > 0) d.invulnTimer = Math.max(0, d.invulnTimer - dt);
    if (d.coffeeTimer > 0) d.coffeeTimer = Math.max(0, d.coffeeTimer - dt);
    if (d.chickenTimer > 0) d.chickenTimer = Math.max(0, d.chickenTimer - dt);
    if (d.baseBurstTimer > 0) d.baseBurstTimer = Math.max(0, d.baseBurstTimer - dt);
    if (d.swingTimer > 0) d.swingTimer = Math.max(0, d.swingTimer - dt);
    if (d.swingCd > 0) d.swingCd = Math.max(0, d.swingCd - dt);
    if (d.decoyCd > 0) d.decoyCd = Math.max(0, d.decoyCd - dt);
    if (d.capCd > 0) d.capCd = Math.max(0, d.capCd - dt);
    if (d.bubbleTimer > 0) d.bubbleTimer = Math.max(0, d.bubbleTimer - dt);

    if (dashQueued) { dashQueued = false; tryDash(); }
    if (decoyQueued) { decoyQueued = false; tryDropDecoy(); }
    if (capQueued) {
      const ang = capManualAngle;
      capQueued = false;
      capManualAngle = null;
      tryPitchOrSwing(ang);
    }

    // 董董移動
    if (d.dashTimer > 0) {
      d.dashTimer = Math.max(0, d.dashTimer - dt);
      d.vx = d.dashDir.x * C.PLAYER.dashSpeed;
      d.vy = d.dashDir.y * C.PLAYER.dashSpeed;
      spawnParticles(d.x, d.y, "#38bdf8", 1, "dot");
    } else {
      const mv = getMoveInput();
      let mult = 1.0;
      if (d.coffeeTimer > 0) mult = Math.max(mult, C.PLAYER.coffeeMult);
      if (d.chickenTimer > 0) mult = Math.max(mult, C.PLAYER.chickenMult);
      if (d.baseBurstTimer > 0) mult = Math.max(mult, 1.22);
      if (state.combo >= 5) mult *= 1.08; // FEVER 手感微加速
      const targetVx = mv.x * C.PLAYER.speed * mult;
      const targetVy = mv.y * C.PLAYER.speed * mult;
      const blend = 1 - Math.exp(-16 * dt);
      d.vx += (targetVx - d.vx) * blend;
      d.vy += (targetVy - d.vy) * blend;
      d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + C.PLAYER.staminaRegen * dt);
      if (!state.isMobile && mult > 1.05 && Math.hypot(d.vx, d.vy) > 60 && Math.random() < 0.35) {
        spawnParticles(d.x, d.y + 8, d.coffeeTimer > 0 ? "#fbbf24" : "#fb923c", 1, "star");
      }
    }

    d.x += d.vx * dt;
    d.y += d.vy * dt;
    P.resolveObstacles(d, state.stage.obstacles, state.worldW, state.worldH);
    const spd = Math.hypot(d.vx, d.vy);
    if (spd > 15) {
      d.angle = Math.atan2(d.vy, d.vx);
      d.walkPhase += dt * (spd * 0.055);
    }

    // 跑壘與 Jerry 櫃子
    if (updateBasesAndLocker(dt)) return;

    // 撿取道具
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (P.dist(d.x, d.y, it.x, it.y) < d.radius + 22) {
        const def = C.ITEMS[it.type];
        if (def.isGift) {
          const gained = bumpScore(d.holdingGift && d.holdingGift !== it.type ? 120 : 100);
          const prefix = d.holdingGift && d.holdingGift !== it.type ? "換成" : "拿到";
          addFloat(it.x, it.y - 26, `${prefix} ${def.short}！+${gained}`, def.color);
          d.holdingGift = it.type;
          sound.playGiftPickup();
          spawnParticles(it.x, it.y, def.color, 9, "star");
          if (Math.random() < 0.65) AI.say(d, AI.pickRandom(C.QUOTES.dongGiftPickup), 1.9);
        } else {
          const gained = bumpScore(def.score);
          sound.playPickup(state.combo);
          spawnParticles(it.x, it.y, def.color, 7, def.id === "candy" ? "heart" : "star");
          if (def.id === "candy") {
            state.affection = Math.min(100, state.affection + def.affection);
            d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + def.staminaRestore);
            addFloat(it.x, it.y - 26, `歐趴糖 +${def.affection}% 心動`, "#ec4899");
          } else if (def.id === "chicken") {
            d.chickenTimer = Math.max(d.chickenTimer, C.PLAYER.chickenDuration);
            d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + def.staminaRestore);
            addFloat(it.x, it.y - 26, `🍗 好吃雞排加速！+${gained}`, "#c2410c");
          } else if (def.id === "coffee") {
            d.coffeeTimer = Math.max(d.coffeeTimer, C.PLAYER.coffeeDuration);
            addFloat(it.x, it.y - 26, `☕ 台大咖啡加速！+${gained}`, "#92400e");
          } else if (def.id === "bottlecap") {
            addCap(d, "straight");
            addFloat(it.x, it.y - 26, `⚾ 快速直球 +1`, "#1d4ed8");
          } else if (def.id === "cap_curve") {
            addCap(d, "curve");
            addFloat(it.x, it.y - 26, `🌀 變化曲球 +1`, "#0284c7");
          } else if (def.id === "cap_gold") {
            addCap(d, "homerun");
            addFloat(it.x, it.y - 26, `🌟 金蓋全壘打球！`, "#d97706");
          } else if (def.id === "decoy") {
            d.decoys = Math.min(C.PLAYER.maxDecoys, d.decoys + 1);
            addFloat(it.x, it.y - 26, `🀄 maj誘餌 +1`, "#0f766e");
          } else if (def.id === "mahjong_card") {
            d.shield = true;
            addFloat(it.x, it.y - 26, `🛡 免死金牌啟動！`, "#0284c7");
          } else if (def.id === "dice") {
            applyDiceBuff(d, it);
          }
          if (Math.random() < 0.4 && d.bubbleTimer <= 0) {
            AI.say(d, AI.pickRandom(C.QUOTES.dongPickup), 1.6);
          }
        }
        state.items.splice(i, 1);
        if (handleAffectionThreshold()) return;
      }
    }

    // 定期補道具
    state.itemRespawnTimer -= dt;
    if (state.itemRespawnTimer <= 0 && state.items.length < state.stage.targetItems) {
      const hasGift = state.items.some((it) => C.ITEMS[it.type].isGift);
      if (!hasGift) {
        const giftPool = ["boba", "rose", "hotpot", "ticket"];
        spawnItem(giftPool[Math.floor(Math.random() * giftPool.length)]);
      } else {
        spawnItem();
      }
      state.itemRespawnTimer = state.gameMode === "endless" ? 1.8 : 2.3;
    }

    for (let i = state.decoys.length - 1; i >= 0; i--) {
      if (!state.decoys[i].active) state.decoys.splice(i, 1);
    }

    if (updateProjectiles(dt)) return;

    const pitchActive = isEnemyPitchActive();
    const diff = getDiff();
    AI.updateCL(state.cl, dt, {
      dong: d, xiaocens: state.xiaocens, stage: state.stage,
      isAttract: false, worldW: state.worldW, worldH: state.worldH,
    });
    for (let i = 0; i < state.xiaocens.length; i++) {
      AI.updateXiaocen(state.xiaocens[i], dt, {
        dong: d, stage: state.stage, decoys: state.decoys, isAttract: false,
        sound, spawnParticles, addShake, addFloat,
        worldW: state.worldW, worldH: state.worldH,
        speedScale: state.speedScale,
        sightBonus: state.sightBonus,
        lungeCdScale: state.lungeCdScale,
        allowEnemyPitch: pitchActive,
        enemyPitchCd: diff.enemyPitchCd,
        onEnemyPitch: spawnEnemyPitch,
      });
    }
    for (let i = 0; i < state.npcs.length; i++) {
      AI.updateNPC(state.npcs[i], dt, {
        dong: d, xiaocens: state.xiaocens, stage: state.stage,
        isAttract: false, worldW: state.worldW, worldH: state.worldH,
        sound, spawnParticles, addFloat, bumpScore,
      });
    }

    // 董董與 CL 心動互動
    const dCL = P.dist(d.x, d.y, state.cl.x, state.cl.y);
    if (dCL < C.CL.auraRadius && state.cl.loveCooldown <= 0) {
      const holding = d.holdingGift;
      if (holding) {
        const g = C.ITEMS[holding];
        d.holdingGift = null;
        state.giftsDelivered += 1;
        state.affection = Math.min(100, state.affection + g.affection);
        const gained = bumpScore(g.score);
        sound.playLove(true);
        state.hitstop = 0.06;
        addShake(5);
        spawnParticles(state.cl.x, state.cl.y, "#ec4899", 16, "heart");
        addFloat(state.cl.x, state.cl.y - 48, `${g.icon} 心動 +${g.affection}%！+${gained}`, "#be185d");
        AI.say(state.cl, AI.pickRandom(C.QUOTES.clGift), 2.5);

        for (let i = 0; i < state.xiaocens.length; i++) {
          const xc = state.xiaocens[i];
          if (g.stunXiaocen || P.dist(state.cl.x, state.cl.y, xc.x, xc.y) < 360) {
            xc.state = "stun";
            xc.stateTimer = g.stunXiaocen || 1.1;
            AI.say(xc, AI.pickRandom(C.QUOTES.xiaocenStun), 1.8);
            spawnParticles(xc.x, xc.y, "#fde047", 9, "star");
          }
          if (g.slowXiaocen) xc.slowTimer = Math.max(xc.slowTimer, g.slowXiaocen);
        }
      } else {
        state.affection = Math.min(100, state.affection + C.CL.baseInteractGain);
        const gained = bumpScore(C.CL.baseInteractScore);
        sound.playLove(false);
        spawnParticles(state.cl.x, state.cl.y, "#f472b6", 10, "heart");
        addFloat(state.cl.x, state.cl.y - 46, `❤ 心動 +${C.CL.baseInteractGain}%！+${gained}`, "#db2777");
        AI.say(state.cl, AI.pickRandom(C.QUOTES.clHug), 2.2);
      }

      state.cl.loveCooldown = C.CL.loveCooldown;
      state.cl.shyTimer = 2.6;
      const farWps = state.stage.clWaypoints.slice().sort(
        (a, b) => P.dist(b.x, b.y, d.x, d.y) - P.dist(a.x, a.y, d.x, d.y)
      );
      state.cl.escapeTarget = farWps[Math.floor(Math.random() * Math.min(2, farWps.length))];

      if (handleAffectionThreshold()) return;
    }

    // 險閃與碰撞檢查
    for (let i = 0; i < state.xiaocens.length; i++) {
      const xc = state.xiaocens[i];
      const dXC = P.dist(d.x, d.y, xc.x, xc.y);
      const hitDist = d.radius + xc.radius - 6;

      if (
        d.dashTimer > 0
        && dXC > hitDist
        && dXC < C.XIAOCEN.nearMissRadius
        && xc.nearMissCooldown <= 0
        && xc.state !== "stun"
      ) {
        xc.nearMissCooldown = C.XIAOCEN.nearMissCooldown;
        state.nearMisses += 1;
        d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + 35);
        const gained = bumpScore(180);
        sound.playNearMiss();
        state.hitstop = 0.04;
        addFloat(d.x, d.y - 44, `⚡ 險閃${xc.isPhantom ? "聖人" : "小岑"}！+${gained}`, "#0284c7");
        AI.say(d, AI.pickRandom(C.QUOTES.dongNearMiss), 1.5);
        spawnParticles(d.x, d.y, "#38bdf8", 9, "star");
      }

      if (dXC < hitDist && d.invulnTimer <= 0 && xc.state !== "stun" && xc.state !== "decoy") {
        if (d.shield) {
          d.shield = false;
          d.invulnTimer = 1.25;
          xc.state = "stun";
          xc.stateTimer = 1.3;
          addShake(7);
          sound.playShieldBreak();
          addFloat(d.x, d.y - 42, "🛡 免死金牌擋下！", "#0284c7");
          spawnParticles(d.x, d.y, "#38bdf8", 12, "star");
        } else {
          xc.state = "stun";
          xc.stateTimer = 0.95;
          if (damageDong(xc.x, xc.y, "血虧 -1❤")) return;
        }
        break;
      }
    }

    // 攝影機平滑跟隨（適應直向與橫向螢幕）
    const targetScale = computeTargetScale();
    state.cam.scale += (targetScale - state.cam.scale) * (1 - Math.exp(-6 * dt));
    const lookX = d.x + d.vx * 0.16;
    const lookY = d.y + d.vy * 0.16;
    state.cam.x += (lookX - state.cam.x) * (1 - Math.exp(-7 * dt));
    state.cam.y += (lookY - state.cam.y) * (1 - Math.exp(-7 * dt));
    clampCamera();

    syncHUD();
  }

  // ---------- 鍵盤、滑鼠點擊投球、背景自動暫停與手機觸控 ----------
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.mode === "playing") {
      togglePause();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);
    sound.unlock();

    if (code === "KeyM") {
      sound.toggleMute();
      updateMuteLabels();
      return;
    }
    if (code === "KeyP" || code === "Escape") {
      if (!scrBoard.classList.contains("hidden")) {
        showOnlyOverlay(prevOverlayBeforeBoard);
        return;
      }
      togglePause();
      return;
    }
    if (state.mode === "playing") {
      if (code === "Space" || code === "ShiftLeft" || code === "ShiftRight") {
        dashQueued = true;
      } else if (code === "KeyE" || code === "KeyQ") {
        decoyQueued = true;
      } else if (code === "KeyF") {
        capManualAngle = null;
        capQueued = true;
      }
    } else if (state.mode === "intermission" && (code === "Enter" || code === "Space")) {
      startNextStage();
    } else if (state.mode === "title" && code === "Enter") {
      startGame(selectedStartStage, selectedMode);
    }
  });

  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  // 桌機點擊畫面可直接朝滑鼠方向投出瓶蓋棒球！
  canvas.addEventListener("pointerdown", (e) => {
    if (isMobile || state.mode !== "playing" || e.button !== 0) return;
    sound.unlock();
    const worldX = (e.clientX - vw / 2) / state.cam.scale + state.cam.x;
    const worldY = (e.clientY - vh / 2) / state.cam.scale + state.cam.y;
    capManualAngle = Math.atan2(worldY - state.dong.y, worldX - state.dong.x);
    capQueued = true;
  });

  // 虛擬搖桿（擴大觸控範圍，支援靈敏單手操控）
  const joyZone = document.getElementById("joystick-zone");
  const joyKnob = document.getElementById("joystick-knob");
  let joyPointerId = null;
  let joyOrigin = { x: 0, y: 0 };

  joyZone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    joyPointerId = e.pointerId;
    const rect = joyZone.getBoundingClientRect();
    joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joyZone.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  joyZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPointerId) return;
    updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    touchVec.x = 0;
    touchVec.y = 0;
    joyKnob.style.transform = "translate(-50%, -50%)";
  };
  joyZone.addEventListener("pointerup", resetJoy);
  joyZone.addEventListener("pointercancel", resetJoy);

  function updateJoy(cx, cy) {
    const maxR = 44;
    const dx = cx - joyOrigin.x;
    const dy = cy - joyOrigin.y;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, d);
    const ang = Math.atan2(dy, dx);
    const ox = Math.cos(ang) * clamped;
    const oy = Math.sin(ang) * clamped;
    joyKnob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
    touchVec.x = clamped > 5 ? ox / maxR : 0;
    touchVec.y = clamped > 5 ? oy / maxR : 0;
  }

  document.getElementById("touch-dash").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    dashQueued = true;
  });
  document.getElementById("touch-decoy").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    decoyQueued = true;
  });
  elTouchCap.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    capManualAngle = null;
    capQueued = true;
  });

  // 模式切換
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedMode = btn.dataset.mode === "endless" ? "endless" : "story";
      elStoryPicker.classList.toggle("hidden", selectedMode === "endless");
      elEndlessInfo.classList.toggle("hidden", selectedMode !== "endless");
      sound.unlock();
      sound.playClick();
      if (state.mode === "title") loadStage(selectedStartStage, true, selectedMode);
    });
  });

  // 難度切換（記住玩家偏好）
  function applyDiffButtons() {
    document.querySelectorAll(".diff-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.diff === selectedDiff);
    });
  }
  applyDiffButtons();

  document.querySelectorAll(".diff-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.diff;
      if (!C.DIFFICULTIES[next]) return;
      selectedDiff = next;
      saveDiff(next);
      applyDiffButtons();
      sound.unlock();
      sound.playClick();
      if (state.mode === "title") loadStage(selectedStartStage, true, selectedMode);
    });
  });

  // 關卡選擇
  document.querySelectorAll(".stage-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".stage-chip").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedStartStage = Number(btn.dataset.stage) || 0;
      sound.unlock();
      sound.playClick();
      if (state.mode === "title" && selectedMode === "story") {
        loadStage(selectedStartStage, true, "story");
      }
    });
  });

  document.getElementById("btn-start").addEventListener("click", () => startGame(selectedStartStage, selectedMode));
  document.getElementById("btn-next-stage").addEventListener("click", startNextStage);
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-pause").addEventListener("click", togglePause);
  document.getElementById("btn-pause-restart").addEventListener("click", restartCurrentStage);
  document.getElementById("btn-restart-quick").addEventListener("click", restartCurrentStage);
  document.getElementById("btn-pause-home").addEventListener("click", goHome);
  document.getElementById("btn-end-home").addEventListener("click", goHome);
  document.getElementById("btn-play-again").addEventListener("click", () => startGame(0, state.gameMode));
  elDecoyBtn.addEventListener("click", () => { sound.unlock(); decoyQueued = true; });
  elCapBtn.addEventListener("click", () => { sound.unlock(); capManualAngle = null; capQueued = true; });

  const toggleMute = () => {
    sound.unlock();
    sound.toggleMute();
    updateMuteLabels();
  };
  document.getElementById("btn-mute").addEventListener("click", toggleMute);
  document.getElementById("btn-title-mute").addEventListener("click", toggleMute);

  const openBoard = (from) => {
    sound.unlock();
    sound.playClick();
    prevOverlayBeforeBoard = from;
    renderBoard();
    showOnlyOverlay(scrBoard);
  };
  document.getElementById("btn-open-board").addEventListener("click", () => openBoard(scrTitle));
  document.getElementById("btn-end-board").addEventListener("click", () => openBoard(scrEnd));
  document.getElementById("btn-close-board").addEventListener("click", () => {
    sound.playClick();
    showOnlyOverlay(prevOverlayBeforeBoard);
  });
  document.getElementById("btn-clear-board").addEventListener("click", () => {
    saveBoard([]);
    renderBoard();
    sound.playClick();
  });

  document.getElementById("save-score-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!lastRunRecord) return;
    const rawName = document.getElementById("player-name").value.trim() || "董庭維";
    const list = loadBoard();
    list.push({ ...lastRunRecord, name: rawName });
    list.sort((a, b) => (b.score - a.score) || ((b.wave || 0) - (a.wave || 0)) || (a.timeSec - b.timeSec));
    saveBoard(list);
    document.getElementById("save-score-form").classList.add("hidden");
    document.getElementById("save-msg").classList.remove("hidden");
    sound.playPickup(3);
  });

  // 啟動主迴圈
  loadStage(0, true, "story");
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    R.render(ctx, vw, vh, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
