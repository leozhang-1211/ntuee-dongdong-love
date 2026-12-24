// 《董董追愛大作戰》v4：聚焦 CL 心願禮物與當面告白、雙壞人（小岑＋黃昱翔）防卡牆包夾、高難度平衡與瓶蓋棒球輔助
(function () {
  const C = window.NTUEE_CONSTANTS;
  const STAGES = window.NTUEE_STAGES;
  const ENDLESS_MAP = window.NTUEE_ENDLESS_MAP;
  const P = window.NTUEE_PHYSICS;
  const AI = window.NTUEE_AI;
  const R = window.NTUEE_RENDERER;

  const STORAGE_KEY = "ntuee_love_chase_board_v1";
  const DIFF_KEY = "ntuee_love_chase_diff_v1";
  const GIFT_KEYS = ["boba", "rose", "hotpot", "ticket"];
  const BEAR_ID = "azhengbear";
  const BEAR_DROPS = ["dryer", "sashimi", "safe_snack"];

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

  const elHudTop = elHud.querySelector(".hud-top");
  const elTouchActions = elTouch.querySelector(".touch-actions");
  const elTouchDash = document.getElementById("touch-dash");
  const elJoyZone = document.getElementById("joystick-zone");
  const elJoyBase = document.getElementById("joystick-base");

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
  let selectedMode = "endless";
  let selectedDiff = loadSavedDiff();
  let selectedStartStage = 0;
  let prevOverlayBeforeBoard = scrTitle;
  let lastRunRecord = null;
  let enemyIdCounter = 1;
  // 手機自適應畫質：偵測到掉幀時自動降低解析度，維持流暢
  let dprCap = isMobile ? 1.5 : 2;
  let perfAccum = 0;
  let perfFrames = 0;
  let hudMeasureTimer = 0;

  const state = {
    mode: "title", // title / playing / paused / intermission / victory / defeat
    gameMode: "endless",
    difficulty: selectedDiff,
    isMobile,
    hudTop: 0,
    hudBottom: 0,
    camTarget: 1,
    stageIndex: 0,
    stage: STAGES[0],
    worldW: C.WORLD_W,
    worldH: C.WORLD_H,
    maxHp: C.PLAYER.maxHp,
    wave: 1,
    speedScale: 1.0,
    sightBonus: 0,
    lungeCdScale: 1.0,
    confessPhase: false,
    waveBannerText: "",
    waveBannerTimer: 0,
    time: 0,
    runTime: 0,
    score: 0,
    combo: 0,
    comboTimer: 0,
    affection: 0,
    giftsDelivered: 0,
    wishGiftsHit: 0,
    nearMisses: 0,
    hitsTaken: 0,
    strikeouts: 0,
    hitStreak: 0,
    hitStreakTimer: 0,
    homeRuns: 0,
    lockerCd: 0,
    mahjongEvent: {
      active: false,
      x: 0,
      y: 0,
      timer: 0,
      cooldown: 16,
      claimed: false,
      banterTimer: 0,
      banterIdx: 0,
      seats: [],
    },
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
      if (saved === "hard") return "hard";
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
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hudMeasureTimer = 0;
  }

  // 量測 HUD 上緣與觸控按鈕下緣，讓雷達、方向箭頭與橫幅不被遮住
  function measureHudInsets() {
    if (elHud.classList.contains("hidden")) return;
    let top = elHudTop.getBoundingClientRect().bottom;
    if (!elMobileBar.classList.contains("hidden")) {
      top = Math.max(top, elMobileBar.getBoundingClientRect().bottom);
    }
    state.hudTop = Math.min(Math.round(vh * 0.42), Math.round(top));
    let bottom = 0;
    if (isMobile && !elTouch.classList.contains("hidden")) {
      let minTop = elTouchActions.getBoundingClientRect().top;
      if (!elJoyZone.classList.contains("active")) {
        minTop = Math.min(minTop, elJoyBase.getBoundingClientRect().top);
      }
      bottom = Math.min(Math.round(vh * 0.42), Math.max(0, vh - minTop));
    }
    state.hudBottom = Math.round(bottom);
  }

  function buzz(ms) {
    if (!isMobile || !navigator.vibrate) return;
    try {
      navigator.vibrate(ms);
    } catch (_) {
      // 部分瀏覽器不支援震動
    }
  }

  // HUD 只在數值改變時才寫入 DOM，避免每幀重排造成手機卡頓
  function setText(el, txt) {
    if (el._t !== txt) {
      el._t = txt;
      el.textContent = txt;
    }
  }

  function setStyle(el, prop, val) {
    const k = "_s_" + prop;
    if (el[k] !== val) {
      el[k] = val;
      if (prop.startsWith("--")) el.style.setProperty(prop, val);
      else el.style[prop] = val;
    }
  }
  window.addEventListener("resize", resize);
  resize();

  function addCap(d, capType = "straight") {
    if (!d) return false;
    if (d.capQueue.length < C.PLAYER.maxCaps) {
      d.capQueue.push(capType);
    } else if (capType !== "straight") {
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

  function pickWishGift(exclude = null) {
    const pool = GIFT_KEYS.filter((k) => k !== exclude);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function makeVillain(x, y, variant = "xiaocen", isPhantom = false) {
    return {
      uid: enemyIdCounter++,
      variant, // "xiaocen" | "yuxiang"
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
      lungeCooldown: 1.8 + Math.random() * 1.2,
      pitchCooldown: 2.0 + Math.random() * 1.4,
      slowTimer: 0,
      stunImmuneTimer: 0,
      nearMissCooldown: 0,
      decoyTarget: null,
      isPhantom,
      slideSign: Math.random() < 0.5 ? 1 : -1,
      slideLock: 0,
      unstuckTimer: 0,
      bubble: "",
      bubbleTimer: 0,
      chatterTimer: variant === "yuxiang" ? 1.4 : 2.1,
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
      xiaoqiuSlowTimer: 0,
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
      confessTimer: 2.2,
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
      wishGift: pickWishGift(),
      confessSpotlight: false,
      slideSign: 1,
      slideLock: 0,
      unstuckTimer: 0,
      bubble: "",
      bubbleTimer: 0,
    };

    const xc = makeVillain(stage.spawns.xiaocen.x, stage.spawns.xiaocen.y, "xiaocen", false);
    xc.wpIndex = 0;
    const villains = [xc];

    // 劇情模式第 2、3 關立刻有黃昱翔；第 1 關與無限模式 Wave 1 先讓小岑單獨暖身！
    if (stage.spawns.partner && state.gameMode !== "endless") {
      const partner = makeVillain(stage.spawns.partner.x, stage.spawns.partner.y, "yuxiang", false);
      partner.wpIndex = Math.floor(stage.xiaocenWaypoints.length / 2);
      villains.push(partner);
    }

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
      actionCd: cm.id === "xiaoqiu" ? 1.8 : 0,
      bonkTimer: 0,
      mahjongSeat: null,
      isTempMahjong: false,
      slideSign: idx % 2 === 0 ? 1 : -1,
      slideLock: 0,
      unstuckTimer: 0,
      bubble: "",
      bubbleTimer: 0,
    }));

    for (const n of npcs) {
      if (n.id === BEAR_ID) initBear(n, 5.0);
    }

    return { d, cl, villains, npcs };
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

  function spawnYellowRibbons(x, y, count = 18) {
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
    // 無限模式後段波數的難度爬升較緩（原本 W5、W6 以後會太陣岭）
    const waveSpeed = state.gameMode === "endless" ? Math.min(1.55, 1 + (wave - 1) * 0.07) : 1.0;
    const waveSight = state.gameMode === "endless" ? Math.min(90, (wave - 1) * 11) : 0;
    const waveLunge = state.gameMode === "endless" ? Math.max(0.64, 1 - (wave - 1) * 0.055) : 1.0;
    state.speedScale = Math.min(1.62, diff.speedMult * waveSpeed);
    state.sightBonus = Math.max(-10, diff.sightDelta + waveSight);
    state.lungeCdScale = Math.max(0.5, diff.lungeCdMult * waveLunge);
  }

  function isEnemyPitchActive() {
    const diff = getDiff();
    if (!diff.allowEnemyPitch) return false;
    if (state.gameMode === "endless") return state.wave >= diff.endlessPitchWave;
    return diff.id === "hard" ? true : state.stageIndex >= 1;
  }

  function ensureWishGiftOnMap() {
    if (!state.cl || !state.cl.wishGift || !state.dong) return;
    if (state.dong.holdingGift === state.cl.wishGift) return;
    if (state.items.some((it) => it.type === state.cl.wishGift)) return;
    spawnItem(state.cl.wishGift);
  }

  function seedStageItems() {
    if (state.cl && state.cl.wishGift) spawnItem(state.cl.wishGift);
    spawnItem("boba");
    spawnItem("rose");
    spawnItem("hotpot");
    spawnItem("ticket");
    spawnItem("candy");
    spawnItem("chicken");
    if (state.gameMode === "endless") {
      spawnItem("bottlecap");
      spawnItem("dice");
      spawnItem("decoy");
      spawnItem("mahjong_card");
    } else {
      spawnItem("coffee");
      spawnItem("decoy");
    }
    while (state.items.length < state.stage.targetItems) {
      spawnItem();
    }
  }

  function computeTargetScale() {
    if (vw < vh) {
      // 直向手機拉遠視野，搭配右上迷你雷達與心願箭頭，完整掌握整張地圖！
      return Math.max(0.44, Math.min(0.68, vw / 790));
    }
    if (isMobile && vh < 560) {
      // 橫向手機高度很矮：再拉遠一點，上下才看得到壞人
      return Math.max(0.5, Math.min(0.82, vh / 640));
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
    const { d, cl, villains, npcs } = createActors(state.stage);

    if (!resetRunStats) {
      d.hp = Math.min(getDiff().hp, prevHp + 1);
      d.capQueue = prevQueue.slice(0, C.PLAYER.maxCaps);
      if (d.capQueue.length < 1) addCap(d, "straight");
      d.caps = d.capQueue.length;
    }

    state.dong = d;
    state.cl = cl;
    state.xiaocens = villains;
    state.npcs = npcs;
    state.affection = 0;
    state.confessPhase = false;
    state.items = [];
    state.decoys = [];
    state.projectiles = [];
    state.enemyProjectiles = [];
    state.particles = [];
    state.floats = [];
    state.lockerCd = 0;
    state.mahjongEvent = {
      active: false,
      x: 0,
      y: 0,
      timer: 0,
      cooldown: state.gameMode === "endless" ? 15 : 18,
      claimed: false,
      banterTimer: 0,
      banterIdx: 0,
      seats: [],
    };
    state.itemRespawnTimer = 1.6;
    state.comboTimer = 0;
    state.waveBannerText = "";
    state.waveBannerTimer = 0;

    if (resetRunStats) {
      state.score = 0;
      state.combo = 0;
      state.runTime = 0;
      state.giftsDelivered = 0;
      state.wishGiftsHit = 0;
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
    state.camTarget = state.cam.scale;
    hudMeasureTimer = 0;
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
    const wish = C.ITEMS[state.cl.wishGift];
    if (wish) AI.say(state.cl, `好想收到${wish.icon}${wish.short}喔～`, 3.0);
    if (mode === "endless") {
      state.waveBannerText = `♾️ Wave 1 開戰！雙壞人包夾（${getDiff().label}）`;
      state.waveBannerTimer = 2.5;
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
    const wish = C.ITEMS[state.cl.wishGift];
    if (wish) AI.say(state.cl, `這關想收到${wish.icon}${wish.short}～`, 2.8);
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

  function findNearestEnemy(fromX, fromY, maxDist, ignoreStun = true, includeBear = false) {
    let target = null;
    let best = maxDist;
    if (includeBear) {
      for (let i = 0; i < state.npcs.length; i++) {
        const b = state.npcs[i];
        if (!b.isBear || (ignoreStun && b.stunTimer > 0)) continue;
        if (b.bearState === "wander" && b.fullTimer <= 0 && P.dist(fromX, fromY, b.x, b.y) > 230) continue;
        const dist = P.dist(fromX, fromY, b.x, b.y);
        if (dist < best) {
          best = dist;
          target = b;
        }
      }
    }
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

  function tryPitchOrSwing(manualAngle = null) {
    const d = state.dong;
    if (!d || state.mode !== "playing") return;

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
        spawnYellowRibbons(ep.x, ep.y, 12);
        addFloat(ep.x, ep.y - 34, `💥 反殺揮擊！+${pts}`, "#d97706");
        AI.say(d, AI.pickRandom(C.QUOTES.dongHomeRun), 1.8);
      }
    }
    if (deflected) return;

    if (d.capQueue.length <= 0) {
      if (d.swingCd <= 0) {
        d.swingTimer = 0.18;
        d.swingCd = C.PLAYER.swingCooldown;
        addFloat(d.x, d.y - 38, "去 Jerry 櫃子補瓶蓋⚾", "#1d4ed8");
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
      const target = findNearestEnemy(d.x, d.y, 560, true, true);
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
      life: capType === "homerun" ? 1.65 : 1.4,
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
    addFloat(d.x, d.y - 38, `${cap.icon} 投出${cap.short}牽制！`, cap.rim);
    syncHUD();
  }

  function spawnEnemyPitch(xc, ang) {
    const spd = state.difficulty === "hard" ? 455 : 385;
    state.enemyProjectiles.push({
      x: xc.x + Math.cos(ang) * 22,
      y: xc.y + Math.sin(ang) * 22,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: 12,
      life: 2.3,
      reflected: false,
      owner: "villain",
    });
    sound.playEnemyPitch();
    spawnParticles(xc.x, xc.y, xc.variant === "yuxiang" ? "#f87171" : "#c084fc", 6, "dot");
  }

  function spawnXiaoQiuPitch(npc, ang) {
    const spd = 420;
    state.enemyProjectiles.push({
      x: npc.x + Math.cos(ang) * 22,
      y: npc.y + Math.sin(ang) * 22,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: 11,
      life: 2.1,
      reflected: false,
      owner: "xiaoqiu",
    });
    sound.playCapThrow(false);
    spawnParticles(npc.x, npc.y, "#fdba74", 5, "star");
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
    const clone = makeVillain(bestWp.x, bestWp.y, "xiaocen", true);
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
    state.cl.wishGift = pickWishGift(state.cl.wishGift);
    const waveBonus = Math.round(500 * state.wave * getDiff().scoreMult);
    state.score += waveBonus;

    for (let i = 0; i < state.xiaocens.length; i++) {
      const xc = state.xiaocens[i];
      xc.state = "stun";
      xc.stateTimer = 1.25;
      spawnParticles(xc.x, xc.y, "#fde047", 10, "star");
    }

    let extraBanner = "";
    if (state.wave === 2 && state.stage.spawns.partner && !state.xiaocens.some((v) => v.variant === "yuxiang")) {
      const partner = makeVillain(state.stage.spawns.partner.x, state.stage.spawns.partner.y, "yuxiang", false);
      AI.say(partner, "我姓岑，嘿嘿來了！", 2.4);
      state.xiaocens.push(partner);
      spawnParticles(partner.x, partner.y, "#f87171", 16, "star");
      addFloat(partner.x, partner.y - 46, "⚠ 黃昱翔登場包夾！", "#b91c1c");
      sound.playAlert();
      extraBanner = " · 黃昱翔登場！";
    } else if (state.wave === 5 && state.xiaocens.length < 3) {
      spawnPhantomXiaoCen();
      extraBanner = " · 紫微聖人登場！";
    } else if (state.wave === 9 && state.xiaocens.length < 4) {
      spawnPhantomXiaoCen();
      extraBanner = " · 第二尊紫微聖人！";
    }

    if (state.wave === 3 && spawnBear()) {
      extraBanner += " · 阿正熊登場！";
    }

    if (!state.items.some((it) => C.ITEMS[it.type].isGift)) spawnItem(state.cl.wishGift);
    ensureWishGiftOnMap();
    while (state.items.length < state.stage.targetItems) spawnItem();

    state.waveBannerText = `💖 Wave ${state.wave}！+${waveBonus} · 回 1❤${extraBanner}`;
    state.waveBannerTimer = 2.6;
    spawnParticles(state.cl.x, state.cl.y, "#ec4899", 18, "heart");
    addShake(7);
    sound.playStageClear();
    AI.say(d, AI.pickRandom(C.QUOTES.dongConfess), 2.1);
    AI.say(state.cl, `Wave ${state.wave} 我只想要${C.ITEMS[state.cl.wishGift].icon}${C.ITEMS[state.cl.wishGift].short}！`, 2.6);
    syncHUD();
  }

  function handleAffectionThreshold() {
    if (state.affection < 100) return false;
    if (state.gameMode === "endless") {
      advanceWave();
      return false;
    }
    if (!state.confessPhase) {
      // 破關模式核心高潮：集滿 100% 後必須親自衝到 CL 身邊「當面告白」！
      state.confessPhase = true;
      for (let i = 0; i < state.xiaocens.length; i++) {
        state.xiaocens[i].state = "stun";
        state.xiaocens[i].stateTimer = Math.max(state.xiaocens[i].stateTimer, 1.0);
      }
      sound.playLove(true);
      spawnParticles(state.cl.x, state.cl.y, "#ec4899", 20, "heart");
      AI.say(state.cl, AI.pickRandom(C.QUOTES.clConfessReady), 3.2);
      AI.say(state.dong, "真，這次包有的！衝去告白！", 2.5);
      addFloat(state.cl.x, state.cl.y - 52, "💖 心動滿了！快來當面告白！", "#be185d");
      syncHUD();
    }
    return false;
  }

  function completeStage() {
    state.confessPhase = false;
    sound.pauseBgm();
    if (state.stageIndex < STAGES.length - 1) {
      sound.playStageClear();
      state.mode = "intermission";
      elTouch.classList.add("hidden");
      elMobileBar.classList.add("hidden");
      document.getElementById("inter-badge").textContent = `💖 Stage ${state.stageIndex + 1} 告白過關 · ${getDiff().label}`;
      document.getElementById("inter-title").textContent = `${state.stage.shortName} 當面告白成功！`;
      document.getElementById("inter-quote").textContent = state.stage.clearQuote;
      document.getElementById("inter-stats").innerHTML = `
        <div class="stat-box"><small>目前分數</small><strong>${state.score.toLocaleString()}</strong></div>
        <div class="stat-box"><small>送禮 / 心願命中</small><strong>${state.giftsDelivered} / ${state.wishGiftsHit}</strong></div>
      `;
      showOnlyOverlay(scrInter);
    } else {
      finishRun(true);
    }
  }

  function computeRank(won) {
    if (state.gameMode === "endless") {
      if (state.wave >= 6 || state.score >= 12000) return { rank: "S+", title: "系 K 追愛雙壞人剋星！" };
      if (state.wave >= 4 || state.score >= 7000) return { rank: "S", title: "太舒服啦・無敵情聖" };
      if (state.wave >= 3 || state.score >= 4000) return { rank: "A", title: "博理看球全場 MVP" };
      if (state.wave >= 2) return { rank: "B", title: "順利熱身・再拼一波" };
      return { rank: "C", title: "血虧！被小岑＆黃昱翔堵死" };
    }
    if (!won) return { rank: "C", title: "血虧！差一步就能當面告白" };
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
    if (won || (isEndless && state.wave >= 3)) sound.playVictory();
    else sound.playDefeat();

    const badge = document.getElementById("end-badge");
    if (isEndless) {
      badge.className = "badge-pill gold";
      badge.textContent = `♾️ 無限結算 · ${diff.icon}${diff.label} · Wave ${state.wave}`;
    } else {
      badge.className = won ? "badge-pill gold" : "badge-pill danger";
      badge.textContent = won ? `💖 當面告白成功！（${diff.label}）` : `💔 被雙壞人攔截了…（${diff.label}）`;
    }

    document.getElementById("end-title").textContent = title;
    const rankEl = document.getElementById("end-rank");
    rankEl.textContent = rank;
    rankEl.className = won || isEndless ? "rank-stamp" : "rank-stamp fail";

    document.getElementById("end-subtitle").textContent = isEndless
      ? `董董：「血虧，我可能起不來🥲」黃昱翔擊掌小岑：「Yeh，這局守住了！」你撐到 Wave ${state.wave}、送出 ${state.giftsDelivered} 份禮物（${state.wishGiftsHit} 份心願命中）！`
      : won
        ? "夕陽映著醉月湖波光，董董突破重圍衝到 CL 面前親口告白。CL 微笑點頭：「真！謝謝董董，我們在一起吧！」小岑跟黃昱翔在後面默默愣住：「甚麼…」"
        : "小岑與黃昱翔聯手擋在路中間：「maj? 想跟 CL 告白？先過我們這關！」董董：「Nahhh 我下跪…」";

    const sec = state.runTime.toFixed(1);
    document.getElementById("end-stats").innerHTML = `
      <div class="stat-box"><small>總分數 (${diff.scoreMult}×)</small><strong>${state.score.toLocaleString()}</strong></div>
      <div class="stat-box"><small>${isEndless ? "最高波 / 存活" : "告白耗時"}</small><strong>${isEndless ? `W${state.wave} · ` : ""}${sec}s</strong></div>
      <div class="stat-box"><small>送禮 / 心願</small><strong>${state.giftsDelivered} / ${state.wishGiftsHit}</strong></div>
      <div class="stat-box"><small>三振 K / 險閃</small><strong>K${state.strikeouts} / ${state.nearMisses}</strong></div>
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

  function isCloudBoard() {
    const u = (C.LEADERBOARD_API_URL || "").trim();
    return u.startsWith("https://");
  }

  function renderBoardRows(list) {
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

  async function renderBoard() {
    const statusEl = document.getElementById("board-status");
    const clearBtn = document.getElementById("btn-clear-board");
    const cloud = isCloudBoard();
    clearBtn.classList.toggle("hidden", cloud);

    renderBoardRows(loadBoard());
    if (!cloud) {
      statusEl.textContent = "💾 本機排行榜（僅顯示此裝置紀錄）";
      return;
    }
    statusEl.textContent = "⏳ 正在讀取全服雲端排行榜…";
    try {
      const resp = await fetch(C.LEADERBOARD_API_URL.trim(), { method: "GET" });
      const data = await resp.json();
      if (data && data.ok && Array.isArray(data.rows)) {
        renderBoardRows(data.rows);
        statusEl.textContent = `☁️ 全服共用排行榜（前 ${data.rows.length} 名）`;
      } else {
        throw new Error("Invalid response");
      }
    } catch (_) {
      statusEl.textContent = "⚠ 雲端暫時無法連線，先顯示本機紀錄";
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function syncHUD() {
    if (!state.dong) return;
    const d = state.dong;
    const diff = getDiff();
    const isEndless = state.gameMode === "endless";
    const compact = vw < 720;

    setText(elHp, "❤️".repeat(Math.max(0, d.hp)) + "🤍".repeat(Math.max(0, state.maxHp - d.hp)));
    setText(elStage, isEndless ? `無限 · W${state.wave}` : compact ? `${state.stageIndex + 1}·${state.stage.shortName}` : state.stage.name);
    setText(elDiffPill, `${diff.icon} ${diff.label}`);
    elWavePill.classList.toggle("hidden", !isEndless);
    if (isEndless) {
      setText(elWavePill, compact ? `${Math.floor(state.runTime)}s·敵${state.xiaocens.length}` : `${Math.floor(state.runTime)}s · 敵×${state.xiaocens.length}`);
    }

    if (state.confessPhase) {
      setText(elAffLabel, compact ? "💖 衝去告白！" : "💖 快衝去跟 CL 當面告白！");
    } else {
      setText(elAffLabel, isEndless ? `❤ Wave ${state.wave} 心動` : "❤ CL 心動值");
    }

    setText(elScore, state.score.toLocaleString());
    const showCombo = state.combo >= 2 && state.comboTimer > 0;
    if (showCombo) {
      setText(elCombo, `×${(1 + (state.combo - 1) * 0.25).toFixed(2).replace(/\.00$/, "")}`);
    }
    elCombo.classList.toggle("hidden", !showCombo);

    const pct = Math.min(100, Math.round(state.affection));
    setText(elAffPct, state.confessPhase ? "告白！" : `${pct}%`);
    setStyle(elAffFill, "width", `${pct}%`);

    const wish = state.cl && state.cl.wishGift ? C.ITEMS[state.cl.wishGift] : null;
    if (d.holdingGift) {
      const g = C.ITEMS[d.holdingGift];
      const isWish = wish && d.holdingGift === wish.id;
      setText(elGiftIcon, g.icon);
      if (isWish) {
        setText(elGiftName, compact ? `✅ 送 CL：${g.short}` : `✅ 正確！快送 CL：${g.short}`);
      } else {
        setText(elGiftName, compact ? `⚠ 拿錯·要${wish ? wish.icon + wish.short : ""}` : `⚠ 拿錯(${g.short}) · 要 ${wish ? wish.icon + wish.short : ""}`);
      }
      elGiftPill.classList.toggle("holding", Boolean(isWish));
    } else if (wish && !state.confessPhase) {
      setText(elGiftIcon, wish.icon);
      setText(elGiftName, compact ? `要：${wish.short}` : `必拿 CL 心願：${wish.short}`);
      elGiftPill.classList.remove("holding");
    } else {
      setText(elGiftIcon, "💖");
      setText(elGiftName, state.confessPhase ? "當面告白！" : "空手");
      elGiftPill.classList.toggle("holding", state.confessPhase);
    }

    setText(elStrikeouts, `⚾ K${state.strikeouts}`);

    const staPct = Math.round((d.stamina / C.PLAYER.staminaMax) * 100);
    const staminaPct = `${staPct}%`;
    setStyle(elStaminaFill, "width", staminaPct);
    setStyle(elMobileStamina, "width", staminaPct);
    if (isMobile) {
      setStyle(elTouchDash, "--sta", String(staPct));
      elTouchDash.classList.toggle("low", d.stamina < C.PLAYER.dashCost);
    }

    setText(elDecoys, `×${d.decoys}`);
    elDecoyBtn.classList.toggle("empty", d.decoys <= 0);
    setText(elTouchDecoyCount, String(d.decoys));

    const curCap = C.CAP_TYPES[nextCapType(d)] || C.CAP_TYPES.straight;
    setText(elCaps, `×${d.caps}`);
    setText(elCapLabel, `${curCap.icon} ${curCap.short} (F)`);
    elCapBtn.classList.toggle("empty", d.caps <= 0);

    setText(elTouchCapCount, String(d.caps));
    setText(elTouchCapIcon, d.caps > 0 ? curCap.icon : "🏏");
    setText(elTouchCapText, d.caps > 0 ? curCap.short : "揮擊");
    elTouchCap.classList.toggle("empty", d.caps <= 0);

    const speedActive = d.coffeeTimer > 0 || d.chickenTimer > 0;
    const speedTxt = d.coffeeTimer > 0 ? "☕ 咖啡加速" : "🍗 雞排加速";
    elBuffSpeed.classList.toggle("hidden", !speedActive);
    elMobileSpeed.classList.toggle("hidden", !speedActive);
    if (speedActive) {
      setText(elBuffSpeed, speedTxt);
      setText(elMobileSpeed, speedTxt);
    }

    elBuffShield.classList.toggle("hidden", !d.shield);
    elMobileShield.classList.toggle("hidden", !d.shield);
    setText(elMobileCapType, d.caps > 0 ? `${curCap.icon} ${curCap.short}` : "🏏 揮擊");
    // 手機體力改顯示在衝刺鈕外圈，精簡列只在有增益時出現
    if (isMobile && state.mode === "playing") {
      const showMobileBar = speedActive || d.shield;
      const wasHidden = elMobileBar.classList.contains("hidden");
      elMobileBar.classList.toggle("hidden", !showMobileBar);
      if (wasHidden === showMobileBar) hudMeasureTimer = 0;
    }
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
      addCap(d, "curve");
      addFloat(it.x, it.y - 28, "🎲 一當任意點！曲球蓋 +1", "#0284c7");
    } else if (roll === 3) {
      d.shield = true;
      d.stamina = C.PLAYER.staminaMax;
      addFloat(it.x, it.y - 28, "🎲 順起來！免死金牌＋滿體力", "#0284c7");
    } else {
      for (let i = 0; i < state.xiaocens.length; i++) {
        state.xiaocens[i].state = "stun";
        state.xiaocens[i].stateTimer = 1.6;
        spawnParticles(state.xiaocens[i].x, state.xiaocens[i].y, "#fde047", 9, "star");
      }
      addFloat(it.x, it.y - 28, "🎲 槓上開花！雙壞人暈眩", "#b91c1c");
      sound.playStun();
    }
  }

  function registerCapHit(xc, pr) {
    // 防無限連暈：剛醒來的壞人會有短暫抗暈期
    if (xc.stunImmuneTimer > 0) {
      xc.slowTimer = Math.max(xc.slowTimer, 1.4);
      const pts = bumpScore(90);
      sound.playBatCrack(false);
      addFloat(xc.x, xc.y - 44, `🛡 抗暈緩速！+${pts}`, "#64748b");
      spawnParticles(xc.x, xc.y, "#cbd5e1", 7, "star");
      return;
    }

    xc.state = "stun";
    xc.stateTimer = Math.max(xc.stateTimer, pr.stun);
    if (pr.slow > 0) xc.slowTimer = Math.max(xc.slowTimer, pr.slow);

    state.strikeouts += 1;
    state.hitStreak += 1;
    state.hitStreakTimer = 8.0;

    const isHR = pr.capType === "homerun" || state.hitStreak >= 4;
    let streakLabel = "牽制安打！1B";
    if (isHR) {
      streakLabel = "全壘打牽制！拋彩帶";
      state.homeRuns += 1;
      state.hitStreak = 0;
      spawnYellowRibbons(xc.x, xc.y, 18);
      AI.say(state.dong, AI.pickRandom(C.QUOTES.dongHomeRun), 2.0);
    } else if (state.hitStreak === 2) {
      streakLabel = "二壘安打！2B";
    } else if (state.hitStreak === 3) {
      streakLabel = "三壘安打！3B";
    }

    const pts = bumpScore(pr.score + (isHR ? 180 : 0));
    addShake(isHR ? 9 : 6);
    state.hitstop = isHR ? 0.05 : 0.035;
    sound.playBatCrack(isHR);
    AI.say(xc, AI.pickRandom(xc.variant === "yuxiang" ? C.QUOTES.yuxiangStun : C.QUOTES.xiaocenStun), 1.6);
    addFloat(xc.x, xc.y - 46, `⚾ ${streakLabel} +${pts}`, isHR ? "#d97706" : "#1d4ed8");
    spawnParticles(xc.x, xc.y, "#fde047", 12, "star");
  }

  function updateProjectiles(dt) {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.life -= dt;

      if (pr.homing > 0) {
        const tgt = findNearestEnemy(pr.x, pr.y, 440, false, true);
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

      let consumed = false;
      for (let k = 0; k < state.xiaocens.length; k++) {
        const xc = state.xiaocens[k];
        if (pr.hitIds.has(xc.uid)) continue;
        if (P.dist(pr.x, pr.y, xc.x, xc.y) < pr.radius + xc.radius + 4) {
          pr.hitIds.add(xc.uid);
          registerCapHit(xc, pr);
          handleAffectionThreshold();
          if (!pr.pierce) {
            consumed = true;
            break;
          }
        }
      }
      if (!consumed) {
        for (let k = 0; k < state.npcs.length; k++) {
          const bear = state.npcs[k];
          if (!bear.isBear || pr.hitIds.has(bear.uid)) continue;
          if (P.dist(pr.x, pr.y, bear.x, bear.y) < pr.radius + bear.radius + 4) {
            pr.hitIds.add(bear.uid);
            hitBearWithCap(bear, pr);
            if (!pr.pierce) {
              consumed = true;
              break;
            }
          }
        }
      }
      if (consumed) {
        state.projectiles.splice(i, 1);
      }
    }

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

      if (ep.owner === "xiaoqiu" && !ep.reflected) {
        // 小邱的失控瓶蓋球：可能隨機打到壞人、其他 NPC 或董董！
        let hitSomething = false;
        for (let k = 0; k < state.xiaocens.length; k++) {
          const xc = state.xiaocens[k];
          if (P.dist(ep.x, ep.y, xc.x, xc.y) < ep.radius + xc.radius + 4) {
            xc.state = "stun";
            xc.stateTimer = Math.max(xc.stateTimer, 1.25);
            state.strikeouts += 1;
            const pts = bumpScore(130);
            sound.playBatCrack(false);
            spawnParticles(xc.x, xc.y, "#fde047", 10, "star");
            addFloat(xc.x, xc.y - 46, `⚾ 小邱誤擊壞人！+${pts}`, "#ea580c");
            hitSomething = true;
            break;
          }
        }
        if (!hitSomething) {
          for (let k = 0; k < state.npcs.length; k++) {
            const npc = state.npcs[k];
            if (npc.id === "xiaoqiu") continue;
            if (P.dist(ep.x, ep.y, npc.x, npc.y) < ep.radius + npc.radius + 4) {
              if (npc.isBear) {
                stunBear(npc, 1.2);
                AI.say(npc, AI.pickRandom(C.QUOTES.bearStun), 1.6);
                addFloat(npc.x, npc.y - 42, "⚾ 小邱打中阿正熊！", "#ea580c");
                spawnParticles(npc.x, npc.y, "#fdba74", 8, "star");
                hitSomething = true;
                break;
              }
              npc.bonkTimer = 1.4;
              AI.say(npc, "痛啦小邱！", 1.7);
              addFloat(npc.x, npc.y - 38, "⚾ 哎呦！被小邱打到", "#ea580c");
              spawnParticles(npc.x, npc.y, "#fdba74", 8, "star");
              sound.playStun();
              hitSomething = true;
              break;
            }
          }
        }
        if (!hitSomething && P.dist(ep.x, ep.y, d.x, d.y) < ep.radius + d.radius - 2) {
          if (d.dashTimer > 0) {
            addFloat(d.x, d.y - 42, "⚡ 閃開小邱飛球！", "#0284c7");
            sound.playNearMiss();
          } else {
            const push = P.normalize(d.x - ep.x, d.y - ep.y);
            d.vx += push.x * 240;
            d.vy += push.y * 240;
            d.xiaoqiuSlowTimer = 0.75;
            sound.playBatCrack(false);
            addShake(4);
            addFloat(d.x, d.y - 42, "⚾ 被小邱打到啦（減速）", "#ea580c");
            spawnParticles(d.x, d.y, "#fdba74", 8, "star");
          }
          hitSomething = true;
        }
        if (hitSomething) state.enemyProjectiles.splice(i, 1);
      } else if (ep.reflected) {
        let hitEnemy = false;
        for (let k = 0; k < state.xiaocens.length; k++) {
          const xc = state.xiaocens[k];
          if (P.dist(ep.x, ep.y, xc.x, xc.y) < ep.radius + xc.radius + 5) {
            xc.state = "stun";
            xc.stateTimer = 2.0;
            state.strikeouts += 1;
            const pts = bumpScore(340);
            sound.playBatCrack(true);
            spawnYellowRibbons(xc.x, xc.y, 14);
            addFloat(xc.x, xc.y - 46, `💥 反殺三振！+${pts}`, "#d97706");
            AI.say(xc, "甚麼…被反打？", 1.6);
            hitEnemy = true;
            break;
          }
        }
        if (hitEnemy) state.enemyProjectiles.splice(i, 1);
      } else if (P.dist(ep.x, ep.y, d.x, d.y) < ep.radius + d.radius - 4) {
        state.enemyProjectiles.splice(i, 1);
        if (d.dashTimer > 0) {
          const pts = bumpScore(160);
          sound.playNearMiss();
          addFloat(d.x, d.y - 42, `⚡ 衝刺閃球！+${pts}`, "#0284c7");
        } else if (d.invulnTimer <= 0) {
          if (damageDong(ep.x, ep.y, "被干擾球砸中！")) return true;
        }
      }
    }
    return false;
  }

  function damageDong(fromX, fromY, label = "血虧 -1❤") {
    const d = state.dong;
    if (d.shield) {
      d.shield = false;
      d.invulnTimer = 1.1;
      addShake(7);
      sound.playShieldBreak();
      addFloat(d.x, d.y - 42, "🛡 免死金牌擋下！", "#0284c7");
      spawnParticles(d.x, d.y, "#38bdf8", 12, "star");
      return false;
    }
    d.hp -= 1;
    buzz(45);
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

  // ---------- 阿正熊（第 3 關／無限 Wave 3 起登場，台詞取自林育正） ----------
  function initBear(npc, startCd = 5.0) {
    npc.isBear = true;
    npc.uid = enemyIdCounter++;
    npc.radius = 23;
    npc.bearState = "wander"; // wander → hunt → windup → lunge
    npc.bearTimer = 0;
    npc.lungeAng = 0;
    npc.biteCd = startCd;
    npc.fullTimer = 0;
    npc.stunTimer = 0;
    npc.hitCd = 0;
    npc.zoomTimer = 0;
    npc.roamTimer = 0;
    npc.roamTarget = null;
    npc.target = null;
    npc.chatterTimer = 3 + Math.random() * 2;
    return npc;
  }

  function spawnBear() {
    if (state.npcs.some((n) => n.isBear)) return null;
    const wps = state.stage.xiaocenWaypoints;
    let best = wps[0];
    let bestDist = -1;
    for (let i = 0; i < wps.length; i++) {
      const dist = P.dist(wps[i].x, wps[i].y, state.dong.x, state.dong.y);
      if (dist > bestDist) {
        bestDist = dist;
        best = wps[i];
      }
    }
    const bear = initBear({
      id: BEAR_ID,
      x: best.x,
      y: best.y,
      vx: 0,
      vy: 0,
      radius: 23,
      angle: 0,
      walkPhase: 0,
      wpIndex: 0,
      pauseTimer: 0.5,
      actionCd: 0,
      bonkTimer: 0,
      mahjongSeat: null,
      isTempMahjong: false,
      slideSign: 1,
      slideLock: 0,
      unstuckTimer: 0,
      bubble: "",
      bubbleTimer: 0,
    }, 6.5);
    state.npcs.push(bear);
    AI.say(bear, "洗衣機來了", 2.6);
    spawnParticles(bear.x, bear.y, "#92400e", 16, "star");
    addFloat(bear.x, bear.y - 50, "🐻 阿正熊登場！會咬人！", "#92400e");
    sound.playAlert();
    return bear;
  }

  function dropSpecialItem(type, x, y) {
    if (state.items.filter((it) => it.ttl !== undefined).length >= 3) return false;
    const a = Math.random() * Math.PI * 2;
    state.items.push({
      x: x + Math.cos(a) * 22,
      y: y + Math.sin(a) * 22,
      type,
      phase: Math.random() * Math.PI * 2,
      ttl: 24,
    });
    spawnParticles(x, y, C.ITEMS[type].color, 10, "star");
    return true;
  }

  function stunBear(bear, secs) {
    bear.stunTimer = Math.max(bear.stunTimer || 0, secs);
    bear.bearState = "wander";
    bear.target = null;
    bear.biteCd = Math.max(bear.biteCd, 2.6);
  }

  function hitBearWithCap(bear, pr) {
    if (bear.hitCd > 0) return;
    bear.hitCd = 1.6;
    stunBear(bear, Math.max(1.7, pr.stun || 1.4));
    state.strikeouts += 1;
    const pts = bumpScore(Math.round((pr.score || 200) * 1.1));
    sound.playBatCrack(false);
    addShake(5);
    AI.say(bear, AI.pickRandom(C.QUOTES.bearStun), 1.7);
    AI.say(state.dong, AI.pickRandom(C.QUOTES.dongBear), 1.9);
    addFloat(bear.x, bear.y - 48, `⚾ 打中阿正熊！+${pts}`, "#92400e");
    spawnParticles(bear.x, bear.y, "#fde047", 12, "star");
    if (Math.random() < 0.45) {
      const type = AI.pickRandom(BEAR_DROPS);
      if (dropSpecialItem(type, bear.x, bear.y)) {
        addFloat(bear.x, bear.y - 70, `🎁 熊掉出 ${C.ITEMS[type].icon}${C.ITEMS[type].short}！`, "#d97706");
      }
    }
  }

  // 阿正熊咬到其他 NPC：依角色觸發不同的特殊事件
  function bearBiteNpc(bear, npc) {
    npc.bonkTimer = 2.6;
    bear.bearState = "wander";
    bear.target = null;
    bear.stunTimer = 0.9;
    bear.biteCd = 5.5 + Math.random() * 2.5;
    bear.fullTimer = 4.0;
    AI.say(bear, AI.pickRandom(C.QUOTES.bearBite), 1.8);
    sound.playStun();
    addShake(4);
    spawnParticles(npc.x, npc.y, "#92400e", 10, "star");
    const def = C.NPCS[npc.id];
    const nm = def ? def.name : "路人";

    if (npc.mahjongSeat && state.mahjongEvent.active) {
      addFloat(npc.x, npc.y - 52, "🐻 麻將桌被熊掀翻了！", "#0f766e");
      AI.say(npc, "啦死了…流局！", 1.8);
      dropSpecialItem("dice", state.mahjongEvent.x, state.mahjongEvent.y);
      state.mahjongEvent.timer = Math.min(state.mahjongEvent.timer, 0.05);
      return;
    }

    if (npc.id === "yuan") {
      AI.say(npc, "我洗完的衣服我穿都會癢！", 2.1);
      addFloat(npc.x, npc.y - 52, "🧺 小元被咬！洗衣機爆開，烘衣機掉出來", "#0ea5e9");
      dropSpecialItem("dryer", npc.x, npc.y);
    } else if (npc.id === "zixiang") {
      AI.say(npc, "炸海鮮都沒出事，安全！", 2.1);
      addFloat(npc.x, npc.y - 52, "🍤 小翔被咬！鹹酥雞「安全」掉出來", "#d97706");
      dropSpecialItem("safe_snack", npc.x, npc.y);
    } else if (npc.id === "haoyu") {
      AI.say(npc, "我不能吃辣，喉嚨破了！", 2.1);
      addFloat(npc.x, npc.y - 52, "🍣 小宇被咬！生魚片掉出來", "#f43f5e");
      dropSpecialItem("sashimi", npc.x, npc.y);
    } else if (npc.id === "luoyi") {
      AI.say(npc, "拍到了！熊咬人 reaction 上 YT", 2.2);
      const pts = bumpScore(320);
      stunBear(bear, 2.2);
      bear.fullTimer = 4.0;
      AI.say(bear, "你會害羞ㄛ", 1.8);
      addFloat(npc.x, npc.y - 52, `📹 駱奕拍到熊咬人！流量爆棚 +${pts}`, "#4f46e5");
      spawnParticles(npc.x, npc.y, "#fef08a", 12, "star");
    } else if (npc.id === "xiaoqiu") {
      AI.say(npc, "我要殺熊！瓶蓋連發！", 2.1);
      stunBear(bear, 2.8);
      bear.fullTimer = 4.0;
      state.strikeouts += 1;
      const pts = bumpScore(240);
      sound.playBatCrack(true);
      spawnYellowRibbons(bear.x, bear.y, 14);
      addFloat(npc.x, npc.y - 52, `⚾ 小邱反擊熊一頁！ +${pts}`, "#ea580c");
    } else {
      addFloat(npc.x, npc.y - 46, `🐻 ${nm}被熊咬到了`, "#92400e");
    }
  }

  function updateBear(npc, dt) {
    const def = C.NPCS[BEAR_ID];
    const d = state.dong;
    const stage = state.stage;
    const hardMult = state.difficulty === "hard" ? 1.12 : 1.0;
    const timers = ["bubbleTimer", "slideLock", "unstuckTimer", "pauseTimer", "biteCd", "fullTimer", "stunTimer", "hitCd", "bonkTimer", "zoomTimer", "roamTimer"];
    for (let i = 0; i < timers.length; i++) {
      if (npc[timers[i]] > 0) npc[timers[i]] = Math.max(0, npc[timers[i]] - dt);
    }

    if (npc.stunTimer > 0) {
      npc.vx = 0;
      npc.vy = 0;
      npc.walkPhase += dt * 2;
      return false;
    }

    if (npc.bearState === "windup") {
      npc.bearTimer -= dt;
      const t = npc.target;
      if (t) npc.angle = Math.atan2(t.y - npc.y, t.x - npc.x);
      npc.vx = 0;
      npc.vy = 0;
      npc.walkPhase += dt * 10;
      if (npc.bearTimer <= 0) {
        npc.bearState = "lunge";
        npc.bearTimer = 0.3;
        npc.lungeAng = npc.angle;
      }
      return false;
    }

    if (npc.bearState === "lunge") {
      npc.bearTimer -= dt;
      const spd = 470 * hardMult;
      npc.vx = Math.cos(npc.lungeAng) * spd;
      npc.vy = Math.sin(npc.lungeAng) * spd;
      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
      P.resolveObstacles(npc, stage.obstacles, state.worldW, state.worldH);
      npc.angle = npc.lungeAng;
      npc.walkPhase += dt * 16;

      if (d.invulnTimer <= 0 && P.dist(npc.x, npc.y, d.x, d.y) < npc.radius + d.radius + 6) {
        npc.bearState = "wander";
        npc.target = null;
        npc.stunTimer = 0.9;
        npc.biteCd = 4.6 + Math.random() * 1.8;
        AI.say(npc, AI.pickRandom(C.QUOTES.bearBite), 1.8);
        if (damageDong(npc.x, npc.y, "被阿正熊咬到！-1❤")) return true;
        AI.say(d, AI.pickRandom(C.QUOTES.dongBear), 2.0);
        return false;
      }
      for (let i = 0; i < state.npcs.length; i++) {
        const other = state.npcs[i];
        if (other === npc || other.isBear) continue;
        if (P.dist(npc.x, npc.y, other.x, other.y) < npc.radius + other.radius + 6) {
          bearBiteNpc(npc, other);
          return false;
        }
      }
      if (npc.bearTimer <= 0) {
        npc.bearState = "wander";
        npc.target = null;
        npc.stunTimer = 0.55;
        npc.biteCd = 2.6 + Math.random() * 1.5;
      }
      return false;
    }

    npc.chatterTimer -= dt;
    if (npc.chatterTimer <= 0) {
      npc.chatterTimer = 4.5 + Math.random() * 3;
      if (npc.bubbleTimer <= 0) {
        const key = npc.fullTimer > 0 ? "bearFull" : npc.bearState === "hunt" ? "bearChase" : "bearPatrol";
        AI.say(npc, AI.pickRandom(C.QUOTES[key]), 2.2);
      }
    }

    if (npc.bearState === "wander" && npc.biteCd <= 0 && npc.fullTimer <= 0) {
      const dDong = P.dist(npc.x, npc.y, d.x, d.y);
      let nearNpc = null;
      let nearD = 480;
      for (let i = 0; i < state.npcs.length; i++) {
        const o = state.npcs[i];
        if (o === npc || o.isBear || o.bonkTimer > 0) continue;
        const dist = P.dist(npc.x, npc.y, o.x, o.y);
        if (dist < nearD) {
          nearD = dist;
          nearNpc = o;
        }
      }
      let tgt = null;
      if (dDong < 600 && (!nearNpc || dDong < 260 || Math.random() < 0.6)) tgt = d;
      else if (nearNpc) tgt = nearNpc;
      if (tgt) {
        npc.target = tgt;
        npc.bearState = "hunt";
        npc.bearTimer = 6.0;
        AI.say(npc, AI.pickRandom(C.QUOTES.bearChase), 1.8);
      } else {
        npc.biteCd = 1.0;
      }
    }

    if (npc.bearState === "hunt") {
      const t = npc.target;
      npc.bearTimer -= dt;
      if (!t || npc.bearTimer <= 0 || (t !== d && t.bonkTimer > 0)) {
        npc.bearState = "wander";
        npc.target = null;
        npc.biteCd = 2.2;
        return false;
      }
      const dist = P.dist(npc.x, npc.y, t.x, t.y);
      if (dist < 150) {
        npc.bearState = "windup";
        npc.bearTimer = 0.5;
        npc.angle = Math.atan2(t.y - npc.y, t.x - npc.x);
        return false;
      }
      const steer = P.steerAroundObstacles(npc, t.x, t.y, stage.obstacles, state.worldW, state.worldH);
      const spd = 156 * hardMult * (npc.bonkTimer > 0 ? 0.3 : 1);
      const sway = Math.sin(state.time * 5 + npc.uid) * 0.28;
      const hx = steer.x - steer.y * sway;
      const hy = steer.y + steer.x * sway;
      const hm = Math.hypot(hx, hy) || 1;
      npc.vx = (hx / hm) * spd;
      npc.vy = (hy / hm) * spd;
      npc.x += npc.vx * dt;
      npc.y += npc.vy * dt;
      P.resolveObstacles(npc, stage.obstacles, state.worldW, state.worldH);
      AI.updateStuckTracker(npc, dt, true, false, stage.clWaypoints);
      npc.angle = Math.atan2(npc.vy, npc.vx);
      npc.walkPhase += dt * 9;
      return false;
    }

    // 自由漫遊：隨機挑地圖上任何空地透透，搖搖晃晃、偶爾開起「熊熊急行軍」亂衝、發呆搖頭
    if (npc.pauseTimer > 0) {
      npc.vx = 0;
      npc.vy = 0;
      npc.walkPhase += dt * 2.6;
      return false;
    }
    if (!npc.roamTarget || npc.roamTimer <= 0) pickBearRoam(npc);
    const rt = npc.roamTarget;
    const steer = P.steerAroundObstacles(npc, rt.x, rt.y, stage.obstacles, state.worldW, state.worldH);
    if (steer.distToTarget < 46) {
      npc.roamTarget = null;
      npc.pauseTimer = Math.random() < 0.4 ? 0 : 0.2 + Math.random() * 0.9;
      if (Math.random() < 0.3) npc.zoomTimer = 1.4 + Math.random() * 1.0;
      return false;
    }
    const zoom = npc.zoomTimer > 0;
    const spd = (zoom ? 215 : def.speed * 1.35) * hardMult * (npc.bonkTimer > 0 ? 0.3 : 1);
    const wig = Math.sin(state.time * 3.1 + npc.uid) * (zoom ? 0.55 : 0.32);
    const dx = steer.x - steer.y * wig;
    const dy = steer.y + steer.x * wig;
    const mag = Math.hypot(dx, dy) || 1;
    npc.vx = (dx / mag) * spd;
    npc.vy = (dy / mag) * spd;
    npc.x += npc.vx * dt;
    npc.y += npc.vy * dt;
    P.resolveObstacles(npc, stage.obstacles, state.worldW, state.worldH);
    AI.updateStuckTracker(npc, dt, true, true, stage.clWaypoints);
    npc.angle = Math.atan2(npc.vy, npc.vx);
    npc.walkPhase += dt * (zoom ? 13 : 8);
    return false;
  }

  function pickBearRoam(npc) {
    const st = state.stage;
    const pool = st.itemSpots.concat(st.clWaypoints, st.xiaocenWaypoints);
    let pick = null;
    if (Math.random() < 0.3) {
      // 蹲點：有時往董董附近晃過去
      let best = Infinity;
      for (let k = 0; k < 4; k++) {
        const c = AI.pickRandom(pool);
        const dd = P.dist(c.x, c.y, state.dong.x, state.dong.y);
        if (dd < best) {
          best = dd;
          pick = c;
        }
      }
    } else {
      for (let k = 0; k < 6; k++) {
        const c = AI.pickRandom(pool);
        if (P.dist(c.x, c.y, npc.x, npc.y) > 160) {
          pick = c;
          break;
        }
      }
    }
    npc.roamTarget = pick || AI.pickRandom(pool);
    npc.roamTimer = 5 + Math.random() * 4;
  }

  function startMahjongEasterEgg() {
    const spot = state.stage.mahjongSpot;
    if (!spot) return;
    const ev = state.mahjongEvent;
    const coreIds = ["yuan", "zixiang", "haoyu", "luoyi"];
    const seatOffsets = [
      { dx: 0, dy: -62, angle: Math.PI / 2 },   // 北座面向南
      { dx: 62, dy: 0, angle: Math.PI },        // 東座面向西
      { dx: 0, dy: 62, angle: -Math.PI / 2 },   // 南座面向北
      { dx: -62, dy: 0, angle: 0 },             // 西座面向東
    ];

    ev.active = true;
    ev.x = spot.x;
    ev.y = spot.y;
    ev.timer = 14.0;
    ev.claimed = false;
    ev.banterTimer = 1.2;
    ev.banterIdx = 0;
    ev.seats = coreIds.slice();

    for (let i = 0; i < coreIds.length; i++) {
      const id = coreIds[i];
      let npc = state.npcs.find((n) => n.id === id);
      const off = seatOffsets[i];
      if (!npc) {
        // 劇情關卡若原本不足 4 位 NPC，臨時從桌邊附近登場一起打麻將！
        npc = {
          id,
          x: spot.x + off.dx * 2.2,
          y: spot.y + off.dy * 2.2,
          vx: 0,
          vy: 0,
          radius: 19,
          angle: off.angle,
          walkPhase: 0,
          wpIndex: 0,
          pauseTimer: 0,
          actionCd: 0,
          bonkTimer: 0,
          mahjongSeat: null,
          isTempMahjong: true,
          slideSign: 1,
          slideLock: 0,
          unstuckTimer: 0,
          bubble: "",
          bubbleTimer: 0,
        };
        state.npcs.push(npc);
      }
      npc.mahjongSeat = { x: spot.x + off.dx, y: spot.y + off.dy, angle: off.angle };
      AI.say(npc, i === 0 ? "三缺一？開桌啦！" : "maj? 走啊", 2.2);
    }

    sound.playDecoy();
    spawnParticles(spot.x, spot.y, "#4ade80", 14, "star");
    addFloat(spot.x, spot.y - 68, "🀄 彩蛋！四個 NPC 跑去打麻將啦！", "#0f766e");
  }

  function endMahjongEasterEgg() {
    const ev = state.mahjongEvent;
    ev.active = false;
    ev.cooldown = 28 + Math.random() * 10;
    ev.seats = [];
    for (let i = state.npcs.length - 1; i >= 0; i--) {
      const npc = state.npcs[i];
      if (npc.mahjongSeat) {
        npc.mahjongSeat = null;
        AI.say(npc, "收攤！明天再 maj", 1.8);
      }
      if (npc.isTempMahjong) {
        state.npcs.splice(i, 1);
      }
    }
  }

  function updateMahjongEvent(dt) {
    const ev = state.mahjongEvent;
    if (!ev) return;

    if (!ev.active) {
      ev.cooldown -= dt;
      if (ev.cooldown <= 0) {
        startMahjongEasterEgg();
      }
      return;
    }

    ev.timer -= dt;
    ev.banterTimer -= dt;
    if (ev.banterTimer <= 0 && ev.seats.length) {
      ev.banterTimer = 2.6;
      const seatId = ev.seats[ev.banterIdx % ev.seats.length];
      ev.banterIdx += 1;
      const npc = state.npcs.find((n) => n.id === seatId);
      if (npc) {
        AI.say(npc, AI.pickRandom(C.QUOTES.mahjongTable), 2.3);
      }
    }

    // 彩蛋互動：董董跑去麻將桌湊一腳獲得一次性獎勵！
    if (!ev.claimed && P.dist(state.dong.x, state.dong.y, ev.x, ev.y) < 92) {
      ev.claimed = true;
      state.dong.stamina = C.PLAYER.staminaMax;
      state.dong.decoys = Math.min(C.PLAYER.maxDecoys, state.dong.decoys + 1);
      const pts = bumpScore(300);
      sound.playLockerOpen();
      spawnYellowRibbons(ev.x, ev.y, 16);
      addFloat(ev.x, ev.y - 68, `🀄 湊一腳彩蛋！+${pts}・滿體力・誘餌+1`, "#d97706");
      AI.say(state.dong, "有機會回系 k！", 2.0);
      syncHUD();
    }

    // 小岑靠近也會忍不住看一眼麻將桌（小驚喜！）
    for (let i = 0; i < state.xiaocens.length; i++) {
      const xc = state.xiaocens[i];
      if (xc.variant === "xiaocen" && xc.state !== "stun" && xc.state !== "decoy" && !xc.mahjongPeeked && P.dist(xc.x, xc.y, ev.x, ev.y) < 120) {
        xc.mahjongPeeked = true;
        xc.state = "stun";
        xc.stateTimer = 1.1;
        AI.say(xc, "甚麼？功能麻將？", 1.7);
      }
    }

    if (ev.timer <= 0) {
      for (let i = 0; i < state.xiaocens.length; i++) state.xiaocens[i].mahjongPeeked = false;
      endMahjongEasterEgg();
    }
  }

  function updateLocker(dt) {
    const d = state.dong;
    if (state.lockerCd > 0) state.lockerCd = Math.max(0, state.lockerCd - dt);

    if (state.stage.locker && state.lockerCd <= 0) {
      const lk = state.stage.locker;
      if (P.dist(d.x, d.y, lk.x, lk.y) < 56) {
        state.lockerCd = C.PLAYER.lockerCooldown;
        addCap(d, "straight");
        addCap(d, state.gameMode === "endless" || state.stageIndex >= 1 ? "curve" : "straight");
        sound.playLockerOpen();
        spawnParticles(lk.x, lk.y, "#fde047", 11, "star");
        addFloat(lk.x, lk.y - 40, "⚾ Jerry 櫃子補 +2 瓶蓋", "#1d4ed8");
        AI.say(d, "Jerry 櫃子裡有瓶蓋！", 1.7);
      }
    }
  }

  function update(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.waveBannerTimer > 0) state.waveBannerTimer = Math.max(0, state.waveBannerTimer - dt);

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
        isAttract: true, worldW: state.worldW, worldH: state.worldH, confessPhase: false,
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
      state.camTarget = state.cam.scale;
      state.cam.x = state.worldW / 2;
      state.cam.y = state.worldH / 2;
      clampCamera();
      return;
    }

    // 手機上取消頓幀（hitstop），避免被誤認為卡頓
    if (state.isMobile) state.hitstop = 0;
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - dt);
      return;
    }

    hudMeasureTimer -= dt;
    if (hudMeasureTimer <= 0) {
      hudMeasureTimer = 0.6;
      measureHudInsets();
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
    if (d.xiaoqiuSlowTimer > 0) d.xiaoqiuSlowTimer = Math.max(0, d.xiaoqiuSlowTimer - dt);
    if (d.swingTimer > 0) d.swingTimer = Math.max(0, d.swingTimer - dt);
    if (d.swingCd > 0) d.swingCd = Math.max(0, d.swingCd - dt);
    if (d.decoyCd > 0) d.decoyCd = Math.max(0, d.decoyCd - dt);
    if (d.capCd > 0) d.capCd = Math.max(0, d.capCd - dt);
    if (d.bubbleTimer > 0) d.bubbleTimer = Math.max(0, d.bubbleTimer - dt);
    if (d.confessTimer > 0) d.confessTimer = Math.max(0, d.confessTimer - dt);

    // 董董會一直對 CL 告白！
    if (d.confessTimer <= 0 && d.bubbleTimer <= 0) {
      d.confessTimer = 4.6 + Math.random() * 1.4;
      AI.say(d, AI.pickRandom(C.QUOTES.dongConfess), 2.2);
    }

    if (dashQueued) { dashQueued = false; tryDash(); }
    if (decoyQueued) { decoyQueued = false; tryDropDecoy(); }
    if (capQueued) {
      const ang = capManualAngle;
      capQueued = false;
      capManualAngle = null;
      tryPitchOrSwing(ang);
    }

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
      if (d.xiaoqiuSlowTimer > 0) mult *= 0.65;
      if (state.combo >= 5) mult *= 1.08;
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

    updateLocker(dt);
    updateMahjongEvent(dt);

    // 撿取道具
    const pickRadius = d.radius + (state.isMobile ? 30 : 24);
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (P.dist(d.x, d.y, it.x, it.y) < pickRadius) {
        const def = C.ITEMS[it.type];
        if (def.isGift) {
          const wishId = state.cl.wishGift;
          const isWish = Boolean(wishId && it.type === wishId);
          // 如果手上已經拿著 CL 指定的正確道具，經過錯誤道具不要誤覆蓋！
          if (!isWish && d.holdingGift && d.holdingGift === wishId) {
            continue;
          }
          if (isWish) {
            const gained = bumpScore(180);
            addFloat(it.x, it.y - 26, `💖 正確！${def.short} 快送 CL +${gained}`, "#be185d");
            sound.playGiftPickup();
            spawnParticles(it.x, it.y, "#ec4899", 13, "heart");
            if (Math.random() < 0.7) AI.say(d, AI.pickRandom(C.QUOTES.dongGiftPickup), 1.9);
          } else {
            // 拿錯道具：完全不加分、不累加 combo，並提示正確指定道具！
            const wishDef = C.ITEMS[wishId];
            addFloat(it.x, it.y - 26, `⚠ 拿錯 ${def.short}（+0）· 要 ${wishDef ? wishDef.icon + wishDef.short : ""}`, "#64748b");
            sound.playClick();
          }
          d.holdingGift = it.type;
        } else {
          const gained = bumpScore(def.score);
          sound.playPickup(state.combo);
          spawnParticles(it.x, it.y, def.color, 7, def.id === "candy" ? "heart" : "star");
          if (def.id === "candy") {
            d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + def.staminaRestore);
            d.chickenTimer = Math.max(d.chickenTimer, 1.8);
            addFloat(it.x, it.y - 26, `🍬 歐趴糖！體力＋微加速`, "#ec4899");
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
            addFloat(it.x, it.y - 26, `🌟 金蓋全壘打球`, "#d97706");
          } else if (def.id === "decoy") {
            d.decoys = Math.min(C.PLAYER.maxDecoys, d.decoys + 1);
            addFloat(it.x, it.y - 26, `🀄 maj誘餌 +1`, "#0f766e");
          } else if (def.id === "mahjong_card") {
            d.shield = true;
            addFloat(it.x, it.y - 26, `🛡 免死金牌啟動`, "#0284c7");
          } else if (def.id === "dice") {
            applyDiceBuff(d, it);
          } else if (def.id === "dryer") {
            d.xiaoqiuSlowTimer = 0;
            d.stamina = C.PLAYER.staminaMax;
            d.coffeeTimer = Math.max(d.coffeeTimer, 5.0);
            addFloat(it.x, it.y - 26, `🧺 烘衣機！烘乾全身·滿體力加速 +${gained}`, "#0ea5e9");
          } else if (def.id === "sashimi") {
            let fed = 0;
            for (let b = 0; b < state.npcs.length; b++) {
              const bear = state.npcs[b];
              if (!bear.isBear) continue;
              stunBear(bear, 4.5);
              bear.fullTimer = 9.0;
              AI.say(bear, "超好吃…那吃鹹酥雞", 2.2);
              fed += 1;
            }
            addFloat(it.x, it.y - 26, fed ? `🍣 熊去吃生魚片了！安全 +${gained}` : `🍣 生魚片 +${gained}`, "#f43f5e");
          } else if (def.id === "safe_snack") {
            d.shield = true;
            d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + 40);
            addFloat(it.x, it.y - 26, `🍤 鹹酥雞：安全！免死金牌 +${gained}`, "#d97706");
          }
          if (Math.random() < 0.4 && d.bubbleTimer <= 0) {
            AI.say(d, AI.pickRandom(C.QUOTES.dongPickup), 1.6);
          }
        }
        state.items.splice(i, 1);
        handleAffectionThreshold();
      }
    }

    // 定期補道具（保證場上一定有 CL 當前想要的指定道具！）
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      if (it.ttl !== undefined) {
        it.ttl -= dt;
        if (it.ttl <= 0) state.items.splice(i, 1);
      }
    }
    ensureWishGiftOnMap();
    state.itemRespawnTimer -= dt;
    if (state.itemRespawnTimer <= 0 && state.items.length < state.stage.targetItems) {
      const hasGift = state.items.some((it) => C.ITEMS[it.type].isGift);
      if (!hasGift) {
        spawnItem(pickWishGift());
      } else {
        spawnItem();
      }
      state.itemRespawnTimer = state.gameMode === "endless" ? 1.85 : 2.3;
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
      confessPhase: state.confessPhase,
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
      const npc = state.npcs[i];
      if (npc.isBear) {
        if (updateBear(npc, dt)) return;
        continue;
      }
      AI.updateNPC(npc, dt, {
        dong: d, xiaocens: state.xiaocens, npcs: state.npcs, stage: state.stage,
        isAttract: false, worldW: state.worldW, worldH: state.worldH,
        sound, spawnParticles, addFloat, bumpScore, onXiaoQiuPitch: spawnXiaoQiuPitch,
      });
    }

    // 董董與 CL 互動（當面告白 / 心願送禮 / 普通心動）
    const dCL = P.dist(d.x, d.y, state.cl.x, state.cl.y);
    if (state.confessPhase && dCL < C.CL.confessRadius) {
      sound.playVictory();
      spawnParticles(state.cl.x, state.cl.y, "#ec4899", 26, "heart");
      AI.say(state.cl, AI.pickRandom(C.QUOTES.clConfessDone), 2.5);
      syncHUD();
      completeStage();
      return;
    }

    if (!state.confessPhase && dCL < C.CL.auraRadius && state.cl.loveCooldown <= 0) {
      const holding = d.holdingGift;
      const wishDef = C.ITEMS[state.cl.wishGift];
      const isWish = Boolean(holding && state.cl.wishGift && holding === state.cl.wishGift);

      if (isWish) {
        // 必須拿到完全正確的 CL 想要道具才加分＆加心動！
        const g = C.ITEMS[holding];
        d.holdingGift = null;
        state.giftsDelivered += 1;
        state.wishGiftsHit += 1;
        const affGain = g.affection;
        state.affection = Math.min(100, state.affection + affGain);
        const gained = bumpScore(Math.round(g.score * 1.5));
        sound.playLove(true);
        state.hitstop = 0.06;
        addShake(7);
        spawnParticles(state.cl.x, state.cl.y, "#ec4899", 22, "heart");
        addFloat(state.cl.x, state.cl.y - 48, `💖 正確命中！+${affGain}% 心動 +${gained}`, "#be185d");
        AI.say(d, AI.pickRandom(C.QUOTES.dongConfess), 2.3);
        AI.say(state.cl, `對！我最想要${g.icon}${g.short}了💖`, 2.6);
        state.cl.wishGift = pickWishGift(holding);
        ensureWishGiftOnMap();

        for (let i = 0; i < state.xiaocens.length; i++) {
          const xc = state.xiaocens[i];
          if (g.stunXiaocen || P.dist(state.cl.x, state.cl.y, xc.x, xc.y) < 360) {
            xc.state = "stun";
            xc.stateTimer = Math.max(xc.stateTimer, g.stunXiaocen || 1.3);
            AI.say(xc, AI.pickRandom(xc.variant === "yuxiang" ? C.QUOTES.yuxiangStun : C.QUOTES.xiaocenStun), 1.6);
            spawnParticles(xc.x, xc.y, "#fde047", 9, "star");
          }
          if (g.slowXiaocen) xc.slowTimer = Math.max(xc.slowTimer, g.slowXiaocen);
        }

        state.cl.loveCooldown = C.CL.loveCooldown;
        state.cl.shyTimer = 2.6;
        const farWps = state.stage.clWaypoints.slice().sort(
          (a, b) => P.dist(b.x, b.y, d.x, d.y) - P.dist(a.x, a.y, d.x, d.y)
        );
        state.cl.escapeTarget = farWps[Math.floor(Math.random() * Math.min(2, farWps.length))];
        handleAffectionThreshold();
      } else {
        // 空手或拿錯道具：完全不加分、不加心動、不衝 combo，並明確提醒要拿哪個！
        state.cl.loveCooldown = 1.9;
        const wrongName = holding ? C.ITEMS[holding].short : "";
        const hint = holding
          ? `不是${wrongName}！我要${wishDef.icon}${wishDef.short}`
          : `先拿${wishDef.icon}${wishDef.short}給我才加分喔！`;
        addFloat(state.cl.x, state.cl.y - 46, `⚠ 拿錯（+0）！需拿 ${wishDef.icon}${wishDef.short}`, "#be185d");
        AI.say(state.cl, hint, 2.2);
        AI.say(d, AI.pickRandom(C.QUOTES.dongConfess), 1.8);
      }
    }

    // 險閃與雙壞人碰撞檢查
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
        d.stamina = Math.min(C.PLAYER.staminaMax, d.stamina + 34);
        const gained = bumpScore(180);
        sound.playNearMiss();
        state.hitstop = 0.04;
        const foeName = xc.variant === "yuxiang" ? "黃昱翔" : xc.isPhantom ? "聖人" : "小岑";
        addFloat(d.x, d.y - 44, `⚡ 險閃${foeName}！+${gained}`, "#0284c7");
        AI.say(d, AI.pickRandom(C.QUOTES.dongNearMiss), 1.5);
        spawnParticles(d.x, d.y, "#38bdf8", 9, "star");
      }

      if (dXC < hitDist && d.invulnTimer <= 0 && xc.state !== "stun" && xc.state !== "decoy") {
        if (d.shield) {
          d.shield = false;
          d.invulnTimer = 1.1;
          xc.state = "stun";
          xc.stateTimer = 1.1;
          addShake(7);
          sound.playShieldBreak();
          addFloat(d.x, d.y - 42, "🛡 免死金牌擋下！", "#0284c7");
          spawnParticles(d.x, d.y, "#38bdf8", 12, "star");
        } else {
          xc.state = "stun";
          xc.stateTimer = 0.85;
          const byName = xc.variant === "yuxiang" ? "我姓岑嘿嘿抓到了！-1❤" : "被小岑強行告白！-1❤";
          if (damageDong(xc.x, xc.y, byName)) return;
        }
        break;
      }
    }

    const targetScale = computeTargetScale();
    state.camTarget = targetScale;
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
    if (document.hidden && state.mode === "playing") togglePause();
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

  canvas.addEventListener("pointerdown", (e) => {
    if (isMobile || state.mode !== "playing" || e.button !== 0) return;
    sound.unlock();
    const worldX = (e.clientX - vw / 2) / state.cam.scale + state.cam.x;
    const worldY = (e.clientY - vh / 2) / state.cam.scale + state.cam.y;
    capManualAngle = Math.atan2(worldY - state.dong.y, worldX - state.dong.x);
    capQueued = true;
  });

  const joyZone = elJoyZone;
  const joyBase = elJoyBase;
  const joyKnob = document.getElementById("joystick-knob");
  let joyPointerId = null;
  let joyOrigin = { x: 0, y: 0 };
  let joyZoneRect = null;
  let joyHalf = 55;
  let joyMaxR = 46;

  function placeJoyBase() {
    joyBase.style.left = `${joyOrigin.x - joyZoneRect.left - joyHalf}px`;
    joyBase.style.top = `${joyOrigin.y - joyZoneRect.top - joyHalf}px`;
    joyBase.style.bottom = "auto";
  }

  // 浮動搖桿：左半部任何位置按下就從手指處開始控制，手指拖太遠時搖桿會跟著走
  joyZone.addEventListener("pointerdown", (e) => {
    if (joyPointerId !== null) return;
    e.preventDefault();
    sound.unlock();
    joyPointerId = e.pointerId;
    joyZoneRect = joyZone.getBoundingClientRect();
    joyHalf = (joyBase.offsetWidth || 110) / 2;
    joyMaxR = Math.max(36, joyHalf * 0.82);
    const ox = Math.max(joyHalf + 4, Math.min(joyZoneRect.width - joyHalf - 4, e.clientX - joyZoneRect.left));
    const oy = Math.max(joyHalf + 4, Math.min(joyZoneRect.height - joyHalf - 4, e.clientY - joyZoneRect.top));
    joyOrigin = { x: joyZoneRect.left + ox, y: joyZoneRect.top + oy };
    placeJoyBase();
    joyZone.classList.add("active");
    try {
      joyZone.setPointerCapture(e.pointerId);
    } catch (_) {
      // ignore
    }
    updateJoy(e.clientX, e.clientY);
  });
  joyZone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  });
  const resetJoy = (e) => {
    if (e && e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    touchVec.x = 0;
    touchVec.y = 0;
    joyKnob.style.transform = "translate3d(-50%, -50%, 0)";
    joyBase.style.left = "";
    joyBase.style.top = "";
    joyBase.style.bottom = "";
    joyZone.classList.remove("active");
  };
  joyZone.addEventListener("pointerup", resetJoy);
  joyZone.addEventListener("pointercancel", resetJoy);
  joyZone.addEventListener("lostpointercapture", resetJoy);

  function updateJoy(cx, cy) {
    let dx = cx - joyOrigin.x;
    let dy = cy - joyOrigin.y;
    let d = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    const follow = joyMaxR * 1.35;
    if (d > follow) {
      const shift = d - follow;
      joyOrigin.x += Math.cos(ang) * shift;
      joyOrigin.y += Math.sin(ang) * shift;
      placeJoyBase();
      dx = cx - joyOrigin.x;
      dy = cy - joyOrigin.y;
      d = follow;
    }
    const clamped = Math.min(joyMaxR, d);
    const kx = Math.cos(ang) * clamped;
    const ky = Math.sin(ang) * clamped;
    joyKnob.style.transform = `translate3d(calc(-50% + ${kx.toFixed(1)}px), calc(-50% + ${ky.toFixed(1)}px), 0)`;
    if (d <= joyMaxR * 0.14) {
      touchVec.x = 0;
      touchVec.y = 0;
      return;
    }
    touchVec.x = Math.cos(ang);
    touchVec.y = Math.sin(ang);
  }

  document.getElementById("touch-dash").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    buzz(10);
    dashQueued = true;
  });
  document.getElementById("touch-decoy").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    buzz(10);
    decoyQueued = true;
  });
  elTouchCap.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    sound.unlock();
    buzz(10);
    capManualAngle = null;
    capQueued = true;
  });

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

  document.getElementById("save-score-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!lastRunRecord) return;
    const form = document.getElementById("save-score-form");
    const msgEl = document.getElementById("save-msg");
    const submitBtn = form.querySelector('button[type="submit"]');
    const rawName = document.getElementById("player-name").value.trim() || "董庭維";
    const entry = { ...lastRunRecord, name: rawName };

    // 先寫入本機備援
    const list = loadBoard();
    list.push(entry);
    list.sort((a, b) => (b.score - a.score) || ((b.wave || 0) - (a.wave || 0)) || (a.timeSec - b.timeSec));
    saveBoard(list);

    if (!isCloudBoard()) {
      form.classList.add("hidden");
      msgEl.textContent = "💾 已登錄本機排行榜！";
      msgEl.classList.remove("hidden");
      sound.playPickup(3);
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "上傳中…";
    }
    try {
      // 使用 text/plain 避免 Google Apps Script 拒絕 CORS OPTIONS 預檢
      const resp = await fetch(C.LEADERBOARD_API_URL.trim(), {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(entry),
      });
      const data = await resp.json();
      if (data && data.ok) {
        msgEl.textContent = "☁️ 已登錄全服共用排行榜！";
      } else {
        throw new Error("Save failed");
      }
    } catch (_) {
      msgEl.textContent = "⚠ 雲端暫時無法連線，已先存於本機紀錄！";
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "登錄排行榜";
      }
    }
    form.classList.add("hidden");
    msgEl.classList.remove("hidden");
    sound.playPickup(3);
  });

  loadStage(0, true, selectedMode);
  let lastTs = performance.now();
  function frame(ts) {
    const rawDt = (ts - lastTs) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    lastTs = ts;
    if (state.mode === "playing" && rawDt > 0 && rawDt < 0.25) {
      perfAccum += rawDt;
      perfFrames += 1;
      if (perfAccum >= 2.5) {
        const avg = perfAccum / perfFrames;
        if (avg > 0.024 && dprCap > 1) {
          dprCap = Math.max(1, dprCap - 0.25);
          resize();
        }
        perfAccum = 0;
        perfFrames = 0;
      }
    }
    update(dt);
    R.render(ctx, vw, vh, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
