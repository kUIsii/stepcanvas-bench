import { GROUND_Y, PARRY_WINDOW, clamp, lerp, easeOutCubic, easeInCubic, easeInOut } from './config.js';
import { PLAYER_MOVES } from './levels.js';

let nextAttackUid = 1;

// 局部坐标：以脚下为 (0,0)，x 朝前为正，y 向上为负
const BASE_POSE = {
  footB: [-28, 0], kneeB: [-20, -33], footF: [28, 0], kneeF: [20, -35],
  hip: [0, -65], shoulder: [6, -114], head: [10, -135],
  elbowL: [-4, -95], handL: [20, -89], elbowR: [26, -93], handR: [34, -88],
  ang: -0.32, offAng: 0.62,
};

const P = (over) => ({ ...BASE_POSE, ...over });

const POSES = {
  idle: BASE_POSE,
  walk: P({ hip: [0, -61], shoulder: [10, -110], head: [14, -131], footB: [-34, 0], footF: [32, 0], kneeB: [-16, -30], kneeF: [28, -34] }),
  lightWind: P({ hip: [-10, -63], shoulder: [-4, -115], head: [-1, -136], footB: [-32, 0], footF: [22, 0], elbowL: [-8, -105], handL: [4, -110], elbowR: [4, -124], handR: [14, -118], ang: -1.92, offAng: 0.5 }),
  lightStrike: P({ hip: [12, -59], shoulder: [25, -109], head: [32, -129], footB: [-34, 0], footF: [48, 0], kneeB: [-14, -30], kneeF: [30, -36], elbowL: [42, -103], handL: [58, -100], elbowR: [46, -101], handR: [66, -97], ang: 0.08, offAng: -0.25 }),
  lightFollow: P({ hip: [8, -61], shoulder: [20, -108], head: [25, -127], footB: [-32, 0], footF: [42, 0], elbowL: [28, -92], handL: [44, -80], elbowR: [40, -88], handR: [54, -74], ang: 0.76, offAng: 0.9 }),
  heavyWind: P({ hip: [-16, -58], shoulder: [-14, -105], head: [-7, -125], footB: [-38, 0], footF: [24, 0], kneeB: [-28, -28], kneeF: [22, -34], elbowL: [-18, -108], handL: [-8, -118], elbowR: [-10, -126], handR: [-2, -130], ang: -2.38, offAng: 0.4 }),
  iaiWind: P({ hip: [-14, -52], shoulder: [-4, -98], head: [6, -116], footB: [-38, 0], footF: [30, 0], kneeB: [-30, -26], kneeF: [26, -28], elbowL: [-10, -84], handL: [-8, -72], elbowR: [4, -88], handR: [-2, -70], ang: 0.24, offAng: 0.35 }),
  heavyStrike: P({ hip: [16, -57], shoulder: [28, -105], head: [34, -124], footB: [-40, 0], footF: [56, 0], kneeB: [-20, -26], kneeF: [36, -32], elbowL: [50, -98], handL: [70, -96], elbowR: [56, -95], handR: [78, -94], ang: -0.06, offAng: 0.12 }),
  heavyFollow: P({ hip: [12, -58], shoulder: [24, -102], head: [29, -120], footB: [-38, 0], footF: [50, 0], elbowL: [34, -80], handL: [52, -66], elbowR: [44, -76], handR: [60, -62], ang: 0.68, offAng: 0.9 }),
  iaiStrike: P({ hip: [24, -49], shoulder: [38, -92], head: [46, -110], footB: [-52, 0], footF: [68, 0], kneeB: [-18, -22], kneeF: [48, -26], elbowL: [54, -88], handL: [72, -80], elbowR: [64, -82], handR: [88, -76], ang: -0.04, offAng: 0.15 }),
  iaiFollow: P({ hip: [16, -58], shoulder: [26, -108], head: [30, -127], footB: [-36, 0], footF: [44, 0], elbowL: [20, -88], handL: [26, -76], elbowR: [42, -90], handR: [58, -82], ang: 0.2, offAng: 0.5 }),
  thrustWind: P({ hip: [-12, -58], shoulder: [-8, -108], head: [0, -127], footB: [-36, 0], footF: [22, 0], elbowL: [8, -98], handL: [14, -96], elbowR: [-18, -98], handR: [-24, -96], ang: -0.06, offAng: 0.3 }),
  thrustStrike: P({ hip: [20, -56], shoulder: [36, -104], head: [44, -122], footB: [-46, 0], footF: [60, 0], kneeB: [-14, -24], kneeF: [38, -32], elbowL: [48, -98], handL: [66, -97], elbowR: [60, -99], handR: [82, -98], ang: -0.02, offAng: -0.05 }),
  thrustFollow: P({ hip: [14, -58], shoulder: [28, -108], head: [34, -126], footB: [-38, 0], footF: [48, 0], elbowL: [38, -98], handL: [50, -94], elbowR: [44, -96], handR: [62, -92], ang: 0.06, offAng: 0.2 }),
  reverseWind: P({ hip: [-10, -58], shoulder: [-8, -108], head: [0, -128], footB: [-32, 0], footF: [26, 0], elbowL: [10, -118], handL: [22, -126], elbowR: [-12, -96], handR: [-20, -86], ang: 0.9, offAng: -1.45 }),
  reverseStrike: P({ hip: [14, -58], shoulder: [26, -108], head: [32, -128], footB: [-36, 0], footF: [48, 0], elbowL: [38, -118], handL: [54, -128], elbowR: [46, -94], handR: [64, -92], ang: -0.5, offAng: -1.02 }),
  reverseFollow: P({ hip: [10, -58], shoulder: [20, -108], head: [26, -126], footB: [-30, 0], footF: [40, 0], elbowL: [34, -94], handL: [48, -78], elbowR: [38, -88], handR: [52, -74], ang: 0.75, offAng: 0.85 }),
  crossWind: P({ hip: [-8, -52], shoulder: [-2, -102], head: [4, -120], footB: [-34, 0], footF: [28, 0], elbowL: [18, -92], handL: [32, -104], elbowR: [14, -82], handR: [30, -78], ang: -1.25, offAng: 0.45 }),
  crossStrike: P({ hip: [18, -55], shoulder: [32, -104], head: [38, -122], footB: [-40, 0], footF: [56, 0], elbowL: [54, -118], handL: [72, -128], elbowR: [56, -84], handR: [76, -76], ang: 0.52, offAng: -0.85 }),
  crossFollow: P({ hip: [12, -56], shoulder: [24, -104], head: [28, -122], footB: [-34, 0], footF: [46, 0], elbowL: [34, -92], handL: [48, -78], elbowR: [36, -86], handR: [52, -72], ang: 0.7, offAng: 0.65 }),
  feintRecover: P({ hip: [-12, -57], shoulder: [-12, -106], head: [-4, -126], footB: [-34, 0], footF: [20, 0], elbowL: [0, -90], handL: [6, -80], elbowR: [-22, -98], handR: [-30, -90], ang: 0.5, offAng: 0.45 }),
  guard: P({ hip: [-4, -61], shoulder: [0, -111], head: [6, -130], footB: [-34, 0], footF: [26, 0], elbowL: [20, -96], handL: [40, -98], elbowR: [22, -88], handR: [46, -94], ang: -1.32, offAng: -1.08 }),
  parry: P({ hip: [-8, -61], shoulder: [-2, -112], head: [4, -132], footB: [-38, 0], footF: [28, 0], elbowL: [24, -102], handL: [46, -108], elbowR: [28, -96], handR: [52, -102], ang: -1.18, offAng: -1.0 }),
  parrySuccess: P({ hip: [-12, -62], shoulder: [-6, -113], head: [0, -133], footB: [-42, 0], footF: [26, 0], elbowL: [30, -114], handL: [52, -124], elbowR: [34, -106], handR: [58, -118], ang: -0.95, offAng: -0.8 }),
  dodge: P({ hip: [4, -38], shoulder: [24, -72], head: [40, -80], footB: [-38, 0], footF: [44, 0], kneeB: [-12, -20], kneeF: [30, -24], elbowL: [4, -58], handL: [-10, -54], elbowR: [-2, -50], handR: [-16, -46], ang: 0.38, offAng: 0.55 }),
  hit: P({ hip: [-12, -61], shoulder: [-24, -106], head: [-34, -124], footB: [-44, 0], footF: [22, 0], kneeB: [-26, -28], kneeF: [18, -34], elbowL: [-12, -116], handL: [4, -124], elbowR: [-20, -92], handR: [-4, -82], ang: -0.75, offAng: 0.3 }),
  parried: P({ hip: [-14, -58], shoulder: [-22, -108], head: [-26, -128], footB: [-48, 0], footF: [22, 0], elbowL: [18, -84], handL: [38, -68], elbowR: [26, -108], handR: [48, -100], ang: -0.42, offAng: 1.2 }),
  broken: P({ hip: [-4, -42], shoulder: [-6, -88], head: [0, -105], footB: [-38, 0], footF: [34, 0], kneeB: [-26, -16], kneeF: [26, -4], elbowL: [12, -66], handL: [24, -54], elbowR: [20, -66], handR: [32, -58], ang: 0.98, offAng: 1.1 }),
  sheathe: P({ hip: [0, -67], shoulder: [-2, -118], head: [-4, -138], footB: [-22, 0], footF: [24, 0], elbowL: [-6, -96], handL: [4, -78], elbowR: [-14, -92], handR: [-16, -74], ang: 1.32, offAng: 1.2 }),
  lying: P({ hip: [-4, -13], shoulder: [-52, -14], head: [-76, -13], footB: [46, -5], footF: [50, -12], kneeB: [24, -8], kneeF: [26, -16], elbowL: [-30, -18], handL: [-18, -8], elbowR: [-44, -8], handR: [-28, -4], ang: 2.95, offAng: 3.4 }),
};

