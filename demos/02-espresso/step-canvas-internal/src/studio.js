import * as THREE from 'three';

export function createStudio(scene, textures, renderer) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({
    color: '#ddd7ca', map: textures.limestone, bumpMap: textures.limestoneBump, bumpScale: .02, roughness: .92, metalness: 0,
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.015;
  floor.receiveShadow = true;
  scene.add(floor);

  const profile = [];
  for (let i = 0; i <= 12; i++) profile.push(new THREE.Vector2(0, 18 - i * 2));
  for (let i = 1; i <= 14; i++) {
    const a = i / 14 * Math.PI / 2;
    profile.push(new THREE.Vector2(4 - Math.cos(a) * 4, -6 - Math.sin(a) * 4));
  }
  for (let i = 1; i <= 8; i++) profile.push(new THREE.Vector2(4 + i * 2, -10));
  const positions = [];
  const uvs = [];
  const indices = [];
  const xSegments = 12;
  for (let ix = 0; ix <= xSegments; ix++) {
    const x = -32 + ix / xSegments * 64;
    for (let ip = 0; ip < profile.length; ip++) {
      positions.push(x, profile[ip].x, profile[ip].y);
      uvs.push(ix / xSegments * 8, ip / (profile.length - 1) * 6);
    }
  }
  for (let ix = 0; ix < xSegments; ix++) {
    for (let ip = 0; ip < profile.length - 1; ip++) {
      const a = ix * profile.length + ip;
      const b = a + profile.length;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const cyclorama = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: '#e5dfd3', roughness: .98, metalness: 0, side: THREE.DoubleSide }));
  cyclorama.receiveShadow = true;
  scene.add(cyclorama);

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.72, 3.78, .11, 128), new THREE.MeshStandardMaterial({
    color: '#d9d2c4', map: textures.limestone, bumpMap: textures.limestoneBump, bumpScale: .015, roughness: .84, metalness: .02,
  }));
  platform.position.y = .035;
  platform.castShadow = true;
  platform.receiveShadow = true;
  scene.add(platform);

  const platformEdge = new THREE.Mesh(new THREE.TorusGeometry(3.735, .025, 10, 128), new THREE.MeshStandardMaterial({ color: '#c7bfaf', roughness: .68, metalness: .08 }));
  platformEdge.rotation.x = Math.PI / 2;
  platformEdge.position.y = .086;
  scene.add(platformEdge);

  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 5.1), new THREE.MeshBasicMaterial({
    map: textures.shadow, transparent: true, opacity: .55, depthWrite: false, blending: THREE.NormalBlending,
  }));
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, .098, .1);
  scene.add(contactShadow);

  const hemi = new THREE.HemisphereLight('#fff5e2', '#756a5b', .85);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#fff1dc', 2.25);
  key.position.set(-4.5, 8, 6.5);
  key.castShadow = true;
  key.shadow.mapSize.set(512, 512);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -5;
  key.shadow.camera.near = .5;
  key.shadow.camera.far = 24;
  key.shadow.bias = -.00035;
  key.shadow.normalBias = .025;
  key.shadow.radius = 4;
  key.target.position.set(0, 2.3, 0);
  scene.add(key, key.target);

  // The PMREM studio environment supplies fill and rim; one shadowed key keeps
  // the software WebGL path inexpensive without flattening the metal.
  const fill = new THREE.DirectionalLight('#e8f0ee', 0);
  const rim = new THREE.DirectionalLight('#ffd7a4', 0);

  return { floor, platform, contactShadow, key, fill, rim };
}
