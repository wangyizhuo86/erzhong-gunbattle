import * as THREE from "../vendor/three/three.module.js";
import { WORLD_BOUNDS, PLAYER_START, PLAYER_HEIGHT, EYE_HEIGHT, PLAYER_RADIUS, WEAPONS, WAVES, NAV_POIS, SAVE_KEY } from "./config.js";
import { SCENE_DATA } from "./data/scene-data.js";
import { buildWorld, createMinimapModel } from "./world.js";
import { resolveMovement, raycastWorld, NavGrid } from "./physics.js";
import { RangeAudio } from "./audio.js";
import { TargetManager } from "./targets.js";
import { WeaponSystem } from "./weapons.js";
import { Hud } from "./hud.js";
import { CampusAccess } from "./interiors.js";
import { CheatManager, CHEAT_DEFINITIONS } from "./cheats.js";
import { VisibilityOptimizer } from "./visibility.js";
import { RenderBudget } from "./render-budget.js";
import { SCHOOL_DIMENSIONS } from "./dimensions.js";

const $ = (id) => document.getElementById(id);
const DEBUG = new URLSearchParams(location.search).has("debug");
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TAU = Math.PI * 2;

const canvas = $("scene");
let renderer, scene, camera, world, targets, weapons, nav, hud, audio, access, cheats, visibility, renderBudget;
let mapModel, routeGroup, routeDots = [], beacon;
let lastTime = 0, fpsFrames = 0, fpsClock = 0, fpsValue = 60;
const NOTICE_WAIT_MS = 30000;
const UPGRADE_DEFS = {
  damage: { label: "伤害", baseCost: 2, growth: 2, summary: "全武器伤害 +12%" },
  fireRate: { label: "射速", baseCost: 3, growth: 2, summary: "全武器射速 +5%" },
  magSize: { label: "弹匣", baseCost: 2, growth: 2, summary: "全武器弹匣 +4 发" },
};
const warmNoticeState = {
  open: false,
  ready: false,
  acknowledged: false,
  readyAt: 0,
  timer: null,
};
const cheatMenuState = { open: false, pausedByMenu: false };

const state = {
  mode: "loading",
  time: 0,
  elapsed: 0,
  hp: 100,
  score: 0,
  kills: 0,
  shots: 0,
  hits: 0,
  combo: 0,
  comboTimer: 0,
  maxCombo: 0,
  wave: 0,
  waveTotal: 0,
  waveClearPending: false,
  waveClearTimer: 0,
  hurtInvuln: 0,
  damageTimeout: 0,
  shake: 0,
  lastShotTime: -10,
  explore: false,
  pointerLocked: false,
  dragMode: false,
  pendingShots: [],
  tracers: [],
  decals: [],
  route: [],
  routeTimer: 0,
  routeKey: "",
  triggerEdge: false,
  lookDX: 0,
  lookDY: 0,
  keys: new Set(),
  buttons: { left: false, right: false },
  progression: { level: 1, xp: 0, xpTotal: 0, materials: 0, xpNeed: 60, materialNeed: 6 },
  player: {
    x: PLAYER_START.x, z: PLAYER_START.z, groundY: 0, vy: 0, onGround: true,
    vx: 0, vz: 0, yaw: PLAYER_START.yaw, pitch: 0, eye: EYE_HEIGHT,
    bob: 0, stepDist: 0, speed: 0,
  },
};

const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpV3 = new THREE.Vector3();
const raycaster = new THREE.Raycaster();

const dom = {
  loading: $("loading"), loadingBar: $("loadingBar"), loadingText: $("loadingText"),
  menu: $("menuScreen"), hud: $("hud"), pause: $("pauseScreen"), victory: $("victoryScreen"), gameover: $("gameoverScreen"),
  start: $("startBtn"), replay: $("replayBtn"), explore: $("exploreBtn"), retry: $("retryBtn"), resume: $("resumeBtn"),
  soundMenu: $("soundBtnMenu"), soundHud: $("soundBtnHud"), pauseBtn: $("pauseBtn"), best: $("bestScore"), fatal: $("fatalError"),
  warmNotice: $("warmNotice"), warmNoticeClose: $("warmNoticeClose"), warmNoticeConfirm: $("warmNoticeConfirm"),
  warmNoticeStatus: $("warmNoticeStatus"), warmNoticeCountdown: $("warmNoticeCountdown"), warmNoticeBar: $("warmNoticeBar"), warmNoticeNote: $("warmNoticeNote"),
  interactPrompt: $("interactPrompt"), gunLevel: $("gunLevel"), xpText: $("xpText"), materialText: $("materialText"), xpFill: $("xpFill"),
  adsReticle: $("adsReticle"),
  cheatMenu: $("cheatMenu"), cheatList: $("cheatList"), cheatStatus: $("cheatStatus"), cheatClose: $("cheatClose"),
};

function upgradeCost(kind) {
  const def = UPGRADE_DEFS[kind];
  return def.baseCost + def.growth * (weapons?.upgradeLevels?.[kind] || 0);
}

function xpNeeded(level) {
  return 60 + Math.max(0, level - 1) * 48;
}

function updateProgressionUi() {
  const p = state.progression;
  dom.gunLevel.textContent = `Lv.${p.level}`;
  dom.xpText.textContent = `${p.xp} / ${p.xpNeed} XP`;
  dom.materialText.textContent = `材料 ${p.materials}`;
  dom.xpFill.style.width = `${clamp(p.xp / p.xpNeed * 100, 0, 100).toFixed(1)}%`;
  document.querySelectorAll("[data-upgrade]").forEach((button) => {
    const kind = button.dataset.upgrade;
    const lv = weapons?.upgradeLevels?.[kind] || 0;
    const cost = upgradeCost(kind);
    button.querySelector("small").textContent = `Lv.${lv} · ${cost} 材料`;
    button.disabled = !weapons || p.materials < cost;
  });
}

function gainProgression(target) {
  const reward = target.type === "boss" ? { xp: 100, material: 6 } : target.type === "sentinel" ? { xp: 28, material: 2 } : { xp: 18, material: 1 };
  const p = state.progression;
  p.xp += reward.xp;
  p.xpTotal += reward.xp;
  p.materials += reward.material;
  let leveled = 0;
  while (p.xp >= p.xpNeed) {
    p.xp -= p.xpNeed;
    p.level++;
    leveled++;
    p.xpNeed = xpNeeded(p.level);
  }
  weapons.setPlayerLevel(p.level);
  if (leveled) {
    hud.toast(`枪械熟练度提升至 Lv.${p.level} · 全武器伤害 +${leveled * 8}%`, 2300);
    hud.addFeed(`<b>熟练度升级</b> Lv.${p.level} · 伤害与射速提升`, true);
    audio.sfx("wave");
  }
  updateProgressionUi();
  return reward;
}

function spendUpgrade(kind) {
  if (!weapons || !(kind in UPGRADE_DEFS) || state.mode === "menu" || state.mode === "loading") return false;
  const cost = upgradeCost(kind);
  if (state.progression.materials < cost) {
    hud.toast(`材料不足 · ${UPGRADE_DEFS[kind].label}升级需要 ${cost} 份材料`, 1600);
    audio.sfx("empty");
    return false;
  }
  state.progression.materials -= cost;
  weapons.upgrade(kind);
  hud.toast(`${UPGRADE_DEFS[kind].label}升级成功 · ${UPGRADE_DEFS[kind].summary}`, 2100);
  hud.addFeed(`<b>枪械升级</b> ${UPGRADE_DEFS[kind].label} Lv.${weapons.upgradeLevels[kind]}`, true);
  hud.showHit(true, false);
  audio.sfx("wave");
  updateProgressionUi();
  return true;
}