const NUM_KEYS = ['ang', 'offAng'];
const PT_KEYS = ['footB', 'kneeB', 'footF', 'kneeF', 'hip', 'shoulder', 'head', 'elbowL', 'handL', 'elbowR', 'handR'];

export function lerpPose(a, b, t) {
  t = clamp(t, 0, 1);
  const out = {};
  for (const k of PT_KEYS) {
    out[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)];
  }
  for (const k of NUM_KEYS) {
    out[k] = lerp(a[k], b[k], t);
  }
  return out;
}

class RibbonChain {
  constructor(opts) {
    this.anchorType = opts.anchorType || 'headBack';
    this.count = opts.count || 9;
    this.segLen = opts.segLen || 9;
    this.width = opts.width || 6;
    this.endWidth = opts.endWidth ?? 1.5;
    this.color = opts.color || '#1b1b1e';
    this.type = opts.type || 'ribbon';
    this.drag = opts.drag ?? 0.94;
    this.pts = [];
    for (let i = 0; i < this.count; i++) {
      this.pts.push({ x: 0, y: 0, ox: 0, oy: 0 });
    }
  }

  reset(ax, ay, facing) {
    for (let i = 0; i < this.count; i++) {
      const p = this.pts[i];
      p.x = ax - facing * i * this.segLen * 0.85;
      p.y = ay + i * this.segLen * 0.38;
      p.ox = p.x;
      p.oy = p.y;
    }
  }

