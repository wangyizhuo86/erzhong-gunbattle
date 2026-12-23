import * as THREE from "../vendor/three/three.module.js";
import { SCENE_DATA } from "./data/scene-data.js";
import { CONTEXT_BUILDINGS, THIRD_SCHOOL_TRACK, PARK_ZONE } from "./data/context-data.js";
import { SCHOOL_EMBLEM_DATA_URL } from "./data/school-emblem.js";
import { WORLD_BOUNDS, STADIUM_CENTER, NAV_POIS } from "./config.js";
import { MaterialFactory } from "./materials.js";
import { calibratedBuildingHeight, SCHOOL_DIMENSIONS } from "./dimensions.js";

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const boxBatches = new Map();
const RENDER_CELL_SIZE = 210;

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

function box(scene, mat, x, y, z, w, h, d, { cast = false, receive = true, rot = 0, name = "" } = {}) {
  if (!Array.isArray(mat) && mat && mat.isMaterial) {
    const key = `${mat.uuid}|${cast ? 1 : 0}|${receive ? 1 : 0}`;
    let batch = boxBatches.get(key);
    if (!batch) { batch = { mat, cast, receive, items: [] }; boxBatches.set(key, batch); }
    batch.items.push({ x, y, z, w, h, d, rot });
    return { position: { x, y, z }, rotation: { y: rot }, material: mat, castShadow: cast, receiveShadow: receive, batched: true };
  }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rot;
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.name = name;
  scene.add(mesh);
  return mesh;
}

