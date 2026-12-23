import * as THREE from "../vendor/three/three.module.js";
import { TARGET_TYPES } from "./config.js";
import { raycastWorld, hasLineOfSight, pointBlocked, resolveMovement } from "./physics.js";

const TAU = Math.PI * 2;
const SENTINEL_VISUAL_SCALE = 1.8 / 2.66;
const SENTINEL_BASE_Y = 1.6 * SENTINEL_VISUAL_SCALE;
const tempA = new THREE.Vector3();
const tempB = new THREE.Vector3();

export class TargetManager {
  constructor(scene, audio, callbacks = {}) {
    this.scene = scene;
    this.audio = audio;
    this.callbacks = callbacks;
    this.root = new THREE.Group();
    this.root.name = "training-targets";
    this.effectRoot = new THREE.Group();
    this.projectileRoot = new THREE.Group();
    scene.add(this.root, this.effectRoot, this.projectileRoot);
    this.targets = [];
    this.projectiles = [];
    this.effects = [];
    this.rings = [];
    this.hittables = [];
    this.shared = createSharedResources();
    this.arenaCenter = new THREE.Vector2(27.25, 68.5);
    this.spawnCounter = 0;
  }

  clearAll() {
    for (const t of this.targets) {
      this.root.remove(t.group);
      disposeGroup(t.group);
    }
    this.targets.length = 0;
    for (const p of this.projectiles) this.projectileRoot.remove(p.outer);
    this.projectiles.length = 0;
    for (const e of this.effects) this.effectRoot.remove(e.mesh);
    this.effects.length = 0;
    for (const r of this.rings) this.effectRoot.remove(r.mesh);
    this.rings.length = 0;
    this.hittables.length = 0;
  }

  spawnWave(defs, scale = {}) {
    this.clearAll();
    this.waveScale = scale;
    defs.forEach((def) => this.spawn(def.type, def.x, def.z, def.y || 0, { waveSpawn: true, orbit: def.orbit, orbitSpeed: def.orbitSpeed, arena: def.arena, scale }));
  }

  spawn(type, x, z, y = 0, opts = {}) {
    const cfg = TARGET_TYPES[type];
    if (!cfg) return null;
    const scale = opts.scale || (opts.escort ? this.waveScale : null) || {};
    const id = `t-${++this.spawnCounter}`;
    const group = new THREE.Group();
    group.name = `${type}-${id}`;
    const target = {
      id, type, cfg, x, z, spawnX: x, spawnZ: z, anchorX: x, anchorZ: z,
      y: type === "drone" ? y : type === "boss" ? 5.0 : SENTINEL_BASE_Y,
      spawnY: type === "drone" ? y : 3.5,
      hp: Math.round(cfg.hp * (scale.hp || 1)), maxHp: Math.round(cfg.hp * (scale.hp || 1)), radius: cfg.radius, alive: true, dead: false,
      group, flash: 0, hitPulse: 0, cooldown: 0.7 + Math.random() * 0.7, charge: 0,
      phase: Math.random() * TAU, orbit: opts.orbit || (type === "drone" ? 10 : 4),
      orbitSpeed: (opts.orbitSpeed || (type === "drone" ? 0.42 : 0.24)) * (scale.speed || 1),
      fireRate: cfg.fireRate / (scale.fireRate || 1), weakMesh: null, chargeMesh: null, spinParts: [], materials: [],
      speedScale: scale.speed || 1, damageScale: scale.damage || 1, waveScale: scale, weakValue: cfg.weak,
      arenaCenter: type === "boss" ? (opts.arena ? new THREE.Vector2(opts.arena.x, opts.arena.z) : this.arenaCenter) : null,
      baseY: type === "sentinel" ? SENTINEL_BASE_Y : type === "boss" ? 5.0 : y,
      deathTime: 0, spawnedAt: performance.now(), summonDone: false, bossPhase2: false, escort: !!opts.escort,
      seed: Math.random() * 1000,
    };
    if (type === "drone") buildDrone(this, target);
    else if (type === "sentinel") { buildSentinel(this, target); target.group.scale.setScalar(SENTINEL_VISUAL_SCALE); }
    else buildBoss(this, target);
    group.position.set(x, target.y, z);
    group.userData.target = target;
    this.root.add(group);
    this.targets.push(target);
    this.refreshHittables();
    return target;
  }

