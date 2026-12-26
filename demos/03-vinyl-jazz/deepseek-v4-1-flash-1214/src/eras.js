// 四个年代的叙事、唱片与试听数据。
// 所有音频均由 src/audio-engine.js 实时合成，这里的模式/律动描述与合成器保持一致。

export const ERAS = [
  {
    id: 'swing',
    num: '01',
    years: '1920s–30s',
    yearsLong: '1920s — 1930s',
    yearShort: '1920s—30s',
    title: '摇摆时代',
    en: 'Swing',
    kicker: '大乐队 · 舞厅 · 切分摇摆',
    zone: 'light',
    coverMotto: 'RHYTHM IN THE ROUND',
    tagline: '让整个舞池一起晃动的铜管浪潮',
    lead: '三连音里的「叮—叮哒—叮」，把舞池的木地板变成一面巨大的共鸣箱。',
    essay: [
      '1920 年代，广播把大乐队的声音送进客厅，舞厅的木地板则在铜管与鼓刷下整夜发烫。爵士不再只是新奥尔良街头的进行曲，它变成了为跳舞而生的精密机器：成排的铜管与萨克斯，加上一把行走低音和一面叮当作响的 Ride 镲。',
      '摇摆的秘密藏在节奏的缝隙里——成对的八分音符并不均分，前长后短，像脚步轻轻一拖。Louis Armstrong 把即兴独奏推到舞台中央，Duke Ellington 让乐队成为一支会呼吸的管弦乐团，Count Basie 则用最少的音符换来最大的律动。'
    ],
    specs: [
      { label: 'BPM', value: '136–154' },
      { label: '拍号 / 律动', value: '4/4 · Swing' },
      { label: '和声', value: 'B♭ 大调 I–vi–ii–V' },
      { label: '主角音色', value: '铜管 · Ride 镲' }
    ],
    notes: [
      {
        title: 'Ride 镲：叮—叮哒—叮',
        text: '三连音里的「叮—叮哒—叮」是摇摆的心跳。重音落在第 2、4 拍，舞步自然被向前推。'
      },
      {
        title: 'Walking Bass：每拍一步',
        text: '低音提琴踩着四分音符向上行走，用半音接近下一个和弦根音，像舞伴稳稳托住你的腰。'
      },
      {
        title: '铜管对话：呼—应',
        text: '小号提出问题，单簧管或弱音器在下一句回答；留白和音符一样重要。'
      }
    ],
    quote: {
      text: '「如果你非要问，那你永远也不会懂。」',
      cite: '传为 Louis Armstrong 被问起什么是摇摆时的回答'
    },
    cards: [
      {
        kind: '人物',
        name: 'Duke Ellington',
        role: '把乐队当作一件乐器',
        body: '从哈莱姆的棉花俱乐部到卡内基音乐厅，Ellington 用《Black, Brown and Beige》证明爵士可以写成组曲。他的钢琴像调色盘，铜管是加了弱音器的丝绒。',
        cue: '听：铜管声部像呼吸一样一开一合，给独奏留出位置。'
      },
      {
        kind: '乐器',
        name: '弱音器铜管',
        role: '一把黄铜，三种表情',
        body: '皮搋形（Plunger）、杯形（Cup）与 Harmon 弱音器，让同一支小号发出从鼻音、低语到啸叫的音色。Swing 的俏皮有一半来自它们。',
        cue: '听：A3《电台弱音器》里带鼻音的短句。'
      },
      {
        kind: '和声',
        name: 'I–vi–ii–V',
        role: '最会跳舞的四个和弦',
        body: 'B♭6 – Gm7 – Cm7 – F7 的循环，既有回家的安定，也有下一句的期待。中间插入一个 G7 属和弦，就能把舞池再点亮一次。',
        cue: '听：钢琴切分和弦在弱拍上轻轻一推。'
      }
    ],
    albums: [
      { year: '1932', artist: 'Duke Ellington', title: "It Don't Mean a Thing (If It Ain't Got That Swing)", note: '标题成了整个时代的注脚。' },
      { year: '1937', artist: 'Count Basie', title: 'One O’Clock Jump', note: '十二小节蓝调，简洁得像一句口号。' },
      { year: '1937', artist: 'Benny Goodman', title: 'Sing, Sing, Sing', note: '鼓点越敲越紧，舞池彻底失控。' }
    ],
    tracks: [
      {
        id: 'A1', title: '琥珀舞池', en: 'Amber Ballroom', bpm: 148, year: '1937',
        mode: 'B♭ 大调 · I–vi–ii–V', modeShort: 'B♭ Major · I–vi–ii–V',
        rhythm: 'Swing 4/4 · Ride 三连音', duration: '02:42',
        voice: 'trumpet', variant: 0, leadLabel: '小号领奏'
      },
      {
        id: 'A2', title: '午夜单簧管', en: 'Midnight Clarinet', bpm: 136, year: '1935',
        mode: 'B♭ 大调 · 问答乐句', modeShort: 'B♭ Major · Call & Response',
        rhythm: 'Swing 4/4 · 弱拍切分', duration: '03:08',
        voice: 'clarinet', variant: 1, leadLabel: '单簧管领奏'
      },
      {
        id: 'A3', title: '电台弱音器', en: 'Radio Mute', bpm: 154, year: '1939',
        mode: 'B♭ 大调 · 切分蓝调', modeShort: 'B♭ Major · Radio Blues',
        rhythm: 'Swing 4/4 · 弱拍重音', duration: '02:55',
        voice: 'muted', variant: 2, leadLabel: '弱音小号'
      }
    ]
  },
  {
    id: 'bebop',
    num: '02',
    years: '1940s',
    yearsLong: '1940s',
    yearShort: '1940s',
    title: '比波普',
    en: 'Bebop',
    kicker: '小乐队 · 高速切分 · 半音包围',
    zone: 'dark',
    coverMotto: 'COBALT / CHROMATIC / FAST',
    tagline: '把舞步甩在身后，坐下来听一场速度革命',
    lead: '萨克斯像一串脱轨的烟花，和弦被拆开、重写，再以更快的速度抛回空中。',
    essay: [
      '1940 年代中期，一群不想再为舞步服务的年轻人把速度推到了极限。Charlie Parker 的中音萨克斯像一串脱轨的烟花，Dizzy Gillespie 在《Salt Peanuts》里把和声与节奏拧成恶作剧；小乐队取代了大乐队，观众坐下来，第一次为了「听」而听。',
      '比波普是爵士的现代主义革命：更快的速度、更密的十六分音符、更复杂的扩展和声，以及把标准和弦改写成全新旋律的「Contrafact」传统。钢琴不再只是节拍器，它的切分和弦像拳击手的刺拳，短促、精准、出其不意。'
    ],
    specs: [
      { label: 'BPM', value: '188–204' },
      { label: '拍号 / 律动', value: '4/4 · 直八分与十六分' },
      { label: '和声', value: 'B♭ 蓝调 12 小节' },
      { label: '主角音色', value: '中音萨克斯 · 切分钢琴' }
    ],
    notes: [
      {
        title: '十六分线条',
        text: '萨克斯的乐句沿着和弦音与半音包围上下翻滚，重音避开正拍，像在节拍上打水漂。'
      },
      {
        title: '三全音与变化音',
        text: '把属和弦的五音压低、九音升高，紧张感不解决，句子就始终悬在半空。'
      },
      {
        title: '踩镲守门',
        text: 'Ride 镲飞快，但踩镲仍稳稳踩在第 2、4 拍——那是比波普在狂奔中唯一的护栏。'
      }
    ],
    quote: {
      text: '「先练习、练习、再练习；等你终于站上舞台，就把这一切忘掉，尽情吹奏。」',
      cite: '意译自 Charlie Parker 谈演奏'
    },
    cards: [
      {
        kind: '人物',
        name: 'Charlie Parker',
        role: '把萨克斯变成母语',
        body: '“Bird” 把蓝调语法、半音阶与惊人的旋律想象力压缩进三分钟的 78 转唱片。他让即兴不再是装饰，而是作曲本身。',
        cue: '听：A1《钴蓝疾驰》里连续十六分音符的呼吸。'
      },
      {
        kind: '人物',
        name: 'Dizzy Gillespie',
        role: '弯喇叭与和声顽童',
        body: '他把小号喇叭口折成 45 度，也把古巴节奏与比波普嫁接在一起；《Salt Peanuts》里的两个音，成了最著名的恶作剧。',
        cue: '听：A2《红标小号》里带棱角的切分。'
      },
      {
        kind: '和声',
        name: '12 小节蓝调',
        role: '老骨架，新语言',
        body: 'B♭7 – E♭7 – E♭dim7 – G7 – Cm7 – F7 的蓝调框架，被填进变化音、三全音替代与半音包围，老蓝调突然长出了棱角。',
        cue: '听：低音每四拍换一个和弦根音，却总用半音接近下一小节。'
      }
    ],
    albums: [
      { year: '1945', artist: 'Charlie Parker & Dizzy Gillespie', title: 'Salt Peanuts', note: '两个音的开场，然后是失控的速度。' },
      { year: '1945', artist: "Charlie Parker's Re-Boppers", title: 'Ko-Ko', note: '用《Cherokee》的和弦写出全新的旋律。' },
      { year: '1947', artist: 'Thelonious Monk', title: '’Round Midnight', note: '在最快的年代，写出最慢的夜。' }
    ],
    tracks: [
      {
        id: 'A1', title: '钴蓝疾驰', en: 'Cobalt Runner', bpm: 198, year: '1945',
        mode: 'B♭ 蓝调 · 12 小节', modeShort: 'B♭ Blues · 12 Bars',
        rhythm: 'Bebop 4/4 · 十六分切分', duration: '02:24',
        voice: 'sax', variant: 0, leadLabel: '中音萨克斯'
      },
      {
        id: 'A2', title: '红标小号', en: 'Red Label Trumpet', bpm: 188, year: '1947',
        mode: 'B♭ 蓝调 · 半音包围', modeShort: 'B♭ Blues · Enclosures',
        rhythm: 'Bebop 4/4 · 半音经过', duration: '02:51',
        voice: 'trumpet', variant: 1, leadLabel: '小号领奏'
      },
      {
        id: 'A3', title: '钢琴独白', en: 'Piano Monologue', bpm: 204, year: '1948',
        mode: 'B♭ 蓝调 · 左手切分', modeShort: 'B♭ Blues · Stride Left',
        rhythm: 'Bebop 4/4 · 紧促脉冲', duration: '02:16',
        voice: 'piano', variant: 2, leadLabel: '钢琴右手'
      }
    ]
  },
  {
    id: 'cool',
    num: '03',
    years: '1950s–60s',
    yearsLong: '1950s — 1960s',
    yearShort: '1950s—60s',
    title: '冷爵士与硬波普',
    en: 'Cool & Modal',
    kicker: '雾蓝 · 调式 · 留白',
    zone: 'light',
    coverMotto: 'MIST / SPACE / MODAL',
    tagline: '把音量调低，让一个和弦停得久一点',
    lead: '即兴不再是穿过一排和弦，而是在一片风景里慢慢散步。',
    essay: [
      '当比波普把速度推向极限，另一群乐手选择把音量调低。1950 年代，Miles Davis 在《Birth of the Cool》里用柔音号、大号和法国号铺开一层雾蓝色的编曲；到了《Kind of Blue》，他干脆让乐手在少数几个调式上停留很久，把即兴从「穿过和弦」变成「在一片风景里散步」。',
      '冷爵士克制、编曲化、带着室内乐的透明感；调式爵士则把和弦变化减到最少，让旋律、音色与留白成为主角。Bill Evans 的钢琴像落在水面的光，John Coltrane 的《A Love Supreme》把这种开放推向了精神性的强度。'
    ],
    specs: [
      { label: 'BPM', value: '104–118' },
      { label: '拍号 / 律动', value: '4/4 · 直八分' },
      { label: '和声', value: 'D 多利亚 → E♭ 多利亚' },
      { label: '主角音色', value: '柔音号 · 颤音琴 · 刷子' }
    ],
    notes: [
      {
        title: '调式漂移：D 多利亚 → E♭ 多利亚',
        text: '整段和声只向上挪半音，色彩却像从清晨走进另一间房。'
      },
      {
        title: '四度叠置',
        text: '钢琴避开三度堆叠，用 G–C–F–A 这样的四度与七度，留出大片空气。'
      },
      {
        title: '刷子与弱拍',
        text: '鼓手用刷子扫过军鼓，沙沙声代替了硬朗的军鼓背拍；低音提琴慢慢走，每一下都听得见木头。'
      }
    ],
    quote: {
      text: '「不要演奏那里有的，去演奏那里没有的。」',
      cite: 'Miles Davis'
    },
    cards: [
      {
        kind: '人物',
        name: 'Miles Davis',
        role: '用少数的音，说更多的话',
        body: '从《Birth of the Cool》到《Kind of Blue》，他不断重写自己的声音。柔音号的气声与延迟，让冷爵士有了标志性的克制。',
        cue: '听：A1《雾蓝晨曲》里长音之间的呼吸。'
      },
      {
        kind: '人物',
        name: 'Art Blakey',
        role: '把福音与蓝调带回鼓组',
        body: '作为 Jazz Messengers 的鼓手与召集人，Blakey 用密集鼓点、福音式和声与蓝调呼喊，把硬波普变成 1950 年代末最具行动力的爵士现场；无数后辈乐手从他的乐队毕业。',
        cue: '听：硬波普更硬的鼓点，与本章刷子鼓的克制形成对照。'
      },
      {
        kind: '乐器',
        name: '颤音琴与柔音号',
        role: '冷色调的两种光泽',
        body: '颤音琴的金属泛音像月光，柔音号的暗色气声像雾；它们都不急着抵达，先让余音待一会儿。',
        cue: '听：A2《颤音月光》里慢慢荡开的泛音。'
      }
    ],
    albums: [
      { year: '1959', artist: 'Miles Davis', title: 'Kind of Blue', note: '调式爵士的坐标原点，也是一张永远在售的唱片。' },
      { year: '1961', artist: 'Bill Evans Trio', title: 'Sunday at the Village Vanguard', note: '现场录音里，钢琴与低音提琴彼此倾听。' },
      { year: '1965', artist: 'John Coltrane', title: 'A Love Supreme', note: '四个乐章，一段向内的旅程。' }
    ],
    tracks: [
      {
        id: 'A1', title: '雾蓝晨曲', en: 'Misty Morning', bpm: 112, year: '1959',
        mode: 'D 多利亚 → E♭ 多利亚', modeShort: 'D Dorian → E♭ Dorian',
        rhythm: 'Modal 4/4 · 直八分', duration: '04:12',
        voice: 'flugel', variant: 0, leadLabel: '柔音号'
      },
      {
        id: 'A2', title: '颤音月光', en: 'Vibraphone Moon', bpm: 104, year: '1961',
        mode: 'D 多利亚 → E♭ 多利亚', modeShort: 'D Dorian → E♭ Dorian',
        rhythm: 'Modal 4/4 · 留白', duration: '04:36',
        voice: 'vibes', variant: 1, leadLabel: '颤音琴'
      },
      {
        id: 'A3', title: '刷子与低音', en: 'Brushes & Bass', bpm: 118, year: '1964',
        mode: 'D 多利亚 → E♭ 多利亚', modeShort: 'D Dorian → E♭ Dorian',
        rhythm: 'Modal 4/4 · 漫步低音', duration: '03:58',
        voice: 'piano', variant: 2, leadLabel: '钢琴'
      }
    ]
  },
  {
    id: 'fusion',
    num: '04',
    years: '1970s',
    yearsLong: '1970s',
    yearShort: '1970s',
    title: '融合爵士',
    en: 'Fusion',
    kicker: '7/8 · 电钢琴 · 轻度失真',
    zone: 'dark',
    coverMotto: 'SEVEN BEAT / ELECTRIC / BRASS',
    tagline: '多出来的那一下，让身体和脑子同时数拍',
    lead: '电钢琴的钟声、合成贝斯的气压、失真主音的棱角——爵士开始跳舞，而且跳的是七拍。',
    essay: [
      '1970 年代，爵士不再只发生在爵士俱乐部。Miles Davis 把电钢琴、哇音踏板和摇滚鼓组接进乐队，Herbie Hancock 用《Head Hunters》把放克律动推上榜首，Weather Report 则在《Heavy Weather》里让合成器、电贝斯与萨克斯交织成一座未来都市。',
      '融合爵士把放克、摇滚、灵魂乐与电子音色并入爵士的即兴传统。Fender Rhodes 电钢琴的钟声、合成贝斯的气压、失真主音的棱角，再加上 7/8 这样的复合节拍——身体在跳舞，脑子在数拍，两者可以同时发生。'
    ],
    specs: [
      { label: 'BPM', value: '118–132' },
      { label: '拍号 / 律动', value: '7/8 · 2+2+3' },
      { label: '和声', value: 'D 多利亚 · 扩展属和弦' },
      { label: '主角音色', value: 'Rhodes · 失真合成主音' }
    ],
    notes: [
      {
        title: '7/8：2 + 2 + 3',
        text: '七个八分音符被切成 2+2+3。重音落在第 1、3、5 个八分音符上，每小节都像在最后一个转弯处加速。'
      },
      {
        title: 'Rhodes 电钢琴',
        text: '调频合成出的钟声与温暖衰减，让和弦既有金属光泽，又有绒布般的底。'
      },
      {
        title: '轻度失真',
        text: '主音合成器穿过一层软削波与共振低通滤波，边缘微微起毛，却不至于变成噪音。'
      }
    ],
    quote: {
      text: '「爵士从未停止吸收：放克、摇滚、合成器，都是它新的方言。」',
      cite: '本章听点'
    },
    cards: [
      {
        kind: '人物',
        name: 'Herbie Hancock',
        role: '放克是一种未来主义',
        body: '《Head Hunters》里的《Chameleon》用合成贝斯画出一条循环，Rhodes 与 Clavinet 在头顶盘旋；它让爵士第一次大规模进入年轻人的派对。',
        cue: '听：A2《黄铜电波》里 Rhodes 的切分和弦。'
      },
      {
        kind: '乐器',
        name: 'Fender Rhodes',
        role: '会唱歌的电钢琴',
        body: '用调频合成模拟的音叉与钟声，弱奏时像耳语，强奏时带一点木质的破音。它是 1970 年代爵士放克的通用语言。',
        cue: '听：每个和弦的起音都有一声金属「叮」，随后迅速变暖。'
      },
      {
        kind: '节奏',
        name: '7/8 复合节拍',
        role: '多出来的那一下',
        body: '在 4/4 之外再加三个八分音符，律动立刻有了跛行的张力。跳舞的人靠身体记住它，而不是靠数拍。',
        cue: '听：底鼓落在第 1、3、5 个八分音符，最后一拍留给踩镲。'
      }
    ],
    albums: [
      { year: '1973', artist: 'Herbie Hancock', title: 'Head Hunters', note: '放克、合成器与爵士即兴的交叉点。' },
      { year: '1977', artist: 'Weather Report', title: 'Heavy Weather', note: '《Birdland》让融合爵士进入主流视野。' },
      { year: '1970', artist: 'Miles Davis', title: 'Bitches Brew', note: '摇滚鼓组与电钢琴，打开一扇通往未来的门。' }
    ],
    tracks: [
      {
        id: 'A1', title: '七拍都市', en: 'Seven Beat City', bpm: 124, year: '1973',
        mode: 'D 多利亚 · 7/8', modeShort: 'D Dorian · 7/8',
        rhythm: 'Fusion 7/8 (2+2+3) · 失真主音', duration: '03:24',
        voice: 'synth', variant: 0, leadLabel: '失真合成主音'
      },
      {
        id: 'A2', title: '黄铜电波', en: 'Brass Signal', bpm: 118, year: '1975',
        mode: 'D 多利亚 · 7/8', modeShort: 'D Dorian · 7/8',
        rhythm: 'Fusion 7/8 · Rhodes 主奏', duration: '03:48',
        voice: 'epiano', variant: 1, leadLabel: 'Rhodes 电钢琴'
      },
      {
        id: 'A3', title: '深茶夜色', en: 'Deep Tea Night', bpm: 132, year: '1977',
        mode: 'D 多利亚 · 7/8', modeShort: 'D Dorian · 7/8',
        rhythm: 'Fusion 7/8 · 高八度切分', duration: '03:12',
        voice: 'synth', variant: 2, leadLabel: '失真合成主音'
      }
    ]
  }
];

export const ERA_BY_ID = Object.fromEntries(ERAS.map((era) => [era.id, era]));

export const RPM_OPTIONS = [
  { value: 33.333, label: '33⅓', ratio: 1 },
  { value: 45, label: '45', ratio: 45 / (100 / 3) }
];
