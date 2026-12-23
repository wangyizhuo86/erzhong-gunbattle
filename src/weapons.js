import * as THREE from "../vendor/three/three.module.js";
import { WEAPONS } from "./config.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

export class WeaponSystem {
  constructor(camera, audio) {
    this.camera = camera;
    this.audio = audio;
    this.rig = new THREE.Group();
    this.rig.name = "first-person-weapons";
    this.rig.position.set(0.29, -0.255, -0.56);
    this.rig.rotation.set(-0.025, -0.045, 0.02);
    camera.add(this.rig);
    this.models = [buildCarbine(), buildPistol()];
    this.models.forEach((m) => { m.root.visible = false; this.rig.add(m.root); });
    this.models[0].root.visible = true;
    this.current = 0;
    this.rig.scale.setScalar(1);
    this.ammo = WEAPONS.map((w) => w.magSize);
    this.reloading = false;
    this.reloadTimer = 0;
    this.reloadDuration = 1;
    this.switchTimer = 0;
    this.switchDuration = 0;
    this.fireCooldown = 0;
    this.bloom = 0;
    this.ads = 0;
    this.wantAds = false;
    this.muzzleTimer = 0;
    this.kickBack = 0;
    this.kickUp = 0;
    this.bob = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.shots = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.autoReloadTimer = 0;
    this.playerLevel = 1;
    this.upgradeLevels = { damage: 0, fireRate: 0, magSize: 0 };
  }

  effectiveWeapon(index = this.current) {
    const base = WEAPONS[index];
    const levelBoost = Math.max(0, this.playerLevel - 1);
    return {
      ...base,
      damage: Math.round(base.damage * (1 + levelBoost * 0.08 + this.upgradeLevels.damage * 0.12)),
      rpm: Math.round(base.rpm * (1 + Math.floor(levelBoost / 2) * 0.03 + this.upgradeLevels.fireRate * 0.05)),
      magSize: base.magSize + this.upgradeLevels.magSize * 4,
      upgradeLevel: levelBoost + this.upgradeLevels.damage + this.upgradeLevels.fireRate + this.upgradeLevels.magSize,
    };
  }

  get weapon() { return this.effectiveWeapon(); }
  get ammoInMag() { return this.ammo[this.current]; }

  setPlayerLevel(level) {
    this.playerLevel = Math.max(1, level);
  }

  upgrade(kind) {
    if (!(kind in this.upgradeLevels)) return false;
    this.upgradeLevels[kind]++;
    for (let i = 0; i < WEAPONS.length; i++) {
      if (kind === "magSize") this.ammo[i] = Math.min(this.effectiveWeapon(i).magSize, this.ammo[i] + 4);
      this.ammo[i] = Math.max(0, Math.min(this.ammo[i], this.effectiveWeapon(i).magSize));
    }
    return true;
  }

  reset() {
    this.current = 0;
    this.playerLevel = 1;
    this.upgradeLevels = { damage: 0, fireRate: 0, magSize: 0 };
    this.ammo = WEAPONS.map((w) => w.magSize);
    this.reloading = false; this.reloadTimer = 0; this.switchTimer = 0; this.fireCooldown = 0; this.bloom = 0; this.ads = 0; this.muzzleTimer = 0; this.kickBack = 0; this.kickUp = 0; this.shots = 0; this.recoilPitch = 0; this.recoilYaw = 0;
    this.models.forEach((m, i) => { m.root.visible = i === 0; m.flash.visible = false; });
  }

  switchTo(index) {
    if (index === this.current || index < 0 || index >= WEAPONS.length) return false;
    this.current = index;
    this.reloading = false; this.reloadTimer = 0; this.bloom = 0;
    this.switchDuration = this.weapon.switchTime; this.switchTimer = this.switchDuration;
    this.models.forEach((m, i) => { m.root.visible = i === index; m.flash.visible = false; });
    this.audio.sfx("switch");
    return true;
  }

  startReload() {
    const w = this.weapon;
    if (this.reloading || this.switchTimer > 0 || this.ammoInMag >= w.magSize) return false;
    this.reloading = true; this.reloadTimer = w.reloadTime; this.reloadDuration = w.reloadTime;
    this.audio.sfx("reload", { duration: w.reloadTime });
    return true;
  }