  update(dt, ax, ay, facing, wind, vx, time = 0) {
    const pts = this.pts;
    pts[0].x = ax;
    pts[0].y = ay;
    const dtc = Math.min(dt, 1 / 30);
    for (let i = 1; i < this.count; i++) {
      const p = pts[i];
      let dx = (p.x - p.ox) * this.drag;
      let dy = (p.y - p.oy) * this.drag;
      const maxStep = this.segLen * 1.7;
      dx = clamp(dx, -maxStep, maxStep);
      dy = clamp(dy, -maxStep, maxStep);
      p.ox = p.x;
      p.oy = p.y;
      const wave = Math.sin(time * 7.2 - i * 0.92 + ax * 0.02);
      const axForce = (-wind * 330 - vx * 7) * (0.3 + i / this.count) + Math.cos(time * 5.4 - i * 0.7) * 420;
      const ayForce = (this.type === 'cloth' ? 1550 : this.type === 'hair' ? 760 : 980) + wave * (this.type === 'cloth' ? 260 : 680) * (0.25 + i / this.count);
      p.x += dx + axForce * dtc * dtc;
      p.y += dy + ayForce * dtc * dtc;
    }
    for (let iter = 0; iter < 6; iter++) {
      pts[0].x = ax;
      pts[0].y = ay;
      for (let i = 0; i < this.count - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - this.segLen) / d;
        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }
    }
  }
}

export class Fighter {
  constructor(opts) {
    this.id = opts.id;
    this.isPlayer = !!opts.isPlayer;
    this.archetype = opts.archetype || 'player';
    this.seed = opts.seed || 11;
    this.x = opts.x || 400;
    this.facing = opts.facing || 1;
    this.vx = 0;
    this.airY = 0;
    this.vy = 0;
    this.moveDir = 0;
    this.guardHeld = false;
    this.parryHeld = false;
    this.holdHeavy = false;
    this.state = 'idle';
    this.stateTime = 0;
    this.stateDur = 0;
    this.move = null;
    this.hitDone = false;
    this.dodgedHit = false;
    this.charging = false;
    this.chargeRatio = 0;
    this.chargeCuePlayed = false;
    this.parryWindow = PARRY_WINDOW;
    this.parryGrace = 0;
    this.dodgeCooldown = 0;
    this.posture = 0;
    this.postureLimit = 100;
    this.postureDelay = 0;
    this.postureLag = 0;
    this.vitality = 100;
    this.maxVitality = 100;
    this.stamina = 100;
    this.maxStamina = 100;
    this.postureDecay = 12;
    this.moveSpeed = this.isPlayer ? 308 : 160;
    this.bladeLength = opts.bladeLength || 96;
    this.parriedPressure = opts.parriedPressure || 32;
    this.trail = [];
    this.ghosts = [];
    this.ghostTimer = 0;
    this.stepTimer = 0;
    this.walkPhase = 0;
    this.hitFlash = 0;
    this.brokenHold = false;
    this.wasExecuted = false;
    this.landStamped = false;
    this.executeTarget = null;
    this.executeCutDone = false;
    this.dodgeDir = 1;
    this.pose = lerpPose(BASE_POSE, BASE_POSE, 0);
    this.ribbons = [];
    this.setupRibbons();
    this.computePose(0);
    this.resetCloth();
  }

  setupRibbons() {
    this.ribbons = [];
    if (this.isPlayer) {
      this.ribbons.push(new RibbonChain({ anchorType: 'head', count: 10, segLen: 8.5, width: 5.5, endWidth: 1.4, color: '#d8ceba' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'head', count: 8, segLen: 8, width: 4.2, endWidth: 1.2, color: '#cfc4ae' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'hip', count: 9, segLen: 10, width: 8, endWidth: 2, color: '#4e4033' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'hip', count: 6, segLen: 9, width: 27, endWidth: 5, color: '#1d1d20', type: 'cloth' }));
    } else if (this.archetype === 'ronin') {
      this.ribbons.push(new RibbonChain({ anchorType: 'hip', count: 7, segLen: 9.5, width: 32, endWidth: 7, color: '#292824', type: 'cloth' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'neck', count: 8, segLen: 9, width: 7, endWidth: 2, color: '#4d473e' }));
    } else if (this.archetype === 'twin') {
      this.ribbons.push(new RibbonChain({ anchorType: 'neck', count: 9, segLen: 10, width: 9, endWidth: 2, color: '#34353b' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'neck', count: 8, segLen: 10, width: 6.5, endWidth: 1.6, color: '#4a494c' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'hip', count: 5, segLen: 9, width: 20, endWidth: 4, color: '#202125', type: 'cloth' }));
    } else if (this.archetype === 'saint') {
      this.ribbons.push(new RibbonChain({ anchorType: 'head', count: 15, segLen: 11.5, width: 9, endWidth: 2, color: '#d2c8b5', type: 'hair' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'head', count: 12, segLen: 11, width: 4, endWidth: 1, color: '#bdb29e' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'neck', count: 13, segLen: 12, width: 7, endWidth: 1.6, color: '#dcd3c1' }));
      this.ribbons.push(new RibbonChain({ anchorType: 'hip', count: 7, segLen: 10, width: 30, endWidth: 6, color: '#2a292b', type: 'cloth' }));
    }
  }

