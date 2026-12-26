export const eras = [
  {
    id: 'swing', years: '1920s—30s', title: '摇摆时代', english: 'Swing', titleTrack: '午夜之后的摇摆',
    englishTrack: 'AFTER HOURS', label: 'Swing Era', key: 'B♭', bpm: 128, meter: 4, color: '#b84b35', accent: '#d0a25e', sleeve: '#ae442f', ink: '#f1ddac',
    pattern: 'linear-gradient(112deg,transparent 47%,#e6bd7533 48%,#e6bd7533 50%,transparent 51%),repeating-linear-gradient(0deg,transparent 0,transparent 19px,#e6bd751c 20px)',
    description: '舞厅灯光亮起，大乐队让整座城市跟着摇晃。铜管一问一答，切分音把脚步轻轻推离地面。',
    tags: ['大乐队', '切分律动', '集体即兴'], cover: ['SWING', 'IN THE', 'MOOD'], series: 'THE DANCE HALL SESSIONS', trackNote: '摇摆舞池 · 第一面',
    chords: [[46,50,53,57],[43,47,50,53],[48,52,55,58],[41,45,48,52],[46,50,53,57],[43,47,50,53],[48,52,55,58],[41,45,48,52]],
    roots: [34,31,36,29,34,31,36,29],
    melody: [70,null,72,74,null,75,74,72,70,null,67,null,65,67,70,null,72,null,74,77,76,74,72,70,67,65,67,null,62,65,67,null],
    people: [{name:'Duke Ellington',year:'1899—1974',detail:'把大乐队变成一支会呼吸的调色笔。Ellington 为每个乐手独特的音色写作，让爵士从舞曲走向声音的诗。',tag:'作曲 / 钢琴 / 大乐队'}, {name:'Count Basie',year:'1904—1984',detail:'“少即是多”的摇摆大师。Basie 的钢琴留白与节奏组，像一台精确又松弛的摇摆机器。',tag:'钢琴 / 大乐队'}],
    tracks: ['午夜之后的摇摆', '蓝色节拍', '舞厅来信']
  },
  {
    id: 'bebop', years: '1940s', title: '比波普', english: 'Bebop', titleTrack: '午夜飞车',
    englishTrack: 'NIGHT EXPRESS', label: 'Bebop', key: 'D minor', bpm: 168, meter: 4, color: '#a83c2c', accent: '#92a6c2', sleeve: '#234f79', ink: '#eee4c7',
    pattern: 'linear-gradient(30deg,transparent 45%,#e7d9b522 45%,#e7d9b522 55%,transparent 55%),linear-gradient(-30deg,transparent 45%,#e7d9b511 45%,#e7d9b511 55%,transparent 55%)',
    description: '午夜的俱乐部里，旋律挣脱舞步，向上飞驰。更快的和声、更密的乐句，自由藏在每一次险峰转折。',
    tags: ['高速即兴', '延伸和声', '小俱乐部'], cover: ['BOP', 'AFTER', 'DARK'], series: 'THE MINTON SESSIONS', trackNote: '午夜快车 · 第二面',
    chords: [[50,53,57,60],[43,47,53,57],[50,53,57,60],[48,52,55,59],[43,47,53,57],[45,49,52,55],[50,53,57,60],[43,47,50,53]],
    roots: [38,31,38,36,31,33,38,31],
    melody: [74,76,77,79,81,79,77,76,74,72,73,74,77,81,79,77,76,74,72,70,69,70,72,74,77,76,74,73,72,70,69,67,69,70,72,74,76,77,81,80,79,77,76,74,73,72,74,77,81,84,81,79,77,76,74,72,70,69,67,69,70,72,73,74,76,77,79],
    people: [{name:'Charlie Parker',year:'1920—1955',detail:'Parker 以不可思议的速度重构旋律，却始终保持歌唱性。他的乐句穿过和弦，为现代爵士打开了一扇门。',tag:'中音萨克斯 / 作曲'}, {name:'Thelonious Monk',year:'1917—1982',detail:'不和谐的音、出其不意的停顿，Monk 让钢琴既有棱角，又有幽默。他证明独特比完美更重要。',tag:'钢琴 / 作曲'}],
    tracks: ['午夜飞车', '五十二街', '鸟的飞行']
  },
  {
    id: 'cool', years: '1950s—60s', title: '冷爵士与硬波普', english: 'Cool & Modal', titleTrack: '雾蓝的星期天',
    englishTrack: 'SUNDAY IN BLUE', label: 'Cool / Modal', key: 'F maj9', bpm: 92, meter: 4, color: '#547483', accent: '#9fb6b9', sleeve: '#9caeb0', ink: '#243e4b',
    pattern: 'radial-gradient(ellipse at 75% 30%,#e6e7d55c,transparent 60%),linear-gradient(110deg,transparent 49%,#2d52631a 50%,transparent 51%)',
    description: '把速度放慢，让空间也成为乐器。大七和弦像水汽舒展，低音提琴在安静里，一步一步走过清晨。',
    tags: ['调式爵士', '大七 / 九和弦', '呼吸与留白'], cover: ['KIND', 'OF', 'BLUE'], series: 'THE QUIET HOUR SESSIONS', trackNote: '房间里的雾 · 第三面',
    chords: [[53,57,60,64],[52,55,59,62],[50,53,57,60],[55,59,62,65],[53,57,60,64],[48,52,55,59],[50,53,57,60],[55,58,62,65]],
    roots: [29,28,26,31,29,24,26,31],
    melody: [72,null,null,null,76,null,74,null,72,null,null,null,69,null,null,null,71,null,null,null,74,null,72,null,69,null,null,null,67,null,null,null,69,null,72,null,76,null,79,null,77,76,74,null,null,null,72,null,null,null],
    people: [{name:'Miles Davis',year:'1926—1991',detail:'在《Kind of Blue》里，Davis 减少和弦的束缚，让旋律在调式中自由停留。沉默，也是他演奏的一部分。',tag:'小号 / 乐队领袖'}, {name:'Bill Evans',year:'1929—1980',detail:'Evans 的和弦像水彩一样层层晕开。根音的省略与精致的声部连接，改变了爵士钢琴的触感。',tag:'钢琴 / 和声革新'}],
    tracks: ['雾蓝的星期天', '远行的窗', '低音漫步']
  },
  {
    id: 'fusion', years: '1970s', title: '融合爵士', english: 'Fusion', titleTrack: '黄铜电流',
    englishTrack: 'BRASS CURRENT', label: 'Electric Fusion', key: 'E7♯9', bpm: 112, meter: 7, color: '#a7783c', accent: '#c3a46a', sleeve: '#8b693c', ink: '#272d25',
    pattern: 'repeating-linear-gradient(120deg,transparent 0,transparent 22px,#d8c78b25 23px,#d8c78b25 24px),linear-gradient(0deg,#b68e4b33,transparent)',
    description: '爵士插上电源，与摇滚、放克在同一拍相遇。电钢琴的暖色失真，七拍律动里长出新的可能性。',
    tags: ['电钢琴', '七拍律动', '爵士摇滚'], cover: ['HEAVY', 'WEATHER', 'AHEAD'], series: 'THE ELECTRIC SESSIONS', trackNote: '接通电流 · 第四面',
    chords: [[52,56,59,62],[45,49,52,55],[48,52,55,59],[47,51,54,57]],
    roots: [28,33,24,35],
    melody: [64,67,70,null,71,70,67,null,64,62,64,null,67,null,69,70,71,74,76,null,74,71,70,null,67,64,62,null,60,62,64,67,null,70,71,70,67,null,64,null,62,60,59,62,64,null,67,70,71,null,74,null,71,70,67,null,64,62,60,null],
    people: [{name:'Herbie Hancock',year:'1940—',detail:'从原声钢琴到合成器，Hancock 始终让技术服务于律动。《Head Hunters》把放克的节奏与爵士的开放连接起来。',tag:'键盘 / 作曲 / 电子探索'}, {name:'Weather Report',year:'1970—1986',detail:'这支乐队将即兴视为集体创作，电声、世界音乐与自由节奏彼此交汇，每个人都同时是独奏者与聆听者。',tag:'乐队 / 集体即兴'}],
    tracks: ['黄铜电流', '七拍天气', '夜行电路']
  }
];

