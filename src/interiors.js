import * as THREE from "../vendor/three/three.module.js";
import { SCENE_DATA } from "./data/scene-data.js";
import { SCHOOL_DIMENSIONS } from "./dimensions.js";

const TAU = Math.PI * 2;
// 真实教学楼尺度：层高与净高直接取自 dimensions.js，不做任何放大。
const FLOOR_HEIGHT = SCHOOL_DIMENSIONS.storyHeight;
const CLEAR_HEIGHT = SCHOOL_DIMENSIONS.classroomClearHeight;
const CORRIDOR_HALF = SCHOOL_DIMENSIONS.corridorWidth / 2;
const ROOM_DOOR_HALF = SCHOOL_DIMENSIONS.classroomDoorWidth / 2;
const ROOM_DOOR_HEIGHT = SCHOOL_DIMENSIONS.classroomDoorHeight;
// 每层两跑、每跑 12 级：踢面 0.15 m × 24 = 3.6 m 层高，踏面 0.28 m（坡度约 28°）。
const STAIR_STEPS_PER_FLIGHT = 12;
const STAIR_RISE = 0.15;
const STAIR_TREAD = SCHOOL_DIMENSIONS.stairTread;
const STAIR_FLIGHT_RUN = STAIR_STEPS_PER_FLIGHT * STAIR_TREAD;
const STAIR_HALF_RISE = STAIR_STEPS_PER_FLIGHT * STAIR_RISE;
const STAIR_LANDING = SCHOOL_DIMENSIONS.stairLandingDepth;
const STAIR_RAIL = SCHOOL_DIMENSIONS.stairRailHeight;
const RAIL_EXT = 0.3;

const ROOM_NAMES = {
  qizhi: [
    { name: "2026届七四班", note: "原创作者：王宜卓", highlight: true },
    "七年级（1）班", "七年级（2）班", "七年级（3）班", "七年级（4）班", "七年级（5）班",
    "七年级（6）班", "七年级（7）班", "七年级（8）班", "八年级（1）班", "八年级（2）班", "八年级（3）班",
  ],
  lizhi: ["高一（1）班", "高一（2）班", "高一（3）班", "高一（4）班", "高一（5）班", "高一（6）班", "高二（1）班", "高二（2）班", "高二（3）班", "高二（4）班", "高二（5）班", "高二（6）班"],
  tengfei: ["高三（1）班", "高三（2）班", "高三（3）班", "高三（4）班", "高三（5）班", "高三（6）班", "高三（7）班", "高三（8）班", "高三（9）班", "高三（10）班"],
  experiment: ["物理实验室", "化学实验室", "生物实验室", "物理准备室", "化学准备室", "生物准备室", "创客实验室", "仪器室", "实验教师办公室", "实验器材库"],
  office: ["校史博物馆", "辅豫无线电科技博物馆", "党员活动室", "校长办公室", "副校长办公室", "教务处", "政教处", "会议室", "档案室", "广播室"],
  library: ["图书馆阅览室", "尚书房", "青枫大讲堂", "电子阅览室", "书库", "采编室", "自习室", "教师阅览室"],
  runxin: ["教师办公室", "数学教研室", "语文教研室", "英语教研室", "理综教研室", "文综教研室", "档案室", "值班室", "社团活动室", "家长接待室"],
  qinzhi: ["总务处", "维修室", "器材室", "仓库", "安全办公室", "保洁工具间"],
  zhuoran: ["学生食堂", "餐厅二层", "宿舍管理室", "宿管值班室", "自习室", "洗衣房", "开水间", "医务室", "心理辅导室", "社团活动室"],
  gym: ["篮球馆", "体质测试室", "体育器材室", "运动员休息室", "教练办公室", "看台入口", "更衣室", "医务点"],
  lingyuan: ["值班室", "一年级（1）班", "一年级（2）班", "二年级（1）班", "二年级（2）班", "美术教室", "图书角", "教师办公室"],
  family: ["101室", "102室", "201室", "202室", "301室", "302室", "物业值班室", "公共活动室"],
  teacher: ["教师宿舍101", "教师宿舍102", "教师宿舍201", "教师宿舍202", "教师宿舍301", "教师宿舍302", "公共活动室", "物业值班室", "消防值班室", "储藏室"],
  xinxiang: ["全民健身大厅", "乒乓球区", "羽毛球区", "体质监测室", "器材室", "管理办公室", "休息区", "观众看台"],
};

const ENTRANCE_SIDES = {
  office: "west", lizhi: "south", tengfei: "north", qizhi: "west", experiment: "west",
  library: "west", runxin: "west", qinzhi: "east", zhuoran: "west", gym: "west",
  "xinxiang-gymnasium": "west",
};

export const FLOOR_EVIDENCE = Object.freeze({
  office: { floors: 5, status: "实拍核对", note: "公开校史实拍可见五层主体及西侧圆柱塔楼" },
  lizhi: { floors: 5, status: "实拍核对", note: "公开航拍与实拍可见五层教学楼层" },
  tengfei: { floors: 4, status: "实拍核对", note: "公开实拍可见四层主体" },
  qizhi: { floors: 5, status: "实拍核对", note: "公开实拍可见五层主体，完整制作全部五层" },
  experiment: { floors: 4, status: "实拍核对", note: "公开实拍可见四层实验楼" },
  library: { floors: 3, status: "实拍核对", note: "公开实拍可见三层图书馆" },
  runxin: { floors: 7, status: "实拍核对", note: "公开实拍可见七层临街综合楼" },
  qinzhi: { floors: 2, status: "实拍核对", note: "公开实拍可见两层勤志楼及坡屋顶" },
  zhuoran: { floors: 6, status: "实拍核对", note: "公开实拍可见六层卓然楼" },
  gym: { floors: 3, status: "实拍核对", note: "公开实拍可见三层校园体育馆" },
  teacher_apt: { floors: 6, status: "待核实", note: "总平图与航拍暂按六层，公开资料未确认内部楼层结构" },
  family5: { floors: 6, status: "待核实", note: "总平图与航拍暂按六层，公开资料未确认内部楼层结构" },
  family4: { floors: 6, status: "待核实", note: "总平图与航拍暂按六层，公开资料未确认内部楼层结构" },
  family1: { floors: 6, status: "待核实", note: "总平图与航拍暂按六层，公开资料未确认内部楼层结构" },
  family2: { floors: 6, status: "待核实", note: "总平图与航拍暂按六层，公开资料未确认内部楼层结构" },
  family3: { floors: 6, status: "待核实", note: "总平图与航拍暂按六层，公开资料未确认内部楼层结构" },
  lingyuan: { floors: 3, status: "待核实", note: "邻校建筑按总平图与航拍暂按三层" },
  "xinxiang-gymnasium": { floors: 3, status: "公开资料核对", note: "公开改造资料载明地上三层" },
});

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function roomsFor(building) {
  const id = building.id;
  let list;
  if (ROOM_NAMES[id]) list = ROOM_NAMES[id];
  else if (id.startsWith("family")) list = ROOM_NAMES.family;
  else if (id === "teacher_apt") list = ROOM_NAMES.teacher;
  else if (id === "lingyuan") list = ROOM_NAMES.lingyuan;
  else if (id === "xinxiang-gymnasium") list = ROOM_NAMES.xinxiang;
  else list = ["公共教室", "教师办公室", "活动室", "资料室", "值班室", "器材室", "自习室", "会议室"];
  return list.map((room) => (typeof room === "string" ? { name: room } : { ...room }));
}