  resetForLevel(levelBoss, x, facing) {
    this.archetype = levelBoss ? levelBoss.archetype : this.archetype;
    this.x = x;
    this.facing = facing;
    this.vx = 0;
    this.airY = 0;
    this.vy = 0;
    this.moveDir = 0;
    this.guardHeld = false;
    this.parryHeld = false;
    this.holdHeavy = false;
    this.state = 'idle';
    this.stateTime = 0;
    this.move = null;
    this.hitDone = false;
    this.charging = false;
    this.chargeRatio = 0;
    this.posture = 0;
    this.postureDelay = 0;
    this.postureLag = 0;
    this.trail.length = 0;
    this.ghosts.length = 0;
    this.wasExecuted = false;
    this.brokenHold = false;
    this.landStamped = false;
    this.executeTarget = null;
    this.executeCutDone = false;
    this.dodgeCooldown = 0;
    this.parryGrace = 0;
    this.hitFlash = 0;
    this.setupRibbons();
    if (levelBoss) {
      this.maxVitality = levelBoss.maxVitality;
      this.moveSpeed = levelBoss.moveSpeed;
      this.bladeLength = levelBoss.bladeLength;
      this.postureDecay = levelBoss.postureDecay;
      this.parriedPressure = levelBoss.parryPressure;
    } else {
      this.maxVitality = 100;
      this.moveSpeed = 308;
      this.bladeLength = 98;
      this.postureDecay = 13;
    }
    this.vitality = this.maxVitality;
    this.stamina = this.maxStamina;
    this.computePose(0);
    this.resetCloth();
  }

  anchorFor(type) {
    const p = this.pose;
    const wy = GROUND_Y + this.airY;
    if (type === 'head') {
      return { x: this.x + (p.head[0] - 9) * this.facing, y: wy + p.head[1] - 2 };
    }
    if (type === 'neck') {
      return { x: this.x + (p.shoulder[0] - 10) * this.facing, y: wy + p.shoulder[1] + 3 };
    }
    return { x: this.x + (p.hip[0] - 12) * this.facing, y: wy + p.hip[1] + 2 };
  }

  resetCloth() {
    for (const r of this.ribbons) {
      const a = this.anchorFor(r.anchorType);
      r.reset(a.x, a.y, this.facing);
    }
  }

  isAlive() {
    return this.state !== 'dead' && this.state !== 'executed';
  }

  isBusy() {
    return ['windup', 'attack', 'dodge', 'hit', 'parried', 'broken', 'execute', 'dead', 'parrySuccess'].includes(this.state);
  }

  canAct(kind = 'any') {
    if (!this.isAlive() || this.state === 'execute' || this.state === 'broken' || this.state === 'hit' || this.state === 'parried' || this.state === 'dodge' || this.state === 'parrySuccess' || this.state === 'parry') return false;
    if (this.state === 'windup' || this.state === 'attack') return false;
    if (this.state === 'recover') {
      const r = this.move ? this.move.recover : 0.3;
      const ratio = kind === 'light' ? 0.62 : 0.45;
      return this.stateTime >= r * ratio;
    }
    return true;
  }

  startAttack(moveDef) {
    if (!this.isAlive()) return false;
    const move = { ...moveDef, uid: nextAttackUid++ };
    this.move = move;
    this.lastMove = move;
    this.state = 'windup';
    this.stateTime = 0;
    this.hitDone = false;
    this.charging = !!move.holdable;
    this.chargeRatio = 0;
    this.chargeCuePlayed = false;
    this.trail.length = 0;
    this.vx *= 0.25;
    return true;
  }

  tryLight() {
    if (!this.canAct('light') || this.stamina < PLAYER_MOVES.light.staminaCost) return false;
    this.stamina -= PLAYER_MOVES.light.staminaCost;
    this.guardHeld = false;
    return this.startAttack(PLAYER_MOVES.light);
  }

  tryHeavy() {
    if (!this.canAct('heavy') || this.stamina < PLAYER_MOVES.heavy.staminaCost) return false;
    this.stamina -= PLAYER_MOVES.heavy.staminaCost;
    this.guardHeld = false;
    return this.startAttack(PLAYER_MOVES.heavy);
  }

  tryParry() {
    if (!this.isAlive()) return false;
    if (this.state === 'guard') return true;
    if (!this.canAct('parry')) return false;
    this.guardHeld = false;
    this.parryHeld = true;
    this.state = 'parry';
    this.stateTime = 0;
    this.move = null;
    this.trail.length = 0;
    return true;
  }

