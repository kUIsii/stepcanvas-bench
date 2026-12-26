// 纯前端 WebAudio 爵士引擎
// - 四个年代拥有各自的和弦进行、低音线、鼓组与主奏旋律
// - 33⅓ / 45 RPM 会同时改变速度与音高（与真实唱机一致）
// - 主链路：session → compressor → soft-clip → masterGain(音量/静音) → analyser → destination
// - 所有声音均由振荡器、噪声缓冲与程序化混响实时合成，无任何采样文件

const BASE_RPM = 100 / 3;

const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function n(name) {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Bad note: ${name}`);
  return 12 * (Number(m[2]) + 1) + NOTE_INDEX[m[1]];
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const META = {
  swing: { stepsPerBar: 12, beatsPerBar: 4, bars: 8, reverb: 0.17 },
  bebop: { stepsPerBar: 16, beatsPerBar: 4, bars: 12, reverb: 0.11 },
  cool: { stepsPerBar: 16, beatsPerBar: 4, bars: 8, reverb: 0.32 },
  fusion: { stepsPerBar: 14, beatsPerBar: 3.5, bars: 8, reverb: 0.2 }
};

// ---------------------------------------------------------------------------
// 和弦与低音线
// ---------------------------------------------------------------------------

// Swing：B♭ 大调 I–vi–ii–V（8 小节），三连音网格 12 步/小节
const SWING_PROG = [
  { chord: [62, 67, 70], bass: [46, 50, 53, 44] }, // Bb6  | Bb2 D3 F3 Ab2
  { chord: [65, 70, 74], bass: [43, 46, 50, 47] }, // Gm7  | G2 Bb2 D3 B2
  { chord: [63, 67, 70], bass: [48, 51, 55, 52] }, // Cm7  | C3 Eb3 G3 E3
  { chord: [63, 69, 72], bass: [41, 45, 48, 46] }, // F7   | F2 A2 C3 Bb2
  { chord: [62, 67, 70], bass: [46, 50, 53, 44] }, // Bb6
  { chord: [65, 71, 74], bass: [43, 47, 50, 49] }, // G7   | G2 B2 D3 Db3
  { chord: [63, 67, 70], bass: [48, 51, 53, 52] }, // Cm7  | C3 Eb3 F3 E3
  { chord: [63, 69, 72], bass: [41, 45, 48, 46] }  // F7
];
const SWING_COMP = [[2, 8], [5, 11], [2, 6, 11], [5, 8]];
const SWING_RIDE = { 0: 0.075, 3: 0.08, 5: 0.048, 6: 0.072, 9: 0.08, 11: 0.048 };

// Bebop：B♭ 蓝调 12 小节，十六分网格 16 步/小节
const BEBOP_PROG = [
  { chord: [62, 67, 68], bass: [46, 50, 53, 50] },       // Bb7
  { chord: [61, 67, 70], bass: [51, 55, 58, 45] },       // Eb7
  { chord: [62, 67, 68], bass: [46, 50, 53, 58] },       // Bb7
  { chord: [62, 67, 68], bass: [46, 50, 53, 50] },       // Bb7
  { chord: [61, 67, 70], bass: [51, 55, 58, 50] },       // Eb7
  { chord: [58, 61, 64, 67], bass: [52, 55, 58, 45] },   // Edim7
  { chord: [62, 67, 68], bass: [46, 50, 53, 44] },       // Bb7
  { chord: [56, 62, 65, 71], bass: [43, 47, 50, 49] },   // G7b9
  { chord: [63, 67, 70, 74], bass: [48, 51, 55, 52] },   // Cm9
  { chord: [63, 69, 74], bass: [41, 45, 48, 47] },       // F13
  { chord: [63, 67, 70, 74], bass: [48, 51, 55, 52] },   // Cm9
  { chord: [63, 69, 74], bass: [41, 45, 48, 47] }        // F13
];
const BEBOP_COMP = [[3, 10], [6, 11], [2, 7, 13], [5, 10, 14]];
const BEBOP_RIDE = { 0: 0.072, 2: 0.022, 4: 0.08, 6: 0.044, 8: 0.07, 10: 0.024, 12: 0.08, 14: 0.048 };

// Cool & Modal：D 多利亚 4 小节 → E♭ 多利亚 4 小节
const COOL_PROG = [
  { chord: [55, 60, 65, 69], bass: [38, 41, 45, 48] }, // Dm11
  { chord: [55, 60, 65, 69], bass: [38, 41, 45, 47] },
  { chord: [55, 60, 65, 69], bass: [48, 45, 41, 40] },
  { chord: [55, 60, 65, 69], bass: [38, 41, 45, 50] },
  { chord: [56, 61, 66, 70], bass: [39, 42, 46, 49] }, // Ebm11
  { chord: [56, 61, 66, 70], bass: [39, 41, 42, 46] },
  { chord: [56, 61, 66, 70], bass: [48, 44, 42, 41] },
  { chord: [56, 61, 66, 70], bass: [39, 42, 46, 45] }
];

// Fusion：7/8（2+2+3），14 个十六分步/小节；Dm9 ×2 → G13 ×2 → B♭maj9♯11 ×2 → E7♯9 ×2
const FUSION_PROG = [
  { chord: [53, 57, 60, 64], root: 38 }, // Dm9
  { chord: [53, 57, 60, 64], root: 38 },
  { chord: [59, 64, 65, 69], root: 43 }, // G13
  { chord: [59, 64, 65, 69], root: 43 },
  { chord: [57, 62, 64, 69], root: 46 }, // Bbmaj9#11
  { chord: [57, 62, 64, 69], root: 46 },
  { chord: [56, 59, 62, 67], root: 40 }, // E7#9
  { chord: [56, 59, 62, 67], root: 40 }
];
const FUSION_BASS = [[0, 0, 3], [4, 0, 1], [6, 12, 1], [8, 7, 2], [10, 0, 1], [12, 10, 2]];
const FUSION_COMP_EVEN = [[0, 3], [6, 1.5], [10, 2]];
const FUSION_COMP_ODD = [[0, 2], [3, 1], [8, 2], [12, 1.5]];
const FUSION_KICK = { 0: 0.11, 4: 0.072, 8: 0.094, 11: 0.05 };
const FUSION_SNARE = { 4: 0.06, 12: 0.074 };
const FUSION_HATS = { 0: 0.032, 2: 0.022, 4: 0.03, 6: 0.024, 8: 0.032, 10: 0.022, 12: 0.03 };

// ---------------------------------------------------------------------------
// 主奏旋律（按年代与音轨变体）
// ---------------------------------------------------------------------------

const makeEvent = (bar, step, note, durSteps, vel = 1) => ({ bar, step, midi: n(note), durSteps, vel });

function gridify(events, stepsPerBar, bars) {
  const grid = Array.from({ length: bars }, () => Array.from({ length: stepsPerBar }, () => []));
  for (const e of events) {
    if (e.bar >= 0 && e.bar < bars && e.step >= 0 && e.step < stepsPerBar) grid[e.bar][e.step].push(e);
  }
  return grid;
}

function swingBase() {
  const list = [];
  const add = (bar, step, note, dur, vel = 1) => list.push(makeEvent(bar, step, note, dur, vel));
  // bar 0 — Bb6
  add(0, 0, 'F4', 2, 0.95); add(0, 2, 'D4', 1, 0.85); add(0, 3, 'F4', 1, 0.9); add(0, 4, 'G4', 2, 0.9);
  add(0, 6, 'Bb4', 3, 1); add(0, 9, 'A4', 2, 0.9); add(0, 11, 'G4', 1, 0.82);
  // bar 1 — Gm7
  add(1, 0, 'F4', 3, 0.95); add(1, 3, 'D4', 2, 0.85); add(1, 5, 'F4', 1, 0.85); add(1, 6, 'G4', 3, 0.95);
  add(1, 9, 'Bb4', 2, 0.95); add(1, 11, 'A4', 1, 0.82);
  // bar 2 — Cm7
  add(2, 0, 'G4', 2, 0.95); add(2, 2, 'Eb4', 1, 0.85); add(2, 3, 'G4', 2, 0.9); add(2, 5, 'Bb4', 1, 0.86);
  add(2, 6, 'C5', 3, 1); add(2, 9, 'Bb4', 2, 0.92); add(2, 11, 'G4', 1, 0.82);
  // bar 3 — F7
  add(3, 0, 'A4', 3, 0.96); add(3, 3, 'F4', 1, 0.84); add(3, 4, 'A4', 2, 0.9); add(3, 6, 'C5', 3, 1);
  add(3, 9, 'Eb5', 2, 0.96); add(3, 11, 'D5', 1, 0.86);
  // bar 4 — Bb6
  add(4, 0, 'D5', 2, 1); add(4, 2, 'Bb4', 1, 0.86); add(4, 3, 'D5', 1, 0.92); add(4, 4, 'F5', 2, 1);
  add(4, 6, 'D5', 3, 0.96); add(4, 9, 'Bb4', 2, 0.9); add(4, 11, 'A4', 1, 0.82);
  // bar 5 — G7
  add(5, 0, 'G4', 2, 0.95); add(5, 2, 'B4', 1, 0.86); add(5, 3, 'D5', 2, 0.92); add(5, 5, 'F5', 1, 0.88);
  add(5, 6, 'D5', 2, 0.94); add(5, 8, 'B4', 1, 0.84); add(5, 9, 'G4', 2, 0.9); add(5, 11, 'F4', 1, 0.82);
  // bar 6 — Cm7
  add(6, 0, 'Eb4', 2, 0.92); add(6, 2, 'G4', 1, 0.84); add(6, 3, 'Bb4', 2, 0.9); add(6, 5, 'C5', 1, 0.86);
  add(6, 6, 'Eb5', 3, 0.98); add(6, 9, 'C5', 2, 0.92); add(6, 11, 'Bb4', 1, 0.82);
  // bar 7 — F7
  add(7, 0, 'A4', 2, 0.95); add(7, 2, 'C5', 1, 0.85); add(7, 3, 'Eb5', 2, 0.94); add(7, 5, 'C5', 1, 0.86);
  add(7, 6, 'A4', 2, 0.9); add(7, 8, 'F4', 1, 0.82); add(7, 9, 'G4', 2, 0.88); add(7, 11, 'F4', 1, 0.8);
  return list;
}

function bebopBase() {
  const list = [];
  const add = (bar, step, note, dur, vel = 1) => list.push(makeEvent(bar, step, note, dur, vel));
  // bar 0 — Bb7
  add(0, 0, 'D5', 2, 1); add(0, 2, 'F5', 2, 0.94); add(0, 4, 'G5', 1, 0.92); add(0, 5, 'F5', 1, 0.86);
  add(0, 6, 'D5', 2, 0.96); add(0, 8, 'Bb4', 2, 0.9); add(0, 10, 'D5', 2, 0.94); add(0, 12, 'C5', 1, 0.86);
  add(0, 13, 'D5', 1, 0.88); add(0, 14, 'F5', 2, 0.96);
  // bar 1 — Eb7
  add(1, 0, 'Eb5', 2, 1); add(1, 2, 'G5', 2, 0.95); add(1, 4, 'Bb5', 2, 0.98); add(1, 6, 'Ab5', 1, 0.9);
  add(1, 7, 'G5', 1, 0.86); add(1, 8, 'Eb5', 2, 0.95); add(1, 10, 'D5', 2, 0.88); add(1, 12, 'Eb5', 3, 0.96);
  // bar 2 — Bb7
  add(2, 0, 'D5', 2, 1); add(2, 2, 'Bb4', 2, 0.9); add(2, 4, 'F5', 2, 0.95); add(2, 6, 'D5', 1, 0.88);
  add(2, 7, 'Bb4', 1, 0.84); add(2, 8, 'Ab4', 2, 0.92); add(2, 10, 'Bb4', 2, 0.9); add(2, 12, 'Db5', 2, 0.94);
  add(2, 14, 'D5', 2, 0.96);
  // bar 3 — Bb7
  add(3, 0, 'F5', 4, 1); add(3, 4, 'D5', 2, 0.92); add(3, 6, 'C5', 1, 0.86); add(3, 7, 'Bb4', 1, 0.84);
  add(3, 8, 'A4', 2, 0.9); add(3, 10, 'Ab4', 2, 0.88); add(3, 12, 'G4', 2, 0.86); add(3, 14, 'A4', 2, 0.9);
  // bar 4 — Eb7
  add(4, 0, 'Bb4', 2, 0.95); add(4, 2, 'Eb5', 2, 0.95); add(4, 4, 'G5', 2, 0.96); add(4, 6, 'F5', 1, 0.9);
  add(4, 7, 'Eb5', 1, 0.86); add(4, 8, 'Db5', 2, 0.94); add(4, 10, 'Bb4', 2, 0.9); add(4, 12, 'G4', 2, 0.88);
  add(4, 14, 'Ab4', 1, 0.86); add(4, 15, 'Bb4', 1, 0.9);
  // bar 5 — Edim7
  add(5, 0, 'B4', 2, 0.96); add(5, 2, 'D5', 2, 0.92); add(5, 4, 'F5', 2, 0.96); add(5, 6, 'Eb5', 1, 0.88);
  add(5, 7, 'D5', 1, 0.86); add(5, 8, 'B4', 2, 0.94); add(5, 10, 'Ab4', 2, 0.9); add(5, 12, 'G4', 2, 0.88);
  add(5, 14, 'F4', 2, 0.86);
  // bar 6 — Bb7
  add(6, 0, 'D5', 2, 1); add(6, 2, 'F5', 2, 0.94); add(6, 4, 'Ab5', 2, 0.98); add(6, 6, 'G5', 1, 0.9);
  add(6, 7, 'F5', 1, 0.86); add(6, 8, 'D5', 2, 0.94); add(6, 10, 'Bb4', 2, 0.9); add(6, 12, 'D5', 1, 0.88);
  add(6, 13, 'C5', 1, 0.84); add(6, 14, 'Bb4', 2, 0.9);
  // bar 7 — G7
  add(7, 0, 'B4', 2, 0.96); add(7, 2, 'D5', 2, 0.94); add(7, 4, 'F5', 2, 0.96); add(7, 6, 'Ab5', 2, 0.98);
  add(7, 8, 'G5', 2, 0.94); add(7, 10, 'F5', 2, 0.9); add(7, 12, 'D5', 2, 0.94); add(7, 14, 'B4', 2, 0.9);
  // bar 8 — Cm7
  add(8, 0, 'C5', 2, 0.96); add(8, 2, 'Eb5', 2, 0.94); add(8, 4, 'G5', 2, 0.98); add(8, 6, 'F5', 1, 0.9);
  add(8, 7, 'Eb5', 1, 0.86); add(8, 8, 'D5', 2, 0.94); add(8, 10, 'C5', 2, 0.9); add(8, 12, 'Bb4', 2, 0.88);
  add(8, 14, 'G4', 2, 0.86);
  // bar 9 — F7
  add(9, 0, 'A4', 2, 0.94); add(9, 2, 'C5', 2, 0.92); add(9, 4, 'Eb5', 2, 0.96); add(9, 6, 'D5', 1, 0.9);
  add(9, 7, 'C5', 1, 0.86); add(9, 8, 'A4', 2, 0.92); add(9, 10, 'Ab4', 2, 0.9); add(9, 12, 'G4', 2, 0.88);
  add(9, 14, 'A4', 2, 0.9);
  // bar 10 — Cm7
  add(10, 0, 'Bb4', 2, 0.94); add(10, 2, 'C5', 2, 0.92); add(10, 4, 'Eb5', 2, 0.96); add(10, 6, 'G5', 2, 0.98);
  add(10, 8, 'F5', 1, 0.9); add(10, 9, 'Eb5', 1, 0.86); add(10, 10, 'D5', 2, 0.94); add(10, 12, 'C5', 2, 0.9);
  add(10, 14, 'Bb4', 2, 0.88);
  // bar 11 — F7
  add(11, 0, 'A4', 2, 0.94); add(11, 2, 'C5', 2, 0.92); add(11, 4, 'Eb5', 2, 0.96); add(11, 6, 'F5', 2, 0.96);
  add(11, 8, 'G5', 2, 0.98); add(11, 10, 'F5', 1, 0.9); add(11, 11, 'Eb5', 1, 0.86); add(11, 12, 'D5', 1, 0.9);
  add(11, 13, 'C5', 1, 0.86); add(11, 14, 'Bb4', 2, 0.9);
  return list;
}

function coolBase() {
  const list = [];
  const add = (bar, step, note, dur, vel = 1) => list.push(makeEvent(bar, step, note, dur, vel));
  // D Dorian
  add(0, 0, 'A4', 8, 0.9); add(0, 10, 'C5', 4, 0.86); add(0, 14, 'D5', 2, 0.82);
  add(1, 0, 'E5', 6, 0.96); add(1, 8, 'D5', 4, 0.86); add(1, 12, 'C5', 4, 0.82);
  add(2, 0, 'A4', 8, 0.88); add(2, 10, 'B4', 2, 0.8); add(2, 12, 'C5', 4, 0.86);
  add(3, 0, 'D5', 10, 0.95); add(3, 12, 'A4', 4, 0.82);
  // Eb Dorian
  add(4, 0, 'Bb4', 8, 0.9); add(4, 10, 'Db5', 4, 0.86); add(4, 14, 'Eb5', 2, 0.84);
  add(5, 0, 'F5', 6, 0.98); add(5, 8, 'Eb5', 4, 0.88); add(5, 12, 'Db5', 4, 0.82);
  add(6, 0, 'Bb4', 8, 0.88); add(6, 10, 'C5', 2, 0.8); add(6, 12, 'Db5', 4, 0.86);
  add(7, 0, 'Eb5', 10, 0.95); add(7, 12, 'Bb4', 4, 0.82);
  return list;
}

function fusionBase() {
  const list = [];
  const add = (bar, step, note, dur, vel = 1) => list.push(makeEvent(bar, step, note, dur, vel));
  // Dm9
  add(0, 0, 'D5', 4, 1); add(0, 4, 'F5', 2, 0.92); add(0, 6, 'E5', 2, 0.88); add(0, 8, 'D5', 2, 0.94);
  add(0, 10, 'C5', 2, 0.88); add(0, 12, 'A4', 2, 0.86);
  add(1, 0, 'A4', 6, 0.92); add(1, 6, 'C5', 2, 0.86); add(1, 8, 'D5', 2, 0.92); add(1, 10, 'F5', 2, 0.96);
  add(1, 12, 'E5', 2, 0.88);
  // G13
  add(2, 0, 'G4', 4, 0.94); add(2, 4, 'B4', 2, 0.9); add(2, 6, 'D5', 2, 0.9); add(2, 8, 'F5', 2, 0.96);
  add(2, 10, 'E5', 2, 0.88); add(2, 12, 'D5', 2, 0.9);
  add(3, 0, 'B4', 6, 0.94); add(3, 6, 'A4', 2, 0.86); add(3, 8, 'G4', 2, 0.88); add(3, 10, 'B4', 2, 0.9);
  add(3, 12, 'D5', 2, 0.94);
  // Bbmaj9#11
  add(4, 0, 'F5', 4, 1); add(4, 4, 'E5', 2, 0.9); add(4, 6, 'D5', 2, 0.88); add(4, 8, 'A4', 2, 0.88);
  add(4, 10, 'C5', 2, 0.86); add(4, 12, 'D5', 2, 0.9);
  add(5, 0, 'E5', 6, 0.96); add(5, 6, 'D5', 2, 0.86); add(5, 8, 'C5', 2, 0.86); add(5, 10, 'A4', 2, 0.86);
  add(5, 12, 'C5', 2, 0.88);
  // E7#9
  add(6, 0, 'G#4', 4, 0.96); add(6, 4, 'B4', 2, 0.9); add(6, 6, 'D5', 2, 0.92); add(6, 8, 'G5', 2, 0.98);
  add(6, 10, 'E5', 2, 0.9); add(6, 12, 'D5', 2, 0.9);
  add(7, 0, 'B4', 4, 0.94); add(7, 4, 'G#4', 2, 0.86); add(7, 6, 'B4', 2, 0.88); add(7, 8, 'D5', 2, 0.92);
  add(7, 10, 'E5', 2, 0.94); add(7, 12, 'D5', 2, 0.9);
  return list;
}

function buildLead(eraId, variant) {
  const meta = META[eraId];
  let list;
  if (eraId === 'swing') {
    list = swingBase();
    if (variant === 1) list = list.filter((_, i) => i % 4 !== 3);
    if (variant === 2) list = list.filter((_, i) => i % 5 !== 2);
  } else if (eraId === 'bebop') {
    list = bebopBase();
    if (variant === 1) {
      list = list.filter((e, i) => !((e.bar === 3 || e.bar === 7 || e.bar === 11) && e.step >= 8) && i % 7 !== 5);
    } else if (variant === 2) {
      list = list.filter((_, i) => i % 4 !== 2).map((e) => ({ ...e, durSteps: Math.max(1, Math.round(e.durSteps * 1.12)) }));
    }
  } else if (eraId === 'cool') {
    list = coolBase();
    if (variant === 2) list = list.filter((_, i) => i % 5 !== 3);
  } else {
    list = fusionBase();
    if (variant === 1) list = list.filter((_, i) => i % 6 !== 4);
    if (variant === 2) {
      list = list.filter((_, i) => i % 7 !== 3).map((e) => (e.bar >= 6 ? { ...e, midi: e.midi + 12 } : e));
    }
  }
  return gridify(list, meta.stepsPerBar, meta.bars);
}

// ---------------------------------------------------------------------------
// 引擎
// ---------------------------------------------------------------------------

export class JazzEngine {
  constructor() {
    this.ctx = null;
    this.masterIn = null;
    this.compressor = null;
    this.shaper = null;
    this.masterGain = null;
    this.analyser = null;
    this.convolver = null;
    this.wetGain = null;

    this.session = null;
    this.noiseSrc = null;
    this.noiseGain = null;
    this._schedTimer = null;

    this.playing = false;
    this.era = null;
    this.track = null;
    this._key = null;
    this._leadGrid = null;
    this._step = 0;
    this._nextStep = 0;
    this._nextStepTime = 0;
    this._started = false;
    this._lookahead = 0.14;

    this.rpm = BASE_RPM;
    this.ratio = 1;
    this.volume = 0.72;
    this.muted = false;
    this.noiseEnabled = true;

    this._whiteBuf = null;
    this._vinylBuf = null;
    this._crackleBuf = null;
    this._curves = new Map();
  }

  // ---- 初始化 ---------------------------------------------------------------

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        try { await this.ctx.resume(); } catch (_) { /* 无手势时由浏览器拦截 */ }
      }
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('当前浏览器不支持 Web Audio');
    const ctx = new AC({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.masterIn = ctx.createGain();
    this.masterIn.gain.value = 1;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 10;
    this.compressor.ratio.value = 10;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.18;

    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = this._softClipCurve(1.5);
    this.shaper.oversample = '2x';

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.8;
    this.analyser.minDecibels = -90;
    this.analyser.maxDecibels = -12;

    this.masterIn.connect(this.compressor);
    this.compressor.connect(this.shaper);
    this.shaper.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this._makeImpulse(1.9, 2.8);
    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 0.18;
    this.convolver.connect(this.wetGain);
    this.wetGain.connect(this.masterIn);

    this._whiteBuf = this._makeWhiteBuffer(2);
    this._vinylBuf = this._makeVinylBuffer(3.2);
    this._crackleBuf = this._makeCrackleBuffer(0.38);

    this._applyVolume(0.02);
    this._applyMute(0.02);
    if (this.era) this._applyReverb(this.era, 0.02);

    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch (_) { /* 忽略 */ }
    }
    return ctx;
  }

  _softClipCurve(amount) {
    const n = 1024;
    const curve = new Float32Array(n);
    const k = Math.tanh(amount);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(amount * x) / k;
    }
    return curve;
  }

  _driveCurve(amount) {
    const key = amount.toFixed(1);
    if (!this._curves.has(key)) {
      const n = 1024;
      const curve = new Float32Array(n);
      const k = Math.tanh(amount);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        curve[i] = Math.tanh(amount * x) / k;
      }
      this._curves.set(key, curve);
    }
    return this._curves.get(key);
  }

  _makeImpulse(duration, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        data[i] = (Math.random() * 2 - 1) * env * (0.65 + 0.35 * Math.sin(t * 28 + ch));
      }
    }
    return buf;
  }

  _makeWhiteBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _makeVinylBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const white = Math.random() * 2 - 1;
      last = last * 0.52 + white * 0.48;
      data[i] = last * 0.2 + Math.sin(t * Math.PI * 2 * 33) * 0.012;
      if (Math.random() < 0.00016) {
        const amp = (Math.random() * 2 - 1) * (0.5 + Math.random() * 0.6);
        const span = 4 + Math.floor(Math.random() * 5);
        for (let j = 0; j < span && i + j < len; j++) {
          data[i + j] += amp * Math.exp(-j / 2.2) * (Math.random() * 0.6 + 0.4);
        }
      }
    }
    return buf;
  }

  _makeCrackleBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    const pops = 8;
    for (let p = 0; p < pops; p++) {
      const at = Math.floor((0.015 + Math.random() * 0.9) * len);
      const amp = p === 0 ? 0.85 : 0.25 + Math.random() * 0.45;
      const span = 20 + Math.floor(Math.random() * 60);
      for (let j = 0; j < span && at + j < len; j++) {
        data[at + j] += amp * Math.exp(-j / 14) * (Math.random() * 2 - 1);
      }
    }
    return buf;
  }

  // ---- 参数与节目 ------------------------------------------------------------

  setProgram(era, track) {
    const key = `${era.id}:${track.id}`;
    if (key === this._key) return false;
    this._key = key;
    this.era = era;
    this.track = track;
    this._step = 0;
    this._started = false;
    this._leadGrid = buildLead(era.id, track.variant);
    if (this.ctx) this._applyReverb(era, 0.08);
    return true;
  }

  _applyReverb(era, time = 0.08) {
    if (!this.wetGain || !this.ctx) return;
    const meta = META[era.id] || META.swing;
    this.wetGain.gain.setTargetAtTime(meta.reverb, this.ctx.currentTime, time);
  }

  setSpeed(rpm) {
    this.rpm = Number(rpm) || BASE_RPM;
    this.ratio = this.rpm / BASE_RPM;
    if (this.playing && this.ctx && this._nextStepTime < this.ctx.currentTime + 0.02) {
      this._nextStepTime = this.ctx.currentTime + 0.04;
    }
  }

  setVolume(value) {
    this.volume = clamp(Number(value) || 0, 0, 1);
    this._applyVolume(0.03);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._applyMute(0.025);
  }

  setNoise(enabled) {
    this.noiseEnabled = Boolean(enabled);
    if (this.noiseGain && this.ctx) {
      this.noiseGain.gain.setTargetAtTime(this.noiseEnabled ? 0.55 : 0.0001, this.ctx.currentTime, 0.04);
    }
  }

  _applyVolume(time) {
    if (!this.masterGain || !this.ctx) return;
    const target = this.muted ? 0.0001 : Math.max(0.0001, this.volume * 0.82);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, time);
  }

  _applyMute(time) {
    if (!this.masterGain || !this.ctx) return;
    const target = this.muted ? 0.0001 : Math.max(0.0001, this.volume * 0.82);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, time);
  }

  // ---- 播放控制 --------------------------------------------------------------

  async play({ delay = 0.58, fromStart = false } = {}) {
    const ctx = await this.ensure();
    if (this.playing) return;
    if (!this.era || !this.track) throw new Error('尚未选择唱片');
    if (fromStart || !this._started) this._step = 0;
    this._started = true;
    this.playing = true;
    this._beginSession(ctx.currentTime + delay);
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this._step = this._nextStep;
    this._endSession(0.08);
  }

  restart({ delay = 0.58 } = {}) {
    if (!this.ctx) return;
    this._endSession(0.045);
    this._step = 0;
    this._started = true;
    this.playing = true;
    this._beginSession(this.ctx.currentTime + delay);
  }

  _beginSession(startTime) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const session = ctx.createGain();
    session.gain.setValueAtTime(0.0001, now);
    session.gain.linearRampToValueAtTime(1, startTime + 0.02);
    session.connect(this.masterIn);
    const rev = ctx.createGain();
    rev.gain.value = 1;
    session.connect(rev);
    rev.connect(this.convolver);
    this.session = session;

    // 黑胶底噪（随播放会话起停）
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this._vinylBuf;
    noiseSrc.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;
    const ng = ctx.createGain();
    ng.gain.value = this.noiseEnabled ? 0.55 : 0.0001;
    noiseSrc.connect(lp);
    lp.connect(hp);
    hp.connect(ng);
    ng.connect(session);
    noiseSrc.start(startTime);
    this.noiseSrc = noiseSrc;
    this.noiseGain = ng;

    this._needleDrop(startTime);

    this._nextStep = this._step;
    this._nextStepTime = startTime;
    clearInterval(this._schedTimer);
    this._schedTimer = setInterval(() => this._scheduler(), 25);
    this._scheduler();
  }

  _endSession(fade = 0.07) {
    clearInterval(this._schedTimer);
    this._schedTimer = null;
    const session = this.session;
    const noiseSrc = this.noiseSrc;
    if (!session || !this.ctx) {
      this.session = null;
      this.noiseSrc = null;
      this.noiseGain = null;
      return;
    }
    const now = this.ctx.currentTime;
    try {
      if (typeof session.gain.cancelAndHoldAtTime === 'function') session.gain.cancelAndHoldAtTime(now);
      else session.gain.cancelScheduledValues(now);
      session.gain.linearRampToValueAtTime(0.0001, now + fade);
    } catch (_) { /* 忽略自动化异常 */ }
    if (noiseSrc) {
      try { noiseSrc.stop(now + fade + 0.08); } catch (_) { /* 已停止 */ }
    }
    setTimeout(() => {
      try { session.disconnect(); } catch (_) { /* 已断开 */ }
    }, 2800);
    this.session = null;
    this.noiseSrc = null;
    this.noiseGain = null;
  }

  // ---- 调度器 ----------------------------------------------------------------

  _currentStepDur() {
    const meta = META[this.era.id];
    const beat = 60 / (this.track.bpm * this.ratio);
    return beat * (meta.beatsPerBar / meta.stepsPerBar);
  }

  _scheduler() {
    if (!this.playing || !this.session || !this.ctx) return;
    const now = this.ctx.currentTime;
    const stepDur = this._currentStepDur();
    if (this._nextStepTime < now - 0.35) {
      const skip = Math.floor((now - this._nextStepTime) / stepDur) + 1;
      this._nextStep += skip;
      this._nextStepTime += skip * stepDur;
    }
    const horizon = now + this._lookahead;
    let guard = 0;
    while (this._nextStepTime < horizon && guard < 12) {
      this._scheduleStep(this._nextStep, this._nextStepTime, stepDur);
      this._nextStep++;
      this._nextStepTime += stepDur;
      guard++;
    }
  }

  _scheduleStep(step, t, stepDur) {
    if (!this.session) return;
    const eraId = this.era.id;
    const meta = META[eraId];
    const bar = Math.floor(step / meta.stepsPerBar);
    const s = step % meta.stepsPerBar;
    const beatDur = stepDur / (meta.beatsPerBar / meta.stepsPerBar);
    if (eraId === 'swing') this._scheduleSwing(bar, s, t, stepDur, beatDur);
    else if (eraId === 'bebop') this._scheduleBebop(bar, s, t, stepDur, beatDur);
    else if (eraId === 'cool') this._scheduleCool(bar, s, t, stepDur, beatDur);
    else this._scheduleFusion(bar, s, t, stepDur, beatDur);
  }

  _leadAt(bar, s) {
    if (!this._leadGrid || !this._leadGrid.length) return null;
    const barGrid = this._leadGrid[bar % this._leadGrid.length];
    const list = barGrid ? barGrid[s] : null;
    return list && list.length ? list : null;
  }

  // 45 RPM 时唱片线速度提高 35%：音高与速度一起上移（与真实唱机一致）
  _f(midi) {
    return mtof(midi) * this.ratio;
  }

  _scheduleSwing(bar, s, t, stepDur, beatDur) {
    const bi = bar % 8;
    const prog = SWING_PROG[bi];
    if (SWING_RIDE[s]) this._ride(t, SWING_RIDE[s], 0.3, 0.2);
    if (s === 3 || s === 9) this._hihat(t, 0.03);
    if (s % 3 === 0) this._kick(t, 0.042, true);
    if (s === 5 || s === 11) this._snare(t, 0.022, { brush: true });
    if (SWING_COMP[bi % SWING_COMP.length].includes(s)) {
      const dur = beatDur * 0.62;
      prog.chord.forEach((m, i) => this._piano(this._f(m), t + i * 0.002, dur, 0.048, 'swing', -0.12 + i * 0.05));
    }
    if (bi >= 4 && (s === 3 || s === 9)) {
      prog.chord.forEach((m) => this._brass(this._f(m + 12), t, 0.15, {
        wave: 'sawtooth', wave2: 'square', wave2Gain: 0.4, cutoff: 1650, cutoffStart: 0.5, cutoffPeak: 1.2,
        cutoffSustain: 0.6, q: 1.2, peak: 0.018, attack: 0.018, decay: 0.06, sustain: 0.7, release: 0.08,
        vibratoDepth: 0, scoop: 0.01, pan: 0.12
      }));
    }
    if (s % 3 === 0) {
      this._bass(this._f(prog.bass[s / 3]), t, beatDur * 0.88, 0.115, 'upright');
    }
    const lead = this._leadAt(bar, s);
    if (lead) for (const e of lead) this._leadNote(e, t, stepDur, beatDur);
  }

  _scheduleBebop(bar, s, t, stepDur, beatDur) {
    const bi = bar % 12;
    const prog = BEBOP_PROG[bi];
    if (BEBOP_RIDE[s]) this._ride(t, BEBOP_RIDE[s], 0.26, 0.22);
    if (s === 4 || s === 12) this._hihat(t, 0.034);
    if (s % 4 === 0) this._kick(t, 0.032, true);
    if (s === (bi % 2 ? 11 : 7)) this._kick(t, 0.046, false);
    if (s === 4 || s === 12) this._snare(t, 0.026, {});
    if (s === 7 || s === 15) this._snare(t, 0.017, {});
    if (BEBOP_COMP[bi % BEBOP_COMP.length].includes(s)) {
      const dur = beatDur * 0.32;
      prog.chord.forEach((m, i) => this._piano(this._f(m), t + i * 0.0015, dur, 0.05, 'bebop', -0.15 + i * 0.06));
    }
    if (s % 4 === 0) {
      this._bass(this._f(prog.bass[s / 4]), t, beatDur * 0.9, 0.112, 'upright');
    }
    const lead = this._leadAt(bar, s);
    if (lead) for (const e of lead) this._leadNote(e, t, stepDur, beatDur);
  }

  _scheduleCool(bar, s, t, stepDur, beatDur) {
    const bi = bar % 8;
    const prog = COOL_PROG[bi];
    if (s === 2 || s === 6 || s === 10 || s === 14) this._brushSweep(t, 0.03, 0.3);
    if (s % 4 === 0) this._ride(t, 0.03, 0.55, -0.12);
    if (s === 4 || s === 12) this._hihat(t, 0.022);
    if (s === 4 || s === 12) this._snare(t, 0.032, { brush: true });
    if (s === 0 || s === 8) this._kick(t, 0.035, true);
    const comp = bi % 2 === 0 ? [0, 8] : [0, 6, 12];
    if (comp.includes(s)) {
      const dur = beatDur * (s === 0 ? 1.7 : 1.2);
      prog.chord.forEach((m, i) => this._piano(this._f(m), t + i * 0.012, dur, 0.042, 'cool', -0.1 + i * 0.07));
    }
    if (this.track.voice === 'vibes') {
      if (s === 8) this._vibes(this._f(prog.chord[1] + 12), t, beatDur * 1.4, 0.018, 0.25);
    } else if (s === 4) {
      this._vibes(this._f(prog.chord[3] + 12), t, beatDur * 1.3, 0.021, 0.28);
    } else if (s === 12) {
      this._vibes(this._f(prog.chord[2] + 12), t, beatDur * 1.2, 0.019, -0.28);
    }
    if (s % 4 === 0) {
      this._bass(this._f(prog.bass[s / 4]), t, beatDur * 0.94, 0.108, 'cool');
    }
    const lead = this._leadAt(bar, s);
    if (lead) for (const e of lead) this._leadNote(e, t, stepDur, beatDur);
  }

  _scheduleFusion(bar, s, t, stepDur, beatDur) {
    const bi = bar % 8;
    const prog = FUSION_PROG[bi];
    // 7/8 鼓组（2+2+3）
    if (FUSION_KICK[s]) this._kick(t, FUSION_KICK[s], false);
    if (FUSION_SNARE[s]) this._snare(t, FUSION_SNARE[s], {});
    if (s === 7) this._snare(t, 0.02, {});
    if (s === 10) this._snare(t, 0.023, {});
    if (FUSION_HATS[s]) this._hihat(t, FUSION_HATS[s]);
    if (s === 3 || s === 7 || s === 11) this._hihat(t, 0.013);
    if (s === 13) this._hihat(t, 0.038, true);
    // 合成贝斯切分
    for (const [bs, interval, durSteps] of FUSION_BASS) {
      if (bs === s) {
        this._synthBass(this._f(prog.root + interval), t, durSteps * stepDur * 0.82, 0.105);
      }
    }
    // Rhodes 电钢琴切分和弦
    const comp = bi % 2 === 0 ? FUSION_COMP_EVEN : FUSION_COMP_ODD;
    for (const [cs, durSteps] of comp) {
      if (cs === s) {
        const dur = durSteps * stepDur * 0.9;
        prog.chord.forEach((m, i) => this._rhodes(this._f(m), t + i * 0.004, dur, 0.044, -0.18 + i * 0.11));
      }
    }
    const lead = this._leadAt(bar, s);
    if (lead) for (const e of lead) this._leadNote(e, t, stepDur, beatDur);
  }

  _leadNote(e, t, stepDur, beatDur) {
    const eraId = this.era.id;
    const voice = this.track.voice;
    const freq = this._f(e.midi);
    const vel = e.vel || 1;
    if (eraId === 'swing') {
      const dur = Math.max(0.1, e.durSteps * stepDur * 0.86);
      if (voice === 'clarinet') {
        this._brass(freq, t, dur, {
          wave: 'square', wave2: 'triangle', wave2Gain: 0.5, wave2Detune: 3, cutoff: 1550, cutoffStart: 0.55,
          cutoffPeak: 1.2, cutoffSustain: 0.72, q: 0.9, peak: 0.06 * vel, attack: 0.024, decay: 0.07,
          sustain: 0.8, release: 0.11, vibratoRate: 4.8, vibratoDepth: 4, scoop: 0.008, pan: -0.1
        });
      } else if (voice === 'muted') {
        this._brass(freq, t, dur, {
          wave: 'sawtooth', wave2: 'square', wave2Gain: 0.4, filterType: 'bandpass', cutoff: 1350,
          cutoffStart: 0.75, cutoffPeak: 1.35, cutoffSustain: 0.8, q: 2.6, peak: 0.078 * vel, attack: 0.016,
          decay: 0.06, sustain: 0.72, release: 0.08, vibratoRate: 5.6, vibratoDepth: 5, scoop: 0.018,
          drive: 1.8, pan: 0.12
        });
      } else {
        this._brass(freq, t, dur, {
          wave: 'sawtooth', wave2: 'square', wave2Gain: 0.42, cutoff: 2450, cutoffStart: 0.52,
          cutoffPeak: 1.28, cutoffSustain: 0.7, q: 1.35, peak: 0.066 * vel, attack: 0.022, decay: 0.08,
          sustain: 0.78, release: 0.11, vibratoRate: 5.4, vibratoDepth: 6, scoop: 0.014, pan: 0.08
        });
      }
    } else if (eraId === 'bebop') {
      const dur = Math.max(0.062, e.durSteps * stepDur * 0.82);
      if (voice === 'trumpet') {
        this._brass(freq, t, dur, {
          wave: 'sawtooth', wave2: 'square', wave2Gain: 0.42, cutoff: 2700, cutoffStart: 0.55,
          cutoffPeak: 1.3, cutoffSustain: 0.7, q: 1.4, peak: 0.062 * vel, attack: 0.015, decay: 0.06,
          sustain: 0.76, release: 0.085, vibratoRate: 5.7, vibratoDepth: 5, scoop: 0.02, pan: 0.1
        });
      } else if (voice === 'piano') {
        this._piano(freq, t, dur + 0.05, 0.075 * vel, 'bebopLead', -0.08);
      } else {
        this._reed(freq, t, dur, { peak: 0.06 * vel });
      }
    } else if (eraId === 'cool') {
      const dur = Math.max(0.24, e.durSteps * stepDur * 0.95);
      if (voice === 'vibes') {
        this._vibes(freq, t, dur, 0.088 * vel, 0.08);
      } else if (voice === 'piano') {
        this._piano(freq, t, dur + 0.1, 0.078 * vel, 'coolLead', -0.05);
      } else {
        this._brass(freq, t, dur, {
          wave: 'triangle', wave2: 'sine', wave2Gain: 0.55, wave2Detune: 4, cutoff: 1080, cutoffStart: 0.6,
          cutoffPeak: 1.15, cutoffSustain: 0.75, q: 0.7, peak: 0.082 * vel, attack: 0.085, decay: 0.24,
          sustain: 0.82, release: 0.28, vibratoRate: 4.6, vibratoDepth: 5, scoop: 0.006, breath: 0.011, pan: -0.06
        });
      }
    } else {
      const dur = Math.max(0.1, e.durSteps * stepDur * 0.86);
      if (voice === 'epiano') {
        this._rhodes(freq, t, dur + 0.06, 0.082 * vel, 0.06);
      } else {
        this._synthLead(freq, t, dur, 0.05 * vel);
      }
    }
  }

  // ---- 音色：管乐 / 合成主音 -------------------------------------------------

  _connectOut(node, pan = 0) {
    if (!this.session) return;
    if (pan && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p);
      p.connect(this.session);
    } else {
      node.connect(this.session);
    }
  }

  _env(gainNode, t, peak, attack, decay, sustain, release, holdUntil) {
    const a = Math.max(0.002, attack);
    const d = Math.max(0.02, decay);
    const r = Math.max(0.03, release);
    const p = Math.max(0.0002, peak);
    const sus = Math.max(0.0002, peak * sustain);
    const decayEnd = t + a + d;
    const releaseAt = Math.max(holdUntil, decayEnd);
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t);
    g.linearRampToValueAtTime(p, t + a);
    g.exponentialRampToValueAtTime(sus, decayEnd);
    g.setValueAtTime(sus, releaseAt);
    g.exponentialRampToValueAtTime(0.0001, releaseAt + r);
    return releaseAt + r;
  }

  _brass(freq, t, dur, opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const o = Object.assign({
      wave: 'sawtooth', wave2: 'square', wave2Gain: 0.42, wave2Detune: -5, filterType: 'lowpass',
      cutoff: 2200, cutoffStart: 0.55, cutoffPeak: 1.25, cutoffSustain: 0.7, q: 1.3, peak: 0.07,
      attack: 0.022, decay: 0.08, sustain: 0.78, release: 0.12, vibratoRate: 5.2, vibratoDepth: 6,
      pan: 0, drive: 0, detune: 0, scoop: 0.012, breath: 0
    }, opts);

    const out = ctx.createGain();
    const end = this._env(out, t, o.peak, o.attack, o.decay, o.sustain, o.release, t + dur);

    const filter = ctx.createBiquadFilter();
    filter.type = o.filterType;
    filter.Q.value = o.q;
    const c0 = Math.max(60, o.cutoff * o.cutoffStart);
    const c1 = Math.max(80, o.cutoff * o.cutoffPeak);
    const c2 = Math.max(60, o.cutoff * o.cutoffSustain);
    filter.frequency.setValueAtTime(c0, t);
    filter.frequency.linearRampToValueAtTime(c1, t + Math.max(0.03, o.attack + 0.055));
    filter.frequency.exponentialRampToValueAtTime(c2, t + Math.max(0.12, dur + o.release * 0.5));

    let tail = out;
    if (o.drive > 0) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this._driveCurve(o.drive);
      out.connect(shaper);
      tail = shaper;
    }
    filter.connect(out);
    this._connectOut(tail, o.pan);

    const osc1 = ctx.createOscillator();
    osc1.type = o.wave;
    if (o.scoop > 0) {
      osc1.frequency.setValueAtTime(freq * (1 - o.scoop), t);
      osc1.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
    } else {
      osc1.frequency.setValueAtTime(freq, t);
    }
    const g1 = ctx.createGain();
    g1.gain.value = o.wave2 ? 0.72 : 1;
    osc1.connect(g1);
    g1.connect(filter);

    let osc2 = null;
    if (o.wave2) {
      osc2 = ctx.createOscillator();
      osc2.type = o.wave2;
      osc2.frequency.setValueAtTime(freq, t);
      osc2.detune.value = o.wave2Detune;
      const g2 = ctx.createGain();
      g2.gain.value = o.wave2Gain;
      osc2.connect(g2);
      g2.connect(filter);
    }
    if (o.detune) {
      osc1.detune.value = o.detune;
      if (osc2) osc2.detune.value = o.wave2Detune + o.detune;
    }

    if (o.vibratoDepth > 0) {
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = o.vibratoRate;
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(o.vibratoDepth, t + Math.min(0.35, Math.max(0.09, dur * 0.5)));
      lfo.connect(lg);
      lg.connect(osc1.detune);
      if (osc2) lg.connect(osc2.detune);
      lfo.start(t);
      lfo.stop(end + 0.03);
    }
    osc1.start(t);
    osc1.stop(end + 0.03);
    if (osc2) {
      osc2.start(t);
      osc2.stop(end + 0.03);
    }

    if (o.breath > 0) {
      const src = ctx.createBufferSource();
      src.buffer = this._whiteBuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = Math.min(6000, Math.max(600, freq * 3));
      bp.Q.value = 1.1;
      const ng = ctx.createGain();
      const bEnd = t + Math.min(Math.max(0.16, dur), 0.4);
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(o.breath, t + o.attack);
      ng.gain.exponentialRampToValueAtTime(0.0001, bEnd);
      src.connect(bp);
      bp.connect(ng);
      this._connectOut(ng, o.pan);
      src.start(t, Math.random() * 1.5);
      src.stop(bEnd + 0.03);
    }
  }

  _reed(freq, t, dur, opts = {}) {
    this._brass(freq, t, dur, Object.assign({
      wave: 'sawtooth', wave2: 'square', wave2Gain: 0.36, wave2Detune: 4, cutoff: 2500, cutoffStart: 0.52,
      cutoffPeak: 1.32, cutoffSustain: 0.72, q: 2.4, peak: 0.06, attack: 0.016, decay: 0.06, sustain: 0.82,
      release: 0.075, vibratoRate: 5.6, vibratoDepth: 4.5, scoop: 0.02, drive: 2.2, breath: 0.011, pan: 0.12
    }, opts));
  }

  _synthLead(freq, t, dur, gain) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const out = ctx.createGain();
    const end = this._env(out, t, gain, 0.014, 0.12, 0.76, 0.12, t + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(1250, t);
    filter.frequency.linearRampToValueAtTime(3300, t + 0.09);
    filter.frequency.exponentialRampToValueAtTime(1050, t + Math.max(0.18, dur + 0.05));
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._driveCurve(4.2);
    shaper.oversample = '2x';
    filter.connect(shaper);
    shaper.connect(out);
    this._connectOut(out, -0.08);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, t);
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(freq, t);
    osc2.detune.value = 7;
    const g1 = ctx.createGain();
    g1.gain.value = 0.7;
    const g2 = ctx.createGain();
    g2.gain.value = 0.36;
    osc1.connect(g1);
    g1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 5.4;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(9, t + Math.min(0.32, Math.max(0.1, dur * 0.5)));
    lfo.connect(lg);
    lg.connect(osc1.detune);
    lg.connect(osc2.detune);

    osc1.start(t); osc2.start(t); lfo.start(t);
    osc1.stop(end + 0.03); osc2.stop(end + 0.03); lfo.stop(end + 0.03);
  }

  // ---- 音色：键盘 / 贝斯 ------------------------------------------------------

  _piano(freq, t, dur, gain, style = 'swing', pan = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const cfg = {
      swing: { cut: 1950, decay: 0.24, sus: 0.12, rel: 0.14, a: 0.004, saw: 0.28, oct: 0.08 },
      bebop: { cut: 2550, decay: 0.15, sus: 0.08, rel: 0.1, a: 0.003, saw: 0.36, oct: 0.1 },
      bebopLead: { cut: 2750, decay: 0.5, sus: 0.22, rel: 0.18, a: 0.004, saw: 0.36, oct: 0.1 },
      cool: { cut: 1500, decay: 1.1, sus: 0.22, rel: 0.6, a: 0.012, saw: 0, oct: 0.16 },
      coolLead: { cut: 1750, decay: 0.8, sus: 0.3, rel: 0.45, a: 0.008, saw: 0.12, oct: 0.16 }
    }[style] || { cut: 1900, decay: 0.25, sus: 0.12, rel: 0.14, a: 0.004, saw: 0.25, oct: 0.08 };

    const out = ctx.createGain();
    const end = this._env(out, t, gain, cfg.a, cfg.decay, cfg.sus, cfg.rel, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(cfg.cut, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(220, cfg.cut * 0.45), t + Math.min(1.2, cfg.decay + cfg.rel));
    lp.connect(out);
    this._connectOut(out, pan);

    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, t);
    tri.connect(lp);

    const sine = ctx.createOscillator();
    sine.type = 'sine';
    sine.frequency.setValueAtTime(freq * 2, t);
    const gs = ctx.createGain();
    gs.gain.value = cfg.oct;
    sine.connect(gs);
    gs.connect(lp);

    let saw = null;
    if (cfg.saw > 0) {
      saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(freq, t);
      saw.detune.value = 4;
      const gw = ctx.createGain();
      gw.gain.value = cfg.saw;
      saw.connect(gw);
      gw.connect(lp);
    }
    tri.start(t); sine.start(t);
    tri.stop(end + 0.03); sine.stop(end + 0.03);
    if (saw) { saw.start(t); saw.stop(end + 0.03); }
  }

  _rhodes(freq, t, dur, gain, pan = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t);
    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2, t);
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(Math.min(4500, freq * 2.4), t);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, freq * 0.08), t + 0.22);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);

    const tine = ctx.createOscillator();
    tine.type = 'sine';
    tine.frequency.setValueAtTime(freq * 6.98, t);
    const tineGain = ctx.createGain();
    tineGain.gain.setValueAtTime(gain * 0.26, t);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);

    const out = ctx.createGain();
    const end = this._env(out, t, gain, 0.005, 0.75, 0.34, 0.32, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.6;
    lp.frequency.value = Math.min(5200, freq * 7 + 500);
    carrier.connect(lp);
    tine.connect(tineGain);
    tineGain.connect(lp);
    lp.connect(out);
    this._connectOut(out, pan);

    carrier.start(t); mod.start(t); tine.start(t);
    carrier.stop(end + 0.03); mod.stop(end + 0.03); tine.stop(end + 0.03);
  }

  _vibes(freq, t, dur, gain, pan = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const out = ctx.createGain();
    const end = this._env(out, t, gain, 0.004, 0.85, 0.24, 0.65, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;
    lp.Q.value = 0.5;
    lp.connect(out);
    this._connectOut(out, pan);

    const c1 = ctx.createOscillator();
    c1.type = 'sine';
    c1.frequency.setValueAtTime(freq, t);
    const c2 = ctx.createOscillator();
    c2.type = 'sine';
    c2.frequency.setValueAtTime(freq * 1.003, t);
    const g2 = ctx.createGain();
    g2.gain.value = 0.42;
    c1.connect(lp);
    c2.connect(g2);
    g2.connect(lp);

    const p1 = ctx.createOscillator();
    p1.type = 'sine';
    p1.frequency.setValueAtTime(freq * 4, t);
    const pg1 = ctx.createGain();
    pg1.gain.setValueAtTime(gain * 0.26, t);
    pg1.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    p1.connect(pg1);
    pg1.connect(out);

    const p2 = ctx.createOscillator();
    p2.type = 'sine';
    p2.frequency.setValueAtTime(freq * 9.9, t);
    const pg2 = ctx.createGain();
    pg2.gain.setValueAtTime(gain * 0.08, t);
    pg2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    p2.connect(pg2);
    pg2.connect(out);

    c1.start(t); c2.start(t); p1.start(t); p2.start(t);
    c1.stop(end + 0.03); c2.stop(end + 0.03); p1.stop(end + 0.03); p2.stop(end + 0.03);
  }

  _bass(freq, t, dur, gain, style = 'upright') {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const cool = style === 'cool';
    const out = ctx.createGain();
    const end = this._env(out, t, gain, cool ? 0.028 : 0.012, cool ? 0.28 : 0.18, cool ? 0.58 : 0.52, cool ? 0.24 : 0.12, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(cool ? 360 : 520, t);
    lp.frequency.exponentialRampToValueAtTime(cool ? 220 : 300, t + Math.max(0.15, dur));
    lp.connect(out);
    this._connectOut(out, 0);

    const sine = ctx.createOscillator();
    sine.type = 'sine';
    sine.frequency.setValueAtTime(freq, t);
    const gs = ctx.createGain();
    gs.gain.value = 0.9;
    sine.connect(gs);
    gs.connect(lp);

    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, t);
    const gt = ctx.createGain();
    gt.gain.value = 0.46;
    tri.connect(gt);
    gt.connect(lp);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, t);
    saw.detune.value = -3;
    const gw = ctx.createGain();
    gw.gain.value = cool ? 0.06 : 0.13;
    saw.connect(gw);
    gw.connect(lp);

    sine.start(t); tri.start(t); saw.start(t);
    sine.stop(end + 0.03); tri.stop(end + 0.03); saw.stop(end + 0.03);
  }

  _synthBass(freq, t, dur, gain) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const out = ctx.createGain();
    const end = this._env(out, t, gain, 0.006, 0.14, 0.62, 0.09, t + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 4.2;
    filter.frequency.setValueAtTime(1150, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + Math.max(0.1, Math.min(dur, 0.35)));
    const shaper = ctx.createWaveShaper();
    shaper.curve = this._driveCurve(2.2);
    filter.connect(shaper);
    shaper.connect(out);
    this._connectOut(out, 0);

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, t);
    const sq = ctx.createOscillator();
    sq.type = 'square';
    sq.frequency.setValueAtTime(freq, t);
    sq.detune.value = 5;
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);
    const g1 = ctx.createGain(); g1.gain.value = 0.62;
    const g2 = ctx.createGain(); g2.gain.value = 0.34;
    const g3 = ctx.createGain(); g3.gain.value = 0.55;
    saw.connect(g1); g1.connect(filter);
    sq.connect(g2); g2.connect(filter);
    sub.connect(g3); g3.connect(filter);
    saw.start(t); sq.start(t); sub.start(t);
    saw.stop(end + 0.03); sq.stop(end + 0.03); sub.stop(end + 0.03);
  }

  // ---- 鼓组与音效 -------------------------------------------------------------

  _ride(t, gain, decay = 0.3, pan = 0.2) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const src = ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 7900;
    bp.Q.value = 1.3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(hp); hp.connect(bp); bp.connect(g);
    this._connectOut(g, pan);
    src.start(t, Math.random() * 1.4);
    src.stop(t + decay + 0.04);
  }

  _hihat(t, gain, open = false) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const decay = open ? 0.2 : 0.038;
    const src = ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7600;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 9600;
    bp.Q.value = 1.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.001);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(hp); hp.connect(bp); bp.connect(g);
    this._connectOut(g, 0.16);
    src.start(t, Math.random() * 1.4);
    src.stop(t + decay + 0.03);
  }

  _brushSweep(t, gain, dur) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const src = ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2700;
    bp.Q.value = 0.65;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.055);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g);
    this._connectOut(g, -0.14);
    src.start(t, Math.random() * 1.4);
    src.stop(t + dur + 0.04);
  }

  _snare(t, gain, opts = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const brush = Boolean(opts.brush);
    const src = ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = brush ? 'bandpass' : 'highpass';
    bp.frequency.value = brush ? 1900 : 1500;
    bp.Q.value = brush ? 0.8 : 0.7;
    const g = ctx.createGain();
    const attack = brush ? 0.018 : 0.002;
    const decay = brush ? 0.17 : 0.12;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    src.connect(bp); bp.connect(g);
    this._connectOut(g, brush ? -0.08 : 0.05);
    src.start(t, Math.random() * 1.4);
    src.stop(t + attack + decay + 0.04);

    if (!brush) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(188 * this.ratio, t);
      osc.frequency.exponentialRampToValueAtTime(132 * this.ratio, t + 0.08);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(gain * 0.55, t + 0.002);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(og);
      this._connectOut(og, 0);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  _kick(t, gain, soft = false) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((soft ? 96 : 122) * this.ratio, t);
    osc.frequency.exponentialRampToValueAtTime((soft ? 46 : 42) * this.ratio, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (soft ? 0.24 : 0.28));
    osc.connect(g);
    this._connectOut(g, 0);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  _needleDrop(t) {
    const ctx = this.ctx;
    if (!ctx || !this.session) return;
    const src = ctx.createBufferSource();
    src.buffer = this._crackleBuf;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(g);
    this._connectOut(g, 0.05);
    src.start(t);
    src.stop(t + 0.42);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(64, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.08);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.linearRampToValueAtTime(0.075, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    osc.connect(og);
    this._connectOut(og, 0);
    osc.start(t);
    osc.stop(t + 0.18);
  }
}