function renderCheatMenu() {
  if (!cheats || !dom.cheatList) return;
  dom.cheatList.replaceChildren();
  const entries = cheats.list();
  for (const cheat of entries) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `cheat-item${cheat.enabled ? " active" : ""}`;
    button.dataset.cheat = cheat.id;
    button.setAttribute("aria-pressed", String(cheat.enabled));

    const hotkey = document.createElement("kbd");
    hotkey.textContent = cheat.hotkey;
    const copy = document.createElement("span");
    copy.className = "cheat-copy";
    const title = document.createElement("b");
    title.textContent = cheat.name;
    const description = document.createElement("small");
    description.textContent = cheat.description;
    copy.append(title, description);
    const stateLabel = document.createElement("span");
    stateLabel.className = "cheat-toggle";
    stateLabel.textContent = cheat.enabled ? "已开启" : "已关闭";
    button.append(hotkey, copy, stateLabel);
    button.addEventListener("click", () => cheats.toggle(cheat.id));
    dom.cheatList.appendChild(button);
  }
  const active = entries.filter((entry) => entry.enabled).length;
  dom.cheatStatus.textContent = active ? `${active} 项作弊已启用` : "全部关闭 · 原始规则";
  dom.cheatStatus.classList.toggle("active", active > 0);
}

function handleCheatChange(id, enabled, definition) {
  if (id === "infiniteHealth" && enabled) {
    state.hp = 100;
    state.damageTimeout = 0;
  }
  if (id === "infiniteAmmo" && enabled && weapons) {
    weapons.ammo = weapons.ammo.map((_, index) => weapons.effectiveWeapon(index).magSize);
    weapons.reloading = false;
    weapons.reloadTimer = 0;
  }
  renderCheatMenu();
  audio?.sfx("ui");
  if (hud && (state.mode === "playing" || state.mode === "explore")) {
    hud.toast(`作弊${enabled ? "开启" : "关闭"} · ${definition.name}`, 1300);
  }
}

function openCheatMenu() {
  if (warmNoticeState.open || cheatMenuState.open || !cheats) return false;
  cheatMenuState.pausedByMenu = state.mode === "playing" || state.mode === "explore";
  if (cheatMenuState.pausedByMenu) pauseGame();
  cheatMenuState.open = true;
  dom.cheatMenu.classList.remove("hidden");
  renderCheatMenu();
  dom.cheatClose.focus({ preventScroll: true });
  return true;
}

function closeCheatMenu(autoResume = true) {
  if (!cheatMenuState.open) return false;
  dom.cheatMenu.classList.add("hidden");
  const shouldResume = autoResume && cheatMenuState.pausedByMenu && state.mode === "paused";
  cheatMenuState.open = false;
  cheatMenuState.pausedByMenu = false;
  if (shouldResume) resumeGame();
  return true;
}

function toggleCheatMenu() {
  if (cheatMenuState.open) closeCheatMenu(true);
  else openCheatMenu();
}

function setLoading(pct, text) {
  dom.loadingBar.style.width = `${pct}%`;
  if (text) dom.loadingText.textContent = text;
}

function renderWarmNoticeCountdown() {
  const remaining = Math.max(0, warmNoticeState.readyAt - performance.now());
  const seconds = Math.ceil(remaining / 1000);
  const elapsedRatio = clamp(1 - remaining / NOTICE_WAIT_MS, 0, 1);
  dom.warmNoticeCountdown.textContent = remaining > 0 ? `${seconds} 秒` : "可关闭";
  dom.warmNoticeBar.style.width = `${(elapsedRatio * 100).toFixed(2)}%`;
  if (!warmNoticeState.ready) {
    dom.warmNoticeStatus.textContent = "请完整阅读，倒计时结束后方可关闭";
    dom.warmNoticeConfirm.textContent = `仔细阅读中（${seconds} 秒）`;
  }
}

function finishWarmNoticeCountdown() {
  if (!warmNoticeState.open || warmNoticeState.ready) return;
  warmNoticeState.ready = true;
  if (warmNoticeState.timer) {
    clearInterval(warmNoticeState.timer);
    warmNoticeState.timer = null;
  }
  dom.warmNoticeBar.style.width = "100%";
  dom.warmNoticeCountdown.textContent = "可关闭";
  dom.warmNoticeStatus.textContent = "已完成阅读等待，可手动关闭或进入靶场";
  dom.warmNoticeConfirm.textContent = "确认并进入靶场";
  dom.warmNoticeNote.textContent = "倒计时已结束。提示不会自动关闭，请手动关闭或确认进入靶场。";
  dom.warmNoticeClose.disabled = false;
  dom.warmNoticeConfirm.disabled = false;
  dom.warmNoticeClose.setAttribute("aria-disabled", "false");
  dom.warmNoticeConfirm.setAttribute("aria-disabled", "false");
  dom.warmNotice.classList.add("ready");
}

function showWarmNotice() {
  if (warmNoticeState.acknowledged || warmNoticeState.open) return;
  warmNoticeState.open = true;
  warmNoticeState.ready = false;
  dom.warmNoticeClose.disabled = true;
  dom.warmNoticeConfirm.disabled = true;
  dom.warmNoticeClose.setAttribute("aria-disabled", "true");
  dom.warmNoticeConfirm.setAttribute("aria-disabled", "true");
  dom.warmNoticeNote.textContent = "倒计时结束前不可关闭；倒计时结束后不会自动关闭，请手动确认。";
  dom.warmNotice.classList.remove("ready", "hidden");
  warmNoticeState.readyAt = performance.now() + NOTICE_WAIT_MS;
  renderWarmNoticeCountdown();
  warmNoticeState.timer = setInterval(() => {
    if (!warmNoticeState.open) return;
    renderWarmNoticeCountdown();
    if (performance.now() >= warmNoticeState.readyAt) finishWarmNoticeCountdown();
  }, 100);
}

function dismissWarmNotice(enterGame = false) {
  if (!warmNoticeState.open || !warmNoticeState.ready || performance.now() < warmNoticeState.readyAt) return false;
  if (warmNoticeState.timer) {
    clearInterval(warmNoticeState.timer);
    warmNoticeState.timer = null;
  }
  warmNoticeState.open = false;
  warmNoticeState.acknowledged = true;
  dom.warmNotice.classList.add("hidden");
  dom.warmNotice.classList.remove("ready");
  if (enterGame) startGame();
  else dom.start.focus({ preventScroll: true });
  return true;
}

function requestGameStart() {
  if (warmNoticeState.open) return;
  if (!warmNoticeState.acknowledged) {
    showWarmNotice();
    return;
  }
  startGame();
}