  refreshHittables() {
    this.hittables.length = 0;
    for (const t of this.targets) {
      if (t.dead) continue;
      t.group.traverse((o) => { if (o.isMesh && o.userData.hittable) this.hittables.push(o); });
    }
  }

  registerHitMesh(mesh, target, weakpoint = false) {
    mesh.userData.hittable = true;
    mesh.userData.target = target;
    mesh.userData.weakpoint = weakpoint;
    if (weakpoint) target.weakMesh = mesh;
    return mesh;
  }

  registerMaterial(target, mat, baseEmissive = 0x000000, baseIntensity = 0) {
    target.materials.push({ mat, baseEmissive, baseIntensity, baseColor: mat.color ? mat.color.clone() : null });
    return mat;
  }

  getAlive() { return this.targets.filter((t) => !t.dead); }
  getAliveCount() { return this.targets.reduce((n, t) => n + (t.dead ? 0 : 1), 0); }
  getBoss() { return this.targets.find((t) => t.type === "boss" && !t.dead) || null; }

  applyDamage(target, baseDamage, weakpoint, impactPoint, direction) {
    if (!target || target.dead) return null;
    const mult = weakpoint ? target.cfg.weak : 1;
    const damage = Math.round(baseDamage * mult);
    target.hp = Math.max(0, target.hp - damage);
    target.flash = 0.13;
    target.hitPulse = 1;
    this.spawnSparks(impactPoint, weakpoint ? 0xffc34d : 0xa9f4df, { weak: weakpoint, dir: direction });
    if (target.hp <= 0) this.kill(target, direction);
    else if (target.type === "boss" && !target.bossPhase2 && target.hp <= target.maxHp * 0.5) {
      target.bossPhase2 = true;
      target.fireRate *= 0.76;
      target.orbitSpeed *= 1.35;
      this.spawn("drone", 14.5, 61, 4.1, { escort: true, orbit: 6.5, scale: target.waveScale });
      this.spawn("drone", 41.0, 73, 4.5, { escort: true, orbit: 6.8, scale: target.waveScale });
      this.callbacks.onBossPhase?.(target);
    }
    return { damage, killed: target.dead, weakpoint, target };
  }

  kill(target, direction = null) {
    if (target.dead) return;
    target.dead = true;
    target.alive = false;
    target.deathTime = target.type === "boss" ? 1.45 : 0.72;
    const pos = new THREE.Vector3();
    target.weakMesh?.getWorldPosition(pos);
    if (!pos.lengthSq()) pos.copy(target.group.position);
    this.explode(target, pos, direction);
    this.callbacks.onKill?.(target);
    this.refreshHittables();
  }

  explode(target, pos, direction) {
    const count = target.type === "boss" ? 46 : 18;
    const col = target.type === "boss" ? 0xff7a3b : target.type === "drone" ? 0x7de5ca : 0xffbd52;
    this.spawnSparks(pos, col, { count, power: target.type === "boss" ? 2.3 : 1.15 });
    this.rings.push({ mesh: this.createRing(pos, target.type === "boss" ? 16 : 5.5, col), life: 0.8, maxLife: 0.8 });
    if (target.type === "boss") {
      const p2 = pos.clone(); p2.y = 0.4;
      this.rings.push({ mesh: this.createRing(p2, 18, 0xffc24f), life: 1.05, maxLife: 1.05 });
    }
  }