function flushBoxBatches(scene) {
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scale = new THREE.Vector3(), mat4 = new THREE.Matrix4(), yAxis = new THREE.Vector3(0, 1, 0);
  for (const batch of boxBatches.values()) {
    const cells = new Map();
    for (const item of batch.items) {
      const key = `${Math.floor(item.x / RENDER_CELL_SIZE)}:${Math.floor(item.z / RENDER_CELL_SIZE)}`;
      let cell = cells.get(key);
      if (!cell) { cell = []; cells.set(key, cell); }
      cell.push(item);
    }
    for (const items of cells.values()) {
      const inst = new THREE.InstancedMesh(BOX_GEO, batch.mat, items.length);
      items.forEach((it, i) => {
        pos.set(it.x, it.y, it.z); quat.setFromAxisAngle(yAxis, it.rot); scale.set(it.w, it.h, it.d); mat4.compose(pos, quat, scale); inst.setMatrixAt(i, mat4);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = batch.cast; inst.receiveShadow = batch.receive;
      inst.computeBoundingSphere();
      inst.frustumCulled = true;
      inst.userData.spatialChunk = true;
      scene.add(inst);
    }
  }
  boxBatches.clear();
}

function plane(scene, mat, x, y, z, w, d, rot = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = rot;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function shapeGround(scene, points, y, mat) {
  const shape = new THREE.Shape();
  points.forEach((p, i) => i ? shape.lineTo(p.x, -p.z) : shape.moveTo(p.x, -p.z));
  const geo = new THREE.ShapeGeometry(shape);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function createTextSprite(factory, text, sub = "", {
  bg = "rgba(9,43,34,.9)", fg = "#fff6da", accent = "#f4b646",
  size = 64, subSize = 24, height = 2.2, pad = 34, scale = 1,
} = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = 640; canvas.height = 160;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, 640, 160);
  g.fillStyle = bg;
  const w = Math.min(620, Math.max(190, text.length * size + pad * 2));
  const x = (640 - w) / 2;
  g.beginPath();
  const r = 42;
  g.moveTo(x + r, 26); g.lineTo(x + w - r, 26); g.quadraticCurveTo(x + w, 26, x + w, 52); g.lineTo(x + w, 108); g.quadraticCurveTo(x + w, 134, x + w - r, 134); g.lineTo(x + r, 134); g.quadraticCurveTo(x, 134, x, 108); g.lineTo(x, 52); g.quadraticCurveTo(x, 26, x + r, 26); g.closePath(); g.fill();
  g.strokeStyle = accent; g.lineWidth = 5; g.stroke();
  g.fillStyle = accent; g.beginPath(); g.arc(x + 38, 80, 14, 0, TAU); g.fill();
  g.fillStyle = fg; g.font = `900 ${size}px "Microsoft YaHei",sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 320 + (sub ? 10 : 0), sub ? 70 : 80);
  if (sub) { g.font = `700 ${subSize}px "Barlow Condensed","Microsoft YaHei",sans-serif`; g.fillStyle = "rgba(255,245,214,.68)"; g.fillText(sub, 320 + 8, 110); }
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = factory.anisotropy;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
  sprite.scale.set(13 * scale, 3.25 * scale, 1);
  return sprite;
}

function createGableRoof(scene, x, yBase, z, width, depth, rise, mat, { cast = true } = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0); shape.lineTo(width / 2, 0); shape.lineTo(0, rise); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  const roof = new THREE.Mesh(geo, mat);
  roof.position.set(x, yBase, z);
  roof.castShadow = cast; roof.receiveShadow = true;
  scene.add(roof);
  return roof;
}

function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, zi = poly[i].z, xj = poly[j].x, zj = poly[j].z;
    const hit = ((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}

export function buildWorld(scene, renderer) {
  const factory = new MaterialFactory(renderer);
  const colliders = [];
  const mapBuildings = [];
  const landmarks = [];
  const trees = [];
  const roadMeshes = [];

  setupAtmosphere(scene, factory);

  const asphaltMat = new THREE.MeshStandardMaterial({ map: factory.makeAsphalt(), roughness: 0.94, metalness: 0.01 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: factory.makeConcrete(), roughness: 0.9 });
  const urbanMat = new THREE.MeshStandardMaterial({ map: factory.makeUrbanGround(), roughness: 0.96 });
  const grassMat = new THREE.MeshStandardMaterial({ map: factory.makeGrass(), roughness: 0.95 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd5d0c1, roughness: 0.9 });
  const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf7f0de });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xe4b54e });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x243e38, roughness: 0.58, metalness: 0.38 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xee6537, roughness: 0.64, metalness: 0.1 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e4, roughness: 0.7 });
  const redBrickMat = new THREE.MeshStandardMaterial({ color: 0xa95f4e, roughness: 0.86 });
  const blueRoofMat = new THREE.MeshStandardMaterial({ color: 0x527aa0, roughness: 0.42, metalness: 0.36, map: factory.makeRoof("#6b8fb3", "metal") });

  // World base and soft city blocks
  const cx = (WORLD_BOUNDS.minX + WORLD_BOUNDS.maxX) / 2;
  const cz = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2;
  const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 80;
  const worldD = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 80;
  plane(scene, urbanMat, cx, -0.06, cz, worldW, worldD);

  // Campus as it is mapped by OSM, plus the plan-controlled central grounds.
  const campusMat = new THREE.MeshStandardMaterial({ color: 0xaec592, roughness: 0.96 });
  shapeGround(scene, SCENE_DATA.osmCampusOutlineLocal, 0.012, campusMat);
  const grounds = [
    [-32, -64, 104, 94, 0xb8cda0],
    [27, 68, 92, 150, 0xbad09f],
  ];
  for (const [x, z, w, d, color] of grounds) plane(scene, new THREE.MeshStandardMaterial({ color, roughness: 0.97 }), x, 0.02, z, w, d);

  // Roads and sidewalks
  buildRoadNetwork(scene, { factory, asphaltMat, concreteMat, curbMat, whiteLineMat, yellowLineMat, roadMeshes });

  // Approach to main gate from Heping Avenue
  plane(scene, concreteMat, -93.5, 0.036, -39, 82, 11);
  plane(scene, darkMetalMat, -96, 0.042, -39, 72, 0.22);
  for (const zz of [-45.2, -32.8]) {
    plane(scene, curbMat, -95.5, 0.043, zz, 78, 0.65);
  }

  // Campus paths, plazas and landscape surfaces
  buildCampusGrounds(scene, { factory, concreteMat, grassMat, curbMat, orangeMat, blueRoofMat, whiteMat });

  // Sports fields and track
  buildSports(scene, { factory, concreteMat, grassMat, whiteMat, orangeMat, blueRoofMat, darkMetalMat, colliders });

  // Campus hero buildings
  for (const b of SCENE_DATA.buildings) {
    // 作者核对：田径场西侧该体块原型为看台而非楼体，已改由 buildWestGrandstand 建模。
    if (b.id === "lingyuan") continue;
    const info = createCampusBuilding(scene, factory, b, { concreteMat, whiteMat, orangeMat, blueRoofMat, redBrickMat, darkMetalMat });
    const boxCol = {
      type: "box", id: b.id, name: b.name, x: info.cx, z: info.cz, w: info.w, d: info.d, h: info.height || 18,
      source: b.source, confidence: b.confidence, interior: false, enterable: true,
    };
    colliders.push(boxCol);
    mapBuildings.push({ ...boxCol, color: info.mapColor, detailed: true, levels: b.levels });
  }

  // Campus perimeter (OSM boundary), leaving the approach/gate frontage open.
  buildCampusEnclosure(scene, { whiteMat, darkMetalMat, redBrickMat, orangeMat, colliders, factory });

  // Public Xinxiang Gymnasium, south-west of campus across Zhongyuan Road.
  {
    const feature = SCENE_DATA.osmFeatures.find((item) => item.id === 706215810);
    const xs = feature.polygonLocal.map((point) => point.x), zs = feature.polygonLocal.map((point) => point.z);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    buildXinxiangGymnasium(scene, { factory, concreteMat, whiteMat, darkMetalMat, orangeMat, redBrickMat, blueRoofMat, colliders, mapBuildings, landmarks });
  }

  // Third Middle School and its blue track, visible to the south-east.
  buildThirdSchool(scene, { factory, concreteMat, whiteMat, darkMetalMat, colliders, mapBuildings, landmarks });

  // Adjacent context rows (satellite-guided LOD1 massing).
  for (const c of CONTEXT_BUILDINGS) {
    const h = c.h || 18;
    const mats = factory.makeBuildingMaterials(c, { generic: true });
    const width = c.w, depth = c.d;
    box(scene, mats[0], c.x, h / 2 + 0.3, c.z, width, h, depth, { cast: true, receive: true, name: c.id });
    box(scene, mats[2], c.x, h + 0.36, c.z, width + 0.24, 0.48, depth + 0.24, { cast: false });
    addRoofClutter(scene, c.x, h + 0.36, c.z, width, depth, 2, factory, darkMetalMat);
    const col = { type: "box", id: c.id, name: c.name, x: c.x, z: c.z, w: width, d: depth, h, source: c.source, confidence: c.confidence, context: true };
    colliders.push(col);
    mapBuildings.push({ ...col, color: c.color || "#b9aa96", detailed: false, levels: Math.round(h / 3.3) });
  }

  // Park south of the public gymnasium
  buildPark(scene, { factory, grassMat, concreteMat, trees });

  // Trees, street furniture, lamps and small landmarks
  collectTrees(trees, mapBuildings);
  createInstancedTrees(scene, trees, factory);
  buildProps(scene, { factory, darkMetalMat, orangeMat, whiteMat, concreteMat, colliders });
  createHeroQingfengTree(scene, factory, 29.8, -34.8, colliders);
  flushBoxBatches(scene);

  // Pedestrian wayfinding labels above major points
  addWorldLabels(scene, factory, landmarks);
  const exteriorRoots = scene.children.filter((object) => !object.isLight && !object.userData?.preserveDuringInterior);

  return {
    factory,
    colliders,
    mapBuildings,
    landmarks,
    roadMeshes,
    campusPolygon: SCENE_DATA.osmCampusOutlineLocal,
    exteriorRoots,
  };
}

function setupAtmosphere(scene, factory) {
  scene.fog = new THREE.Fog(0xb7d0c9, 115, 440);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(620, 32, 18),
    new THREE.MeshBasicMaterial({ map: factory.makeSkyTexture(), side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  sky.position.set(0, 10, 120);
  sky.userData.preserveDuringInterior = true;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xe1f0ff, 0x7f826d, 1.18);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b7, 2.45);
  sun.position.set(-95, 170, 75);
  sun.target.position.set(10, 0, 70);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -215;
  sun.shadow.camera.right = 215;
  sun.shadow.camera.top = 230;
  sun.shadow.camera.bottom = -230;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 430;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.055;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0x9fcedd, 0.38);
  fill.position.set(130, 70, -110);
  scene.add(fill);
}

function buildRoadNetwork(scene, { factory, asphaltMat, concreteMat, curbMat, whiteLineMat, yellowLineMat, roadMeshes }) {
  const minZ = WORLD_BOUNDS.minZ - 30, maxZ = WORLD_BOUNDS.maxZ + 30;
  const minX = WORLD_BOUNDS.minX - 30, maxX = WORLD_BOUNDS.maxX + 30;
  const hepingX = -148.5, crossZ = 202.4;

  // Heping Avenue carriageway and sidewalks
  roadMeshes.push(plane(scene, asphaltMat, hepingX, 0.032, (minZ + maxZ) / 2, 24, maxZ - minZ));
  plane(scene, concreteMat, hepingX - 14.8, 0.043, (minZ + maxZ) / 2, 5.6, maxZ - minZ);
  plane(scene, concreteMat, hepingX + 14.8, 0.043, (minZ + maxZ) / 2, 5.6, maxZ - minZ);
  for (const x of [-160.9, -136.1]) plane(scene, curbMat, x, 0.058, (minZ + maxZ) / 2, 0.42, maxZ - minZ);

  // Zhongyuan Road carriageway and sidewalks (OSM runs essentially east-west at z≈202.4)
  roadMeshes.push(plane(scene, asphaltMat, (minX + maxX) / 2, 0.034, crossZ, maxX - minX, 16));
  plane(scene, concreteMat, (minX + maxX) / 2, 0.044, crossZ - 10.7, maxX - minX, 5.2);
  plane(scene, concreteMat, (minX + maxX) / 2, 0.044, crossZ + 10.7, maxX - minX, 5.2);
  for (const z of [crossZ - 8.15, crossZ + 8.15]) plane(scene, curbMat, (minX + maxX) / 2, 0.058, z, maxX - minX, 0.4);

  // Center lines: Heping median pair and dashed lane lines
  for (const x of [-149.25, -147.75]) plane(scene, yellowLineMat, x, 0.065, (minZ + maxZ) / 2, 0.16, maxZ - minZ - 28);
  addDashes(scene, whiteLineMat, hepingX - 6, minZ + 5, hepingX - 6, maxZ - 5, 5.2, 4.6, 0.13, 0.058);
  addDashes(scene, whiteLineMat, hepingX + 6, minZ + 5, hepingX + 6, maxZ - 5, 5.2, 4.6, 0.13, 0.058);

  // Zhongyuan Road lane lines, excluding intersection box
  addDashes(scene, whiteLineMat, minX + 4, crossZ, -170, crossZ, 5.5, 4.5, 0.13, 0.06);
  addDashes(scene, whiteLineMat, -127, crossZ, maxX - 4, crossZ, 5.5, 4.5, 0.13, 0.06);
  for (const z of [crossZ - 0.25, crossZ + 0.25]) {
    plane(scene, yellowLineMat, (minX - 171) / 2, 0.066, z, Math.max(1, -170 - minX), 0.13);
    plane(scene, yellowLineMat, (maxX - 127) / 2, 0.066, z, Math.max(1, maxX - 127), 0.13);
  }

  // Crosswalks around the intersection
  for (let z = crossZ - 7; z <= crossZ + 7; z += 2) {
    plane(scene, whiteLineMat, -171.2, 0.073, z, 3.8, 0.9);
    plane(scene, whiteLineMat, -126.8, 0.073, z, 3.8, 0.9);
  }
  for (let x = hepingX - 10; x <= hepingX + 10; x += 2) {
    plane(scene, whiteLineMat, x, 0.074, crossZ - 12.4, 0.9, 3.4);
    plane(scene, whiteLineMat, x, 0.074, crossZ + 12.4, 0.9, 3.4);
  }

  // Bus-stop style shelter / road signs are added in props; draw a subtle central divider at the intersection.
  const medianMat = new THREE.MeshStandardMaterial({ color: 0x6b7f70, roughness: 0.93 });
  plane(scene, medianMat, hepingX, 0.072, 75, 1.6, 180);
}

function addDashes(scene, mat, x1, z1, x2, z2, dash, gap, width, y) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  if (len <= 0) return;
  const count = Math.floor(len / (dash + gap));
  const geo = new THREE.BoxGeometry(dx === 0 ? width : dash, 0.018, dz === 0 ? width : dash);
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) * (dash + gap);
    dummy.position.set(x1 + dx / len * t, y, z1 + dz / len * t);
    dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

function buildCampusGrounds(scene, { factory, concreteMat, grassMat, curbMat, orangeMat, blueRoofMat, whiteMat }) {
  const pathMat = new THREE.MeshStandardMaterial({ map: factory.makeConcrete(), color: 0xe3dcc9, roughness: 0.9 });
  const path = (x, z, w, d) => plane(scene, pathMat, x, 0.066, z, w, d);

  // Gate to office forecourt and roundabout
  path(-30.5, -39, 44, 9);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xc9c0aa, roughness: 0.88 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.8, 10.8, 40), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(-20.5, 0.074, -39); ring.receiveShadow = true; scene.add(ring);
  const island = new THREE.Mesh(new THREE.CircleGeometry(5.6, 36), new THREE.MeshStandardMaterial({ color: 0x789b6d, roughness: 0.96 }));
  island.rotation.x = -Math.PI / 2; island.position.set(-20.5, 0.078, -39); island.receiveShadow = true; scene.add(island);

  // Loop around the office building and route into the U-shaped teaching courtyard
  path(-13.5, -36, 5.2, 56);
  path(11.7, -36, 5.2, 56);
  path(-1, -63.5, 29.5, 5.2);
  path(-1, -8.5, 29.5, 5.2);
  path(30, -36, 37, 6.4);
  path(53.5, -20, 6.2, 34);
  path(57, -4, 7, 9);
  path(39, -1.2, 42, 4.4);

  // Paths around track and sports cluster
  path(27, -3.2, 93, 5);
  path(-18.4, 68.5, 5.6, 147);
  path(71.2, 69, 4.6, 143);
  path(27, 140.5, 92, 5.2);
  path(71.2, 70, 26, 4.6);

  // Side paths to gardens and facilities
  path(11, -86, 6, 98);
  path(-12, 87, 22, 5.2);
  path(31, 119, 5.5, 28);

  // 辅仁园 / 辅豫园 planting beds and decorative borders
  for (const [x, z, w, d, tint] of [[-20.35, -60.2, 28.3, 30, 0xf1b694], [-22.4, -16.5, 27.8, 30.2, 0xeed78a]]) {
    plane(scene, new THREE.MeshStandardMaterial({ color: 0x83a86e, roughness: 0.97 }), x, 0.068, z, w, d);
    plane(scene, new THREE.MeshStandardMaterial({ color: tint, roughness: 0.92 }), x, 0.075, z, w * 0.44, 3.0, Math.PI / 5);
    plane(scene, new THREE.MeshStandardMaterial({ color: 0xf7edcf, roughness: 0.9 }), x, 0.082, z, w * 0.56, 1.2, -Math.PI / 7);
  }
  // Garden pavilion in Furen Garden (photo-verified 竞仁亭 theme)
  const pav = new THREE.Group();
  const redPillar = new THREE.MeshStandardMaterial({ color: 0xa74431, roughness: 0.72 });
  const pavRoof = new THREE.MeshStandardMaterial({ color: 0x294c43, roughness: 0.64 });
  for (const dx of [-2.3, 2.3]) for (const dz of [-2.3, 2.3]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.8, 10), redPillar); col.position.set(dx, 1.9, dz); col.castShadow = true; pav.add(col);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.3, 2.1, 4), pavRoof); roof.position.y = 4.8; roof.rotation.y = Math.PI / 4; roof.castShadow = true; pav.add(roof);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe7b64c, roughness: 0.4, metalness: 0.35 })); tip.position.y = 6.02; pav.add(tip);
  pav.position.set(-27.5, 0.08, -64.8); scene.add(pav);

  // Fuyu Garden memorial tower: three triangular steel planes
  const steel = new THREE.MeshStandardMaterial({ color: 0xd5d1c5, roughness: 0.34, metalness: 0.62 });
  const tower = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 8.2, 0.7), steel);
    leg.position.set(Math.cos(a) * 0.85, 4.1, Math.sin(a) * 0.85);
    leg.rotation.z = Math.cos(a) * -0.09; leg.rotation.x = Math.sin(a) * 0.09; leg.castShadow = true; tower.add(leg);
  }
  const cap = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.11, 8, 24), steel); cap.rotation.x = Math.PI / 2; cap.position.y = 8.0; tower.add(cap);
  tower.position.set(-22.8, 0.08, -17.0); scene.add(tower);

  // Campus landmark slabs and civic details
  const plaqueMat = new THREE.MeshStandardMaterial({ color: 0x713f2c, roughness: 0.74 });
  box(scene, plaqueMat, -22.0, 0.65, -48.2, 3.6, 1.25, 0.75, { rot: -0.16 });
}

function buildWestGrandstand(scene, { concreteMat, whiteMat, orangeMat, darkMetalMat, colliders }) {
  // 田径场西侧看台：坐席自跑道边缘向西逐排升高，橙色雨棚覆盖上部坐席，浅色背墙与端墙收边。
  const seatBlue = new THREE.MeshStandardMaterial({ color: 0x426f9b, roughness: 0.7 });
  const seatOrange = new THREE.MeshStandardMaterial({ color: 0xdf763c, roughness: 0.7 });
  const seatPale = new THREE.MeshStandardMaterial({ color: 0xd2cabc, roughness: 0.82 });
  const stepMats = [seatBlue, seatOrange, seatPale];
  const rows = 8, rowDepth = 1.55, rowRise = 0.7;
  const frontX = -13.9, standZ = 40, standLen = 60, zc = standZ + standLen / 2;
  for (let i = 0; i < rows; i++) {
    const x = frontX - rowDepth * i - rowDepth / 2;
    const top = (i + 1) * rowRise;
    box(scene, stepMats[i % 3], x, top / 2, zc, rowDepth, top, standLen, { cast: true });
    // 坐席分隔线：每排踏面前缘一条浅色条带
    box(scene, seatPale, x + rowDepth / 2 - 0.12, top + 0.035, zc, 0.24, 0.07, standLen - 0.3, { cast: false });
  }
  const backX = frontX - rowDepth * rows;
  const wallTop = rows * rowRise + 1.6;
  box(scene, whiteMat, backX - 0.3, wallTop / 2, zc, 0.6, wallTop, standLen + 1.2, { cast: true });
  box(scene, whiteMat, frontX - rowDepth * rows / 2, wallTop / 2, standZ - 0.3, rowDepth * rows + 1.2, wallTop, 0.6, { cast: true });
  box(scene, whiteMat, frontX - rowDepth * rows / 2, wallTop / 2, standZ + standLen + 0.3, rowDepth * rows + 1.2, wallTop, 0.6, { cast: true });
  for (const z of [standZ + 4, zc, standZ + standLen - 4]) {
    for (const x of [backX - 0.6, frontX - rowDepth * 2.5]) box(scene, darkMetalMat, x, wallTop / 2 + 1.2, z, 0.34, wallTop + 2.4, 0.34, { cast: true });
  }
  box(scene, orangeMat, frontX - rowDepth * rows / 2 + 0.8, wallTop + 2.6, zc, rowDepth * rows + 1.0, 0.5, standLen + 1.0, { cast: true });
  colliders.push({ type: "box", id: "bleachers", name: "田径场看台", x: frontX - rowDepth * rows / 2, z: zc, w: rowDepth * rows + 1.4, d: standLen + 1.6, h: wallTop, context: true });
}

function buildSports(scene, { factory, concreteMat, grassMat, whiteMat, orangeMat, blueRoofMat, darkMetalMat, colliders }) {
  const trackData = SCENE_DATA.outdoor.find((o) => o.id === "track");
  const tr = { x: 27.25, z: 68.5, w: 81.7, d: 134.8 };
  const trackMat = new THREE.MeshStandardMaterial({ map: factory.makeTrackTexture(), transparent: true, alphaTest: 0.08, roughness: 0.74, side: THREE.DoubleSide });
  plane(scene, trackMat, tr.x, 0.082, tr.z, tr.w, tr.d);

  // Bleachers on western flank: blue/orange stepped seating under a central orange canopy.
  // 作者核对：原陵园小学体块位置即看台本体，按看台形态重建（阶梯坐席 + 橙色雨棚 + 浅色背墙）。
  buildWestGrandstand(scene, { factory, concreteMat, whiteMat, orangeMat, darkMetalMat, colliders });

  // Soccer goals at both ends of the field
  for (const z of [24.4, 112.5]) {
    for (const x of [23.5, 31.0]) box(scene, whiteMat, x, 1.25, z, 0.18, 2.5, 0.18, { cast: true });
    box(scene, whiteMat, 27.25, 2.52, z, 7.7, 0.18, 0.18, { cast: true });
    const netMat = new THREE.MeshBasicMaterial({ color: 0xf7f1df, wireframe: true, transparent: true, opacity: 0.45 });
    const net = box(scene, netMat, 27.25, 1.25, z + (z < 60 ? -1.8 : 1.8), 7.7, 2.5, 3.4, { cast: false, receive: false });
    net.material.depthWrite = false;
  }

  const bb = SCENE_DATA.outdoor.find((o) => o.id === "basketball");
  const bx = 92.45, bz = 20.15;
  plane(scene, new THREE.MeshStandardMaterial({ map: factory.makeBasketballTexture(), roughness: 0.82 }), bx, 0.086, bz, 37.1, 39.5);
  // Backboard poles on outer sides of the six training courts.
  for (const x of [84.8, 100.1]) for (const z of [1.8, 20.1, 38.5]) {
    box(scene, darkMetalMat, x + (x < bx ? -1.8 : 1.8), 1.75, z, 0.14, 3.5, 0.14, { cast: true });
    box(scene, whiteMat, x + (x < bx ? -1.35 : 1.35), 3.28, z, 0.14, 1.05, 1.75, { cast: true });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 7, 16), orangeMat); rim.rotation.x = Math.PI / 2; rim.position.set(x + (x < bx ? -0.95 : 0.95), 3.02, z); rim.castShadow = true; scene.add(rim);
  }

  plane(scene, new THREE.MeshStandardMaterial({ map: factory.makeSmallPitchTexture(), roughness: 0.84 }), 92.45, 0.086, 57.05, 37.1, 30.3);
  for (const z of [43.3, 70.8]) {
    for (const x of [90.0, 94.9]) box(scene, whiteMat, x, 0.95, z, 0.12, 1.9, 0.12, { cast: true });
    box(scene, whiteMat, 92.45, 1.9, z, 5.0, 0.12, 0.12, { cast: true });
  }

  const green = SCENE_DATA.outdoor.find((o) => o.id === "green");
  plane(scene, grassMat, 93.35, 0.075, 121.45, 40.3, 34.1);
  // Small garden path through the green area
  plane(scene, concreteMat, 78, 0.082, 121.5, 3.1, 32);
  plane(scene, concreteMat, 94, 0.082, 121.5, 34, 2.8);
}

function createCampusBuilding(scene, factory, b, options = {}) {
  return buildCampusBuildingModel(scene, factory, b, options);
}

function buildCampusBuildingModel(scene, factory, b, { whiteMat, blueRoofMat, orangeMat } = {}) {
  const cx = b.centerLocal.x, cz = b.centerLocal.z;
  const w = b.sizeLocal.x, d = b.sizeLocal.z;
  const h = calibratedBuildingHeight(b);
  const colorMap = {
    office: "#e8e1cf", lizhi: "#e8d194", tengfei: "#b96a69", qizhi: "#e7cf90", experiment: "#e4ddd1", library: "#e9e3d4",
    runxin: "#e4c4ba", qinzhi: "#eee9db", zhuoran: "#bbb7ad", gym: "#aa5d4c", teacher_apt: "#dba566", family1: "#d8b47e",
    family2: "#d8b47e", family3: "#d8b47e", family4: "#d8b47e", family5: "#d8b47e", lingyuan: "#ccd5d2",
  };
  const isGym = b.id === "gym";
  const baseH = isGym ? 15.2 : h;
  const mats = factory.makeBuildingMaterials({ ...b, height: h }, { roofType: isGym ? "metal" : "flat" });
  const body = box(scene, mats[0], cx, baseH / 2 + 0.08, cz, w, baseH, d, { name: b.id, cast: true });
  if (!isGym) box(scene, mats[2], cx, baseH + 0.03, cz, w + 0.12, 0.15, d + 0.12, { cast: false });

  // Plinth and parapet trims give building silhouettes readable edges.
  box(scene, new THREE.MeshStandardMaterial({ color: 0xbab29e, roughness: 0.86 }), cx, 0.38, cz, w + 0.55, 0.72, d + 0.55, { cast: false });
  if (!isGym && b.id !== "qinzhi") {
    const trimMat = new THREE.MeshStandardMaterial({ color: b.id === "zhuoran" ? 0xd3cdbf : b.id === "tengfei" ? 0xeee4d6 : 0xf0e5ca, roughness: 0.75 });
    box(scene, trimMat, cx, baseH + 0.38, cz, w + 0.65, 0.75, d + 0.65, { cast: false });
  }

  if (b.id === "office") {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xf1ebda, roughness: 0.64 });
    const glassBand = new THREE.MeshStandardMaterial({ color: 0x477e8c, roughness: 0.28, metalness: 0.12 });
    for (const z of [-49.8, -22.4]) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.8, 26, 24), towerMat); t.position.set(-10.2, 13.1, z); t.castShadow = true; scene.add(t);
      for (let y = 3.6; y < 25; y += SCHOOL_DIMENSIONS.storyHeight) { const band = new THREE.Mesh(new THREE.CylinderGeometry(2.54, 2.54, 1.15, 24), glassBand); band.position.set(-10.2, y, z); scene.add(band); }
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.1, 2.1, 24), towerMat); cap.position.set(-10.2, 27.05, z); cap.castShadow = true; scene.add(cap);
    }
    // Central arch-like parapet and entrance canopy on the west (gate-facing) side.
    box(scene, towerMat, -10.6, 21.8, -36.1, 0.68, 3.4, 11.5, { cast: true });
    box(scene, glassBand, -10.95, 21.9, -36.1, 0.22, 1.9, 7.6, { cast: false });
    box(scene, new THREE.MeshStandardMaterial({ color: 0xc76d4d, roughness: 0.62 }), -12.1, 4.3, -36.1, 5.4, 0.42, 9.4, { cast: true });
    for (const z of [-40.2, -32.0]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.36, 4.2, 10), towerMat); c.position.set(-14.1, 2.1, z); c.castShadow = true; scene.add(c); }
    for (let i = 0; i < 3; i++) {
      const top = (3 - i) * SCHOOL_DIMENSIONS.stepRise;
      box(scene, new THREE.MeshStandardMaterial({ color: 0xc7beaa, roughness: 0.9 }), -15.8 - i * 0.7, top - SCHOOL_DIMENSIONS.stepRise / 2, -36.1, 1.3, SCHOOL_DIMENSIONS.stepRise, 7.8, { cast: false });
    }
    addFacadeSign(scene, factory, "办 公 楼", "ADMINISTRATION", -15.2, 5.56, -36.1, -Math.PI / 2, 6.8, 1.35);
    addRoofClutter(scene, cx, h + 0.8, cz, w, d, 4, factory, null);
  } else if (b.id === "library") {
    const colMat = new THREE.MeshStandardMaterial({ color: 0xe6dfcf, roughness: 0.74 });
    for (let x = cx - w / 2 + 2.5; x <= cx + w / 2 - 2; x += 5.2) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 7.2, 12), colMat); col.position.set(x, 3.6, cz + d / 2 + 1.3); col.castShadow = true; scene.add(col);
    }
    box(scene, colMat, cx, 7.35, cz + d / 2 + 1.15, w + 2.2, 0.55, 3.2, { cast: true });
    box(scene, new THREE.MeshStandardMaterial({ color: 0xbd3e2c, roughness: 0.62 }), cx - 6.2, 9.5, cz + d / 2 + 0.11, 1.05, 5.5, 0.18, { cast: false });
    const redFont = document.createElement("canvas"); redFont.width = 140; redFont.height = 620; const rg = redFont.getContext("2d"); rg.clearRect(0, 0, 140, 620); rg.fillStyle = "#a72f24"; rg.font = '900 92px "Microsoft YaHei"'; rg.textAlign = "center"; rg.textBaseline = "middle";
    ["青", "枫", "精", "神"].forEach((ch, i) => rg.fillText(ch, 70, 86 + i * 145));
    const rt = new THREE.CanvasTexture(redFont); rt.colorSpace = THREE.SRGBColorSpace;
    const plq = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 6.2), new THREE.MeshBasicMaterial({ map: rt, transparent: true })); plq.position.set(cx - 6.2, 9.55, cz + d / 2 + 0.22); scene.add(plq);
  } else if (b.id === "qinzhi") {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x404846, roughness: 0.74, metalness: 0.12 });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 3.1, 4), roofMat);
    roof.position.set(cx, baseH + 1.55, cz); roof.rotation.y = Math.PI / 4; roof.scale.set(w * 1.12, 1, d * 1.12); roof.castShadow = true; scene.add(roof);
    for (const x of [cx - w * 0.35, cx + w * 0.35]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.0, 12), whiteMat); col.position.set(x, 2, cz + d / 2 + 1); col.castShadow = true; scene.add(col); }
    box(scene, whiteMat, cx, 4.1, cz + d / 2 + 0.85, w * 0.9, 0.42, 2.3, { cast: true });
  } else if (b.id === "zhuoran") {
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x264e69, roughness: 0.3, metalness: 0.38 });
    for (let row = 0; row < 2; row++) for (let col = 0; col < 5; col++) {
      const p = box(scene, panelMat, cx - 15 + col * 7.5, h + 0.82, cz - 8 + row * 16, 6.1, 0.22, 11.2, { rot: -0.08, cast: true });
    }
    box(scene, new THREE.MeshStandardMaterial({ color: 0x9b9588, roughness: 0.76 }), cx, h + 1.18, cz - d / 2 + 2, w * 0.78, 1.5, 2.4, { cast: true });
  } else if (b.id === "runxin") {
    box(scene, new THREE.MeshStandardMaterial({ color: 0x4e554f, roughness: 0.67 }), cx, h + 0.6, cz, w + 2.0, 0.65, d + 2.2, { cast: true });
    box(scene, new THREE.MeshStandardMaterial({ color: 0xe5d8c7, roughness: 0.78 }), cx, h + 2.3, cz - 5, 7.2, 3.2, 12, { cast: true });
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(4.7, 2.0, 4), new THREE.MeshStandardMaterial({ color: 0x4b5752, roughness: 0.7 })); roof2.position.set(cx, h + 4.9, cz - 5); roof2.rotation.y = Math.PI / 4; roof2.scale.set(1, 1, 1.8); roof2.castShadow = true; scene.add(roof2);
  } else if (b.id === "gym") {
    // White portal fins around the red-brick volume, deep cantilever roof, blue metal gable.
    const finMat = new THREE.MeshStandardMaterial({ color: 0xf2ede0, roughness: 0.63 });
    for (let x = cx - w / 2 + 0.8; x <= cx + w / 2 - 0.8; x += 4.0) for (const z of [cz - d / 2 - 0.05, cz + d / 2 + 0.05]) box(scene, finMat, x, 7.6, z, 0.42, 15.2, 0.55, { cast: true });
    for (let z = cz - d / 2 + 0.9; z <= cz + d / 2 - 0.9; z += 4.2) for (const x of [cx - w / 2 - 0.05, cx + w / 2 + 0.05]) box(scene, finMat, x, 7.6, z, 0.55, 15.2, 0.42, { cast: true });
    box(scene, finMat, cx, 15.65, cz, w + 3.2, 0.55, d + 3.2, { cast: true });
    createGableRoof(scene, cx, 16.0, cz, d + 3.4, w + 3.3, 4.1, blueRoofMat);
    // Rotate the roof so its ridge runs along the building's long X dimension.
    const roof = scene.children[scene.children.length - 1]; roof.rotation.y = Math.PI / 2; roof.position.x = cx; roof.position.z = cz;
    addFacadeSign(scene, factory, "体 育 馆", "CAMPUS GYMNASIUM", cx, 8.2, cz - d / 2 - 0.6, Math.PI, 11, 2.2);
  } else if (["lizhi", "tengfei", "qizhi", "experiment"].includes(b.id)) {
    addRoofClutter(scene, cx, h + 0.82, cz, w, d, 3, factory, null);
    const slogans = { qizhi: "勤奋守纪 · 善学笃行", lizhi: "竞仁志远 · 追求卓越", tengfei: "腾 飞", experiment: "格物致知" };
    addFacadeSign(scene, factory, slogans[b.id], b.name.toUpperCase(), cx, h - 2.6, cz + d / 2 + 0.08, 0, Math.min(w * 0.62, 17), 1.65, { bg: "rgba(20,60,48,.92)", accent: "#e2b64b" });
  } else if (b.id === "lingyuan") {
    addRoofClutter(scene, cx, h + 0.8, cz, w, d, 2, factory, null);
  } else {
    addRoofClutter(scene, cx, h + 0.7, cz, w, d, 2, factory, null);
  }

  return { cx, cz, w, d, height: h, mapColor: colorMap[b.id] || "#d8c69e", mesh: body, levels: b.levels };
}

function addRoofClutter(scene, x, y, z, w, d, count, factory, metalMat) {
  const mat = metalMat || new THREE.MeshStandardMaterial({ color: 0xb7b5aa, roughness: 0.74, metalness: 0.08 });
  const rand = seeded(Math.round(x * 17 + z * 31 + w * 11));
  const max = Math.min(count, Math.max(1, Math.floor(w * d / 120)));
  for (let i = 0; i < max; i++) {
    const bw = 1.1 + rand() * 1.8, bd = 0.9 + rand() * 1.8, bh = 0.55 + rand() * 0.65;
    box(scene, mat, x + (rand() - 0.5) * Math.max(0, w - 4), y + bh / 2, z + (rand() - 0.5) * Math.max(0, d - 4), bw, bh, bd, { cast: true });
  }
}

function addFacadeSign(scene, factory, text, sub, x, y, z, rotY, width, height, options = {}) {
  const tex = factory.makeSign(text, { sub, width: 1024, height: 256, size: Math.min(128, text.length > 7 ? 88 : 128), ...options });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72, metalness: 0.04 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  mesh.position.set(x, y, z); mesh.rotation.y = rotY; scene.add(mesh);
  return mesh;
}

function buildCampusEnclosure(scene, { whiteMat, darkMetalMat, redBrickMat, orangeMat, colliders, factory }) {
  const poly = SCENE_DATA.osmCampusOutlineLocal;
  // The long western edge segment containing the gate approach is intentionally open.
  for (let i = 0; i < poly.length - 1; i++) {
    let a = poly[i], b = poly[i + 1];
    if (i === 6) continue; // approach runs along this frontage to the gate vertex
    let startOffset = 0;
    if (i === 7) {
      // Begin the south campus wall beyond the gate opening instead of through the doorway.
      const dx0 = b.x - a.x, dz0 = b.z - a.z, len0 = Math.hypot(dx0, dz0);
      startOffset = 8.0;
      a = { x: a.x + dx0 / len0 * startOffset, z: a.z + dz0 / len0 * startOffset };
    }
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    if (len < 2) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, rot = -Math.atan2(dz, dx);
    // Low white/stone base and dark iron rail.
    box(scene, whiteMat, mx, 0.48, mz, len, 0.92, 0.44, { rot, cast: false });
    box(scene, darkMetalMat, mx, 1.25, mz, len, 0.16, 0.22, { rot, cast: false });
    for (let k = 2; k < len; k += 3.2) {
      const t = k / len;
      box(scene, darkMetalMat, a.x + dx * t, 1.22, a.z + dz * t, 0.12, 1.15, 0.12, { cast: false });
    }
    colliders.push({ type: "segment", id: `fence-${i}`, name: "校园围墙", ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.35, h: 1.75, context: true });
  }

  // North edge of the tree-lined approach corridor, ending at the north gate pillar.
  {
    const a = { x: -113.4, z: -45.6 }, b = { x: -53.2, z: -45.6 };
    const len = b.x - a.x, mx = (a.x + b.x) / 2, mz = a.z;
    box(scene, whiteMat, mx, 0.48, mz, len, 0.92, 0.44, { rot: 0, cast: false });
    box(scene, darkMetalMat, mx, 1.25, mz, len, 0.16, 0.22, { rot: 0, cast: false });
    for (let x = a.x + 2; x < b.x; x += 3.2) box(scene, darkMetalMat, x, 1.22, mz, 0.12, 1.15, 0.12, { cast: false });
    colliders.push({ type: "segment", id: "fence-approach-north", name: "入学通道围墙", ax: a.x, az: a.z, bx: b.x, bz: b.z, radius: 0.35, h: 1.75, context: true });
  }

  // Main gate at (-52, -39), approached from the west.
  const gx = -52.5, gz = -39;
  for (const z of [gz - 6.1, gz + 6.1]) {
    box(scene, redBrickMat, gx, 2.8, z, 1.45, 5.6, 1.45, { cast: true });
    box(scene, whiteMat, gx, 5.72, z, 1.9, 0.34, 1.9, { cast: true });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0x7a4c13, emissiveIntensity: 0.6 })); lamp.position.set(gx - 0.5, 5.25, z); scene.add(lamp);
    colliders.push({ type: "box", id: `gate-pillar-${z}`, name: "校门柱", x: gx, z, w: 1.45, d: 1.45, h: 5.8, context: true });
  }
  box(scene, new THREE.MeshStandardMaterial({ color: 0x103f33, roughness: 0.64 }), gx, 5.75, gz, 0.7, 1.65, 14.3, { cast: true });
  const signTex = factory.makeSign("新乡市第二中学", { sub: "XINXIANG NO.2 MIDDLE SCHOOL · 1944", width: 1536, height: 256, size: 116 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(13.3, 2.22), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.62 }));
  sign.position.set(gx - 0.4, 5.78, gz); sign.rotation.y = -Math.PI / 2; scene.add(sign);
  // User-provided school emblem mounted on the north side of the main gate name board.
  const emblemZ = gz - 4.65;
  const emblemDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.88, 0.14, 48),
    new THREE.MeshStandardMaterial({ color: 0x0b493e, roughness: 0.5, metalness: 0.2 }),
  );
  emblemDisc.rotation.z = Math.PI / 2;
  emblemDisc.position.set(gx - 0.52, 5.78, emblemZ);
  emblemDisc.castShadow = true;
  scene.add(emblemDisc);
  const emblemRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.82, 0.045, 12, 56),
    new THREE.MeshStandardMaterial({ color: 0xe2bd69, roughness: 0.35, metalness: 0.55 }),
  );
  emblemRim.rotation.y = Math.PI / 2;
  emblemRim.position.set(gx - 0.605, 5.78, emblemZ);
  scene.add(emblemRim);
  const emblemTexture = new THREE.TextureLoader().load(SCHOOL_EMBLEM_DATA_URL);
  emblemTexture.colorSpace = THREE.SRGBColorSpace;
  emblemTexture.anisotropy = factory.anisotropy;
  const emblem = new THREE.Mesh(
    new THREE.CircleGeometry(0.8, 64),
    new THREE.MeshBasicMaterial({ map: emblemTexture, toneMapped: false, side: THREE.FrontSide }),
  );
  emblem.rotation.y = -Math.PI / 2;
  emblem.position.set(gx - 0.615, 5.78, emblemZ);
  emblem.renderOrder = 2;
  scene.add(emblem);
  // Open sliding gate leaves folded inward.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) box(scene, darkMetalMat, gx + 0.5 + i * 0.34, 1.7, gz + side * (4.9 + i * 0.06), 0.12, 2.9, 0.12, { cast: true });
    box(scene, darkMetalMat, gx + 1.22, 2.7, gz + side * 5.05, 3.0, 0.13, 0.13, { cast: true });
    box(scene, darkMetalMat, gx + 1.22, 0.55, gz + side * 5.05, 3.0, 0.13, 0.13, { cast: true });
  }
  // South name wall beside the gate, matching public photos.
  box(scene, redBrickMat, gx + 0.35, 1.46, gz + 10.3, 0.6, 2.75, 4.8, { cast: true });
  const schoolPlaque = factory.makeSign("新乡市第二中学", { sub: "PEACE AVENUE 14 · XINXIANG", width: 1024, height: 512, size: 91 });
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(4.35, 2.12), new THREE.MeshStandardMaterial({ map: schoolPlaque, roughness: 0.58 })); pm.position.set(gx - 0.02, 1.55, gz + 10.3); pm.rotation.y = -Math.PI / 2; scene.add(pm);
}

function buildXinxiangGymnasium(scene, { factory, concreteMat, whiteMat, darkMetalMat, orangeMat, redBrickMat, blueRoofMat, colliders, mapBuildings, landmarks }) {
  const feature = SCENE_DATA.osmFeatures.find((f) => f.id === 706215810);
  const poly = feature.polygonLocal;
  const xs = poly.map((p) => p.x), zs = poly.map((p) => p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, w = maxX - minX - 1.4, d = maxZ - minZ - 1.4;
  // Civic plaza
  plane(scene, concreteMat, cx + 6, 0.07, cz, 124, 100);
  plane(scene, new THREE.MeshStandardMaterial({ color: 0xc7c1b2, roughness: 0.92 }), cx, 0.077, cz, 92, 72);
  // Main building: 3 floors, 23.9 m total (public 2013 reconstruction facts).
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd8d7cf, roughness: 0.68 });
  box(scene, wallMat, cx, 4.9, cz, w - 3.5, 9.8, d - 3.5, { cast: true, name: "xinxiang-gymnasium" });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x426f87, roughness: 0.25, metalness: 0.25 });
  for (const z of [cz - d / 2 + 2.2, cz + d / 2 - 2.2]) box(scene, glassMat, cx, 5.2, z, w - 7, 7.4, 0.25, { cast: false });
  // White vertical fins: mountain/bamboo motif referenced in the public reconstruction article.
  for (let x = cx - w / 2; x <= cx + w / 2; x += 3.0) {
    const hh = 16.5 + Math.sin((x - cx) * 0.23) * 2.0;
    for (const z of [cz - d / 2, cz + d / 2]) box(scene, whiteMat, x, hh / 2 + 1.0, z, 0.42, hh, 0.62, { cast: true });
  }
  for (let z = cz - d / 2; z <= cz + d / 2; z += 3.2) {
    const hh = 16.0 + Math.cos((z - cz) * 0.21) * 1.8;
    for (const x of [cx - w / 2, cx + w / 2]) box(scene, whiteMat, x, hh / 2 + 1.0, z, 0.62, hh, 0.42, { cast: true });
  }
  box(scene, whiteMat, cx, 16.1, cz, w + 2.8, 0.6, d + 2.8, { cast: true });
  const roofMat = new THREE.MeshStandardMaterial({ map: factory.makeRoof("#50769c", "metal"), color: 0x7aa3c3, roughness: 0.38, metalness: 0.38 });
  const roof = createGableRoof(scene, cx, 16.4, cz, d + 2.7, w + 2.5, 7.15, roofMat);
  roof.rotation.y = Math.PI / 2; roof.position.set(cx, 16.4, cz);
  // White ridge beams and glazed entry canopy
  box(scene, whiteMat, cx, 23.72, cz, w + 1.1, 0.22, 0.6, { cast: false });
  box(scene, new THREE.MeshStandardMaterial({ color: 0xb74f35, roughness: 0.65 }), cx - 2, 10.8, cz - d / 2 - 1.4, 16, 0.48, 4.2, { cast: true });
  for (const x of [cx - 8, cx + 4]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 6.4, 10), whiteMat); c.position.set(x, 5.2, cz - d / 2 - 2.8); c.castShadow = true; scene.add(c); }
  addFacadeSign(scene, factory, "新 乡 体 育 馆", "XINXIANG GYMNASIUM · PUBLIC SPORTS CENTER", cx, 11.7, cz - d / 2 - 0.75, Math.PI, 22, 4.2, { bg: "#123d35", fg: "#fff4d4", accent: "#f1bb4c" });
  // Small red-roofed service pavilion seen on satellite to the north-east of the hall.
  box(scene, redBrickMat, -25.8, 2.2, 238.2, 9, 4.4, 8, { cast: true });
  const sr = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.0, 4), new THREE.MeshStandardMaterial({ color: 0xb45239, roughness: 0.68 })); sr.position.set(-25.8, 5.9, 238.2); sr.rotation.y = Math.PI / 4; sr.castShadow = true; scene.add(sr);

  const col = { type: "box", id: "xinxiang-gymnasium", name: "新乡体育馆", x: cx, z: cz, w, d, h: 23.9, source: "osm:706215810+public-2013", confidence: "high-massing", landmark: true, enterable: true };
  colliders.push(col);
  mapBuildings.push({ ...col, color: "#789abe", detailed: true, levels: 3 });
  landmarks.push({ id: "xinxiang-gymnasium", name: "新乡体育馆", sub: "全民健身中心 · 中原路与和平大道东南", x: cx, z: cz, y: 26 });
}

function buildThirdSchool(scene, { factory, concreteMat, whiteMat, darkMetalMat, colliders, mapBuildings, landmarks }) {
  const feature = SCENE_DATA.osmFeatures.find((f) => f.id === 706215799);
  if (feature?.polygonLocal) {
    shapeGround(scene, feature.polygonLocal, 0.025, new THREE.MeshStandardMaterial({ color: 0xb6c99b, roughness: 0.97 }));
  }
  const tr = THIRD_SCHOOL_TRACK;
  plane(scene, new THREE.MeshStandardMaterial({ map: factory.makeThirdTrackTexture(), transparent: true, alphaTest: 0.06, roughness: 0.82 }), tr.x, 0.09, tr.z, tr.w, tr.d);
  const blueLine = new THREE.MeshStandardMaterial({ color: 0x58745d, roughness: 0.95 });
  plane(scene, concreteMat, 120, 0.07, 365, 5, 130);
  landmarks.push({ id: "third-middle", name: "新乡市第三中学（邻校）", sub: "OSM 边界 + 卫星影像体量", x: 110, z: 330, y: 16, context: true });
}

function buildPark(scene, { factory, grassMat, concreteMat, trees }) {
  plane(scene, grassMat, PARK_ZONE.x, 0.052, PARK_ZONE.z, PARK_ZONE.w, PARK_ZONE.d);
  const path = new THREE.MeshStandardMaterial({ color: 0xcfc7b5, roughness: 0.92 });
  plane(scene, path, PARK_ZONE.x, 0.062, PARK_ZONE.z, 5, PARK_ZONE.d - 8);
  plane(scene, path, PARK_ZONE.x, 0.063, PARK_ZONE.z + 5, PARK_ZONE.w - 8, 4.2);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(12, 32), new THREE.MeshStandardMaterial({ color: 0x5f9a98, roughness: 0.25, metalness: 0.1 }));
  pond.rotation.x = -Math.PI / 2; pond.position.set(PARK_ZONE.x - 15, 0.068, PARK_ZONE.z - 16); scene.add(pond);
}

function collectTrees(trees, buildings) {
  const rand = seeded(8803);
  const outside = (x, z, pad) => !buildings.some((b) => b.type === "box" && x > b.x - b.w / 2 - pad && x < b.x + b.w / 2 + pad && z > b.z - b.d / 2 - pad && z < b.z + b.d / 2 + pad);
  const add = (x, z, r = 2.1, tone = 0, kind = "green") => trees.push({ x, z, r: r * (0.85 + rand() * 0.35), tone, kind, phase: rand() * TAU });

  // Heping Avenue street trees, with breaks at the intersection and gate approach.
  for (let z = -158; z <= 415; z += 12.5) {
    if (z > 184 && z < 220) continue;
    add(-166.8 + rand() * 0.8, z + rand() * 2, 2.05, 0.35 + rand() * 0.4);
    add(-130.2 + rand() * 0.8, z + rand() * 2, 1.9, 0.25 + rand() * 0.5);
  }
  // Gate approach avenue
  for (let x = -128; x <= -58; x += 10) {
    add(x + rand() * 2, -46.2, 1.9, 0.25 + rand() * 0.45);
    add(x + rand() * 2, -31.8, 1.9, 0.25 + rand() * 0.45);
  }

  const outdoor = SCENE_DATA.outdoor;
  const inOutdoor = (x, z, pad = 1.5) => outdoor.some((o) => {
    if (!o.footprintLocal) return false;
    const xs = o.footprintLocal.map((p) => p.x), zs = o.footprintLocal.map((p) => p.z);
    return x > Math.min(...xs) - pad && x < Math.max(...xs) + pad && z > Math.min(...zs) - pad && z < Math.max(...zs) + pad;
  });
  // Random campus planting pockets excluding buildings and sports surfaces.
  let tries = 0, added = 0;
  while (added < 105 && tries++ < 2400) {
    const x = -108 + rand() * 216, z = -134 + rand() * 268;
    if (!pointInPoly(x, z, SCENE_DATA.osmCampusOutlineLocal)) continue;
    if (!outside(x, z, 2.8) || inOutdoor(x, z, 1.0)) continue;
    if (Math.abs(x + 20) < 8 && z > -145 && z < 140) continue;
    if (Math.abs(x - 57) < 7 && z > -50 && z < 150) continue;
    if (x > -45 && x < 12 && z > -70 && z < -5) continue;
    add(x, z, 1.7 + rand() * 1.25, rand(), rand() > 0.86 ? "maple" : "green");
    added++;
  }
  // Park trees
  for (let i = 0; i < 28; i++) add(PARK_ZONE.x - 28 + rand() * 56, PARK_ZONE.z - 32 + rand() * 64, 2.0 + rand() * 1.3, rand(), rand() > 0.8 ? "maple" : "green");
  // Furen / Fuyu garden denser planting
  for (const [gx, gz, gw, gd] of [[-20.4, -60.2, 25, 27], [-22.4, -16.5, 25, 27]]) {
    for (let i = 0; i < 14; i++) add(gx + (rand() - 0.5) * gw, gz + (rand() - 0.5) * gd, 1.45 + rand() * 0.9, 0.22 + rand() * 0.55);
  }
}

function createInstancedTrees(scene, trees, factory) {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.7, 7);
  const crownGeo = new THREE.IcosahedronGeometry(1, 2);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d513b, roughness: 0.96 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, vertexColors: false });
  const dummy = new THREE.Object3D();
  const palette = [new THREE.Color("#3c7756"), new THREE.Color("#4b8c5f"), new THREE.Color("#5b9a68"), new THREE.Color("#789f62"), new THREE.Color("#a2a657"), new THREE.Color("#b66f42"), new THREE.Color("#c45836")];
  const cells = new Map();
  for (const tree of trees) {
    const key = `${Math.floor(tree.x / RENDER_CELL_SIZE)}:${Math.floor(tree.z / RENDER_CELL_SIZE)}`;
    let cell = cells.get(key);
    if (!cell) { cell = []; cells.set(key, cell); }
    cell.push(tree);
  }
  for (const cell of cells.values()) {
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cell.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, cell.length);
    cell.forEach((t, i) => {
      dummy.position.set(t.x, 1.35, t.z); dummy.scale.set(t.r / 2.2, 1, t.r / 2.2); dummy.rotation.set(0, t.phase, 0); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
      const s = t.r;
      dummy.position.set(t.x + Math.sin(t.phase) * 0.2, 3.2 + s * 0.48, t.z + Math.cos(t.phase) * 0.2);
      dummy.scale.set(s * 0.86, s * 0.88, s * 0.86); dummy.rotation.set(0, t.phase, 0); dummy.updateMatrix(); crowns.setMatrixAt(i, dummy.matrix);
      const baseIndex = Math.floor(t.tone * (t.kind === "maple" ? 4 : 5));
      const color = t.kind === "maple" ? palette[3 + (baseIndex % 4)].clone() : palette[baseIndex % 5].clone();
      color.offsetHSL((t.tone - 0.5) * 0.025, 0, (t.tone - 0.5) * 0.06);
      crowns.setColorAt(i, color);
    });
    trunks.instanceMatrix.needsUpdate = true; crowns.instanceMatrix.needsUpdate = true; if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.castShadow = false; crowns.castShadow = true; crowns.receiveShadow = true;
    trunks.computeBoundingSphere(); crowns.computeBoundingSphere();
    trunks.frustumCulled = true; crowns.frustumCulled = true;
    trunks.userData.spatialChunk = true; crowns.userData.spatialChunk = true;
    scene.add(trunks, crowns);
  }
}

function createHeroQingfengTree(scene, factory, x, z, colliders) {
  // Circular paved court underneath the courtyard maple.
  const paving = new THREE.Mesh(new THREE.RingGeometry(3.2, 8.2, 48), new THREE.MeshStandardMaterial({ color: 0xd0c6b1, roughness: 0.9 }));
  paving.rotation.x = -Math.PI / 2; paving.position.set(x, 0.095, z); paving.receiveShadow = true; scene.add(paving);
  const inner = new THREE.Mesh(new THREE.CircleGeometry(3.15, 36), new THREE.MeshStandardMaterial({ color: 0x809b68, roughness: 0.96 })); inner.rotation.x = -Math.PI / 2; inner.position.set(x, 0.097, z); scene.add(inner);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; const dot = new THREE.Mesh(new THREE.CircleGeometry(0.25, 10), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xe7aa48 : 0xd8d1bd })); dot.rotation.x = -Math.PI / 2; dot.position.set(x + Math.cos(a) * 5.7, 0.103, z + Math.sin(a) * 5.7); scene.add(dot); }
  // 公开资料记载胸径约 60 cm、树高约 13 m、冠幅约 120 m²；以下尺寸据此校准。
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.43, 5.35, 10), new THREE.MeshStandardMaterial({ color: 0x644732, roughness: 0.98 })); trunk.position.set(x, 2.675, z); trunk.castShadow = true; scene.add(trunk);
  const lobes = [[-3.4, 6.4, 0, 3.3], [3.2, 6.3, 0.3, 3.1], [-1.25, 7.5, 1.2, 3.2], [1.75, 7.4, -1.4, 3.1], [0.1, 8.75, 0.1, 3.7], [-3.7, 7.0, 1.95, 2.25], [3.6, 7.1, -1.8, 2.3], [0, 6.6, -2.9, 2.45], [0, 6.55, 2.9, 2.3]];
  const cols = [0x276b4c, 0x33795a, 0x4e8d65, 0x5d9b6d, 0x3c8060, 0x2e7152, 0x468561, 0x2b6f51, 0x4a8763];
  const geo = new THREE.IcosahedronGeometry(1, 2);
  lobes.forEach(([dx, y, dz, r], i) => { const leaf = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.94 })); leaf.position.set(x + dx, y, z + dz); leaf.scale.set(r, r * 0.72, r); leaf.rotation.y = i * 1.7; leaf.castShadow = true; scene.add(leaf); });
  for (const [dx, y, dz] of [[-2.7, 7.7, 1.0], [1.5, 8.1, -2.0], [3.2, 6.6, 1.1], [-0.8, 6.7, 2.7], [0.6, 8.9, 0.8]]) { const maple = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xc55e35, roughness: 0.9 })); maple.position.set(x + dx, y, z + dz); maple.scale.set(1.0, 0.42, 0.9); maple.castShadow = true; scene.add(maple); }
  colliders.push({ type: "box", id: "qingfeng-tree", name: "青枫大树", x, z, w: 1.15, d: 1.15, h: 5.35, context: true });
}

function buildProps(scene, { factory, darkMetalMat, orangeMat, whiteMat, concreteMat, colliders }) {
  // Street lamps along Heping Avenue using instanced geometry for efficiency.
  const lampPositions = [];
  for (let z = -150; z <= 418; z += 31) { if (z > 184 && z < 220) continue; lampPositions.push([-163.2, z, 1], [-132.0, z, -1]); }
  const poleGeo = new THREE.CylinderGeometry(0.085, 0.13, 7.2, 8);
  const armGeo = new THREE.BoxGeometry(1.8, 0.1, 0.1);
  const headGeo = new THREE.BoxGeometry(0.72, 0.16, 0.34);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x34433e, roughness: 0.6, metalness: 0.45 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0x8a6c2c, emissiveIntensity: 0.45 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampPositions.length);
  const heads = new THREE.InstancedMesh(headGeo, glowMat, lampPositions.length);
  const d = new THREE.Object3D();
  lampPositions.forEach(([x, z, dir], i) => {
    d.position.set(x, 3.6, z); d.rotation.set(0, 0, 0); d.updateMatrix(); poles.setMatrixAt(i, d.matrix);
    d.position.set(x + dir * 0.86, 7.12, z); d.updateMatrix(); arms.setMatrixAt(i, d.matrix);
    d.position.set(x + dir * 1.72, 7.02, z); d.updateMatrix(); heads.setMatrixAt(i, d.matrix);
  });
  for (const m of [poles, arms, heads]) { m.instanceMatrix.needsUpdate = true; m.castShadow = true; scene.add(m); }

  // Traffic signals at Zhongyuan Road × Heping Avenue
  for (const [x, z, rot] of [[-162, 191, 0], [-134, 214, Math.PI], [-123, 190, Math.PI / 2], [-174, 214, -Math.PI / 2]]) {
    box(scene, darkMetalMat, x, 4.1, z, 0.17, 8.2, 0.17, { cast: true });
    box(scene, darkMetalMat, x, 8.15, z, 2.7, 0.16, 0.16, { rot, cast: true });
    const signal = box(scene, new THREE.MeshStandardMaterial({ color: 0x1b2722, roughness: 0.7 }), x + Math.cos(rot) * 1.2, 7.85, z - Math.sin(rot) * 1.2, 0.42, 1.0, 0.33, { rot, cast: true });
    const light = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial({ color: 0xf05237 })); light.position.set(signal.position.x - Math.sin(rot) * 0.2, 7.93, signal.position.z + Math.cos(rot) * 0.2); scene.add(light);
  }

  // Parked cars along Heping's west curb and in the campus vehicle lot.
  const carColors = [0xe4e0d3, 0x617a8a, 0xbd5c3f, 0x3f5350, 0xc7a14a, 0x7b8080];
  const cars = [[-175.5, -86, 0], [-175.5, -55, 0], [-175.5, 28, 0], [-175.5, 87, 0], [-175.5, 264, 0], [-175.5, 302, 0], [-119.5, 268, Math.PI], [-119.5, 302, Math.PI], [66, -121, Math.PI / 2], [66, -112, Math.PI / 2], [66, -103, Math.PI / 2]];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x19201e, roughness: 0.9 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x38525a, roughness: 0.25, metalness: 0.3 });
  cars.forEach(([x, z, rot], i) => {
    const color = carColors[i % carColors.length];
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.26 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.72, 1.78), bodyMat); body.position.y = 0.82; body.castShadow = true; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.68, 1.55), cabinMat); cabin.position.set(-0.18, 1.46, 0); cabin.castShadow = true; g.add(cabin);
    for (const dx of [-1.35, 1.35]) for (const dz of [-0.88, 0.88]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12), tireMat); w.rotation.x = Math.PI / 2; w.position.set(dx, 0.48, dz); g.add(w); }
    g.position.set(x, 0.05, z); g.rotation.y = rot; scene.add(g);
    colliders.push({ type: "box", id: `car-${i}`, name: "停放车辆", x, z, w: rot ? 1.85 : 4.4, d: rot ? 4.4 : 1.85, h: 1.8, context: true });
  });

  // Bus shelter near campus gate approach on Heping's east sidewalk.
  const shelterMat = new THREE.MeshStandardMaterial({ color: 0x2d5148, roughness: 0.55, metalness: 0.25 });
  box(scene, shelterMat, -130.8, 2.7, -74, 2.1, 0.16, 9.2, { cast: true });
  for (const z of [-78, -70]) box(scene, darkMetalMat, -131, 1.35, z, 0.14, 2.7, 0.14, { cast: true });
  box(scene, new THREE.MeshStandardMaterial({ color: 0xe8d8ad, roughness: 0.72 }), -131.1, 1.5, -74, 0.12, 2.1, 7.9, { cast: false });

  // Campus flagpole in front of the office
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 10.5, 10), new THREE.MeshStandardMaterial({ color: 0xd6d8d1, roughness: 0.32, metalness: 0.68 })); pole.position.set(-24.4, 5.25, -30); pole.castShadow = true; scene.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.5), new THREE.MeshStandardMaterial({ color: 0xdb4c31, roughness: 0.75, side: THREE.DoubleSide })); flag.position.set(-22.35, 9.15, -30); scene.add(flag);

  // Directional signboards at gate plaza
  const signA = factory.makeSign("田径场 →", { sub: "TRACK · CAMPUS GYM", width: 640, height: 220, size: 82, bg: "#124438" });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.38), new THREE.MeshStandardMaterial({ map: signA, roughness: 0.7 })); sm.position.set(-17.2, 2.15, -32.2); sm.rotation.y = -0.55; scene.add(sm);
  box(scene, darkMetalMat, -17.35, 0.9, -32.35, 0.12, 1.8, 0.12, { cast: true });
}

function addWorldLabels(scene, factory, landmarks) {
  const labels = [
    ["办公楼", "ADMINISTRATION", -1, 29.2, -36.1, false],
    ["励志楼", "TEACHING · 2002", 26.5, 22.1, -56.2, false],
    ["腾飞楼", "TEACHING · 2000", 26.9, 19.9, -12.0, false],
    ["启智楼", "TEACHING · 2011", 28.0, 22.0, -89.2, false],
    ["实验楼", "LABORATORY", 16.3, 18.6, -104.1, false],
    ["图书馆 · 尚书房", "LIBRARY · 2001", -19.8, 16.1, -85.4, false],
    ["润心楼", "STREET BUILDING · 2005", -44.2, 28.2, -61.9, false],
    ["勤志楼", "GENERAL AFFAIRS · 2007", -50.6, 15.5, -20.0, false],
    ["卓然楼", "DINING & RESIDENCE · 2023", 87.4, 25.4, -23.5, false],
    ["校园体育馆", "CAMPUS GYM · 2019", 93.1, 22.1, 88.3, false],
    ["辅仁园", "FUREN GARDEN", -20.3, 10.6, -60.2, true],
    ["辅豫园", "FUYU GARDEN", -22.4, 12.1, -16.5, true],
    ["青枫庭院 · 大枫树", "QINGFENG COURTYARD", 29.8, 17.0, -34.8, true],
    ["400m 标准运动场", "ATHLETICS TRACK · 2009", 27.2, 11.5, 68.5, true],
    ["六片篮球场", "BASKETBALL COURTS", 92.4, 9.2, 20.1, true],
    ["小足球场", "MINI PITCH", 92.4, 8.7, 57.1, true],
  ];
  for (const [text, sub, x, y, z, small] of labels) {
    const sp = createTextSprite(factory, text, sub, { scale: small ? 0.68 : 0.92, height: small ? 1.6 : 2.2, size: small ? 56 : 64 });
    sp.position.set(x, y, z);
    scene.add(sp);
  }
  for (const l of landmarks) {
    const sp = createTextSprite(factory, l.name, l.sub, { scale: l.context ? 0.9 : 1.25, bg: l.context ? "rgba(15,50,42,.82)" : "rgba(16,54,48,.94)", accent: l.context ? "#a7c5b7" : "#ffb84a", size: 58 });
    sp.position.set(l.x, l.y, l.z); scene.add(sp);
  }
}

export function createMinimapModel(world) {
  return {
    bounds: WORLD_BOUNDS,
    campusPolygon: world.campusPolygon,
    buildings: world.mapBuildings,
    pois: NAV_POIS,
    track: SCENE_DATA.outdoor.find((o) => o.id === "track"),
    thirdTrack: THIRD_SCHOOL_TRACK,
    h: { x: -148.5, z: 202.4 },
    x: { z: 202.4 },
  };
}