async function boot() {
  try {
    setLoading(8, "初始化 WebGL2 渲染器");
    await wait(24);
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false, stencil: false });
    renderBudget = new RenderBudget(renderer);
    renderBudget.resize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 900);
    camera.rotation.order = "YXZ";
    scene.add(camera);

    audio = new RangeAudio();
    hud = new Hud();
    cheats = new CheatManager(CHEAT_DEFINITIONS);
    cheats.onChange(handleCheatChange);
    setLoading(26, "生成 2024 校园平面与 OSM 街道几何");
    await wait(28);
    world = buildWorld(scene, renderer);
    visibility = new VisibilityOptimizer(camera, { maxDistance: 390, interiorKeepRadius: 40 });
    visibility.addRoots(world.exteriorRoots);
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    access = new CampusAccess(scene, world, {
      onTeleport: (x, z, yaw) => {
        const p = state.player;
        p.x = x; p.z = z; p.yaw = yaw; p.pitch = 0; p.vx = 0; p.vz = 0; p.vy = 0;
        p.groundY = access ? access.getFloorHeight(x, z, 0) : 0; p.onGround = true;
        updateCamera(0, true);
      },
      onNotify: (type, text) => {
        audio.sfx(type === "doorOpen" || type === "doorClose" || type === "enterBuilding" || type === "exitBuilding" ? "switch" : "ui");
        hud.toast(text, 1200);
      },
    });
    setLoading(70, "构建程序化立面、地标与碰撞层");
    await wait(28);
    targets = new TargetManager(scene, audio, {
      onKill: handleTargetKill,
      onPlayerHit: handlePlayerHit,
      onBossPhase: () => { state.waveTotal += 2; hud.updateWaveProgress(targets.getAliveCount(), state.waveTotal); hud.toast("铁哨核心进入过载模式 · 增援抵达", 2400); hud.addFeed("<b>警告</b> 铁哨核心过载，增援已部署", true); },
    });
    weapons = new WeaponSystem(camera, audio);
    weapons.rig.visible = false;
    nav = new NavGrid(world.colliders);
    mapModel = createMinimapModel(world);
    hud.setupMap(mapModel);
    createRouteIndicators();
    createObjectiveBeacon();
    bindEvents();
    renderCheatMenu();
    updateBest();
    syncSoundUi();

    setLoading(92, "校准 Pointer Lock、命中射线与训练靶标");
    await wait(28);
    state.mode = "menu";
    dom.loading.classList.add("done");
    dom.menu.classList.remove("hidden");
    installDebugBridge();
    window.__RANGE_READY__ = true;
    showWarmNotice();
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    dom.loading.classList.add("done");
    dom.fatal.textContent = `3D 场景初始化失败\n${err.message}\n请使用支持 WebGL2 的 Edge / Chrome 并确认硬件加速已开启。`;
    dom.fatal.classList.remove("hidden");
  }
}

function bindEvents() {
  window.addEventListener("resize", onResize);
  document.addEventListener("pointerlockchange", onPointerLockChange);
  document.addEventListener("pointerlockerror", () => enableDragFallback());
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", (e) => { state.keys.delete(e.code); if (["Space", "KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); });
  window.addEventListener("blur", clearInputs);
  document.addEventListener("visibilitychange", () => { if (document.hidden && (state.mode === "playing" || state.mode === "explore")) pauseGame(); });
  canvas.addEventListener("mousemove", onMouseMove);
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  dom.start.addEventListener("click", requestGameStart);
  dom.replay.addEventListener("click", requestGameStart);
  dom.retry.addEventListener("click", requestGameStart);
  dom.warmNoticeClose.addEventListener("click", (event) => { event.preventDefault(); dismissWarmNotice(false); });
  dom.warmNoticeConfirm.addEventListener("click", (event) => { event.preventDefault(); dismissWarmNotice(true); });
  dom.warmNotice.addEventListener("click", (event) => {
    if (event.target === dom.warmNotice && warmNoticeState.ready) dismissWarmNotice(false);
  });
  dom.resume.addEventListener("click", resumeGame);
  dom.pauseBtn.addEventListener("click", pauseGame);
  $("restartPauseBtn").addEventListener("click", requestGameStart);
  $("menuPauseBtn").addEventListener("click", goMenu);
  $("menuVictoryBtn").addEventListener("click", goMenu);
  $("menuGameoverBtn").addEventListener("click", goMenu);
  dom.explore.addEventListener("click", startExplore);
  dom.soundMenu.addEventListener("click", toggleSound);
  dom.soundHud.addEventListener("click", toggleSound);
  dom.cheatClose.addEventListener("click", () => closeCheatMenu(true));
  dom.cheatMenu.addEventListener("click", (event) => { if (event.target === dom.cheatMenu) closeCheatMenu(true); });
  document.querySelectorAll("[data-slot]").forEach((b) => b.addEventListener("click", () => { if (state.mode === "playing" || state.mode === "explore") { weapons.switchTo(Number(b.dataset.slot)); hud.updateWeapon(weapons, weaponInput()); } }));
  document.querySelectorAll("[data-upgrade]").forEach((b) => b.addEventListener("click", (event) => { event.preventDefault(); spendUpgrade(b.dataset.upgrade); }));
}

function onResize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  renderBudget.resize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

function toggleSound() {
  audio.init(); audio.setEnabled(!audio.enabled);
  if (audio.enabled && (state.mode === "playing" || state.mode === "explore")) audio.startMusic();
  syncSoundUi(); audio.sfx("ui");
}
function syncSoundUi() {
  dom.soundMenu.textContent = `声音：${audio.enabled ? "开" : "关"}`;
  dom.soundHud.textContent = audio.enabled ? "♪" : "×";
}

function currentBest() { try { const raw = localStorage.getItem(SAVE_KEY); return raw ? JSON.parse(raw) : null; } catch (_) { return null; } }
function updateBest() { const best = currentBest(); dom.best.textContent = best ? `${best.rank || "A"} 级 · ${String(best.score).padStart(6, "0")} 分` : "尚无记录"; }

// ---------------------------------------------------------------------------
// Menu attract camera and game lifecycle
// ---------------------------------------------------------------------------
function updateMenuCamera(t) {
  const angle = 0.47 + Math.sin(t * 0.045) * 0.17;
  camera.fov = 60; camera.updateProjectionMatrix();
  camera.position.set(-30 + Math.sin(angle) * 285, 108 + Math.sin(t * 0.1) * 10, 76 + Math.cos(angle) * 285);
  camera.lookAt(-33, 9, 34);
  if (weapons) weapons.rig.visible = false;
  if (beacon) beacon.visible = false;
  if (routeGroup) routeGroup.visible = false;
}

function startGame() {
  if (!renderer) return;
  closeCheatMenu(false);
  dom.menu.classList.add("hidden");
  dom.pause.classList.add("hidden"); dom.victory.classList.add("hidden"); dom.gameover.classList.add("hidden");
  dom.hud.classList.remove("hidden");
  audio.init(); audio.startMusic(); audio.sfx("ui");
  access.reset();
  targets.clearAll();
  weapons.reset(); weapons.rig.visible = true;
  resetPlayer();
  state.mode = "playing"; state.explore = false; state.elapsed = 0; state.hp = 100; state.score = 0; state.kills = 0; state.shots = 0; state.hits = 0; state.combo = 0; state.comboTimer = 0; state.maxCombo = 0; state.wave = 0; state.waveClearPending = false; state.waveClearTimer = 0; state.hurtInvuln = 0; state.damageTimeout = 0; state.shake = 0; state.lastShotTime = -10; state.route = []; state.routeKey = ""; state.routeTimer = 0; state.pendingShots.length = 0;
  state.progression = { level: 1, xp: 0, xpTotal: 0, materials: 0, xpNeed: xpNeeded(1) };
  updateProgressionUi();
  clearTracersAndDecals();
  dom.damageFx = hud.el.damageFx; hud.damageOpacity = 0;
  requestPointerLock();
  startWave(0);
}

