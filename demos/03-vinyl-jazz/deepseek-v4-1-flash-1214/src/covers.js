// 程序化唱片封套与中心标签 —— 全部为内联 SVG，无任何外链图片。
// 视觉语言参考 Blue Note 封套的几何色块、旧铜版纸套色与瑞士编辑排版。

const SERIF = "Georgia, 'Times New Roman', 'Noto Serif SC', 'Songti SC', 'STSong', serif";
const MONO = "'SFMono-Regular', Consolas, 'Liberation Mono', monospace";

let uid = 0;
const nextId = (prefix) => `${prefix}${++uid}`;

const esc = (value) =>
  String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const sin = (deg) => Math.sin((deg * Math.PI) / 180);
const cos = (deg) => Math.cos((deg * Math.PI) / 180);

function wavePath(y, amp, period, phase = 0, x0 = -12, x1 = 412) {
  const steps = 12;
  const dx = (x1 - x0) / steps;
  let d = `M ${x0} ${y + amp * Math.sin(phase)}`;
  for (let i = 0; i < steps; i++) {
    const xm = x0 + dx * (i + 0.5);
    const ym = y + amp * Math.sin(phase + ((i + 0.5) * dx * Math.PI * 2) / period);
    const xn = x0 + dx * (i + 1);
    const yn = y + amp * Math.sin(phase + ((i + 1) * dx * Math.PI * 2) / period);
    d += ` Q ${xm.toFixed(1)} ${(ym * 2 - (y + amp * Math.sin(phase + (i * dx * Math.PI * 2) / period))).toFixed(1)} ${xn.toFixed(1)} ${yn.toFixed(1)}`;
  }
  return d;
}

function coverSwing() {
  const bg = nextId('bg');
  const sun = nextId('sun');
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = i * 15;
    const r1 = 112;
    const r2 = i % 2 === 0 ? 164 : 142;
    return `<line x1="${(270 + cos(a) * r1).toFixed(1)}" y1="${(142 + sin(a) * r1).toFixed(1)}" x2="${(270 + cos(a) * r2).toFixed(1)}" y2="${(142 + sin(a) * r2).toFixed(1)}"/>`;
  }).join('');
  const waves = [
    { y: 250, amp: 13, stroke: '#2a1c12', w: 6.5, phase: 0.3, o: 0.92 },
    { y: 263, amp: 11, stroke: '#a8501f', w: 4, phase: 1.4, o: 0.95 },
    { y: 276, amp: 14, stroke: '#2a1c12', w: 3.2, phase: 2.3, o: 0.7 },
    { y: 289, amp: 9, stroke: '#8b5528', w: 5, phase: 0.9, o: 0.7 },
    { y: 301, amp: 10, stroke: '#f5e6c8', w: 3, phase: 2.8, o: 0.8 }
  ].map((w) => `<path d="${wavePath(w.y, w.amp, 118, w.phase)}" stroke="${w.stroke}" stroke-width="${w.w}" opacity="${w.o}"/>`).join('');

  return `<svg class="cover-svg cover-svg--swing" viewBox="0 0 400 400" role="img" aria-label="摇摆时代唱片封套：琥珀色太阳与摇摆节奏波纹" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="${bg}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f3e2bd"/><stop offset="0.55" stop-color="#e8ce9e"/><stop offset="1" stop-color="#d2ab70"/>
      </linearGradient>
      <radialGradient id="${sun}" cx="0.38" cy="0.34" r="0.8">
        <stop offset="0" stop-color="#efad64"/><stop offset="0.55" stop-color="#d27638"/><stop offset="1" stop-color="#b65425"/>
      </radialGradient>
    </defs>
    <rect width="400" height="400" fill="url(#${bg})"/>
    <g stroke="#b45c28" stroke-width="1.6" opacity="0.55">${rays}</g>
    <circle cx="270" cy="142" r="98" fill="url(#${sun})"/>
    <circle cx="270" cy="142" r="80" fill="none" stroke="#f6e7c8" stroke-width="1.4" opacity="0.5"/>
    <circle cx="270" cy="142" r="50" fill="none" stroke="#2a1c12" stroke-width="1.2" opacity="0.32"/>
    <circle cx="270" cy="142" r="26" fill="#2a1c12"/>
    <circle cx="270" cy="142" r="7" fill="#efd29a"/>
    <g fill="none" stroke-linecap="round">${waves}</g>
    <rect x="11" y="11" width="378" height="378" fill="none" stroke="#2a1c12" stroke-opacity="0.3" stroke-width="1"/>
    <g font-family="${MONO}" fill="#2a1c12">
      <text x="26" y="38" font-size="9.5" letter-spacing="2.2">GROOVE ARCHIVE · 01</text>
      <text x="26" y="53" font-size="8" letter-spacing="1.6" opacity="0.7">VOL. 01 / 33⅓ RPM / MONO</text>
    </g>
    <g font-family="${SERIF}" fill="#7a3d1a">
      <text x="26" y="88" font-size="22" font-weight="700" letter-spacing="2">摇摆时代</text>
    </g>
    <text x="26" y="105" font-family="${SERIF}" font-size="11" font-style="italic" fill="#5d3a20" opacity="0.85">Swing · The Big Band Years</text>
    <text x="22" y="364" font-family="${SERIF}" font-size="72" font-weight="700" letter-spacing="-3" fill="#2a1c12">SWING</text>
    <g font-family="${MONO}" text-anchor="end" fill="#2a1c12">
      <text x="382" y="330" font-size="8.5" letter-spacing="1.3">1920s</text>
      <text x="382" y="342" font-size="8.5" letter-spacing="1.3">—30s</text>
      <text x="382" y="358" font-size="7.2" letter-spacing="1.3" opacity="0.65">SIDE A</text>
    </g>
  </svg>`;
}

