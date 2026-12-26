// 姿势库：以「骨盆 + 双足 + 双手 + 躯干倾角 + 刀角」描述的水墨武者姿态
import { clamp, cloneData, lerp } from './utils.js';

const IDLE_POSES = {
  player: {
    pelvis: [0, -82], torso: -80, head: 0, handF: [30, -95], handB: [5, -104],
    elbowF: 1, elbowB: 1, footF: [29, 0], footB: [-31, 0], weapon: -24, weapon2: 0,
  },
  ronin: {
    pelvis: [0, -80], torso: -82, head: 0, handF: [24, -98], handB: [2, -102],
    elbowF: 1, elbowB: 1, footF: [34, 0], footB: [-36, 0], weapon: -48, weapon2: 0,
  },
  twin: {
    pelvis: [-2, -78], torso: -77, head: 0, handF: [28, -94], handB: [-18, -98],
    elbowF: 1, elbowB: 1, footF: [28, 0], footB: [-30, 0], weapon: -12, weapon2: -164,
  },
  saint: {
    pelvis: [0, -86], torso: -88, head: 0, handF: [14, -101], handB: [4, -100],
    elbowF: 1, elbowB: 1, footF: [24, 0], footB: [-30, 0], weapon: -58, weapon2: 0,
  },
};