function roomKind(building, room) {
  if (room.highlight || /班$/.test(room.name)) return "classroom";
  if (/实验室|准备室|仪器室|器材库/.test(room.name)) return "lab";
  if (building.id === "library" || /图书馆|阅览室|书房|书库|图书角/.test(room.name)) return "library";
  if (building.id === "gym" || building.id === "xinxiang-gymnasium") return "gym";
  if (building.id.startsWith("family") || building.id === "teacher_apt" || /宿舍|101室|102室|物业/.test(room.name)) return "residential";
  return "office";
}

function partitionRooms(specs, floorCount, maxPerFloor = Infinity) {
  const result = Array.from({ length: floorCount }, () => []);
  const base = Math.floor(specs.length / floorCount);
  let remainder = specs.length % floorCount;
  let cursor = 0;
  for (let floor = 0; floor < floorCount; floor++) {
    const count = Math.min(maxPerFloor, Math.max(1, base + (remainder > 0 ? 1 : 0)));
    if (remainder > 0) remainder--;
    for (let i = 0; i < count && cursor < specs.length; i++) result[floor].push(specs[cursor++]);
    if (!result[floor].length) result[floor].push({ name: `${floor + 1}层公共空间` });
  }
  // 短楼可用开间有限：超出的功能室名称不再挤入最后一层（保留每间 ≥3.6 m 开间）。
  while (cursor < specs.length && result[floorCount - 1].length < maxPerFloor) result[floorCount - 1].push(specs[cursor++]);
  return result;
}