function coverBebop() {
  const bg = nextId('bg');
  const dots = Array.from({ length: 28 }, (_, i) => {
    const col = i % 7;
    const row = Math.floor(i / 7);
    return `<circle cx="${306 + col * 11}" cy="${30 + row * 11}" r="2" />`;
  }).join('');
  return `<svg class="cover-svg cover-svg--bebop" viewBox="0 0 400 400" role="img" aria-label="比波普唱片封套：钴蓝底、红与象牙白的几何月食" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="${bg}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#174381"/><stop offset="0.55" stop-color="#0e2d63"/><stop offset="1" stop-color="#071b40"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#${bg})"/>
    <path d="M0 232 L400 176" stroke="#f1e8d6" stroke-opacity="0.14" stroke-width="1"/>
    <path d="M0 250 L400 194" stroke="#f1e8d6" stroke-opacity="0.1" stroke-width="1"/>
    <g fill="#f1e8d6" opacity="0.75">${dots}</g>
    <circle cx="276" cy="148" r="98" fill="#e24934"/>
    <circle cx="249" cy="169" r="98" fill="#0f2e64"/>
    <circle cx="276" cy="148" r="98" fill="none" stroke="#f1e8d6" stroke-width="1.4" opacity="0.7"/>
    <circle cx="322" cy="102" r="14" fill="#f1e8d6"/>
    <circle cx="336" cy="132" r="5" fill="#e24934"/>
    <polyline points="24,122 66,88 82,132 126,98 144,140" fill="none" stroke="#f1e8d6" stroke-width="8" stroke-linejoin="miter"/>
    <polyline points="24,140 66,106 82,150 126,116 144,158" fill="none" stroke="#e24934" stroke-width="2.6" stroke-linejoin="miter"/>
    <rect x="11" y="11" width="378" height="378" fill="none" stroke="#f1e8d6" stroke-opacity="0.28" stroke-width="1"/>
    <g font-family="${MONO}" fill="#f1e8d6">
      <text x="26" y="38" font-size="9.5" letter-spacing="2.2">GROOVE ARCHIVE · 02</text>
      <text x="26" y="53" font-size="8" letter-spacing="1.6" opacity="0.72">1940s / NEW YORK / 78 RPM</text>
    </g>
    <text x="26" y="88" font-family="${SERIF}" font-size="22" font-weight="700" letter-spacing="2" fill="#f3ead9">比波普</text>
    <text x="26" y="105" font-family="${SERIF}" font-size="11" font-style="italic" fill="#f3ead9" opacity="0.78">Bebop · Music for Listening</text>
    <text x="20" y="364" font-family="${SERIF}" font-size="88" font-weight="700" letter-spacing="-4" fill="#f3ead9">BE</text>
    <text x="154" y="364" font-family="${SERIF}" font-size="88" font-weight="700" letter-spacing="-4" fill="#f05a45">BOP</text>
    <g font-family="${MONO}" fill="#f1e8d6" opacity="0.8">
      <text x="26" y="378" font-size="7" letter-spacing="1.5">COBALT / CHROMATIC / FAST</text>
    </g>
  </svg>`;
}

