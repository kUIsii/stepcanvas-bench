// 四大爵士年代：音乐理论参数、和弦进行、叙事文本与档案数据
export const ERAS = [
  {
    id: 'swing',
    index: '01',
    code: 'BN—1529',
    years: '1920s–30s',
    yearShort: '1935',
    titleZh: '摇摆时代',
    titleEn: 'Swing Era',
    subtitle: '大乐队的铜管浪潮与四四拍的生命脉搏',
    bpm: 126,
    bpmRange: '120–160 BPM',
    key: 'B♭ Major',
    mode: 'Mixolydian / Blues',
    swing: 0.67,
    durationLabel: '12″ · Side A',
    accent: '#b97a2e',
    accentBright: '#d99b45',
    themeClass: 'theme-swing',
    paperBg: '#efe2c7',
    labelBg: '#e5a53c',
    labelFg: '#1d1710',
    labelAlt: '#b33226',
    tracks: [
      { code: 'A1', name: 'Cotton Club 铜管齐奏', short: '全编制原声', desc: '大乐队全员驱动：铜管切分重音与四四拍大鼓。' },
      { code: 'A2', name: 'Harlem 萨克斯独奏', short: '主奏与即兴', desc: '突出次中音萨克斯的蓝调即兴与行走贝斯。' },
      { code: 'A3', name: 'Stride 钢琴漫步', short: '钢琴与和弦', desc: '特写跨步钢琴（Stride）与布鲁斯九和弦。' },
      { code: 'A4', name: 'Savoy 舞池律动', short: '低音与鼓点', desc: '放大贝斯行走与摇摆叮叮镲的舞会脉搏。' }
    ],
    chords: [
      { sym: 'B♭maj9', bass: 34, notes: [58, 62, 65, 69], mode: 'B♭ Ionian' },
      { sym: 'G13', bass: 31, notes: [59, 65, 67, 69], mode: 'G Mixolydian' },
      { sym: 'Cm9', bass: 36, notes: [55, 58, 62, 67], mode: 'C Dorian' },
      { sym: 'F13', bass: 29, notes: [57, 63, 65, 69], mode: 'F Mixolydian' },
      { sym: 'Dm9', bass: 38, notes: [53, 57, 60, 65], mode: 'D Dorian' },
      { sym: 'G7♭9', bass: 31, notes: [59, 65, 69, 70], mode: 'G Mixo.♭9' },
      { sym: 'Cm7 – F7', bass: 36, notes: [55, 58, 63, 66], mode: 'ii–V' },
      { sym: 'B♭6/9', bass: 34, notes: [58, 62, 67, 69], mode: 'B♭ Major' }
    ],
    // 以根音偏移（半音）表达的布鲁斯/大调五声动机库
    leadScale: [0, 2, 3, 4, 5, 6, 7, 9, 10, 12],
    leadRootOffset: 0,
    motifs: [
      [0, 0.5, 3, 0.5, 4, 1, 7, 1],
      [10, 0.5, 9, 0.5, 7, 0.5, 5, 0.5, 4, 1],
      [12, 0.75, 10, 0.25, 9, 0.5, 7, 0.5, 4, 1],
      [7, 0.5, 9, 0.5, 10, 0.5, 9, 0.5, 7, 1.5]
    ],
    history: [
      '当禁酒令的暗门在街角合上，哈莱姆区的舞池却亮得刺眼。1920 至 1930 年代的爵士乐从新奥尔良的街头与小型组合走进大型舞厅，铜管声部像金色的潮水一样推高了城市的心跳。黑胶唱片与电台广播成了它的翅膀——一张 78 转粗纹唱片只能容纳三分多钟，却足以让一首十二小节布鲁斯传遍整个大西洋两岸。',
      '摇摆（Swing）的秘诀藏在不均匀里：八分音符不再均分一拍，而是被拉成“长—短”的三连音呼吸；贝斯不再一板一眼地砸在重拍上，而是用四四拍的行走（Walking Bass）把每一小节温柔地推向下一小节。班尼·古德曼的乐队在 1935 年帕洛玛舞厅引爆全场，爵士由此成为整整一代年轻人的流行音乐。'
    ],
    timeline: [
      { year: '1925', title: '热五人组录音', tag: 'Louis Armstrong Hot Five', detail: '阿姆斯特朗在芝加哥录制《Hotter Than That》等作品，把爵士从集体即兴推向个人独奏家的聚光灯下，scat 拟声唱法也随之诞生。' },
      { year: '1927', title: '棉花俱乐部驻场', tag: 'Duke Ellington · Harlem', detail: '艾灵顿公爵带领大乐队入驻哈莱姆棉花俱乐部，通过 NBC 电台直播将“丛林音效”与精密铜管编曲送进全美家庭客厅。' },
      { year: '1932', title: '电子话筒与电气录音普及', tag: 'Acoustic → Electric', detail: '电容麦克风与电气刻录取代声学号角录音，低频贝斯与柔和人声第一次被黑胶清晰捕捉，唱片动态范围大幅拓宽。' },
      { year: '1935', title: '帕洛玛舞厅之夜', tag: 'Benny Goodman', detail: '8 月 21 日，古德曼乐队在洛杉矶帕洛玛舞厅的演出引爆年轻观众，“摇摆乐之王”加冕，大乐队时代进入全盛。' },
      { year: '1939', title: '《Body and Soul》的解构', tag: 'Coleman Hawkins', detail: '科尔曼·霍金斯录制三分钟萨克斯独白，用复杂和声替代简单旋律装饰，预示了十年后比波普的和声革命。' }
    ],
    dossiers: [
      {
        type: '人物档案', code: 'PORTRAIT 01',
        title: 'Duke Ellington', sub: '艾灵顿公爵 · 编曲建筑师',
        body: '艾灵顿从不孤立地写“乐器”，而是为具体乐手的音色写作：巴伯·米利带有哇哇弱音器的短号、强尼·霍奇斯丝绒般的中音萨克斯。他把大乐队当成一架巨型钢琴，用对位、复调与蓝调音阶编织出宛如油画般的和声层次。',
        facts: [['代表厂牌', 'Victor / Brunswick'], ['招牌编制', '3 小号 · 3 长号 · 4 萨克斯 · 4 节奏'], ['听觉特征', '铜管弱音器对话 + 蓝调叠置和弦']],
        auditionLabel: '试听铜管切分和弦', auditionKind: 'chord'
      },
      {
        type: '乐器档案', code: 'INSTRUMENT 02',
        title: 'Tenor Saxophone', sub: '次中音萨克斯 · 丝绒与咆哮',
        body: '在 Coleman Hawkins 手中，次中音萨克斯彻底摆脱了早期爵士的尖细感，获得了饱满、温暖的低频胸腔共鸣。演奏者通过口腔气压与喉部共鸣（Sub-tone 与吼叫奏法）控制音色，让一根金属管发出近乎人声的呢喃与呐喊。',
        facts: [['音域', 'B♭2 – F♯5（实际记谱）'], ['材质', '黄铜管体 · 镀镍按键'], ['发音原理', '单簧片激励锥形管空气柱']],
        auditionLabel: '试听次中音萨克斯动机', auditionKind: 'motif'
      },
      {
        type: '和弦色彩', code: 'HARMONY 03',
        title: '蓝调九和弦', sub: 'Dominant 9th · 切分中的张力',
        body: '摇摆时代的和声骨架仍是十二小节布鲁斯，但简单的属七和弦被加入了九度与十三度。九音像一抹恰到好处的柠檬皮，带来微酸的光泽，而属九和弦向主和弦回归的解决，正是大乐队铜管重音最让人头皮发麻的瞬间。',
        facts: [['经典进行', 'B♭maj7 – G7 – Cm7 – F7'], ['色彩音', '9th · 13th · Blue 3rd'], ['节奏位置', '第 1 拍与第 2 拍后半拍切分']],
        auditionLabel: '试听 B♭6/9 与 F13 进行', auditionKind: 'progression'
      }
    ]
  },
  {
    id: 'bebop',
    index: '02',
    code: 'BN—8401',
    years: '1940s',
    yearShort: '1947',
    titleZh: '比波普',
    titleEn: 'Bebop',
    subtitle: '小俱乐部的深夜密语，每秒都在转弯的音阶',
    bpm: 196,
    bpmRange: '180–240 BPM',
    key: 'B♭ Minor Blues / Rhythm',
    mode: 'Bebop Dominant',
    swing: 0.64,
    durationLabel: '10″ · 78/33 转',
    accent: '#1e4d92',
    accentBright: '#3c73c4',
    themeClass: 'theme-bebop',
    paperBg: '#1b3e74',
    labelBg: '#c73a2b',
    labelFg: '#f7efe0',
    labelAlt: '#173f7a',
    tracks: [
      { code: 'A1', name: 'Minton’s 极速即兴', short: '全编制原声', desc: '高音萨克斯在 196 BPM 下飞驰，鼓手不断投下“炸弹”。' },
      { code: 'A2', name: 'Blue Note 萨克斯独白', short: '主奏与即兴', desc: '紧贴比波普八音音阶与半音包围（Enclosure）乐句。' },
      { code: 'A3', name: 'Bud Powell 无根音钢琴', short: '钢琴与和弦', desc: '左手根音省略和弦（Rootless Voicing）的碎拍切分。' },
      { code: 'A4', name: 'Max Roach 鼓贝对话', short: '低音与鼓点', desc: '聚焦底鼓炸弹、军鼓切分与密集行走的低音线条。' }
    ],
    chords: [
      { sym: 'Cm9', bass: 36, notes: [58, 62, 63, 67], mode: 'C Dorian' },
      { sym: 'F7alt', bass: 29, notes: [57, 61, 64, 67], mode: 'F Alt (7th mode)' },
      { sym: 'B♭maj9', bass: 34, notes: [57, 62, 65, 69], mode: 'B♭ Ionian' },
      { sym: 'G7alt', bass: 31, notes: [59, 61, 66, 68], mode: 'G Super Locrian' },
      { sym: 'Aø7', bass: 33, notes: [55, 58, 61, 64], mode: 'A Locrian' },
      { sym: 'D7♭9', bass: 38, notes: [57, 60, 65, 67], mode: 'D Phrygian Dom.' },
      { sym: 'Gm9', bass: 31, notes: [57, 58, 62, 69], mode: 'G Dorian' },
      { sym: 'C7alt', bass: 36, notes: [55, 60, 64, 66], mode: 'C Bebop Dom.' }
    ],
    // 比波普音阶（含经过半音）围绕属和弦根音
    leadScale: [0, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 14],
    motifs: [
      [12, 0.25, 11, 0.25, 10, 0.25, 8, 0.25, 7, 0.5, 5, 0.5, 4, 0.5, 3, 0.5, 2, 0.5, 0, 1],
      [14, 0.5, 12, 0.25, 11, 0.25, 10, 0.25, 9, 0.25, 7, 0.5, 6, 0.25, 5, 0.25, 4, 1],
      [3, 0.25, 2, 0.25, 1, 0.25, 0, 0.5, 7, 0.5, 10, 0.5, 9, 0.5, 7, 0.5],
      [7, 0.25, 8, 0.25, 7, 0.25, 5, 0.25, 4, 0.25, 3, 0.25, 2, 0.25, 0, 0.75]
    ],
    history: [
      '二战的黑夜里，大乐队因征兵与成本问题纷纷解体，爵士退回到纽约 52 街的狭小俱乐部——Minton’s Playhouse 与 Monroe’s Uptown House。没有舞池需要迁就，乐手们把速度拧到每分钟两百拍以上，把三四件乐器的小组合变成了极其私密的实验室。',
      'Charlie Parker 与 Dizzy Gillespie 不再满足于在流行歌曲旋律上装饰，他们把和弦拆解、重组，用五声音阶之外的半音经过音（Passing Tones）、降五音与增五音（Altered Tensions）制造连续不断的离调错觉。钢琴左手放弃了厚重的根音，改用“三音+七音”的省略和弦给独奏让路。爵士第一次不再是伴舞音乐，而是要求你屏息聆听的现代艺术。'
    ],
    timeline: [
      { year: '1941', title: 'Minton’s 即兴擂台', tag: 'After-hours Jam Session', detail: '哈莱姆 Minton’s Playhouse 的深夜即兴演出成为比波普摇篮，固定乐手要求上场者必须跟得上极高速度与复杂和弦替换。' },
      { year: '1942', title: '录音禁令（Petrillo Ban）', tag: 'AFM Strike', detail: '美国音乐家联合会禁止录音，1942–1944 年间几乎没有商业爵士唱片留存，却意外逼出了人声演唱与俱乐部现场生态。' },
      { year: '1945', title: '《Ko-Ko》录音诞生', tag: 'Charlie Parker', detail: '帕克用 12 小节布鲁斯框架演绎出令人目眩的十二音密集乐句，证明即兴独奏可以拥有严密作曲般的结构。' },
      { year: '1946', title: 'Blue Note 签约比波普', tag: 'Alfred Lion · Francis Wolff', detail: 'Alfred Lion 慧眼签下比波普乐手，配以 Francis Wolff 的黑白现场摄影与 Reid Miles 的包豪斯封套，蓝音符视觉美学从此定型。' },
      { year: '1949', title: '10 英寸 LP 与冷爵士分流', tag: 'Birth of the Cool 前夜', detail: '哥伦比亚推出 33⅓ 转黑胶 LP，单面容量跃升至 20 分钟以上；一部分乐手开始反思比波普的狂躁，酝酿冷静克制的声音。' }
    ],
    dossiers: [
      {
        type: '人物档案', code: 'PORTRAIT 01',
        title: 'Charlie Parker', sub: 'Charlie “Bird” Parker · 中音萨克斯',
        body: 'Parker 发明了全新的乐句语法：他把和弦的三、五、七音当成目标点，从上方或下方用半音“包围”（Enclosure）它们。听众听到的是一连串飞旋的十六分音符，而在底层，每个重拍都精准落在和弦最尖锐的色彩音上。',
        facts: [['常用调性', 'B♭ / E♭ Blues & Rhythm Changes'], ['标志乐句', '二五一小节半音下行线'], ['唱片里程碑', '《Ko-Ko》《Parker’s Mood》']],
        auditionLabel: '试听比波普包围音阶乐句', auditionKind: 'motif'
      },
      {
        type: '乐器档案', code: 'INSTRUMENT 02',
        title: 'Ride Cymbal', sub: '叮叮镲 · 摇摆的钟表匠',
        body: '比波普把原本由大鼓承担的“踩—踩—踩—踩”律动搬到了叮叮镲上。Kenny Clarke 与 Max Roach 用稀疏的擦片脉冲突击镲面中部与镲帽，声音干脆、略带泛音沙响，给独奏者留出最大呼吸空间；底鼓则只在意想不到的位置突然点射“炸弹”（Bombs）。',
        facts: [['尺寸', '20–22 英寸土耳其手工镲'], ['典型节奏', '长 – 短长（Swing Ride Pattern）'], ['底鼓角色', '从节拍器退居为切分重音']],
        auditionLabel: '试听比波普鼓组切分节奏', auditionKind: 'groove'
      },
      {
        type: '和弦色彩', code: 'HARMONY 03',
        title: 'Alt 与半减和弦', sub: 'Altered Tension · 精致的不协和',
        body: '比波普将 V7–I 的解决拉伸到了极致：属七和弦同时塞进降五、升五、降九、升九音（7alt），制造几乎要断裂的紧张感；而导向下属功能的小七降五和弦（m7♭5，半减和弦）则带着阴郁而微凉的薄雾。',
        facts: [['代表和弦', 'F7alt → B♭maj7'], ['经典进行', 'Aø7 – D7♭9 – Gm9'], ['钢琴左手', '三音 + 七音 + 九音省略根音']],
        auditionLabel: '试听 7alt 紧张解决进行', auditionKind: 'progression'
      }
    ]
  },
  {
    id: 'cool',
    index: '03',
    code: 'BN—1572',
    years: '1950s–60s',
    yearShort: '1959',
    titleZh: '冷爵士与调式',
    titleEn: 'Cool & Modal',
    subtitle: '留白的艺术，一片和声可以停留八小节',
    bpm: 80,
    bpmRange: '68–96 BPM',
    key: 'D Dorian / E♭ Dorian',
    mode: 'Modal Quartet Voicings',
    swing: 0.59,
    durationLabel: '12″ · 33⅓ LP Stereo',
    accent: '#557a95',
    accentBright: '#85a7bd',
    themeClass: 'theme-cool',
    paperBg: '#dfe8ee',
    labelBg: '#dce8ef',
    labelFg: '#193347',
    labelAlt: '#2b6a8f',
    tracks: [
      { code: 'A1', name: 'Kind of Blue 全景', short: '全编制原声', desc: '弱音小号在 D 多利亚调式上悬浮，四度和声空旷铺开。' },
      { code: 'A2', name: 'Muted Trumpet 独白', short: '主奏与即兴', desc: '超长气息的旋律线，留给每个音符足够的余韵。' },
      { code: 'A3', name: 'So What 四度和弦', short: '钢琴与和弦', desc: '标志性“堆四度”钢琴和弦（So What Voicing）。' },
      { code: 'A4', name: 'Upright 低音行走', short: '低音与鼓点', desc: '温润的低音提琴与轻如羽毛的鼓刷在地板上擦出节拍。' }
    ],
    // So What 调式结构：D Dorian 4 小节 -> Eb Dorian 2 小节 -> D Dorian 2 小节（压缩为 8 小节循环）
    chords: [
      { sym: 'Dm11 (So What)', bass: 38, notes: [52, 57, 62, 65, 67], mode: 'D Dorian' },
      { sym: 'Dm7 (Open)', bass: 38, notes: [53, 57, 60, 64], mode: 'D Dorian' },
      { sym: 'D9sus4', bass: 38, notes: [52, 55, 57, 64], mode: 'D Dorian' },
      { sym: 'Dm11 (Quartal)', bass: 38, notes: [52, 57, 62, 67, 72], mode: 'D Dorian' },
      { sym: 'E♭m11 (So What)', bass: 39, notes: [53, 58, 63, 66, 68], mode: 'E♭ Dorian' },
      { sym: 'E♭m7 (Quartal)', bass: 39, notes: [53, 58, 63, 68, 73], mode: 'E♭ Dorian' },
      { sym: 'Dm9 (Miles)', bass: 38, notes: [53, 57, 60, 64, 67], mode: 'D Dorian' },
      { sym: 'Dm(add9)', bass: 38, notes: [53, 57, 64, 67], mode: 'D Dorian' }
    ],
    leadScale: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15],
    motifs: [
      [7, 1.5, 9, 1, 7, 1, 5, 2.5, 3, 2],
      [5, 2, 3, 1.5, 2, 1.5, 0, 3],
      [12, 1, 10, 1, 9, 1.5, 7, 2.5, 5, 1.5],
      [14, 1, 12, 1.5, 10, 1.5, 9, 2, 7, 3]
    ],
    history: [
      '当比波普的速度快到让人无暇呼吸，Miles Davis 在 1949–50 年间召集九人小编制录制了一系列舒缓、中性的非摇摆音色录音（后结集为《Birth of the Cool》）。他使用弱音小号，把音量压低，仿佛把城市的喧嚣关在了排练室门外。',
      '1959 年是爵士史上最丰饶的年份。Miles Davis 的《Kind of Blue》与 John Coltrane、Bill Evans、Jimmy Cobb 一起，把爵士从“和弦的接力跑”带进了“调式的冥想”：一首曲子可能八小节只待在一个 D 多利亚调式里，独奏者不再忙着追赶和弦变化，而是专注于一个音的强弱、呼吸和微妙音色。这正是黑胶 LP 大容量的黄金时代——一段二十分钟的心灵漫游可以被完整压在一张 12 英寸密纹唱片里。'
    ],
    timeline: [
      { year: '1949', title: '《Birth of the Cool》录音', tag: 'Miles Davis Nonet', detail: 'Miles 集结 Gil Evans、Gerry Mulligan 等人用圆号、大号与柔音法国号调出粉笔画般的冷色音块，冷爵士美学奠基。' },
      { year: '1954', title: 'Hard Bop 的回击', tag: 'Horace Silver · Art Blakey', detail: '在冷爵士西海岸风靡的同时，东海岸乐手将蓝调、福音音乐与放克律动注入比波普骨架，形成粗粝温暖的硬波普（Hard Bop）。' },
      { year: '1957', title: '立体声黑胶问世', tag: 'Stereo LP Era', detail: '立体声唱片商业化让大空间的厅堂感与乐器定位成为可能，爵士三重奏与四重奏的录音开始呈现雕塑般的声场。' },
      { year: '1959', title: '《Kind of Blue》与调式革命', tag: 'Columbia · 33⅓ Stereo', detail: '3 月 2 日录制的《So What》以 D 多利亚和 E♭ 多利亚两个调式撑起全曲，成为史上最畅销、影响最深远的爵士唱片。' },
      { year: '1964', title: 'Modal 与 Spiritual 深化', tag: 'John Coltrane · Blue Train', detail: 'Coltrane 将调式即兴推向宏大的精神性维度，四度和声与长气息的循环乐句（Vamp）成为六十年代的标志语言。' }
    ],
    dossiers: [
      {
        type: '人物档案', code: 'PORTRAIT 01',
        title: 'Miles Davis', sub: 'Miles Dewey Davis III · 空间诗人',
        body: 'Miles 最厉害的武器是他不吹的音符。他爱在乐句中间留下大段停顿，让贝斯的行走声和镲片的泛音填满空气。他的音色不是锃亮的，而是带着轻微沙哑与嘟囔感的弱音小号——像一个人在黄昏的房间里对着你低声说话。',
        facts: [['标志器材', 'Harman 弱音器 · 隔桌贴近话筒'], ['哲学信条', '“演奏你听到的，而非你练过的”'], ['代表唱片', '《Kind of Blue》《Milestones》']],
        auditionLabel: '试听弱音小号空间乐句', auditionKind: 'motif'
      },
      {
        type: '乐器档案', code: 'INSTRUMENT 02',
        title: 'Upright Bass', sub: '低音提琴 · 房子的地基',
        body: 'Paul Chambers 与 Ron Carter 定义了现代爵士低音提琴的音色：琴弦较粗、拉弓与拨弦并用，拨弦时拇指根部给出温暖的肉垫质感。在调式爵士里，贝斯不再急于跑和弦外音，而是稳稳钉在根音与五音上，偶尔用半音滑步把和声轻轻推到另一个调式。',
        facts: [['弦长', '约 41–43 英寸有效弦长'], ['定弦', 'E1 – A1 – D2 – G2（四度定弦）'], ['音色关键', '玫瑰木指板 +  gut/钢缠弦拨奏']],
        auditionLabel: '试听 D 调式行走低音线', auditionKind: 'bass'
      },
      {
        type: '和弦色彩', code: 'HARMONY 03',
        title: '四度堆叠和弦', sub: 'Quartal Voicing · 没有三音的迷雾',
        body: 'Bill Evans 在《So What》里弹出的著名和弦（E–A–D–G–B）由连续四度叠置而成。它刻意回避大三度或小三度，因此既不明确是大调也不明确是小调——这种悬而未决的暧昧感，正是“冷”与“调式”美学最迷人的底色。',
        facts: [['结构', '纯四度连续叠加 + 顶层三度'], ['传统对比', '三度叠置 → 四度叠置'], ['和声节奏', '2–8 小节才变换一次和声']],
        auditionLabel: '试听四度和弦 D–E♭ 调式漂移', auditionKind: 'progression'
      }
    ]
  },
  {
    id: 'fusion',
    index: '04',
    code: 'BN—8412',
    years: '1970s',
    yearShort: '1973',
    titleZh: '融合爵士',
    titleEn: 'Fusion Jazz',
    subtitle: '电钢琴、哇音与失真铜管的放克电流',
    bpm: 112,
    bpmRange: '96–128 BPM · 16ths',
    key: 'B♭ Minor / Dorian',
    mode: 'Dorian Funk · Mixolydian ♭9',
    swing: 0.54,
    durationLabel: '12″ · Quad / 33⅓',
    accent: '#b8893d',
    accentBright: '#d7ab60',
    themeClass: 'theme-fusion',
    paperBg: '#1e1712',
    labelBg: '#c49143',
    labelFg: '#1a130d',
    labelAlt: '#4a2517',
    tracks: [
      { code: 'A1', name: 'Headhunters 电流全开', short: '全编制原声', desc: '放克十六分踩镲、哇音电贝斯与 Rhodes 电钢琴交织。' },
      { code: 'A2', name: 'Bitches Brew 失真独奏', short: '主奏与即兴', desc: '带轻度过载与哇音包络的电声萨克斯/合成铜管长啸。' },
      { code: 'A3', name: 'Rhodes 颤音迷航', short: '钢琴与和弦', desc: 'Fender Rhodes 电钢琴的钟琴泛音与立体声颤音特写。' },
      { code: 'A4', name: 'Funky Bass & Pocket', short: '低音与鼓点', desc: '八度跳跃放克贝斯线、幽灵音与底鼓军鼓的口袋律动。' }
    ],
    chords: [
      { sym: 'B♭m11', bass: 34, notes: [56, 61, 65, 68], mode: 'B♭ Dorian' },
      { sym: 'B♭m9 (Pocket)', bass: 34, notes: [56, 61, 62, 65], mode: 'B♭ Dorian' },
      { sym: 'E♭9', bass: 39, notes: [56, 60, 63, 67], mode: 'E♭ Mixolydian' },
      { sym: 'E♭13', bass: 39, notes: [55, 58, 60, 65], mode: 'E♭ Mixo.13' },
      { sym: 'G♭maj7#11', bass: 30, notes: [58, 63, 66, 69], mode: 'G♭ Lydian' },
      { sym: 'A♭7#9', bass: 32, notes: [55, 58, 61, 64], mode: 'A♭ Altered' },
      { sym: 'E♭m9 / G7', bass: 39, notes: [58, 61, 64, 67], mode: 'ii–V Turn' },
      { sym: 'B♭m11 (Vamp)', bass: 34, notes: [56, 61, 65, 68], mode: 'B♭ Dorian' }
    ],
    leadScale: [0, 3, 5, 6, 7, 10, 12, 13, 15, 17, 19],
    motifs: [
      [12, 0.25, 10, 0.25, 7, 0.25, 6, 0.25, 7, 0.5, 5, 0.5, 3, 1],
      [0, 0.5, 0, 0.25, 3, 0.25, 5, 0.5, 6, 0.25, 7, 0.25, 10, 1],
      [15, 0.5, 13, 0.25, 12, 0.25, 10, 0.5, 7, 0.5, 6, 0.5, 7, 1],
      [7, 0.25, 7, 0.25, 10, 0.5, 12, 0.5, 13, 0.25, 12, 0.25, 10, 1]
    ],
    history: [
      '1969 年，Miles Davis 把乐手请进录音棚，让他们围着扩音器而不是乐谱架演奏。《Bitches Brew》里，电钢琴（Fender Rhodes）、电吉他、哇音踏板与摇滚鼓组混在一起，爵士正式插上了电。这不再是从前木屋里的木管与低音提琴，而是来自城市街头、放克舞池与迷幻摇滚音响的电流。',
      'Herbie Hancock 带着他的 Headhunters 乐队在 1973 年推出《Chameleon》：一条抓耳的合成器贝斯 Riff 可以在 B♭m11 上循环四分钟，而电钢琴的十六分音符切分（Clavinet 式的碎拍）像精密的齿轮咬合着军鼓与踩镲。融合爵士把爵士的和声复杂度与放克的身体律动、摇滚的音量动态融为了一体。'
    ],
    timeline: [
      { year: '1969', title: '《In a Silent Way》电气化', tag: 'Columbia Studio', detail: 'Miles Davis 用缩混编辑与循环音型取代传统独奏分段结构，Teo Macero 的剪接带让黑胶出现了摇滚式的声音蒙太奇。' },
      { year: '1970', title: '《Bitches Brew》破圈', tag: 'Double LP', detail: '双张黑胶 LP 发行，一年后获得金唱片认证，证明带电的爵士也能进入流行与摇滚唱片排行榜。' },
      { year: '1971', title: 'Fender Rhodes 与 Wah 踏板', tag: 'Electric Piano Revolution', detail: 'Rhodes Mark I 与 Hohner D6 Clavinet 成为乐手标配，触后力度控制音槌力度，踏板与包络滤波器直接改变电钢琴的频谱。' },
      { year: '1973', title: '《Head Hunters》放克圣典', tag: 'Herbie Hancock', detail: '开场曲《Chameleon》以 16 小节固定低音循环（Vamp）与 15 小节超小节线乐句闻名，把融合爵士推入舞池中心。' },
      { year: '1975', title: '复合节拍与前卫电声', tag: 'Mahavishnu Orchestra', detail: 'John McLaughlin 领导的 Mahavishnu Orchestra 使用 5/4、7/8 与 9/8 拍与失真电吉他速弹，展现融合爵士的另一条激进分支。' }
    ],
    dossiers: [
      {
        type: '人物档案', code: 'PORTRAIT 01',
        title: 'Herbie Hancock', sub: 'Herbie Hancock · 键盘炼金术士',
        body: 'Herbie 既能在 Miles 乐队里弹最古典的声学钢琴伴奏，也能抱着一台 Hohner D6 Clavinet 像放克吉他手一样扫弦。他把非洲多节奏、放克低音与爵士十一和弦装进流行歌曲的副歌里，证明了实验与好听从不是敌人。',
        facts: [['核心乐器', 'Rhodes Mark I · Clavinet D6 · ARP 2600'], ['名场面', '《Watermelon Man》《Chameleon》'], ['技术癖好', '复合拍号 + 叠加十一和弦']],
        auditionLabel: '试听 Rhodes 电钢琴切分碎拍', auditionKind: 'progression'
      },
      {
        type: '乐器档案', code: 'INSTRUMENT 02',
        title: 'Fender Rhodes', sub: '电钢琴 · 音叉与电磁拾音器',
        body: 'Rhodes 并不像普通钢琴那样敲琴弦，而是用音槌击打一根金属音叉（Tine）。音叉振动在电磁拾音器里感应出近乎纯净的正弦波，外加击打瞬间金属泛音带来的“铃声”（Bell）起音。它的音色温暖、圆润，加入立体声颤音（Tremolo）后在音响左右摇摆，极具催眠感。',
        facts: [['发声体', '钢制音叉 Tine + 阻尼弹簧'], ['拾音方式', '电磁感应（非机械琴弦）'], ['经典效果', 'Stereo Suitcase Tremolo 立体声颤音']],
        auditionLabel: '试听 Rhodes 钟琴泛音和弦', auditionKind: 'chord'
      },
      {
        type: '和弦色彩', code: 'HARMONY 03',
        title: 'm11 与属十三和弦', sub: 'Extensions · 横贯四个八度的色彩',
        body: '融合爵士最爱用十一和弦（如 m11）与十三和弦（13th）。它们把根音、七音、九音、十一音、十三音像叠积木一样叠起来，省略根音或三音后，和弦听起来像一片没有边界的色彩星云，可以让贝斯手在里面自由踩踏几十小节。',
        facts: [['标志和弦', 'B♭m11 · E♭13 · G♭maj7#11'], ['和声运动', '四度上行循环（ii–V 的放克化）'], ['节奏载体', '十六分音符 16th Note Funk']],
        auditionLabel: '试听 m11–13 放克和弦串', auditionKind: 'progression'
      }
    ]
  }
];

export function getEraById(id) {
  return ERAS.find((e) => e.id === id) || ERAS[0];
}
