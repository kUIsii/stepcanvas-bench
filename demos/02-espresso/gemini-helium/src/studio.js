import * as THREE from 'three';

/**
 * Builds a warm commercial product-photography PMREM environment map
 * with softbox strips, overhead diffuser, warm floor bounce, and subtle
 * dark negative-fill cards so chrome and brushed steel look dimensional.
 */
export function buildStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#cfc6ba');

  // Enclosing soft studio shell with warm vertical gradient feel
  const shellGeo = new THREE.SphereGeometry(24, 24, 16);
  const shellMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color('#f7f2ea') },
      midColor: { value: new THREE.Color('#ddd4c8') },
      botColor: { value: new THREE.Color('#9c8e7d') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 botColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(midColor, topColor, pow(h, 0.72))
          : mix(midColor, botColor, pow(-h, 0.65));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(shellGeo, shellMat));

  const addPanel = (w, h, color, intensity, pos, lookAt) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      })
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(m);
  };

  // Large overhead warm-white diffuser bank
  addPanel(14, 9, '#fff9f0', 2.4, [0, 10, 1.5], [0, 0, 0]);
  // Key vertical strip softbox (front-right) — gives sharp studio chrome streak
  addPanel(2.8, 10, '#fffaf2', 3.8, [7.5, 4.2, 6.2], [0, 2, 0]);
  // Secondary narrow highlight strip (front-left)
  addPanel(1.6, 8.5, '#f2f5fa', 2.3, [-8.0, 4.6, 5.2], [0, 2, 0]);
  // Warm rim strip behind right
  addPanel(3.6, 7.5, '#ffebd2', 3.0, [5.8, 5.0, -7.8], [0, 2, 0]);
  // Cool-neutral back fill strip left
  addPanel(4.5, 6.5, '#ebe7e0', 1.7, [-6.5, 4.5, -7.2], [0, 2, 0]);

  // Negative fill flags (stronger matte dark cards give razor-sharp commercial reflections on E61 chrome!)
  addPanel(5.0, 10.0, '#14100d', 1.0, [4.2, 2.8, -2.2], [0, 2, 0]);
  addPanel(4.2, 9.0, '#1b1612', 1.0, [-4.5, 2.6, 0.9], [0, 2, 0]);
  addPanel(6.2, 4.0, '#1c1611', 1.0, [0, 1.3, 8.2], [0, 2, 0]);
  addPanel(3.4, 7.5, '#191410', 1.0, [2.2, 3.0, 8.6], [0, 2, 0]);

  // Subtle warm floor bounce ring
  addPanel(16, 16, '#cbbda9', 0.9, [0, -6.5, 0], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  shellGeo.dispose();
  shellMat.dispose();
  return rt.texture;
}

/**
 * Generates a fine warm limestone / plaster micro-speckle texture for the cyclorama floor.
 */
function createFloorTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#e5ddd2';
  ctx.fillRect(0, 0, size, size);

  let s = 4201;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 6500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 0.6 + rnd() * 1.8;
    const alpha = 0.015 + rnd() * 0.025;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(110, 92, 72, ${alpha})` : `rgba(255, 250, 242, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a subtle radial vignette contact shadow / studio plinth tone texture.
 */
function createFloorTintTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 28, 256, 256, 250);
  g.addColorStop(0.0, 'rgba(135, 112, 86, 0.24)');
  g.addColorStop(0.32, 'rgba(155, 134, 108, 0.10)');
  g.addColorStop(0.65, 'rgba(180, 165, 146, 0.03)');
  g.addColorStop(1.0, 'rgba(180, 165, 146, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates the warm seamless Italian studio cyclorama sweep, floor, and lighting rig.
 */
export function buildStudio(scene) {
  const group = new THREE.Group();
  group.name = 'studio';

  // Seamless curved studio cyclorama sky dome gradient
  const bgGeo = new THREE.SphereGeometry(52, 48, 32);
  const bgMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#dbd2c5') },
      uHorizon: { value: new THREE.Color('#f2ece3') },
      uBottom: { value: new THREE.Color('#d9cfc0') },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vPos;
      void main() {
        float y = normalize(vPos).y;
        float distH = clamp(abs(y) * 1.45, 0.0, 1.0);
        vec3 target = y >= 0.0 ? uTop : uBottom;
        vec3 col = mix(uHorizon, target, smoothstep(0.0, 1.0, distH));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const bgDome = new THREE.Mesh(bgGeo, bgMat);
  bgDome.renderOrder = -10;
  group.add(bgDome);

  // Subtle fog blending far floor into cyclorama horizon
  scene.fog = new THREE.Fog('#eae2d7', 20, 44);

  // Large seamless studio floor plane receiving crisp-soft shadows
  const floorTex = createFloorTexture();
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#ece5db',
    map: floorTex,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.35,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(36, 96), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle warm contact shadow decal directly beneath the machine
  const contactMat = new THREE.MeshBasicMaterial({
    map: createFloorTintTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const contactPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 8.6), contactMat);
  contactPlane.rotation.x = -Math.PI / 2;
  contactPlane.position.set(0.0, 0.002, 0.15);
  group.add(contactPlane);

  // Extremely restrained showroom brass-inlaid floor hairline ring
  const ringGeo = new THREE.RingGeometry(3.26, 3.282, 128);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#a38968',
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0.0, 0.003, 0.05);
  group.add(ring);

  scene.add(group);

  // Calibrated 3-point warm showroom lighting rig
  const hemi = new THREE.HemisphereLight('#fffaf2', '#bda88e', 0.85);
  scene.add(hemi);

  // Key directional light (front-right elevated, casting clean soft shadow toward back-left)
  const key = new THREE.DirectionalLight('#fff5e6', 2.15);
  key.position.set(7.5, 11.2, 7.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 28;
  key.shadow.camera.left = -8.0;
  key.shadow.camera.right = 8.0;
  key.shadow.camera.top = 8.5;
  key.shadow.camera.bottom = -6.0;
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4.2;
  scene.add(key);

  // Cool soft fill light from front-left (prevents muddy dark shadows on stainless left flank)
  const fill = new THREE.DirectionalLight('#e3e9f2', 0.78);
  fill.position.set(-7.5, 5.2, 4.8);
  scene.add(fill);

  // Warm rim/backlight from rear-right to trace top cup rail & walnut curves
  const rim = new THREE.DirectionalLight('#ffe4c2', 1.15);
  rim.position.set(3.8, 6.2, -8.5);
  scene.add(rim);

  // Low front specular kick so E61 chrome & gauges catch gentle light
  const bounce = new THREE.PointLight('#fff3e0', 3.2, 11, 2);
  bounce.position.set(-0.6, 2.2, 4.9);
  scene.add(bounce);

  return {
    group,
    bgMat,
    floorMat,
    setStudioTint(hex) {
      const c = new THREE.Color(hex);
      const top = c.clone().offsetHSL(0, 0.01, -0.05);
      const hor = c.clone().offsetHSL(0, -0.02, 0.045);
      const bot = c.clone().offsetHSL(0, 0.02, -0.075);
      bgMat.uniforms.uTop.value.copy(top);
      bgMat.uniforms.uHorizon.value.copy(hor);
      bgMat.uniforms.uBottom.value.copy(bot);
      floorMat.color.copy(c).offsetHSL(0, -0.01, 0.015);
      if (scene.fog) scene.fog.color.copy(hor).lerp(c, 0.35);
    },
  };
}