function coverCool() {
  const bg = nextId('bg');
  const lines = [0, 1, 2, 3, 4, 5].map((i) => {
    const y = 226 + i * 11.5;
    return `<path d="${wavePath(y, 5 + (i % 3), 190, i * 0.8 + 0.4, 54, 384)}" stroke="#4f7480" stroke-width="${i === 1 ? 1.8 : 1}" opacity="${0.28 + i * 0.055}"/>`;
  }).join('');
  return `<svg class="cover-svg cover-svg--cool" viewBox="0 0 400 400" role="img" aria-label="冷爵士与硬波普唱片封套：雾蓝底、月轮与细水波纹" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="${bg}" x1="0" y1="0" x2="0.9" y2="1">
        <stop offset="0" stop-color="#eff3ee"/><stop offset="0.55" stop-color="#dfe9e5"/><stop offset="1" stop-color="#c7d9d8"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#${bg})"/>
    <path d="M0 316 C 80 286, 140 310, 210 288 S 330 262, 400 286 L 400 400 L 0 400 Z" fill="#6f919a" opacity="0.2"/>
    <path d="M0 344 C 96 318, 170 340, 250 320 S 350 306, 400 318 L 400 400 L 0 400 Z" fill="#3f6672" opacity="0.18"/>
    <circle cx="294" cy="118" r="58" fill="#f7f3e7" opacity="0.9"/>
    <circle cx="294" cy="118" r="58" fill="none" stroke="#4f7480" stroke-width="1.2" opacity="0.65"/>
    <circle cx="294" cy="118" r="40" fill="none" stroke="#4f7480" stroke-width="0.8" opacity="0.35" stroke-dasharray="2 5"/>
    <circle cx="294" cy="118" r="7" fill="#b88f5c" opacity="0.85"/>
    <line x1="44" y1="24" x2="44" y2="376" stroke="#26454d" stroke-opacity="0.32" stroke-width="1"/>
    <g fill="none" stroke-linecap="round">${lines}</g>
    <rect x="11" y="11" width="378" height="378" fill="none" stroke="#1e373e" stroke-opacity="0.28" stroke-width="1"/>
    <g font-family="${MONO}" fill="#1e373e">
      <text x="60" y="38" font-size="9.5" letter-spacing="2.2">GROOVE ARCHIVE · 03</text>
      <text x="60" y="53" font-size="8" letter-spacing="1.6" opacity="0.7">1950s — 1960s / STEREO</text>
    </g>
    <text x="58" y="142" font-family="${SERIF}" font-size="80" font-style="italic" fill="#1e373e">Cool</text>
    <text x="64" y="188" font-family="${SERIF}" font-size="36" font-style="italic" fill="#4c727c">&amp; Modal</text>
    <text x="60" y="340" font-family="${SERIF}" font-size="21" font-weight="700" letter-spacing="1.5" fill="#1e373e">冷爵士与硬波普</text>
    <g font-family="${MONO}" fill="#1e373e">
      <text x="60" y="360" font-size="8" letter-spacing="1.8" opacity="0.75">MIST / SPACE / MODAL</text>
      <text x="60" y="374" font-size="7.5" letter-spacing="1.4" opacity="0.55">D DORIAN → E♭ DORIAN</text>
    </g>
    <text x="380" y="46" text-anchor="end" font-family="${SERIF}" font-size="30" font-style="italic" fill="#1e373e" opacity="0.5">’59</text>
  </svg>`;
}

