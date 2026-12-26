import * as THREE from 'three';

const MAX_ANISOTROPY = 8;

function seededRandom(seed = 1234567) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(canvas, repeatX = 1, repeatY = 1, color = true) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = MAX_ANISOTROPY;
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return texture;
}

function makeCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return [canvas, canvas.getContext('2d')];
}

function noiseSurface(base, spread = 12, seed = 4, streaks = false) {
  const [canvas, ctx] = makeCanvas();
  const rand = seededRandom(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  if (streaks) {
    for (let i = 0; i < 2100; i++) {
      const y = rand() * 512;
      const light = rand() > .48;
      ctx.strokeStyle = light ? `rgba(255,255,255,${.015 + rand() * .08})` : `rgba(18,18,16,${.012 + rand() * .07})`;
      ctx.lineWidth = .25 + rand() * 1.1;
      ctx.beginPath();
      ctx.moveTo(rand() * 90 - 30, y);
      ctx.bezierCurveTo(150, y + rand() * 2, 340, y - rand() * 2, 540, y + rand());
      ctx.stroke();
    }
  }
  for (let i = 0; i < 15000; i++) {
    const v = Math.floor((rand() - .5) * spread);
    ctx.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 140})`;
    ctx.fillRect(rand() * 512, rand() * 512, .6 + rand() * 1.4, .6 + rand() * 1.4);
  }
  return canvas;
}

function makeBrushedSteel() {
  const [canvas, ctx] = makeCanvas();
  const rand = seededRandom(41);
  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, '#b9bab6');
  gradient.addColorStop(.28, '#e0e0da');
  gradient.addColorStop(.52, '#bcbdb8');
  gradient.addColorStop(.77, '#e4e3dd');
  gradient.addColorStop(1, '#b2b3af');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const y = rand() * 512;
    const alpha = .02 + rand() * .13;
    ctx.strokeStyle = rand() > .5 ? `rgba(255,255,255,${alpha})` : `rgba(36,36,32,${alpha * .7})`;
    ctx.lineWidth = .2 + rand() * .75;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.lineTo(532, y + (rand() - .5) * 1.2);
    ctx.stroke();
  }
  return canvas;
}

function makeWalnut() {
  const [canvas, ctx] = makeCanvas();
  const rand = seededRandom(88);
  const bg = ctx.createLinearGradient(0, 0, 512, 0);
  bg.addColorStop(0, '#50311f');
  bg.addColorStop(.25, '#805237');
  bg.addColorStop(.5, '#5f3824');
  bg.addColorStop(.75, '#8a5b3c');
  bg.addColorStop(1, '#4b2c1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 155; i++) {
    const x = rand() * 512;
    const amp = 3 + rand() * 13;
    ctx.strokeStyle = rand() > .45 ? `rgba(35,17,9,${.08 + rand() * .22})` : `rgba(210,154,100,${.05 + rand() * .13})`;
    ctx.lineWidth = .4 + rand() * 2.4;
    ctx.beginPath();
    for (let y = -10; y <= 522; y += 5) {
      const px = x + Math.sin(y * (.012 + rand() * .002) + i) * amp + Math.sin(y * .045 + i * .3) * 1.5;
      if (y === -10) ctx.moveTo(px, y); else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = 70 + rand() * 370;
    const y = 60 + rand() * 390;
    for (let r = 3; r < 22; r += 2.5) {
      ctx.strokeStyle = `rgba(31,15,8,${.16 - r * .004})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.8, r * .55, -.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  return canvas;
}

function makeLimestone() {
  const [canvas, ctx] = makeCanvas();
  const rand = seededRandom(202);
  ctx.fillStyle = '#ddd7ca';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const a = rand() * .06;
    ctx.fillStyle = rand() > .5 ? `rgba(255,252,241,${a})` : `rgba(91,79,61,${a})`;
    const s = .4 + rand() * 2.3;
    ctx.fillRect(rand() * 512, rand() * 512, s, s);
  }
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = `rgba(112,101,83,${.012 + rand() * .018})`;
    ctx.lineWidth = .5 + rand();
    ctx.beginPath();
    const y = rand() * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(140, y + rand() * 50, 360, y - rand() * 60, 512, y + rand() * 25);
    ctx.stroke();
  }
  return canvas;
}