  createRing(pos, radius, color) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 48), mat);
    mesh.position.set(pos.x, Math.max(0.12, Math.min(pos.y, 2.8)), pos.z); mesh.rotation.x = -Math.PI / 2;
    mesh.scale.setScalar(0.6); mesh.userData.maxRadius = radius; this.effectRoot.add(mesh);
    return mesh;
  }

  spawnSparks(point, color = 0xffc34d, opts = {}) {
    const count = opts.count || (opts.weak ? 11 : 7);
    const power = opts.power || 1;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.shared.sparkGeo, mat);
      mesh.position.copy(point);
      const s = 0.045 + Math.random() * 0.075;
      mesh.scale.setScalar(s * (opts.weak ? 1.35 : 1));
      const dir = opts.dir ? tempA.copy(opts.dir).normalize().clone() : new THREE.Vector3();
      const vel = new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.15) * 6.8, (Math.random() - 0.5) * 8).multiplyScalar(power);
      if (opts.dir) vel.addScaledVector(dir, 4.0 * power);
      this.effectRoot.add(mesh);
      this.effects.push({ mesh, vel, life: 0.34 + Math.random() * 0.48, maxLife: 0.82, gravity: 11, kind: "spark" });
    }
  }

  spawnImpact(point, normal, color = 0xd8d2c0) {
    this.spawnSparks(point, color, { count: 6, power: 0.72, dir: normal });
  }

  spawnProjectile(target, from, dir, speed, damage, spreadCount = 0, spreadStep = 0.13) {
    const color = target.type === "boss" ? 0xff6a3a : target.type === "drone" ? 0xffa348 : 0xff5a3a;
    const make = (angle) => {
      const a = Math.atan2(dir.x, dir.z) + angle;
      const v = new THREE.Vector3(Math.sin(a), dir.y, Math.cos(a)).normalize();
      const outer = new THREE.Group();
      const core = new THREE.Mesh(this.shared.orbGeo, new THREE.MeshBasicMaterial({ color }));
      outer.add(core);
      const halo = new THREE.Mesh(this.shared.haloGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }));
      outer.add(halo);
      outer.position.copy(from); outer.scale.setScalar(target.type === "boss" ? 1.28 : 1.0);
      this.projectileRoot.add(outer);
      this.projectiles.push({ mesh: outer, halo, pos: from.clone(), prev: from.clone(), vel: v.multiplyScalar(speed), damage, life: 5.2, radius: target.type === "boss" ? 0.36 : 0.25, color });
    };
    if (spreadCount <= 1) make(0);
    else { const half = (spreadCount - 1) / 2; for (let i = 0; i < spreadCount; i++) make((i - half) * spreadStep); }
  }

  update(dt, player, colliders, time) {
    this.player = player;
    this.colliders = colliders;
    this.scene.updateMatrixWorld(true);
    for (const t of this.targets) {
      if (t.dead) {
        t.deathTime -= dt;
        const k = Math.max(0, t.deathTime / (t.type === "boss" ? 1.45 : 0.72));
        t.group.scale.setScalar(Math.max(0.01, k));
        t.group.rotation.z += dt * 2.3;
        continue;
      }
      this.updateTarget(t, dt, player, colliders, time);
    }
    this.updateProjectiles(dt, player, colliders);
    this.updateEffects(dt);
    this.scene.updateMatrixWorld(true);
  }

  updateTarget(t, dt, player, colliders, time) {
    if (t.flash > 0) t.flash = Math.max(0, t.flash - dt);
    t.hitPulse = Math.max(0, t.hitPulse - dt * 5.5);
    this.applyFlash(t);
    const playerGround = player.groundY ?? player.y ?? 0;
    const playerCenter = tempA.set(player.x, playerGround + 1.3, player.z);
    const dist = t.group.position.distanceTo(playerCenter);
    const los = hasLineOfSight(t.group.position, playerCenter, colliders);

    if (t.type === "drone") {
      t.phase += dt * t.orbitSpeed;
      const cx = t.anchorX + Math.cos(t.phase + t.seed) * t.orbit;
      const cz = t.anchorZ + Math.sin(t.phase * 0.83 + t.seed) * t.orbit * 0.76;
      const desiredY = (t.spawnY || 3.5) + Math.sin(time * 1.8 + t.seed) * 0.38;
      t.x += (cx - t.x) * Math.min(1, dt * 1.1); t.z += (cz - t.z) * Math.min(1, dt * 1.1); t.y += (desiredY - t.y) * Math.min(1, dt * 2.2);
      t.group.position.set(t.x, t.y, t.z);
      t.group.lookAt(playerCenter);
      t.spinParts[0].rotation.z += dt * 2.7; t.spinParts[1].rotation.x += dt * 3.8;
      this.handleCharge(t, dt, dist, los, playerCenter, colliders, 0.62, 1);
    } else if (t.type === "sentinel") {
      t.phase += dt * t.orbitSpeed;
      const targetX = t.anchorX + Math.cos(t.phase + t.seed) * t.orbit;
      const targetZ = t.anchorZ + Math.sin(t.phase + t.seed) * t.orbit;
      const dx = targetX - t.x, dz = targetZ - t.z, dl = Math.hypot(dx, dz) || 1;
      const step = Math.min(dl, t.cfg.speed * t.speedScale * dt);
      const res = resolveMovement(t.x + dx / dl * step, t.z + dz / dl * step, t.radius * 0.8, colliders, undefined, t.baseY || 0, t.height || 1.8);
      t.x = res.x; t.z = res.z;
      const bodyY = t.baseY + Math.sin(time * 4.2 + t.seed) * 0.03;
      t.y = bodyY;
      t.group.position.set(t.x, bodyY, t.z);
      t.group.lookAt(playerCenter.x, bodyY, playerCenter.z);
      if (t.spinParts.length) t.spinParts.forEach((p, i) => { p.rotation.y += dt * (i ? -1.3 : 1.5); });
      this.handleCharge(t, dt, dist, los, playerCenter, colliders, 0.78, 1);
    } else if (t.type === "boss") {
      t.phase += dt * t.orbitSpeed;
      const rx = t.bossPhase2 ? 10.2 : 8.2, rz = t.bossPhase2 ? 12.5 : 10.0;
      const cx = t.arenaCenter.x + Math.cos(t.phase) * rx;
      const cz = t.arenaCenter.y + Math.sin(t.phase * 0.76) * rz;
      t.x += (cx - t.x) * Math.min(1, dt * 1.45); t.z += (cz - t.z) * Math.min(1, dt * 1.45);
      t.y = 5.2 + Math.sin(time * 1.4 + 0.6) * 0.32;
      t.group.position.set(t.x, t.y, t.z);
      t.group.lookAt(playerCenter);
      t.spinParts.forEach((p, i) => {
        if (i === 0) p.rotation.z += dt * 0.9;
        else if (i === 1) p.rotation.x -= dt * 1.15;
        else p.rotation.y += dt * 0.3;
      });
      this.handleCharge(t, dt, dist, los, playerCenter, colliders, t.bossPhase2 ? 0.68 : 0.86, t.bossPhase2 ? 5 : 3);
    }
    if (t.weakMesh) {
      const pulse = 1 + Math.sin(time * 5 + t.seed) * 0.055 + (t.charge > 0 ? t.charge * 0.16 : 0);
      t.weakMesh.scale.setScalar(pulse);
    }
  }

  handleCharge(t, dt, dist, los, playerCenter, colliders, chargeTime, shotCount) {
    t.cooldown -= dt;
    const canEngage = los && dist < (t.type === "boss" ? 130 : 88);
    if (t.cooldown <= 0 && canEngage) {
      t.charge += dt;
      if (t.chargeMesh) { t.chargeMesh.visible = true; t.chargeMesh.material.opacity = 0.28 + t.charge / chargeTime * 0.42; }
      if (t.charge >= chargeTime) {
        const from = new THREE.Vector3(); t.weakMesh.getWorldPosition(from);
        const dir = playerCenter.clone().sub(from).normalize();
        const shotDamage = Math.round(t.cfg.damage * t.damageScale);
        if (t.type === "boss") { from.addScaledVector(dir, 0.4); this.spawnProjectile(t, from, dir, t.cfg.projectileSpeed, shotDamage, shotCount, 0.12); this.audio.sfx("enemyFire", { pitch: 170 }); }
        else { this.spawnProjectile(t, from, dir, t.cfg.projectileSpeed, shotDamage, 1); this.audio.sfx("enemyFire", { pitch: t.type === "drone" ? 360 : 230 }); }
        t.charge = 0; t.cooldown = t.fireRate * (0.86 + Math.random() * 0.24);
        if (t.chargeMesh) t.chargeMesh.visible = false;
        this.callbacks.onEnemyShoot?.(t);
      }
    } else {
      t.charge = Math.max(0, t.charge - dt * 1.7);
      if (t.chargeMesh && t.charge <= 0) t.chargeMesh.visible = false;
    }
  }

  applyFlash(t) {
    const on = t.flash > 0;
    for (const m of t.materials) {
      if (!m.mat) continue;
      if (m.mat.emissive) {
        if (on) { m.mat.emissive.setHex(0xffdf9c); m.mat.emissiveIntensity = 1.5; }
        else { m.mat.emissive.setHex(m.baseEmissive); m.mat.emissiveIntensity = m.baseIntensity; }
      }
      if (m.baseColor && m.mat.color && !m.mat.emissive) { if (on) m.mat.color.setHex(0xfff1d2); else m.mat.color.copy(m.baseColor); }
    }
  }

  updateProjectiles(dt, player, colliders) {
    const playerPoint = new THREE.Vector3(player.x, (player.groundY ?? player.y ?? 0) + 1.05, player.z);
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.prev.copy(p.pos);
      const step = p.vel.clone().multiplyScalar(dt);
      p.pos.add(step);
      p.mesh.position.copy(p.pos);
      p.halo.scale.setScalar(1.0 + Math.sin(performance.now() * 0.014 + i) * 0.15);
      let hit = false, hitPlayer = false;
      const len = step.length();
      if (len > 0.001) {
        const dir = step.clone().normalize();
        const wh = raycastWorld(p.prev, { x: dir.x, y: dir.y, z: dir.z }, len + 0.15, colliders, false);
        if (wh.hit && wh.id !== "ground") hit = true;
      }
      // Swept distance from the orb to the player capsule centre.
      const seg = p.pos.clone().sub(p.prev), s2 = seg.lengthSq() || 1;
      const tt = Math.max(0, Math.min(1, playerPoint.clone().sub(p.prev).dot(seg) / s2));
      const closest = p.prev.clone().addScaledVector(seg, tt);
      if (closest.distanceTo(playerPoint) < p.radius + 0.54) hitPlayer = true;
      if (hitPlayer) {
        hit = true;
        this.callbacks.onPlayerHit?.(p.damage, p.pos.clone(), p.color);
      }
      if (p.pos.y <= 0.08 || p.life <= 0 || p.pos.x < -232 || p.pos.x > 237 || p.pos.z < -168 || p.pos.z > 432) hit = true;
      if (hit) {
        this.spawnSparks(p.pos, p.color, { count: hitPlayer ? 12 : 7, power: 0.85 });
        if (!hitPlayer) this.audio.sfx("enemyImpact");
        this.projectileRoot.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateEffects(dt) {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) { this.effectRoot.remove(e.mesh); this.effects.splice(i, 1); continue; }
      e.vel.y -= e.gravity * dt;
      e.mesh.position.addScaledVector(e.vel, dt);
      if (e.mesh.position.y < 0.06) { e.mesh.position.y = 0.06; e.vel.y *= -0.25; e.vel.multiplyScalar(0.65); }
      const a = Math.min(1, e.life * 2.3);
      if (e.mesh.material) e.mesh.material.opacity = a;
      e.mesh.scale.multiplyScalar(Math.max(0.94, 1 - dt * 2.2));
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.55 + (r.mesh.userData.maxRadius - 0.55) * (1 - Math.pow(1 - t, 2)));
      r.mesh.material.opacity = Math.max(0, 0.84 * (1 - t));
      if (r.life <= 0) { this.effectRoot.remove(r.mesh); r.mesh.geometry.dispose(); r.mesh.material.dispose(); this.rings.splice(i, 1); }
    }
    // Remove fully faded dead targets
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (t.dead && t.deathTime <= 0) { this.root.remove(t.group); disposeGroup(t.group); this.targets.splice(i, 1); }
    }
  }
}

