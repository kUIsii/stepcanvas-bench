/**
 * Exploded view vectors (world units) and part knowledge cards.
 * Every registered part group keeps its assembled geometry in local space
 * (or, for the cup, a base offset), so the explode offset is simply vec * t.
 */
export const EXPLODE_PARTS = [
  { id: 'leftSide', vec: [-1.30, 0.05, 0.05] },
  { id: 'rightSide', vec: [1.30, 0.05, 0.05] },
  { id: 'topCover', vec: [0, 0.80, 0] },
  { id: 'backPanel', vec: [0, 0, -0.95] },
  { id: 'frontPanel', vec: [-1.05, 0.02, 0.62] },
  { id: 'warmingRack', vec: [0, 1.42, 0.18] },
  { id: 'waterTank', vec: [0, 0.72, -1.15] },
  { id: 'groupHead', vec: [0, 0.65, 0.70] },
  { id: 'portafilter', vec: [0, 0.15, 1.35] },
  { id: 'cup', vec: [0.95, 0.45, 1.10] },
  { id: 'dripTray', vec: [0, 0, 1.10] },
  { id: 'trayGrate', vec: [0, 0.42, 1.10] },
  { id: 'boilers', vec: [0, 0.40, 0] },
  { id: 'pipes', vec: [0, 0.15, 0.45] },
  { id: 'pump', vec: [0, 0, 0.55] },
  { id: 'mainboard', vec: [0, 0.35, -0.45] },
  { id: 'steamWand', vec: [0.65, 0.10, 0.35] },
  { id: 'waterSpout', vec: [-0.85, 0.15, 0.80] },
];