function coverFusion() {
  const bg = nextId('bg');
  const planet = nextId('planet');
  const clip = nextId('clip');
  const pips = [308, 316, 330, 338, 352, 360, 368]
    .map((x, i) => `<circle cx="${x}" cy="76" r="${i === 0 || i === 2 || i === 4 ? 3.2 : 2.2}" fill="#e2b36a" opacity="${i === 0 || i === 2 || i === 4 ? 1 : 0.6}"/>`)
    .join('');
  return `<svg class="cover-svg cover-svg--fusion" viewBox="0 0 400 400" role="img" aria-label="融合爵士唱片封套：深茶底、黄铜行星轨道与七拍脉冲" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="${bg}" cx="0.32" cy="0.28" r="0.95">
        <stop offset="0" stop-color="#4a321d"/><stop offset="0.5" stop-color="#261a12"/><stop offset="1" stop-color="#110c08"/>
      </radialGradient>
      <linearGradient id="${planet}" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0" stop-color="#f4c06c"/><stop offset="0.5" stop-color="#d27e3e"/><stop offset="1" stop-color="#9d4426"/>
      </linearGradient>
      <clipPath id="${clip}"><circle cx="222" cy="166" r="86"/></clipPath>
    </defs>
    <rect width="400" height="400" fill="url(#${bg})"/>
    <g transform="rotate(-24 222 166)" fill="none">
      <ellipse cx="222" cy="166" rx="164" ry="48" stroke="#d2a05a" stroke-width="1.4" opacity="0.7"/>
      <ellipse cx="222" cy="166" rx="136" ry="33" stroke="#b76538" stroke-width="1.2" opacity="0.65"/>
      <circle cx="386" cy="166" r="4.5" fill="#f0c276" stroke="none"/>
    </g>
    <circle cx="222" cy="166" r="86" fill="url(#${planet})"/>
    <g clip-path="url(#${clip})" fill="#23150d">
      <rect x="120" y="122" width="210" height="9" opacity="0.62"/>
      <rect x="120" y="145" width="210" height="13" opacity="0.5"/>
      <rect x="120" y="172" width="210" height="6" opacity="0.58"/>
      <rect x="120" y="192" width="210" height="15" opacity="0.45"/>
      <rect x="120" y="220" width="210" height="8" opacity="0.6"/>
    </g>
    <circle cx="222" cy="166" r="86" fill="none" stroke="#f0cf96" stroke-width="1.2" opacity="0.55"/>
    <polyline points="18,300 52,282 76,312 112,274 142,306 178,268 206,302 242,280 270,312 306,272 336,304 382,278" fill="none" stroke="#e5b264" stroke-width="2.4" opacity="0.85" stroke-linejoin="miter"/>
    <polyline points="18,312 52,294 76,324 112,286 142,318 178,280 206,314 242,292 270,324 306,284 336,316 382,290" fill="none" stroke="#c86436" stroke-width="1.2" opacity="0.6" stroke-linejoin="miter"/>
    <g>${pips}</g>
    <text x="378" y="94" text-anchor="end" font-family="${MONO}" font-size="7.5" letter-spacing="1.4" fill="#e2b36a" opacity="0.85">2 + 2 + 3</text>
    <rect x="11" y="11" width="378" height="378" fill="none" stroke="#f0e2cb" stroke-opacity="0.22" stroke-width="1"/>
    <g font-family="${MONO}" fill="#f0e2cb">
      <text x="26" y="38" font-size="9.5" letter-spacing="2.2">GROOVE ARCHIVE · 04</text>
      <text x="26" y="53" font-size="8" letter-spacing="1.6" opacity="0.7">1970s / ELECTRIC JAZZ / 7/8</text>
    </g>
    <text x="26" y="88" font-family="${SERIF}" font-size="22" font-weight="700" letter-spacing="2" fill="#f1e2c8">融合爵士</text>
    <text x="26" y="105" font-family="${SERIF}" font-size="11" font-style="italic" fill="#f1e2c8" opacity="0.78">Fusion · Seven Beats in the City</text>
    <text x="22" y="364" font-family="${SERIF}" font-size="80" font-weight="700" letter-spacing="-2.5" fill="#f3e4cb">FUSION</text>
    <text x="380" y="378" text-anchor="end" font-family="${MONO}" font-size="7" letter-spacing="1.5" fill="#e2b36a" opacity="0.75">RHODES / SYNTH / 1970s</text>
  </svg>`;
}

export function coverSVG(era) {
  switch (era.id) {
    case 'swing': return coverSwing();
    case 'bebop': return coverBebop();
    case 'cool': return coverCool();
    case 'fusion': return coverFusion();
    default: return coverSwing();
  }
}

// ---------------------------------------------------------------------------
// 唱片中心圆标（随转盘旋转）
// ---------------------------------------------------------------------------

const LABEL_PALETTE = {
  swing: { bg: '#f0d7a3', ring: '#b45324', ring2: '#7a3d1a', fg: '#2a1c12', motif: '#c16a2e' },
  bebop: { bg: '#10316b', ring: '#dc4733', ring2: '#f1e8d6', fg: '#f5ecdc', motif: '#dc4733' },
  cool: { bg: '#e8efec', ring: '#5f818b', ring2: '#2d4c54', fg: '#1d373e', motif: '#7ea0a8' },
  fusion: { bg: '#221710', ring: '#cf9b50', ring2: '#f0dfc4', fg: '#f2e3ca', motif: '#cf9b50' }
};