function makeRadialShadow() {
  const [canvas, ctx] = makeCanvas(256);
  canvas.width = canvas.height = 256;
  const gradient = ctx.createRadialGradient(128, 128, 5, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(45,34,21,.42)');
  gradient.addColorStop(.4, 'rgba(45,34,21,.24)');
  gradient.addColorStop(.72, 'rgba(45,34,21,.07)');
  gradient.addColorStop(1, 'rgba(45,34,21,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return canvasTexture(canvas, 1, 1, true);
}

function makeSteamTexture() {
  const [canvas, ctx] = makeCanvas(128);
  canvas.width = canvas.height = 128;
  const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  gradient.addColorStop(0, 'rgba(255,255,255,.7)');
  gradient.addColorStop(.24, 'rgba(255,255,255,.35)');
  gradient.addColorStop(.65, 'rgba(255,255,255,.08)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return canvasTexture(canvas);
}

export function createTextureLibrary(renderer) {
  const steelCanvas = makeBrushedSteel();
  const walnutCanvas = makeWalnut();
  const charcoalCanvas = noiseSurface('#343431', 25, 73);
  const brassCanvas = makeBrushedSteel();
  const copperCanvas = noiseSurface('#a85d36', 30, 101, true);
  const limestoneCanvas = makeLimestone();
  const porcelainCanvas = noiseSurface('#eee9df', 7, 122);

  const color = (canvas, x = 1, y = 1) => canvasTexture(canvas, x, y, true);
  const data = (canvas, x = 1, y = 1) => canvasTexture(canvas, x, y, false);

  const textures = {
    steel: color(steelCanvas, 1.4, 3.2),
    steelBump: data(steelCanvas, 1.4, 3.2),
    steelRough: data(steelCanvas, 1.4, 3.2),
    walnut: color(walnutCanvas, 1, 2.6),
    walnutBump: data(walnutCanvas, 1, 2.6),
    charcoal: color(charcoalCanvas, 3, 3),
    charcoalBump: data(charcoalCanvas, 3, 3),
    brass: color(brassCanvas, 1, 2),
    brassBump: data(brassCanvas, 1, 2),
    copper: color(copperCanvas, 2, 3),
    copperBump: data(copperCanvas, 2, 3),
    limestone: color(limestoneCanvas, 10, 10),
    limestoneBump: data(limestoneCanvas, 10, 10),
    porcelain: color(porcelainCanvas, 2, 2),
    shadow: makeRadialShadow(),
    steam: makeSteamTexture(),
  };
  for (const texture of Object.values(textures)) {
    if (renderer && texture.anisotropy) texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), MAX_ANISOTROPY);
  }
  return textures;
}

export const SKINS = {
  silver: { shell: '#c9cbc7', accent: '#a9783e', wood: '#8b5a39', inset: '#383a37', name: '拉丝银 × 胡桃木' },
  noir: { shell: '#343432', accent: '#b58a4a', wood: '#4e2d1e', inset: '#20211f', name: '曜石黑 × 黄铜' },
  cream: { shell: '#e8dfcf', accent: '#9c6a38', wood: '#4e3020', inset: '#6e685d', name: '奶油白 × 深橡木' },
};

export function createMaterials(textures) {
  const steel = new THREE.MeshStandardMaterial({
    color: SKINS.silver.shell, map: textures.steel, bumpMap: textures.steelBump, bumpScale: .012,
    roughnessMap: textures.steelRough, roughness: .3, metalness: .92,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: '#e6e8e5', map: textures.steel, bumpMap: textures.steelBump, bumpScale: .006,
    metalness: 1, roughness: .13,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: '#535650', map: textures.steel, bumpMap: textures.steelBump, bumpScale: .01,
    metalness: .85, roughness: .36,
  });
  const charcoal = new THREE.MeshStandardMaterial({
    color: SKINS.silver.inset, map: textures.charcoal, bumpMap: textures.charcoalBump, bumpScale: .018,
    metalness: .42, roughness: .58,
  });
  const walnut = new THREE.MeshStandardMaterial({
    color: SKINS.silver.wood, map: textures.walnut, bumpMap: textures.walnutBump, bumpScale: .022,
    roughness: .36, metalness: 0,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: SKINS.silver.accent, map: textures.brass, bumpMap: textures.brassBump, bumpScale: .012,
    metalness: .92, roughness: .27,
  });
  const copper = new THREE.MeshStandardMaterial({
    color: '#c27547', map: textures.copper, bumpMap: textures.copperBump, bumpScale: .01,
    metalness: .93, roughness: .25,
  });
  const porcelain = new THREE.MeshStandardMaterial({
    color: '#f5f0e6', map: textures.porcelain, roughness: .19, metalness: 0,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#eaf7f7', metalness: .04, roughness: .045, clearcoat: 1, clearcoatRoughness: .025,
    ior: 1.46, transparent: true, opacity: .2, envMapIntensity: 1.8, side: THREE.DoubleSide,
    depthWrite: false,
  });
  const water = new THREE.MeshStandardMaterial({
    color: '#9dbfbb', metalness: 0, roughness: .06,
    transparent: true, opacity: .3, depthWrite: false,
  });
  const coffee = new THREE.MeshStandardMaterial({
    color: '#32160b', roughness: .24, metalness: 0,
  });
  const crema = new THREE.MeshStandardMaterial({ color: '#b9793e', roughness: .72, metalness: 0 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#20211f', roughness: .86, metalness: .02, bumpMap: textures.charcoalBump, bumpScale: .015 });
  const black = new THREE.MeshStandardMaterial({ color: '#171815', roughness: .48, metalness: .25 });
  const board = new THREE.MeshStandardMaterial({ color: '#314c40', roughness: .64, metalness: .1 });
  const limestone = new THREE.MeshStandardMaterial({
    color: '#e0dacd', map: textures.limestone, bumpMap: textures.limestoneBump, bumpScale: .025,
    roughness: .91, metalness: 0,
  });
  const backdrop = new THREE.MeshStandardMaterial({ color: '#e3ddd1', roughness: .96, metalness: 0 });
  const materials = {
    steel, chrome, darkSteel, charcoal, walnut, brass, copper, porcelain, glass, water,
    coffee, crema, rubber, black, board, limestone, backdrop,
  };
  materials.userData = {};
  return materials;
}

export function applySkin(materials, key) {
  const skin = SKINS[key] || SKINS.silver;
  materials.userData.skinTargets = {
    shell: new THREE.Color(skin.shell),
    accent: new THREE.Color(skin.accent),
    wood: new THREE.Color(skin.wood),
    inset: new THREE.Color(skin.inset),
  };
  materials.userData.skinKey = key;
}

export function updateSkin(materials, delta) {
  const targets = materials.userData.skinTargets;
  if (!targets) return;
  const alpha = 1 - Math.exp(-delta * 6);
  materials.steel.color.lerp(targets.shell, alpha);
  materials.brass.color.lerp(targets.accent, alpha);
  materials.walnut.color.lerp(targets.wood, alpha);
  materials.charcoal.color.lerp(targets.inset, alpha);
}
