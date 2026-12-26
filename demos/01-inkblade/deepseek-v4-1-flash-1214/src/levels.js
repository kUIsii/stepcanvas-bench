// 关卡、角色配色与招式数据（全部数值为可调平衡参数）
export const STAGE = { baseW: 1280, baseH: 720, groundY: 590 };

export const PALETTES = {
  player: {
    outer: '#f1eadd', outerShade: '#d8ccb9', outerDark: '#b9ac97',
    trim: '#242529', inner: '#2c2d31',
    pants: '#303136', pantsShade: '#1e1f22',
    sash: '#b83227', skin: '#e4d3bc', skinShade: '#c8b095',
    hair: '#1c1d20', hairHi: '#3c3d42',
    boots: '#222326', blade: '#dedbd2', bladeEdge: '#56544f',
    hilt: '#2a2521', guard: '#3a3027', accent: '#b83227', eye: '#1b1b1e',
    hat: null, mask: null, paleUnder: false,
  },
  ronin: {
    outer: '#4c463d', outerShade: '#322e29', outerDark: '#211f1c',
    trim: '#1c1a18', inner: '#292623',
    pants: '#2d2a26', pantsShade: '#1c1a18',
    sash: '#7c6c52', skin: '#cdb79f', skinShade: '#ab9178',
    hair: '#1a1a1c', hairHi: '#343436',
    boots: '#1e1c1a', blade: '#d5d1c6', bladeEdge: '#4d4b47',
    hilt: '#29231e', guard: '#42372b', accent: '#8d3a2a', eye: '#1b1b1e',
    hat: '#77654b', hatShade: '#4a3e30', mask: null, paleUnder: false,
  },
  twin: {
    outer: '#5e6a65', outerShade: '#3d4743', outerDark: '#272f2c',
    trim: '#1f2523', inner: '#2c3431',
    pants: '#242a28', pantsShade: '#171b1a',
    sash: '#b83227', skin: '#d7c2aa', skinShade: '#b59c83',
    hair: '#1b1c1e', hairHi: '#3a3c3f',
    boots: '#1b1e1d', blade: '#d9d7cf', bladeEdge: '#535450',
    hilt: '#252321', guard: '#383a36', accent: '#b83227', eye: '#1b1b1e',
    hat: null, mask: '#343c39', paleUnder: false,
  },
  saint: {
    outer: '#313338', outerShade: '#202226', outerDark: '#151619',
    trim: '#eae2d4', inner: '#e9e1d2',
    pants: '#242529', pantsShade: '#16171a',
    sash: '#b83227', skin: '#dccbb5', skinShade: '#b9a38b',
    hair: '#e9e3d8', hairHi: '#fbf8f1',
    boots: '#1b1c1f', blade: '#e4e1d8', bladeEdge: '#5b5954',
    hilt: '#27221f', guard: '#3d3229', accent: '#b83227', eye: '#1b1b1e',
    hat: null, mask: null, paleUnder: true,
  },
};

// 玩家轻斩三连：出招快、硬直短，削减架势并打断轻动作
export const PLAYER_LIGHT_CHAIN = [
  {
    key: 'light1', name: '轻斩 · 一', windup: 0.10, active: 0.10, recovery: 0.20,
    range: 132, advance: 24, damage: 7, postureDmg: 11, blockPosture: 9,
    parryStagger: 0.55, hitstop: 42, type: 'light', armor: false,
    poseKey: 'slash1', sfx: 'light', knockback: 110, glint: 'none',
  },
  {
    key: 'light2', name: '轻斩 · 二', windup: 0.09, active: 0.10, recovery: 0.23,
    range: 136, advance: 26, damage: 8, postureDmg: 13, blockPosture: 10,
    parryStagger: 0.6, hitstop: 45, type: 'light', armor: false,
    poseKey: 'slash2', sfx: 'light', knockback: 120, glint: 'none',
  },
  {
    key: 'light3', name: '轻斩 · 三', windup: 0.12, active: 0.11, recovery: 0.30,
    range: 148, advance: 34, damage: 11, postureDmg: 18, blockPosture: 14,
    parryStagger: 0.7, hitstop: 58, type: 'light', armor: false,
    poseKey: 'slash3', sfx: 'light', knockback: 180, glint: 'normal',
  },
];