function labelMotif(eraId, p) {
  if (eraId === 'swing') {
    const rays = Array.from({ length: 16 }, (_, i) => {
      const a = i * 22.5;
      return `<line x1="${(cos(a) * 38).toFixed(1)}" y1="${(sin(a) * 38).toFixed(1)}" x2="${(cos(a) * 64).toFixed(1)}" y2="${(sin(a) * 64).toFixed(1)}"/>`;
    }).join('');
    return `<g stroke="${p.motif}" stroke-width="1.2" opacity="0.34">${rays}</g>
      <circle r="59" fill="none" stroke="${p.motif}" stroke-width="1" stroke-dasharray="1.5 4" opacity="0.7"/>`;
  }
  if (eraId === 'bebop') {
    return `<polygon points="-72,-72 -4,-72 -72,-4" fill="${p.motif}"/>
      <polygon points="72,72 4,72 72,4" fill="${p.motif}"/>
      <circle r="59" fill="none" stroke="${p.ring2}" stroke-width="0.9" opacity="0.5"/>
      <circle cx="-50" cy="26" r="3" fill="${p.motif}"/>
      <circle cx="50" cy="-26" r="3" fill="${p.motif}"/>`;
  }
  if (eraId === 'cool') {
    return `<g fill="none" stroke="${p.motif}" stroke-width="1.2" opacity="0.55" stroke-linecap="round">
        <path d="M -38 -55 Q -24 -60 -10 -55 T 18 -55 T 38 -55"/>
        <path d="M -38 55 Q -24 60 -10 55 T 18 55 T 38 55"/>
        <path d="M -46 47 Q -32 52 -18 47 T 10 47 T 38 47" opacity="0.5"/>
      </g>
      <circle r="59" fill="none" stroke="${p.motif}" stroke-width="0.9" opacity="0.5"/>`;
  }
  return `<g fill="none" stroke="${p.motif}" opacity="0.42">
      <ellipse rx="62" ry="22" transform="rotate(-24)"/>
      <ellipse rx="48" ry="14" transform="rotate(-24)" opacity="0.75"/>
      <circle r="59" stroke-dasharray="1.5 4"/>
    </g>`;
}

export function labelSVG(era, track, rpmLabel = '33⅓') {
  const p = LABEL_PALETTE[era.id] || LABEL_PALETTE.swing;
  const clip = nextId('lclip');
  const titleSize = track.title.length >= 5 ? 11.4 : 12.6;
  const enTitle = track.en.length > 22 ? `${track.en.slice(0, 21)}…` : track.en;
  return `<svg class="label-svg" viewBox="-80 -80 160 160" aria-hidden="true" focusable="false">
    <defs><clipPath id="${clip}"><circle r="65"/></clipPath></defs>
    <circle r="70" fill="${p.bg}" stroke="${p.ring}" stroke-width="4"/>
    <circle r="66.6" fill="none" stroke="${p.ring2}" stroke-opacity="0.35" stroke-width="0.8"/>
    <g clip-path="url(#${clip})">${labelMotif(era.id, p)}</g>
    <g text-anchor="middle" font-family="${MONO}" fill="${p.fg}">
      <text y="-45" font-size="4.5" letter-spacing="1.1" opacity="0.82">GROOVE ARCHIVE</text>
      <text y="14.5" font-size="5.6" opacity="0.9">${esc(track.year)} · ${esc(rpmLabel)} RPM</text>
      <text y="30" font-size="6.5" font-weight="700" letter-spacing="0.7">SIDE A · ${esc(track.id)}</text>
      <text y="42" font-size="4.5" letter-spacing="1.1" opacity="0.72">${esc(era.en.toUpperCase())}</text>
    </g>
    <g text-anchor="middle" font-family="${SERIF}" fill="${p.fg}">
      <text y="-22" font-size="${titleSize}" font-weight="700" letter-spacing="0.4">${esc(track.title)}</text>
      <text y="-10.5" font-size="6.1" font-style="italic" opacity="0.84">${esc(enTitle)}</text>
      <text y="4" font-size="5.2" opacity="0.92">${esc(track.modeShort)}</text>
    </g>
    <line x1="-24" y1="20.5" x2="24" y2="20.5" stroke="${p.fg}" stroke-opacity="0.35" stroke-width="0.7"/>
  </svg>`;
}
