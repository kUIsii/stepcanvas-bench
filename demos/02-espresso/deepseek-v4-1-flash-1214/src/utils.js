import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function setPart(group, id) {
  group.userData.partId = id;
  group.traverse((o) => { if (o.isMesh) o.userData.partId = o.userData.partId || id; });
  return group;
}

export function addMesh(parent, geometry, material, { pos, rot, scale, cast = true, receive = true, name = '', renderOrder } = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) {
    if (typeof scale === 'number') m.scale.setScalar(scale);
    else m.scale.set(scale[0], scale[1], scale[2]);
  }
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (name) m.name = name;
  if (renderOrder !== undefined) m.renderOrder = renderOrder;
  parent.add(m);
  return m;
}

export function rbox(w, h, d, r = 0.05, seg = 4) {
  return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) * 0.48));
}

export function box(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}

export function cyl(rTop, rBot, h, seg = 32, open = false) {
  return new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open);
}

export function sphere(r, w = 32, h = 20) {
  return new THREE.SphereGeometry(r, w, h);
}

export function torus(r, tube, radial = 12, tubular = 48, arc = Math.PI * 2) {
  return new THREE.TorusGeometry(r, tube, radial, tubular, arc);
}

export function lathe(points, segments = 48) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

/** Cylinder aligned from point a to point b. */
export function cylinderBetween(a, b, rTop, rBot, material, radialSeg = 24, parent = null) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSeg, 1, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}

/** Smooth tube through points. */
export function tube(points, radius, material, { closed = false, tubularSegments = 64, radialSegments = 12, tension = 0.5, curveType = 'catmullrom', parent = null } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (Array.isArray(p) ? new THREE.Vector3(...p) : p)), closed, curveType, tension);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (parent) parent.add(mesh);
  return mesh;
}

export function boltRing(parent, material, { radius = 0.3, count = 6, y = 0, z = 0, x = 0, axis = 'y', boltR = 0.035, boltH = 0.04 } = {}) {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const geo = new THREE.CylinderGeometry(boltR, boltR, boltH, 6);
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    if (axis === 'y') {
      m.position.set(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius);
    } else if (axis === 'z') {
      m.position.set(x + Math.cos(a) * radius, y + Math.sin(a) * radius, z);
      m.rotation.x = Math.PI / 2;
    }
    group.add(m);
  }
  parent.add(group);
  return group;
}

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function clamp(v, a = 0, b = 1) {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