export const PLAYER_CFG = {
  id: 'player',
  archetype: 'player',
  style: 'player',
  name: '墨客',
  seal: '墨',
  palette: PALETTES.player,
  weaponLen: 98,
  weaponKind: 'dao',
  dual: false,
  wideSleeves: true,
  maxHp: 100,
  maxPosture: 100,
  maxStamina: 100,
  speed: 236,
  accel: 2600,
  friction: 3000,
  dodgeSpeed: 640,
  dodgeDur: 0.27,
  iframe: 0.23,
  parryWindow: 0.22,
  breakDuration: 2.1,
  postureRegenDelay: 2.8,
  postureRegen: 5,
  staminaRegen: 28,
  staminaDelay: 0.42,
  lightChain: PLAYER_LIGHT_CHAIN,
  heavyBase: {
    key: 'heavy', name: '重斩', windup: 0.36, active: 0.14, recovery: 0.42,
    range: 172, advance: 44, damage: 44, postureDmg: 34, blockPosture: 46,
    parryStagger: 1.15, hitstop: 82, type: 'heavy', armor: true,
    poseKey: 'heavy', sfx: 'heavy', knockback: 300, glint: 'heavy',
  },
};

function atk(o) {
  return {
    key: 'x', name: '', windup: 0.5, active: 0.12, recovery: 0.4,
    range: 150, advance: 36, lunge: 0, damage: 14, postureDmg: 18,
    blockPosture: 16, parryStagger: 0.85, hitstop: 55, chip: 0,
    type: 'light', armor: false, poseKey: 'slash1', sfx: 'light',
    knockback: 150, glint: 'none', feintAt: 0, ...o,
  };
}

const L1_ATTACKS = {
  sweep: atk({
    key: 'sweep', name: '横薙', windup: 0.58, active: 0.14, recovery: 0.44,
    range: 162, advance: 42, damage: 13, postureDmg: 18, blockPosture: 16,
    parryStagger: 0.95, hitstop: 56, poseKey: 'slash1', knockback: 150,
  }),
  chop: atk({
    key: 'chop', name: '落叶斩', windup: 0.66, active: 0.15, recovery: 0.48,
    range: 166, advance: 46, damage: 16, postureDmg: 21, blockPosture: 19,
    parryStagger: 1.0, hitstop: 64, poseKey: 'slash3', knockback: 175,
  }),
  thrust: atk({
    key: 'thrust', name: '突刺', windup: 0.72, active: 0.12, recovery: 0.52,
    range: 194, advance: 76, damage: 21, postureDmg: 23, blockPosture: 24,
    parryStagger: 1.0, hitstop: 68, type: 'thrust', poseKey: 'thrust', knockback: 190,
  }),
  heavy: atk({
    key: 'heavy', name: '断竹', windup: 0.96, active: 0.16, recovery: 0.64,
    range: 182, advance: 60, damage: 34, postureDmg: 36, blockPosture: 44,
    parryStagger: 1.25, hitstop: 90, type: 'heavy', armor: true,
    poseKey: 'heavy', sfx: 'heavy', knockback: 290, glint: 'heavy', chip: 4,
  }),
};

const L2_ATTACKS = {
  dual1: atk({
    key: 'dual1', name: '左切', windup: 0.27, active: 0.09, recovery: 0.28,
    range: 130, advance: 38, damage: 10, postureDmg: 12, blockPosture: 10,
    parryStagger: 0.68, hitstop: 42, poseKey: 'dual1', knockback: 110,
  }),
  dual2: atk({
    key: 'dual2', name: '右切', windup: 0.20, active: 0.09, recovery: 0.30,
    range: 134, advance: 36, damage: 11, postureDmg: 14, blockPosture: 11,
    parryStagger: 0.7, hitstop: 44, poseKey: 'dual2', knockback: 120,
  }),
  dualSlow: atk({
    key: 'dualSlow', name: '沉雾', windup: 0.48, active: 0.10, recovery: 0.34,
    range: 142, advance: 46, damage: 16, postureDmg: 20, blockPosture: 16,
    parryStagger: 0.86, hitstop: 58, poseKey: 'dualSlow', knockback: 170,
  }),
  cross: atk({
    key: 'cross', name: '交雾', windup: 0.40, active: 0.12, recovery: 0.36,
    range: 146, advance: 50, damage: 17, postureDmg: 22, blockPosture: 18,
    parryStagger: 0.86, hitstop: 60, poseKey: 'dualCross', knockback: 180,
  }),
  spin: atk({
    key: 'spin', name: '雾隐 · 回风', windup: 0.76, active: 0.20, recovery: 0.52,
    range: 162, advance: 66, damage: 28, postureDmg: 32, blockPosture: 38,
    parryStagger: 1.12, hitstop: 84, type: 'heavy', armor: true,
    poseKey: 'dualSpin', sfx: 'heavy', knockback: 270, glint: 'heavy', chip: 3,
  }),
  dash: atk({
    key: 'dash', name: '穿雾', windup: 0.46, active: 0.12, recovery: 0.42,
    range: 150, advance: 16, lunge: 170, damage: 15, postureDmg: 18,
    blockPosture: 15, parryStagger: 0.82, hitstop: 56, poseKey: 'dualDash',
    knockback: 170, glint: 'normal',
  }),
};