  tryDodge(dir = 0, options = {}) {
    if (!this.isAlive() || this.dodgeCooldown > 0) return false;
    const cost = options.free ? 0 : 26;
    if (!options.force && this.stamina < cost) return false;
    if (!options.force && !['idle', 'move', 'recover', 'guard', 'parry'].includes(this.state)) return false;
    if (!options.force && this.state === 'recover' && this.move && this.stateTime < this.move.recover * 0.35) return false;
    this.stamina -= cost;
    this.dodgeDir = dir !== 0 ? Math.sign(dir) : -this.facing;
    this.state = 'dodge';
    this.stateTime = 0;
    this.stateDur = options.short ? 0.29 : 0.37;
    this.dodgeSpeed = options.short ? 640 : 760;
    this.dodgeInvuln = options.short ? 0.17 : 0.235;
    this.charging = false;
    this.move = null;
    this.trail.length = 0;
    this.ghostTimer = 0;
    this.dodgeCooldown = 0.1;
    return true;
  }

  breakPosture() {
    if (!this.isAlive() || this.state === 'broken' || this.state === 'execute') return false;
    this.state = 'broken';
    this.stateTime = 0;
    this.stateDur = this.isPlayer ? 2.2 : 2.85;
    this.posture = this.postureLimit;
    this.brokenHold = false;
    this.charging = false;
    this.move = null;
    this.trail.length = 0;
    this.vx *= 0.2;
    return true;
  }

  enterParrySuccess(dirFromAttacker) {
    this.state = 'parrySuccess';
    this.stateTime = 0;
    this.stateDur = 0.24;
    this.parryGrace = 0.16;
    this.vx = dirFromAttacker * 135;
    this.posture = Math.max(0, this.posture - 20);
    this.postureDelay = 1.4;
    this.stamina = Math.min(this.maxStamina, this.stamina + 14);
  }

  enterParried(knockDir) {
    this.state = 'parried';
    this.stateTime = 0;
    this.stateDur = 0.62;
    this.charging = false;
    this.move = null;
    this.trail.length = 0;
    this.vx = knockDir * 210;
  }

  stagger(duration, knockVx) {
    if (!this.isAlive()) return;
    this.state = 'hit';
    this.stateTime = 0;
    this.stateDur = duration;
    this.charging = false;
    this.move = null;
    this.trail.length = 0;
    this.vx = knockVx;
    this.hitFlash = 0.16;
  }

  die(executed = false) {
    if (!this.isAlive()) return;
    this.vitality = 0;
    this.wasExecuted = executed;
    this.state = 'dead';
    this.stateTime = 0;
    this.charging = false;
    this.move = null;
    this.trail.length = 0;
    this.brokenHold = false;
    this.landStamped = false;
  }

  startExecute(target) {
    this.state = 'execute';
    this.stateTime = 0;
    this.stateDur = 1.38;
    this.executeTarget = target;
    this.executeCutDone = false;
    this.facing = target.x >= this.x ? 1 : -1;
    this.charging = false;
    this.move = null;
    this.vx = 0;
    target.brokenHold = true;
    target.executedBy = this;
    target.state = 'broken';
    target.stateTime = 0;
    target.vx = 0;
  }

  toWorld(pt) {
    return { x: this.x + pt[0] * this.facing, y: GROUND_Y + this.airY + pt[1] };
  }

  getBladePoints() {
    const h = this.toWorld(this.pose.handR);
    const ang = this.pose.ang;
    const len = this.bladeLength * (this.limbScaleY || 1) * (this.state === 'attack' && this.move?.pose === 'iai' ? 1.08 : 1);
    return {
      base: h,
      tip: { x: h.x + Math.cos(ang) * len * this.facing, y: h.y + Math.sin(ang) * len },
      angle: ang,
    };
  }