function createSharedResources() {
  return {
    sparkGeo: new THREE.BoxGeometry(1, 1, 1),
    orbGeo: new THREE.IcosahedronGeometry(0.18, 1),
    haloGeo: new THREE.SphereGeometry(0.46, 12, 8),
  };
}

function makeMaterials(manager, target, palette) {
  const out = {};
  for (const [name, def] of Object.entries(palette)) {
    const mat = new THREE.MeshStandardMaterial({ ...def, roughness: def.roughness ?? 0.58, metalness: def.metalness ?? 0.28 });
    manager.registerMaterial(target, mat, def.emissive || 0x000000, def.emissiveIntensity || 0);
    out[name] = mat;
  }
  return out;
}

function buildDrone(manager, target) {
  const g = target.group;
  const mats = makeMaterials(manager, target, {
    shell: { color: 0x1a5148, metalness: 0.46, roughness: 0.42 },
    light: { color: 0xdde5d8, metalness: 0.25, roughness: 0.5 },
    teal: { color: target.cfg.color, emissive: 0x1d8e79, emissiveIntensity: 0.55 },
    orange: { color: target.cfg.accent, emissive: 0xa53c16, emissiveIntensity: 0.52 },
    core: { color: 0xffcf69, emissive: 0xff8a2f, emissiveIntensity: 1.7, roughness: 0.28 },
  });
  const body = manager.registerHitMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 1), mats.shell), target);
  body.scale.set(1.05, 0.76, 0.9); g.add(body);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.32, 12), mats.light); belly.position.y = -0.4; g.add(belly);
  const ring = manager.registerHitMesh(new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.11, 8, 28), mats.teal), target);
  ring.rotation.x = Math.PI / 2; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.045, 6, 28), mats.orange); ring2.rotation.x = Math.PI / 2; ring2.rotation.z = 0.45; g.add(ring2);
  target.spinParts = [ring2, ring];
  for (const s of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.74), mats.shell); pod.position.set(s * 0.78, 0, -0.05); g.add(pod);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.56, 0.62), mats.orange); fin.position.set(s * 1.02, 0.18, -0.14); fin.rotation.z = s * -0.28; g.add(fin);
    const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.44, 8), new THREE.MeshBasicMaterial({ color: 0x8ae8d3 })); thruster.rotation.x = Math.PI / 2; thruster.position.set(s * 0.78, -0.11, -0.56); g.add(thruster);
  }
  const eyeShell = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.37, 0.2, 18), mats.shell); eyeShell.rotation.x = Math.PI / 2; eyeShell.position.set(0, 0.07, 0.53); g.add(eyeShell);
  const core = manager.registerHitMesh(new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 12), mats.core), target, true); core.position.set(0, 0.07, 0.69); g.add(core);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.56, 6), mats.light); antenna.position.set(0.3, 0.55, -0.08); antenna.rotation.z = -0.22; g.add(antenna);
  const charge = new THREE.Mesh(new THREE.SphereGeometry(0.73, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff4d2d, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); charge.position.set(0, 0.07, 0.6); charge.visible = false; g.add(charge); target.chargeMesh = charge;
}