const L3_ATTACKS = {
  quick: atk({
    key: 'quick', name: '霜刃', windup: 0.30, active: 0.09, recovery: 0.25,
    range: 142, advance: 32, damage: 14, postureDmg: 16, blockPosture: 14,
    parryStagger: 0.64, hitstop: 48, poseKey: 'slash1', knockback: 140,
  }),
  quick2: atk({
    key: 'quick2', name: '回霜', windup: 0.22, active: 0.09, recovery: 0.28,
    range: 146, advance: 34, damage: 15, postureDmg: 18, blockPosture: 15,
    parryStagger: 0.64, hitstop: 48, poseKey: 'slash2', knockback: 150,
  }),
  counter: atk({
    key: 'counter', name: '反斩', windup: 0.19, active: 0.09, recovery: 0.28,
    range: 150, advance: 38, damage: 16, postureDmg: 19, blockPosture: 16,
    parryStagger: 0.58, hitstop: 52, poseKey: 'slash2', knockback: 165, glint: 'normal',
  }),
  iaido: atk({
    key: 'iaido', name: '居合 · 一闪', windup: 0.82, active: 0.10, recovery: 0.58,
    range: 176, advance: 16, lunge: 255, damage: 42, postureDmg: 44,
    blockPosture: 52, parryStagger: 1.05, hitstop: 95, type: 'heavy', armor: true,
    poseKey: 'iaido', sfx: 'heavy', knockback: 320, glint: 'iaido', chip: 5,
  }),
  feintCut: atk({
    key: 'feintCut', name: '虚晃 · 变招', windup: 0.60, active: 0.11, recovery: 0.38,
    range: 154, advance: 18, lunge: 95, damage: 21, postureDmg: 24,
    blockPosture: 22, parryStagger: 0.76, hitstop: 62, poseKey: 'slash1',
    sfx: 'feint', knockback: 190, glint: 'feint', feintAt: 0.37,
  }),
  feintDelay: atk({
    key: 'feintDelay', name: '居合 · 迟', windup: 0.98, active: 0.10, recovery: 0.58,
    range: 176, advance: 16, lunge: 255, damage: 42, postureDmg: 44,
    blockPosture: 52, parryStagger: 1.05, hitstop: 95, type: 'heavy', armor: true,
    poseKey: 'iaido', sfx: 'heavy', knockback: 320, glint: 'feintDelay', chip: 5,
  }),
  drawQuick: atk({
    key: 'drawQuick', name: '拔刀 · 燕返', windup: 0.42, active: 0.10, recovery: 0.32,
    range: 152, advance: 16, lunge: 110, damage: 18, postureDmg: 22,
    blockPosture: 20, parryStagger: 0.8, hitstop: 58, poseKey: 'iaido',
    knockback: 190, glint: 'normal',
  }),
};

