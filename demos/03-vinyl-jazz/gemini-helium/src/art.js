/**
 * 程序化复古爵士唱片封套（Blue Note / Swiss Editorial 风格）与节奏图谱 SVG 生成器
 * 零外部图片、纯矢量图形。
 */

export function buildSleeveSVG(era) {
  switch (era.id) {
    case 'swing':
      return `
        <svg class="sleeve-svg" viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.eraName}唱片封套">
          <rect width="360" height="360" fill="#e9d8ba"/>
          <rect x="0" y="218" width="360" height="142" fill="#8f3b26"/>
          <rect x="0" y="218" width="360" height="4" fill="#b8681f"/>
          <!-- Art Deco ballroom rays -->
          <g fill="#b8681f" opacity="0.22">
            <polygon points="180,218 40,0 92,0"/>
            <polygon points="180,218 148,0 212,0"/>
            <polygon points="180,218 268,0 320,0"/>
            <polygon points="180,218 0,72 0,132"/>
            <polygon points="180,218 360,72 360,132"/>
          </g>
          <!-- Stylized brass bell & arcs -->
          <circle cx="242" cy="146" r="78" fill="#1e1812"/>
          <circle cx="242" cy="146" r="56" fill="#b8681f"/>
          <circle cx="242" cy="146" r="24" fill="#e9d8ba"/>
          <rect x="28" y="138" width="150" height="14" fill="#1e1812"/>
          <rect x="28" y="160" width="108" height="8" fill="#b8681f"/>
          <!-- Typographic header -->
          <text x="26" y="42" font-family="SFMono-Regular,Consolas,monospace" font-size="11" letter-spacing="2.2" fill="#1e1812">SAVOY ARCHIVE · ${era.catalog}</text>
          <text x="26" y="76" font-family="Georgia,Noto Serif SC,Songti SC,serif" font-size="30" font-weight="700" fill="#1e1812">SWING</text>
          <text x="26" y="102" font-family="Georgia,Noto Serif SC,Songti SC,serif" font-size="16" fill="#5e5041">哈林摇摆之夜 · 1934</text>
          <!-- Bottom band -->
          <text x="26" y="264" font-family="Georgia,Times New Roman,serif" font-size="22" font-weight="700" fill="#f4ebdb">${era.trackEnglish}</text>
          <text x="26" y="290" font-family="SFMono-Regular,Consolas,monospace" font-size="10.5" letter-spacing="1.6" fill="#f0d9b8">${era.bandName}</text>
          <line x1="26" y1="308" x2="334" y2="308" stroke="#f0d9b8" stroke-opacity="0.4" stroke-width="1"/>
          <text x="26" y="330" font-family="SFMono-Regular,Consolas,monospace" font-size="9.5" letter-spacing="1.4" fill="#f4ebdb">B♭ MAJOR · 124 BPM · MONO 10&quot;</text>
        </svg>`;

    case 'bebop':
      return `
        <svg class="sleeve-svg" viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.eraName}唱片封套">
          <rect width="360" height="360" fill="#11161f"/>
          <!-- Iconic Blue Note vertical bars / Reid Miles asymmetry -->
          <rect x="0" y="0" width="214" height="360" fill="#2554a6"/>
          <rect x="214" y="0" width="16" height="360" fill="#c83b2b"/>
          <g fill="#ece4d6" opacity="0.92">
            <rect x="26" y="156" width="14" height="170"/>
            <rect x="52" y="196" width="14" height="130"/>
            <rect x="78" y="132" width="14" height="194"/>
            <rect x="104" y="218" width="14" height="108"/>
            <rect x="130" y="168" width="14" height="158"/>
            <rect x="156" y="146" width="14" height="180"/>
            <rect x="182" y="204" width="14" height="122"/>
          </g>
          <!-- High contrast accent dots -->
          <circle cx="294" cy="112" r="46" fill="#c83b2b"/>
          <circle cx="294" cy="112" r="17" fill="#11161f"/>
          <line x1="252" y1="210" x2="338" y2="210" stroke="#ece4d6" stroke-width="1.5"/>
          <line x1="252" y1="226" x2="316" y2="226" stroke="#4a7ee0" stroke-width="1.5"/>
          <!-- Swiss typography -->
          <text x="26" y="42" font-family="SFMono-Regular,Consolas,monospace" font-size="10.5" letter-spacing="2" fill="#dce7f8">${era.labelBrand} · ${era.catalog}</text>
          <text x="24" y="92" font-family="Georgia,Times New Roman,serif" font-size="40" font-weight="700" letter-spacing="-1" fill="#f7f2e8">BEBOP</text>
          <text x="26" y="114" font-family="Georgia,Noto Serif SC,Songti SC,serif" font-size="13.5" fill="#dce7f8">五十二街疾驰 · 1947</text>
          <text x="252" y="268" font-family="Georgia,Times New Roman,serif" font-size="18" font-weight="700" fill="#ece4d6">52nd St.</text>
          <text x="252" y="290" font-family="Georgia,Times New Roman,serif" font-size="18" fill="#ece4d6">Dash</text>
          <text x="252" y="328" font-family="SFMono-Regular,Consolas,monospace" font-size="9.5" letter-spacing="1.2" fill="#a6aeb8">198 BPM · MONO</text>
        </svg>`;

    case 'modal':
      return `
        <svg class="sleeve-svg" viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.eraName}唱片封套">
          <rect width="360" height="360" fill="#e6ebea"/>
          <!-- Calm expansive negative space + mist blue horizon -->
          <rect x="28" y="28" width="304" height="304" fill="none" stroke="#3d6d8c" stroke-opacity="0.32" stroke-width="1"/>
          <rect x="44" y="176" width="272" height="122" fill="#3d6d8c" opacity="0.16"/>
          <rect x="44" y="218" width="272" height="58" fill="#3d6d8c" opacity="0.28"/>
          <rect x="44" y="254" width="272" height="22" fill="#2b4e66" opacity="0.78"/>
          <!-- Delicate concentric quiet moon/ripple -->
          <circle cx="242" cy="138" r="54" fill="none" stroke="#3d6d8c" stroke-width="1.2" opacity="0.65"/>
          <circle cx="242" cy="138" r="36" fill="none" stroke="#9f7944" stroke-width="1" opacity="0.6"/>
          <circle cx="242" cy="138" r="12" fill="#3d6d8c"/>
          <!-- Quiet horizontal rain hairlines -->
          <line x1="68" y1="164" x2="68" y2="288" stroke="#182128" stroke-opacity="0.22" stroke-width="0.9"/>
          <line x1="88" y1="184" x2="88" y2="274" stroke="#182128" stroke-opacity="0.18" stroke-width="0.9"/>
          <line x1="124" y1="158" x2="124" y2="296" stroke="#182128" stroke-opacity="0.14" stroke-width="0.9"/>
          <!-- Minimalist typography -->
          <text x="44" y="64" font-family="SFMono-Regular,Consolas,monospace" font-size="10" letter-spacing="2.2" fill="#53626c">${era.labelBrand} · ${era.catalog}</text>
          <text x="44" y="106" font-family="Georgia,Times New Roman,serif" font-size="31" font-weight="400" letter-spacing="1.5" fill="#182128">Modal</text>
          <text x="44" y="132" font-family="Georgia,Noto Serif SC,Songti SC,serif" font-size="14" fill="#3d6d8c">雨落哈肯萨克 · 1959</text>
          <text x="44" y="318" font-family="SFMono-Regular,Consolas,monospace" font-size="9.5" letter-spacing="1.4" fill="#53626c">D DORIAN · 96 BPM · RVG STEREO</text>
        </svg>`;

    case 'fusion':
      return `
        <svg class="sleeve-svg" viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${era.eraName}唱片封套">
          <rect width="360" height="360" fill="#1a1411"/>
          <!-- Warm espresso roast + brass circuit wave -->
          <rect x="0" y="0" width="360" height="360" fill="url(#fusion-bg-${era.id})"/>
          <defs>
            <linearGradient id="fusion-bg-${era.id}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#2a1d17"/>
              <stop offset="55%" stop-color="#1a1411"/>
              <stop offset="100%" stop-color="#3a2315"/>
            </linearGradient>
          </defs>
          <!-- Overlapping brass & burnt copper discs -->
          <circle cx="180" cy="186" r="118" fill="none" stroke="#c5933c" stroke-width="1.2" opacity="0.35"/>
          <circle cx="180" cy="186" r="96" fill="none" stroke="#a84a28" stroke-width="2" opacity="0.65"/>
          <circle cx="180" cy="186" r="72" fill="#a84a28" opacity="0.24"/>
          <!-- Stylized analog oscilloscope waveform across cover -->
          <path d="M 22,192 C 58,192 64,126 92,126 C 120,126 124,250 154,250 C 184,250 186,108 218,108 C 250,108 250,236 280,236 C 306,236 312,172 338,172"
                fill="none" stroke="#c5933c" stroke-width="3.2" stroke-linecap="round"/>
          <path d="M 22,202 C 62,202 74,148 102,148 C 130,148 134,242 164,242 C 194,242 198,128 228,128 C 258,128 260,224 288,224 C 312,224 318,186 338,186"
                fill="none" stroke="#ece1cf" stroke-width="1" opacity="0.45"/>
          <!-- 7/4 bar markers -->
          <g fill="#c5933c">
            <rect x="26" y="294" width="22" height="6"/>
            <rect x="54" y="294" width="22" height="6" opacity="0.45"/>
            <rect x="82" y="294" width="22" height="6"/>
            <rect x="110" y="294" width="22" height="6" opacity="0.45"/>
            <rect x="138" y="294" width="22" height="6"/>
            <rect x="166" y="294" width="22" height="6" opacity="0.45"/>
            <rect x="194" y="294" width="22" height="6" opacity="0.45"/>
          </g>
          <text x="26" y="42" font-family="SFMono-Regular,Consolas,monospace" font-size="10.5" letter-spacing="2" fill="#c5933c">${era.labelBrand} · ${era.catalog}</text>
          <text x="26" y="84" font-family="Georgia,Times New Roman,serif" font-size="33" font-weight="700" letter-spacing="1" fill="#ece1cf">FUSION</text>
          <text x="26" y="108" font-family="Georgia,Noto Serif SC,Songti SC,serif" font-size="14" fill="#c5933c">赤铜电路 · 1973</text>
          <text x="26" y="330" font-family="SFMono-Regular,Consolas,monospace" font-size="9.5" letter-spacing="1.4" fill="#ad9d8c">7/4 METER · E MINOR · 118 BPM · STEREO</text>
        </svg>`;
    default:
      return '';
  }
}