function resetPlayer() {
  const p = state.player;
  p.x = PLAYER_START.x; p.z = PLAYER_START.z; p.groundY = 0; p.vy = 0; p.onGround = true; p.vx = 0; p.vz = 0; p.yaw = PLAYER_START.yaw; p.pitch = 0; p.bob = 0; p.stepDist = 0; p.speed = 0;
  state.lookDX = 0; state.lookDY = 0; state.triggerEdge = false;
}

function startExplore() {
  dom.victory.classList.add("hidden");
  access.reset();
  targets.clearAll();
  state.mode = "explore"; state.explore = true; state.waveClearPending = false;
  hud.el.bossHud.classList.add("hidden");
  hud.el.waveChip.textContent = "FREE ROAM"; hud.el.objectiveTitle.textContent = "自由游览和平大道"; hud.el.objectiveDetail.textContent = "沿和平大道向南，前往新乡体育馆与中原路交叉口"; hud.el.objectiveCount.textContent = "—"; hud.el.zoneName.textContent = "和平大道走廊";
  state.route = []; state.routeKey = ""; state.routeTimer = 0;
  audio.init(); audio.startMusic();
  requestPointerLock();
}

function pauseGame() {
  if (state.mode !== "playing" && state.mode !== "explore") return;
  state.mode = "paused"; state.inputWasExplore = state.explore;
  clearInputs(); audio.stopMusic();
  dom.pause.classList.remove("hidden");
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
}

function resumeGame() {
  if (state.mode !== "paused") return;
  closeCheatMenu(false);
  dom.pause.classList.add("hidden");
  state.mode = state.inputWasExplore ? "explore" : "playing";
  audio.init(); audio.startMusic(); requestPointerLock();
}

function goMenu() {
  closeCheatMenu(false);
  state.mode = "menu"; state.explore = false; state.waveClearPending = false;
  access?.reset(); clearInputs(); targets.clearAll(); audio.stopMusic(); audio.sfx("ui");
  dom.pause.classList.add("hidden"); dom.victory.classList.add("hidden"); dom.gameover.classList.add("hidden"); dom.hud.classList.add("hidden"); dom.menu.classList.remove("hidden");
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  updateBest();
}

function gameOver() {
  if (state.mode === "gameover" || state.mode === "victory") return;
  state.mode = "gameover"; clearInputs(); audio.stopMusic(); audio.sfx("death");
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  const copy = state.wave === 0 ? "校门靶群尚未清除。办公楼的柱子和校门柱都能提供遮挡，先处理近处靶机。" : state.wave === 1 ? "庭院靶群仍在运转。绕到办公楼北侧或南侧，利用连廊与花坛阻断敌方射线。" : "高难度靶群会发射多枚弹丸并在核心半血后召唤僚机。保持横向移动，及时用材料升级伤害、射速和弹匣。";
  $("gameoverCopy").textContent = copy;
  dom.gameover.classList.remove("hidden");
}

function finishGame() {
  if (state.mode === "victory") return;
  state.mode = "victory"; state.waveClearPending = false; clearInputs(); audio.stopMusic(); audio.sfx("victory");
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  hud.el.bossHud.classList.add("hidden");
  const accuracy = state.shots ? Math.round(state.hits / state.shots * 100) : 0;
  const rank = (state.elapsed <= 260 && accuracy >= 45 && state.maxCombo >= 3) ? "S" : (state.elapsed <= 420 && accuracy >= 28) ? "A" : "B";
  const finalScore = state.score + (rank === "S" ? 500 : rank === "A" ? 250 : 80) + Math.max(0, 300 - Math.floor(state.elapsed * 0.35));
  const result = { score: finalScore, elapsed: state.elapsed, accuracy, maxCombo: state.maxCombo, kills: state.kills, rank };
  state.lastResult = result;
  const best = currentBest();
  if (!best || finalScore > best.score) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(result)); } catch (_) {} }
  updateBest();
  hud.showResult(result);
}

// ---------------------------------------------------------------------------
// Pointer lock, mouse, keyboard
// ---------------------------------------------------------------------------
function requestPointerLock() {
  if (DEBUG && state.skipLock) return enableDragFallback();
  try {
    const res = canvas.requestPointerLock?.();
    if (res && typeof res.catch === "function") res.catch(() => enableDragFallback());
    if (!canvas.requestPointerLock) enableDragFallback();
  } catch (_) { enableDragFallback(); }
}

function enableDragFallback() {
  state.dragMode = true; state.pointerLocked = false;
  hud.setLockHint(true);
  hud.el.lockHint.textContent = state.mode === "playing" || state.mode === "explore" ? "指针锁定不可用 · 按住右键拖动视角，左键射击" : "点击画面锁定鼠标 · ESC 暂停";
}

function onPointerLockChange() {
  const was = state.pointerLocked;
  state.pointerLocked = document.pointerLockElement === canvas;
  if (state.pointerLocked) {
    state.dragMode = false; hud.setLockHint(false);
  } else {
    state.buttons.right = false; state.buttons.left = false;
    if (was && (state.mode === "playing" || state.mode === "explore")) pauseGame();
  }
}

function clearInputs() {
  state.keys.clear(); state.buttons.left = false; state.buttons.right = false; state.triggerEdge = false; state.lookDX = 0; state.lookDY = 0;
}

function onMouseMove(e) {
  if (state.mode !== "playing" && state.mode !== "explore") return;
  const canLook = state.pointerLocked || (state.dragMode && state.buttons.right);
  if (!canLook) return;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  const p = state.player;
  p.yaw -= dx * 0.00215;
  p.pitch = clamp(p.pitch - dy * 0.00205, -1.36, 1.36);
  state.lookDX += dx; state.lookDY += dy;
}

function onMouseDown(e) {
  if (state.mode !== "playing" && state.mode !== "explore") return;
  e.preventDefault();
  audio.init();
  if (!state.pointerLocked && !state.dragMode) { requestPointerLock(); return; }
  if (!state.pointerLocked && state.dragMode && e.button === 0 && !state.dragFallbackStarted) state.dragFallbackStarted = true;
  if (e.button === 0) {
    if (!state.buttons.left) state.triggerEdge = true;
    state.buttons.left = true;
  } else if (e.button === 2) {
    state.buttons.right = true;
  }
}

function onMouseUp(e) {
  if (e.button === 0) state.buttons.left = false;
  if (e.button === 2) state.buttons.right = false;
}

