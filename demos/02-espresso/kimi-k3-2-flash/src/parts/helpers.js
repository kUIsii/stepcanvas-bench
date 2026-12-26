import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function rbox(w, h, d, radius = 0.04, segments = 3) {
  const r = Math.min(radius, Math.min(w, h, d) * 0.45);
  return new RoundedBoxGeometry(w, h, d, segments, r);
}

export function mesh(geo, material, x = 0, y = 0, z = 0, castShadow = true, receiveShadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  return m;
}

export function rboxMesh(w, h, d, radius, material, x = 0, y = 0, z = 0) {
  return mesh(rbox(w, h, d, radius), material, x, y, z);
}

// 以点数组生成圆角回转体（绕 Y 轴，profile 为 [r, y] 序列）
export function lathe(profile, material, segments = 48) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segments);
  return mesh(geo, material);
}

// 沿控制点生成平滑圆管
export function pipe(points, radius, material, tubularSegments = 48, radialSegments = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))), false, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return mesh(geo, material);
}

// 六角螺母/接头，轴向沿 Y
export function hexNut(r, height, material) {
  const m = mesh(new THREE.CylinderGeometry(r, r, height, 6), material);
  return m;
}

// 在法兰圆周布置六角螺栓
export function addBoltCircle(group, count, ringR, boltR, boltH, y, material, axis = 'y') {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const b = hexNut(boltR, boltH, material);
    if (axis === 'y') {
      b.position.set(Math.cos(a) * ringR, y, Math.sin(a) * ringR);
    } else if (axis === 'z') {
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * ringR, Math.sin(a) * ringR, y);
    } else {
      b.rotation.z = Math.PI / 2;
      b.position.set(y, Math.cos(a) * ringR, Math.sin(a) * ringR);
    }
    group.add(b);
  }
}

export class HelixCurve extends THREE.Curve {
  constructor(radius, length, turns, axis = 'y', phase = 0) {
    super();
    this.radius = radius; this.length = length; this.turns = turns; this.axis = axis; this.phase = phase;
  }
  getPoint(t, target = new THREE.Vector3()) {
    const a = this.phase + t * this.turns * Math.PI * 2;
    const h = (t - 0.5) * this.length;
    if (this.axis === 'y') return target.set(Math.cos(a) * this.radius, h, Math.sin(a) * this.radius);
    if (this.axis === 'z') return target.set(Math.cos(a) * this.radius, Math.sin(a) * this.radius, h);
    return target.set(h, Math.cos(a) * this.radius, Math.sin(a) * this.radius);
  }
}

export function coil(radius, length, turns, tubeRadius, material, axis = 'y') {
  const curve = new HelixCurve(radius, length, turns, axis);
  const geo = new THREE.TubeGeometry(curve, turns * 26, tubeRadius, 10, false);
  return mesh(geo, material);
}

// 标记可点选零件 id（不覆盖已标记的子零件）
export function tagPart(group, partId) {
  group.traverse((o) => {
    if (o.isMesh && !o.userData.partId) {
      o.userData.partId = partId;
      o.castShadow = o.material && o.material.transparent ? false : true;
    }
  });
}

// 设置材质角色以便皮肤切换
export function setRole(obj, role) {
  obj.traverse((o) => {
    if (o.isMesh) o.userData.role = role;
  });
  return obj;
}
