import * as THREE from 'three';

export const smoothstep = (a, b, x) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------------- 预设机位 ----------------
export const CAMERA_PRESETS = {
  main: { pos: [9.5, 7.4, 13.2], target: [-0.30, 2.50, 0.55], fov: 36 },
  group: { pos: [-4.13, 3.15, 7.78], target: [0.0, 2.5, 3.2], fov: 35 },
  gauge: { pos: [-0.78, 3.88, 8], target: [-0.15, 4.3, 2.05], fov: 35 },
  explode: { pos: [14.12, 15.2, 14.67], target: [1.0, 2.9, 2.0], fov: 38 },
  top: { pos: [2.4, 11.2, 4.6], target: [0.0, 5.0, -0.55], fov: 35 },
  brew: { pos: [4.53, 3.63, 14.67], target: [0.1, 2.5, 2.5], fov: 34 },
};

export class CameraRig {
  constructor(camera, controls) {
    this.camera = camera;
    this.controls = controls;
    this.anim = null;

    controls.addEventListener('start', () => {
      // 用户手动拖拽时立即接管相机
      this.anim = null;
    });
  }

  goTo(name, instant = false) {
    const p = CAMERA_PRESETS[name] || CAMERA_PRESETS.main;
    const endPos = new THREE.Vector3(...p.pos);
    const endTarget = new THREE.Vector3(...p.target);
    if (instant) {
      this.anim = null;
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.camera.fov = p.fov;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      return;
    }
    this.anim = {
      start: performance.now(),
      duration: 1150,
      fromPos: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      fromFov: this.camera.fov,
      endPos, endTarget, endFov: p.fov,
    };
  }

  update() {
    if (!this.anim) return;
    const a = this.anim;
    const t = Math.min(1, (performance.now() - a.start) / a.duration);
    const k = easeInOutCubic(t);
    this.camera.position.lerpVectors(a.fromPos, a.endPos, k);
    this.controls.target.lerpVectors(a.fromTarget, a.endTarget, k);
    this.camera.fov = THREE.MathUtils.lerp(a.fromFov, a.endFov, k);
    this.camera.updateProjectionMatrix();
    if (t >= 1) this.anim = null;
  }
}

// ---------------- 粒子蒸汽/水雾系统（自定义 Shader Points） ----------------
class MistSystem {
  constructor(scene, spriteTex, count, { color = 0xffffff } = {}) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.age = new Float32Array(count);
    this.life = new Float32Array(count);
    this.size0 = new Float32Array(count);
    this.size1 = new Float32Array(count);
    this.alphaMax = new Float32Array(count);
    this.seed = new Float32Array(count);

    this.aSize = new Float32Array(count);
    this.aAlpha = new Float32Array(count);
    this.aRot = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      this.life[i] = 0;
      this.age[i] = 999;
      this.pos[i * 3 + 1] = -100;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.aAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aRot', new THREE.BufferAttribute(this.aRot, 1).setUsage(THREE.DynamicDrawUsage));

    this.uniforms = {
      uMap: { value: spriteTex },
      uScale: { value: 1100 },
      uColor: { value: new THREE.Color(color) },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        uniform float uScale;
        varying float vAlpha;
        varying float vRot;
        void main() {
          vAlpha = aAlpha;
          vRot = aRot;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 0.0, 230.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        varying float vAlpha;
        varying float vRot;
        void main() {
          if (vAlpha <= 0.002) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          uv = mat2(c, -s, s, c) * uv + 0.5;
          float a = texture2D(uMap, uv).a * vAlpha;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    scene.add(this.points);

    this.cursor = 0;
    this.geo = geo;
  }

  spawn(origin, opts) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.count;
    this.pos[i * 3] = origin.x + (Math.random() - 0.5) * (opts.spread || 0.05);
    this.pos[i * 3 + 1] = origin.y + (Math.random() - 0.5) * (opts.spreadY || 0.02);
    this.pos[i * 3 + 2] = origin.z + (Math.random() - 0.5) * (opts.spread || 0.05);

    this.vel[i * 3] = (Math.random() - 0.5) * opts.vx + (opts.dirX || 0);
    this.vel[i * 3 + 1] = opts.vy[0] + Math.random() * (opts.vy[1] - opts.vy[0]);
    this.vel[i * 3 + 2] = (Math.random() - 0.5) * opts.vx + (opts.dirZ || 0);

    this.age[i] = 0;
    this.life[i] = opts.life[0] + Math.random() * (opts.life[1] - opts.life[0]);
    this.size0[i] = opts.size0[0] + Math.random() * (opts.size0[1] - opts.size0[0]);
    this.size1[i] = opts.size1[0] + Math.random() * (opts.size1[1] - opts.size1[0]);
    this.alphaMax[i] = opts.alpha * (0.7 + Math.random() * 0.5);
    this.seed[i] = Math.random() * 100;
  }

  update(totalDt, drag = 0.35, buoyancy = 0.08, swayAmp = 0.12) {
    const clamped = Math.min(Math.max(0, totalDt), 0.6);
    const steps = Math.max(1, Math.ceil(clamped / 0.04));
    const h = clamped / steps;
    const damp = Math.exp(-drag * h);

    // 子步积分，保证低帧率下热气依旧按真实时间升腾扩散、不会堆积成团
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < this.count; i++) {
        if (this.age[i] >= this.life[i]) continue;
        this.age[i] += h;
        this.vel[i * 3] *= damp;
        this.vel[i * 3 + 2] *= damp;
        this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * damp + buoyancy * h;

        const sway = Math.sin(this.age[i] * 2.4 + this.seed[i]) * swayAmp;
        this.pos[i * 3] += (this.vel[i * 3] + sway) * h;
        this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * h;
        this.pos[i * 3 + 2] += (this.vel[i * 3 + 2] + Math.cos(this.age[i] * 2.0 + this.seed[i]) * swayAmp * 0.6) * h;
      }
    }

