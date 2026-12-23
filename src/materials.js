import * as THREE from "../vendor/three/three.module.js";

const TAU = Math.PI * 2;

function canvasTexture(canvas, { repeat = null, anisotropy = 4, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PALETTES = {
  office: { wall: "#eeeae0", trim: "#fffaf0", glass: "#3474a4", accent: "#9d4937", floors: 5, bays: 9 },
  lizhi: { wall: "#e7d6a0", trim: "#f8edcf", glass: "#285b56", accent: "#d5714e", floors: 5, bays: 12 },
  tengfei: { wall: "#ad6e70", trim: "#efe7dc", glass: "#2c6770", accent: "#f3eee2", floors: 4, bays: 12 },
  qizhi: { wall: "#e9d49e", trim: "#f7e7be", glass: "#2b625b", accent: "#c85f42", floors: 5, bays: 12 },
  experiment: { wall: "#e6e0d6", trim: "#ce7a88", glass: "#3c7473", accent: "#d99a51", floors: 4, bays: 10 },
  library: { wall: "#e9e3d4", trim: "#c9bda4", glass: "#345a62", accent: "#b83d2d", floors: 3, bays: 8 },
  runxin: { wall: "#ead9d2", trim: "#f2e9de", glass: "#5da77e", accent: "#bd7384", floors: 7, bays: 10 },
  qinzhi: { wall: "#eee9db", trim: "#d9d2c1", glass: "#516b6e", accent: "#4d5150", floors: 2, bays: 7 },
  zhuoran: { wall: "#d4cdbd", trim: "#ebe4d6", glass: "#2d4852", accent: "#9f927f", floors: 6, bays: 10 },
  gym: { wall: "#aa5d4c", trim: "#f5efe2", glass: "#3a6972", accent: "#e4d6bc", floors: 3, bays: 10, fins: true },
  family: { wall: "#d6b27c", trim: "#f0e2c6", glass: "#315b62", accent: "#aa7650", floors: 6, bays: 8 },
  lingyuan: { wall: "#ccd5d2", trim: "#ecebe2", glass: "#426d77", accent: "#9faaa5", floors: 4, bays: 9 },
};

function normalizedPalette(b, generic = false) {
  if (generic) {
    const floors = Math.max(3, Math.round((b.h || 18) / 3.3));
    return { ...PALETTES.qizhi, wall: b.color || "#bda98f", trim: "#e7dcc8", accent: b.roof || "#9f654f", floors, bays: 7, glass: "#345e65" };
  }
  if (b.id === "teacher_apt" || b.id.startsWith("family")) return { ...PALETTES.family, floors: b.levels || 6, bays: 8, wall: b.id === "teacher_apt" ? "#dba566" : "#d8b47e" };
  if (b.id === "lingyuan") return { ...PALETTES.lingyuan, floors: b.levels || 4, bays: 10 };
  return { ...(PALETTES[b.id] || PALETTES.qizhi), floors: b.levels || 4, bays: Math.max(5, Math.min(14, PALETTES[b.id]?.bays || 9)) };
}

function drawFacade(building, palette, textureSize = 512, generic = false) {
  const c = document.createElement("canvas");
  c.width = textureSize;
  c.height = textureSize;
  const g = c.getContext("2d");
  const W = c.width, H = c.height;
  const rand = seeded(building.id.split("").reduce((a, ch) => a + ch.charCodeAt(0), 71));
  g.fillStyle = palette.wall;
  g.fillRect(0, 0, W, H);

  // Subtle masonry variation
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "20,35,30"},${0.012 + rand() * 0.018})`;
    g.fillRect(rand() * W, rand() * H, 35 + rand() * 80, 2 + rand() * 6);
  }

  const rows = Math.max(1, palette.floors);
  const cols = generic ? 6 : palette.bays;
  const rowH = H / rows;
  const topBand = rowH * 0.16;
  const colW = W / cols;

  // Top cornice
  g.fillStyle = palette.trim;
  g.fillRect(0, 0, W, topBand);
  g.fillStyle = "rgba(30,45,38,.18)";
  g.fillRect(0, topBand - 5, W, 5);
  g.fillStyle = palette.accent;
  g.globalAlpha = 0.7;
  g.fillRect(0, H * 0.025, W, 4);
  g.globalAlpha = 1;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    // Floor slab and shadow
    g.fillStyle = palette.trim;
    g.fillRect(0, y, W, Math.max(4, rowH * 0.075));
    g.fillStyle = "rgba(18,38,31,.14)";
    g.fillRect(0, y + Math.max(4, rowH * 0.075), W, 2);

    for (let col = 0; col < cols; col++) {
      const cellX = col * colW;
      const ww = colW * (0.56 + (col % 3 === 0 ? 0.04 : 0));
      const wh = rowH * (0.53 + (r === rows - 1 ? 0.04 : 0));
      const wx = cellX + (colW - ww) / 2;
      const wy = y + rowH * 0.22;

      // Balcony/corridor shadow for teaching blocks
      if (!generic && (building.id === "lizhi" || building.id === "qizhi" || building.id === "tengfei" || building.id === "experiment")) {
        g.fillStyle = r % 2 ? "rgba(51,45,34,.12)" : "rgba(255,255,255,.11)";
        g.fillRect(cellX + 2, y + rowH * 0.08, colW - 4, rowH * 0.77);
      }

      // Window recess / frame
      g.fillStyle = palette.trim;
      roundedRect(g, wx - 3, wy - 3, ww + 6, wh + 6, Math.max(2, ww * 0.08));
      g.fill();
      const lg = g.createLinearGradient(wx, wy, wx + ww, wy + wh);
      lg.addColorStop(0, palette.glass);
      lg.addColorStop(0.58, "#7bb3b8");
      lg.addColorStop(0.62, palette.glass);
      lg.addColorStop(1, "#183a42");
      g.fillStyle = lg;
      roundedRect(g, wx, wy, ww, wh, Math.max(2, ww * 0.05));
      g.fill();
      g.strokeStyle = "rgba(238,245,231,.54)";
      g.lineWidth = Math.max(1, W / 420);
      g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.stroke();
      if (wh > 20) { g.beginPath(); g.moveTo(wx, wy + wh * 0.4); g.lineTo(wx + ww, wy + wh * 0.4); g.stroke(); }

      // Window hoods / classical caps for selected schools
      if (["office", "qizhi", "lizhi"].includes(building.id) || generic && rand() > 0.75) {
        g.fillStyle = palette.trim;
        roundedRect(g, wx - 6, wy - 7, ww + 12, Math.max(5, wh * 0.1), 2);
        g.fill();
      }
      // Occasional AC condenser
      if (!generic && rand() > 0.79) {
        g.fillStyle = "#d7d2c4";
        g.fillRect(wx + ww + 5, wy + wh - 9, 10, 7);
        g.strokeStyle = "rgba(45,52,48,.45)"; g.lineWidth = 1; g.strokeRect(wx + ww + 5, wy + wh - 9, 10, 7);
      }
    }
  }

  // Ground floor entry only. Commercial shopfronts are intentionally excluded.
  {
    // Neutral main entrance / residential access door.
    const buildingHeight = Math.max(6, building.height || 18);
    const buildingWidth = Math.max(building.sizeLocal?.x || 24, building.sizeLocal?.z || 18);
    const doorwayH = Math.min(H * 0.2, H * 2.4 / buildingHeight);
    const doorwayW = Math.max(W * 0.055, Math.min(W * 0.2, W * 1.5 / buildingWidth));
    const doorwayX = (W - doorwayW) / 2;
    const doorwayY = H - doorwayH;
    g.fillStyle = "rgba(24,44,37,.2)";
    g.fillRect(doorwayX - W * 0.015, doorwayY - H * 0.015, doorwayW + W * 0.03, doorwayH + H * 0.015);
    g.fillStyle = palette.glass;
    roundedRect(g, doorwayX, doorwayY, doorwayW, doorwayH, 3); g.fill();
    g.strokeStyle = palette.trim; g.lineWidth = 4; g.stroke();
    g.fillStyle = palette.accent;
    g.fillRect(doorwayX - W * 0.015, doorwayY - 7, doorwayW + W * 0.03, 7);
    if (generic) {
      g.fillStyle = palette.wall;
      g.fillRect(doorwayX - W * 0.01, doorwayY, doorwayW + W * 0.02, doorwayH);
      g.fillStyle = "#526d71";
      g.fillRect(doorwayX, doorwayY, doorwayW, doorwayH);
      g.strokeStyle = palette.trim; g.lineWidth = 3;
      g.strokeRect(doorwayX, doorwayY, doorwayW, doorwayH);
    }
  }

  // White vertical fins and red brick courses for the campus gymnasium
  if (palette.fins) {
    const brick = g.createPattern((() => {
      const b = document.createElement("canvas"); b.width = 32; b.height = 16; const x = b.getContext("2d");
      x.fillStyle = "#a85d4d"; x.fillRect(0, 0, 32, 16); x.strokeStyle = "rgba(240,218,194,.22)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(0, 8); x.lineTo(32, 8); x.moveTo(16, 0); x.lineTo(16, 8); x.moveTo(8, 8); x.lineTo(8, 16); x.moveTo(24, 8); x.lineTo(24, 16); x.stroke(); return b;
    })(), "repeat");
    g.globalAlpha = 0.58; g.fillStyle = brick; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    for (let i = 0; i <= cols; i++) {
      const x = i * colW;
      g.fillStyle = "rgba(249,245,232,.94)";
      g.fillRect(x - W * 0.012, 0, W * 0.024, H);
      g.fillStyle = "rgba(53,43,34,.18)";
      g.fillRect(x + W * 0.012, 0, 3, H);
    }
  }

  // Soft AO at bottom
  const ao = g.createLinearGradient(0, H * 0.78, 0, H);
  ao.addColorStop(0, "rgba(15,28,22,0)");
  ao.addColorStop(1, "rgba(15,28,22,.22)");
  g.fillStyle = ao; g.fillRect(0, H * 0.78, W, H * 0.22);
  return c;
}

export class MaterialFactory {
  constructor(renderer) {
    this.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.facadeCache = new Map();
    this.roofMaterialCache = new Map();
    this.tex = {};
  }

  makeAsphalt() {
    if (this.tex.asphalt) return this.tex.asphalt;
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#505955"; g.fillRect(0, 0, 512, 512);
    const r = seeded(402);
    for (let i = 0; i < 9500; i++) {
      const s = r() * 35 + 115;
      g.fillStyle = `rgba(${s},${s},${s},${0.035 + r() * 0.08})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 2.2, 1 + r() * 2.2);
    }
    for (let i = 0; i < 8; i++) { g.strokeStyle = "rgba(25,35,31,.13)"; g.lineWidth = 1; g.beginPath(); g.moveTo(r() * 512, 0); g.bezierCurveTo(r() * 512, 170, r() * 512, 350, r() * 512, 512); g.stroke(); }
    this.tex.asphalt = canvasTexture(c, { repeat: [6, 28], anisotropy: this.anisotropy });
    return this.tex.asphalt;
  }

  makeConcrete() {
    if (this.tex.concrete) return this.tex.concrete;
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#c9c3b2"; g.fillRect(0, 0, 512, 512);
    const r = seeded(88);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${60 + r() * 100},${60 + r() * 100},${55 + r() * 90},${r() * 0.07})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 8, 2 + r() * 3); }
    g.strokeStyle = "rgba(65,71,66,.18)"; g.lineWidth = 2;
    for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y <= 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    this.tex.concrete = canvasTexture(c, { repeat: [12, 16], anisotropy: this.anisotropy });
    return this.tex.concrete;
  }

  makeGrass() {
    if (this.tex.grass) return this.tex.grass;
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#8ea871"; g.fillRect(0, 0, 512, 512);
    const r = seeded(704);
    for (let i = 0; i < 9000; i++) {
      const shade = 75 + r() * 70;
      g.fillStyle = `rgba(${shade * 0.72},${shade + 30},${shade * 0.55},${0.08 + r() * 0.15})`;
      g.fillRect(r() * 512, r() * 512, 1 + r() * 4, 1 + r() * 5);
    }
    this.tex.grass = canvasTexture(c, { repeat: [24, 30], anisotropy: this.anisotropy });
    return this.tex.grass;
  }

  makeUrbanGround() {
    if (this.tex.urban) return this.tex.urban;
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#aeb1a1"; g.fillRect(0, 0, 512, 512);
    const r = seeded(506);
    for (let i = 0; i < 6500; i++) { const q = 90 + r() * 110; g.fillStyle = `rgba(${q},${q + 4},${q - 8},${0.05 + r() * 0.12})`; g.fillRect(r() * 512, r() * 512, 2 + r() * 8, 2 + r() * 4); }
    this.tex.urban = canvasTexture(c, { repeat: [18, 22], anisotropy: this.anisotropy });
    return this.tex.urban;
  }

  makeRoof(color = "#77756f", kind = "flat") {
    const key = `${color}-${kind}`;
    if (this.tex[key]) return this.tex[key];
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = color; g.fillRect(0, 0, 512, 512);
    if (kind === "metal") {
      for (let x = 0; x < 512; x += 18) { g.fillStyle = x % 36 ? "rgba(255,255,255,.11)" : "rgba(10,24,28,.12)"; g.fillRect(x, 0, 9, 512); }
      for (let y = 0; y < 512; y += 72) { g.fillStyle = "rgba(20,38,45,.16)"; g.fillRect(0, y, 512, 3); }
    } else {
      const r = seeded(32);
      for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${r() > 0.5 ? 255 : 20},${r() > 0.5 ? 250 : 30},${r() > 0.5 ? 235 : 25},${r() * 0.055})`; g.fillRect(r() * 512, r() * 512, 3 + r() * 16, 2 + r() * 5); }
      g.strokeStyle = "rgba(30,36,32,.16)"; g.lineWidth = 3; g.strokeRect(12, 12, 488, 488);
    }
    this.tex[key] = canvasTexture(c, { repeat: [2, 2], anisotropy: this.anisotropy });
    return this.tex[key];
  }

  makeFacade(building, generic = false) {
    const key = `${building.id}-${generic}`;
    if (this.facadeCache.has(key)) return this.facadeCache.get(key);
    const palette = normalizedPalette(building, generic);
    const size = generic ? 256 : 512;
    const c = drawFacade(building, palette, size, generic);
    const mat = new THREE.MeshStandardMaterial({
      map: canvasTexture(c, { anisotropy: this.anisotropy }),
      roughness: generic ? 0.84 : 0.72,
      metalness: 0.02,
    });
    this.facadeCache.set(key, mat);
    return mat;
  }

  makeBuildingMaterials(building, { generic = false, roofType = "flat" } = {}) {
    const facade = this.makeFacade(building, generic);
    const roofColor = building.roof || (building.id === "gym" ? "#325b6b" : building.id === "qinzhi" ? "#4f5553" : building.id === "zhuoran" ? "#8d918e" : "#8e928d");
    const roofKey = `${roofColor}|${roofType}`;
    let roof = this.roofMaterialCache.get(roofKey);
    if (!roof) {
      roof = new THREE.MeshStandardMaterial({ map: this.makeRoof(roofColor, roofType === "metal" ? "metal" : "flat"), roughness: roofType === "metal" ? 0.45 : 0.86, metalness: roofType === "metal" ? 0.34 : 0.05 });
      this.roofMaterialCache.set(roofKey, roof);
    }
    return [facade, facade, roof, roof, facade, facade];
  }

  makeTrackTexture() {
    if (this.tex.track) return this.tex.track;
    const W = 640, H = 1040, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    g.clearRect(0, 0, W, H);
    const stadium = (inset, fill, stroke = null, lw = 1) => {
      const x = inset, y = inset, w = W - inset * 2, h = H - inset * 2, r = w / 2;
      g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + h); g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath();
      if (fill) { g.fillStyle = fill; g.fill(); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
    };
    stadium(0, "#c95f49", "#fff4dd", 9);
    for (let i = 1; i <= 8; i++) stadium(i * 14, null, "rgba(255,247,228,.62)", i === 8 ? 5 : 2.2);
    stadium(116, "#4e9560", "#f9f1db", 5);
    g.save(); g.beginPath(); g.rect(116, 116, W - 232, H - 232); g.clip();
    for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.055)" : "rgba(12,65,39,.055)"; g.fillRect(116 + i * 30, 116, 30, H - 232); }
    g.restore();
    // football pitch
    const fx = 182, fy = 180, fw = W - 364, fh = H - 360;
    g.strokeStyle = "rgba(255,251,236,.93)"; g.lineWidth = 5;
    g.strokeRect(fx, fy, fw, fh);
    g.beginPath(); g.moveTo(W / 2, fy); g.lineTo(W / 2, fy + fh); g.stroke();
    g.beginPath(); g.arc(W / 2, H / 2, 64, 0, TAU); g.stroke();
    g.beginPath(); g.arc(W / 2, H / 2, 5, 0, TAU); g.fillStyle = "#fff7e0"; g.fill();
    g.strokeRect(W / 2 - 94, fy, 188, 108); g.strokeRect(W / 2 - 94, fy + fh - 108, 188, 108);
    g.strokeRect(W / 2 - 45, fy, 90, 42); g.strokeRect(W / 2 - 45, fy + fh - 42, 90, 42);
    g.fillStyle = "rgba(255,248,232,.9)";
    for (let i = 0; i < 11; i++) { g.beginPath(); g.arc(W / 2, fy, 84, 0.92 + i * 0.11, 0.92 + i * 0.11 + 0.055); g.lineTo(W / 2, fy); g.fill(); }
    // start/finish ticks
    g.strokeStyle = "rgba(255,248,232,.8)"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(86, H * 0.37); g.lineTo(238, H * 0.37); g.stroke();
    g.beginPath(); g.moveTo(88, H * 0.41); g.lineTo(238, H * 0.41); g.stroke();
    this.tex.track = canvasTexture(c, { anisotropy: this.anisotropy });
    return this.tex.track;
  }

  makeBasketballTexture() {
    if (this.tex.basketball) return this.tex.basketball;
    const c = document.createElement("canvas"); c.width = 600; c.height = 640; const g = c.getContext("2d");
    g.fillStyle = "#b96850"; g.fillRect(0, 0, 600, 640);
    const cols = 2, rows = 3, pad = 18, cw = (600 - pad * (cols + 1)) / cols, ch = (640 - pad * (rows + 1)) / rows;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const x = pad + col * (cw + pad), y = pad + r * (ch + pad);
      g.fillStyle = (r + col) % 2 ? "#337c63" : "#2e765e"; g.fillRect(x, y, cw, ch);
      g.strokeStyle = "rgba(255,250,236,.9)"; g.lineWidth = 4; g.strokeRect(x + 11, y + 11, cw - 22, ch - 22);
      g.beginPath(); g.moveTo(x + cw / 2, y + 11); g.lineTo(x + cw / 2, y + ch - 11); g.stroke();
      g.beginPath(); g.arc(x + cw / 2, y + ch / 2, 31, 0, TAU); g.stroke();
      g.fillStyle = "#df7247"; g.fillRect(x + cw / 2 - 36, y + 11, 72, 48); g.fillRect(x + cw / 2 - 36, y + ch - 59, 72, 48);
      g.strokeStyle = "rgba(255,250,236,.8)"; g.strokeRect(x + cw / 2 - 36, y + 11, 72, 48); g.strokeRect(x + cw / 2 - 36, y + ch - 59, 72, 48);
      g.strokeStyle = "#f5e9cf"; g.lineWidth = 5; g.beginPath(); g.arc(x + cw / 2, y + 24, 12, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(x + cw / 2, y + ch - 24, 12, Math.PI, 0); g.stroke();
    }
    this.tex.basketball = canvasTexture(c, { anisotropy: this.anisotropy });
    return this.tex.basketball;
  }

  makeSmallPitchTexture() {
    if (this.tex.smallPitch) return this.tex.smallPitch;
    const c = document.createElement("canvas"); c.width = 720; c.height = 560; const g = c.getContext("2d");
    g.fillStyle = "#357d5e"; g.fillRect(0, 0, 720, 560);
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,.055)" : "rgba(10,48,35,.045)"; g.fillRect(0, i * 47, 720, 47); }
    g.strokeStyle = "rgba(255,250,235,.9)"; g.lineWidth = 6; g.strokeRect(26, 26, 668, 508);
    g.beginPath(); g.moveTo(360, 26); g.lineTo(360, 534); g.stroke();
    g.beginPath(); g.arc(360, 280, 56, 0, TAU); g.stroke();
    g.strokeRect(26, 172, 92, 216); g.strokeRect(602, 172, 92, 216);
    g.strokeRect(26, 226, 48, 108); g.strokeRect(646, 226, 48, 108);
    this.tex.smallPitch = canvasTexture(c, { anisotropy: this.anisotropy });
    return this.tex.smallPitch;
  }

  makeThirdTrackTexture() {
    if (this.tex.thirdTrack) return this.tex.thirdTrack;
    const W = 480, H = 800, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    g.clearRect(0, 0, W, H);
    const stadium = (inset, fill, stroke, lw) => { const x = inset, y = inset, w = W - inset * 2, h = H - inset * 2, r = w / 2; g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2); g.lineTo(x + r, y + h); g.arc(x + r, y + r, r, Math.PI / 2, Math.PI * 1.5); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
    stadium(0, "#647a9c", "#f4f2e7", 6); for (let i = 1; i <= 4; i++) stadium(i * 12, null, "rgba(245,247,242,.55)", 2); stadium(72, "#5b9c68", "#f7f4e5", 4);
    g.strokeStyle = "rgba(255,252,240,.88)"; g.lineWidth = 4; g.strokeRect(130, 130, W - 260, H - 260); g.beginPath(); g.moveTo(W / 2, 130); g.lineTo(W / 2, H - 130); g.stroke(); g.beginPath(); g.arc(W / 2, H / 2, 43, 0, TAU); g.stroke();
    this.tex.thirdTrack = canvasTexture(c, { anisotropy: this.anisotropy });
    return this.tex.thirdTrack;
  }

  makeSign(text, { sub = "", bg = "#103b30", fg = "#fff0c7", accent = "#e7b84e", width = 1024, height = 256, border = true, size = 128 } = {}) {
    const c = document.createElement("canvas"); c.width = width; c.height = height; const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, width, height);
    if (border) { g.strokeStyle = accent; g.lineWidth = Math.max(5, height * 0.035); g.strokeRect(14, 14, width - 28, height - 28); }
    g.fillStyle = accent; g.beginPath(); g.arc(height * 0.38, height * 0.5, height * 0.13, 0, TAU); g.fill();
    g.fillStyle = "#9f3d28"; g.beginPath(); g.arc(height * 0.38, height * 0.5, height * 0.07, 0, TAU); g.fill();
    g.fillStyle = fg; g.font = `900 ${size}px "Microsoft YaHei",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, height * 0.7 + (width - height * 0.7) / 2, height * (sub ? 0.43 : 0.51));
    if (sub) { g.font = `700 ${Math.round(size * 0.25)}px "Barlow Condensed","Microsoft YaHei",sans-serif`; g.fillStyle = "rgba(255,246,221,.72)"; g.fillText(sub, width / 2, height * 0.79); }
    return canvasTexture(c, { anisotropy: this.anisotropy });
  }

  makeSkyTexture() {
    if (this.tex.sky) return this.tex.sky;
    const c = document.createElement("canvas"); c.width = 64; c.height = 512; const g = c.getContext("2d");
    const lg = g.createLinearGradient(0, 0, 0, 512);
    lg.addColorStop(0, "#467fa4"); lg.addColorStop(0.38, "#82b7cf"); lg.addColorStop(0.68, "#d6e2d6"); lg.addColorStop(0.84, "#f2d5a5"); lg.addColorStop(1, "#d6b58c");
    g.fillStyle = lg; g.fillRect(0, 0, 64, 512);
    this.tex.sky = canvasTexture(c);
    return this.tex.sky;
  }
}