function buildSentinel(manager, target) {
  const g = target.group;
  const mats = makeMaterials(manager, target, {
    armor: { color: 0x36483f, metalness: 0.52, roughness: 0.48 },
    gold: { color: target.cfg.color, emissive: 0x8d5516, emissiveIntensity: 0.38 },
    light: { color: 0xe8e2cf, roughness: 0.58, metalness: 0.18 },
    orange: { color: target.cfg.accent, emissive: 0x9e3217, emissiveIntensity: 0.55 },
    core: { color: 0xffdb7a, emissive: 0xff8e2f, emissiveIntensity: 1.8, roughness: 0.25 },
  });
  // Group origin is at chest height; legs reach the ground.
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.55), mats.armor); hips.position.y = -0.45; g.add(hips);
  for (const s of [-1, 1]) {
    const thigh = manager.registerHitMesh(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.38), mats.armor), target); thigh.position.set(s * 0.34, -0.82, 0); g.add(thigh);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.46), mats.gold); shin.position.set(s * 0.39, -1.21, 0.02); g.add(shin);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.72), mats.armor); foot.position.set(s * 0.4, -1.51, 0.12); g.add(foot);
    const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.62), mats.gold); shoulder.position.set(s * 0.71, 0.25, 0); shoulder.rotation.z = s * -0.11; g.add(shoulder);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.78, 0.34), mats.armor); arm.position.set(s * 0.84, -0.28, 0.08); arm.rotation.z = s * -0.13; g.add(arm);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.78, 8), mats.armor); gun.rotation.x = Math.PI / 2; gun.position.set(s * 0.88, -0.36, 0.59); g.add(gun);
  }
  const torso = manager.registerHitMesh(new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.02, 0.72), mats.armor), target); torso.position.y = 0.14; g.add(torso);
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.66, 0.14), mats.light); chestPlate.position.set(0, 0.26, 0.41); g.add(chestPlate);
  const coreHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.2, 16), mats.gold); coreHousing.rotation.x = Math.PI / 2; coreHousing.position.set(0, 0.25, 0.48); g.add(coreHousing);
  const core = manager.registerHitMesh(new THREE.Mesh(new THREE.SphereGeometry(0.245, 18, 12), mats.core), target, true); core.position.set(0, 0.25, 0.67); g.add(core);
  const head = manager.registerHitMesh(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.5), mats.light), target); head.position.set(0, 0.88, 0.02); g.add(head);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), mats.orange); visor.position.set(0, 0.9, 0.29); g.add(visor);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.46, 6), mats.armor); beacon.position.set(0.16, 1.33, 0); g.add(beacon);
  const beaconLamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb348 })); beaconLamp.position.set(0.16, 1.59, 0); g.add(beaconLamp); target.spinParts = [beaconLamp];
  const charge = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 8, 24), new THREE.MeshBasicMaterial({ color: 0xff4c2f, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); charge.rotation.x = Math.PI / 2; charge.position.set(0, 0.25, 0.6); charge.visible = false; g.add(charge); target.chargeMesh = charge;
}

