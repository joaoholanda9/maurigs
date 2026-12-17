// Shared classic botanical parchment, double thin gold border, filigree & watermark generator
// Produces crisp vector SVG markup usable in React preview, PNG Canvas export, and PDF export.

function buildBotanicalCornerGroup(transform: string): string {
  return `
    <g transform="${transform}">
      <!-- Corner Scroll Vine -->
      <path
        d="M 14,196 C 16,130 34,76 74,44 C 102,22 146,16 196,14"
        fill="none"
        stroke="#b8860b"
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <path
        d="M 24,158 C 30,112 52,72 88,48 C 112,32 138,26 164,24"
        fill="none"
        stroke="#1b4332"
        stroke-width="1.6"
        stroke-linecap="round"
        opacity="0.85"
      />
      <!-- Fine Inner Corner Flourish -->
      <path
        d="M 48,128 C 44,96 58,72 82,58 C 98,48 118,46 134,48"
        fill="none"
        stroke="#c59b27"
        stroke-width="1.2"
        stroke-linecap="round"
      />

      <!-- Forest Green Botanical Leaves -->
      <path d="M 38,38 C 58,28 84,32 96,46 C 78,56 54,52 38,38 Z" fill="#1b4332" opacity="0.92" />
      <path d="M 38,38 C 28,58 32,84 46,96 C 56,78 52,54 38,38 Z" fill="#1b4332" opacity="0.92" />
      <path d="M 88,44 C 108,30 132,26 148,36 C 132,48 108,52 88,44 Z" fill="#2d6a4f" opacity="0.88" />
      <path d="M 44,88 C 30,108 26,132 36,148 C 48,132 52,108 44,88 Z" fill="#2d6a4f" opacity="0.88" />
      <path d="M 134,26 C 152,16 172,16 184,22 C 170,32 150,34 134,26 Z" fill="#1b4332" opacity="0.85" />
      <path d="M 26,134 C 16,152 16,172 22,184 C 32,170 34,150 26,134 Z" fill="#1b4332" opacity="0.85" />

      <!-- Aged Gold Accent Leaves & Buds -->
      <path d="M 62,62 C 78,52 98,54 108,64 C 94,74 74,72 62,62 Z" fill="#c59b27" opacity="0.85" />
      <path d="M 62,62 C 52,78 54,98 64,108 C 74,94 72,74 62,62 Z" fill="#c59b27" opacity="0.85" />
      <path d="M 110,36 C 122,26 138,24 146,28 C 136,36 122,40 110,36 Z" fill="#b8860b" opacity="0.8" />
      <path d="M 36,110 C 26,122 24,138 28,146 C 36,136 40,122 36,110 Z" fill="#b8860b" opacity="0.8" />

      <!-- Central Corner Rosette Accent -->
      <circle cx="38" cy="38" r="6" fill="#b8860b" />
      <circle cx="38" cy="38" r="2.6" fill="#faf6ec" />
      <circle cx="76" cy="40" r="2.5" fill="#d4af37" />
      <circle cx="40" cy="76" r="2.5" fill="#d4af37" />
      <circle cx="122" cy="24" r="2.2" fill="#d4af37" />
      <circle cx="24" cy="122" r="2.2" fill="#d4af37" />
    </g>
  `;
}

function buildWatermarkInnerGroup(): string {
  return `
    <!-- Delicate Watermark Filigree Halo -->
    <circle cx="320" cy="300" r="275" fill="none" stroke="#1b4332" stroke-width="2" stroke-dasharray="10 8" />
    <circle cx="320" cy="300" r="252" fill="none" stroke="#9a721c" stroke-width="1.4" />

    <!-- Left & Right Botanical Watermark Sprigs -->
    <g fill="none" stroke="#1b4332" stroke-width="2.4" stroke-linecap="round">
      <path d="M 20,390 C 90,330 150,290 250,285" />
      <path d="M 620,390 C 550,330 490,290 390,285" />
      <path d="M 140,560 C 230,535 410,535 500,560" />
    </g>
    <g fill="#1b4332">
      <path d="M 60,358 C 80,332 105,324 124,332 C 106,352 82,362 60,358 Z" />
      <path d="M 105,332 C 118,306 140,295 160,300 C 145,322 124,332 105,332 Z" />
      <path d="M 580,358 C 560,332 535,324 516,332 C 534,352 558,362 580,358 Z" />
      <path d="M 535,332 C 522,306 500,295 480,300 C 495,322 516,332 535,332 Z" />
    </g>

    <!-- Watermark Perched Songbird Silhouette (Center) -->
    <path
      d="M 170,365 L 440,385"
      fill="none"
      stroke="#1b4332"
      stroke-width="6"
      stroke-linecap="round"
    />
    <path
      fill="#1b4332"
      d="M 312,155
         C 342,152 365,165 378,182
         L 424,178
         L 384,201
         L 414,215
         L 372,217
         C 356,248 364,288 360,330
         C 342,352 300,356 268,335
         L 182,382
         L 165,360
         L 244,300
         C 232,250 258,185 312,155
         Z"
    />
    <g fill="none" stroke="#9a721c" stroke-width="5" stroke-linecap="round">
      <path d="M 442,170 A 38,38 0 0,1 442,222" />
      <path d="M 466,152 A 64,64 0 0,1 466,240" />
    </g>
  `;
}

