export const LEVELS = [
  {
    number: '壹', name: '竹影 · 浪人', english: 'RONIN OF THE GROVE', subtitle: '竹影试锋', motto: '刀慢，心要更静。',
    health: 100, posture: 100, speed: 78, range: 127, reaction: 1.10,
    palette: { robe: '#3b4439', dark: '#202820', cloth: '#69705a', hat: 'kasa' },
    attacks: [
      { kind: 'light', windup: 0.61, active: 0.16, recover: 0.64, damage: 43, posture: 19, reach: 145 },
      { kind: 'heavy', windup: 0.96, active: 0.18, recover: 0.88, damage: 100, posture: 42, reach: 159 },
      { kind: 'double', windup: 0.57, active: 0.14, recover: 0.62, damage: 35, posture: 16, reach: 143, follow: 0.35 }
    ]
  },
  {
    number: '贰', name: '雾隐 · 双刀', english: 'TWIN BLADES IN MIST', subtitle: '雾隐听刃', motto: '快刀藏慢，慢里藏锋。',
    health: 112, posture: 116, speed: 112, range: 137, reaction: 0.39,
    palette: { robe: '#353c3b', dark: '#1d2525', cloth: '#737c74', hat: 'hood' },
    attacks: [
      { kind: 'light', windup: 0.34, active: 0.11, recover: 0.38, damage: 34, posture: 17, reach: 143 },
      { kind: 'double', windup: 0.46, active: 0.12, recover: 0.55, damage: 29, posture: 17, reach: 151, follow: 0.26 },
      { kind: 'heavy', windup: 0.86, active: 0.16, recover: 0.69, damage: 90, posture: 35, reach: 168 }
    ]
  },
  {
    number: '叁', name: '孤峰 · 剑圣', english: 'THE SOLITARY SWORD SAINT', subtitle: '孤峰问道', motto: '看见闪光，已是刀落之后。',
    health: 128, posture: 128, speed: 126, range: 153, reaction: 0.31,
    palette: { robe: '#282d29', dark: '#151b17', cloth: '#596256', hat: 'topknot' },
    attacks: [
      { kind: 'light', windup: 0.38, active: 0.10, recover: 0.40, damage: 44, posture: 22, reach: 155 },
      { kind: 'heavy', windup: 0.65, active: 0.17, recover: 0.70, damage: 100, posture: 47, reach: 215, dash: true },
      { kind: 'feint', windup: 0.73, active: 0.10, recover: 0.45, damage: 62, posture: 29, reach: 164, feintAt: 0.40 },
      { kind: 'double', windup: 0.42, active: 0.11, recover: 0.44, damage: 38, posture: 21, reach: 153, follow: 0.19 }
    ]
  }
];