export const LEVELS = [
  {
    index: 0, numeral: '壹', ordinal: '第一关', short: '竹影', title: '竹影 · 浪人',
    bossName: '竹影 · 浪人', seal: '浪', quote: '刀出无声，叶落知秋。',
    guide: '看准刀势，L / 空格 弹反；K 蓄势重斩，破其架势。',
    palette: PALETTES.ronin, style: 'ronin', archetype: 'ronin',
    weaponLen: 124, weaponKind: 'nodachi', dual: false, wideSleeves: true,
    maxHp: 104, maxPosture: 108, speed: 146, accel: 1700, friction: 2200, parryWindow: 0.22,
    postureRegen: 4, postureRegenDelay: 2.8, breakDuration: 2.7,
    blockChance: 0.45, parryChance: 0.08, dodgeChance: 0.03,
    preferMin: 128, preferMax: 172, thinkMin: 0.56, thinkMax: 0.96,
    aggression: 1.0, hopBackChance: 0.0, counterDelay: 0.28, counterChance: 0.3, counterAttack: 'sweep',
    parryRecoverMul: 1.0,
    attacks: L1_ATTACKS,
    sequences: [
      { id: 'sweep', steps: [{ key: 'sweep', at: 0 }], weight: 3.0, cooldown: 1.35 },
      { id: 'chop', steps: [{ key: 'chop', at: 0 }], weight: 2.2, cooldown: 1.6 },
      { id: 'thrust', steps: [{ key: 'thrust', at: 0 }], weight: 2.0, cooldown: 1.9, minDist: 110, maxDist: 245 },
      { id: 'sweep-chop', steps: [{ key: 'sweep', at: 0 }, { key: 'chop', at: 1.08 }], weight: 2.1, cooldown: 2.5 },
      { id: 'heavy', steps: [{ key: 'heavy', at: 0 }], weight: 2.0, cooldown: 3.6 },
    ],
  },
  {
    index: 1, numeral: '贰', ordinal: '第二关', short: '雾隐', title: '雾隐 · 双刀',
    bossName: '雾隐 · 双刀', seal: '雾', quote: '雾起双锋，快慢无常。',
    guide: '快慢二连变幻莫测；可瞬步穿过刀锋，或弹反后贴身追击。',
    palette: PALETTES.twin, style: 'twin', archetype: 'twin',
    weaponLen: 72, weaponKind: 'twin', dual: true, wideSleeves: false,
    maxHp: 104, maxPosture: 124, speed: 208, accel: 2900, friction: 2800, parryWindow: 0.22,
    postureRegen: 5, postureRegenDelay: 2.5, breakDuration: 2.25,
    blockChance: 0.32, parryChance: 0.12, dodgeChance: 0.38,
    preferMin: 96, preferMax: 148, thinkMin: 0.27, thinkMax: 0.52,
    aggression: 1.35, hopBackChance: 0.44, hopBackDist: 150, hopBackTime: 0.24,
    counterDelay: 0.16, counterChance: 0.22, counterAttack: 'dual2', parryRecoverMul: 0.86,
    attacks: L2_ATTACKS,
    sequences: [
      { id: 'fast-two', steps: [{ key: 'dual1', at: 0 }, { key: 'dual2', at: 0.55 }], weight: 3.2, cooldown: 1.05 },
      { id: 'slow-two', steps: [{ key: 'dual1', at: 0 }, { key: 'dualSlow', at: 0.68 }], weight: 2.6, cooldown: 1.25 },
      { id: 'cross', steps: [{ key: 'cross', at: 0 }, { key: 'dual2', at: 0.62 }], weight: 2.2, cooldown: 1.45 },
      { id: 'spin', steps: [{ key: 'spin', at: 0 }, { key: 'dual2', at: 1.12 }], weight: 1.6, cooldown: 2.8 },
      { id: 'dash', steps: [{ key: 'dash', at: 0 }, { key: 'dual2', at: 0.64 }], weight: 2.2, cooldown: 1.8, minDist: 165, maxDist: 370 },
    ],
  },
  {
    index: 2, numeral: '叁', ordinal: '第三关', short: '孤峰', title: '孤峰 · 剑圣',
    bossName: '孤峰 · 剑圣', seal: '峰', quote: '孤峰一线，拔刀即是生死。',
    guide: '居合闪光只在瞬息；虚晃变招需辨真假，弹反后立即反击。',
    palette: PALETTES.saint, style: 'saint', archetype: 'saint',
    weaponLen: 112, weaponKind: 'katana', dual: false, wideSleeves: true,
    maxHp: 116, maxPosture: 134, speed: 192, accel: 2600, friction: 2600, parryWindow: 0.22,
    postureRegen: 6, postureRegenDelay: 2.4, breakDuration: 2.05,
    blockChance: 0.38, parryChance: 0.45, dodgeChance: 0.12,
    preferMin: 140, preferMax: 205, thinkMin: 0.34, thinkMax: 0.62,
    aggression: 1.2, hopBackChance: 0.12, hopBackDist: 120, hopBackTime: 0.2,
    counterDelay: 0.10, counterChance: 0.62, counterAttack: 'counter', parryRecoverMul: 0.72,
    attacks: L3_ATTACKS,
    sequences: [
      { id: 'quick', steps: [{ key: 'quick', at: 0 }], weight: 2.2, cooldown: 1.1 },
      { id: 'quick-two', steps: [{ key: 'quick', at: 0 }, { key: 'quick2', at: 0.62 }], weight: 2.2, cooldown: 1.6 },
      { id: 'iaido', steps: [{ key: 'iaido', at: 0 }], weight: 2.4, cooldown: 2.2, minDist: 130, maxDist: 420 },
      { id: 'feint-cut', steps: [{ key: 'feintCut', at: 0 }, { key: 'quick2', at: 0.82 }], weight: 2.2, cooldown: 1.7, minDist: 90, maxDist: 330 },
      { id: 'feint-delay', steps: [{ key: 'feintDelay', at: 0 }], weight: 1.7, cooldown: 2.2, minDist: 120, maxDist: 420 },
      { id: 'draw', steps: [{ key: 'drawQuick', at: 0 }], weight: 1.9, cooldown: 1.45, minDist: 125, maxDist: 265 },
      { id: 'iaido-follow', steps: [{ key: 'iaido', at: 0 }, { key: 'quick2', at: 1.12 }], weight: 2.2, cooldown: 2.6, minHpFrac: 0.56 },
      { id: 'feint-cut-two', steps: [{ key: 'feintCut', at: 0 }, { key: 'quick2', at: 0.82 }, { key: 'counter', at: 1.42 }], weight: 1.8, cooldown: 2.4, minHpFrac: 0.56 },
    ],
  },
];