export const instruments = {
  bass: { kicker: 'INSTRUMENT STUDY · I', title: 'Walking Bass', subtitle: '让和弦长出双脚', text: 'Walking Bass 通常以四分音符前进：根音给出和声的方向，五音与经过音连接下一站。它不抢旋律的注意力，却决定了整首曲子如何“走”。', detail: '本馆四个年代分别使用不同的低音线条：摇摆的稳健四拍、比波普的半音趋近、冷爵士的留白与融合爵士的切分电贝斯。' },
  ride: { kicker: 'INSTRUMENT STUDY · II', title: 'Swing Ride', subtitle: '摇摆不是平均', text: '经典的 ride 镲节奏把一拍分成长—短两份。长的部分落在拍点，短的部分轻轻弹起，形成身体自然想要跟随的摇曳感。', detail: '点击播放后，可以听到四个年代镲片密度与力度的差异。比波普更紧促，冷爵士更轻，融合爵士则转为七拍的切分层次。' },
  piano: { kicker: 'INSTRUMENT STUDY · III', title: 'Voicings', subtitle: '和弦的另一种打开方式', text: '同一个和弦，可以有完全不同的色彩。省略根音、加入九音或十三音，再安排音符之间的距离，便是爵士钢琴的 voicing 艺术。', detail: '大七与九和弦铺出冷爵士的雾蓝，变化的属和弦为比波普制造张力，Rhodes 电钢琴音色则为融合爵士镀上一层黄铜。' }
};