export function buildBotanicalCornerDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 210" width="210" height="210">${buildBotanicalCornerGroup('translate(0,0)')}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildCertificateWatermarkDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 600" width="640" height="600"><g opacity="0.08">${buildWatermarkInnerGroup()}</g></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildCertificateBackdropSvgString(
  width = 1600,
  height = 1130,
  includeWatermark = true,
  backgroundColor?: string
): string {
  const padOuter = 34;
  const padInner = 46;
  const wmScale = 1.2;
  const wmX = width / 2 - 320 * wmScale;
  const wmY = height / 2 - 300 * wmScale;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <radialGradient id="parchmentGlow" cx="50%" cy="46%" r="65%">
      <stop offset="0%" stop-color="#fdfaf2" />
      <stop offset="68%" stop-color="#f8f3e4" />
      <stop offset="100%" stop-color="#efe6cf" />
    </radialGradient>
    <filter id="paperGrain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="7" result="noise" />
      <feColorMatrix type="saturate" values="0" in="noise" result="grayNoise" />
      <feComponentTransfer in="grayNoise" result="softNoise">
        <feFuncA type="table" tableValues="0 0.045" />
      </feComponentTransfer>
    </filter>
  </defs>

  <!-- Textured Off-White Parchment Paper Base -->
  <rect x="0" y="0" width="${width}" height="${height}" fill="${backgroundColor ?? 'url(#parchmentGlow)'}" />
  <rect x="0" y="0" width="${width}" height="${height}" fill="#8b6f47" filter="url(#paperGrain)" opacity="${backgroundColor ? '0.18' : '0.35'}" />

  ${
    includeWatermark
      ? `<!-- Subtle Centered Watermark: Songbird, Foliage & Filigree -->
  <g opacity="0.08" transform="translate(${wmX}, ${wmY}) scale(${wmScale})">
    ${buildWatermarkInnerGroup()}
  </g>`
      : ''
  }

  <!-- Subtle Horizontal Filigree Dividers (Top & Bottom Frame Accent) -->
  <g fill="none" stroke="#c59b27" stroke-width="1.3" opacity="0.55">
    <path d="M 270,46 L ${width - 270},46" />
    <path d="M 270,${height - 46} L ${width - 270},${height - 46}" />
  </g>

  <!-- Thin Double Gold Border Frame -->
  <rect
    x="${padOuter}"
    y="${padOuter}"
    width="${width - padOuter * 2}"
    height="${height - padOuter * 2}"
    rx="10"
    fill="none"
    stroke="#b8860b"
    stroke-width="2.4"
  />
  <rect
    x="${padInner}"
    y="${padInner}"
    width="${width - padInner * 2}"
    height="${height - padInner * 2}"
    rx="6"
    fill="none"
    stroke="#d4af37"
    stroke-width="1.2"
  />

  <!-- Four Botanical Forest-Green & Aged-Gold Corner Ornaments -->
  ${buildBotanicalCornerGroup(`translate(${padOuter - 4}, ${padOuter - 4})`)}
  ${buildBotanicalCornerGroup(`translate(${width - padOuter + 4}, ${padOuter - 4}) scale(-1, 1)`)}
  ${buildBotanicalCornerGroup(`translate(${padOuter - 4}, ${height - padOuter + 4}) scale(1, -1)`)}
  ${buildBotanicalCornerGroup(`translate(${width - padOuter + 4}, ${height - padOuter + 4}) scale(-1, -1)`)}
</svg>`;
}

export function buildCertificateBackdropDataUrl(
  width = 1600,
  height = 1130,
  includeWatermark = true,
  backgroundColor?: string
): string {
  const svg = buildCertificateBackdropSvgString(
    width,
    height,
    includeWatermark,
    backgroundColor
  );
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildGoldLuxuryCornerGroup(transform: string): string {
  return `
    <g transform="${transform}">
      <!-- Outer Gold Corner Vine & Scroll -->
      <path
        d="M 10,185 C 12,115 30,66 68,36 C 98,14 142,10 185,10"
        fill="none"
        stroke="url(#goldLeafGrad)"
        stroke-width="2.2"
        stroke-linecap="round"
      />
      <path
        d="M 24,150 C 28,104 46,66 80,44 C 106,27 132,22 158,20"
        fill="none"
        stroke="#e8ca74"
        stroke-width="1.35"
        stroke-linecap="round"
        opacity="0.9"
      />
      <!-- Inner Delicate Filigree Curl -->
      <path
        d="M 40,94 C 36,68 48,48 72,38 C 88,31 104,35 106,46 C 108,54 98,60 90,55"
        fill="none"
        stroke="#f3d98b"
        stroke-width="1.3"
        stroke-linecap="round"
      />
      <path
        d="M 94,40 C 68,36 48,48 38,72 C 31,88 35,104 46,106 C 54,108 60,98 55,90"
        fill="none"
        stroke="#f3d98b"
        stroke-width="1.3"
        stroke-linecap="round"
      />

      <!-- Horizontal Gold Laurel Leaves -->
      <path d="M 60,28 C 74,17 92,16 105,23 C 91,31 74,33 60,28 Z" fill="url(#goldLeafGrad)" />
      <path d="M 88,24 C 102,13 120,13 133,20 C 119,28 102,29 88,24 Z" fill="url(#goldLeafGrad)" />
      <path d="M 116,20 C 130,10 148,10 160,16 C 146,24 130,25 116,20 Z" fill="url(#goldLeafGrad)" />
      <path d="M 144,17 C 156,8 172,8 184,14 C 170,21 156,22 144,17 Z" fill="url(#goldLeafGrad)" />
      <path d="M 76,34 C 92,38 108,36 120,29 C 106,25 90,26 76,34 Z" fill="#c79b38" opacity="0.9" />
      <path d="M 106,30 C 122,34 138,32 148,25 C 134,21 120,22 106,30 Z" fill="#c79b38" opacity="0.9" />

      <!-- Vertical Gold Laurel Leaves -->
      <path d="M 28,60 C 17,74 16,92 23,105 C 31,91 33,74 28,60 Z" fill="url(#goldLeafGrad)" />
      <path d="M 24,88 C 13,102 13,120 20,133 C 28,119 29,102 24,88 Z" fill="url(#goldLeafGrad)" />
      <path d="M 20,116 C 10,130 10,148 16,160 C 24,146 25,130 20,116 Z" fill="url(#goldLeafGrad)" />
      <path d="M 17,144 C 8,156 8,172 14,184 C 21,170 22,156 17,144 Z" fill="url(#goldLeafGrad)" />
      <path d="M 34,76 C 38,92 36,108 29,120 C 25,106 26,90 34,76 Z" fill="#c79b38" opacity="0.9" />
      <path d="M 30,106 C 34,122 32,138 25,148 C 21,134 22,120 30,106 Z" fill="#c79b38" opacity="0.9" />

      <!-- Corner Rosette Node -->
      <circle cx="30" cy="30" r="5" fill="#d9b252" />
      <circle cx="30" cy="30" r="2.1" fill="#131820" />
      <circle cx="52" cy="22" r="2" fill="#f3d98b" />
      <circle cx="22" cy="52" r="2" fill="#f3d98b" />
    </g>
  `;
}

export function buildDarkGoldLuxuryBackdropDataUrl(
  width = 1200,
  height = 896
): string {
  const outerPad = 24;
  const innerPad = 33;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <radialGradient id="obsidianBg" cx="50%" cy="46%" r="70%">
      <stop offset="0%" stop-color="#1b222c" />
      <stop offset="56%" stop-color="#11161d" />
      <stop offset="100%" stop-color="#080b0f" />
    </radialGradient>
    <linearGradient id="goldFrameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f2d584" />
      <stop offset="32%" stop-color="#b98d32" />
      <stop offset="68%" stop-color="#f5df9c" />
      <stop offset="100%" stop-color="#a67a22" />
    </linearGradient>
    <linearGradient id="goldLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f6df98" />
      <stop offset="55%" stop-color="#d4aa49" />
      <stop offset="100%" stop-color="#9e7420" />
    </linearGradient>
    <radialGradient id="topAura" cx="50%" cy="13%" r="30%">
      <stop offset="0%" stop-color="#d4af37" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#d4af37" stop-opacity="0" />
    </radialGradient>
  </defs>

  <rect x="0" y="0" width="${width}" height="${height}" fill="url(#obsidianBg)" />
  <rect x="0" y="0" width="${width}" height="${height}" fill="url(#topAura)" />

  <!-- Outer & Inner Metallic Gold Frame Borders -->
  <rect
    x="${outerPad}"
    y="${outerPad}"
    width="${width - outerPad * 2}"
    height="${height - outerPad * 2}"
    rx="4"
    fill="none"
    stroke="url(#goldFrameGrad)"
    stroke-width="2.2"
  />
  <rect
    x="${innerPad}"
    y="${innerPad}"
    width="${width - innerPad * 2}"
    height="${height - innerPad * 2}"
    rx="2"
    fill="none"
    stroke="#e2bf63"
    stroke-width="1.1"
    opacity="0.88"
  />

  <!-- Four Corner Gold Botanical Laurel & Filigree Ornaments -->
  ${buildGoldLuxuryCornerGroup(`translate(${outerPad + 6}, ${outerPad + 6})`)}
  ${buildGoldLuxuryCornerGroup(`translate(${width - outerPad - 6}, ${outerPad + 6}) scale(-1, 1)`)}
  ${buildGoldLuxuryCornerGroup(`translate(${outerPad + 6}, ${height - outerPad - 6}) scale(1, -1)`)}
  ${buildGoldLuxuryCornerGroup(`translate(${width - outerPad - 6}, ${height - outerPad - 6}) scale(-1, -1)`)}
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildGoldLuxuryFrameOverlayDataUrl(
  width = 1200,
  height = 896
): string {
  const outerPad = 24;
  const innerPad = 33;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="goldFrameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f2d584" />
      <stop offset="32%" stop-color="#b98d32" />
      <stop offset="68%" stop-color="#f5df9c" />
      <stop offset="100%" stop-color="#a67a22" />
    </linearGradient>
    <linearGradient id="goldLeafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f6df98" />
      <stop offset="55%" stop-color="#d4aa49" />
      <stop offset="100%" stop-color="#9e7420" />
    </linearGradient>
  </defs>

  <!-- Outer & Inner Metallic Gold Frame Borders -->
  <rect
    x="${outerPad}"
    y="${outerPad}"
    width="${width - outerPad * 2}"
    height="${height - outerPad * 2}"
    rx="4"
    fill="none"
    stroke="url(#goldFrameGrad)"
    stroke-width="2.2"
  />
  <rect
    x="${innerPad}"
    y="${innerPad}"
    width="${width - innerPad * 2}"
    height="${height - innerPad * 2}"
    rx="2"
    fill="none"
    stroke="#e2bf63"
    stroke-width="1.1"
    opacity="0.9"
  />

  <!-- Four Corner Gold Botanical Laurel & Filigree Ornaments -->
  ${buildGoldLuxuryCornerGroup(`translate(${outerPad + 6}, ${outerPad + 6})`)}
  ${buildGoldLuxuryCornerGroup(`translate(${width - outerPad - 6}, ${outerPad + 6}) scale(-1, 1)`)}
  ${buildGoldLuxuryCornerGroup(`translate(${outerPad + 6}, ${height - outerPad - 6}) scale(1, -1)`)}
  ${buildGoldLuxuryCornerGroup(`translate(${width - outerPad - 6}, ${height - outerPad - 6}) scale(-1, -1)`)}
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildDarkGoldMetricsCornerDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <g fill="none" stroke="#e2bf63" stroke-linecap="round">
    <path d="M 6,46 C 6,22 18,8 46,6" stroke-width="1.5" opacity="0.92" />
    <path d="M 10,34 C 12,18 22,12 34,10" stroke-width="1.1" opacity="0.8" />
    <path d="M 18,40 C 16,28 22,20 32,20 C 38,20 42,24 40,29 C 38,33 32,32 31,28" stroke-width="1.15" opacity="0.88" />
    <path d="M 40,18 C 28,16 20,22 20,32 C 20,38 24,42 29,40 C 33,38 32,32 28,31" stroke-width="1.15" opacity="0.88" />
  </g>
  <circle cx="13" cy="13" r="2.2" fill="#f3d889" />
  <circle cx="24" cy="11" r="1.4" fill="#d9b252" />
  <circle cx="11" cy="24" r="1.4" fill="#d9b252" />
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildDarkGoldSealDataUrl(): string {
  // Scalloped metallic gold rosette seal with black satin ribbons & gold edge trim
  const cx = 100;
  const cy = 92;
  const teeth = 24;
  const outerR = 72;
  const innerR = 64;
  const points: string[] = [];
  for (let i = 0; i < teeth * 2; i++) {
    const angle = (Math.PI * i) / teeth - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = (cx + Math.cos(angle) * r).toFixed(2);
    const y = (cy + Math.sin(angle) * r).toFixed(2);
    points.push(`${x},${y}`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 228" width="200" height="228">
  <defs>
    <linearGradient id="blackRibbonL" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#222834" />
      <stop offset="50%" stop-color="#11141a" />
      <stop offset="100%" stop-color="#07090d" />
    </linearGradient>
    <linearGradient id="blackRibbonR" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#282f3c" />
      <stop offset="55%" stop-color="#12161d" />
      <stop offset="100%" stop-color="#07090d" />
    </linearGradient>
    <radialGradient id="sealGoldDisc" cx="38%" cy="34%" r="68%">
      <stop offset="0%" stop-color="#fff0b3" />
      <stop offset="38%" stop-color="#e3bc5b" />
      <stop offset="78%" stop-color="#b88827" />
      <stop offset="100%" stop-color="#8c6314" />
    </radialGradient>
    <linearGradient id="sealRim" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#faeaad" />
      <stop offset="50%" stop-color="#c49431" />
      <stop offset="100%" stop-color="#f3d888" />
    </linearGradient>
    <filter id="sealDrop" x="-15%" y="-15%" width="130%" height="135%">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.65" />
    </filter>
  </defs>

  <!-- Left & Right Black Ribbons with Gold Edge Trim -->
  <g filter="url(#sealDrop)">
    <polygon
      points="66,134 98,144 68,218 52,199 30,206"
      fill="url(#blackRibbonL)"
      stroke="#d4af37"
      stroke-width="2"
      stroke-linejoin="round"
    />
    <polygon
      points="134,134 102,144 132,218 148,199 170,206"
      fill="url(#blackRibbonR)"
      stroke="#d4af37"
      stroke-width="2"
      stroke-linejoin="round"
    />
  </g>

  <!-- Scalloped Gold Medal -->
  <g filter="url(#sealDrop)">
    <polygon
      points="${points.join(' ')}"
      fill="url(#sealRim)"
      stroke="#7a5310"
      stroke-width="1.5"
      stroke-linejoin="round"
    />
    <circle cx="${cx}" cy="${cy}" r="56" fill="url(#sealGoldDisc)" stroke="#fce9a6" stroke-width="1.5" />
    <circle cx="${cx}" cy="${cy}" r="49" fill="none" stroke="#996b18" stroke-width="1.4" opacity="0.72" />
    <circle cx="${cx}" cy="${cy}" r="46" fill="none" stroke="#fff3c4" stroke-width="0.9" opacity="0.65" />
  </g>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function buildGoldAopeCrestDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 196" width="440" height="196">
  <defs>
    <linearGradient id="aopeBirdGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10b981" />
      <stop offset="48%" stop-color="#4ade80" />
      <stop offset="82%" stop-color="#bef264" />
      <stop offset="100%" stop-color="#fde047" />
    </linearGradient>
    <linearGradient id="aopeTextGold" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#faeaad" />
      <stop offset="55%" stop-color="#dfba58" />
      <stop offset="100%" stop-color="#b68726" />
    </linearGradient>
  </defs>
  <path d="M 164,95 Q 220,86 276,94" fill="none" stroke="#e6c368" stroke-width="4" stroke-linecap="round" />
  <path d="M 181,92 L 171,83" fill="none" stroke="#e6c368" stroke-width="3" stroke-linecap="round" />
  <g fill="none" stroke="#e6c368" stroke-width="3" stroke-linecap="round">
    <path d="M 213,77 L 209,90" />
    <path d="M 224,78 L 221,90" />
  </g>
  <path
    fill="url(#aopeBirdGold)"
    fill-rule="evenodd"
    d="M 212,18 C 221,17 228,21 232,27 L 246,26 L 234,33 L 244,38 L 231,39 C 226,48 228,60 227,73 C 222,80 209,81 200,74 L 174,89 L 168,82 L 192,63 C 188,48 195,28 212,18 Z M 225,27.5 A 2.4,2.4 0 1,0 225,32.3 A 2.4,2.4 0 1,0 225,27.5 Z"
  />
  <g fill="none" stroke="#fde047" stroke-width="3" stroke-linecap="round">
    <path d="M 253,24 A 11,11 0 0,1 253,39" />
    <path d="M 260,18 A 19,19 0 0,1 260,45" />
  </g>
  <text
    x="220"
    y="174"
    text-anchor="middle"
    fill="url(#aopeTextGold)"
    font-family="Tahoma, Verdana, Geneva, sans-serif"
    font-size="94"
    font-weight="900"
    letter-spacing="10"
  >AOPE</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