function onKeyDown(e) {
  if (warmNoticeState.open) {
    e.preventDefault();
    if (e.repeat) return;
    if (warmNoticeState.ready && e.code === "Escape") dismissWarmNotice(false);
    else if (warmNoticeState.ready && e.code === "Enter") dismissWarmNotice(true);
    return;
  }
  if (e.code === "KeyM" && !e.repeat) {
    e.preventDefault();
    toggleCheatMenu();
    return;
  }
  if (cheatMenuState.open) {
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === "Escape") {
      closeCheatMenu(true);
      return;
    }
    const cheat = cheats.list().find((entry) => entry.hotkey === e.code);
    if (cheat) cheats.toggle(cheat.id);
    return;
  }
  const codes = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "ShiftLeft", "ShiftRight", "KeyR", "KeyE", "KeyZ", "KeyX", "KeyC", "Digit1", "Digit2", "KeyP", "Escape", "KeyM", "KeyN"];
  if (state.mode !== "menu" && codes.includes(e.code)) e.preventDefault();
  if (state.mode === "menu" && e.code === "Enter") { startGame(); return; }
  if (e.code === "KeyN" && !e.repeat) { toggleSound(); return; }
  if (e.code === "KeyP" && !e.repeat) { if (state.mode === "paused") resumeGame(); else pauseGame(); return; }
  if (e.code === "Escape" && !e.repeat && (state.mode === "playing" || state.mode === "explore") && !state.pointerLocked) { pauseGame(); return; }
  if (state.mode !== "playing" && state.mode !== "explore") return;
  if (e.repeat) { state.keys.add(e.code); return; }
  state.keys.add(e.code);
  if (e.code === "KeyR") weapons.startReload();
  else if (e.code === "KeyE") { if (access.interact(state.player)) updateCamera(0, true); }
  else if (e.code === "KeyZ") spendUpgrade("damage");
  else if (e.code === "KeyX") spendUpgrade("fireRate");
  else if (e.code === "KeyC") spendUpgrade("magSize");
  else if (e.code === "Digit1") weapons.switchTo(0);
  else if (e.code === "Digit2") weapons.switchTo(1);
  else if (e.code === "Space" && state.player.onGround) {
    state.player.vy = 6.2; state.player.onGround = false; audio.sfx("jump");
  }
}

// ---------------------------------------------------------------------------
// Waves, combat and scoring
// ---------------------------------------------------------------------------
function startWave(index) {
  state.wave = index; state.waveClearPending = false; state.waveClearTimer = 0;
  const wave = WAVES[index];
  targets.spawnWave(wave.targets, wave.difficulty);
  state.waveTotal = targets.targets.length;
  hud.setWave(wave, state.waveTotal); hud.updateWaveProgress(targets.getAliveCount(), targets.targets.length);
  hud.showWave(wave, index);
  hud.el.bossHud.classList.toggle("hidden", !wave.boss);
  if (wave.boss) hud.updateBoss(targets.getBoss());
  state.route = []; state.routeKey = ""; state.routeTimer = 0;
  audio.sfx("wave");
}

function handleTargetKill(target) {
  state.kills++; state.combo++; state.comboTimer = 4.8; state.maxCombo = Math.max(state.maxCombo, state.combo);
  const mult = 1 + Math.min(24, state.combo) * 0.045;
  const pts = Math.round(target.cfg.score * mult);
  state.score += pts;
  const weak = target.type === "boss";
  hud.showHit(weak, true); hud.showDamage(`+${pts} 击毁`, true, true);
  hud.addFeed(`击毁 <b>${target.cfg.name}</b> +${pts}`, target.type !== "sentinel");
  const reward = gainProgression(target);
  hud.addFeed(`获得 <b>${reward.xp} XP</b> · ${reward.material} 份升级材料`);
  audio.sfx("kill");
  state.shake = Math.max(state.shake, target.type === "boss" ? 1.25 : 0.42);
  hud.updateWaveProgress(targets.getAliveCount(), state.waveTotal);
  if (targets.getAliveCount() === 0) triggerWaveClear();
}

function handlePlayerHit(dmg, pos, color) {
  if (state.mode !== "playing" || state.hurtInvuln > 0) return;
  if (cheats?.isEnabled("infiniteHealth")) {
    state.hp = 100;
    state.damageTimeout = 0;
    hud.flashDamage(0.16);
    return;
  }
  state.hp = Math.max(0, state.hp - dmg); state.hurtInvuln = 0.24; state.damageTimeout = 1;
  state.combo = 0; state.comboTimer = 0; state.shake = Math.max(state.shake, 0.9);
  hud.flashDamage(0.88); audio.sfx("hurt");
  hud.addFeed(`受到 <b>${dmg}</b> 点训练损伤`);
  if (state.hp <= 0) gameOver();
}

function triggerWaveClear() {
  if (state.waveClearPending || state.mode !== "playing") return;
  state.waveClearPending = true; state.waveClearTimer = 2.05;
  state.hp = Math.min(100, state.hp + 22);
  const bonus = 400 + state.wave * 220; state.score += bonus;
  audio.sfx("wave");
  hud.toast(state.wave < WAVES.length - 1 ? `波次完成 · 生命恢复 +22 · 战斗奖励 +${bonus}` : `全部 5 个关卡完成 · 战斗奖励 +${bonus}`, 2100);
  hud.updateWaveProgress(0, state.waveTotal);
  hud.el.objectiveCount.textContent = state.wave === WAVES.length - 1 ? "CLEAR" : "100%";
}

function processPendingShots() {
  if (!state.pendingShots.length) return;
  camera.updateMatrixWorld(true);
  world.scene?.updateMatrixWorld?.(true);
  scene.updateMatrixWorld(true);
  for (const shot of state.pendingShots.splice(0)) {
    const w = shot.weapon;
    const origin = camera.position.clone();
    const q = camera.quaternion;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const ang = Math.random() * TAU, rad = Math.sqrt(Math.random()) * shot.spread;
    const dir = fwd.clone().addScaledVector(right, Math.cos(ang) * rad).addScaledVector(up, Math.sin(ang) * rad).normalize();
    const shootingColliders = access.getActiveColliders(state.player);
    const worldHit = raycastWorld(origin, dir, w.range, shootingColliders, !access.inside);
    const maxT = worldHit.hit ? worldHit.distance + 0.04 : w.range;
    raycaster.set(origin, dir); raycaster.near = 0.05; raycaster.far = maxT;
    const hits = raycaster.intersectObjects(targets.hittables, false);
    const first = hits.find((h) => h.distance <= maxT && !h.object.userData.target?.dead);
    const muzzle = weapons.muzzleWorldPosition(new THREE.Vector3());
    let endPoint;
    if (first) {
      endPoint = first.point.clone();
      const target = first.object.userData.target;
      const weak = !!first.object.userData.weakpoint;
      const result = targets.applyDamage(target, w.damage, weak && target.cfg.weak > 1.2, first.point, dir);
      state.hits++;
      if (result && !result.killed) {
        const mult = 1 + Math.min(24, state.combo) * 0.045;
        const pts = Math.round((weak ? 12 : 7) * mult); state.score += pts;
        state.comboTimer = Math.max(state.comboTimer, 2.4);
        const weakOk = weak && result.damage > w.damage + 2;
        hud.showHit(weakOk, false); hud.showDamage(`${result.damage}${weakOk ? " 弱点" : ""}`, weakOk, false);
        audio.sfx(weakOk ? "weak" : "hit");
        state.shake = Math.max(state.shake, weakOk ? 0.34 : 0.16);
        if (target.type === "boss") hud.updateBoss(target);
      }
      addTracer(muzzle, endPoint, weak ? 0xffc24d : 0xfff1c6);
    } else if (worldHit.hit) {
      endPoint = origin.clone().addScaledVector(dir, worldHit.distance);
      const normal = new THREE.Vector3(worldHit.nx, worldHit.ny, worldHit.nz);
      if (normal.lengthSq() < 0.01) normal.copy(dir).negate();
      targets.spawnImpact(endPoint, normal, 0xffd08c);
      addBulletHole(endPoint, normal);
      addTracer(muzzle, endPoint, 0xffefc5);
    } else { endPoint = origin.clone().addScaledVector(dir, w.range); addTracer(muzzle, endPoint, 0xffefc5); }
  }
}