    for (let i = 0; i < this.count; i++) {
      if (this.age[i] >= this.life[i]) { this.aAlpha[i] = 0; continue; }
      const t = this.age[i] / this.life[i];
      this.aSize[i] = THREE.MathUtils.lerp(this.size0[i], this.size1[i], t);
      const fadeIn = Math.min(1, t / 0.22);
      const fadeOut = Math.pow(1 - t, 1.4);
      this.aAlpha[i] = this.alphaMax[i] * fadeIn * fadeOut;
      this.aRot[i] = this.seed[i] + this.age[i] * 0.4;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aRot.needsUpdate = true;
  }
}

// 咖啡液柱流动条纹贴图
function createStreamTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e8e0d8'; ctx.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * 64;
    ctx.fillStyle = i % 2 ? 'rgba(255,250,240,0.75)' : 'rgba(150,130,115,0.45)';
    ctx.fillRect(x, 0, 1 + Math.random() * 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, 3);
  return tex;
}

// ---------------- 展厅动画总控 ----------------
export class ShowroomAnimator {
  constructor(scene, machine, cameraRig, pidScreen, onStateChange) {
    this.scene = scene;
    this.machine = machine;
    this.refs = machine.refs;
    this.cameraRig = cameraRig;
    this.pidScreen = pidScreen;
    this.onStateChange = onStateChange || (() => {});

    // 拆解状态
    this.explodeTarget = 0;
    this.explodeCurrent = 0;

    // 萃取状态
    this.brewActive = false;
    this.brewStartMs = 0;
    this.brewElapsed = 0;
    this.pressureBar = 0;
    this.fillRatio = 0;
    this.leverT = 0;

    // 蒸汽状态
    this.steamOn = false;
    this.boilerBar = 1.8;
    this.knobAngle = 0;
    this.tempC = 93.5;
    this.lastPIDKey = '';

    // 蒸汽粒子系统（微冷蓝白与暖米色背景形成色温对比，更易看清袅袅热气）
    this.cupSteam = new MistSystem(scene, pidScreenSpriteFallback(), 170, { color: 0xe6f3ff });
    this.wandMist = new MistSystem(scene, pidScreenSpriteFallback(), 300, { color: 0xf0f8ff });

    // 咖啡液柱（从双导流嘴到杯内液面）
    this.streamTex = createStreamTexture();
    this.streamMat = new THREE.MeshPhysicalMaterial({
      color: 0x6b2f10, roughness: 0.24, metalness: 0.0,
      clearcoat: 0.25, clearcoatRoughness: 0.2, envMapIntensity: 0.5,
      map: this.streamTex, emissive: 0x2a1004, emissiveIntensity: 0.45,
    });
    this.streams = [];
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.CylinderGeometry(0.026, 0.034, 1, 14, 1, true);
      geo.translate(0, -0.5, 0); // 顶端为 0，向下延伸至 -1
      const m = new THREE.Mesh(geo, this.streamMat);
      m.visible = false;
      m.castShadow = false;
      scene.add(m);
      this.streams.push(m);
    }

