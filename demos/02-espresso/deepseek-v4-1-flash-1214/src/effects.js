import * as THREE from 'three';

function particleMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map } },
    vertexShader: /* glsl */`
      attribute float aAlpha;
      attribute float aSize;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (350.0 / max(0.1, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a;
        if (a < 0.008) discard;
        gl_FragColor = vec4(vec3(1.0, 0.972, 0.935), a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
  });
}

/* ---------------- cup steam ---------------- */
function createCupSteam(map) {
  const COUNT = 150;
  const positions = new Float32Array(COUNT * 3);
  const alphas = new Float32Array(COUNT);
  const sizes = new Float32Array(COUNT);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const points = new THREE.Points(geo, particleMaterial(map));
  points.frustumCulled = false;
  points.renderOrder = 12;

  const fresh = (warm) => {
    const life = 1.9 + Math.random() * 1.7;
    return {
      age: warm ? Math.random() * life : 0,
      life,
      angle: Math.random() * Math.PI * 2,
      radius: 0.025 + Math.random() * 0.11,
      swirl: (Math.random() - 0.5) * 2.4,
      phase: Math.random() * 6.28,
      speed: 0.34 + Math.random() * 0.3,
      driftX: (Math.random() - 0.5) * 0.11,
      driftZ: (Math.random() - 0.5) * 0.07,
      scale: 0.6 + Math.random() * 0.7,
    };
  };
  const parts = Array.from({ length: COUNT }, () => fresh(true));

  function update(dt, origin, intensity) {
    for (let i = 0; i < COUNT; i++) {
      const p = parts[i];
      p.age += dt;
      if (p.age > p.life) Object.assign(p, fresh(false));
      const k = p.age / p.life;
      const rad = p.radius * (0.4 + 0.95 * k);
      const a = p.angle + p.age * p.swirl;
      positions[i * 3] = origin.x + Math.cos(a) * rad + p.age * p.driftX + Math.sin(p.age * 1.7 + p.phase) * 0.025;
      positions[i * 3 + 1] = origin.y - 0.035 + p.age * p.speed + 0.018 * Math.sin(p.age * 2.3 + p.phase);
      positions[i * 3 + 2] = origin.z + Math.sin(a) * rad + p.age * p.driftZ;
      const fade = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 0.85) * (1 - 0.18 * k);
      alphas[i] = intensity * 0.95 * fade;
      sizes[i] = (0.2 + 0.76 * k) * p.scale;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }
  return { points, update };
}

/* ---------------- steam wand mist ---------------- */
function createWandMist(map) {
  const COUNT = 140;
  const positions = new Float32Array(COUNT * 3);
  const alphas = new Float32Array(COUNT);
  const sizes = new Float32Array(COUNT);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const points = new THREE.Points(geo, particleMaterial(map));
  points.frustumCulled = false;
  points.renderOrder = 12;

  const jet = new THREE.Vector3(0.12, -0.92, 0.22).normalize();
  const fresh = (warm) => {
    const rise = Math.random() < 0.4;
    const life = (rise ? 1.0 : 0.75) + Math.random() * 0.65;
    return {
      age: warm ? Math.random() * life : 0,
      life,
      rise,
      speed: 0.52 + Math.random() * 0.46,
      angle: Math.random() * Math.PI * 2,
      lateral: 0.08 + Math.random() * 0.22,
      swirl: (Math.random() - 0.5) * 2.6,
      phase: Math.random() * 6.28,
      scale: 0.55 + Math.random() * 0.7,
    };
  };
  const parts = Array.from({ length: COUNT }, () => fresh(true));

  function update(dt, origin, intensity) {
    for (let i = 0; i < COUNT; i++) {
      const p = parts[i];
      p.age += dt;
      if (p.age > p.life) Object.assign(p, fresh(false));
      const k = p.age / p.life;
      const spread = p.lateral * (0.18 + k * 1.35);
      const a = p.angle + p.age * p.swirl;
      const sx = Math.cos(a) * spread, sz = Math.sin(a) * spread * 0.85;
      if (p.rise) {
        // part of the steam billows back up around the wand
        positions[i * 3] = origin.x + 0.06 + sx * 1.15 + 0.05 * p.age * Math.sin(p.phase + p.age * 2.2);
        positions[i * 3 + 1] = origin.y - 0.03 + p.age * (0.48 + p.speed * 0.42) + 0.03 * Math.sin(p.age * 3 + p.phase);
        positions[i * 3 + 2] = origin.z - 0.02 + sz * 1.0 + 0.04 * p.age * Math.cos(p.phase);
      } else {
        const dist = p.age * p.speed;
        positions[i * 3] = origin.x + jet.x * dist + sx + 0.04 * p.age * Math.sin(p.phase);
        positions[i * 3 + 1] = origin.y + jet.y * dist + 0.58 * p.age * p.age + 0.02 * Math.sin(p.age * 3 + p.phase);
        positions[i * 3 + 2] = origin.z + jet.z * dist + sz;
      }
      const fade = Math.pow(Math.sin(Math.PI * Math.min(1, k)), 0.8) * (1 - 0.2 * k);
      alphas[i] = intensity * (p.rise ? 0.58 : 0.62) * fade;
      sizes[i] = (p.rise ? 0.2 + 0.78 * k : 0.18 + 0.72 * k) * p.scale;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  }
  return { points, update };
}

/* ---------------- coffee streams ---------------- */
function createStreams(mats) {
  const group = new THREE.Group();
  group.name = 'coffee-streams';
  const geo = new THREE.CylinderGeometry(0.014, 0.024, 1, 10, 1, false);
  const meshes = [0, 1].map(() => {
    const m = new THREE.Mesh(geo, mats.stream);
    m.visible = false;
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 3;
    group.add(m);
    return m;
  });
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();

  function setOne(mesh, start, end, flow, time, seed) {
    if (flow <= 0.01) { mesh.visible = false; return; }
    dir.subVectors(end, start);
    const len = dir.length();
    if (len < 0.005) { mesh.visible = false; return; }
    mesh.visible = true;
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    const wobble = 0.86 + 0.12 * Math.sin(time * 17 + seed) + 0.05 * Math.sin(time * 31 + seed * 2.1);
    const r = flow * wobble;
    mesh.scale.set(r, len, r);
  }

  function update(sl, sr, el, er, flow, time) {
    setOne(meshes[0], sl, el, flow, time, 0.3);
    setOne(meshes[1], sr, er, flow, time, 2.1);
    if (mats.stream.map) mats.stream.map.offset.y -= 0.016;
  }

  return { group, update };
}

export function createEffects(mats, textures) {
  const particleTex = textures.particleTex;
  const cupSteam = createCupSteam(particleTex);
  const wandMist = createWandMist(particleTex);
  const streams = createStreams(mats);
  return { cupSteam, wandMist, streams };
}