export const PARTS = {
  frontPanel: {
    index: '01', it: 'Pannello Comandi · Doppio Manometro', title: '控制面板与双压力表',
    material: '拉丝 / 喷砂面板 · 钢化玻璃表罩 · 黄铜或镀铬表圈',
    function: '左侧 0–16 BAR 萃取压力表、右侧锅炉压力表与 PID 数字温控屏；三枚金属按钮分别对应咖啡、热水与蒸汽。',
    process: '蚀刻填漆刻度、双层表圈与抛光玻璃罩，实时指针由萃取模拟驱动。',
  },
  groupHead: {
    index: '02', it: 'Gruppo E61 · Leva Meccanica', title: 'E61 冲煮头与机械拨杆',
    material: '镀铬黄铜 · 氟橡胶密封圈 · 胡桃木拨杆握柄',
    function: '预浸与 9 BAR 恒温萃取；抬起拨杆即启动水泵，热虹吸循环让冲煮头保持稳定温度。',
    process: '精密铸造、镜面抛光、手工装配密封圈与偏心凸轮拨杆。',
  },
  portafilter: {
    index: '03', it: 'Portafiltro in Noce', title: '可拆手柄与双嘴导流',
    material: '胡桃木握柄 · 不锈钢粉碗 · 镀铬黄铜卡扣',
    function: '18 g 粉碗内置压粉与咖啡粉，双嘴分流让萃取更均匀；可整支拆下清粉与更换粉碗。',
    process: 'CNC 车削木柄、食品级木蜡油、金属镜面抛光与黄铜装饰环。',
  },
  steamWand: {
    index: '04', it: 'Lancia Vapore', title: '蒸汽棒与防烫胶套',
    material: '镀铬不锈钢 · 食品级耐热橡胶 · 黄铜接头',
    function: '打开右侧胡桃木旋钮后喷出干燥蒸汽，用于打发奶泡；中段橡胶套防止烫手。',
    process: '多段弯管成型、银钎焊接头与喷砂防烫套。',
  },
  waterSpout: {
    index: '05', it: 'Rubinetto Acqua Calda', title: '热水嘴',
    material: '镀铬黄铜 · 黄铜起泡器',
    function: '从蒸汽锅炉取热水，用于冲泡茶饮或预热杯具。',
    process: '重力铸造、抛光与激光打孔滤网。',
  },
  warmingRack: {
    index: '06', it: 'Rastrelliera · Tazze in Porcellana', title: '顶置温杯架与杯具',
    material: '拉丝 / 黄铜护栏 · 骨瓷 · 高硼硅玻璃',
    function: '围合顶置温杯区，利用锅炉余温预热杯具；预置三只骨瓷杯与一只玻璃水杯。',
    process: '弯管抛光、手工施釉与吹制玻璃。',
  },
  waterTank: {
    index: '07', it: 'Serbatoio Acqua', title: '2.4 L 可视玻璃水箱',
    material: '高硼硅玻璃 · 黄铜接头 · 食品级硅胶管',
    function: '顶部后置透明储水，丝印水位刻度；水体经底部接头为双锅炉供水。',
    process: '吹制玻璃、丝网印刷白色刻度与退火处理。',
  },
  topCover: {
    index: '08', it: 'Piano Superiore', title: '圆角金属顶盖',
    material: '拉丝不锈钢 / 喷砂金属 · 圆角折边',
    function: '封闭机顶并承托温杯架与水箱，拆解时沿 Y 轴平稳上移。',
    process: 'CNC 折边、R6 圆角与表面拉丝或喷砂。',
  },
  rightSide: {
    index: '09', it: 'Pannello Destro · Manopola Vapore', title: '右侧外壳与蒸汽旋钮',
    material: '拉丝 / 喷砂金属饰板 · 胡桃木旋钮 · 黄铜嵌件',
    function: '承托机身并集成蒸汽旋钮；拆下后可见右侧锅炉、铜管与水泵。',
    process: '细砂拉丝或喷砂、车削木旋钮与黄铜嵌件打磨。',
  },
  leftSide: {
    index: '10', it: 'Pannello Sinistro · Manopola Acqua', title: '左侧外壳与热水旋钮',
    material: '拉丝 / 喷砂金属饰板 · 胡桃木旋钮 · 黄铜嵌件',
    function: '对称包裹机身并集成热水旋钮，内嵌喷砂或深橡木饰板。',
    process: '细砂拉丝或喷砂、车削木旋钮与黄铜嵌件打磨。',
  },
  dripTray: {
    index: '11', it: 'Vassoioccia Estraibile', title: '抽拉式滴水盘与接水盒',
    material: '拉丝不锈钢外壳 · 炭黑接水盒 · 水体',
    function: '沿 Z 轴向前抽出；内部接水盒接收余液，可单独取出清洗。',
    process: '折弯焊接、圆角打磨与食品级内胆。',
  },
  trayGrate: {
    index: '12', it: 'Griglia Forata', title: '冲孔不锈钢格栅',
    material: '304 拉丝不锈钢 · 激光冲孔',
    function: '放置萃取杯并让溅出的咖啡液流入接水盒；拆解时向上提起。',
    process: '激光冲孔、横向拉丝与外圈抛光。',
  },
  cup: {
    index: '13', it: 'Tazza in Vetro', title: '双层玻璃萃取杯',
    material: '高硼硅玻璃 · 黄铜装饰环',
    function: '透明杯身用于观察咖啡液位与 Crema 油脂层；拆解时向右前方提起。',
    process: '手工吹制、灯工玻璃把手与黄铜环。',
  },
  boilers: {
    index: '14', it: 'Doppia Caldaia · Serpentine', title: '双黄铜锅炉与加热盘管',
    material: 'H62 黄铜 · 紫铜加热盘管',
    function: '左侧 0.8 L 萃取锅炉与右侧 1.2 L 蒸汽锅炉独立控温；外绕紫铜加热盘管。',
    process: '封头钎焊、盘管弯制与镜面抛光。',
  },
  pipes: {
    index: '15', it: 'Rete di Tubazioni in Rame', title: '紫铜管路系统',
    material: '紫铜管 · 黄铜压紧接头 · 硅胶进水管',
    function: '连接双锅炉、冲煮头、热水嘴与蒸汽棒，负责热水、蒸汽与补水循环。',
    process: '弯管成型、银钎焊与接头压紧。',
  },
  pump: {
    index: '16', it: 'Pompa a Vibrazione', title: '振动式萃取水泵',
    material: '黄铜泵头 · 不锈钢电机 · 橡胶减震脚',
    function: '为萃取提供稳定 9 BAR 压力，萃取时持续工作。',
    process: '精密装配、动平衡校准与减震安装。',
  },
  mainboard: {
    index: '17', it: 'Scheda di Controllo PID', title: 'PID 控制板盒',
    material: 'FR-4 电路板 · 阻燃 ABS 盒 · 镀锡铜线束',
    function: '双路 PID 控温与压力采样，驱动水泵、加热盘管与数字显示屏。',
    process: 'SMT 贴片、三防漆与线束压接。',
  },
  backPanel: {
    index: '18', it: 'Pannello Posteriore', title: '背部外壳与散热栅',
    material: '拉丝 / 喷砂金属 · 阻燃接线座',
    function: '背部散热栅与电源接口，拆解时沿 -Z 轴后移，便于检修内部线路。',
    process: '冲压百叶、铆接铭牌与折边。',
  },
};

export const HOTSPOTS = [
  { partId: 'frontPanel', anchor: [-1.08, 2.82, 1.42] },
  { partId: 'groupHead', anchor: [0.42, 2.38, 1.96] },
  { partId: 'portafilter', anchor: [0.10, 1.56, 2.04] },
  { partId: 'steamWand', anchor: [1.66, 1.42, 1.76] },
  { partId: 'warmingRack', anchor: [-0.80, 3.64, 0.66] },
  { partId: 'waterTank', anchor: [-0.56, 3.98, -0.80] },
  { partId: 'rightSide', anchor: [1.82, 1.98, 0.42] },
  { partId: 'dripTray', anchor: [-0.98, 0.42, 2.24] },
  { partId: 'cup', anchor: [0.30, 0.96, 1.84] },
  { partId: 'boilers', anchor: [-0.82, 1.84, 0.26] },
  { partId: 'pipes', anchor: [0.78, 1.98, 0.24] },
  { partId: 'mainboard', anchor: [0.44, 2.74, -0.78] },
];