function weaponInput() {
  const p = state.player;
  const moving = state.mode === "playing" || state.mode === "explore";
  return {
    forward: moving ? ((state.keys.has("KeyW") || state.keys.has("ArrowUp")) ? 1 : 0) - ((state.keys.has("KeyS") || state.keys.has("ArrowDown")) ? 1 : 0) : 0,
    strafe: moving ? ((state.keys.has("KeyD") ? 1 : 0) - (state.keys.has("KeyA") ? 1 : 0)) : 0,
    moveX: p.moveX || 0, moveZ: p.moveZ || 0,
    sprint: state.keys.has("ShiftLeft") || state.keys.has("ShiftRight"),
    trigger: state.buttons.left, edge: state.triggerEdge,
    ads: state.pointerLocked && state.buttons.right,
    sinceShot: state.elapsed - state.lastShotTime,
    lookDX: state.lookDX, lookDY: state.lookDY,
    infiniteAmmo: cheats?.isEnabled("infiniteAmmo") === true,
  };
}

function addTracer(from, to, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false });
  const line = new THREE.Line(geo, mat); scene.add(line); state.tracers.push({ line, life: 0.075, maxLife: 0.075 });
}

function addBulletHole(point, normal) {
  const geo = new THREE.CircleGeometry(0.075 + Math.random() * 0.035, 10);
  const mat = new THREE.MeshBasicMaterial({ color: 0x1f2b27, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.copy(point).addScaledVector(normal, 0.018);
  mesh.lookAt(point.clone().add(normal)); scene.add(mesh);
  state.decals.push({ mesh, life: 18 });
  if (state.decals.length > 72) { const d = state.decals.shift(); scene.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.dispose(); }
}

function clearTracersAndDecals() {
  for (const t of state.tracers) { scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); }
  state.tracers.length = 0;
  for (const d of state.decals) { scene.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.dispose(); }
  state.decals.length = 0;
}

function updateWeaponEffects(dt) {
  for (let i = state.tracers.length - 1; i >= 0; i--) {
    const t = state.tracers[i]; t.life -= dt;
    t.line.material.opacity = Math.max(0, t.life / t.maxLife * 0.74);
    if (t.life <= 0) { scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); state.tracers.splice(i, 1); }
  }
  for (let i = state.decals.length - 1; i >= 0; i--) { state.decals[i].life -= dt; if (state.decals[i].life <= 0) { const d = state.decals.splice(i, 1)[0]; scene.remove(d.mesh); d.mesh.geometry.dispose(); d.mesh.material.dispose(); } }
}

// ---------------------------------------------------------------------------
// Player movement and camera
// ---------------------------------------------------------------------------
function updatePlayer(dt) {
  const p = state.player, keys = state.keys;
  const allow = state.mode === "playing" || state.mode === "explore";
  let fwd = allow ? (((keys.has("KeyW") || keys.has("ArrowUp")) ? 1 : 0) - ((keys.has("KeyS") || keys.has("ArrowDown")) ? 1 : 0)) : 0;
  let str = allow ? ((keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0)) : 0;
  const len = Math.hypot(fwd, str); if (len > 1) { fwd /= len; str /= len; }
  const sprint = allow && (keys.has("ShiftLeft") || keys.has("ShiftRight")) && fwd > 0.1 && !weapons.reloading;
  const adsSlow = weapons.ads > 0.45 ? 0.58 : 1;
  const speedMultiplier = cheats?.isEnabled("fastSprint") ? 1.45 : 1;
  const speed = (sprint ? 8.2 : 5.1) * adsSlow * speedMultiplier;
  // yaw convention: forward = (-sin(yaw), -cos(yaw)); right = (cos(yaw), -sin(yaw))
  const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  const wishX = (-sy * fwd + cy * str) * speed;
  const wishZ = (-cy * fwd - sy * str) * speed;
  const accel = p.onGround ? 12.5 : 3.2;
  p.vx = lerp(p.vx, wishX, 1 - Math.exp(-accel * dt)); p.vz = lerp(p.vz, wishZ, 1 - Math.exp(-accel * dt));
  const activeColliders = access.getActiveColliders(p);
  const res = resolveMovement(p.x + p.vx * dt, p.z + p.vz * dt, PLAYER_RADIUS, activeColliders, WORLD_BOUNDS, p.groundY, PLAYER_HEIGHT);
  const moved = Math.hypot(res.x - p.x, res.z - p.z);
  p.x = res.x; p.z = res.z; p.speed = moved / Math.max(dt, 0.001);
  p.moveX = p.speed > 0.3 ? p.speed / 5.1 : 0; p.moveZ = str;
  p.sprint = sprint;
  if (p.onGround && len > 0.1 && moved > 0.004) {
    p.bob += dt * (sprint ? 12 : 8.2); p.stepDist += moved;
    if (p.stepDist > (sprint ? 2.65 : 2.1)) { p.stepDist = 0; audio.sfx("step", { sprint }); }
  } else p.stepDist = Math.min(p.stepDist, 1.4);

  const floorY = access.getFloorHeight(p.x, p.z, p.groundY);
  if (allow && keys.has("Space") && p.onGround) { p.vy = 6.2; p.onGround = false; audio.sfx("jump"); }
  if (!p.onGround) {
    p.vy -= 19.5 * dt; p.groundY += p.vy * dt;
    if (p.groundY <= floorY) { p.groundY = floorY; p.vy = 0; p.onGround = true; }
  } else p.groundY = lerp(p.groundY, floorY, 1 - Math.exp(-20 * dt));

  // Keyboard look fallback (useful on trackpads and accessibility setups).
  if (keys.has("ArrowLeft")) p.yaw += dt * 1.55;
  if (keys.has("ArrowRight")) p.yaw -= dt * 1.55;
}

function updateCamera(dt) {
  const p = state.player;
  const moving = Math.min(1, p.speed / 5.1);
  const bobY = Math.sin(p.bob * 2) * 0.025 * moving * (1 - weapons.ads * 0.72);
  const bobX = Math.cos(p.bob) * 0.018 * moving * (1 - weapons.ads * 0.8);
  const shake = state.shake;
  const sx = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.045 : 0, sy = shake > 0.001 ? (Math.random() - 0.5) * shake * 0.035 : 0;
  camera.position.set(p.x + bobX + sx, p.groundY + p.eye + bobY + sy, p.z);
  camera.rotation.set(p.pitch + weapons.recoilPitch, p.yaw + weapons.recoilYaw, Math.cos(p.bob) * 0.003 * moving);
  const targetFov = weapons.ads > 0.02 ? lerp(78, weapons.current === 0 ? 55 : 60, weapons.ads) : (p.sprint && moving > 0.4 ? 81 : 78);
  if (Math.abs(camera.fov - targetFov) > 0.015) { camera.fov = lerp(camera.fov, targetFov, 1 - Math.exp(-13 * dt)); camera.updateProjectionMatrix(); }
}