    this.tmpA = new THREE.Vector3();
    this.tmpB = new THREE.Vector3();
    this.lastTimeMs = performance.now();
    this.emitCarryCup = 0;
    this.emitCarryWand = 0;
  }

  setExplodeTarget(v) {
    this.explodeTarget = THREE.MathUtils.clamp(v, 0, 1);
  }

  toggleBrew(force) {
    const next = typeof force === 'boolean' ? force : !this.brewActive;
    if (next === this.brewActive) return;
    this.brewActive = next;
    if (next) {
      // 开始萃取时若处于拆解态，先自动复位外壳以确保萃取演示在完整机身上进行
      if (this.explodeTarget > 0.02) this.setExplodeTarget(0);
      this.brewStartMs = performance.now();
      if (this.fillRatio >= 0.85) this.fillRatio = 0; // 接近满杯后重按开始新一杯
      // 平滑切换到萃取演示构图（压力表 + 液柱 + 杯中 Crema 同框）
      this.cameraRig.goTo('brew');
      this.onStateChange('brew', true);
    } else {
      this.onStateChange('brew', false);
    }
  }

  toggleSteam(force) {
    const next = typeof force === 'boolean' ? force : !this.steamOn;
    if (next === this.steamOn) return;
    this.steamOn = next;
    this.onStateChange('steam', next);
  }

  update(nowMs, viewportHeight, cameraFov) {
    const wallDt = Math.max(0.001, (nowMs - this.lastTimeMs) / 1000);
    const realDt = Math.min(5.0, wallDt); // 状态阻尼按真实墙钟收敛，低帧率下截图也准确
    this.lastTimeMs = nowMs;
    const timeSec = nowMs / 1000;

    // 更新粒子尺寸缩放系数（随视口高度与 FOV 精确匹配）
    const scale = viewportHeight / (2 * Math.tan(THREE.MathUtils.degToRad(cameraFov) * 0.5));
    this.cupSteam.uniforms.uScale.value = scale;
    this.wandMist.uniforms.uScale.value = scale;

    // 1. 无级拆解（阻尼逼近 + 按零件错层缓动，保证 0% 与 100% 精确归位）
    this.explodeCurrent += (this.explodeTarget - this.explodeCurrent) * (1 - Math.exp(-realDt * 6.5));
    if (Math.abs(this.explodeTarget - this.explodeCurrent) < 0.0006) this.explodeCurrent = this.explodeTarget;

    for (const item of this.machine.explodeItems) {
      const span = 1 - item.delay;
      const local = THREE.MathUtils.clamp((this.explodeCurrent - item.delay) / span, 0, 1);
      const e = local * local * (3 - 2 * local);
      item.obj.position.set(
        item.basePos.x + item.offset.x * e,
        item.basePos.y + item.offset.y * e,
        item.basePos.z + item.offset.z * e,
      );
      item.obj.rotation.set(
        item.baseRot.x + item.rotOffset.x * e,
        item.baseRot.y + item.rotOffset.y * e,
        item.baseRot.z + item.rotOffset.z * e,
      );
    }

    // 2. 萃取演示状态机（使用真实时钟，保证任何帧率下压力与液面一致）
    if (this.brewActive) {
      this.brewElapsed = (nowMs - this.brewStartMs) / 1000;
    }

    // 拨杆平滑抬起/放下
    const targetLever = this.brewActive ? 1 : 0;
    this.leverT += (targetLever - this.leverT) * (1 - Math.exp(-realDt * 7));
    if (!this.brewActive && this.leverT < 0.002) this.leverT = 0;
    this.refs.setLever(this.leverT);

    // 压力爬升：预浸 0~3.2 bar (0~1.0s)，随后平稳升至 9.0 bar (1.0~3.4s)
    let targetBar = 0;
    if (this.brewActive) {
      const t = this.brewElapsed;
      if (t < 1.0) {
        targetBar = 3.2 * smoothstep(0.05, 1.0, t);
      } else {
        targetBar = 3.2 + (9.0 - 3.2) * smoothstep(1.0, 3.4, t);
      }
      targetBar += Math.sin(timeSec * 9.5) * 0.045 * smoothstep(2.0, 3.5, t);
    }
    this.pressureBar += (targetBar - this.pressureBar) * (1 - Math.exp(-realDt * 10));
    if (!this.brewActive && this.pressureBar < 0.01) this.pressureBar = 0;
    this.refs.brewGauge.setBar(this.pressureBar);

    // 液面升高与 Crema 形成
    if (this.brewActive && this.brewElapsed > 1.4 && this.fillRatio < 0.92) {
      // 约 25–28 秒注至目标杯量，液面缓缓爬升，双股液柱持续注入
      const rate = 0.036 * (1 - 0.45 * this.fillRatio);
      this.fillRatio = Math.min(0.92, this.fillRatio + rate * realDt);
    }
    this.refs.glassCup.setLevel(this.fillRatio, timeSec, this.brewActive && this.fillRatio > 0.005 && this.pressureBar > 4.5);

    // 液柱位置与粗细（连接导流嘴世界坐标与杯内液面）
    const showStreams = this.brewActive && this.pressureBar > 4.6 && this.fillRatio < 0.915 && this.explodeCurrent < 0.03;
    this.streamTex.offset.y -= realDt * 3.8;
    const cupGroup = this.refs.glassCup.group;
    const cupRimWorld = cupGroup.getWorldPosition(this.tmpA);
    // 杯内液面局部高度 -> 世界坐标（取 cupGroup 中心上方表面高度）
    const surfLocalY = this.refs.glassCup.getSurfaceLocalY(this.fillRatio);
    const surfaceWorldY = cupRimWorld.y + surfLocalY;

    this.streams.forEach((s, i) => {
      if (!showStreams) { s.visible = false; return; }
      const tip = this.refs.spoutTips[i].getWorldPosition(this.tmpB);
      // 向杯心轻微聚拢注入
      const targetX = cupRimWorld.x + (tip.x - cupRimWorld.x) * 0.82;
      const targetZ = cupRimWorld.z + (tip.z - cupRimWorld.z) * 0.82;
      const dx = targetX - tip.x, dz = targetZ - tip.z;
      const len = Math.max(0.03, tip.y - surfaceWorldY);
      s.visible = true;
      s.position.copy(tip);
      s.rotation.set(Math.atan2(dz, len) * -1, 0, Math.atan2(dx, len));
      const pulse = 1 + Math.sin(timeSec * 34 + i * 2.1) * 0.11;
      s.scale.set(pulse, Math.hypot(Math.hypot(dx, dz), len), pulse);
    });

    // 3. 锅炉蒸汽压力与旋钮
    const targetBoiler = this.steamOn
      ? 1.28 + Math.sin(timeSec * 26) * 0.14 + Math.sin(timeSec * 53) * 0.06
      : 1.8 + Math.sin(timeSec * 1.4) * 0.02;
    this.boilerBar += (targetBoiler - this.boilerBar) * (1 - Math.exp(-realDt * 5));
    this.refs.boilerGauge.setBar(this.boilerBar);

    const targetKnob = this.steamOn ? Math.PI * 0.8 : 0;
    this.knobAngle += (targetKnob - this.knobAngle) * (1 - Math.exp(-realDt * 8));
    this.refs.steamKnobSpin.rotation.x = this.knobAngle;

    // 4. PID 温度与屏幕刷新（仅在数值变化时重绘）
    const targetTemp = this.brewActive ? 92.8 + 0.7 * Math.min(1, this.brewElapsed / 6) : 93.5;
    this.tempC += (targetTemp - this.tempC) * (1 - Math.exp(-realDt * 2));
    const pidKey = `${this.tempC.toFixed(1)}|${this.brewActive}|${this.steamOn}`;
    if (pidKey !== this.lastPIDKey) {
      this.lastPIDKey = pidKey;
      this.pidScreen.update(this.tempC, this.brewActive, this.steamOn);
    }

    // 5. 热气与水雾粒子发射（发射与物理使用同一真实时间步长，杜绝堆积）
    const cupOrigin = this.tmpA.set(cupRimWorld.x, surfaceWorldY + 0.05, cupRimWorld.z);
    const cupRate = this.brewActive ? 16 : this.fillRatio > 0.1 ? 8 : 0;
    const emitDt = Math.min(wallDt, 0.6);
    this.emitCarryCup += cupRate * emitDt;
    while (this.emitCarryCup >= 1) {
      this.emitCarryCup -= 1;
      this.cupSteam.spawn(cupOrigin, {
        spread: 0.44, spreadY: 0.03, vx: 0.18, vy: [0.70, 1.15],
        life: [2.3, 3.5], size0: [0.17, 0.28], size1: [0.85, 1.3], alpha: 0.62,
      });
    }
    this.cupSteam.update(emitDt, 0.22, 0.14, 0.16);

    if (this.steamOn) {
      const tipPos = this.refs.steamTipAnchor.getWorldPosition(this.tmpB);
      this.emitCarryWand += 95 * emitDt;
      while (this.emitCarryWand >= 1) {
        this.emitCarryWand -= 1;
        this.wandMist.spawn(tipPos, {
          spread: 0.08, spreadY: 0.03, vx: 1.45, vy: [-0.35, 0.65], dirZ: 0.55,
          life: [1.1, 1.9], size0: [0.10, 0.18], size1: [0.52, 0.92], alpha: 0.52,
        });
      }
    }
    // 蒸汽射流向外扩散并在浮力作用下袅袅翻涌
    this.wandMist.update(emitDt, 2.0, 1.2, 0.14);
  }
}

function pidScreenSpriteFallback() {
  return createSharedSmokeTexture();
}

let _smokeTex = null;
function createSharedSmokeTexture() {
  if (_smokeTex) return _smokeTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  // 多层偏心柔云团叠加：既有柔雾透明度又保留蓬松云团轮廓
  const blobs = [[60, 62, 58, 0.48], [45, 52, 36, 0.32], [78, 54, 38, 0.32], [54, 82, 38, 0.3], [82, 78, 32, 0.26]];
  for (const [x, y, r, a] of blobs) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  _smokeTex = new THREE.CanvasTexture(c);
  return _smokeTex;
}