export function createPoseLibrary(cfg) {
  const style = cfg.style || 'player';
  const idle = cloneData(IDLE_POSES[style] || IDLE_POSES.player);
  const P = (o) => Object.assign(cloneData(idle), o);

  const lib = {
    idle,
    guard: P({
      pelvis: [-5, -78], torso: -83, head: 2, handF: [40, -108], handB: [24, -102],
      elbowB: -1, footF: [22, 0], footB: [-34, 0], weapon: -72,
    }),
    parry: P({
      pelvis: [-3, -80], torso: -78, head: -4, handF: [46, -114], handB: [30, -104],
      elbowB: -1, footF: [24, 0], footB: [-34, 0], weapon: -104,
    }),
    guardHit: P({
      pelvis: [-13, -74], torso: -90, head: 6, handF: [34, -104], handB: [18, -102],
      elbowB: -1, footF: [20, 0], footB: [-38, 0], weapon: -62,
    }),
    parried: P({
      pelvis: [-14, -80], torso: -104, head: -16, handF: [2, -112], handB: [-22, -102],
      footF: [16, 0], footB: [-42, 0], weapon: -152, weapon2: 132,
    }),
    hit: P({
      pelvis: [-10, -80], torso: -100, head: -14, handF: [10, -108], handB: [-16, -98],
      footF: [18, 0], footB: [-38, 0], weapon: -138, weapon2: 130,
    }),
    broken: P({
      pelvis: [-6, -50], torso: -64, head: 20, handF: [24, -54], handB: [-8, -66],
      elbowF: 1, elbowB: -1, footF: [32, 0], footB: [-28, 0], weapon: 26, weapon2: 34,
    }),
    dead: P({
      pelvis: [-4, -46], torso: -78, head: 22, handF: [18, -30], handB: [-14, -50],
      elbowF: 1, elbowB: 1, footF: [30, 0], footB: [-22, 0], weapon: 64, weapon2: 72,
    }),
    dodge: P({
      pelvis: [-4, -64], torso: -56, head: -12, handF: [6, -84], handB: [-18, -78],
      footF: [34, 0], footB: [-36, 0], weapon: -150, weapon2: 140,
    }),
    charge: P({
      pelvis: [-8, -72], torso: -74, head: 2, handF: [-8, -94], handB: [-4, -98],
      elbowB: -1, footF: [30, 0], footB: [-38, 0], weapon: -162, weapon2: -148,
    }),
    chargeMax: P({
      pelvis: [-12, -67], torso: -69, head: 3, handF: [-14, -91], handB: [-8, -95],
      elbowB: -1, footF: [32, 0], footB: [-44, 0], weapon: -170, weapon2: -158,
    }),
    executeWind: P({
      pelvis: [-12, -66], torso: -66, head: 4, handF: [-10, -92], handB: [-2, -96],
      elbowB: -1, footF: [34, 0], footB: [-44, 0], weapon: -164, weapon2: -152,
    }),
    executeCut: P({
      pelvis: [22, -66], torso: -58, head: -6, handF: [82, -96], handB: [40, -104],
      elbowB: -1, footF: [66, 0], footB: [-48, 0], weapon: 12, weapon2: 20,
    }),
    executeSheath: P({
      pelvis: [4, -80], torso: -86, head: 2, handF: [20, -102], handB: [8, -102],
      footF: [26, 0], footB: [-28, 0], weapon: -66, weapon2: -74,
    }),
    attacks: {
      slash1: {
        wind: P({
          pelvis: [-6, -80], torso: -76, head: 0, handF: [4, -116], handB: [14, -104],
          elbowF: 1, elbowB: -1, footF: [28, 0], footB: [-32, 0], weapon: -140,
        }),
        hit: P({
          pelvis: [14, -78], torso: -66, head: -4, handF: [60, -100], handB: [24, -110],
          elbowB: -1, footF: [46, 0], footB: [-28, 0], weapon: 28,
        }),
        follow: P({
          pelvis: [16, -78], torso: -70, head: -2, handF: [52, -72], handB: [18, -98],
          elbowB: -1, footF: [46, 0], footB: [-26, 0], weapon: 52,
        }),
      },
      slash2: {
        wind: P({
          pelvis: [-2, -76], torso: -80, head: 2, handF: [-4, -82], handB: [10, -100],
          elbowF: 1, elbowB: -1, footF: [26, 0], footB: [-34, 0], weapon: 150,
        }),
        hit: P({
          pelvis: [12, -80], torso: -64, head: -4, handF: [60, -116], handB: [26, -106],
          elbowB: -1, footF: [44, 0], footB: [-28, 0], weapon: -30,
        }),
        follow: P({
          pelvis: [12, -80], torso: -68, head: -2, handF: [52, -122], handB: [22, -108],
          elbowB: -1, footF: [42, 0], footB: [-28, 0], weapon: -58,
        }),
      },
      slash3: {
        wind: P({
          pelvis: [-8, -76], torso: -82, head: 0, handF: [4, -124], handB: [10, -108],
          elbowB: -1, footF: [24, 0], footB: [-34, 0], weapon: -155,
        }),
        hit: P({
          pelvis: [18, -74], torso: -60, head: -4, handF: [64, -92], handB: [32, -102],
          elbowB: -1, footF: [52, 0], footB: [-30, 0], weapon: 38,
        }),
        follow: P({
          pelvis: [18, -74], torso: -64, head: -2, handF: [56, -68], handB: [28, -92],
          elbowB: -1, footF: [52, 0], footB: [-28, 0], weapon: 62,
        }),
      },
      heavy: {
        wind: P({
          pelvis: [-12, -70], torso: -72, head: 2, handF: [-14, -104], handB: [-2, -104],
          elbowF: 1, elbowB: -1, footF: [28, 0], footB: [-42, 0], weapon: -158,
        }),
        hit: P({
          pelvis: [26, -68], torso: -56, head: -6, handF: [72, -88], handB: [38, -100],
          elbowB: -1, footF: [62, 0], footB: [-42, 0], weapon: 34,
        }),
        follow: P({
          pelvis: [26, -68], torso: -62, head: -2, handF: [64, -64], handB: [30, -88],
          elbowB: -1, footF: [62, 0], footB: [-40, 0], weapon: 64,
        }),
      },
      thrust: {
        wind: P({
          pelvis: [-10, -74], torso: -82, head: 0, handF: [-8, -96], handB: [2, -100],
          elbowF: 1, elbowB: -1, footF: [26, 0], footB: [-40, 0], weapon: 4,
        }),
        hit: P({
          pelvis: [24, -74], torso: -66, head: -4, handF: [76, -102], handB: [36, -106],
          elbowB: -1, footF: [62, 0], footB: [-46, 0], weapon: -2,
        }),
        follow: P({
          pelvis: [24, -74], torso: -70, head: -2, handF: [68, -98], handB: [30, -102],
          elbowB: -1, footF: [60, 0], footB: [-44, 0], weapon: 0,
        }),
      },
      iaido: {
        wind: P({
          pelvis: [-10, -66], torso: -74, head: 0, handF: [-10, -92], handB: [2, -94],
          elbowF: 1, elbowB: -1, footF: [30, 0], footB: [-46, 0], weapon: 168,
        }),
        hit: P({
          pelvis: [34, -68], torso: -58, head: -6, handF: [78, -102], handB: [44, -106],
          elbowB: -1, footF: [76, 0], footB: [-50, 0], weapon: -4,
        }),
        follow: P({
          pelvis: [32, -70], torso: -64, head: -2, handF: [68, -84], handB: [36, -98],
          elbowB: -1, footF: [72, 0], footB: [-46, 0], weapon: 22,
        }),
      },
    },
  };

  if (style === 'twin') {
    // 双刀客：所有姿态均需明确两把刀的角度
    lib.guard = P({
      pelvis: [-4, -76], torso: -80, head: 2, handF: [36, -106], handB: [26, -90],
      elbowB: 1, footF: [24, 0], footB: [-34, 0], weapon: -66, weapon2: -116,
    });
    lib.parry = P({
      pelvis: [-3, -78], torso: -76, head: -4, handF: [44, -114], handB: [32, -100],
      elbowB: 1, footF: [24, 0], footB: [-34, 0], weapon: -104, weapon2: -62,
    });
    lib.guardHit = P({
      pelvis: [-13, -72], torso: -88, head: 6, handF: [30, -102], handB: [20, -88],
      elbowB: 1, footF: [20, 0], footB: [-38, 0], weapon: -58, weapon2: -104,
    });
    lib.parried = P({
      pelvis: [-14, -78], torso: -102, head: -16, handF: [2, -110], handB: [-22, -96],
      footF: [16, 0], footB: [-42, 0], weapon: -150, weapon2: 132,
    });
    lib.hit = P({
      pelvis: [-10, -78], torso: -98, head: -14, handF: [10, -106], handB: [-16, -94],
      footF: [18, 0], footB: [-38, 0], weapon: -138, weapon2: 126,
    });
    lib.broken = P({
      pelvis: [-6, -48], torso: -62, head: 20, handF: [20, -52], handB: [-4, -58],
      elbowF: 1, elbowB: 1, footF: [32, 0], footB: [-28, 0], weapon: 24, weapon2: 34,
    });
    lib.dead = P({
      pelvis: [-4, -44], torso: -76, head: 22, handF: [16, -28], handB: [-12, -48],
      elbowF: 1, elbowB: 1, footF: [30, 0], footB: [-22, 0], weapon: 60, weapon2: 70,
    });
    lib.dodge = P({
      pelvis: [-4, -62], torso: -54, head: -12, handF: [4, -82], handB: [-18, -76],
      footF: [34, 0], footB: [-36, 0], weapon: -150, weapon2: 144,
    });
    lib.charge = P({
      pelvis: [-8, -72], torso: -74, head: 2, handF: [-8, -94], handB: [-4, -98],
      footF: [30, 0], footB: [-38, 0], weapon: -162, weapon2: -148,
    });
    lib.chargeMax = P({
      pelvis: [-12, -67], torso: -69, head: 3, handF: [-14, -91], handB: [-8, -95],
      footF: [32, 0], footB: [-44, 0], weapon: -170, weapon2: -156,
    });
    lib.executeWind = P({
      pelvis: [-12, -66], torso: -66, head: 4, handF: [-10, -92], handB: [-2, -96],
      footF: [34, 0], footB: [-44, 0], weapon: -164, weapon2: -152,
    });
    lib.executeCut = P({
      pelvis: [22, -66], torso: -58, head: -6, handF: [82, -96], handB: [52, -108],
      footF: [66, 0], footB: [-48, 0], weapon: 12, weapon2: -8,
    });
    lib.executeSheath = P({
      pelvis: [4, -80], torso: -86, head: 2, handF: [20, -102], handB: [8, -102],
      footF: [26, 0], footB: [-28, 0], weapon: -66, weapon2: -74,
    });
    lib.attacks = {
      dual1: {
        wind: P({
          pelvis: [-4, -78], torso: -76, head: 0, handF: [2, -112], handB: [-14, -96],
          elbowB: 1, footF: [28, 0], footB: [-30, 0], weapon: -136, weapon2: -156,
        }),
        hit: P({
          pelvis: [12, -78], torso: -64, head: -4, handF: [62, -102], handB: [-2, -104],
          elbowB: 1, footF: [44, 0], footB: [-28, 0], weapon: 26, weapon2: -146,
        }),
        follow: P({
          pelvis: [14, -78], torso: -68, head: -2, handF: [54, -78], handB: [2, -100],
          elbowB: 1, footF: [44, 0], footB: [-26, 0], weapon: 50, weapon2: -130,
        }),
      },
      dual2: {
        wind: P({
          pelvis: [4, -76], torso: -72, head: 2, handF: [24, -100], handB: [-24, -82],
          elbowB: 1, footF: [30, 0], footB: [-30, 0], weapon: -42, weapon2: 154,
        }),
        hit: P({
          pelvis: [16, -76], torso: -62, head: -4, handF: [28, -108], handB: [58, -110],
          elbowB: 1, footF: [46, 0], footB: [-28, 0], weapon: -60, weapon2: -26,
        }),
        follow: P({
          pelvis: [16, -76], torso: -66, head: -2, handF: [22, -110], handB: [50, -124],
          elbowB: 1, footF: [46, 0], footB: [-26, 0], weapon: -76, weapon2: -54,
        }),
      },
      dualSlow: {
        wind: P({
          pelvis: [-8, -72], torso: -78, head: 0, handF: [4, -118], handB: [-8, -110],
          elbowB: 1, footF: [28, 0], footB: [-36, 0], weapon: -142, weapon2: -166,
        }),
        hit: P({
          pelvis: [18, -72], torso: -60, head: -4, handF: [60, -98], handB: [46, -104],
          elbowB: 1, footF: [50, 0], footB: [-30, 0], weapon: 30, weapon2: 14,
        }),
        follow: P({
          pelvis: [18, -72], torso: -64, head: -2, handF: [54, -72], handB: [38, -84],
          elbowB: 1, footF: [50, 0], footB: [-28, 0], weapon: 56, weapon2: 42,
        }),
      },
      dualCross: {
        wind: P({
          pelvis: [-6, -76], torso: -74, head: 0, handF: [-2, -98], handB: [-18, -110],
          elbowB: 1, footF: [28, 0], footB: [-34, 0], weapon: 132, weapon2: -138,
        }),
        hit: P({
          pelvis: [16, -74], torso: -62, head: -4, handF: [60, -108], handB: [52, -96],
          elbowB: 1, footF: [48, 0], footB: [-28, 0], weapon: -28, weapon2: 32,
        }),
        follow: P({
          pelvis: [16, -74], torso: -66, head: -2, handF: [52, -116], handB: [42, -84],
          elbowB: 1, footF: [48, 0], footB: [-28, 0], weapon: -54, weapon2: 56,
        }),
      },
      dualSpin: {
        wind: P({
          pelvis: [-10, -68], torso: -68, head: 2, handF: [-10, -102], handB: [-16, -90],
          elbowB: 1, footF: [30, 0], footB: [-40, 0], weapon: 168, weapon2: -172,
        }),
        hit: P({
          pelvis: [24, -68], torso: -56, head: -6, handF: [66, -98], handB: [56, -108],
          elbowB: 1, footF: [58, 0], footB: [-38, 0], weapon: 24, weapon2: -24,
        }),
        follow: P({
          pelvis: [24, -68], torso: -62, head: -2, handF: [58, -74], handB: [42, -88],
          elbowB: 1, footF: [58, 0], footB: [-36, 0], weapon: 52, weapon2: -50,
        }),
      },
      dualDash: {
        wind: P({
          pelvis: [-8, -68], torso: -62, head: 2, handF: [2, -94], handB: [-18, -92],
          elbowB: 1, footF: [30, 0], footB: [-38, 0], weapon: 164, weapon2: -156,
        }),
        hit: P({
          pelvis: [22, -68], torso: -56, head: -6, handF: [68, -100], handB: [42, -104],
          elbowB: 1, footF: [58, 0], footB: [-40, 0], weapon: 16, weapon2: -18,
        }),
        follow: P({
          pelvis: [22, -68], torso: -60, head: -2, handF: [60, -82], handB: [32, -92],
          elbowB: 1, footF: [58, 0], footB: [-38, 0], weapon: 40, weapon2: -40,
        }),
      },
    };
  }

  return lib;
}