function updateTimers(dt) {
  if (state.mode === "playing") state.elapsed += dt;
  state.time += dt;
  state.hurtInvuln = Math.max(0, state.hurtInvuln - dt);
  state.damageTimeout = Math.max(0, state.damageTimeout - dt);
  state.shake = Math.max(0, state.shake - dt * 5.8);
  if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) { state.combo = 0; state.comboTimer = 0; } }
  if (state.mode === "playing" && state.waveClearPending) {
    state.waveClearTimer -= dt;
    if (state.waveClearTimer <= 0) {
      state.waveClearPending = false;
      if (state.wave < WAVES.length - 1) startWave(state.wave + 1);
      else finishGame();
    }
  }
}

// ---------------------------------------------------------------------------
// Waypoint beacon, route markers and HUD
// ---------------------------------------------------------------------------
function createObjectiveBeacon() {
  beacon = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff8c3a, transparent: true, opacity: 0.22, depthWrite: false, depthTest: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 25, 12, 1, true), beamMat); beam.position.y = 12.5; beacon.add(beam);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb548, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.55, 40), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; beacon.add(ring);
  const diamondMat = new THREE.MeshBasicMaterial({ color: 0xffbe4d, transparent: true, opacity: 0.9, depthTest: false });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), diamondMat); diamond.position.y = 12.5; beacon.add(diamond);
  const label = document.createElement("canvas"); label.width = 512; label.height = 128; const g = label.getContext("2d");
  g.fillStyle = "rgba(5,31,25,.9)"; g.beginPath(); g.roundRect?.(8, 12, 496, 100, 46); if (!g.roundRect) g.rect(8, 12, 496, 100); g.fill(); g.strokeStyle = "#ffb548"; g.lineWidth = 5; g.stroke(); g.fillStyle = "#fff7de"; g.font = '800 44px "Microsoft YaHei",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("当前目标", 256, 64);
  const tex = new THREE.CanvasTexture(label); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); sp.scale.set(8.5, 2.1, 1); sp.position.y = 14.6; beacon.add(sp);
  beacon.visible = false; scene.add(beacon);
}

function createRouteIndicators() {
  routeGroup = new THREE.Group(); scene.add(routeGroup);
  const geo = new THREE.CircleGeometry(0.36, 12), mat = new THREE.MeshBasicMaterial({ color: 0xffbc49, transparent: true, opacity: 0.76, depthWrite: false });
  for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.13; m.visible = false; routeGroup.add(m); routeDots.push(m); }
}

function currentObjective() {
  if (access?.inside) return null;
  if (state.mode === "explore") return { x: -67.8, z: 269.7, id: "stadium" };
  if (state.mode !== "playing" || state.waveClearPending) return null;
  if (WAVES[state.wave]?.boss) { const boss = targets.getBoss(); if (boss) return { x: boss.x, z: boss.z, id: boss.id }; }
  const alive = targets.getAlive();
  if (alive.length) {
    const focus = WAVES[state.wave].focus;
    return { x: focus.x, z: focus.z, id: `wave-${state.wave}` };
  }
  return null;
}

function updateRoute(dt) {
  const obj = currentObjective();
  if (!obj || access.inside) { state.route = []; routeDots.forEach((d) => d.visible = false); beacon.visible = false; return; }
  state.routeTimer -= dt;
  const key = `${obj.id}:${Math.round(state.player.x / 7)}:${Math.round(state.player.z / 7)}`;
  if (key !== state.routeKey || state.routeTimer <= 0) {
    state.route = nav.findPath(state.player.x, state.player.z, Math.min(obj.x, obj.x), obj.z);
    state.routeKey = key; state.routeTimer = 0.75;
  }
  // Place dots at roughly even 4.5 m spacing along the simplified path
  const pts = state.route; let idx = 0;
  if (pts.length >= 2) {
    for (let i = 1; i < pts.length && idx < routeDots.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.floor(len / 5));
      for (let j = 1; j <= n && idx < routeDots.length; j++) { const t = j / Math.max(1, n); routeDots[idx].position.set(lerp(a.x, b.x, t), 0.13, lerp(a.z, b.z, t)); routeDots[idx].visible = true; idx++; }
    }
  }
  for (; idx < routeDots.length; idx++) routeDots[idx].visible = false;
  beacon.visible = true;
  const objY = state.mode === "explore" ? 0 : (WAVES[state.wave]?.boss ? 4.5 : 0);
  beacon.position.set(obj.x, objY, obj.z);
  beacon.rotation.y += dt * 0.7;
  beacon.children[2].rotation.y -= dt * 2.2;
}

function updateHud(dt) {
  const inp = weaponInput();
  const adsOpacity = clamp((weapons.ads - 0.12) / 0.55, 0, 1);
  dom.adsReticle.style.opacity = adsOpacity.toFixed(2);
  dom.adsReticle.style.setProperty("--ads-scale", (0.94 + adsOpacity * 0.06).toFixed(3));
  dom.hud.classList.toggle("aiming", adsOpacity > 0.35);
  hud.updateVitals({ hp: state.hp, elapsed: state.elapsed, score: state.score, combo: state.combo, shots: state.shots, hits: state.hits });
  hud.updateWeapon(weapons, inp);
  hud.updateCompass(state.player.yaw, state.player, currentObjective());
  const obj = currentObjective();
  hud.updateMinimap(state.player, targets.targets, obj, state.route, access.getInteriorMapData());
  if (WAVES[state.wave]?.boss && !state.waveClearPending) hud.updateBoss(targets.getBoss());
  if (state.mode === "playing" && !state.waveClearPending) hud.updateWaveProgress(targets.getAliveCount(), state.waveTotal);
  dom.interactPrompt.textContent = access.getPrompt(state.player);
  dom.interactPrompt.classList.toggle("hidden", !dom.interactPrompt.textContent);
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
function frame(now) {
  requestAnimationFrame(frame);
  if (!renderBudget.shouldRender(now)) return;
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) / 1000)); lastTime = now;
  fpsFrames++; fpsClock += dt; if (fpsClock >= 0.5) { fpsValue = Math.round(fpsFrames / fpsClock); fpsFrames = 0; fpsClock = 0; }
  try {
    if (state.mode === "menu") {
      state.time += dt; updateMenuCamera(state.time); visibility.update(); renderer.render(scene, camera); return;
    }
    if (state.mode === "paused" || state.mode === "victory" || state.mode === "gameover") { renderer.render(scene, camera); return; }

    updateTimers(dt);
    access.update(dt, state.player);
    updatePlayer(dt);
    updateCamera(dt);
    camera.updateMatrixWorld(true);
    scene.updateMatrixWorld(true);

    const wi = weaponInput();
    weapons.update(dt, wi, {
      onFire: (shot) => { state.pendingShots.push(shot); state.lastShotTime = state.elapsed; },
      onShotFired: () => { state.shots++; },
      onReloaded: () => { hud.toast("弹匣已更换", 900); },
    });
    state.triggerEdge = false;
    state.lookDX = 0; state.lookDY = 0;
    updateCamera(dt);
    camera.updateMatrixWorld(true);
    processPendingShots();
    targets.update(dt, state.player, access.getActiveColliders(state.player), state.time);
    visibility.setInteriorMode(access.inside, access.getInteriorAnchor());
    visibility.update();
    updateWeaponEffects(dt);
    updateRoute(dt);
    updateHud(dt);
    renderer.render(scene, camera);
  } catch (err) {
    console.error(err);
    dom.fatal.textContent = `游戏运行错误\n${err.message}`; dom.fatal.classList.remove("hidden");
  }
}