  update(dt, input, callbacks) {
    const w = this.weapon;
    if (input.infiniteAmmo && this.ammoInMag <= 0) this.ammo[this.current] = w.magSize;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.switchTimer = Math.max(0, this.switchTimer - dt);
    this.muzzleTimer = Math.max(0, this.muzzleTimer - dt);
    this.bloom = Math.max(0, this.bloom - dt * (this.ads > 0.5 ? 4.2 : 2.7));
    this.recoilPitch = lerp(this.recoilPitch, 0, 1 - Math.exp(-10.5 * dt));
    this.recoilYaw = lerp(this.recoilYaw, 0, 1 - Math.exp(-10.5 * dt));
    this.wantAds = !!input.ads && !this.reloading && this.switchTimer <= 0;
    this.ads = lerp(this.ads, this.wantAds ? 1 : 0, 1 - Math.exp(-13 * dt));
    this.autoReloadTimer = Math.max(0, this.autoReloadTimer - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false; this.ammo[this.current] = w.magSize;
        callbacks.onReloaded?.(w);
      }
    }
    if (this.autoReloadTimer === 0 && !this.reloading && this.ammoInMag === 0 && this.switchTimer <= 0 && input.sinceShot > 0.35 && !input.infiniteAmmo) this.startReload();

    // Auto or single shot logic. `edge` is true only on a new physical press.
    const triggerReady = input.trigger && (w.automatic || input.edge);
    if (triggerReady && !this.reloading && this.switchTimer <= 0 && this.fireCooldown <= 0) {
      if (this.ammoInMag <= 0 && !input.infiniteAmmo) {
        this.audio.sfx("empty"); this.fireCooldown = 0.18; this.autoReloadTimer = 0.15;
      } else {
        this.fireOnce(input, callbacks, w);
      }
    }

