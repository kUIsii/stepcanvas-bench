export const LEVELS = [
  {
    numeral: '壹',
    name: '竹影 · 浪人',
    shortName: '竹影浪人',
    epithet: '一刀一息，来去皆诚',
    intro: '竹影横斜，试刃先问心。',
    weapon: 'katana',
    bossTint: '#262625',
    accent: '#7d513b',
    speed: 188,
    cooldown: 1.05,
    health: 100,
    ai: 'ronin',
  },
  {
    numeral: '贰',
    name: '雾隐 · 双刀',
    shortName: '雾隐双刀',
    epithet: '疾斩如雾，快慢相生',
    intro: '雾里双锋，莫追第一刀。',
    weapon: 'twin',
    bossTint: '#202224',
    accent: '#5f675f',
    speed: 238,
    cooldown: 0.76,
    health: 112,
    ai: 'twin',
  },
  {
    numeral: '叁',
    name: '孤峰 · 剑圣',
    shortName: '孤峰剑圣',
    epithet: '心居孤峰，刃在未发',
    intro: '见其起手，亦见其未发。',
    weapon: 'odachi',
    bossTint: '#18191b',
    accent: '#8a3b30',
    speed: 214,
    cooldown: 0.64,
    health: 124,
    ai: 'master',
  },
];

export function getLevel(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}
