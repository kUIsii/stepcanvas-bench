import * as THREE from 'three';
import { mesh, lathe } from './helpers.js';

/**
 * 压力表：局部坐标表盘朝 +Z
 * bezelR: 表圈外半径；dialR: 表盘半径
 */
export function createPressureGauge(mats, { bezelR = 0.38, dialR = 0.335, isBoiler = false } = {}) {
  const group = new THREE.Group();

  const depth = bezelR * 0.29;
  // 车削镀铬表圈（带内侧卡槽与圆润前唇）
  const bR = bezelR;
  const iR = dialR + bezelR * 0.012;
  const bezel = lathe([
    [iR, 0],
    [bR * 0.96, 0],
    [bR, depth * 0.25],
    [bR, depth * 0.78],
    [bR * 0.985, depth * 0.98],
    [iR + 0.008, depth],
    [iR, depth * 0.85],
  ], mats.chrome, 64);
  bezel.rotation.x = Math.PI / 2;
  bezel.userData.role = 'accent';
  group.add(bezel);

  // 背部黑色固定座
  const back = mesh(new THREE.CylinderGeometry(bR * 0.92, bR * 0.92, 0.06, 48), mats.bakelite, 0, 0, -0.02);
  back.rotation.x = Math.PI / 2;
  group.add(back);

  // 表盘
  const dialMat = isBoiler ? mats.dialBoiler : mats.dialBrew;
  const dial = mesh(new THREE.CircleGeometry(dialR, 72), dialMat, 0, 0, 0.024, false, true);
  group.add(dial);

  // 独立 3D 指针（绕 Z 轴旋转）
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0, 0.046);
  const len = dialR * 0.88;
  const w = bezelR * 0.052;

  // 黑色指针尾身 + 红色尖端
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-w * 1.5, -dialR * 0.2);
  tailShape.lineTo(w * 1.5, -dialR * 0.2);
  tailShape.lineTo(w * 0.85, len * 0.62);
  tailShape.lineTo(-w * 0.85, len * 0.62);
  tailShape.closePath();
  const tail = mesh(new THREE.ExtrudeGeometry(tailShape, { depth: 0.01, bevelEnabled: false }), mats.bakelite, 0, 0, 0);
  needlePivot.add(tail);

  const tipShape = new THREE.Shape();
  tipShape.moveTo(-w * 0.85, len * 0.58);
  tipShape.lineTo(w * 0.85, len * 0.58);
  tipShape.lineTo(0, len);
  tipShape.closePath();
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xd23524, roughness: 0.35, metalness: 0.1 });
  const tip = mesh(new THREE.ExtrudeGeometry(tipShape, { depth: 0.01, bevelEnabled: false }), tipMat, 0, 0, 0);
  needlePivot.add(tip);
  group.add(needlePivot);

  // 中心镀铬轴帽
  const cap = mesh(new THREE.CylinderGeometry(bezelR * 0.1, bezelR * 0.115, 0.026, 32), mats.chrome, 0, 0, 0.06);
  cap.rotation.x = Math.PI / 2;
  group.add(cap);

  // 高透玻璃表蒙（最后渲染，不遮挡指针）
  const glass = mesh(new THREE.CircleGeometry(iR - 0.006, 64), mats.gaugeGlass, 0, 0, depth * 0.8, false, false);
  glass.renderOrder = 6;
  group.add(glass);

  function setBar(bar) {
    const clamped = THREE.MathUtils.clamp(bar, -0.2, 16.5);
    needlePivot.rotation.z = THREE.MathUtils.degToRad(135 - (clamped / 16) * 270);
  }
  setBar(isBoiler ? 1.8 : 0);

  return { group, needlePivot, setBar };
}