    const moving = Math.hypot(input.moveX, input.moveZ);
    this.bob += dt * (moving > 0.1 ? (input.sprint ? 10.5 : 7.0) : 1.7);
    this.swayX = lerp(this.swayX, clamp(-input.lookDX * 0.0006, -0.03, 0.03), 1 - Math.exp(-10 * dt));
    this.swayY = lerp(this.swayY, clamp(-input.lookDY * 0.0005, -0.025, 0.025), 1 - Math.exp(-10 * dt));
    this.updateModel(dt, input, moving);
  }

  fireOnce(input, callbacks, w) {
    if (!input.infiniteAmmo) this.ammo[this.current]--;
    this.shots++; callbacks.onShotFired?.(this.current);
    const interval = 60 / w.rpm;
    this.fireCooldown = interval;
    const movePenalty = Math.min(1, Math.hypot(input.moveX, input.moveZ)) * w.moveSpread;
    const bloomPenalty = this.bloom;
    const spreadBase = (w.baseSpread + movePenalty + bloomPenalty) * (1 - this.ads * (1 - w.adsSpread));
    const spread = (spreadBase + Math.random() * spreadBase * 0.45) * Math.PI / 180;
    this.bloom = Math.min(w.maxBloom, this.bloom + w.bloomPerShot);
    this.kickBack = Math.min(0.12, this.kickBack + w.kickBack);
    this.kickUp = Math.min(0.12, this.kickUp + w.kickUp);
    this.recoilPitch += w.recoilPitch * (this.ads > 0.5 ? 0.78 : 1);
    this.recoilYaw += (Math.random() - 0.5) * w.recoilYaw * 2;
    this.muzzleTimer = 0.055;
    const flash = this.models[this.current].flash;
    flash.visible = true; flash.rotation.z = Math.random() * Math.PI * 2; flash.scale.setScalar((flash.userData.baseScale || 0.12) * (0.8 + Math.random() * 0.5));
    this.audio.sfx(w.id === "carbine" ? "carbine" : "pistol");
    callbacks.onFire?.({
      weapon: w, index: this.current, spread, ads: this.ads,
      muzzleLocal: this.models[this.current].muzzle,
    });
  }

  updateModel(dt, input, moving) {
    const w = this.weapon;
    const model = this.models[this.current];
    const adsX = lerp(0.29, 0.15, this.ads);
    const adsY = lerp(-0.255, -0.265, this.ads);
    const adsZ = lerp(-0.56, -0.78, this.ads);
    const adsScale = lerp(1, 0.72, this.ads);
    const aimStability = 1 - this.ads * 0.72;
    const bobAmp = (1 - this.ads * 0.78) * Math.min(1, moving) * (input.sprint ? 1.8 : 1.1);
    const bx = Math.sin(this.bob) * 0.009 * bobAmp;
    const by = Math.abs(Math.cos(this.bob)) * 0.012 * bobAmp;
    const reloadK = this.reloading ? Math.sin(Math.PI * (1 - this.reloadTimer / this.reloadDuration)) : 0;
    const switchK = this.switchTimer > 0 ? Math.sin(Math.PI * (1 - this.switchTimer / this.switchDuration)) : 0;
    this.kickBack = lerp(this.kickBack, 0, 1 - Math.exp(-17 * dt));
    this.kickUp = lerp(this.kickUp, 0, 1 - Math.exp(-15 * dt));
    this.rig.position.x = lerp(this.rig.position.x, adsX + bx + this.swayX * aimStability, 1 - Math.exp(-16 * dt));
    this.rig.position.y = lerp(this.rig.position.y, adsY - by - reloadK * 0.18 - switchK * 0.28 + this.swayY * aimStability, 1 - Math.exp(-16 * dt));
    this.rig.position.z = lerp(this.rig.position.z, adsZ + this.kickBack, 1 - Math.exp(-22 * dt));
    this.rig.scale.setScalar(lerp(this.rig.scale.x, adsScale, 1 - Math.exp(-16 * dt)));
    this.rig.rotation.x = lerp(this.rig.rotation.x, -0.025 + this.ads * 0.012 + this.kickUp - reloadK * 0.55, 1 - Math.exp(-18 * dt));
    this.rig.rotation.y = lerp(this.rig.rotation.y, -0.045 * (1 - this.ads * 0.65) + this.swayX * aimStability * 1.8, 1 - Math.exp(-14 * dt));
    this.rig.rotation.z = lerp(this.rig.rotation.z, 0.02 * (1 - this.ads * 0.65) + reloadK * 0.34 + input.moveX * -0.017 * (1 - this.ads * 0.55), 1 - Math.exp(-12 * dt));
    this.rig.visible = !(input.sprint && moving > 0.2 && this.ads < 0.3 && this.switchTimer <= 0 && !this.reloading);
    if (this.muzzleTimer <= 0) model.flash.visible = false;
    model.flash.material.opacity = clamp(this.muzzleTimer / 0.055, 0, 1);
    model.light.intensity = this.muzzleTimer > 0 ? 4.5 * (this.muzzleTimer / 0.055) : 0;
  }

  muzzleWorldPosition(out = new THREE.Vector3()) {
    const m = this.models[this.current];
    return m.muzzleAnchor.getWorldPosition(out);
  }
}

function createMuzzleLight() {
  const light = new THREE.PointLight(0xffb553, 0, 7.5, 2.2);
  light.position.set(0, 0, -0.78);
  return light;
}

function createFlashSprite() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 62); grd.addColorStop(0, "rgba(255,255,230,1)"); grd.addColorStop(.24, "rgba(255,209,96,.98)"); grd.addColorStop(.58, "rgba(255,104,42,.8)"); grd.addColorStop(1, "rgba(255,70,20,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "rgba(255,237,166,.95)"; g.lineWidth = 8; g.lineCap = "round";
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); g.lineTo(64 + Math.cos(a) * (42 + i % 2 * 18), 64 + Math.sin(a) * (42 + i % 2 * 18)); g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.setScalar(0.12); sp.userData.baseScale = 0.12; return sp;
}