/**
 * 构建每章底部的节奏网格内联 SVG 图解（Ride / Accent / Bass 三行）
 */
export function buildRhythmDiagramSVG(era) {
  const { steps, ride, accent, bass } = era.rhythmSpec;
  const w = 520;
  const h = 112;
  const labelW = 72;
  const padR = 16;
  const cellW = (w - labelW - padR) / steps;

  const rows = [
    { label: 'RIDE / HAT', data: ride, color: era.accent, y: 26 },
    { label: 'SNARE ACC.', data: accent, color: era.accentSecondary, y: 56 },
    { label: 'BASS PULSE', data: bass, color: era.chapterInk, y: 86 },
  ];

  let cells = '';
  for (let i = 0; i < steps; i++) {
    const x = labelW + i * cellW + cellW / 2;
    const isStrong = era.id === 'fusion' ? (i === 0 || i === 4 || i === 8) : (i % 3 === 0);
    cells += `<line x1="${x}" y1="12" x2="${x}" y2="98" stroke="${era.chapterRule}" stroke-width="${isStrong ? 1.2 : 0.7}" ${isStrong ? '' : 'stroke-dasharray="2 3"'}/>`;
  }

  for (const r of rows) {
    cells += `<text x="0" y="${r.y + 4}" font-family="SFMono-Regular,Consolas,monospace" font-size="9.5" fill="${era.chapterMuted}">${r.label}</text>`;
    for (let i = 0; i < steps; i++) {
      const cx = labelW + i * cellW + cellW / 2;
      const active = r.data[i] === 1;
      if (active) {
        cells += `<circle cx="${cx}" cy="${r.y}" r="${r.label === 'BASS PULSE' ? 5.6 : 4.8}" fill="${r.color}"/>`;
      } else {
        cells += `<circle cx="${cx}" cy="${r.y}" r="2.2" fill="none" stroke="${era.chapterMuted}" stroke-opacity="0.38" stroke-width="1"/>`;
      }
    }
  }

  return `
    <svg class="rhythm-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${era.rhythmSpec.title}">
      ${cells}
    </svg>`;
}
