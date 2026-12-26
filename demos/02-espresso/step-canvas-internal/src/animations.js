import * as THREE from 'three';

const clamp01 = (v) => THREE.MathUtils.clamp(v, 0, 1);
const smooth = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };

export function createExplodeSystem(items) {
  const entries = items.map(({ object, offset, spin }) => ({
    object,
    basePosition: object.position.clone(),
    baseQuaternion: object.quaternion.clone(),
    baseRotation: object.rotation.clone(),
    offset: offset.clone(),
    spin: spin ? spin.clone() : new THREE.Vector3(),
  }));
  return {
    update(amount) {
      const t = smooth(amount);
      for (const entry of entries) {
        entry.object.position.copy(entry.basePosition).addScaledVector(entry.offset, t);
        entry.object.rotation.set(
          entry.baseRotation.x + entry.spin.x * t,
          entry.baseRotation.y + entry.spin.y * t,
          entry.baseRotation.z + entry.spin.z * t,
        );
      }
    },
  };
}

export const CAMERA_PRESETS = {
  overview: { position: [6.9, 5.15, 9.25], target: [0, 2.65, 0], fov: 34 },
  group: { position: [3.45, 3.05, 5.45], target: [0, 2.45, 1.55], fov: 32 },
  gauge: { position: [1.25, 4.15, 5.2], target: [-.15, 3.78, 1.55], fov: 29 },
  explode: { position: [9.2, 6.6, 12.4], target: [0, 3.0, .1], fov: 35 },
  top: { position: [5.6, 9.4, 6.4], target: [0, 4.65, -.05], fov: 34 },
};

export function createCameraRig(camera, controls, viewport) {
  let tween = null;
  let currentView = 'overview';
  const basePosition = new THREE.Vector3();
  const baseTarget = new THREE.Vector3();

  function responsiveFov(fov) {
    const aspect = Math.max(.55, viewport.clientWidth / Math.max(1, viewport.clientHeight));
    return fov + Math.max(0, 1.25 - aspect) * 13;
  }

  function setView(key, instant = false) {
    const preset = CAMERA_PRESETS[key] || CAMERA_PRESETS.overview;
    currentView = key;
    const endPosition = new THREE.Vector3(...preset.position);
    const endTarget = new THREE.Vector3(...preset.target);
    const fov = responsiveFov(preset.fov);
    if (instant) {
      camera.position.copy(endPosition);
      controls.target.copy(endTarget);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      controls.update();
      tween = null;
      return;
    }
    tween = {
      startPosition: camera.position.clone(), endPosition,
      startTarget: controls.target.clone(), endTarget,
      startFov: camera.fov, endFov: fov,
    };
  }

  function update(delta) {
    if (tween) {
      const alpha = 1 - Math.exp(-delta * 4.6);
      camera.position.lerp(tween.endPosition, alpha);
      controls.target.lerp(tween.endTarget, alpha);
      camera.fov = THREE.MathUtils.lerp(camera.fov, tween.endFov, alpha);
      camera.updateProjectionMatrix();
      if (camera.position.distanceTo(tween.endPosition) < .008 && controls.target.distanceTo(tween.endTarget) < .008) tween = null;
    }
    controls.update();
  }

  function resize() {
    const preset = CAMERA_PRESETS[currentView] || CAMERA_PRESETS.overview;
    camera.aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight);
    camera.fov = responsiveFov(preset.fov);
    camera.updateProjectionMatrix();
  }

  controls.addEventListener('start', () => { tween = null; });
  setView('overview', true);
  return { setView, update, resize, cancel: () => { tween = null; }, get view() { return currentView; } };
}

export function createSteamSystem(scene, texture, count = 58) {
  const group = new THREE.Group();
  group.name = 'Steam particles';
  scene.add(group);
  const particles = [];
  for (let i = 0; i < count; i++) {
    const material = new THREE.SpriteMaterial({
      map: texture, color: i < 36 ? '#fff8e9' : '#f4f8f5', transparent: true,
      opacity: 0, depthWrite: false, blending: THREE.NormalBlending,
    });
    const sprite = new THREE.Sprite(material);
    sprite.visible = false;
    group.add(sprite);
    particles.push({
      sprite,
      cup: i < 36,
      phase: (i * .61803398875) % 1,
      speed: .17 + ((i * 37) % 19) / 230,
      angle: i * 2.39996,
      sway: .6 + ((i * 13) % 11) / 12,
      size: .7 + ((i * 17) % 9) / 10,
    });
  }
  const origin = new THREE.Vector3();
  return {
    update(time, cupEmitter, wandEmitter, cupIntensity, wandIntensity) {
      for (const p of particles) {
        const intensity = p.cup ? cupIntensity : wandIntensity;
        if (intensity < .01) { p.sprite.visible = false; continue; }
        p.sprite.visible = true;
        const life = (time * p.speed + p.phase) % 1;
        const emitter = p.cup ? cupEmitter : wandEmitter;
        emitter.getWorldPosition(origin);
        const drift = Math.sin(time * .75 + p.angle) * .1 * life;
        if (p.cup) {
          p.sprite.position.set(origin.x + drift * p.sway, origin.y + life * 1.25, origin.z + Math.cos(time * .55 + p.angle) * .07 * life);
        } else {
          const jet = Math.sin(Math.min(1, life * 1.7) * Math.PI);
          p.sprite.position.set(origin.x - life * .34 + drift, origin.y - life * .32 + life * life * .72, origin.z + life * .12 + Math.cos(p.angle) * .04);
          p.sprite.material.opacity = Math.pow(Math.sin(life * Math.PI), 1.2) * intensity * .62 * (.55 + jet * .45);
        }
        const scale = (.16 + life * .58) * p.size;
        p.sprite.scale.set(scale, scale * (p.cup ? 1.3 : 1), 1);
        if (p.cup) p.sprite.material.opacity = Math.pow(Math.sin(life * Math.PI), 1.35) * intensity * .55;
      }
    },
  };
}

export function createBrewState() {
  const state = { active: false, completed: false, time: 0, pressure: 0, fill: 0, event: null };
  return {
    state,
    toggle() {
      if (state.active) {
        state.active = false;
        state.completed = false;
        state.event = 'stopped';
      } else {
        state.active = true;
        state.completed = false;
        state.time = 0;
        state.pressure = 0;
        state.fill = 0;
        state.event = 'started';
      }
      return state.event;
    },
    stop() {
      state.active = false;
      state.completed = false;
      state.event = 'stopped';
    },
    update(delta) {
      if (state.active) {
        state.time += delta;
        const targetPressure = 9 * smooth(state.time / 2.25);
        const targetFill = smooth((state.time - 1.65) / 7.6);
        state.pressure = THREE.MathUtils.damp(state.pressure, targetPressure, 4.5, delta);
        state.fill = THREE.MathUtils.damp(state.fill, targetFill, 3.2, delta);
        if (state.time >= 10.8) {
          state.active = false;
          state.completed = true;
          state.event = 'completed';
        }
      } else {
        state.pressure = THREE.MathUtils.damp(state.pressure, 0, 1.8, delta);
      }
      return state.event;
    },
    consumeEvent() { const event = state.event; state.event = null; return event; },
    get streamVisible() { return state.active && state.time > 1.15 && state.time < 10.8; },
    get leverAmount() { return state.active ? smooth(state.time / .7) : 0; },
    get cremaAmount() { return smooth((state.fill - .16) / .42); },
    get cupSteam() { return state.active ? smooth((state.time - 2.2) / 2.0) : state.completed ? .28 : 0; },
  };
}
