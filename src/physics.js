import { WORLD_BOUNDS } from "./config.js";

export function resolveMovement(x, z, radius, colliders, bounds = WORLD_BOUNDS, feetY = null, bodyHeight = 1.8) {
  let px = x, pz = z;
  for (let pass = 0; pass < 2; pass++) {
    for (const c of colliders) {
      if (c.type === "box") {
        // 楼层感知：脚下的矮台（可踩）与头顶以上的构件不参与水平推挤。
        if (feetY != null) {
          const base = c.y0 || 0, top = base + (c.h || 3);
          if (top <= feetY + 0.45) continue;
          if (base >= feetY + bodyHeight) continue;
        }
        const hx = c.w / 2, hz = c.d / 2;
        const nx = Math.max(c.x - hx, Math.min(px, c.x + hx));
        const nz = Math.max(c.z - hz, Math.min(pz, c.z + hz));
        let dx = px - nx, dz = pz - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 < radius * radius) {
          if (d2 > 1e-7) {
            const d = Math.sqrt(d2), push = radius - d;
            px += dx / d * push; pz += dz / d * push;
          } else {
            const left = px - (c.x - hx), right = c.x + hx - px;
            const top = pz - (c.z - hz), bottom = c.z + hz - pz;
            const m = Math.min(left, right, top, bottom);
            if (m === left) px = c.x - hx - radius;
            else if (m === right) px = c.x + hx + radius;
            else if (m === top) pz = c.z - hz - radius;
            else pz = c.z + hz + radius;
          }
        }
      } else if (c.type === "segment") {
        const vx = c.bx - c.ax, vz = c.bz - c.az;
        const l2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((px - c.ax) * vx + (pz - c.az) * vz) / l2));
        const qx = c.ax + vx * t, qz = c.az + vz * t;
        let dx = px - qx, dz = pz - qz;
        const d = Math.hypot(dx, dz), minD = radius + (c.radius || 0.3);
        if (d < minD) {
          if (d > 1e-6) {
            px += dx / d * (minD - d); pz += dz / d * (minD - d);
          } else {
            const n = Math.hypot(vz, vx) || 1;
            px += (vz / n) * minD; pz += (-vx / n) * minD;
          }
        }
      }
    }
  }
  px = Math.max(bounds.minX + radius + 0.2, Math.min(bounds.maxX - radius - 0.2, px));
  pz = Math.max(bounds.minZ + radius + 0.2, Math.min(bounds.maxZ - radius - 0.2, pz));
  return { x: px, z: pz };
}

export function pointBlocked(x, z, colliders, pad = 0) {
  for (const c of colliders) {
    if (c.type === "box") {
      if (Math.abs(x - c.x) < c.w / 2 + pad && Math.abs(z - c.z) < c.d / 2 + pad) return true;
    } else if (c.type === "segment" && c.h > 1.2) {
      const vx = c.bx - c.ax, vz = c.bz - c.az, l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - c.ax) * vx + (z - c.az) * vz) / l2));
      if (Math.hypot(x - (c.ax + vx * t), z - (c.az + vz * t)) < (c.radius || 0.35) + pad) return true;
    }
  }
  return false;
}

// Ray vs axis-aligned building boxes and ground plane, in world metres.
export function raycastWorld(origin, dir, maxDist, colliders, includeFences = false) {
  let best = { hit: false, distance: maxDist, nx: 0, ny: 1, nz: 0, id: "none" };
  // Ground plane y=0
  if (dir.y < -1e-5 && origin.y > 0) {
    const t = -origin.y / dir.y;
    if (t > 0.05 && t < best.distance) best = { hit: true, distance: t, nx: 0, ny: 1, nz: 0, id: "ground" };
  }

  for (const c of colliders) {
    if (c.type !== "box") continue;
    const minX = c.x - c.w / 2, maxX = c.x + c.w / 2;
    const minZ = c.z - c.d / 2, maxZ = c.z + c.d / 2;
    const base = c.y0 || 0;
    const minY = base, maxY = base + (c.h || 20);
    let tmin = 0.001, tmax = best.distance, axis = -1, sign = 1;
    let miss = false;
    const axes = [
      [origin.x, dir.x, minX, maxX],
      [origin.y, dir.y, minY, maxY],
      [origin.z, dir.z, minZ, maxZ],
    ];
    for (let a = 0; a < 3; a++) {
      const [o, d, lo, hi] = axes[a];
      if (Math.abs(d) < 1e-7) { if (o < lo || o > hi) { miss = true; break; } continue; }
      let t1 = (lo - o) / d, t2 = (hi - o) / d, s = -1;
      if (t1 > t2) { const q = t1; t1 = t2; t2 = q; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = a; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) { miss = true; break; }
    }
    if (!miss && tmin < best.distance && tmin > 0.08) {
      const n = [0, 0, 0]; if (axis >= 0) n[axis] = sign;
      best = { hit: true, distance: tmin, nx: n[0], ny: n[1], nz: n[2], id: c.id, name: c.name };
    }
  }

  if (includeFences) {
    for (const c of colliders) {
      if (c.type !== "segment") continue;
      // Nearest approach in XZ, approximated with a finite 1.75 m height.
      const vx = c.bx - c.ax, vz = c.bz - c.az, l2 = vx * vx + vz * vz || 1;
      const wx = origin.x - c.ax, wz = origin.z - c.az;
      const a = dir.x * dir.x + dir.z * dir.z;
      if (a < 1e-8) continue;
      const proj = (wx * dir.x + wz * dir.z) / a;
      if (proj <= 0.1 || proj >= best.distance) continue;
      const x = origin.x + dir.x * proj, z = origin.z + dir.z * proj;
      const t = Math.max(0, Math.min(1, ((x - c.ax) * vx + (z - c.az) * vz) / l2));
      const d = Math.hypot(x - (c.ax + vx * t), z - (c.az + vz * t));
      const y = origin.y + dir.y * proj;
      if (d < (c.radius || 0.35) + 0.08 && y >= 0 && y <= (c.h || 1.75)) {
        best = { hit: true, distance: proj, nx: 0, ny: 0, nz: 0, id: c.id, name: c.name };
      }
    }
  }
  return best;
}

