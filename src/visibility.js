import * as THREE from "../vendor/three/three.module.js";

const _projScreenMatrix = new THREE.Matrix4();
const _cameraPosition = new THREE.Vector3();

function worldSphere(object) {
  if (object.isInstancedMesh) {
    if (typeof object.computeBoundingSphere === "function") object.computeBoundingSphere();
    return object.boundingSphere ? object.boundingSphere.clone().applyMatrix4(object.matrixWorld) : null;
  }
  if (object.isMesh) {
    const geometry = object.geometry;
    if (!geometry) return null;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    return geometry.boundingSphere.clone().applyMatrix4(object.matrixWorld);
  }
  if (object.isSprite) {
    // 楼名/标语 Sprite：按其屏幕尺寸构造包围球参与距离+视锥剔除，
    // 否则宿主楼体裁剪后标签会悬空漂浮在天空里。
    const s = Math.max((object.scale && object.scale.x) || 1, (object.scale && object.scale.y) || 1) * 0.6;
    object.updateWorldMatrix(true, false);
    return new THREE.Sphere(new THREE.Vector3().setFromMatrixPosition(object.matrixWorld), s);
  }
  return null;
}

export class VisibilityOptimizer {
  constructor(camera, { maxDistance = 390, interiorKeepRadius = 60 } = {}) {
    this.camera = camera;
    this.maxDistance = maxDistance;
    this.interiorKeepRadius = interiorKeepRadius;
    this.frustum = new THREE.Frustum();
    this.entries = [];
    this.inside = false;
    this.anchor = null;
    this.frameVisible = 0;
    this.frameCulled = 0;
  }

  addRoots(objects, maxDistance = this.maxDistance) {
    for (const object of objects) {
      if (!object || this.entries.some((entry) => entry.object === object)) continue;
      if (object.isLight || object.userData?.preserveDuringInterior) continue;
      object.updateWorldMatrix(true, false);
      const sphere = worldSphere(object);
      if (sphere && !Number.isFinite(sphere.radius)) continue;
      this.entries.push({
        object,
        sphere,
        baseVisible: object.visible,
        maxDistance,
        visible: object.visible,
      });
    }
    return this.entries.length;
  }

  setInteriorMode(inside, anchor = null) {
    this.inside = Boolean(inside);
    this.anchor = anchor;
  }

  update() {
    this.camera.updateMatrixWorld(true);
    _projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(_projScreenMatrix);
    _cameraPosition.setFromMatrixPosition(this.camera.matrixWorld);
    let visible = 0;
    const limit = this.inside ? this.interiorKeepRadius : this.maxDistance;
    const indoor = this.inside && this.anchor;
    for (const entry of this.entries) {
      if (!entry.baseVisible) {
        entry.object.visible = false;
        entry.visible = false;
        continue;
      }
      let keep;
      if (entry.sphere) {
        const distance = _cameraPosition.distanceTo(entry.sphere.center);
        keep = distance - entry.sphere.radius <= limit && this.frustum.intersectsSphere(entry.sphere);
        if (keep && indoor) {
          // 室内保留集：以玩家实时位置为锚点，近距室外仍然可见（门洞/窗外是真实校园）。
          const da = Math.hypot(entry.sphere.center.x - this.anchor.x, entry.sphere.center.z - this.anchor.z);
          keep = da - entry.sphere.radius <= this.interiorKeepRadius + 25;
        }
      } else {
        keep = !indoor;
      }
      if (keep !== entry.visible) {
        entry.object.visible = keep;
        entry.visible = keep;
      }
      if (keep) visible++;
    }
    this.frameVisible = visible;
    this.frameCulled = this.entries.length - visible;
  }

  snapshot() {
    return {
      tracked: this.entries.length,
      visible: this.frameVisible,
      culled: this.frameCulled,
      interiorIsolation: this.inside,
      maxDistance: this.maxDistance,
    };
  }
}
