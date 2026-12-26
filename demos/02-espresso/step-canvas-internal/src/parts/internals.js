import * as THREE from 'three';
import { roundedBox, cylinder, sphere, torus, tube, makePartGroup, anchor, bolt } from '../geometry.js';

export function createInternals(materials) {
  const root = makePartGroup('Dual boiler internals');
  const explodables = [];
  const register = (object, offset, spin = null) => explodables.push({ object, offset: new THREE.Vector3(...offset), spin: spin ? new THREE.Vector3(...spin) : null });

  function boiler(side) {
    const group = makePartGroup(side < 0 ? 'Brew boiler' : 'Service boiler', {
      title: side < 0 ? '冲煮锅炉 · 0.75 L' : '热水锅炉 · 1.0 L',
      copy: side < 0 ? '独立冲煮锅炉稳定 9 BAR 萃取压力，铜制加热盘管均匀传递热量。' : '服务锅炉同时供应蒸汽与热水，和冲煮回路完全隔离。',
      material: '黄铜 · 铜加热管', process: '深冲压 · 真空钎焊 · 压力测试',
    });
    const shell = cylinder(.51, .51, 1.36, materials.brass, 64);
    group.add(shell);
    const dome = sphere(.51, materials.brass, 48);
    dome.scale.y = .38;
    dome.position.y = .68;
    group.add(dome);
    const bottom = sphere(.51, materials.brass, 48);
    bottom.scale.y = .28;
    bottom.position.y = -.68;
    group.add(bottom);
    for (const y of [-.55, .51]) {
      const band = torus(.515, .025, materials.copper, 10, 64);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      group.add(band);
    }
    const coilPoints = [];
    for (let i = 0; i <= 180; i++) {
      const t = i / 180;
      const angle = t * Math.PI * 2 * 6.2;
      coilPoints.push([Math.cos(angle) * .545, -.43 + t * .86, Math.sin(angle) * .545]);
    }
    const coil = tube(coilPoints, .028, materials.copper, 180, 9);
    group.add(coil);
    const topPort = cylinder(.105, .105, .19, materials.brass, 32);
    topPort.position.set(0, .88, 0);
    group.add(topPort);
    const bottomPort = cylinder(.08, .08, .18, materials.brass, 28);
    bottomPort.position.set(.28, -.78, 0);
    bottomPort.rotation.z = Math.PI / 2;
    group.add(bottomPort);
    for (let i = 0; i < 6; i++) {
      const screw = bolt(.026, materials.darkSteel);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(Math.cos(i * Math.PI / 3) * .39, .69, Math.sin(i * Math.PI / 3) * .39);
      group.add(screw);
    }
    const badge = roundedBox(.22, .08, .02, .015, materials.copper, 3);
    badge.position.set(0, .18, .516);
    group.add(badge);
    group.position.set(side * .7, 2.67, -.34);
    root.add(group);
    register(group, [side * .85, .48, -.42], [0, side * .08, 0]);
    return group;
  }
  const brewBoiler = boiler(-1);
  const serviceBoiler = boiler(1);

  const pump = makePartGroup('Rotary vane pump', {
    title: '旋转泵', copy: '低噪声旋转叶片泵从水箱取水，并将冲煮回路加压至目标萃取区间。',
    material: '黄铜泵体 · 铝电机', process: '精密研磨 · 减震悬置',
  });
  const pumpBody = cylinder(.25, .25, .52, materials.brass, 48);
  pumpBody.rotation.z = Math.PI / 2;
  pump.add(pumpBody);
  const motor = cylinder(.23, .23, .58, materials.darkSteel, 48);
  motor.rotation.z = Math.PI / 2;
  motor.position.x = .52;
  pump.add(motor);
  const motorCap = cylinder(.19, .19, .08, materials.black, 40);
  motorCap.rotation.z = Math.PI / 2;
  motorCap.position.x = .84;
  pump.add(motorCap);
  const finTemplate = torus(.235, .012, materials.black, 6, 36);
  const fins = new THREE.InstancedMesh(finTemplate.geometry, materials.black, 8);
  const finDummy = new THREE.Object3D();
  finDummy.rotation.y = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    finDummy.position.set(.3 + i * .065, 0, 0);
    finDummy.updateMatrix();
    fins.setMatrixAt(i, finDummy.matrix);
  }
  fins.instanceMatrix.needsUpdate = true;
  fins.castShadow = false;
  pump.add(fins);
  const pumpHead = cylinder(.16, .16, .12, materials.chrome, 32);
  pumpHead.rotation.z = Math.PI / 2;
  pumpHead.position.x = -.31;
  pump.add(pumpHead);
  for (const x of [-.2, .5]) {
    const mount = roundedBox(.16, .16, .32, .04, materials.rubber, 3);
    mount.position.set(x, -.26, 0);
    pump.add(mount);
  }
  pump.position.set(.62, 1.36, -.52);
  pump.rotation.y = -.08;
  root.add(pump);
  register(pump, [1.35, -.3, -.45], [0, -.2, 0]);

  const board = makePartGroup('PID control board', {
    title: 'PID 温控主板', copy: '独立回路分别控制双锅炉温度，数字屏实时显示冲煮温度。',
    material: 'FR-4 · 铜箔 · 铝散热片', process: 'SMT 贴片 · 灌封防护',
  });
  const pcb = roundedBox(1.05, .68, .055, .025, materials.board, 3);
  board.add(pcb);
  const cpu = roundedBox(.23, .23, .055, .012, materials.black, 2);
  cpu.position.set(-.13, .04, .06);
  board.add(cpu);
  for (let i = 0; i < 7; i++) {
    const cap = cylinder(.032, .032, .11, i % 2 ? materials.black : materials.darkSteel, 16);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(-.4 + i * .13, -.2, .08);
    board.add(cap);
  }
  for (let i = 0; i < 5; i++) {
    const trace = roundedBox(.62, .008, .005, .002, materials.copper, 1);
    trace.position.set(.05, -.04 + i * .05, .032);
    board.add(trace);
  }
  const heatsink = roundedBox(.34, .3, .11, .015, materials.darkSteel, 2);
  heatsink.position.set(.31, .12, .08);
  board.add(heatsink);
  for (let i = 0; i < 5; i++) {
    const fin = roundedBox(.025, .28, .13, .004, materials.chrome, 1);
    fin.position.set(.19 + i * .06, .12, .12);
    board.add(fin);
  }
  board.position.set(-.85, 3.7, -.93);
  root.add(board);
  register(board, [-1.2, .65, -.45], [0, -.2, 0]);

  const pipes = makePartGroup('Copper hydraulic circuit', {
    title: '黄铜与铜制水路', copy: '进水管、锅炉连接管和热虹吸管按压力等级分区布置，接口均使用可拆式接头。',
    material: '无缝铜管 · 黄铜接头', process: '弯管 · 火焰钎焊 · 耐压测试',
  });
  const pipeMaterial = materials.copper;
  pipes.add(tube([[.62,1.35,-.52],[.95,1.55,-.58],[1.0,1.95,-.6],[.7,2.05,-.34]], .045, pipeMaterial, 48, 10));
  pipes.add(tube([[-.7,2.02,-.34],[-.95,2.02,-.55],[-1.15,2.25,-.7],[-1.12,3.05,-.9],[-.7,3.32,-.65]], .04, pipeMaterial, 64, 10));
  pipes.add(tube([[.7,3.55,-.34],[.45,3.78,-.35],[.05,3.7,-.05],[0,3.12,.75],[0,2.95,1.22]], .055, pipeMaterial, 72, 10));
  pipes.add(tube([[.7,2.7,-.34],[1.18,2.72,-.42],[1.35,2.45,.25],[1.33,2.62,1.4]], .035, pipeMaterial, 56, 9));
  pipes.add(tube([[-.7,2.7,-.34],[-1.2,2.78,-.45],[-1.35,2.48,.2],[-1.33,2.62,1.4]], .035, pipeMaterial, 56, 9));
  pipes.add(tube([[.62,1.36,-.52],[.1,1.28,-1.05],[-.8,1.32,-1.05],[-1.3,1.65,-.95]], .04, pipeMaterial, 64, 9));
  const fittings = [
    [.7,2.05,-.34],[-.7,2.05,-.34],[.7,3.55,-.34],[-.7,3.55,-.34],[0,3.12,.75],[1.33,2.62,1.4],[-1.33,2.62,1.4],
  ];
  for (const p of fittings) {
    const fitting = cylinder(.085, .085, .13, materials.brass, 6);
    fitting.position.set(...p);
    pipes.add(fitting);
  }
  root.add(pipes);
  register(pipes, [0, .85, -.45], [0, 0, 0]);

  const anchors = { brewBoiler: anchor(brewBoiler, [0,.4,.4]), serviceBoiler: anchor(serviceBoiler,[0,.4,.4]), pump: anchor(pump,[0,.2,.3]), board: anchor(board,[0,.2,.2]) };
  return { root, explodables, anchors, brewBoiler, serviceBoiler, pump, board, pipes };
}
