import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function roundedBox(width, height, depth, radius, material, segments = 4) {
  const geometry = new RoundedBoxGeometry(width, height, depth, segments, Math.min(radius, width / 2, height / 2, depth / 2));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function cylinder(radiusTop, radiusBottom, height, material, segments = 48, open = false) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments, 1, open), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function sphere(radius, material, segments = 32) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, Math.max(16, segments / 2)), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function torus(radius, tube, material, radialSegments = 12, tubularSegments = 64, arc = Math.PI * 2) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments, arc), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function lathe(points, material, segments = 64) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function tube(points, radius, material, tubularSegments = 64, radialSegments = 10, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.isVector3 ? p : new THREE.Vector3(...p)), closed, 'catmullrom', .25);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, closed), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function bolt(radius = .035, material) {
  const head = cylinder(radius, radius, .025, material, 6);
  const slot = roundedBox(radius * 1.25, .006, .008, .002, new THREE.MeshBasicMaterial({ color: '#3b3832' }), 1);
  slot.position.y = .015;
  head.add(slot);
  return head;
}

export function makeTextTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function addEdges(mesh, color = '#6f6b62', opacity = .22) {
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, 32),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
  );
  mesh.add(edges);
  return edges;
}

export function makePartGroup(name, info = null) {
  const group = new THREE.Group();
  group.name = name;
  if (info) group.userData.partInfo = info;
  return group;
}

export function anchor(parent, position) {
  const object = new THREE.Object3D();
  object.position.set(...position);
  parent.add(object);
  return object;
}
