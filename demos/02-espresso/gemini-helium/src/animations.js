import * as THREE from 'three';
import { DIM } from './config.js';
import { setGaugeNeedle } from './parts/gaugesControls.js';

/** Soft radial cloud puff texture for realistic rising heat & steam vapor. */
function createSteamPuffTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
  g.addColorStop(0.32, 'rgba(232, 237, 242, 0.62)');
  g.addColorStop(0.68, 'rgba(202, 210, 218, 0.24)');
  g.addColorStop(1.0, 'rgba(195, 204, 212, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Lightweight sprite particle emitter used for cup aroma wisps & high-velocity steam jet. */
function createVaporPool(parent, texture, count, { tint = '#fffdf8', baseOpacity = 0.38 } = {}) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texture,
      color: tint,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.renderOrder = 8;
    parent.add(sp);
    particles.push({
      sprite: sp,
      life: 0,
      maxLife: 1,
      vel: new THREE.Vector3(),
      sizeStart: 0.1,
      sizeEnd: 0.5,
      baseOpacity,
      spin: 0,
    });
  }
  let cursor = 0;
  return {
    spawn(pos, vel, maxLife, sizeStart, sizeEnd, opacity = baseOpacity) {
      const p = particles[cursor];
      cursor = (cursor + 1) % particles.length;
      p.sprite.position.copy(pos);
      p.vel.copy(vel);
      p.life = 0;
      p.maxLife = maxLife;
      p.sizeStart = sizeStart;
      p.sizeEnd = sizeEnd;
      p.baseOpacity = opacity;
      p.spin = (Math.random() - 0.5) * 1.4;
      p.sprite.material.rotation = Math.random() * Math.PI * 2;
      p.sprite.scale.setScalar(sizeStart);
      p.sprite.material.opacity = 0;
      p.sprite.visible = true;
    },
    update(dt, drag = 0.96, buoyancy = 0.0) {
      for (const p of particles) {
        if (!p.sprite.visible) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.sprite.visible = false;
          continue;
        }
        const t = p.life / p.maxLife;
        p.vel.multiplyScalar(Math.pow(drag, dt * 60));
        p.vel.y += buoyancy * dt;
        p.sprite.position.addScaledVector(p.vel, dt);
        const s = p.sizeStart + (p.sizeEnd - p.sizeStart) * Math.pow(t, 0.72);
        p.sprite.scale.setScalar(s);
        p.sprite.material.rotation += p.spin * dt;
        const fadeIn = Math.min(1, t / 0.18);
        const fadeOut = Math.pow(1 - t, 1.35);
        p.sprite.material.opacity = p.baseOpacity * fadeIn * fadeOut;
      }
    },
    clear() {
      for (const p of particles) {
        p.sprite.visible = false;
        p.sprite.material.opacity = 0;
      }
    },
  };
}

/**
 * Registers explode displacements, brew simulation physics, vapor sprites,
 * subtle axis guide lines, and smooth damped camera transitions.
 */