export function hasLineOfSight(origin, target, colliders) {
  const dx = target.x - origin.x, dy = target.y - origin.y, dz = target.z - origin.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.2) return true;
  const dxn = dx / dist, dyn = dy / dist, dzn = dz / dist;
  const hit = raycastWorld(origin, { x: dxn, y: dyn, z: dzn }, dist - 0.15, colliders, false);
  return !hit.hit;
}

// 4 m grid A* used by minimap guidance and optional marking.
export class NavGrid {
  constructor(colliders) {
    this.colliders = colliders;
    this.cell = 4;
    this.minX = WORLD_BOUNDS.minX; this.minZ = WORLD_BOUNDS.minZ;
    this.cols = Math.ceil((WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) / this.cell);
    this.rows = Math.ceil((WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) / this.cell);
    this.total = this.cols * this.rows;
    this.blocked = new Uint8Array(this.total);
    this.pad = 0.82;
    for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
      const wx = this.minX + (x + 0.5) * this.cell, wz = this.minZ + (y + 0.5) * this.cell;
      if (pointBlocked(wx, wz, colliders, this.pad)) this.blocked[y * this.cols + x] = 1;
    }
  }

  cellIndex(x, z) {
    return [Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.minX) / this.cell))), Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.minZ) / this.cell)))];
  }

  canStep(cx, cy, nx, ny) {
    const ax = this.minX + (cx + 0.5) * this.cell, az = this.minZ + (cy + 0.5) * this.cell;
    const bx = this.minX + (nx + 0.5) * this.cell, bz = this.minZ + (ny + 0.5) * this.cell;
    // Sample the shared edge midpoint so thin walls/fences cannot be skipped by a grid step.
    return !pointBlocked((ax + bx) * 0.5, (az + bz) * 0.5, this.colliders, this.pad);
  }

  nearestFree(cx, cy, ringMax = 8) {
    if (!this.blocked[cy * this.cols + cx]) return [cx, cy];
    let best = null, bd = Infinity;
    for (let r = 1; r <= ringMax; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        if (!this.blocked[ny * this.cols + nx]) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [nx, ny]; } }
      }
      if (best) return best;
    }
    return null;
  }

  findPath(startX, startZ, goalX, goalZ) {
    let [sx, sy] = this.cellIndex(startX, startZ), [gx, gy] = this.cellIndex(goalX, goalZ);
    const s = this.nearestFree(sx, sy, 6), gg = this.nearestFree(gx, gy, 8);
    if (!s || !gg) return [];
    [sx, sy] = s; [gx, gy] = gg;
    const start = sy * this.cols + sx, goal = gy * this.cols + gx;
    if (start === goal) return [{ x: goalX, z: goalZ }];
    const gScore = new Float32Array(this.total).fill(Infinity);
    const came = new Int32Array(this.total).fill(-1);
    const closed = new Uint8Array(this.total);
    const heap = [];
    const h = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy); };
    const push = (idx, f) => { heap.push({ idx, f }); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; while (true) { let m = i; const l = i * 2 + 1, r = l + 1; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (r < heap.length && heap[r].f < heap[m].f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    gScore[start] = 0; push(start, h(sx, sy));
    let guard = 0;
    while (heap.length && guard++ < this.total * 2.5) {
      const { idx } = pop();
      if (closed[idx]) continue; closed[idx] = 1;
      if (idx === goal) break;
      const x = idx % this.cols, y = Math.floor(idx / this.cols);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        const ni = ny * this.cols + nx;
        if (this.blocked[ni] || closed[ni]) continue;
        if (dx && dy && (this.blocked[y * this.cols + nx] || this.blocked[ny * this.cols + x])) continue;
        if (!this.canStep(x, y, nx, ny)) continue;
        const step = dx && dy ? Math.SQRT2 : 1;
        const t = gScore[idx] + step;
        if (t < gScore[ni]) { came[ni] = idx; gScore[ni] = t; push(ni, t + h(nx, ny)); }
      }
    }
    if (came[goal] === -1) return [];
    const cells = []; let cur = goal, safety = 0;
    while (cur !== -1 && safety++ < this.total) { cells.push(cur); if (cur === start) break; cur = came[cur]; }
    cells.reverse();
    const raw = cells.map((idx) => ({ x: this.minX + ((idx % this.cols) + 0.5) * this.cell, z: this.minZ + (Math.floor(idx / this.cols) + 0.5) * this.cell }));
    raw[0] = { x: startX, z: startZ }; raw[raw.length - 1] = { x: goalX, z: goalZ };
    return simplify(raw, this.colliders);
  }
}

function lineClear(a, b, colliders) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(len / 1.2));
  for (let i = 1; i < steps; i++) { const t = i / steps; if (pointBlocked(a.x + dx * t, a.z + dz * t, colliders, 0.55)) return false; }
  return true;
}

function simplify(points, colliders) {
  if (points.length < 3) return points;
  const out = [points[0]]; let i = 0;
  while (i < points.length - 1) {
    let far = i + 1;
    for (let j = points.length - 1; j > i + 1; j--) if (lineClear(points[i], points[j], colliders)) { far = j; break; }
    out.push(points[far]); i = far;
  }
  return out;
}
