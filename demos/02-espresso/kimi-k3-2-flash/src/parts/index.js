import * as THREE from 'three';
import { tagPart } from './helpers.js';
import { buildBody } from './body.js';
import { buildGroupHead } from './grouphead.js';
import { buildPortafilter } from './portafilter.js';
import { buildWands } from './wands.js';
import { buildInternals } from './internals.js';
import { buildDripTray } from './driptray.js';
import { PARTS_INFO } from '../partsData.js';
import { optimizeStaticMeshes, cullTinyShadowCasters } from './optimize.js';

export function assembleMachine(mats, pidScreen) {
  const root = new THREE.Group();
  root.name = 'espressoMachine';

  const body = buildBody(mats, pidScreen);
  const groupHead = buildGroupHead(mats);
  const portafilter = buildPortafilter(mats);
  const wands = buildWands(mats);
  const internals = buildInternals(mats);
  const drip = buildDripTray(mats, wands.pitcher);

  const {
    baseChassis, leftPanel, rightPanel, frontFascia, topCover, warmerCups, waterTank, tankLid,
  } = body.groups;
  const { steamKnobHolder, steamKnobSpin, waterKnobHolder, waterKnobSpin } = wands;

  // 旋钮与水位观测管挂到对应侧板；内部机架固定在底盘上
  rightPanel.add(steamKnobHolder);
  rightPanel.add(wands.sightGlass);
  leftPanel.add(waterKnobHolder);
  baseChassis.add(internals.frame);

  // 将各总成挂入整机根节点（坐标均在整机空间定义）
  root.add(
    baseChassis,
    leftPanel, rightPanel,
    frontFascia, topCover, waterTank,
    groupHead.group, portafilter.group,
    wands.steamWand, wands.waterSpout,
    drip.dripTray, drip.dripGrille,
    internals.boilers,
    internals.pipesBrew, internals.pipesSteam, internals.pipesWater,
    internals.pump, internals.electronics,
  );

  // ---------- 零件元数据标记（先子后父，避免覆盖子零件） ----------
  tagPart(body.refs.brewGauge.group, 'gauge');
  tagPart(body.refs.boilerGauge.group, 'gauge');
  tagPart(wands.sightGlass, 'tank');
  tagPart(steamKnobHolder, 'steamWand');
  tagPart(waterKnobHolder, 'waterSpout');
  tagPart(frontFascia, 'frontPanel');

  tagPart(wands.steamWand, 'steamWand');
  tagPart(wands.waterSpout, 'waterSpout');

  tagPart(internals.steamBoiler, 'boilers');
  tagPart(internals.brewBoiler, 'boilers');
  tagPart(internals.pipesBrew, 'plumbing');
  tagPart(internals.pipesSteam, 'plumbing');
  tagPart(internals.pipesWater, 'plumbing');
  tagPart(internals.pump, 'plumbing');
  tagPart(internals.electronics, 'electronics');

  tagPart(groupHead.group, 'grouphead');
  tagPart(portafilter.group, 'portafilter');
  tagPart(drip.glassCup.group, 'cup');
  tagPart(drip.dripGrille, 'dripTray');
  tagPart(drip.dripTray, 'dripTray');
  tagPart(waterTank, 'tank');
  tagPart(topCover, 'cupWarmer');
  tagPart(leftPanel, 'shell');
  tagPart(rightPanel, 'shell');
  tagPart(baseChassis, 'shell');

  // ---------- 无级拆解配置 ----------
  const explodeItems = [];
  function reg(obj, offset, { delay = 0, rot = [0, 0, 0] } = {}) {
    explodeItems.push({
      obj,
      basePos: obj.position.clone(),
      baseRot: obj.rotation.clone(),
      offset: new THREE.Vector3(...offset),
      rotOffset: new THREE.Vector3(...rot),
      delay,
    });
  }

  // 外壳结构（沿工程轴向分离）
  reg(leftPanel, [-2.5, 0.2, 0], { delay: 0 });
  reg(rightPanel, [2.5, 0.2, 0], { delay: 0 });
  reg(steamKnobHolder, [0.5, 0, 0], { delay: 0.1 }); // 相对侧板向外旋出
  reg(waterKnobHolder, [-0.5, 0, 0], { delay: 0.1 });
  reg(frontFascia, [0, 0, 1.6], { delay: 0 });
  reg(topCover, [0, 2.0, 0], { delay: 0 });
  reg(warmerCups, [0, 0.45, 0], { delay: 0.1 });
  reg(waterTank, [0, 0.4, -2.4], { delay: 0 });
  reg(tankLid, [0, 1.0, 0], { delay: 0.12 });

  // 滴水盘与格栅
  reg(drip.dripTray, [0, 0, 2.5], { delay: 0 });
  reg(drip.dripGrille, [0, 0.38, 2.5], { delay: 0.02 });

  // 冲煮头与手柄（手柄向侧前方展开，避免与杯具路径交叉）
  reg(groupHead.group, [0, 0.3, 2.9], { delay: 0.04 });
  reg(portafilter.group, [0, -0.45, 4.6], { delay: 0, rot: [0, 0.75, 0] });

  // 蒸汽棒与热水嘴
  reg(wands.steamWand, [0.55, 0.15, 2.5], { delay: 0.06 });
  reg(wands.waterSpout, [-0.55, 0.1, 2.4], { delay: 0.06 });

  // 内部核心
  reg(internals.steamBoiler, [-2.3, 0.35, -0.1], { delay: 0.06 });
  reg(internals.brewBoiler, [2.3, 0.45, -0.1], { delay: 0.06 });
  reg(internals.pipesBrew, [0, 0.22, 1.05], { delay: 0.12 });
  reg(internals.pipesSteam, [0, 0.1, 0.55], { delay: 0.12 });
  reg(internals.pipesWater, [0, 0.15, 0.45], { delay: 0.12 });
  reg(internals.pump, [1.9, 0.25, 0.45], { delay: 0.06 });
  reg(internals.electronics, [-0.35, 0.95, 0.55], { delay: 0.10 });

  // ---------- 静态网格合批优化（保持动态节点独立，降低 draw call） ----------
  const needlePivots = [body.refs.brewGauge.needlePivot, body.refs.boilerGauge.needlePivot];
  optimizeStaticMeshes(root, [
    ...explodeItems.map((i) => i.obj),
    groupHead.leverPivot,
    steamKnobSpin,
    waterKnobSpin,
    ...needlePivots,
  ]);
  cullTinyShadowCasters(root, 0.06);

  // ---------- 3D 标注锚点（以整机装配态世界坐标换算到跟随物体的局部坐标） ----------
  root.updateMatrixWorld(true);
  function makeAnchor(followObj, worldPos) {
    const local = followObj.worldToLocal(new THREE.Vector3(...worldPos));
    return { obj: followObj, local };
  }

  const labelAnchors = [
    { partId: 'shell', anchor: makeAnchor(leftPanel, [-1.82, 3.6, 0.2]) },
    { partId: 'cupWarmer', anchor: makeAnchor(topCover, [-1.45, 5.62, -0.6]) },
    { partId: 'tank', anchor: makeAnchor(waterTank, [1.45, 4.1, -2.80]) },
    { partId: 'grouphead', anchor: makeAnchor(groupHead.group, [0.48, 3.62, 3.22]) },
    { partId: 'portafilter', anchor: makeAnchor(portafilter.group, [0.65, 2.62, 3.2]) },
    { partId: 'steamWand', anchor: makeAnchor(wands.steamWand, [1.32, 2.72, 2.82]) },
    { partId: 'dripTray', anchor: makeAnchor(drip.dripTray, [1.5, 0.62, 3.45]) },
    { partId: 'boilers', anchor: makeAnchor(internals.steamBoiler, [-0.68, 4.32, 0.35]) },
    { partId: 'plumbing', anchor: makeAnchor(internals.pump, [0.98, 1.45, 0.2]) },
  ].filter((p) => PARTS_INFO[p.partId]);

  return {
    root,
    explodeItems,
    labelAnchors,
    refs: {
      brewGauge: body.refs.brewGauge,
      boilerGauge: body.refs.boilerGauge,
      leverPivot: groupHead.leverPivot,
      setLever: groupHead.setLever,
      portafilterGroup: portafilter.group,
      spoutTips: portafilter.spoutTips,
      glassCup: drip.glassCup,
      steamTipAnchor: wands.steamTipAnchor,
      steamKnobSpin,
      waterKnobSpin,
      steamWandMesh: wands.steamWand,
      knobTargets: [steamKnobHolder, groupHead.leverPivot],
    },
  };
}
