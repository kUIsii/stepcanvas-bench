import * as THREE from 'three';
import { EXPLODE_PARTS } from './partsInfo.js';
import { LEVER_REST, LEVER_BREW } from './parts/groupHead.js';
import { clamp, lerp, smoothstep, easeInOutCubic, easeOutCubic } from './utils.js';

/* ------------------------------------------------------------------ */
/*  Exploded view controller                                           */
/* ------------------------------------------------------------------ */
export function createExplodeController(partsMap, { instant = false } = {}) {
  const defs = EXPLODE_PARTS.map((d) => {
    const object = partsMap[d.id];
    if (!object) throw new Error(`Missing explode part: ${d.id}`);
    return {
      id: d.id,
      object,
      vec: new THREE.Vector3(d.vec[0], d.vec[1], d.vec[2]),
      base: object.position.clone(),
    };
  });
  const byId = new Map(defs.map((d) => [d.id, d]));
  let current = 0;
  let target = 0;
  let tween = null;

  function apply() {
    for (const d of defs) {
      d.object.position.copy(d.base).addScaledVector(d.vec, current);
    }
  }
  apply();

  function clearTween() {
    if (tween && tween.timer) clearTimeout(tween.timer);
    tween = null;
  }

  function finishTween() {
    if (!tween) return;
    if (tween.timer) clearTimeout(tween.timer);
    current = tween.to;
    tween = null;
    apply();
  }

  function setTarget(v, { immediate = false, duration = 950 } = {}) {
    const t = clamp(v, 0, 1);
    target = t;
    if (immediate || instant || Math.abs(t - current) < 0.0005) {
      clearTween();
      current = t;
      apply();
      return;
    }
    clearTween();
    tween = {
      from: current,
      to: t,
      start: performance.now(),
      duration,
      // timer fallback guarantees the final state even if a long frame blocks rAF
      timer: setTimeout(finishTween, duration + 30),
    };
  }

  return {
    setTarget,
    jump(v) { setTarget(v, { immediate: true }); },
    update() {
      if (tween) {
        // wall-clock tween: completes on time even when frames are slow
        const k = easeInOutCubic(clamp((performance.now() - tween.start) / tween.duration));
        current = lerp(tween.from, tween.to, k);
        apply();
        if (k >= 1) finishTween();
      }
      return current;
    },
    isTweening() { return !!tween; },
    get current() { return current; },
    get target() { return target; },
    getVector(id) { return byId.get(id)?.vec || new THREE.Vector3(); },
    getAnchor(partId, anchorArray) {
      const d = byId.get(partId);
      const v = new THREE.Vector3(anchorArray[0], anchorArray[1], anchorArray[2]);
      if (d) v.addScaledVector(d.vec, current);
      return v;
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Camera rig with damped preset transitions                          */
/* ------------------------------------------------------------------ */
export const CAMERA_PRESETS = {
  hero: { pos: [7.45, 5.25, 8.7], target: [0.14, 1.78, 0.32] },
  group: { pos: [3.34, 2.25, 6.25], target: [0.36, 1.62, 1.60] },
  gauge: { pos: [0.62, 2.86, 4.95], target: [0.32, 2.63, 1.38] },
  exploded: { pos: [8.75, 6.35, 12.25], target: [-0.05, 2.22, 0.46] },
  top: { pos: [1.45, 8.65, 5.25], target: [0, 3.42, -0.05] },
};

export function createCameraRig(camera, controls, { instant = false } = {}) {
  let tween = null;
  const tmpTarget = new THREE.Vector3();

  function clearTimer() {
    if (tween && tween.timer) clearTimeout(tween.timer);
  }
  function finishTween() {
    if (!tween) return;
    clearTimer();
    camera.position.copy(tween.toPos);
    controls.target.copy(tween.toTarget);
    controls.update();
    tween = null;
  }

  function goTo(name, { immediate = false, duration = 1.2 } = {}) {
    const preset = CAMERA_PRESETS[name];
    if (!preset) return;
    const toPos = new THREE.Vector3(...preset.pos);
    const toTarget = new THREE.Vector3(...preset.target);
    clearTimer();
    if (immediate || instant) {
      tween = null;
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      controls.update();
      return;
    }
    const ms = duration * 1000;
    tween = {
      start: performance.now(),
      duration: ms,
      fromPos: camera.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
      // timer fallback guarantees arrival even if a long frame blocks rAF
      timer: setTimeout(finishTween, ms + 30),
    };
  }

  function update() {
    if (!tween) return;
    // wall-clock based: transitions finish in real time even at low frame rates
    const k = easeInOutCubic(clamp((performance.now() - tween.start) / tween.duration));
    camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
    tmpTarget.lerpVectors(tween.fromTarget, tween.toTarget, k);
    controls.target.copy(tmpTarget);
    if (k >= 1) finishTween();
  }

  function cancel() {
    clearTimer();
    tween = null;
  }
  function isTweening() { return !!tween; }

  return { goTo, update, cancel, isTweening };
}

/* ------------------------------------------------------------------ */
/*  Brew demo + steam simulation                                       */
/* ------------------------------------------------------------------ */
const T_PRE = 1.5;
const T_RAMP = 4.2;
const T_HOLD_END = 10.2;
const T_RELEASE_END = 11.8;
const T_DONE = 12.8;

function pressureCurve(t) {
  if (t <= 0) return 0;
  if (t < T_PRE) {
    const k = easeOutCubic(t / T_PRE);
    return 2.4 * k + 0.035 * Math.sin(t * 11) * k;
  }
  if (t < T_RAMP) {
    const k = easeInOutCubic((t - T_PRE) / (T_RAMP - T_PRE));
    return 2.4 + (9.0 - 2.4) * k + 0.035 * Math.sin(t * 12) * (1 - k * 0.4);
  }
  if (t < T_HOLD_END) {
    return 9.0 + 0.055 * Math.sin(t * 8.4) + 0.03 * Math.sin(t * 15.7);
  }
  if (t < T_RELEASE_END) {
    const k = (t - T_HOLD_END) / (T_RELEASE_END - T_HOLD_END);
    return 9.0 * (1 - easeInOutCubic(k)) + 0.035 * (1 - k) * Math.sin(t * 9);
  }
  return 0;
}

export function createBrewSimulation({ gauges, leverGroup, steamKnob, cup, portafilter, effects, mats, drawDisplay, isExploded, onStateChange }) {
  const state = {
    mode: 'idle', // idle | brewing | done
    t: 0,
    post: 0,
    time: 0,
    pressure: 0,
    boilerPressure: 1.2,
    fill: 0,
    crema: 0,
    flow: 0,
    temp: 93.4,
    lever: 0,
    steamOn: false,
    steamLevel: 0,
    knobAngle: 0,
    cupSteam: 0,
  };

  const rimWorld = new THREE.Vector3();
  const nozzleWorld = new THREE.Vector3();
  const spoutL = new THREE.Vector3();
  const spoutR = new THREE.Vector3();
  const surfL = new THREE.Vector3();
  const surfR = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  let lastMode = 'idle';
  let lastSteam = false;
  let displayMode = 'ready';
  let lastButtonPct = -1;

  function emit(force = false) {
    if (!onStateChange) return;
    const changed = force || lastMode !== state.mode || lastSteam !== state.steamOn;
    lastMode = state.mode;
    lastSteam = state.steamOn;
    if (changed) {
      onStateChange({
        mode: state.mode,
        steamOn: state.steamOn,
        pressure: state.pressure,
        text: state.mode === 'brewing' ? `萃取中 · ${state.pressure.toFixed(1)} BAR` : state.mode === 'done' ? '再萃一杯' : '开始萃取',
      });
    }
  }

  function startBrew() {
    if (state.mode === 'brewing') return;
    state.mode = 'brewing';
    state.t = 0;
    state.post = 0;
    state.fill = 0;
    state.crema = 0;
    state.flow = 0;
    state.pressure = 0;
    cup.setFill(0, 0);
    emit(true);
  }

  function setSteam(on) {
    state.steamOn = !!on;
    emit(true);
  }
  function toggleSteam() { setSteam(!state.steamOn); }

  function update(dt) {
    state.time += dt;
    const time = state.time;
    const exploded = isExploded ? isExploded() : 0;

    // --- timeline ---
    if (state.mode === 'brewing') {
      state.t += dt;
      const t = state.t;
      state.pressure = pressureCurve(t);
      state.fill = 0.9 * smoothstep(1.25, 10.9, t);
      state.flow = smoothstep(1.3, 1.95, t) * (1 - smoothstep(10.1, 11.3, t));
      state.crema = 0.9 * smoothstep(0.03, 0.72, state.fill);
      const tempDrop = smoothstep(1.8, 9.0, t) * 0.55 - smoothstep(9.6, 12.8, t) * 0.3;
      state.temp = 93.4 - tempDrop + 0.03 * Math.sin(time * 0.8);
      const leverTarget = t < T_HOLD_END + 0.1 ? 1 : 0;
      state.lever += (leverTarget - state.lever) * Math.min(1, dt * 5.5);
      if (t >= T_DONE) {
        state.mode = 'done';
        state.post = 0;
        state.pressure = 0;
        state.flow = 0;
        state.fill = 0.9;
        state.crema = 0.9;
        state.temp = 93.35;
      }
      displayMode = 'brew';
    } else if (state.mode === 'done') {
      state.post += dt;
      state.pressure = 0;
      state.flow = 0;
      state.fill = 0.9;
      state.crema = 0.9;
      state.lever += (0 - state.lever) * Math.min(1, dt * 5.5);
      state.temp = 93.4 + 0.03 * Math.sin(time * 0.8) - 0.25 * Math.exp(-state.post / 3.5);
      displayMode = 'done';
    } else {
      state.pressure = 0;
      state.flow = 0;
      state.fill = 0;
      state.crema = 0;
      state.lever += (0 - state.lever) * Math.min(1, dt * 5.5);
      state.temp = 93.4 + 0.05 * Math.sin(time * 0.55);
      displayMode = 'ready';
    }

    // --- steam wand ---
    state.steamLevel += ((state.steamOn ? 1 : 0) - state.steamLevel) * Math.min(1, dt * 4.2);
    if (state.steamLevel > 0.005) state.knobAngle += dt * 3.6 * state.steamLevel;
    const boilerTarget = 1.2 + 0.018 * Math.sin(time * 0.7) - state.flow * 0.11 - state.steamLevel * 0.22 + state.steamLevel * 0.02 * Math.sin(time * 9);
    state.boilerPressure += (boilerTarget - state.boilerPressure) * Math.min(1, dt * 4);

    // --- apply to scene ---
    leverGroup.rotation.z = lerp(LEVER_REST, LEVER_BREW, easeInOutCubic(clamp(state.lever, 0, 1)));
    if (steamKnob) steamKnob.rotation.x = state.knobAngle;
    gauges.setBrew(state.pressure);
    gauges.setBoiler(state.boilerPressure);
    cup.setFill(state.fill, state.crema);
    drawDisplay({ temp: state.temp, pressure: state.pressure, boiler: state.boilerPressure, mode: displayMode });

    // cup steam (starts early so it is visible as soon as 9 BAR is reached)
    if (state.mode === 'brewing') {
      state.cupSteam = smoothstep(1.5, 3.5, state.t) * (1 - 0.35 * smoothstep(T_RELEASE_END, T_DONE, state.t));
    } else if (state.mode === 'done') {
      state.cupSteam = 0.5 * Math.exp(-state.post / 2.2);
    } else {
      state.cupSteam = 0;
    }
    // particle motion is clamped so slow frames never freeze or teleport the plumes
    const pdt = Math.min(dt, 0.12);
    cup.rimWorld(rimWorld);
    effects.cupSteam.update(pdt, rimWorld, state.cupSteam);

    // wand mist
    if (effects.wandNozzle) {
      effects.wandNozzle.getWorldPosition(nozzleWorld);
      effects.wandMist.update(pdt, nozzleWorld, state.steamLevel);
    }

    // coffee streams
    if (state.flow > 0.01 && exploded < 0.06) {
      portafilter.spoutAnchors[0].getWorldPosition(spoutL);
      portafilter.spoutAnchors[1].getWorldPosition(spoutR);
      cup.liquidSurfaceWorld(tmp);
      surfL.set(-0.065, tmp.y, tmp.z + 0.005);
      surfR.set(0.065, tmp.y, tmp.z + 0.005);
      effects.streams.update(spoutL, spoutR, surfL, surfR, state.flow, time);
    } else {
      effects.streams.update(spoutL, spoutR, surfL, surfR, 0, time);
    }

    emit(false);
  }

  function isAnimating() {
    return state.mode === 'brewing' || state.steamOn || state.steamLevel > 0.004 || (state.mode === 'done' && state.post < 3.6);
  }

  emit(true);
  return { state, startBrew, setSteam, toggleSteam, update, isAnimating };
}