function buildCarbine() {
  const root = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: 0.42, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18352e, roughness: 0.48, metalness: 0.42 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xee6537, roughness: 0.45, metalness: 0.2 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xf4b748, roughness: 0.36, metalness: 0.34 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); root.add(m); return m; };
  add(new THREE.BoxGeometry(0.145, 0.175, 0.48), shell, 0, 0.015, -0.08);
  add(new THREE.BoxGeometry(0.16, 0.08, 0.28), dark, 0, 0.125, -0.12);
  add(new THREE.BoxGeometry(0.13, 0.1, 0.3), orange, 0, -0.045, -0.27);
  add(new THREE.CylinderGeometry(0.036, 0.042, 0.68, 12), dark, 0, 0.04, -0.61, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 12), accent, 0, 0.04, -0.83, Math.PI / 2);
  add(new THREE.BoxGeometry(0.09, 0.12, 0.24), dark, 0, 0.045, 0.27);
  add(new THREE.BoxGeometry(0.14, 0.2, 0.08), dark, 0, -0.01, 0.42);
  add(new THREE.BoxGeometry(0.085, 0.25, 0.15), dark, 0, -0.17, -0.12, 0.28);
  add(new THREE.BoxGeometry(0.105, 0.31, 0.17), orange, 0, -0.21, -0.32, -0.12);
  add(new THREE.BoxGeometry(0.078, 0.16, 0.105), dark, 0, -0.15, 0.12, -0.22);
  add(new THREE.BoxGeometry(0.1, 0.075, 0.25), accent, 0, 0.185, -0.05);
  add(new THREE.BoxGeometry(0.09, 0.024, 0.15), dark, 0, 0.238, 0.005);
  for (const x of [-0.041, 0.041]) add(new THREE.BoxGeometry(0.012, 0.082, 0.018), dark, x, 0.291, 0.045);
  add(new THREE.BoxGeometry(0.094, 0.012, 0.018), dark, 0, 0.338, 0.045);
  for (const x of [-0.093, 0.093]) {
    add(new THREE.BoxGeometry(0.016, 0.105, 0.21), orange, x, 0.015, -0.11);
    add(new THREE.BoxGeometry(0.018, 0.02, 0.25), accent, x, 0.095, 0.015);
  }
  // Small QF-07 plate
  const flash = createFlashSprite(); flash.position.set(0, 0.04, -0.91); flash.visible = false; root.add(flash);
  const muzzleAnchor = new THREE.Object3D(); muzzleAnchor.position.set(0, 0.04, -0.92); root.add(muzzleAnchor);
  const light = createMuzzleLight(); root.add(light);
  return { root, flash, light, muzzleAnchor, muzzle: { x: 0, y: 0.04, z: -0.92 } };
}

function buildPistol() {
  const root = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xe9dfc7, roughness: 0.4, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x233d37, roughness: 0.46, metalness: 0.4 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xed6a3b, roughness: 0.44, metalness: 0.16 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xf0b64b, roughness: 0.33, metalness: 0.4 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); root.add(m); return m; };
  add(new THREE.BoxGeometry(0.125, 0.135, 0.42), shell, 0, 0.06, -0.14);
  add(new THREE.BoxGeometry(0.135, 0.055, 0.45), dark, 0, 0.145, -0.15);
  add(new THREE.CylinderGeometry(0.036, 0.039, 0.18, 10), accent, 0, 0.08, -0.42, Math.PI / 2);
  add(new THREE.BoxGeometry(0.11, 0.29, 0.16), dark, 0, -0.11, 0.02, 0.2);
  add(new THREE.BoxGeometry(0.095, 0.26, 0.135), orange, 0, -0.105, 0.025, 0.2);
  add(new THREE.BoxGeometry(0.07, 0.085, 0.105), dark, 0, -0.08, -0.11);
  for (const x of [-0.071, 0.071]) add(new THREE.BoxGeometry(0.014, 0.075, 0.28), orange, x, 0.065, -0.13);
  const flash = createFlashSprite(); flash.position.set(0, 0.08, -0.5); flash.scale.setScalar(0.09); flash.userData.baseScale = 0.09; flash.visible = false; root.add(flash);
  const muzzleAnchor = new THREE.Object3D(); muzzleAnchor.position.set(0, 0.08, -0.5); root.add(muzzleAnchor);
  const light = createMuzzleLight(); light.position.set(0, 0.08, -0.46); root.add(light);
  return { root, flash, light, muzzleAnchor, muzzle: { x: 0, y: 0.08, z: -0.5 } };
}