  computePose(time) {
    const s = this.state;
    const breathe = Math.sin(time * 2.6 + this.seed) * 1.4;
    let pose;

    if (s === 'dead' || s === 'executed') {
      const u = clamp(this.stateTime / 0.5, 0, 1);
      const e = easeInCubic(u);
      pose = lerpPose(POSES.idle, POSES.lying, e);
      if (u > 0.75) {
        const b = Math.sin((u - 0.75) * Math.PI * 4) * (1 - u) * 6;
        pose = lerpPose(pose, { ...pose, hip: [pose.hip[0], pose.hip[1] + b] }, 1);
      }
    } else if (s === 'idle' || s === 'move') {
      const speedRatio = clamp(Math.abs(this.vx) / this.moveSpeed, 0, 1.2);
      pose = lerpPose(POSES.idle, POSES.walk, speedRatio * 0.75);
      if (speedRatio > 0.05) {
        const s1 = Math.sin(this.walkPhase);
        const c1 = Math.cos(this.walkPhase);
        pose.footB = [-26 - s1 * 24 * speedRatio, -Math.max(0, c1) * 11 * speedRatio];
        pose.footF = [26 + s1 * 24 * speedRatio, -Math.max(0, -c1) * 11 * speedRatio];
        pose.kneeB = [-18 - s1 * 12, -31 - Math.max(0, c1) * 5];
        pose.kneeF = [20 + s1 * 12, -34 - Math.max(0, -c1) * 5];
      }
      pose.shoulder = [pose.shoulder[0], pose.shoulder[1] + breathe];
      pose.head = [pose.head[0], pose.head[1] + breathe];
      pose.handR = [pose.handR[0], pose.handR[1] + breathe * 1.4];
    } else if (s === 'guard') {
      pose = lerpPose(POSES.guard, POSES.idle, 0);
      pose.ang += Math.sin(time * 3) * 0.02;
    } else if (s === 'parry') {
      pose = lerpPose(POSES.idle, POSES.parry, easeOutCubic(this.stateTime / 0.055));
    } else if (s === 'parrySuccess') {
      pose = lerpPose(POSES.parrySuccess, POSES.guard, easeInOut(this.stateTime / this.stateDur));
    } else if (s === 'dodge') {
      const u = this.stateTime / this.stateDur;
      pose = lerpPose(POSES.idle, POSES.dodge, Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5));
      if (u > 0.6) pose = lerpPose(pose, POSES.idle, easeOutCubic((u - 0.6) / 0.4));
      pose.ang += this.dodgeDir * this.facing * -0.2;
    } else if (s === 'hit') {
      const u = clamp(this.stateTime / this.stateDur, 0, 1);
      pose = lerpPose(POSES.hit, POSES.idle, easeOutCubic(Math.max(0, (u - 0.25) / 0.75)));
    } else if (s === 'parried') {
      const u = clamp(this.stateTime / this.stateDur, 0, 1);
      pose = lerpPose(POSES.parried, POSES.idle, easeInOut(Math.max(0, (u - 0.4) / 0.6)));
      pose.shoulder[1] += Math.sin(this.stateTime * 35) * (1 - u) * 1.8;
    } else if (s === 'broken') {
      pose = lerpPose(POSES.idle, POSES.broken, easeOutCubic(this.stateTime / 0.22));
      const tr = Math.sin(time * 43) * 1.7;
      pose.head = [pose.head[0] + tr, pose.head[1]];
      pose.handR = [pose.handR[0] + tr, pose.handR[1]];
    } else if (s === 'execute') {
      const t = this.stateTime;
      if (t < 0.32) pose = lerpPose(POSES.guard, POSES.iaiWind, easeOutCubic(t / 0.26));
      else if (t < 0.52) pose = lerpPose(POSES.iaiWind, POSES.iaiStrike, easeOutCubic((t - 0.32) / 0.12));
      else if (t < 0.92) pose = lerpPose(POSES.iaiStrike, POSES.iaiFollow, easeOutCubic((t - 0.52) / 0.4));
      else pose = lerpPose(POSES.iaiFollow, POSES.sheathe, easeInOut((t - 0.92) / 0.55));
    } else if (s === 'win') {
      pose = lerpPose(POSES.idle, POSES.sheathe, easeInOut(clamp(this.stateTime / 0.9, 0, 1)));
      pose.shoulder[1] += breathe;
    } else if (s === 'windup' && this.move) {
      const m = this.move;
      const w = Math.max(0.05, m.windup);
      const u = easeOutCubic(clamp(this.stateTime / (w * 0.9), 0, 1));
      let target = POSES.lightWind;
      if (m.pose === 'heavy') target = lerpPose(POSES.heavyWind, POSES.iaiWind, this.chargeRatio * 0.92);
      else if (m.pose === 'iai') target = POSES.iaiWind;
      else if (m.pose === 'reverse') target = POSES.reverseWind;
      else if (m.pose === 'cross') target = POSES.crossWind;
      else if (m.pose === 'thrust') target = POSES.thrustWind;
      pose = lerpPose(POSES.idle, target, u);
      // 蓄势微颤与压刀呼吸
      if (this.stateTime > w * 0.45) {
        const tremble = (m.heavy || m.pose === 'iai') ? Math.sin(time * 52) * 0.8 : 0;
        pose.handR[1] += tremble;
        pose.handR[0] += tremble * 0.5;
      }
    } else if (s === 'attack' && this.move) {
      const m = this.move;
      const a = Math.max(0.04, m.active);
      const u = clamp(this.stateTime / (a * 1.35), 0, 1);
      let w = POSES.lightWind, st = POSES.lightStrike, fo = POSES.lightFollow;
      if (m.pose === 'heavy') { w = POSES.heavyWind; st = POSES.heavyStrike; fo = POSES.heavyFollow; }
      else if (m.pose === 'iai') { w = POSES.iaiWind; st = POSES.iaiStrike; fo = POSES.iaiFollow; }
      else if (m.pose === 'reverse') { w = POSES.reverseWind; st = POSES.reverseStrike; fo = POSES.reverseFollow; }
      else if (m.pose === 'cross') { w = POSES.crossWind; st = POSES.crossStrike; fo = POSES.crossFollow; }
      else if (m.pose === 'thrust') { w = POSES.thrustWind; st = POSES.thrustStrike; fo = POSES.thrustFollow; }
      if (m.pose === 'heavy' && this.chargeRatio > 0.3) {
        w = lerpPose(w, POSES.iaiWind, this.chargeRatio * 0.85);
        st = this.chargeRatio > 0.55 ? lerpPose(POSES.heavyStrike, POSES.iaiStrike, 0.5) : st;
      }
      if (u < 0.38) pose = lerpPose(w, st, easeOutCubic(u / 0.38));
      else pose = lerpPose(st, fo, easeInOut((u - 0.38) / 0.62));
    } else if (s === 'recover' && this.move) {
      const m = this.move;
      const r = Math.max(0.08, m.recover);
      const u = easeOutCubic(clamp(this.stateTime / r, 0, 1));
      let fo = m.feint ? POSES.feintRecover : POSES.lightFollow;
      if (!m.feint) {
        if (m.pose === 'heavy') fo = POSES.heavyFollow;
        else if (m.pose === 'iai') fo = POSES.iaiFollow;
        else if (m.pose === 'reverse') fo = POSES.reverseFollow;
        else if (m.pose === 'cross') fo = POSES.crossFollow;
        else if (m.pose === 'thrust') fo = POSES.thrustFollow;
      }
      pose = lerpPose(fo, POSES.idle, u);
    } else {
      pose = lerpPose(BASE_POSE, BASE_POSE, 0);
    }

