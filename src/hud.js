import { WORLD_BOUNDS, NAV_POIS } from "./config.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (n, len = 4) => Math.max(0, Math.floor(n)).toString().padStart(len, "0");
const timeText = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export class Hud {
  constructor() {
    this.el = {
      hud: $("hud"), waveChip: $("waveChip"), objectiveTitle: $("objectiveTitle"), objectiveDetail: $("objectiveDetail"), objectiveCount: $("objectiveCount"),
      compass: $("compass"), bossHud: $("bossHud"), bossFill: $("bossFill"), bossPct: $("bossPct"), zoneName: $("zoneName"), minimap: $("minimap"),
      hpText: $("hpText"), hpFill: $("hpFill"), timerText: $("timerText"), scoreText: $("scoreText"), comboText: $("comboText"), accuracyText: $("accuracyText"),
      crosshair: $("crosshair"), hitmarker: $("hitmarker"), reloadRing: $("reloadRing"), damageNumbers: $("damageNumbers"),
      ammoText: $("ammoText"), reserveText: $("reserveText"), weaponName: $("weaponName"), weaponMode: $("weaponMode"), reloadHint: $("reloadHint"),
      slots: [...document.querySelectorAll("[data-slot]")], lockHint: $("lockHint"), killFeed: $("killFeed"), waveCard: $("waveCard"), waveCardNo: $("waveCardNo"), waveCardTitle: $("waveCardTitle"), waveCardDesc: $("waveCardDesc"), toast: $("toast"), damageFx: $("damageFx"),
      pause: $("pauseScreen"), victory: $("victoryScreen"), gameover: $("gameoverScreen"),
      resScore: $("resScore"), resTime: $("resTime"), resAcc: $("resAcc"), resCombo: $("resCombo"), resKills: $("resKills"), rankText: $("rankText"), gameoverCopy: $("gameoverCopy"),
    };
    this.mctx = this.el.minimap.getContext("2d");
    this.cctx = this.el.compass.getContext("2d");
    this.staticMap = document.createElement("canvas"); this.staticMap.width = 440; this.staticMap.height = 500;
    this.toastTimer = 0; this.waveTimer = 0; this.feed = [];
    this.hitTimer = 0;
    this.damageOpacity = 0;
    this.mapTransform = null;
    this.el.reloadRing.querySelector("circle").style.strokeDasharray = "188.5";
  }

  setupMap(model) {
    this.model = model;
    const { bounds } = model;
    const cw = 440, ch = 500;
    const sx = cw / (bounds.maxX - bounds.minX), sz = ch / (bounds.maxZ - bounds.minZ);
    const s = Math.min(sx, sz);
    const ox = (cw - (bounds.maxX - bounds.minX) * s) / 2 - bounds.minX * s;
    const oz = (ch - (bounds.maxZ - bounds.minZ) * s) / 2 - bounds.minZ * s;
    this.mapTransform = { s, ox, oz, cw, ch };
    const g = this.staticMap.getContext("2d");
    g.clearRect(0, 0, cw, ch);
    g.fillStyle = "#d8dfd1"; g.fillRect(0, 0, cw, ch);
    // street blocks / roads
    g.fillStyle = "#909b94"; g.fillRect(ox - 160.5 * s, 0, 24 * s, ch);
    g.fillRect(0, oz + 194.4 * s, cw, 16 * s);
    g.strokeStyle = "#f3ebd8"; g.lineWidth = 2.2; g.setLineDash([7, 6]);
    g.beginPath(); g.moveTo(ox - 148.5 * s, 0); g.lineTo(ox - 148.5 * s, ch); g.stroke();
    g.beginPath(); g.moveTo(0, oz + 202.4 * s); g.lineTo(cw, oz + 202.4 * s); g.stroke();
    g.setLineDash([]);
    // Campus polygon
    g.beginPath(); model.campusPolygon.forEach((p, i) => { const x = ox + p.x * s, y = oz + p.z * s; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath();
    g.fillStyle = "#c8d9b7"; g.fill(); g.strokeStyle = "#557b66"; g.lineWidth = 2.3; g.stroke();
    // Track + third school track
    g.fillStyle = "#c86650"; g.strokeStyle = "#fff1d8"; g.lineWidth = 2;
    const tr = { x: 27.25, z: 68.5, w: 81.7, d: 134.8 };
    this.roundRect(g, ox + (tr.x - tr.w / 2) * s, oz + (tr.z - tr.d / 2) * s, tr.w * s, tr.d * s, tr.w * s / 2); g.fill(); g.stroke();
    g.fillStyle = "#559568"; this.roundRect(g, ox + (tr.x - 31) * s, oz + (tr.z - 51) * s, 62 * s, 102 * s, 13 * s); g.fill();
    g.fillStyle = "#758cab"; this.roundRect(g, ox + (model.thirdTrack.x - model.thirdTrack.w / 2) * s, oz + (model.thirdTrack.z - model.thirdTrack.d / 2) * s, model.thirdTrack.w * s, model.thirdTrack.d * s, model.thirdTrack.w * s / 2); g.fill();
    // Buildings
    for (const b of model.buildings) {
      const bw = b.w * s, bd = b.d * s, x = ox + (b.x - b.w / 2) * s, y = oz + (b.z - b.d / 2) * s;
      g.fillStyle = b.detailed ? (b.color || "#d9ca9f") : (b.landmark ? "#7697ba" : "#b9b3a3");
      g.globalAlpha = b.detailed || b.landmark ? 0.96 : 0.67;
      this.roundRect(g, x, y, Math.max(2, bw), Math.max(2, bd), 1.8); g.fill();
      g.globalAlpha = 1; g.strokeStyle = b.landmark ? "#254f72" : b.detailed ? "#665f4e" : "#7c8078"; g.lineWidth = b.landmark ? 1.5 : 0.9; g.stroke();
    }
    // labels on map
    g.font = '700 11px "Microsoft YaHei",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
    const lab = (text, x, z, color = "#254b3c") => { g.fillStyle = "rgba(246,243,230,.84)"; const w = g.measureText(text).width + 8; this.roundRect(g, ox + x * s - w / 2, oz + z * s - 8, w, 16, 6); g.fill(); g.fillStyle = color; g.fillText(text, ox + x * s, oz + z * s + 0.5); };
    lab("二中校园", -25, -95); lab("田径场", 27, 69, "#7e2e1e"); lab("新乡体育馆", -68, 270, "#fff8e8"); lab("三中", 110, 349);
    g.save(); g.translate(ox - 148.5 * s, oz + 80 * s); g.rotate(-Math.PI / 2); g.font = '700 10px "Microsoft YaHei"'; g.fillStyle = "#fff8e7"; g.fillText("和平大道", 0, 0); g.restore();
  }

  roundRect(g, x, y, w, h, r) { const rr = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.closePath(); }

  updateMinimap(player, targets, objective, path = [], interior = null) {
    if (interior) { this.drawInteriorMinimap(player, interior); return; }
    if (!this.mapTransform) return;
    const g = this.mctx, { s, ox, oz, cw, ch } = this.mapTransform;
    g.clearRect(0, 0, cw, ch); g.drawImage(this.staticMap, 0, 0);
    // route
    if (path.length > 1) {
      g.save(); g.strokeStyle = "rgba(244,183,66,.94)"; g.lineWidth = 4; g.lineCap = "round"; g.lineJoin = "round"; g.setLineDash([2, 11]);
      g.beginPath(); path.forEach((p, i) => { const x = ox + p.x * s, y = oz + p.z * s; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.restore();
    }
    // Target dots
    for (const t of targets) {
      if (t.dead) continue;
      const x = ox + t.x * s, y = oz + t.z * s;
      g.fillStyle = t.type === "boss" ? "#b82820" : "#ed5d35"; g.strokeStyle = "#fff4dc"; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, t.type === "boss" ? 8 : 5.4, 0, Math.PI * 2); g.fill(); g.stroke();
      if (t.type === "boss") { g.strokeStyle = "rgba(255,196,78,.85)"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.stroke(); }
    }
    if (objective) {
      const x = ox + objective.x * s, y = oz + objective.z * s, pul = 8 + Math.sin(performance.now() * 0.006) * 3;
      g.strokeStyle = "#f1b53d"; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, pul, 0, Math.PI * 2); g.stroke();
    }
    // Player arrow
    const px = ox + player.x * s, py = oz + player.z * s, heading = -player.yaw;
    g.save(); g.translate(px, py); g.rotate(heading);
    g.fillStyle = "#0aa27b"; g.strokeStyle = "#fffdf4"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
    // view cone
    g.save(); g.translate(px, py); g.rotate(heading); g.fillStyle = "rgba(10,162,123,.13)"; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 52, -Math.PI / 2 - 0.65, -Math.PI / 2 + 0.65); g.closePath(); g.fill(); g.restore();
  }

  drawInteriorMinimap(player, interior) {
    const g = this.mctx, W = 440, H = 500;
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#102f28"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#f6ecd2"; g.font = '900 27px "Microsoft YaHei",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(`${interior.name} · ${interior.floor || 1}/${interior.floors || 1}层`, W / 2, 35);
    g.fillStyle = "rgba(255,255,255,.66)"; g.font = '600 15px "Microsoft YaHei",sans-serif';
    g.fillText(`${interior.evidence?.status || "待核实"} · 按 E 开关教室门`, W / 2, 66);
    const mx = 28, my = 105, mw = W - 56, mh = H - 150;
    const sx = mw / (interior.xEnd - interior.xStart);
    const zHalf = interior.width / 2;
    const sz = mh / (interior.width + 4);
    const tx = (x) => mx + (x - interior.xStart) * sx;
    const tz = (z) => my + 18 + (z + zHalf + 2) * sz;
    g.fillStyle = "#d2c7ad"; g.fillRect(mx, tz(0) - 1.5 * sz, mw, 3 * sz);
    g.fillStyle = "#6c9a80"; g.fillRect(tx(interior.stair.x0), tz(0) - 1.45 * sz, tx(interior.xEnd) - tx(interior.stair.x0), 2.9 * sz);
    for (const room of interior.rooms) {
      const rx = tx(room.x - room.width / 2), rz = tz(room.z - room.depth / 2), rw = room.width * sx, rh = room.depth * sz;
      g.fillStyle = room.highlight ? "#b84d35" : (room.z < 0 ? "#edd6a5" : "#b9d1c4");
      g.fillRect(rx + 2, rz + 2, Math.max(1, rw - 4), Math.max(1, rh - 4));
      g.strokeStyle = room.highlight ? "#ffe08a" : "#264e43"; g.lineWidth = room.highlight ? 3 : 1.5; g.strokeRect(rx + 2, rz + 2, Math.max(1, rw - 4), Math.max(1, rh - 4));
      g.save(); g.translate(rx + rw / 2, rz + rh / 2); g.rotate(-Math.PI / 2);
      g.fillStyle = room.highlight ? "#fff8df" : "#173f35"; g.font = `700 ${room.highlight ? 18 : 13}px "Microsoft YaHei",sans-serif`; g.textAlign = "center";
      const maxChars = Math.max(2, Math.floor(rh / 15));
      g.fillText(room.name.length > maxChars ? room.name.slice(0, maxChars) + "…" : room.name, 0, 0); g.restore();
    }
    g.fillStyle = "#ffe7b2"; g.font = '800 16px "Microsoft YaHei",sans-serif'; g.fillText("楼梯 ↑ 二层平台", (tx(interior.stair.x0) + tx(interior.xEnd)) / 2, tz(0));
    g.fillStyle = "#ffb85a"; g.font = '800 15px "Microsoft YaHei",sans-serif'; g.fillText("出口 / 入口", tx(interior.xStart) + 35, tz(0) - 2.4 * sz);
    const px = tx(player.x), py = tz(player.z), heading = -player.yaw;
    g.save(); g.translate(px, py); g.rotate(heading);
    g.fillStyle = "#ff6336"; g.strokeStyle = "#fff8e8"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 7); g.lineTo(0, 4); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }

  updateCompass(yaw, player, objective) {
    const g = this.cctx, W = this.el.compass.width, H = this.el.compass.height, cx = W / 2;
    g.clearRect(0, 0, W, H);
    const heading = (( -yaw * 180 / Math.PI) % 360 + 360) % 360;
    g.fillStyle = "rgba(6,35,29,.78)"; this.roundRect(g, 70, 12, W - 140, 60, 18); g.fill();
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 2; g.stroke();
    g.save(); this.roundRect(g, 70, 12, W - 140, 60, 18); g.clip();
    const ppd = 7.1;
    for (let d = Math.floor((heading - 62) / 5) * 5; d <= heading + 62; d += 5) {
      const x = cx + (d - heading) * ppd;
      const major = ((d % 45) + 45) % 45 === 0, mid = ((d % 15) + 15) % 15 === 0;
      g.strokeStyle = major ? "rgba(255,255,255,.88)" : mid ? "rgba(255,255,255,.48)" : "rgba(255,255,255,.23)"; g.lineWidth = major ? 3 : 2;
      g.beginPath(); g.moveTo(x, 61); g.lineTo(x, 61 - (major ? 19 : mid ? 12 : 7)); g.stroke();
      if (major) {
        const dd = ((d % 360) + 360) % 360;
        const name = dd === 0 ? "N" : dd === 90 ? "E" : dd === 180 ? "S" : dd === 270 ? "W" : String(dd / 10).padStart(2, "0");
        g.fillStyle = dd === 0 ? "#ffb947" : "rgba(255,255,255,.84)"; g.font = `800 ${dd % 90 === 0 ? 25 : 19}px "Barlow Condensed",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name, x, 30);
      }
    }
    if (objective) {
      const dx = objective.x - player.x, dz = objective.z - player.z;
      let brg = Math.atan2(dx, -dz) * 180 / Math.PI; brg = (brg + 360) % 360;
      let diff = brg - heading; while (diff > 180) diff -= 360; while (diff < -180) diff += 360;
      if (Math.abs(diff) < 60) {
        const x = cx + diff * ppd; g.fillStyle = "#ff6534"; g.beginPath(); g.moveTo(x, 54); g.lineTo(x - 7, 64); g.lineTo(x + 7, 64); g.closePath(); g.fill();
      }
    }
    g.restore();
    g.fillStyle = "#ffb947"; g.beginPath(); g.moveTo(cx, 10); g.lineTo(cx - 8, 0); g.lineTo(cx + 8, 0); g.closePath(); g.fill();
  }

  setWave(wave, initialCount) {
    this.el.waveChip.textContent = wave.code; this.el.objectiveTitle.textContent = wave.objective; this.el.objectiveDetail.textContent = wave.detail; this.el.objectiveCount.textContent = `0 / ${initialCount}`; this.el.zoneName.textContent = wave.zone;
  }

  updateWaveProgress(aliveCount, total) { this.el.objectiveCount.textContent = `${Math.max(0, total - aliveCount)} / ${total}`; }

  updateVitals(s) {
    const hp = clamp(s.hp, 0, 100);
    this.el.hpText.textContent = String(Math.ceil(hp)); this.el.hpFill.style.transform = `scaleX(${hp / 100})`;
    this.el.timerText.textContent = timeText(s.elapsed); this.el.scoreText.textContent = fmt(s.score, 6); this.el.comboText.textContent = `×${s.combo}`;
    const acc = s.shots > 0 ? Math.round(s.hits / s.shots * 100) : 0; this.el.accuracyText.textContent = `${acc}%`;
    this.damageOpacity = Math.max(0, this.damageOpacity - 0.055);
    const low = hp < 30 ? (1 - hp / 30) * 0.38 : 0;
    this.el.damageFx.style.opacity = clamp(Math.max(this.damageOpacity, low), 0, 0.9).toFixed(2);
  }

  updateWeapon(ws, input) {
    const w = ws.weapon;
    this.el.ammoText.textContent = String(ws.ammoInMag).padStart(2, "0"); this.el.reserveText.textContent = "∞"; this.el.weaponName.textContent = w.name; this.el.weaponMode.textContent = w.mode;
    this.el.slots.forEach((b, i) => b.classList.toggle("active", i === ws.current));
    const reloading = ws.reloading, progress = reloading ? 1 - ws.reloadTimer / ws.reloadDuration : 0;
    this.el.crosshair.classList.toggle("reloading", reloading);
    this.el.reloadRing.style.opacity = reloading ? "1" : "0";
    this.el.reloadRing.querySelector("circle").style.strokeDashoffset = String(188.5 * (1 - progress));
    this.el.reloadHint.classList.toggle("hidden", reloading || ws.ammoInMag > Math.max(5, w.magSize * 0.28));
    const moving = Math.hypot(input.moveX, input.moveZ);
    const spreadPx = clamp((w.baseSpread + moving * w.moveSpread * 0.4 + ws.bloom * 0.55) * (1 - ws.ads * 0.68) * 7.2, 0, 22);
    this.el.crosshair.style.setProperty("--spread", `${spreadPx.toFixed(1)}px`);
  }

  updateBoss(boss) {
    if (!boss) { this.el.bossHud.classList.add("hidden"); return; }
    this.el.bossHud.classList.remove("hidden");
    const r = clamp(boss.hp / boss.maxHp, 0, 1);
    this.el.bossFill.style.transform = `scaleX(${r})`; this.el.bossPct.textContent = `${Math.ceil(r * 100)}%`;
  }

  showHit(weak = false, kill = false) {
    const h = this.el.hitmarker; h.classList.remove("show", "weak", "kill"); void h.offsetWidth; h.classList.toggle("weak", weak && !kill); h.classList.toggle("kill", kill); h.classList.add("show");
  }

  showDamage(text, weak = false, kill = false) {
    const el = document.createElement("div"); el.className = `dmg-num ${kill ? "kill" : weak ? "weak" : ""}`; el.textContent = text;
    const r = this.el.hud.getBoundingClientRect();
    el.style.left = `${r.width / 2 + (Math.random() - 0.5) * 46}px`; el.style.top = `${r.height / 2 + 20 + (Math.random() - 0.5) * 16}px`;
    this.el.damageNumbers.appendChild(el); setTimeout(() => el.remove(), 760);
  }

  flashDamage(strength = 1) { this.damageOpacity = Math.max(this.damageOpacity, strength); }

  addFeed(html, weak = false) {
    const el = document.createElement("div"); el.className = `feed-item ${weak ? "weak" : ""}`; el.innerHTML = html; this.el.killFeed.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  showWave(wave, index) {
    this.el.waveCardNo.textContent = wave.code; this.el.waveCardTitle.textContent = wave.title; this.el.waveCardDesc.textContent = wave.announcement; this.el.waveCard.classList.remove("hidden");
    clearTimeout(this.waveTimer); this.waveTimer = setTimeout(() => this.el.waveCard.classList.add("hidden"), 2300);
  }

  toast(text, duration = 1900) {
    this.el.toast.textContent = text; this.el.toast.classList.remove("hidden"); clearTimeout(this.toastTimer); this.toastTimer = setTimeout(() => this.el.toast.classList.add("hidden"), duration);
  }

  setLockHint(visible) { this.el.lockHint.classList.toggle("hidden", !visible); }

  showResult({ score, elapsed, accuracy, maxCombo, kills, rank }) {
    this.el.resScore.textContent = fmt(score, 6); this.el.resTime.textContent = timeText(elapsed); this.el.resAcc.textContent = `${accuracy}%`; this.el.resCombo.textContent = String(maxCombo); this.el.resKills.textContent = String(kills); this.el.rankText.textContent = rank;
    this.el.victory.classList.remove("hidden");
  }
}