const POSE_KEYS = ['pelvis', 'torso', 'head', 'handF', 'handB', 'elbowF', 'elbowB', 'footF', 'footB', 'weapon', 'weapon2'];

export function lerpPose(a, b, t) {
  const k = clamp(t, 0, 1);
  const out = {};
  for (const key of POSE_KEYS) {
    const va = a[key];
    const vb = b[key];
    if (Array.isArray(va)) out[key] = [lerp(va[0], vb[0], k), lerp(va[1], vb[1], k)];
    else out[key] = lerp(va, vb, k);
  }
  return out;
}

export function clonePose(p) {
  return cloneData(p);
}

export function solveIK(ax, ay, bx, by, l1, l2, bend = 1) {
  let dx = bx - ax;
  let dy = by - ay;
  let d = Math.hypot(dx, dy);
  const maxD = l1 + l2 - 0.02;
  const minD = Math.abs(l1 - l2) + 0.02;
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  if (d < minD) {
    if (d < 0.001) { dx = 0.001; dy = minD; d = minD; }
    else { dx *= minD / d; dy *= minD / d; d = minD; }
  }
  const base = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const a = Math.acos(cosA);
  const ang = base + (bend >= 0 ? a : -a);
  return [ax + Math.cos(ang) * l1, ay + Math.sin(ang) * l1];
}

