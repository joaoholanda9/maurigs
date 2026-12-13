import { loadTrimmedPresidentSignature } from './certificateSignature';

export interface HighlightSegment {
  text: string;
  color: string;
}

export function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function loadWhitePresidentSignatureCanvas(): Promise<HTMLCanvasElement | null> {
  const sigAsset = await loadTrimmedPresidentSignature();
  if (!sigAsset?.dataUrl) return null;

  const img = await loadImageElement(sigAsset.dataUrl);
  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return null;

  const offscreen = document.createElement('canvas');
  offscreen.width = img.naturalWidth;
  offscreen.height = img.naturalHeight;
  const sctx = offscreen.getContext('2d');
  if (!sctx) return null;

  sctx.clearRect(0, 0, offscreen.width, offscreen.height);
  sctx.drawImage(img, 0, 0);
  sctx.globalCompositeOperation = 'source-in';
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, offscreen.width, offscreen.height);
  sctx.globalCompositeOperation = 'source-over';

  return offscreen;
}

export function trimTransparentImageCanvas(
  img: HTMLImageElement
): HTMLCanvasElement | HTMLImageElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return img;

  try {
    const scanCanvas = document.createElement('canvas');
    scanCanvas.width = w;
    scanCanvas.height = h;
    const sctx = scanCanvas.getContext('2d');
    if (!sctx) return img;

    sctx.clearRect(0, 0, w, h);
    sctx.drawImage(img, 0, 0, w, h);
    const { data } = sctx.getImageData(0, 0, w, h);

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      const rowOffset = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (data[rowOffset + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return img;

    const pad = 2;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const octx = outCanvas.getContext('2d');
    if (!octx) return img;

    octx.clearRect(0, 0, sw, sh);
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    return outCanvas;
  } catch {
    return img;
  }
}

export function prepareTransparentLogoCanvas(
  source: HTMLImageElement | HTMLCanvasElement
): HTMLCanvasElement {
  const w = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
  const h = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;

  const outFallback = document.createElement('canvas');
  outFallback.width = Math.max(1, w);
  outFallback.height = Math.max(1, h);
  const fctx = outFallback.getContext('2d');
  if (fctx && w > 0 && h > 0) {
    fctx.clearRect(0, 0, w, h);
    fctx.drawImage(source, 0, 0, w, h);
  }
  if (!w || !h || !fctx) return outFallback;

  try {
    const imgData = fctx.getImageData(0, 0, w, h);
    const { data } = imgData;

    // 1. Check whether border pixels are already mostly transparent (PNG with alpha)
    let borderTotal = 0;
    let borderTransparent = 0;
    const stepX = Math.max(1, Math.floor(w / 80));
    const stepY = Math.max(1, Math.floor(h / 80));

    for (let x = 0; x < w; x += stepX) {
      borderTotal += 2;
      if (data[x * 4 + 3] < 220) borderTransparent++;
      if (data[((h - 1) * w + x) * 4 + 3] < 220) borderTransparent++;
    }
    for (let y = 0; y < h; y += stepY) {
      borderTotal += 2;
      if (data[y * w * 4 + 3] < 220) borderTransparent++;
      if (data[(y * w + (w - 1)) * 4 + 3] < 220) borderTransparent++;
    }

    const alreadyTransparentBg =
      borderTotal > 0 && borderTransparent / borderTotal > 0.4;

    if (!alreadyTransparentBg) {
      // Sample 4 corner colors to detect white/off-white or uniform solid backdrop
      const sampleCorners = [
        0,
        (w - 1) * 4,
        (h - 1) * w * 4,
        ((h - 1) * w + (w - 1)) * 4,
      ];
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let validCorners = 0;
      const cornerColors: Array<[number, number, number]> = [];

      for (const idx of sampleCorners) {
        if (data[idx + 3] > 200) {
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          cornerColors.push([r, g, b]);
          sumR += r;
          sumG += g;
          sumB += b;
          validCorners++;
        }
      }

      const avgR = validCorners > 0 ? sumR / validCorners : 255;
      const avgG = validCorners > 0 ? sumG / validCorners : 255;
      const avgB = validCorners > 0 ? sumB / validCorners : 255;
      const avgLuma = 0.299 * avgR + 0.587 * avgG + 0.114 * avgB;
      const avgChroma =
        Math.max(avgR, avgG, avgB) - Math.min(avgR, avgG, avgB);

      const cornersUniform =
        cornerColors.length >= 3 &&
        cornerColors.every(
          ([r, g, b]) =>
            Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB) <= 55
        );

      const shouldStripBg =
        (avgLuma >= 200 && avgChroma <= 45) || cornersUniform;

      if (shouldStripBg) {
        const isBgPixel = (pixIdx: number): boolean => {
          const off = pixIdx * 4;
          const a = data[off + 3];
          if (a < 24) return true;
          const r = data[off];
          const g = data[off + 1];
          const b = data[off + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const chroma = Math.max(r, g, b) - Math.min(r, g, b);
          if (luma >= 216 && chroma <= 38) return true;
          if (cornersUniform) {
            const dist =
              Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
            if (dist <= 44) return true;
          }
          return false;
        };

        const total = w * h;
        const visited = new Uint8Array(total);
        const removed = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const enqueueIfBg = (x: number, y: number) => {
          const p = y * w + x;
          if (visited[p]) return;
          visited[p] = 1;
          if (isBgPixel(p)) {
            queue[tail++] = p;
          }
        };

        for (let x = 0; x < w; x++) {
          enqueueIfBg(x, 0);
          enqueueIfBg(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          enqueueIfBg(0, y);
          enqueueIfBg(w - 1, y);
        }

        while (head < tail) {
          const p = queue[head++];
          removed[p] = 1;
          const x = p % w;
          const y = (p - x) / w;

          if (x > 0) {
            const np = p - 1;
            if (!visited[np]) {
              visited[np] = 1;
              if (isBgPixel(np)) queue[tail++] = np;
            }
          }
          if (x < w - 1) {
            const np = p + 1;
            if (!visited[np]) {
              visited[np] = 1;
              if (isBgPixel(np)) queue[tail++] = np;
            }
          }
          if (y > 0) {
            const np = p - w;
            if (!visited[np]) {
              visited[np] = 1;
              if (isBgPixel(np)) queue[tail++] = np;
            }
          }
          if (y < h - 1) {
            const np = p + w;
            if (!visited[np]) {
              visited[np] = 1;
              if (isBgPixel(np)) queue[tail++] = np;
            }
          }
        }

        if (tail < total * 0.97) {
          for (let p = 0; p < total; p++) {
            if (removed[p]) {
              const off = p * 4;
              data[off] = 0;
              data[off + 1] = 0;
              data[off + 2] = 0;
              data[off + 3] = 0;
            }
          }

          for (let y = 1; y < h - 1; y++) {
            const row = y * w;
            for (let x = 1; x < w - 1; x++) {
              const p = row + x;
              if (removed[p]) continue;
              const touchesBg =
                removed[p - 1] ||
                removed[p + 1] ||
                removed[p - w] ||
                removed[p + w];
              if (!touchesBg) continue;

              const off = p * 4;
              const r = data[off];
              const g = data[off + 1];
              const b = data[off + 2];
              const dist =
                Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
              if (dist < 110) {
                const factor = Math.max(0.15, Math.min(1, (dist - 36) / 74));
                data[off + 3] = Math.round(data[off + 3] * factor);
              }
            }
          }

          fctx.putImageData(imgData, 0, 0);
        }
      }
    }

    // 2. Trim outer transparent margin so logo occupies 100% of available space
    const finalData = fctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      const rowOff = y * w * 4;
      for (let x = 0; x < w; x++) {
        if (finalData[rowOff + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return outFallback;

    const pad = 2;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const trimmed = document.createElement('canvas');
    trimmed.width = sw;
    trimmed.height = sh;
    const tctx = trimmed.getContext('2d');
    if (!tctx) return outFallback;

    tctx.clearRect(0, 0, sw, sh);
    tctx.drawImage(outFallback, sx, sy, sw, sh, 0, 0, sw, sh);
    return trimmed;
  } catch {
    return outFallback;
  }
}

export const CANARIO_WATERMARK_URL = '/assets/aistudio/CT.Fundo_69dfbb88.png';

export interface EnhancedWatermarkOptions {
  stripInteriorFills?: boolean;
}

export function enhanceWatermarkCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  tintRgb: [number, number, number],
  alphaGamma = 0.54,
  options?: EnhancedWatermarkOptions
): HTMLCanvasElement | null {
  const w = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
  const h = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
  if (!w || !h) return null;

  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = w;
  scanCanvas.height = h;
  const sctx = scanCanvas.getContext('2d');
  if (!sctx) return null;

  sctx.clearRect(0, 0, w, h);
  sctx.drawImage(source, 0, 0, w, h);

  try {
    const imgData = sctx.getImageData(0, 0, w, h);
    const { data } = imgData;
    const stripInteriorFills = Boolean(options?.stripInteriorFills);
    const srcData = stripInteriorFills ? new Uint8ClampedArray(data) : null;

    const sampleLuma = (px: number, py: number): number => {
      if (!srcData || px < 0 || px >= w || py < 0 || py >= h) return 255;
      const off = (py * w + px) * 4;
      if (srcData[off + 3] <= 20) return 255;
      return 0.299 * srcData[off] + 0.587 * srcData[off + 1] + 0.114 * srcData[off + 2];
    };

    const sampleAlpha = (px: number, py: number): number => {
      if (!srcData || px < 0 || px >= w || py < 0 || py >= h) return 0;
      return srcData[(py * w + px) * 4 + 3];
    };

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      const rowOff = y * w * 4;
      for (let x = 0; x < w; x++) {
        const idx = rowOff + x * 4;
        const a = data[idx + 3];
        if (a <= 4) {
          data[idx + 3] = 0;
          continue;
        }

        let boostedAlpha = Math.min(
          255,
          Math.round(Math.pow(a / 255, alphaGamma) * 255)
        );

        if (stripInteriorFills && srcData) {
          const r = srcData[idx];
          const g = srcData[idx + 1];
          const b = srcData[idx + 2];
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;

          // Fade out pale cream / white interior paper fills (cheek, collar, beak, belly)
          if (luma >= 242) {
            data[idx + 3] = 0;
            continue;
          }
          const fillFade = luma > 236 ? (242 - luma) / 6 : 1;

          // Inside solid opaque regions (e.g. head cap/throat), suppress flat shading wash
          // while keeping crisp outline edges and internal feather/eye strokes via local contrast
          const d = 4;
          const enclosed =
            sampleAlpha(x - d, y) >= 200 &&
            sampleAlpha(x + d, y) >= 200 &&
            sampleAlpha(x, y - d) >= 200 &&
            sampleAlpha(x, y + d) >= 200;

          let strokeWeight = 1;
          if (enclosed) {
            let maxNeighborLuma = luma;
            for (const rad of [5, 10]) {
              maxNeighborLuma = Math.max(
                maxNeighborLuma,
                sampleLuma(x - rad, y),
                sampleLuma(x + rad, y),
                sampleLuma(x, y - rad),
                sampleLuma(x, y + rad),
                sampleLuma(x - rad, y - rad),
                sampleLuma(x + rad, y - rad),
                sampleLuma(x - rad, y + rad),
                sampleLuma(x + rad, y + rad)
              );
            }
            const contrast = maxNeighborLuma - luma;
            const edgeStrength = Math.min(1, Math.max(0, contrast - 6) / 26);
            const deepInkStrength = luma < 158 ? Math.min(1, (158 - luma) / 34) : 0;
            strokeWeight = Math.max(edgeStrength, deepInkStrength);
          }

          boostedAlpha = Math.round(boostedAlpha * fillFade * strokeWeight);
          if (boostedAlpha <= 4) {
            data[idx + 3] = 0;
            continue;
          }
        }

        data[idx] = tintRgb[0];
        data[idx + 1] = tintRgb[1];
        data[idx + 2] = tintRgb[2];
        data[idx + 3] = boostedAlpha;

        if (boostedAlpha > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    sctx.putImageData(imgData, 0, 0);
    if (maxX < minX || maxY < minY) return scanCanvas;

    const pad = 4;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const octx = outCanvas.getContext('2d');
    if (!octx) return scanCanvas;

    octx.clearRect(0, 0, sw, sh);
    octx.drawImage(scanCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    return outCanvas;
  } catch {
    return scanCanvas;
  }
}

export async function loadEnhancedWatermarkCanvas(
  src: string,
  tintRgb: [number, number, number],
  alphaGamma = 0.54,
  options?: EnhancedWatermarkOptions
): Promise<HTMLCanvasElement | null> {
  const img = await loadImageElement(src);
  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return null;
  return enhanceWatermarkCanvas(img, tintRgb, alphaGamma, options);
}

export function drawAutoFittedCellText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  startPx: number,
  minPx = 9.5,
  baseScaleX = 0.94,
  weight = 700
) {
  let fontSize = startPx;
  ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  while (
    fontSize > minPx &&
    ctx.measureText(text).width * baseScaleX > maxWidth
  ) {
    fontSize -= 0.5;
    ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  }

  const measured = ctx.measureText(text).width;
  const finalScaleX =
    measured * baseScaleX > maxWidth && measured > 0
      ? maxWidth / measured
      : baseScaleX;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(finalScaleX, 1);
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function splitHighlightedTokens(
  text: string,
  pattern: RegExp,
  highlightColor: string,
  defaultColor = '#ffffff'
): HighlightSegment[] {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const regex = new RegExp(pattern.source, flags);
  const segments: HighlightSegment[] = [];
  let lastIdx = 0;

  for (const match of text.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > lastIdx) {
      segments.push({ text: text.slice(lastIdx, idx), color: defaultColor });
    }
    segments.push({ text: match[0], color: highlightColor });
    lastIdx = idx + match[0].length;
  }

  if (lastIdx < text.length) {
    segments.push({ text: text.slice(lastIdx), color: defaultColor });
  }

  return segments.length > 0 ? segments : [{ text, color: defaultColor }];
}

export function drawHighlightedAutoSizedLine(
  ctx: CanvasRenderingContext2D,
  segments: HighlightSegment[],
  x: number,
  y: number,
  maxWidth: number,
  startPx: number,
  minPx: number,
  weight = 700,
  baseScaleX = 0.80
) {
  const fullText = segments.map((s) => s.text).join('');
  let fontSize = startPx;
  ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  while (
    fontSize > minPx &&
    ctx.measureText(fullText).width * baseScaleX > maxWidth
  ) {
    fontSize -= 1;
    ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  }

  const scaledWidth = ctx.measureText(fullText).width * baseScaleX;
  const scaleX =
    scaledWidth > maxWidth && scaledWidth > 0
      ? baseScaleX * (maxWidth / scaledWidth)
      : baseScaleX;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX, 1);
  let curX = 0;
  for (const seg of segments) {
    if (!seg.text) continue;
    ctx.fillStyle = seg.color;
    ctx.fillText(seg.text, curX, 0);
    curX += ctx.measureText(seg.text).width;
  }
  ctx.restore();
}

function splitVenueAndAddress(rawText: string): [string, string] | null {
  const cleaned = rawText
    .replace(/\r/g, '')
    .replace(/\n+\s*Estacas\s*\(\d+\)\s*$/i, '')
    .trim();
  if (!cleaned) return null;

  const prefixMatch = cleaned.match(/^LOCAL:\s*/i);
  const prefix = prefixMatch ? 'LOCAL: ' : '';
  const body = prefixMatch ? cleaned.slice(prefixMatch[0].length).trim() : cleaned;

  // 1. Pipe- or slash-delimited seed format: "Venue | Street | Neighborhood | City - UF"
  const delimiter = body.includes('|') ? '|' : body.includes(' / ') ? ' / ' : null;
  if (delimiter) {
    const parts = body
      .split(delimiter)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return [`${prefix}${parts[0]}`, parts.slice(1).join(', ')];
    }
  }

  // 2. Multi-line address
  const nlLines = body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (nlLines.length >= 2) {
    return [`${prefix}${nlLines[0]}`, nlLines.slice(1).join(', ')];
  }

  // 3. Inline separator before street keyword (", Rua ...", " - Av. ...", etc.)
  const streetMatch = body.match(
    /\s*[,;\-–·]\s*((?:RUA|R\.|AV\.?|AVENIDA|TRAVESSA|TV\.?|ESTRADA|RODOVIA|ALAMEDA|PRAÇA|PC\.?)\b.*)$/i
  );
  if (streetMatch && streetMatch.index && streetMatch.index > 2) {
    const venue = body.slice(0, streetMatch.index).trim();
    const address = streetMatch[1].trim();
    if (venue && address) {
      return [`${prefix}${venue}`, address];
    }
  }

  return null;
}

export function drawTwoLineHeaderText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y1: number,
  lineGap: number,
  maxWidth: number,
  startPx = 14,
  minPx = 9.5,
  baseScaleX = 0.88,
  weight = 600,
  color = '#f8fafc'
) {
  const structuredSplit = splitVenueAndAddress(text);

  if (structuredSplit) {
    const [lineA, lineB] = structuredSplit;
    let fontSize = startPx;
    while (fontSize > minPx) {
      ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
      const fitsA = ctx.measureText(lineA).width * baseScaleX <= maxWidth;
      const fitsB = ctx.measureText(lineB).width * baseScaleX <= maxWidth;
      if (fitsA && fitsB) break;
      fontSize -= 0.5;
    }

    ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
    const drawSingleLine = (lineStr: string, lineY: number) => {
      const measured = ctx.measureText(lineStr).width;
      const scaleX =
        measured * baseScaleX > maxWidth && measured > 0
          ? maxWidth / measured
          : baseScaleX;
      ctx.save();
      ctx.translate(x, lineY);
      ctx.scale(scaleX, 1);
      ctx.fillStyle = color;
      ctx.fillText(lineStr, 0, 0);
      ctx.restore();
    };

    drawSingleLine(lineA, y1);
    drawSingleLine(lineB, y1 + lineGap);
    return;
  }

  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return;

  if (words.length === 1) {
    let fontSize = startPx;
    ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
    while (
      fontSize > minPx &&
      ctx.measureText(words[0]).width * baseScaleX > maxWidth
    ) {
      fontSize -= 0.5;
      ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
    }
    const w0 = ctx.measureText(words[0]).width;
    const scaleX =
      w0 * baseScaleX > maxWidth && w0 > 0 ? maxWidth / w0 : baseScaleX;
    ctx.save();
    ctx.translate(x, y1);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = color;
    ctx.fillText(words[0], 0, 0);
    ctx.restore();
    return;
  }

  const pickBestSplit = (): [string, string] => {
    let bestScore = Number.POSITIVE_INFINITY;
    let bestPair: [string, string] = [words[0], words.slice(1).join(' ')];

    for (let k = 1; k < words.length; k++) {
      const partA = words.slice(0, k).join(' ');
      const partB = words.slice(k).join(' ');
      const wA = ctx.measureText(partA).width;
      const wB = ctx.measureText(partB).width;
      const lastWordA = words[k - 1];
      const endsWithBreak =
        /[,;\-–·/]$/.test(lastWordA) || lastWordA === '-' || lastWordA === '–';
      const score = Math.max(wA, wB) - (endsWithBreak ? 36 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestPair = [partA, partB];
      }
    }
    return bestPair;
  };

  let fontSize = startPx;
  ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  let [lineA, lineB] = pickBestSplit();

  while (fontSize > minPx) {
    ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
    [lineA, lineB] = pickBestSplit();
    const fitsA = ctx.measureText(lineA).width * baseScaleX <= maxWidth;
    const fitsB = ctx.measureText(lineB).width * baseScaleX <= maxWidth;
    if (fitsA && fitsB) break;
    fontSize -= 0.5;
  }

  ctx.font = `${weight} ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  [lineA, lineB] = pickBestSplit();

  const drawSingleLine = (lineStr: string, lineY: number) => {
    const measured = ctx.measureText(lineStr).width;
    const scaleX =
      measured * baseScaleX > maxWidth && measured > 0
        ? maxWidth / measured
        : baseScaleX;
    ctx.save();
    ctx.translate(x, lineY);
    ctx.scale(scaleX, 1);
    ctx.fillStyle = color;
    ctx.fillText(lineStr, 0, 0);
    ctx.restore();
  };

  drawSingleLine(lineA, y1);
  drawSingleLine(lineB, y1 + lineGap);
}

export function normalizeUploadedLogoFile(
  file: File,
  options?: { maxW?: number; maxH?: number }
): Promise<string> {
  const maxW = options?.maxW ?? 1000;
  const maxH = options?.maxH ?? 500;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Arquivo vazio.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
      img.onload = () => {
        const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const transparentCanvas = prepareTransparentLogoCanvas(canvas);
        resolve(transparentCanvas.toDataURL('image/png'));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const MAX_SAFE_CANVAS_AREA = 14_500_000;
const MAX_SAFE_CANVAS_WIDTH = 4096;
const MAX_SAFE_CANVAS_HEIGHT = 16000;

export function computeSafeCanvasScale(
  logicalWidth: number,
  logicalHeight: number,
  preferredScale: number
): number {
  const safeW = Math.max(1, logicalWidth);
  const safeH = Math.max(1, logicalHeight);
  const byArea = Math.sqrt(MAX_SAFE_CANVAS_AREA / (safeW * safeH));
  const byWidth = MAX_SAFE_CANVAS_WIDTH / safeW;
  const byHeight = MAX_SAFE_CANVAS_HEIGHT / safeH;
  const capped = Math.min(preferredScale, byArea, byWidth, byHeight);
  return Math.max(0.5, Math.floor(capped * 100) / 100);
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const binary = atob(dataUrl.slice(commaIdx + 1));
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

function canvasToPngBlob(targetCanvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => {
    const tryDataUrlFallback = () => {
      try {
        const dataUrl = targetCanvas.toDataURL('image/png');
        resolve(dataUrlToBlob(dataUrl));
      } catch {
        resolve(null);
      }
    };

    if (typeof targetCanvas.toBlob !== 'function') {
      tryDataUrlFallback();
      return;
    }

    try {
      targetCanvas.toBlob((blob) => {
        if (blob && blob.size > 0) {
          resolve(blob);
        } else {
          tryDataUrlFallback();
        }
      }, 'image/png');
    } catch {
      tryDataUrlFallback();
    }
  });
}

function sanitizePngFilename(filename: string): string {
  const cleaned = filename
    .trim()
    .replace(/[/\\?%*:|"<>]/g, '-')
    .replace(/\s+/g, '-');
  const base = cleaned || 'relatorio';
  return base.toLowerCase().endsWith('.png') ? base : `${base}.png`;
}

function triggerBlobDownload(blob: Blob, safeFilename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', safeFilename);
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 1500);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
}

export async function downloadCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string,
  errorMessage = 'Não foi possível gerar a imagem PNG.'
): Promise<void> {
  const safeFilename = sanitizePngFilename(filename);

  let blob = await canvasToPngBlob(canvas);

  if (!blob && canvas.width > 0 && canvas.height > 0) {
    for (const factor of [0.7, 0.5]) {
      const downscaled = document.createElement('canvas');
      downscaled.width = Math.max(1, Math.round(canvas.width * factor));
      downscaled.height = Math.max(1, Math.round(canvas.height * factor));
      const dctx = downscaled.getContext('2d');
      if (!dctx) continue;
      dctx.imageSmoothingEnabled = true;
      dctx.imageSmoothingQuality = 'high';
      dctx.drawImage(canvas, 0, 0, downscaled.width, downscaled.height);
      blob = await canvasToPngBlob(downscaled);
      if (blob) break;
    }
  }

  if (!blob) {
    throw new Error(errorMessage);
  }

  triggerBlobDownload(blob, safeFilename);
}