class BatchBuilder {
  constructor() { this.batches = new Map(); }
  addBox(material, x, y, z, w, h, d, rotY = 0) {
    const key = material.uuid;
    let batch = this.batches.get(key);
    if (!batch) { batch = { material, items: [] }; this.batches.set(key, batch); }
    batch.items.push({ x, y, z, w, h, d, rotY });
  }
  flush(root) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3(), mat = new THREE.Matrix4();
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (const batch of this.batches.values()) {
      const mesh = new THREE.InstancedMesh(geo, batch.material, batch.items.length);
      batch.items.forEach((it, i) => {
        pos.set(it.x, it.y, it.z); quat.setFromAxisAngle(yAxis, it.rotY); scale.set(it.w, it.h, it.d);
        mat.compose(pos, quat, scale); mesh.setMatrixAt(i, mat);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    this.batches.clear();
  }
}

function labelTexture(text, sub = "", { bg = "#123f33", fg = "#fff6de", accent = "#f0b64c", size = 64, width = 1024, height = 256 } = {}) {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const g = canvas.getContext("2d");
  g.fillStyle = bg; g.fillRect(0, 0, width, height);
  g.strokeStyle = accent; g.lineWidth = Math.max(4, height * 0.035); g.strokeRect(10, 10, width - 20, height - 20);
  g.fillStyle = accent; g.beginPath(); g.arc(height * 0.3, height * 0.5, height * 0.1, 0, TAU); g.fill();
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `900 ${size}px "Microsoft YaHei",sans-serif`;
  g.fillText(text, width / 2 + height * 0.07, sub ? height * 0.43 : height * 0.52);
  if (sub) {
    g.font = `700 ${Math.round(size * 0.32)}px "Microsoft YaHei",sans-serif`;
    g.fillStyle = "rgba(255,246,218,.76)";
    g.fillText(sub, width / 2 + height * 0.08, height * 0.77);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function blackboardTexture(room, buildingName, floor) {
  const canvas = document.createElement("canvas"); canvas.width = 1024; canvas.height = 320;
  const g = canvas.getContext("2d");
  g.fillStyle = "#173e35"; g.fillRect(0, 0, 1024, 320);
  g.strokeStyle = "#9b7046"; g.lineWidth = 18; g.strokeRect(9, 9, 1006, 302);
  g.fillStyle = room.highlight ? "#ffd46e" : "#fff4d8"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = '900 72px "Microsoft YaHei",sans-serif'; g.fillText(room.name, 512, 116);
  g.font = '700 30px "Microsoft YaHei",sans-serif'; g.fillStyle = "rgba(255,245,211,.82)";
  g.fillText(room.note || `${floor + 1}F · 明礼 · 竞仁 · 乐学 · 尚美`, 512, 190);
  g.font = '700 24px "Microsoft YaHei",sans-serif'; g.fillStyle = "rgba(255,245,211,.6)";
  g.fillText(`新乡市第二中学 · ${buildingName} · ${floor + 1}层`, 512, 258);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function windowTexture() {
  const canvas = document.createElement("canvas"); canvas.width = 256; canvas.height = 256;
  const g = canvas.getContext("2d");
  const gradient = g.createLinearGradient(0, 0, 256, 256);
  gradient.addColorStop(0, "#8fc8e1"); gradient.addColorStop(0.48, "#d7edf3"); gradient.addColorStop(0.52, "#9bc9db"); gradient.addColorStop(1, "#69a9c3");
  g.fillStyle = gradient; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(38,77,87,.25)"; g.fillRect(0, 112, 256, 7); g.fillRect(123, 0, 8, 256);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function orientationForSide(side) {
  if (side === "east") return Math.PI;
  if (side === "north") return -Math.PI / 2;
  if (side === "south") return Math.PI / 2;
  return 0;
}

function describeBuilding(door) {
  const b = door.building;
  const side = ENTRANCE_SIDES[b.id] || "west";
  const rot = orientationForSide(side);
  const eastWest = side === "west" || side === "east";
  const L = eastWest ? b.w : b.d;
  const W = eastWest ? b.d : b.w;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  const toWorld = (lx, lz) => ({ x: b.x + cos * lx + sin * lz, z: b.z - sin * lx + cos * lz });
  const toLocal = (wx, wz) => {
    const dx = wx - b.x, dz = wz - b.z;
    return { x: cos * dx - sin * dz, z: sin * dx + cos * dz };
  };
  const evidence = FLOOR_EVIDENCE[b.id] || { floors: b.levels || 3, status: "待核实", note: "公开资料未确认，不得据此认定为实测楼层" };
  const entrance = toWorld(-L / 2, 0);
  const outside = toWorld(-L / 2 - 1.75, 0);
  return {
    door, b, side, rot, cos, sin, L, W, toWorld, toLocal,
    floors: evidence.floors, evidence,
    entrance: { ...entrance, lz: 0 }, outside,
    xStart: -L / 2, xEnd: L / 2,
  };
}

export class CampusAccess {
  constructor(scene, world, options = {}) {
    this.scene = scene;
    this.world = world;
    this.onTeleport = options.onTeleport || (() => {});
    this.onNotify = options.onNotify || (() => {});
    this.inside = false;
    this.currentBuilding = null;
    this.currentFloor = 0;
    this.currentInterior = null;
    this.anchorPos = null;
    this.exteriorDoors = [];
    this.interiorDoors = [];
    this.interiorColliders = [];
    this.animated = [];
    this.interiorOwnedMaterials = [];
    this.exteriorOwnedMaterials = [];
    this.exteriorRoot = new THREE.Group(); this.exteriorRoot.name = "campus-walk-in-entrances"; scene.add(this.exteriorRoot);
    this.interiorRoot = new THREE.Group(); this.interiorRoot.name = "active-walk-in-interior"; scene.add(this.interiorRoot);
    this.materials = this.makeSharedMaterials();
    this.buildExteriorEntrances();
  }

  makeSharedMaterials() {
    return {
      corridorFloor: new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.82 }),
      roomFloor: new THREE.MeshStandardMaterial({ color: 0xc7a97d, roughness: 0.86 }),
      roomFloorAlt: new THREE.MeshStandardMaterial({ color: 0xbfc5bd, roughness: 0.88 }),
      wall: new THREE.MeshStandardMaterial({ color: 0xf0eadf, roughness: 0.86 }),
      wallAccent: new THREE.MeshStandardMaterial({ color: 0xb55c48, roughness: 0.78 }),
      ceiling: new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.88 }),
      trim: new THREE.MeshStandardMaterial({ color: 0x7b503c, roughness: 0.68 }),
      door: new THREE.MeshStandardMaterial({ color: 0x895c42, roughness: 0.62 }),
      doorAccent: new THREE.MeshStandardMaterial({ color: 0xb74c35, roughness: 0.62 }),
      desk: new THREE.MeshStandardMaterial({ color: 0xbe9a69, roughness: 0.72 }),
      deskTop: new THREE.MeshStandardMaterial({ color: 0xd6ba8b, roughness: 0.7 }),
      chair: new THREE.MeshStandardMaterial({ color: 0x496e67, roughness: 0.72 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x31453f, roughness: 0.55, metalness: 0.4 }),
      lightPanel: new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffd998, emissiveIntensity: 0.9, roughness: 0.5 }),
      stair: new THREE.MeshStandardMaterial({ color: 0xc7c1b4, roughness: 0.84 }),
      rail: new THREE.MeshStandardMaterial({ color: 0x455952, roughness: 0.5, metalness: 0.4 }),
      bed: new THREE.MeshStandardMaterial({ color: 0xc7d9d4, roughness: 0.86 }),
      shelf: new THREE.MeshStandardMaterial({ color: 0x8d6448, roughness: 0.78 }),
    };
  }

  buildExteriorEntrances() {
    const accessible = new Set([...SCENE_DATA.buildings.filter((b) => b.id !== "lingyuan").map((b) => b.id), "xinxiang-gymnasium"]);
    for (const b of this.world.mapBuildings) {
      if (!accessible.has(b.id)) continue;
      const side = ENTRANCE_SIDES[b.id] || "west";
      const eastWest = side === "west" || side === "east";
      const L = eastWest ? b.w : b.d;
      const entrance = side === "west" ? { x: b.x - L / 2, z: b.z }
        : side === "east" ? { x: b.x + L / 2, z: b.z }
        : side === "north" ? { x: b.x, z: b.z - L / 2 }
        : { x: b.x, z: b.z + L / 2 };
      const dir = side === "west" ? { x: -1, z: 0, rot: -Math.PI / 2, yaw: Math.PI / 2 }
        : side === "east" ? { x: 1, z: 0, rot: Math.PI / 2, yaw: -Math.PI / 2 }
        : side === "north" ? { x: 0, z: -1, rot: Math.PI, yaw: 0 }
        : { x: 0, z: 1, rot: 0, yaw: Math.PI };
      const group = new THREE.Group(); group.position.set(entrance.x, 0, entrance.z); group.rotation.y = dir.rot;
      const width = SCHOOL_DIMENSIONS.exteriorDoorWidth;
      const height = SCHOOL_DIMENSIONS.exteriorDoorHeight;
      for (const px of [-width / 2 - 0.09, width / 2 + 0.09]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, height + 0.3, 0.34), this.materials.wallAccent);
        post.position.set(px, (height + 0.3) / 2, 0); group.add(post);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.18, 0.36), this.materials.wallAccent);
      top.position.set(0, height + 0.31, 0); group.add(top);
      const evidence = FLOOR_EVIDENCE[b.id] || { floors: b.levels || 3, status: "待核实" };
      const texture = labelTexture(b.name, `${evidence.floors} 层 · ${evidence.status} · 步行入口`, { bg: "#173f35", fg: "#fff5d8", accent: evidence.status === "待核实" ? "#ffaaa2" : "#eeb54c", size: b.name.length > 7 ? 55 : 66 });
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
      this.exteriorOwnedMaterials.push(material);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.0), material); label.position.set(0, height + 1.05, 0.2); group.add(label);
      this.exteriorRoot.add(group);
      this.exteriorDoors.push({
        id: b.id, building: b, group, side, name: b.name,
        x: entrance.x, z: entrance.z,
        extX: entrance.x + dir.x * 1.75, extZ: entrance.z + dir.z * 1.75,
        exitYaw: dir.yaw,
      });
    }
  }

  addInteriorLabel(root, texture, w, h, x, y, z, rotY) {
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.interiorOwnedMaterials.push(material);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z); mesh.rotation.y = rotY; root.add(mesh); return mesh;
  }

  getActiveColliders(player = null) {
    const fixed = this.world.colliders.filter((collider) => !collider.enterable);
    // 楼外：整栋楼体外壳保持实心；楼内：改用当前楼层的墙体/门窗碰撞。
    if (!this.inside || !this.currentInterior) {
      return fixed.concat(this.world.colliders.filter((collider) => collider.enterable));
    }
    const reference = player?.groundY ?? 0;
    const floor = clamp(Math.round(reference / FLOOR_HEIGHT), 0, this.currentInterior.descriptor.floors - 1);
    return fixed.concat(this.interiorColliders.filter(
      (collider) => (collider.floor === "stairs" || collider.floor === floor) && !(collider.door && collider.door.open),
    ));
  }

  getFloorHeight(x, z, referenceY = 0) {
    if (!this.currentInterior) return 0;
    const { descriptor, stair } = this.currentInterior;
    const local = descriptor.toLocal(x, z);
    const floorBase = clamp(Math.round(referenceY / FLOOR_HEIGHT), 0, descriptor.floors - 1) * FLOOR_HEIGHT;
    if (local.x < stair.x0 || local.x > stair.x1 || Math.abs(local.z) > 1.45) return floorBase;
    const candidates = [];
    if (local.x <= stair.xTurn) {
      const t = clamp((local.x - stair.x0) / stair.run, 0, 1);
      if (local.z <= 0) for (let floor = 0; floor < descriptor.floors - 1; floor++) candidates.push(floor * FLOOR_HEIGHT + t * STAIR_HALF_RISE);
      else for (let floor = 0; floor < descriptor.floors - 1; floor++) candidates.push(floor * FLOOR_HEIGHT + FLOOR_HEIGHT - t * STAIR_HALF_RISE);
    } else {
      for (let floor = 0; floor < descriptor.floors - 1; floor++) candidates.push(floor * FLOOR_HEIGHT + STAIR_HALF_RISE);
    }
    let best = null, bestDistance = 1.25;
    for (const candidate of candidates) {
      const distance = Math.abs(candidate - referenceY);
      if (distance < bestDistance) { best = candidate; bestDistance = distance; }
    }
    return best == null ? floorBase : best;
  }

  floorDoorCandidates(player) {
    const reference = player?.groundY ?? 0;
    const floor = clamp(Math.round(reference / FLOOR_HEIGHT), 0, (this.currentInterior?.descriptor.floors || 1) - 1);
    return this.interiorDoors.filter((door) => door.floor === floor);
  }

  getPrompt(player) {
    if (!player || !this.currentInterior || !this.inside) return "";
    let nearest = null, nearestDistance = 2.35;
    for (const door of this.floorDoorCandidates(player)) {
      const distance = Math.hypot(player.x - door.wx, player.z - door.wz);
      if (distance < nearestDistance) { nearestDistance = distance; nearest = door; }
    }
    return nearest ? `按 E ${nearest.open ? "关门" : "开门"} · ${nearest.name}` : "";
  }

  interact(player) {
    if (!player || !this.currentInterior || !this.inside) return false;
    let nearest = null, nearestDistance = 2.35;
    for (const door of this.floorDoorCandidates(player)) {
      const distance = Math.hypot(player.x - door.wx, player.z - door.wz);
      if (distance < nearestDistance) { nearestDistance = distance; nearest = door; }
    }
    if (!nearest) return false;
    nearest.open = !nearest.open;
    nearest.target = nearest.open ? nearest.openAngle : 0;
    if (!nearest.open && Math.hypot(player.x - nearest.wx, player.z - nearest.wz) < 0.95) {
      nearest.open = true; nearest.target = nearest.openAngle;
    }
    this.onNotify(nearest.open ? "doorOpen" : "doorClose", `${nearest.open ? "已打开" : "已关闭"} · ${nearest.name}`);
    return true;
  }

  activateBuilding(door) {
    if (this.currentBuilding?.id === door.id) return;
    this.disposeInterior();
    this.currentBuilding = door;
    this.currentInterior = this.buildInterior(door);
    this.currentFloor = 0;
  }

  enterBuilding(door) {
    this.activateBuilding(door);
    const { descriptor, entryX } = this.currentInterior;
    const world = descriptor.toWorld(entryX, 0);
    this.onTeleport(world.x, world.z, -descriptor.rot - Math.PI / 2);
    this.onNotify("enterBuilding", `步行进入 ${door.name} · 1层`);
  }

  exitBuilding() {
    if (!this.currentBuilding) return;
    const door = this.currentBuilding;
    this.disposeInterior();
    this.currentBuilding = null;
    this.inside = false;
    this.exteriorRoot.visible = true;
    this.onTeleport(door.extX, door.extZ, door.exitYaw);
  }

  reset() {
    this.disposeInterior();
    this.currentBuilding = null;
    this.inside = false;
    this.currentFloor = 0;
    this.exteriorRoot.visible = true;
  }

  disposeInterior() {
    this.interiorRoot.traverse((object) => { if (object.isMesh && object.geometry) object.geometry.dispose(); });
    this.interiorRoot.clear();
    for (const material of this.interiorOwnedMaterials) {
      if (material.map) material.map.dispose();
      material.dispose();
    }
    this.interiorOwnedMaterials.length = 0;
    this.interiorDoors.length = 0;
    this.interiorColliders.length = 0;
    this.animated.length = 0;
    this.currentInterior = null;
    this.inside = false;
  }

  update(dt, player) {
    for (const animation of this.animated) animation.object.rotation.y += (animation.target() - animation.object.rotation.y) * Math.min(1, dt * 10);
    if (!player) return;
    if (!this.currentBuilding) {
      let nearest = null, nearestDistance = 5.5;
      for (const door of this.exteriorDoors) {
        const distance = Math.hypot(player.x - door.extX, player.z - door.extZ);
        if (distance < nearestDistance) { nearestDistance = distance; nearest = door; }
      }
      if (nearest) this.activateBuilding(nearest);
    }
    if (!this.currentInterior) return;
    const descriptor = this.currentInterior.descriptor;
    const local = descriptor.toLocal(player.x, player.z);
    const reference = player.groundY || 0;
    const floor = clamp(Math.round(reference / FLOOR_HEIGHT), 0, descriptor.floors - 1);
    const inFootprint = Math.abs(local.x) <= descriptor.L / 2 && Math.abs(local.z) <= descriptor.W / 2 && reference > -1 && reference < descriptor.floors * FLOOR_HEIGHT + 1;
    const entranceDistance = Math.hypot(player.x - descriptor.outside.x, player.z - descriptor.outside.z);
    // 门洞阈值区：仅覆盖门框内外各一小段，保证穿门瞬间碰撞切换连续；
    // 门外 1.6 m 之外立即恢复室外状态，避免“走出楼门仍是室内模式”造成的室外空窗。
    const entranceView = Math.abs(local.z) <= 2.6 && local.x >= descriptor.xStart - 1.6 && local.x <= descriptor.xStart + 2.2 && reference < 1.3;
    this.currentFloor = floor;
    // 室内状态必须以"室内已生成"为前提：体量内但室内未生成（如贴墙经过）时保持室外模式，
    // 避免出现锚点缺失导致的全隐藏白屏。
    this.inside = this.currentInterior ? (inFootprint || entranceView) : false;
    this.anchorPos = this.currentInterior && this.inside ? { x: player.x, z: player.z } : null;
    this.exteriorRoot.visible = !this.inside;
    if (!inFootprint && entranceDistance > 8) {
      this.disposeInterior();
      this.currentBuilding = null;
      this.inside = false;
      this.exteriorRoot.visible = true;
    }
  }

  getInteriorAnchor() {
    // 室内可见性保留集锚点：优先跟随玩家实时位置（窗外/门洞视野始终是附近真实校园）。
    if (!this.currentInterior || !this.inside) return null;
    return this.anchorPos || (this.currentBuilding ? { x: this.currentBuilding.x, z: this.currentBuilding.z } : null);
  }

  getInteriorMapData() {
    if (!this.currentInterior || !this.inside) return null;
    const interior = this.currentInterior;
    const rooms = interior.rooms.filter((room) => room.floor === this.currentFloor);
    return {
      name: interior.descriptor.b.name,
      floor: this.currentFloor + 1,
      floors: interior.descriptor.floors,
      evidence: interior.descriptor.evidence,
      xStart: interior.xStart, xEnd: interior.xEnd, width: interior.descriptor.W,
      rooms: rooms.map((room) => ({
        x: room.x + room.width / 2, z: room.z + (room.z1 - room.z0) / 2,
        width: room.width, depth: Math.abs(room.z1 - room.z0),
        name: room.spec.name, highlight: !!room.spec.highlight,
      })),
      stair: { x0: interior.stair.x0, x1: interior.stair.x1 },
      exitX: interior.xStart, corridorHalf: CORRIDOR_HALF,
    };
  }

  buildInterior(door) {
    const descriptor = describeBuilding(door);
    const { L, W } = descriptor;
    const floors = descriptor.floors;
    const group = new THREE.Group();
    group.position.set(descriptor.b.x, 0, descriptor.b.z);
    group.rotation.y = descriptor.rot;
    this.interiorRoot.add(group);
    const mats = this.materials;
    const batch = new BatchBuilder();
    const colliders = [];
    const rooms = [];
    const doorRecords = [];
    const xStart = -L / 2, xEnd = L / 2;
    const stairX1 = xEnd - 0.18;
    const stairXTurn = stairX1 - STAIR_LANDING;
    const stairX0 = stairXTurn - STAIR_FLIGHT_RUN;
    const roomStart = xStart + 1.9;
    const usable = Math.max(4, stairX0 - roomStart);
    const stair = { x0: stairX0, xTurn: stairXTurn, x1: stairX1, run: STAIR_FLIGHT_RUN };

    const worldBox = (lx, lz, w, d) => {
      const world = descriptor.toWorld(lx, lz);
      const swapped = Math.abs(descriptor.sin) > 0.5;
      return { x: world.x, z: world.z, w: swapped ? d : w, d: swapped ? w : d };
    };
    const addCollider = (lx, lz, w, d, floor, name = "室内墙体", doorRef = null, y0 = 0, h = CLEAR_HEIGHT) => {
      const box = worldBox(lx, lz, w, d);
      colliders.push({ type: "box", ...box, y0, h, name, floor, door: doorRef, context: true });
    };
    const addBox = (material, x, y, z, w, h, d, rotY = 0) => batch.addBox(material, x, y, z, w, h, d, rotY);

    const specsByFloor = partitionRooms(roomsFor(descriptor.b), floors, Math.max(2, Math.floor(usable / 3.6) * 2));
    const doorWindowMaterial = new THREE.MeshBasicMaterial({ map: windowTexture(), toneMapped: false });
    this.interiorOwnedMaterials.push(doorWindowMaterial);

    for (let floor = 0; floor < floors; floor++) {
      const baseY = floor * FLOOR_HEIGHT;
      const wallH = CLEAR_HEIGHT;
      const addWallX = (x0, x1, z, mat = mats.wall, name = "走廊墙体") => {
        const width = x1 - x0; if (width <= 0.02) return;
        addBox(mat, (x0 + x1) / 2, baseY + wallH / 2, z, width, wallH, 0.2);
        addCollider((x0 + x1) / 2, z, width, 0.2, floor, name, null, baseY, wallH);
        // 踢脚线：沿墙脚 0.12 m 高深色饰条
        addBox(mats.trim, (x0 + x1) / 2, baseY + 0.06, z + (z < 0 ? 0.12 : -0.12), width, 0.12, 0.035);
      };
      const addWallZ = (x, z0, z1, mat = mats.wall, name = "房间隔墙") => {
        const depth = z1 - z0; if (depth <= 0.02) return;
        addBox(mat, x, baseY + wallH / 2, (z0 + z1) / 2, 0.2, wallH, depth);
        addCollider(x, (z0 + z1) / 2, 0.2, depth, floor, name, null, baseY, wallH);
      };

      const slabWidth = stairX0 - xStart;
      addBox(mats.corridorFloor, xStart + slabWidth / 2, baseY - 0.04, 0, slabWidth, 0.16, W + 0.2);
      addBox(mats.ceiling, xStart + slabWidth / 2, baseY + wallH + 0.09, 0, slabWidth, 0.18, W + 0.18);

      if (floor === 0) {
        const halfDoor = SCHOOL_DIMENSIONS.exteriorDoorWidth / 2;
        addWallZ(xStart, -W / 2, -halfDoor, mats.wall, "入口墙");
        addWallZ(xStart, halfDoor, W / 2, mats.wall, "入口墙");
        addBox(mats.wallAccent, xStart + 0.03, baseY + 2.49, 0, 0.22, 0.18, SCHOOL_DIMENSIONS.exteriorDoorWidth + 0.36);
      } else addWallZ(xStart, -W / 2, W / 2, mats.wall, "外墙");
      addWallZ(xEnd, -W / 2, W / 2, mats.wall, "外墙");
      addWallX(xStart, xEnd, -W / 2, mats.wall, "外墙");
      addWallX(xStart, xEnd, W / 2, mats.wall, "外墙");

      addWallX(xStart, roomStart, -CORRIDOR_HALF, mats.wall, "入口门厅墙");
      addWallX(xStart, roomStart, CORRIDOR_HALF, mats.wall, "入口门厅墙");
      addWallX(stairX0, xEnd, -CORRIDOR_HALF, mats.wall, "楼梯间墙");
      addWallX(stairX0, xEnd, CORRIDOR_HALF, mats.wall, "楼梯间墙");

      const floorSpecs = specsByFloor[floor];
      const northCount = Math.ceil(floorSpecs.length / 2);
      const southCount = floorSpecs.length - northCount;
      const buildSide = (side, count, startIndex) => {
        if (!count) return;
        const roomWidth = usable / Math.max(northCount, southCount);
        const zInner = side * CORRIDOR_HALF;
        const zOuter = side * W / 2;
        const wallZ = side * CORRIDOR_HALF;
        for (let i = 0; i < count; i++) {
          const spec = floorSpecs[startIndex + i];
          const x0 = roomStart + i * roomWidth;
          const x1 = x0 + roomWidth;
          const cx = (x0 + x1) / 2, rw = x1 - x0, doorX = cx, gap = ROOM_DOOR_HALF;
          const kind = roomKind(descriptor.b, spec);
          addWallX(x0, doorX - gap, wallZ);
          addWallX(doorX + gap, x1, wallZ);
          addWallZ(x0, Math.min(zInner, zOuter), Math.max(zInner, zOuter));
          if (i === count - 1) addWallZ(x1, Math.min(zInner, zOuter), Math.max(zInner, zOuter));
          for (const dx of [-gap - 0.06, gap + 0.06]) addBox(mats.trim, doorX + dx, baseY + ROOM_DOOR_HEIGHT / 2 + 0.02, wallZ, 0.1, ROOM_DOOR_HEIGHT + 0.04, 0.25);
          addBox(mats.trim, doorX, baseY + ROOM_DOOR_HEIGHT + 0.09, wallZ, 1.3, 0.14, 0.25);

          const pivot = new THREE.Group(); pivot.position.set(doorX - gap, baseY, wallZ); group.add(pivot);
          const panel = new THREE.Mesh(new THREE.BoxGeometry(gap * 2, ROOM_DOOR_HEIGHT, 0.085), spec.highlight ? mats.doorAccent : mats.door);
          panel.position.set(gap, ROOM_DOOR_HEIGHT / 2, 0); pivot.add(panel);
          const inset = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.018), mats.darkMetal);
          inset.position.set(gap, 1.38, side < 0 ? 0.052 : -0.052); pivot.add(inset);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.05), mats.darkMetal);
          handle.position.set(gap * 2 - 0.16, 1.02, side < 0 ? 0.075 : -0.075); pivot.add(handle);
          const worldDoor = descriptor.toWorld(doorX, wallZ);
          const doorRecord = {
            name: spec.name, floor, x: doorX, z: wallZ, wx: worldDoor.x, wz: worldDoor.z,
            open: false, openAngle: side < 0 ? Math.PI / 2 : -Math.PI / 2, target: 0, pivot,
          };
          const doorBox = worldBox(doorX, wallZ, gap * 2, 0.16);
          const doorCollider = { type: "box", ...doorBox, y0: baseY, h: ROOM_DOOR_HEIGHT, name: `${spec.name}门`, floor, door: doorRecord, context: true };
          doorRecord.collider = doorCollider;
          colliders.push(doorCollider); doorRecords.push(doorRecord);
          this.animated.push({ object: pivot, target: () => doorRecord.target });

          const label = labelTexture(spec.name, spec.note || `${floor + 1}F · ${spec.highlight ? "新乡市第二中学 2026届" : "教室 / 功能室"}`, {
            bg: spec.highlight ? "#7a2d1f" : "#143f34", fg: "#fff6df",
            accent: spec.highlight ? "#ffd062" : "#eab34a",
            size: spec.name.length > 9 ? 50 : spec.name.length > 6 ? 59 : 70,
          });
          this.addInteriorLabel(group, label, Math.min(rw - 0.3, 3.0), 0.7, doorX, baseY + 2.88, wallZ + (side < 0 ? 0.13 : -0.13), side < 0 ? 0 : Math.PI);

          const roomDepth = Math.abs(zOuter - zInner);
          const zRoom = (zInner + zOuter) / 2;
          addBox(kind === "classroom" || kind === "lab" ? mats.roomFloor : mats.roomFloorAlt, cx, baseY + 0.025, zRoom, rw - 0.2, 0.05, roomDepth - 0.2);
          const winW = Math.min(rw * 0.32, 2.4), winH = SCHOOL_DIMENSIONS.windowHeight;
          const winY = baseY + SCHOOL_DIMENSIONS.windowSill + winH / 2;
          const zWin = side * W / 2 - side * 0.13;
          // 黑板与窗同在外墙：错位布置，窄房间自动分列两端，禁止相互穿插
          const winHalf = winW / 2;
          const boardW = Math.min(rw * 0.4, 3.7), boardHalf = boardW / 2;
          const wallMargin = 0.35;
          let winX = clamp(cx + rw * 0.24, x0 + winHalf + wallMargin, x1 - winHalf - wallMargin);
          let boardX = clamp(cx - rw * 0.22, x0 + boardHalf + wallMargin, x1 - boardHalf - wallMargin);
          if (Math.abs(winX - boardX) < boardHalf + winHalf + 0.4) {
            boardX = x0 + boardHalf + wallMargin;
            winX = x1 - winHalf - wallMargin;
            if (winX - winHalf < boardX + boardHalf + 0.15) winX = Math.min(x1 - winHalf, boardX + boardHalf + winHalf + 0.15);
          }
          const windowMesh = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), doorWindowMaterial);
          windowMesh.position.set(winX, winY, zWin); windowMesh.rotation.y = side < 0 ? 0 : Math.PI; group.add(windowMesh);
          // 内窗窗框：中梃与横梃，跟随窗玻璃平面
          const frameT = 0.06, zFrame = zWin + (side < 0 ? 0.012 : -0.012);
          addBox(mats.trim, winX, winY, zFrame, frameT, winH, 0.05);
          addBox(mats.trim, winX - winW / 2 + frameT / 2, winY, zFrame, frameT, winH, 0.05);
          addBox(mats.trim, winX + winW / 2 - frameT / 2, winY, zFrame, frameT, winH, 0.05);
          addBox(mats.trim, winX, winY + winH / 2 - frameT / 2, zFrame, winW, frameT, 0.05);
          addBox(mats.trim, winX, winY - winH / 2 + frameT / 2, zFrame, winW, frameT, 0.05);
          addBox(mats.trim, winX, baseY + SCHOOL_DIMENSIONS.windowSill + 0.03, zFrame, winW + 0.16, 0.07, 0.14);
          const board = blackboardTexture(spec, descriptor.b.name, floor);
          this.addInteriorLabel(group, board, boardW, 1.16, boardX, baseY + 1.78, side * W / 2 - side * 0.17, side < 0 ? 0 : Math.PI);
          this.furnishRoom(batch, mats, kind, cx, zRoom, rw, roomDepth, side, spec, baseY);
          rooms.push({ spec, floor, x: x0, width: rw, z: zOuter, z0: zOuter, z1: zInner, kind });
        }
        const sideEnd = roomStart + roomWidth * count;
        if (sideEnd < stairX0 - 0.02) addWallX(sideEnd, stairX0, wallZ, mats.wall, "走廊端墙");
      };
      buildSide(-1, northCount, 0);
      buildSide(1, southCount, northCount);

      for (let x = roomStart + 1.8; x < stairX0 - 1; x += 4.7) addBox(mats.lightPanel, x, baseY + wallH - 0.025, 0, 2.1, 0.06, 0.34);
      if (floor === 0) {
        const exitTexture = labelTexture(`出口 · ${descriptor.b.name}`, "沿门厅返回校园", { bg: "#7a2d1f", fg: "#fff4d8", accent: "#ffd163", size: 62 });
        const exitLabel = this.addInteriorLabel(group, exitTexture, 3.1, 0.78, xStart + 0.16, 2.95, 0, -Math.PI / 2);
        exitLabel.material.side = THREE.FrontSide;
      }
    }

    const flightSteps = STAIR_STEPS_PER_FLIGHT;
    const stepRise = STAIR_RISE;
    const stepRun = STAIR_FLIGHT_RUN / flightSteps;
    for (let lowerFloor = 0; lowerFloor < floors - 1; lowerFloor++) {
      const baseY = lowerFloor * FLOOR_HEIGHT;
      for (let i = 0; i < flightSteps; i++) {
        const topA = (i + 1) * stepRise;
        addBox(mats.stair, stairX0 + (i + 0.5) * stepRun, baseY + topA / 2, -0.72, stepRun + 0.012, topA, 1.34);
        const topB = STAIR_HALF_RISE + (i + 1) * stepRise;
        addBox(mats.stair, stairXTurn - (i + 0.5) * stepRun, baseY + topB / 2, 0.72, stepRun + 0.012, topB, 1.34);
      }
      addBox(mats.stair, (stairXTurn + stairX1) / 2, baseY + STAIR_HALF_RISE - 0.09, 0, STAIR_LANDING + 0.12, 0.18, 2.7);
      // 平台前缘封板（贴合平台迎水面）+ 支撑柱直达板底，消除原悬空块与脱空缝。
      addBox(mats.stair, stairXTurn, baseY + STAIR_HALF_RISE - 0.09, 0, 0.22, 0.42, 2.7);
      addBox(mats.stair, stairXTurn + STAIR_LANDING / 2, (STAIR_HALF_RISE + 0.09) / 2, 0, 0.26, STAIR_HALF_RISE + 0.09, 0.26);
      // 楼梯下净空封护：只加在 0 层——其下方是可行走地坪，需挡住"从走廊东端钻到平台下方"的路线；
      // k≥1 的平台下方是楼梯井通高空间（无楼板、无立足面），且恰好套住上下行者的头部包络，
      // 任何此类碰撞体都会把下行/上行梯段末端堵死，故一律不设。
      if (lowerFloor === 0) {
        addCollider((stairXTurn + stairX1) / 2, 0, STAIR_LANDING, 2.7, "stairs", "楼梯下净空", null, baseY, STAIR_HALF_RISE - 0.25);
      }
      // 扶手系统：随梯段连续上升 + 两端 0.3 m 水平收口 + 端部立柱，中缝双扶手。
      const railSection = 0.075;
      const addRailSegment = (x0r, y0r, x1r, y1r, z) => {
        const len = Math.hypot(x1r - x0r, y1r - y0r);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, railSection, railSection), mats.rail);
        rail.position.set((x0r + x1r) / 2, (y0r + y1r) / 2, z);
        rail.rotation.z = Math.atan2(y1r - y0r, x1r - x0r);
        rail.castShadow = true; group.add(rail);
      };
      const addRailPost = (x, y, z) => addBox(mats.rail, x, y + STAIR_RAIL / 2, z, 0.065, STAIR_RAIL, 0.065);
      const topA = baseY + STAIR_HALF_RISE;
      const topB = baseY + FLOOR_HEIGHT;
      for (const z of [-1.34, -0.035]) {
        addRailSegment(stairX0 - RAIL_EXT, baseY + STAIR_RAIL, stairX0, baseY + STAIR_RAIL, z);
        addRailSegment(stairX0, baseY + STAIR_RAIL, stairXTurn, topA + STAIR_RAIL, z);
        addRailSegment(stairXTurn, topA + STAIR_RAIL, stairXTurn + RAIL_EXT, topA + STAIR_RAIL, z);
        addRailPost(stairX0 - RAIL_EXT, baseY, z);
        addRailPost(stairXTurn + RAIL_EXT, topA, z);
      }
      for (const z of [1.34, 0.035]) {
        addRailSegment(stairXTurn, topA + STAIR_RAIL, stairXTurn + RAIL_EXT, topA + STAIR_RAIL, z);
        addRailSegment(stairXTurn, topA + STAIR_RAIL, stairX0, topB + STAIR_RAIL, z);
        addRailSegment(stairX0, topB + STAIR_RAIL, stairX0 - RAIL_EXT, topB + STAIR_RAIL, z);
        addRailPost(stairX0 - RAIL_EXT, topB, z);
        addRailPost(stairXTurn + RAIL_EXT, topA, z);
      }
      // 休息平台东缘护栏：上下双横杆 + 端柱，封住平台尽头跌落风险。
      addBox(mats.rail, stairX1, topA + STAIR_RAIL, 0, railSection, railSection, 2.68);
      addBox(mats.rail, stairX1, topA + 0.55, 0, railSection, railSection, 2.68);
      addRailPost(stairX1, topA, 1.34);
      addRailPost(stairX1, topA, -1.34);
      for (let i = 0; i <= flightSteps; i += 3) {
        const x = stairX0 + i * stepRun;
        const yA2 = baseY + i * stepRise;
        const yB2 = baseY + STAIR_HALF_RISE + (flightSteps - i) * stepRise;
        for (const z of [-1.34, -0.035]) addRailPost(x, yA2, z);
        for (const z of [1.34, 0.035]) addRailPost(x, yB2, z);
      }
      addCollider((stairX0 + stairXTurn) / 2, 0, STAIR_FLIGHT_RUN - 0.9, 0.09, "stairs", "楼梯中央栏杆");
      const label = labelTexture(`楼梯间 · ${lowerFloor + 1}F → ${lowerFloor + 2}F`, "U 形双跑 · 每层 24 级 · 层高 3.6 m · 踢面 150 mm / 踏面 280 mm · 平台 1400 mm", { bg: "#173f35", fg: "#fff4d8", accent: "#eeb54c", size: 44 });
      const stairLabel = this.addInteriorLabel(group, label, 4.4, 0.8, stairX0 + 0.12, baseY + 2.75, 0, -Math.PI / 2);
      stairLabel.material.side = THREE.FrontSide; // 背面不再显示镜像文字
    }

    const topCeilingY = (floors - 1) * FLOOR_HEIGHT + CLEAR_HEIGHT + 0.09;
    addBox(mats.ceiling, (stairX0 + xEnd) / 2, topCeilingY, 0, stairX1 - stairX0 + 0.4, 0.18, CORRIDOR_HALF * 2 + 0.4);
    addBox(mats.lightPanel, stairX0 + STAIR_FLIGHT_RUN * 0.5, topCeilingY - 0.12, 0, 2.2, 0.06, 0.45);

    batch.flush(group);
    this.interiorColliders = colliders;
    this.interiorDoors = doorRecords;
    return {
      descriptor, floors, rooms, doors: doorRecords, colliders,
      L, W, xStart, xEnd, stair, entryX: xStart + 2.25,
      entryDoor: door, floorHeight: FLOOR_HEIGHT,
      stairX0, stairX1,
      stairInfo: { x0: stairX0, x1: stairX1, rampEnd: stairXTurn, topHeight: STAIR_HALF_RISE, floorHeight: FLOOR_HEIGHT },
    };
  }

  furnishRoom(batch, mats, kind, cx, cz, rw, depth, side, spec, baseY) {
    const outer = side * (Math.abs(cz) + depth / 2);
    const inner = side * CORRIDOR_HALF;
    const deskMat = mats.desk, top = mats.deskTop, chairMat = mats.chair;
    if (kind === "classroom" || kind === "lab") {
      const gap = kind === "classroom" ? 1.28 : 1.72;
      const cols = Math.max(2, Math.min(kind === "classroom" ? 4 : 3, Math.floor((rw - 1.0) / gap)));
      const rows = Math.max(2, Math.min(3, Math.floor((depth - 2) / 0.95)));
      const rowStart = inner + side * 1.35;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = cx + (c - (cols - 1) / 2) * (kind === "classroom" ? 1.28 : 1.72);
        const z = rowStart + side * r * 0.95, w = kind === "classroom" ? 0.88 : 1.48;
        batch.addBox(deskMat, x, baseY + 0.66, z, w, 0.1, kind === "classroom" ? 0.52 : 0.72);
        batch.addBox(top, x, baseY + 0.75, z, w + 0.04, 0.05, kind === "classroom" ? 0.56 : 0.76);
        batch.addBox(deskMat, x - w * 0.36, baseY + 0.32, z, 0.09, 0.64, kind === "classroom" ? 0.42 : 0.62);
        batch.addBox(deskMat, x + w * 0.36, baseY + 0.32, z, 0.09, 0.64, kind === "classroom" ? 0.42 : 0.62);
        batch.addBox(chairMat, x, baseY + 0.42, z - side * 0.52, 0.48, 0.08, 0.44);
        batch.addBox(chairMat, x, baseY + 0.69, z - side * 0.68, 0.48, 0.52, 0.08);
      }
      // 讲台限宽并钳制在房间内，窄教室不再穿墙
      const podiumW = Math.min(2.3, rw * 0.42);
      const roomX0 = cx - rw / 2, roomX1 = cx + rw / 2;
      const podiumX = clamp(cx + rw * 0.3, roomX0 + podiumW / 2 + 0.3, roomX1 - podiumW / 2 - 0.3);
      batch.addBox(mats.roomFloorAlt, podiumX, baseY + 0.09, outer + side * 0.86, podiumW, 0.18, 1.25);
      batch.addBox(deskMat, podiumX, baseY + 0.62, outer + side * 0.86, Math.min(1.4, podiumW), 0.14, 0.68);
      batch.addBox(top, podiumX, baseY + 0.72, outer + side * 0.86, Math.min(1.46, podiumW), 0.06, 0.74);
    } else if (kind === "library") {
      for (const sx of [-1, 1]) {
        batch.addBox(mats.shelf, cx + sx * rw * 0.28, baseY + 0.96, outer + side * 0.65, rw * 0.36, 1.8, 0.42);
        batch.addBox(top, cx + sx * rw * 0.28, baseY + 0.78, cz, rw * 0.34, 0.12, 0.82);
        batch.addBox(deskMat, cx + sx * rw * 0.28, baseY + 0.36, cz, 0.12, 0.72, 0.68);
      }
    } else if (kind === "gym") {
      batch.addBox(mats.roomFloorAlt, cx, baseY + 0.12, cz, rw - 0.7, 0.04, depth - 0.9);
      for (const sx of [-1, 1]) {
        batch.addBox(mats.wallAccent, cx + sx * rw * 0.32, baseY + 0.24, cz + side * 0.7, 1.35, 0.4, 0.52);
        batch.addBox(mats.wall, cx + sx * rw * 0.22, baseY + 0.24, outer + side * 0.8, 2.2, 0.35, 0.5);
      }
    } else if (kind === "residential") {
      for (const sx of [-1, 1]) {
        batch.addBox(deskMat, cx + sx * rw * 0.25, baseY + 0.28, outer + side * 0.88, 1.22, 0.38, 1.95);
        batch.addBox(mats.bed, cx + sx * rw * 0.25, baseY + 0.52, outer + side * 0.88, 1.12, 0.16, 1.82);
        batch.addBox(mats.shelf, cx + sx * rw * 0.48, baseY + 1.05, cz, 0.46, 2.1, 1.0);
      }
      batch.addBox(deskMat, cx, baseY + 0.66, cz, 1.25, 0.1, 0.7);
      batch.addBox(top, cx, baseY + 0.75, cz, 1.32, 0.05, 0.76);
    } else {
      // 办公/功能室：窄房间自动减少桌位并收紧间距，避免课桌互相穿插或贴穿隔墙
      const deskCount = Math.max(1, Math.min(3, Math.floor((rw - 1.2) / 1.15)));
      const deskSpacing = deskCount > 1 ? Math.min(1.65, (rw - 2.0) / (deskCount - 1)) : 0;
      for (let c = 0; c < deskCount; c++) {
        const x = cx + (c - (deskCount - 1) / 2) * deskSpacing;
        batch.addBox(deskMat, x, baseY + 0.65, outer + side * 1.12, 1.0, 0.1, 0.62);
        batch.addBox(top, x, baseY + 0.73, outer + side * 1.12, 1.06, 0.05, 0.68);
        batch.addBox(chairMat, x, baseY + 0.42, outer + side * 0.35, 0.5, 0.08, 0.46);
        batch.addBox(deskMat, x, baseY + 0.35, outer + side * 1.12, 0.86, 0.64, 0.08);
      }
      batch.addBox(deskMat, cx, baseY + 0.63, cz, Math.min(2.8, rw * 0.48), 0.12, 0.92);
      batch.addBox(top, cx, baseY + 0.72, cz, Math.min(2.9, rw * 0.5), 0.06, 0.98);
    }
  }
}