function buildBoss(manager, target) {
  const g = target.group;
  const mats = makeMaterials(manager, target, {
    armor: { color: 0x543c34, metalness: 0.55, roughness: 0.42 },
    red: { color: 0x9d3f2d, metalness: 0.42, roughness: 0.48 },
    gold: { color: 0xf1b749, emissive: 0x8c4a12, emissiveIntensity: 0.38 },
    light: { color: 0xe9e1ce, roughness: 0.55, metalness: 0.2 },
    core: { color: 0xffd36e, emissive: 0xff6a25, emissiveIntensity: 2.3, roughness: 0.22 },
  });
  const body = manager.registerHitMesh(new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), mats.armor), target); body.scale.set(1.08, 0.86, 1.0); g.add(body);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.22, 9, 40), mats.gold); belt.rotation.x = Math.PI / 2; g.add(belt);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.16, 8, 44), mats.red); ringA.rotation.x = Math.PI / 2; ringA.rotation.z = 0.3; g.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.085, 7, 44), mats.gold); ringB.rotation.y = 0.44; ringB.rotation.x = 0.28; g.add(ringB);
  target.spinParts = [ringA, ringB, belt];
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + Math.PI / 4;
    const pod = manager.registerHitMesh(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.45), mats.red), target);
    pod.position.set(Math.cos(a) * 2.15, -0.32, Math.sin(a) * 2.15); pod.rotation.y = -a + Math.PI / 2; pod.rotation.z = 0.12; g.add(pod);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.8, 1.0), mats.gold); fin.position.set(Math.cos(a) * 2.4, 0.58, Math.sin(a) * 2.4); fin.rotation.y = -a + Math.PI / 2; g.add(fin);
    const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.0, 8), new THREE.MeshBasicMaterial({ color: 0xff8e45 })); thruster.position.set(Math.cos(a) * 2.02, -1.1, Math.sin(a) * 2.02); thruster.rotation.z = Math.PI; g.add(thruster);
  }
  const face = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.3, 0.58, 28), mats.light); face.rotation.x = Math.PI / 2; face.position.set(0, 0.1, 1.72); g.add(face);
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.28, 28), mats.red); housing.rotation.x = Math.PI / 2; housing.position.set(0, 0.12, 2.05); g.add(housing);
  const core = manager.registerHitMesh(new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 16), mats.core), target, true); core.position.set(0, 0.12, 2.34); g.add(core);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff5a35 })); eye.position.set(s * 0.7, 0.55, 2.18); g.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.0, 8), mats.gold); horn.position.set(s * 1.35, 1.5, 0.1); horn.rotation.z = s * -0.3; g.add(horn);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.6, 8), mats.armor); antenna.position.set(-0.9, 2.25, -0.2); antenna.rotation.z = 0.18; g.add(antenna);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc34f })); lamp.position.set(-1.05, 3.08, -0.2); g.add(lamp);
  const charge = new THREE.Mesh(new THREE.SphereGeometry(2.55, 22, 14), new THREE.MeshBasicMaterial({ color: 0xff4f2f, transparent: true, opacity: 0.36, depthWrite: false, blending: THREE.AdditiveBlending })); charge.position.set(0, 0.1, 2.2); charge.visible = false; g.add(charge); target.chargeMesh = charge;
}

function disposeGroup(group) {
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.shared) return;
    o.geometry?.dispose?.();
  });
}