    // 不同流派骨相与身法比例（脚底 y=0 缩放不影响贴地）
    const arch = this.isPlayer ? 'player' : this.archetype;
    if (arch === 'saint') {
      for (const k of PT_KEYS) pose[k][1] *= 1.07;
      pose.ang *= 1.0;
      this.limbScaleY = 1.07;
    } else if (arch === 'twin') {
      for (const k of PT_KEYS) {
        pose[k][1] *= 0.93;
        pose[k][0] += (-pose[k][1]) * 0.09; // 前倾蓄势的猎手身法
      }
      if (this.state === 'idle' || this.state === 'move') {
        pose.handR[0] += 10;
        pose.ang = -0.48;
        pose.offAng = -0.92;
      }
      this.limbScaleY = 0.96;
    } else if (arch === 'ronin') {
      for (const k of PT_KEYS) {
        pose[k][0] *= 1.08;
        pose[k][1] *= 1.02;
      }
      this.limbScaleY = 1.02;
    } else {
      this.limbScaleY = 1.0;
    }
    this.pose = pose;
  }

  update(dt, game) {
    const time = game.worldTime;
    this.stateTime += dt;
    this.postureLag += (this.posture - this.postureLag) * Math.min(1, dt * 5);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.parryGrace = Math.max(0, this.parryGrace - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);

    if (this.state !== 'dead') {
      if (this.postureDelay > 0) this.postureDelay -= dt;
      else if (this.state !== 'broken') {
        const rate = this.state === 'guard' || this.state === 'parry' ? this.postureDecay * 0.25 : this.postureDecay;
        this.posture = Math.max(0, this.posture - rate * dt);
      }
      // 体力回复
      if (!['windup', 'attack', 'dodge'].includes(this.state)) {
        this.stamina = Math.min(this.maxStamina, this.stamina + (this.state === 'guard' ? 13 : 28) * dt);
      }
    }

    // 面向：非锁定状态自动面向对手
    const foe = this.isPlayer ? game.boss : game.player;
    if (foe && ['idle', 'move', 'guard', 'parry'].includes(this.state)) {
      if (Math.abs(foe.x - this.x) > 4) this.facing = foe.x > this.x ? 1 : -1;
    }

    // 状态推进
    if (this.state === 'idle' || this.state === 'move') {
      const targetVx = this.moveDir * this.moveSpeed * (this.state === 'move' || this.moveDir !== 0 ? 1 : 0);
      const accel = this.moveDir !== 0 ? 2300 : 2600;
      if (this.vx < targetVx) this.vx = Math.min(targetVx, this.vx + accel * dt);
      else if (this.vx > targetVx) this.vx = Math.max(targetVx, this.vx - accel * dt);
      this.state = Math.abs(this.vx) > 24 ? 'move' : 'idle';
      if (this.state === 'move') {
        this.walkPhase += dt * (5 + Math.abs(this.vx) * 0.03);
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.stepTimer = 0.25;
          if (game.particles) game.particles.spawnDust(this.x, GROUND_Y, -Math.sign(this.vx), 3, 0.65);
          if (this.isPlayer && game.audio) game.audio.step();
        }
      }
    } else if (this.state === 'guard') {
      const targetVx = this.moveDir * 92;
      this.vx += (targetVx - this.vx) * Math.min(1, dt * 14);
      if (!this.guardHeld && this.stateTime > 0.08) {
        this.state = 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'parry') {
      this.vx *= Math.exp(-14 * dt);
      if (this.parryHeld && this.stateTime >= this.parryWindow) {
        this.state = 'guard';
        this.stateTime = 0;
        this.guardHeld = true;
      } else if (this.stateTime >= 0.28) {
        this.state = 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'parrySuccess') {
      this.vx *= Math.exp(-10 * dt);
      if (this.stateTime >= this.stateDur) {
        this.state = this.parryHeld ? 'guard' : 'idle';
        this.guardHeld = this.parryHeld;
        this.stateTime = 0;
      }
    } else if (this.state === 'windup' && this.move) {
      this.vx *= Math.exp(-12 * dt);
      const m = this.move;
      if (m.holdable) {
        this.chargeRatio = clamp((this.stateTime - 0.24) / (m.maxHold - 0.24), 0, 1);
        if (this.chargeRatio > 0.48 && !this.chargeCuePlayed) {
          this.chargeCuePlayed = true;
          if (game.onChargeReady) game.onChargeReady(this);
        }
        const ready = this.stateTime >= m.windup;
        const canRelease = !this.holdHeavy || this.stateTime >= m.maxHold;
        if (ready && canRelease) this.beginAttack(game);
      } else if (this.stateTime >= m.windup) {
        if (m.feint) {
          this.state = 'recover';
          this.stateTime = 0;
          this.charging = false;
          if (game.onAttackFeint) game.onAttackFeint(this, m);
        } else {
          this.beginAttack(game);
        }
      }
    } else if (this.state === 'attack' && this.move) {
      const m = this.move;
      const dashDur = Math.max(0.11, m.active * 1.25);
      const foeDist = foe && foe.isAlive() ? (foe.x - this.x) * this.facing : 999;
      // 突进冲到剑锋距离即收势，不冲撞穿过对手身体
      const stopFactor = foeDist > 0 ? clamp((foeDist - 96) / 34, 0, 1) : 0;
      if (this.stateTime < dashDur) {
        const speed = (m.pose === 'iai' ? 2050 : clamp(m.lunge * 5.2, 180, 1420)) * stopFactor;
        this.vx = this.facing * speed * Math.pow(1 - this.stateTime / dashDur, 1.6);
      } else {
        this.vx *= Math.exp(-16 * dt);
      }
      if (this.stateTime <= m.active && !this.hitDone && game.resolveAttackHit) {
        game.resolveAttackHit(this, m);
      }
      // 刀光轨迹采样
      const bp = this.getBladePoints();
      this.trail.push({ bx: bp.base.x, by: bp.base.y, tx: bp.tip.x, ty: bp.tip.y, age: 0 });
      if (this.stateTime >= m.active) {
        this.state = 'recover';
        this.stateTime = 0;
      }
    } else if (this.state === 'recover' && this.move) {
      this.vx *= Math.exp(-11 * dt);
      if (this.stateTime >= this.move.recover) {
        this.state = 'idle';
        this.stateTime = 0;
        this.move = null;
      }
    } else if (this.state === 'dodge') {
      const u = this.stateTime / this.stateDur;
      this.vx = this.dodgeDir * this.dodgeSpeed * Math.pow(1 - Math.min(1, u), 1.8);
      this.airY = -Math.sin(Math.min(1, u * 1.2) * Math.PI) * 14;
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0) {
        this.ghostTimer = 0.032;
        this.ghosts.push({ x: this.x, airY: this.airY, facing: this.facing, pose: lerpPose(this.pose, this.pose, 0), life: 0, maxLife: 0.36 });
        if (game.particles) game.particles.spawnSmoke(this.x, GROUND_Y - 44 + this.airY, -this.dodgeDir, 2);
      }
      if (this.stateTime >= this.stateDur) {
        this.state = 'idle';
        this.stateTime = 0;
        this.airY = 0;
      }
    } else if (this.state === 'hit' || this.state === 'parried') {
      this.vx *= Math.exp(-7.5 * dt);
      const dur = this.stateDur || 0.35;
      if (this.stateTime >= dur) {
        this.state = 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'broken') {
      this.vx *= Math.exp(-9 * dt);
      if (!this.brokenHold && this.stateTime >= this.stateDur) {
        this.posture = this.postureLimit * 0.38;
        this.postureDelay = 1.1;
        this.state = 'idle';
        this.stateTime = 0;
      }
    } else if (this.state === 'execute') {
      const t = this.executeTarget;
      this.vx = 0;
      if (t) {
        if (t.state !== 'dead') {
          this.facing = t.x >= this.x ? 1 : -1;
          if (this.stateTime < 0.26) {
            const goalX = t.x - this.facing * 104;
            this.x = lerp(this.x, goalX, Math.min(1, dt * 16));
          } else if (this.stateTime < 0.52) {
            const goalX = t.x - this.facing * 98;
            this.x = lerp(this.x, goalX, Math.min(1, dt * 22));
          }
          if (this.stateTime >= 0.34 && !this.executeCutDone) {
            this.executeCutDone = true;
            if (game.onExecutionCut) game.onExecutionCut(this, t);
          }
        }
      }
      if (this.stateTime >= this.stateDur) {
        this.state = 'win';
        this.stateTime = 0;
      }
    } else if (this.state === 'dead') {
      this.vx *= Math.exp(-6 * dt);
      this.airY = 0;
      if (!this.landStamped && this.stateTime >= 0.44) {
        this.landStamped = true;
        if (game.onBodyLand) game.onBodyLand(this);
      }
    }

    // 位移与场地边界
    this.x += this.vx * dt;
    const bounds = game.arenaBounds || { min: 78, max: 1202 };
    if (this.x < bounds.min) { this.x = bounds.min; if (this.vx < 0) this.vx = 0; }
    if (this.x > bounds.max) { this.x = bounds.max; if (this.vx > 0) this.vx = 0; }

    // 收刀轨迹老化
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age += dt;
      if (this.trail[i].age > 0.17 || (this.state !== 'attack' && this.trail[i].age > 0.08)) this.trail.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life += dt;
      if (this.ghosts[i].life >= this.ghosts[i].maxLife) this.ghosts.splice(i, 1);
    }

    this.computePose(time);

    // 布料链更新
    const wind = (game.currentWind || 0.6) + Math.sin(time * 1.7 + this.seed) * 0.25;
    for (const r of this.ribbons) {
      const a = this.anchorFor(r.anchorType);
      r.update(dt, a.x, a.y, this.facing, wind, this.vx, time);
    }
  }

  beginAttack(game) {
    this.state = 'attack';
    this.stateTime = 0;
    this.move.power = this.chargeRatio || 0;
    this.hitDone = false;
    this.dodgedHit = false;
    this.charging = false;
    this.trail.length = 0;
    if (game.onAttackRelease) game.onAttackRelease(this, this.move);
  }
}