// ---------------------------------------------------------------------------
// Verification bridge (?debug=1)
// ---------------------------------------------------------------------------
function snapshot() {
  const boss = targets?.getBoss?.();
  return {
    mode: state.mode, wave: state.wave, hp: state.hp, score: state.score, kills: state.kills, shots: state.shots, hits: state.hits, accuracy: state.shots ? +(state.hits / state.shots * 100).toFixed(1) : 0, combo: state.combo, maxCombo: state.maxCombo, elapsed: +state.elapsed.toFixed(2),
    warmNotice: { open: warmNoticeState.open, ready: warmNoticeState.ready, acknowledged: warmNoticeState.acknowledged, remainingMs: warmNoticeState.open ? Math.max(0, Math.round(warmNoticeState.readyAt - performance.now())) : 0 },
    player: { x: +state.player.x.toFixed(2), z: +state.player.z.toFixed(2), height: PLAYER_HEIGHT, eyeHeight: EYE_HEIGHT, groundY: +state.player.groundY.toFixed(2), yaw: +state.player.yaw.toFixed(3), pitch: +state.player.pitch.toFixed(3), onGround: state.player.onGround, speed: +state.player.speed.toFixed(2) },
    camera: { x: +camera.position.x.toFixed(2), y: +camera.position.y.toFixed(2), z: +camera.position.z.toFixed(2), fov: +camera.fov.toFixed(1) },
    pointerLocked: state.pointerLocked, dragMode: state.dragMode, waveClearPending: state.waveClearPending,
    weapon: weapons ? { id: weapons.weapon.id, ammo: weapons.ammoInMag, reloading: weapons.reloading, shots: weapons.shots, damage: weapons.weapon.damage, rpm: weapons.weapon.rpm, magSize: weapons.weapon.magSize, upgrades: { ...weapons.upgradeLevels } } : null,
    progression: { ...state.progression },
    scaleStandards: {
      humanHeight: PLAYER_HEIGHT,
      eyeHeight: EYE_HEIGHT,
      playerRadius: PLAYER_RADIUS,
      ...SCHOOL_DIMENSIONS,
    },
    cheats: cheats ? cheats.snapshot() : {},
    cheatMenu: { open: cheatMenuState.open, pausedByMenu: cheatMenuState.pausedByMenu },
    access: access ? { inside: access.inside, building: access.currentBuilding?.building?.name || null, prompt: access.getPrompt(state.player), map: access.getInteriorMapData() } : null,
    targets: targets ? targets.targets.filter((t) => !t.dead).map((t) => ({ id: t.id, type: t.type, hp: t.hp, x: +t.x.toFixed(1), z: +t.z.toFixed(1), y: +t.y.toFixed(1), charge: +t.charge.toFixed(2) })) : [],
    targetCount: targets?.targets.length || 0, projectiles: targets?.projectiles.length || 0,
    boss: boss ? { hp: boss.hp, maxHp: boss.maxHp, phase2: boss.bossPhase2, x: +boss.x.toFixed(1), z: +boss.z.toFixed(1) } : null,
    route: state.route.map((p) => ({ x: +p.x.toFixed(1), z: +p.z.toFixed(1) })), routeDots: routeDots.filter((d) => d.visible).length,
    fps: fpsValue, render: renderer ? { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, lines: renderer.info.render.lines } : null,
    culling: visibility?.snapshot() || null,
    renderBudget: renderBudget?.snapshot() || null,
    mapBuilt: !!world, navCells: nav?.total || 0,
  };
}

function installDebugBridge() {
  const api = { snapshot };
  if (DEBUG) {
    api.debug = {
      state, world, targets, weapons, nav, camera, scene, access, cheats, visibility, renderer, renderBudget,
      start: (skipLock = true) => {
        if (warmNoticeState.timer) { clearInterval(warmNoticeState.timer); warmNoticeState.timer = null; }
        warmNoticeState.open = false; warmNoticeState.ready = true; warmNoticeState.acknowledged = true;
        dom.warmNotice.classList.add("hidden"); dom.warmNotice.classList.remove("ready");
        state.skipLock = skipLock; startGame();
      },
      setPlayer: (x, z, yaw = state.player.yaw, pitch = 0) => { state.player.x = x; state.player.z = z; state.player.yaw = yaw; state.player.pitch = pitch; state.player.vx = state.player.vz = 0; },
      lookAt: (x, y, z) => { const p = state.player; const ox = p.x, oy = p.groundY + p.eye, oz = p.z; const dx = x - ox, dy = y - oy, dz = z - oz; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
      look: (yaw, pitch = state.player.pitch) => { state.player.yaw = yaw; state.player.pitch = pitch; },
      fire: (count = 1) => { for (let i = 0; i < count; i++) { state.buttons.left = false; state.triggerEdge = true; state.buttons.left = true; weapons.fireCooldown = 0; } },
      trigger: (on) => { state.buttons.left = !!on; state.triggerEdge = !!on; },
      reload: () => weapons.startReload(),
      switchWeapon: (i) => weapons.switchTo(i),
      interact: () => access.interact(state.player),
      upgrade: (kind) => spendUpgrade(kind),
      giveMaterials: (n = 10) => { state.progression.materials += n; updateProgressionUi(); },
      toggleCheat: (id) => cheats.toggle(id),
      setCheat: (id, enabled) => cheats.set(id, enabled),
      openCheatMenu,
      closeCheatMenu,
      enterBuilding: (id) => { const door = access.exteriorDoors.find((d) => d.id === id); if (!door) return false; access.enterBuilding(door); return true; },
      exitBuilding: () => { if (!access.inside) return false; access.exitBuilding(access.currentInterior.entryDoor); return true; },
      hurt: (n = 20) => handlePlayerHit(n, new THREE.Vector3(), 0xff0000),
      damageNearest: (n = 50, weak = false) => { const alive = targets.getAlive(); if (!alive.length) return null; alive.sort((a, b) => Math.hypot(a.x - state.player.x, a.z - state.player.z) - Math.hypot(b.x - state.player.x, b.z - state.player.z)); const t = alive[0]; const p = new THREE.Vector3(); t.weakMesh.getWorldPosition(p); return targets.applyDamage(t, n, weak, p, new THREE.Vector3(0, 0, -1)); },
      killAll: () => { for (const t of targets.getAlive()) { const p = new THREE.Vector3(); t.weakMesh.getWorldPosition(p); targets.applyDamage(t, 99999, false, p, new THREE.Vector3()); } },
      skipWaveDelay: () => { if (state.waveClearPending) state.waveClearTimer = 0.01; },
      startWave: (i) => { if (state.mode !== "playing") { state.mode = "playing"; } startWave(i); },
      finish: () => finishGame(),
      pause: () => pauseGame(), resume: () => resumeGame(), menu: () => goMenu(), explore: () => startExplore(),
      setSound: (on) => { audio.init(); audio.setEnabled(on); syncSoundUi(); },
      shootAt: (name) => { const t = targets.getAlive()[0]; if (!t) return null; const p = new THREE.Vector3(); t.weakMesh.getWorldPosition(p); state.player.yaw = Math.atan2(-(p.x - state.player.x), -(p.z - state.player.z)); const eyeY = state.player.groundY + state.player.eye; state.player.pitch = Math.atan2(p.y - eyeY, Math.hypot(p.x - state.player.x, p.z - state.player.z)); state.triggerEdge = true; state.buttons.left = true; weapons.fireCooldown = 0; return p; },
    };
  }
  window.__RANGE__ = api;
}

boot();
