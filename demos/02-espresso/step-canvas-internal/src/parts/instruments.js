import * as THREE from 'three';
import { cylinder, torus, sphere, roundedBox, makeTextTexture } from '../geometry.js';

function gaugeTexture(label, max = 16) {
  return makeTextTexture(512, 512, (ctx) => {
    ctx.clearRect(0, 0, 512, 512);
    ctx.fillStyle = '#eee9db';
    ctx.beginPath(); ctx.arc(256, 256, 250, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(210, 175, 20, 256, 256, 250);
    glow.addColorStop(0, 'rgba(255,255,255,.7)');
    glow.addColorStop(1, 'rgba(191,179,157,.08)');
    ctx.fillStyle = glow; ctx.fill();

    const arc = (from, to, color, width) => {
      ctx.beginPath();
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.arc(256, 256, 202, THREE.MathUtils.degToRad(-135 + from / max * 270), THREE.MathUtils.degToRad(-135 + to / max * 270));
      ctx.stroke();
    };
    arc(0, max, '#918b7e', 2);
    arc(6, 10, '#657b5b', 13);
    arc(13, 16, '#a24d38', 11);

    for (let i = 0; i <= 32; i++) {
      const value = i / 2;
      const angle = THREE.MathUtils.degToRad(-135 + value / max * 270);
      const major = i % 4 === 0;
      const outer = 187;
      const inner = major ? 156 : 171;
      ctx.strokeStyle = major ? '#48453f' : '#7d776c';
      ctx.lineWidth = major ? 3.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(angle) * inner, 256 + Math.sin(angle) * inner);
      ctx.lineTo(256 + Math.cos(angle) * outer, 256 + Math.sin(angle) * outer);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = '#514c43';
        ctx.font = '600 25px Georgia';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(value), 256 + Math.cos(angle) * 127, 256 + Math.sin(angle) * 127);
      }
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#6e675b';
    ctx.font = '600 18px Segoe UI';
    ctx.fillText(label, 256, 319);
    ctx.font = '11px Segoe UI';
    ctx.fillStyle = '#9b9283';
    ctx.fillText('PRECISION · MILANO', 256, 343);
    ctx.font = 'italic 21px Georgia';
    ctx.fillStyle = '#8b5c37';
    ctx.fillText('Officina', 256, 202);
  });
}

export function createGauge(radius, label, max = 16) {
  const group = new THREE.Group();
  group.name = `${label} pressure gauge`;

  const bezel = cylinder(radius * 1.08, radius * 1.08, radius * .25, new THREE.MeshStandardMaterial({
    color: '#c9cbc5', metalness: 1, roughness: .16,
  }), 64);
  bezel.rotation.x = Math.PI / 2;
  group.add(bezel);

  const face = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshBasicMaterial({ map: gaugeTexture(label, max) }),
  );
  face.position.z = radius * .135;
  group.add(face);

  const ring = torus(radius * .98, radius * .035, new THREE.MeshStandardMaterial({ color: '#aaa89f', metalness: .9, roughness: .22 }), 12, 64);
  ring.position.z = radius * .145;
  group.add(ring);

  const needlePivot = new THREE.Group();
  needlePivot.position.z = radius * .17;
  const needle = roundedBox(radius * .052, radius * .73, radius * .026, radius * .012, new THREE.MeshStandardMaterial({ color: '#9b432f', roughness: .42, metalness: .25 }), 2);
  needle.position.y = radius * .29;
  needlePivot.add(needle);
  const hub = sphere(radius * .075, new THREE.MeshStandardMaterial({ color: '#6f6658', metalness: .8, roughness: .24 }), 24);
  hub.scale.z = .42;
  hub.position.z = radius * .025;
  needlePivot.add(hub);
  needlePivot.rotation.z = THREE.MathUtils.degToRad(135);
  group.add(needlePivot);

  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(radius * .94, 64),
    new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: .1, roughness: .02, metalness: .1, depthWrite: false }),
  );
  glass.position.z = radius * .205;
  group.add(glass);

  return { group, needlePivot, radius, max, value: 0 };
}

export function updateGauge(gauge, value) {
  gauge.value = value;
  gauge.needlePivot.rotation.z = THREE.MathUtils.degToRad(135 - THREE.MathUtils.clamp(value / gauge.max, 0, 1) * 270);
}

export function createDigitalDisplay() {
  const texture = makeTextTexture(512, 192, (ctx, w, h) => {
    ctx.fillStyle = '#171e1a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9bbda5';
    ctx.font = '500 92px Consolas, monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('93.0', 30, 94);
    ctx.font = '34px Segoe UI'; ctx.fillStyle = '#668773'; ctx.fillText('°C', 337, 83);
    ctx.font = '16px Segoe UI'; ctx.fillStyle = '#53735f'; ctx.fillText('PID STABLE', 342, 128);
    ctx.fillStyle = '#31493b'; ctx.fillRect(30, 150, 450, 2);
  });
  const group = new THREE.Group();
  const frame = roundedBox(.94, .35, .08, .045, new THREE.MeshStandardMaterial({ color: '#242622', metalness: .55, roughness: .34 }), 3);
  group.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.83, .255), new THREE.MeshBasicMaterial({ map: texture }));
  screen.position.z = .045;
  group.add(screen);
  return group;
}

export function createNameplate(text = 'OFFICINA  ·  E61') {
  const texture = makeTextTexture(1024, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, '#b7a17c'); gradient.addColorStop(.45, '#e3d1a9'); gradient.addColorStop(1, '#9e845c');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(76,54,28,.4)'; ctx.lineWidth = 5; ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#463723'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 67px Georgia'; ctx.fillText(text, w / 2, h / 2 + 2);
    ctx.font = '17px Segoe UI'; ctx.fillText('FATTO A MANO · MILANO', w / 2, h - 40);
  });
  const group = new THREE.Group();
  const plate = roundedBox(1.08, .27, .025, .025, new THREE.MeshStandardMaterial({ map: texture, metalness: .65, roughness: .34 }), 3);
  group.add(plate);
  for (const x of [-.48, .48]) {
    const screw = cylinder(.018, .018, .015, new THREE.MeshStandardMaterial({ color: '#6c5a40', metalness: .8, roughness: .3 }), 12);
    screw.rotation.x = Math.PI / 2; screw.position.set(x, 0, .02); group.add(screw);
  }
  return group;
}