export function createAnimator({ scene, camera, controls, parts, updatePid, onStatusChange }) {
  // Capture baseline positions of all explodable groups
  const explodeSpecs = [
    { obj: parts.sidePanelLeft, offset: [-2.65, 0.12, -0.04] },
    { obj: parts.sidePanelRight, offset: [2.65, 0.12, -0.04] },
    { obj: parts.backPanel, offset: [0, 0.14, -2.65] },
    { obj: parts.topDeck, offset: [0, 2.52, 0.06] },
    { obj: parts.tankLid, offset: [0, 3.05, -1.28] },
    { obj: parts.waterTank, offset: [0, 1.56, -1.28] },
    { obj: parts.brewBoiler, offset: [-0.72, 1.12, 0.12] },
    { obj: parts.brewCoil, offset: [-0.72, 0.08, 0.12] },
    { obj: parts.steamBoiler, offset: [0.72, 1.16, 0.06] },
    { obj: parts.steamCoil, offset: [0.72, 0.08, 0.06] },
    { obj: parts.copperPipes, offset: [0, 0.42, 0.14] },
    { obj: parts.pumpUnit, offset: [-0.78, 0.06, -0.32] },
    { obj: parts.controlBox, offset: [0.78, 0.06, -0.32] },
    { obj: parts.frontApron, offset: [0, -0.06, 1.62] },
    { obj: parts.brandBadge, offset: [0, -0.06, 1.92] },
    { obj: parts.pidPanel, offset: [0, -0.06, 2.02] },
    { obj: parts.powerCluster, offset: [0, -0.06, 2.02] },
    { obj: parts.steamGauge, offset: [-0.18, -0.04, 2.12] },
    { obj: parts.brewGauge, offset: [0.18, -0.04, 2.12] },
    { obj: parts.steamWand, offset: [-0.98, -0.06, 1.84] },
    { obj: parts.hotWaterWand, offset: [0.98, -0.06, 1.84] },
    { obj: parts.grouphead, offset: [0, 0.34, 2.52] },
    { obj: parts.groupMushroom, offset: [0, 0.94, 2.52] },
    { obj: parts.filterBasket, offset: [0, -0.06, 2.98] },
    { obj: parts.coffeePuck, offset: [0, 0.22, 2.98] },
    { obj: parts.portafilter, offset: [0, -0.46, 2.98] },
    { obj: parts.dripTrayOuter, offset: [0, -0.18, 1.62] },
    { obj: parts.dripTrayGrate, offset: [0, 0.14, 1.68] },
    { obj: parts.espressoCup, offset: [0, 0.40, 1.72] },
  ].map((s) => ({
    ...s,
    base: s.obj.position.clone(),
    delta: new THREE.Vector3(...s.offset),
  }));

  // Faint dashed engineering explode guide lines (fade in as explode > 0.05)
  const guideMat = new THREE.LineDashedMaterial({
    color: '#8f6b43',
    dashSize: 0.12,
    gapSize: 0.08,
    transparent: true,
    opacity: 0,
  });
  const guideLines = [];
  const guidePairs = [
    [parts.sidePanelLeft, [-2.38, 0.10, -0.04]],
    [parts.sidePanelRight, [2.38, 0.10, -0.04]],
    [parts.backPanel, [0, 0.14, -2.55]],
    [parts.topDeck, [0, 2.28, 0.08]],
    [parts.waterTank, [0, 1.48, -1.22]],
    [parts.grouphead, [0, 0.42, 2.02]],
    [parts.portafilter, [0, -0.44, 2.48]],
    [parts.dripTrayOuter, [0, -0.16, 1.32]],
  ];
  for (const [obj, d] of guidePairs) {
    const start = obj.position.clone();
    const end = start.clone().add(new THREE.Vector3(...d));
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const line = new THREE.Line(geo, guideMat);
    line.computeLineDistances();
    line.visible = false;
    scene.add(line);
    guideLines.push(line);
  }

  // Vapor & steam sprite pools
  const puffTex = createSteamPuffTexture();
  const steamPool = createVaporPool(scene, puffTex, 68, { tint: '#f4f7fa', baseOpacity: 0.72 });
  const aromaPool = createVaporPool(scene, puffTex, 36, { tint: '#f2f5f7', baseOpacity: 0.42 });

  // Runtime state
  const state = {
    explodeTarget: 0,
    explodeCurrent: 0,
    brewing: false,
    steamOn: false,
    brewTime: 0,
    fillLevel: 0, // 0..1 espresso volume in glass cup
    brewPressure: 0,
    steamPressure: 1.25,
    brewTemp: 93.5,
    steamTemp: 126.0,
    leverAngle: 0.62, // idle down
    elapsed: 0,
    steamAccum: 0,
    aromaAccum: 0,
    pendingBrewAfterReassemble: false,
  };

  // Smooth camera transition state
  const camAnim = {
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    startFov: 34,
    endFov: 34,
    t: 0,
    duration: 0.9,
  };

  controls.addEventListener('start', () => {
    camAnim.active = false;
  });

  function flyToPreset(preset, instant = false) {
    if (instant) {
      camera.position.set(...preset.pos);
      controls.target.set(...preset.target);
      camera.fov = preset.fov;
      camera.updateProjectionMatrix();
      controls.update();
      camAnim.active = false;
      return;
    }
    camAnim.startPos.copy(camera.position);
    camAnim.endPos.set(...preset.pos);
    camAnim.startTarget.copy(controls.target);
    camAnim.endTarget.set(...preset.target);
    camAnim.startFov = camera.fov;
    camAnim.endFov = preset.fov;
    camAnim.t = 0;
    camAnim.duration = 0.85;
    camAnim.active = true;
  }

  function applyExplode(val) {
    const t = Math.max(0, Math.min(1, val));
    for (const s of explodeSpecs) {
      s.obj.position.copy(s.base).addScaledVector(s.delta, t);
    }
    const vis = t > 0.04;
    guideMat.opacity = Math.min(0.45, Math.max(0, (t - 0.04) * 0.62));
    for (const l of guideLines) l.visible = vis;
  }

  function setExplode(target, instant = false) {
    state.explodeTarget = Math.max(0, Math.min(1, target));
    if (state.explodeTarget > 0.03 && state.brewing) {
      stopBrew(false);
    }
    if (state.explodeTarget > 0.03 && state.steamOn) {
      state.steamOn = false;
    }
    if (instant) {
      state.explodeCurrent = state.explodeTarget;
      applyExplode(state.explodeCurrent);
    }
  }

  function startBrew() {
    if (state.explodeTarget > 0.02 || state.explodeCurrent > 0.04) {
      // Smoothly reassemble first so espresso lands squarely inside cup
      state.explodeTarget = 0;
      state.pendingBrewAfterReassemble = true;
      return;
    }
    state.brewing = true;
    state.pendingBrewAfterReassemble = false;
    state.brewTime = 0;
    state.fillLevel = Math.max(0.02, state.fillLevel >= 0.96 ? 0.0 : state.fillLevel);
    parts.liquidGroup.visible = true;
    updateLiquidVisual();
  }

  function stopBrew(keepCoffee = true) {
    state.brewing = false;
    state.pendingBrewAfterReassemble = false;
    parts.brewStreams.visible = false;
    if (!keepCoffee) {
      state.fillLevel = 0;
      state.brewTime = 0;
      parts.liquidGroup.visible = false;
    }
  }

  function toggleBrew() {
    if (state.brewing || state.pendingBrewAfterReassemble) stopBrew(true);
    else startBrew();
    return state.brewing || state.pendingBrewAfterReassemble;
  }

  function toggleSteam() {
    if (state.explodeTarget > 0.02) {
      state.explodeTarget = 0;
    }
    state.steamOn = !state.steamOn;
    return state.steamOn;
  }

  function resetAll() {
    state.brewing = false;
    state.steamOn = false;
    state.pendingBrewAfterReassemble = false;
    state.brewTime = 0;
    state.fillLevel = 0;
    parts.brewStreams.visible = false;
    parts.liquidGroup.visible = false;
    steamPool.clear();
    aromaPool.clear();
    setExplode(0, false);
  }

  function updateLiquidVisual() {
    const f = Math.max(0.001, Math.min(1, state.fillLevel));
    const h = parts.liqMaxH * f;
    parts.liquidMesh.scale.set(0.76 + f * 0.24, f, 0.76 + f * 0.24);
    parts.cremaMesh.position.y = Math.max(0.0, h - 0.008);
    // Crema thickens lushly as extraction progresses
    const cremaScaleY = 0.25 + Math.min(1, f * 1.4) * 0.85;
    const cremaScaleXZ = 0.72 + f * 0.28;
    parts.cremaMesh.scale.set(cremaScaleXZ, cremaScaleY, cremaScaleXZ);
  }

  // Reusable vectors for zero-GC updates
  const nozzleWorld = new THREE.Vector3();
  const nozzleDirWorld = new THREE.Vector3();
  const cupTopWorld = new THREE.Vector3();
  const spawnVel = new THREE.Vector3();
  const quat = new THREE.Quaternion();

  function step(dt) {
    const safeDt = Math.min(dt, 0.05);
    state.elapsed += safeDt;

    // 1. Camera preset glide
    if (camAnim.active) {
      camAnim.t += safeDt / camAnim.duration;
      const u = Math.min(1, camAnim.t);
      const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      camera.fov = camAnim.startFov + (camAnim.endFov - camAnim.startFov) * ease;
      camera.updateProjectionMatrix();
      if (u >= 1) camAnim.active = false;
    }

    // 2. Explode smooth damping
    const diff = state.explodeTarget - state.explodeCurrent;
    if (Math.abs(diff) > 0.0005) {
      state.explodeCurrent += diff * Math.min(1, safeDt * 6.5);
      applyExplode(state.explodeCurrent);
    } else if (state.explodeCurrent !== state.explodeTarget) {
      state.explodeCurrent = state.explodeTarget;
      applyExplode(state.explodeCurrent);
    }

    if (state.pendingBrewAfterReassemble && state.explodeCurrent < 0.02) {
      startBrew();
    }

    // 3. E61 Mechanical Brew Lever & Extraction Physics
    const targetLever = state.brewing ? -0.78 : 0.62;
    state.leverAngle += (targetLever - state.leverAngle) * Math.min(1, safeDt * 9.0);
    parts.brewLeverPivot.rotation.x = state.leverAngle;

    // Gentle knob twist during steam
    const targetKnobRot = state.steamOn ? 1.15 : 0.0;
    parts.steamKnob.rotation.z += (targetKnobRot - parts.steamKnob.rotation.z) * Math.min(1, safeDt * 6.5);

    if (state.brewing) {
      state.brewTime += safeDt;
      // Pre-infusion ramp (0..1.4s -> 3.5 BAR) then climb smoothly to 9.0 BAR with authentic pump micro-ripple
      let targetP = 9.0;
      if (state.brewTime < 1.2) {
        targetP = (state.brewTime / 1.2) * 3.8;
      } else if (state.brewTime < 3.6) {
        const k = (state.brewTime - 1.2) / 2.4;
        targetP = 3.8 + (9.0 - 3.8) * (1 - Math.pow(1 - k, 2.2));
      } else {
        targetP = 9.0 + Math.sin(state.elapsed * 9.5) * 0.14 + Math.sin(state.elapsed * 21.0) * 0.05;
      }
      state.brewPressure += (targetP - state.brewPressure) * Math.min(1, safeDt * 5.2);

      // Slight authentic boiler brew temperature dip under extraction load
      const targetTemp = 93.5 - Math.min(0.8, state.brewTime * 0.04);
      state.brewTemp += (targetTemp - state.brewTemp) * Math.min(1, safeDt * 2.5);

      // Liquid streams emerge once pre-infusion crosses ~0.85s
      const pouring = state.brewTime > 0.75;
      parts.brewStreams.visible = pouring;
      if (pouring) {
        const spoutWorldY = DIM.groupHeadY - 0.48;
        const cupFloorWorldY = DIM.trayTopY + 0.032 + 0.064;
        const surfaceY = cupFloorWorldY + state.fillLevel * parts.liqMaxH;
        const streamLen = Math.max(0.08, spoutWorldY - surfaceY);
        const pulse = 0.88 + Math.sin(state.elapsed * 18) * 0.14;
        for (const s of parts.brewStreams.children) {
          s.scale.set(pulse, streamLen, pulse);
        }

        // Fill cup smoothly over ~14 seconds of extraction
        state.fillLevel = Math.min(0.92, state.fillLevel + safeDt * 0.068);
        parts.liquidGroup.visible = true;
        updateLiquidVisual();
      }

      // Gentle aromatic wisps curling up off the warm glass cup
      state.aromaAccum += safeDt;
      if (state.aromaAccum >= 0.095) {
        state.aromaAccum = 0;
        cupTopWorld.set(
          (Math.random() - 0.5) * 0.22,
          DIM.trayTopY + 0.48,
          DIM.groupZ + (Math.random() - 0.5) * 0.22
        );
        spawnVel.set((Math.random() - 0.5) * 0.14, 0.36 + Math.random() * 0.22, (Math.random() - 0.5) * 0.12);
        aromaPool.spawn(cupTopWorld, spawnVel, 2.2 + Math.random() * 0.8, 0.14, 0.62, 0.25);
      }

      if (state.fillLevel >= 0.92) {
        // Hold softly or finish shot nicely
        state.brewing = false;
        parts.brewStreams.visible = false;
      }
    } else {
      parts.brewStreams.visible = false;
      // Needle returns smoothly to 0 BAR after shot stops
      state.brewPressure += (0 - state.brewPressure) * Math.min(1, safeDt * 2.8);
      state.brewTemp += (93.5 - state.brewTemp) * Math.min(1, safeDt * 1.4);

      // Subtle lingering cup aroma if coffee remains inside the cup
      if (state.fillLevel > 0.08 && state.explodeCurrent < 0.08) {
        state.aromaAccum += safeDt;
        if (state.aromaAccum >= 0.18) {
          state.aromaAccum = 0;
          cupTopWorld.set(
            (Math.random() - 0.5) * 0.18,
            DIM.trayTopY + 0.46,
            DIM.groupZ + (Math.random() - 0.5) * 0.18
          );
          spawnVel.set((Math.random() - 0.5) * 0.10, 0.28 + Math.random() * 0.16, (Math.random() - 0.5) * 0.09);
          aromaPool.spawn(cupTopWorld, spawnVel, 2.0 + Math.random() * 0.6, 0.12, 0.50, 0.18);
        }
      }
    }

    // 4. Steam Wand Vapor Jet Physics
    const targetSteamP = state.steamOn ? 1.08 + Math.sin(state.elapsed * 14) * 0.04 : 1.25 + Math.sin(state.elapsed * 0.9) * 0.02;
    state.steamPressure += (targetSteamP - state.steamPressure) * Math.min(1, safeDt * 3.5);
    const targetSteamT = state.steamOn ? 123.0 : 126.0;
    state.steamTemp += (targetSteamT - state.steamTemp) * Math.min(1, safeDt * 2.2);

    if (state.steamOn && state.explodeCurrent < 0.06) {
      parts.steamWand.updateWorldMatrix(true, false);
      nozzleWorld.copy(parts.steamNozzleTipLocal).applyMatrix4(parts.steamWand.matrixWorld);
      parts.steamWand.getWorldQuaternion(quat);
      nozzleDirWorld.copy(parts.steamNozzleDir).applyQuaternion(quat).normalize();

      state.steamAccum += safeDt;
      while (state.steamAccum >= 0.024) {
        state.steamAccum -= 0.024;
        spawnVel.copy(nozzleDirWorld).multiplyScalar(1.45 + Math.random() * 0.65);
        spawnVel.x += (Math.random() - 0.5) * 0.35;
        spawnVel.y += (Math.random() - 0.5) * 0.22;
        spawnVel.z += (Math.random() - 0.5) * 0.35;
        steamPool.spawn(nozzleWorld, spawnVel, 1.05 + Math.random() * 0.45, 0.10, 0.88, 0.46);
      }
    }

    steamPool.update(safeDt, 0.945, 0.55);
    aromaPool.update(safeDt, 0.985, 0.14);

    // 5. Update Dual Analog Gauge Needles & Live PID OLED Screen
    setGaugeNeedle(parts.brewNeedle, state.brewPressure, 16.0);
    setGaugeNeedle(parts.steamNeedle, state.steamPressure, 3.0);

    updatePid({
      brewTemp: state.brewTemp,
      steamTemp: state.steamTemp,
      shotSec: state.brewTime,
      brewing: state.brewing,
      pressure: state.brewPressure,
    });

    if (onStatusChange) {
      onStatusChange({
        brewing: state.brewing,
        steamOn: state.steamOn,
        pressure: state.brewPressure,
        steamPressure: state.steamPressure,
        brewTemp: state.brewTemp,
        brewTime: state.brewTime,
        fillLevel: state.fillLevel,
        explode: state.explodeCurrent,
      });
    }
  }

  /** Fast-forward helper for deterministic visual inspection snapshots. */
  function jumpToBrewDemo(seconds = 6.5, withSteam = true) {
    setExplode(0, true);
    state.brewing = true;
    state.pendingBrewAfterReassemble = false;
    state.brewTime = seconds;
    state.brewPressure = 9.05;
    state.fillLevel = 0.58;
    state.leverAngle = -0.78;
    parts.brewLeverPivot.rotation.x = state.leverAngle;
    parts.liquidGroup.visible = true;
    parts.brewStreams.visible = true;
    updateLiquidVisual();

    state.steamOn = Boolean(withSteam);
    steamPool.clear();
    aromaPool.clear();
    if (withSteam) {
      parts.steamWand.updateWorldMatrix(true, false);
      nozzleWorld.copy(parts.steamNozzleTipLocal).applyMatrix4(parts.steamWand.matrixWorld);
      parts.steamWand.getWorldQuaternion(quat);
      nozzleDirWorld.copy(parts.steamNozzleDir).applyQuaternion(quat).normalize();
      for (let i = 0; i < 20; i++) {
        const d = (i / 20) * 1.15;
        const p = nozzleWorld.clone().addScaledVector(nozzleDirWorld, d * 0.72);
        p.y += Math.pow(d, 1.65) * 0.52;
        p.x += (Math.random() - 0.5) * 0.16 * d;
        p.z += (Math.random() - 0.5) * 0.16 * d;
        steamPool.spawn(p, new THREE.Vector3((Math.random() - 0.5) * 0.10, 0.28, (Math.random() - 0.5) * 0.10), 1.8, 0.14 + d * 0.46, 0.68, 0.62);
      }
    }
    for (let i = 0; i < 10; i++) {
      const d = i / 10;
      const p = new THREE.Vector3((Math.random() - 0.5) * 0.18, DIM.trayTopY + 0.44 + d * 0.72, DIM.groupZ + (Math.random() - 0.5) * 0.14);
      aromaPool.spawn(p, new THREE.Vector3(0, 0.20, 0), 2.0, 0.14 + d * 0.26, 0.46, 0.24);
    }
    step(0.016);
  }

  function setSteam(on) {
    state.steamOn = Boolean(on);
    if (!state.steamOn) steamPool.clear();
  }

  return {
    state,
    flyToPreset,
    setExplode,
    startBrew,
    stopBrew,
    toggleBrew,
    toggleSteam,
    setSteam,
    resetAll,
    step,
    jumpToBrewDemo,
  };
}