const D2R = Math.PI / 180;

// 由姿势推导全身骨骼点（局部坐标系：面向 +x，脚底 y=0）
export function computeSkeleton(cfg, pose) {
  const pel = pose.pelvis;
  const tr = pose.torso * D2R;
  const ux = Math.cos(tr), uy = Math.sin(tr);
  const nx = -uy, ny = ux;
  const chest = [pel[0] + ux * 46, pel[1] + uy * 46];
  const shoulderF = [chest[0] + nx * 4, chest[1] + ny * 4 + 1];
  const shoulderB = [chest[0] - nx * 5, chest[1] - ny * 5 + 1];
  const hr = (pose.torso + pose.head) * D2R;
  const head = [chest[0] + Math.cos(hr) * 21, chest[1] + Math.sin(hr) * 21];
  const hipF = [pel[0] + 3, pel[1]];
  const hipB = [pel[0] - 3, pel[1]];
  const kneeF = solveIK(hipF[0], hipF[1], pose.footF[0], pose.footF[1], 45, 45, 1);
  const kneeB = solveIK(hipB[0], hipB[1], pose.footB[0], pose.footB[1], 45, 45, 1);
  const elbowF = solveIK(shoulderF[0], shoulderF[1], pose.handF[0], pose.handF[1], 27, 27, pose.elbowF);
  const elbowB = solveIK(shoulderB[0], shoulderB[1], pose.handB[0], pose.handB[1], 27, 27, pose.elbowB);
  const L = cfg.weaponLen || 98;
  const wr = pose.weapon * D2R;
  const wdx = Math.cos(wr), wdy = Math.sin(wr);
  const tip = [pose.handF[0] + wdx * L, pose.handF[1] + wdy * L];
  const pommel = [pose.handF[0] - wdx * 17, pose.handF[1] - wdy * 17];
  let tip2 = null, pommel2 = null, w2 = 0;
  if (cfg.dual) {
    const L2 = cfg.weaponLen || 72;
    w2 = (pose.weapon2 ?? 0) * D2R;
    tip2 = [pose.handB[0] + Math.cos(w2) * L2, pose.handB[1] + Math.sin(w2) * L2];
    pommel2 = [pose.handB[0] - Math.cos(w2) * 15, pose.handB[1] - Math.sin(w2) * 15];
  }
  return {
    pelvis: pel, chest, shoulderF, shoulderB, head, neck: [chest[0] + ux * 4, chest[1] + uy * 4],
    hipF, hipB, kneeF, kneeB, footF: pose.footF, footB: pose.footB,
    shoulder: [shoulderF[0], shoulderF[1]], elbowF, elbowB, handF: pose.handF, handB: pose.handB,
    tip, pommel, tip2, pommel2, w2,
    torsoAngle: pose.torso, headAngle: pose.torso + pose.head, weaponAngle: pose.weapon,
  };
}
