import { GState, jsPDF } from 'jspdf';
import defaultAopeLogo from '../assets/aope-logo.svg';
import type { BirdModality, StageCertificateTheme } from '../types/championship';
import {
  buildCertificateBackdropDataUrl,
  buildDarkGoldLuxuryBackdropDataUrl,
  buildDarkGoldMetricsCornerDataUrl,
  buildDarkGoldSealDataUrl,
  buildGoldAopeCrestDataUrl,
  buildGoldLuxuryFrameOverlayDataUrl,
} from './certificateBackdrop';
import { loadTrimmedPresidentSignature } from './certificateSignature';
import {
  downloadCanvasAsPng,
  enhanceWatermarkCanvas,
  loadWhitePresidentSignatureCanvas,
  prepareTransparentLogoCanvas,
  trimTransparentImageCanvas,
} from './reportCanvasHelpers';
export { prepareTransparentLogoCanvas as prepareTransparentCertificateLogoCanvas } from './reportCanvasHelpers';
import {
  formatScoreValue,
  isMataNorteMegaTorneioStage,
  isTimeScoredModality,
} from './scoring';
export { isMataNorteMegaTorneioStage };

export const TRINCA_CERT_WATERMARK_URL = '/assets/aistudio/Trinca.Fundo_64444362.png';
export const TRINCA_CERT_TEMPLATE_URL =
  '/assets/aistudio/trinca_cert_template.jpg';
export const COLEIRO_CERT_TEMPLATE_URL =
  '/assets/aistudio/coleiro_cert_template.jpg';
export const COLEIRO_CERT_WATERMARK_URL =
  '/assets/aistudio/Coleiro.Fundo__2__eab72727.png';
export const CANARIO_CERT_WATERMARK_URL =
  '/assets/aistudio/CT.Fundo_69dfbb88.png';
export const CANARIO_CERT_TEMPLATE_URL =
  '/assets/aistudio/canario_cert_template.jpg';
export const BICUDO_CERT_WATERMARK_URL =
  '/assets/aistudio/Bicudo.FundoT_36f8af7e.jpg';
export const BICUDO_CERT_TEMPLATE_URL =
  '/assets/aistudio/bicudo_cert_template.jpg';
export const FOREST_CERT_BG_URL = '/assets/aistudio/Floresta_dba6798b.jpg';

export function getCustomSealCertificateTemplateUrl(
  modality?: BirdModality
): string | null {
  if (modality === 'Coleiro') return COLEIRO_CERT_TEMPLATE_URL;
  if (modality === 'Trinca-Ferro') return TRINCA_CERT_TEMPLATE_URL;
  if (modality === 'Bicudo') return BICUDO_CERT_TEMPLATE_URL;
  if (modality === 'Canário-da-Terra') return CANARIO_CERT_TEMPLATE_URL;
  return null;
}

export function getCertificateCustomWatermarkUrl(
  modality?: BirdModality
): string | null {
  if (modality === 'Trinca-Ferro') return TRINCA_CERT_WATERMARK_URL;
  if (modality === 'Coleiro') return COLEIRO_CERT_WATERMARK_URL;
  if (modality === 'Canário-da-Terra') return CANARIO_CERT_WATERMARK_URL;
  if (modality === 'Bicudo') return BICUDO_CERT_WATERMARK_URL;
  return null;
}

export const AOPE_OFFICIAL_LOGO_URL = '/assets/aistudio/Logo.Cert_c1e8df76.png';

export function isAopePernambucanoColeiroChampionship(
  championshipName?: string,
  modality?: BirdModality
): boolean {
  if (modality !== 'Coleiro' || !championshipName) return false;
  const normalized = championshipName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return normalized.includes('pernambucano') && normalized.includes('aope');
}

export function resolveCertificateLogoUrl(options: {
  championshipName?: string;
  modality?: BirdModality;
  stageName?: string;
  stageLogoDataUrl?: string;
  eventLogoDataUrl?: string;
  certificateLogoDataUrl?: string;
}): string | undefined {
  const {
    championshipName,
    modality,
    stageName,
    stageLogoDataUrl,
    eventLogoDataUrl,
    certificateLogoDataUrl,
  } = options;

  if (stageLogoDataUrl) {
    return stageLogoDataUrl;
  }

  if (isAopePernambucanoColeiroChampionship(championshipName, modality)) {
    if (isMataNorteMegaTorneioStage(stageName)) {
      return certificateLogoDataUrl ?? eventLogoDataUrl;
    }
    return AOPE_OFFICIAL_LOGO_URL;
  }

  const isCustomSealTemplate = Boolean(getCustomSealCertificateTemplateUrl(modality));
  return isCustomSealTemplate
    ? certificateLogoDataUrl
    : (certificateLogoDataUrl ?? eventLogoDataUrl);
}

export function resolveReportLogoUrl(options: {
  championshipName?: string;
  modality?: BirdModality;
  stageName?: string;
  stageLogoDataUrl?: string;
  rankingLogoDataUrl?: string;
  eventLogoDataUrl?: string;
  certificateLogoDataUrl?: string;
}): string | undefined {
  const {
    championshipName,
    modality,
    stageName,
    stageLogoDataUrl,
    rankingLogoDataUrl,
    eventLogoDataUrl,
    certificateLogoDataUrl,
  } = options;

  if (stageLogoDataUrl) {
    return stageLogoDataUrl;
  }

  if (rankingLogoDataUrl) {
    return rankingLogoDataUrl;
  }

  if (isAopePernambucanoColeiroChampionship(championshipName, modality)) {
    if (isMataNorteMegaTorneioStage(stageName)) {
      return certificateLogoDataUrl ?? eventLogoDataUrl;
    }
    return AOPE_OFFICIAL_LOGO_URL;
  }

  return certificateLogoDataUrl ?? eventLogoDataUrl;
}

export function resolveStageCardLogoUrl(options: {
  championshipName?: string;
  modality?: BirdModality;
  stageName?: string;
  stageLogoDataUrl?: string;
  eventLogoDataUrl?: string;
  certificateLogoDataUrl?: string;
}): string | undefined {
  return resolveReportLogoUrl(options);
}

export function isMataNorteCertificateContext(
  championshipName?: string,
  stageName?: string
): boolean {
  return (
    isMataNorteMegaTorneioStage(stageName) ||
    isMataNorteMegaTorneioStage(championshipName)
  );
}

export function resolveEffectiveCertificateTheme(
  _modality?: BirdModality,
  stageTheme?: StageCertificateTheme,
  stageName?: string,
  championshipName?: string
): StageCertificateTheme {
  if (
    stageTheme === 'flag' ||
    stageTheme === 'dark_gold' ||
    stageTheme === 'forest'
  ) {
    return stageTheme;
  }
  return isMataNorteCertificateContext(championshipName, stageName)
    ? 'dark_gold'
    : 'flag';
}

export async function loadGoldLuxuryWatermarkCanvas(
  modality?: BirdModality
): Promise<HTMLCanvasElement | null> {
  const src = getCertificateCustomWatermarkUrl(modality) ?? COLEIRO_CERT_WATERMARK_URL;
  const img = await loadImageElement(src);
  if (!img || img.naturalWidth === 0 || img.naturalHeight === 0) return null;
  const preparedSource = prepareCertificateWatermarkCanvas(img);
  return enhanceWatermarkCanvas(preparedSource, [224, 185, 96], 0.56, {
    stripInteriorFills: true,
  });
}

export function prepareCertificateWatermarkCanvas(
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
    const imgData = sctx.getImageData(0, 0, w, h);
    const { data } = imgData;

    // Check if image already carries transparency (e.g. PNG watermarks)
    let hasTransparency = false;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 245) {
        hasTransparency = true;
        break;
      }
    }
    if (hasTransparency) {
      return trimTransparentImageCanvas(img);
    }

    // Opaque parchment/paper background removal (e.g. Bicudo JPEG):
    // Estimate local parchment RGB & luma on a 32x32 grid via 85th-percentile sample.
    const cell = 32;
    const gx = Math.ceil(w / cell);
    const gy = Math.ceil(h / cell);
    const bgRGrid = new Float32Array(gx * gy);
    const bgGGrid = new Float32Array(gx * gy);
    const bgBGrid = new Float32Array(gx * gy);
    const bgLGrid = new Float32Array(gx * gy);

    for (let cy = 0; cy < gy; cy++) {
      const y0 = cy * cell;
      const y1 = Math.min(h, y0 + cell);
      for (let cx = 0; cx < gx; cx++) {
        const x0 = cx * cell;
        const x1 = Math.min(w, x0 + cell);
        const samples: Array<{ l: number; r: number; g: number; b: number }> = [];
        for (let y = y0; y < y1; y += 2) {
          const rowOff = y * w * 4;
          for (let x = x0; x < x1; x += 2) {
            const idx = rowOff + x * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            samples.push({ l: 0.299 * r + 0.587 * g + 0.114 * b, r, g, b });
          }
        }
        samples.sort((a, b) => a.l - b.l);
        const pick = samples[Math.floor(samples.length * 0.85)] ?? {
          l: 245,
          r: 245,
          g: 242,
          b: 232,
        };
        const gIdx = cy * gx + cx;
        bgRGrid[gIdx] = pick.r;
        bgGGrid[gIdx] = pick.g;
        bgBGrid[gIdx] = pick.b;
        bgLGrid[gIdx] = pick.l;
      }
    }

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < h; y++) {
      const fy = Math.max(0, Math.min(gy - 1.001, y / cell - 0.5));
      const iy = Math.floor(fy);
      const iy1 = Math.min(gy - 1, iy + 1);
      const ty = fy - iy;
      const rowOff = y * w * 4;

      for (let x = 0; x < w; x++) {
        const fx = Math.max(0, Math.min(gx - 1.001, x / cell - 0.5));
        const ix = Math.floor(fx);
        const ix1 = Math.min(gx - 1, ix + 1);
        const tx = fx - ix;

        const w00 = (1 - tx) * (1 - ty);
        const w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;

        const i00 = iy * gx + ix;
        const i10 = iy * gx + ix1;
        const i01 = iy1 * gx + ix;
        const i11 = iy1 * gx + ix1;

        const bgL =
          bgLGrid[i00] * w00 + bgLGrid[i10] * w10 + bgLGrid[i01] * w01 + bgLGrid[i11] * w11;

        const idx = rowOff + x * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const diff = bgL - luma;

        if (diff <= 10.5) {
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
          data[idx + 3] = 0;
          continue;
        }

        const bgR =
          bgRGrid[i00] * w00 + bgRGrid[i10] * w10 + bgRGrid[i01] * w01 + bgRGrid[i11] * w11;
        const bgG =
          bgGGrid[i00] * w00 + bgGGrid[i10] * w10 + bgGGrid[i01] * w01 + bgGGrid[i11] * w11;
        const bgB =
          bgBGrid[i00] * w00 + bgBGrid[i10] * w10 + bgBGrid[i01] * w01 + bgBGrid[i11] * w11;

        const norm = Math.min(1, (diff - 10.5) / 118);
        const a = Math.pow(norm, 0.88);
        const alphaByte = Math.max(1, Math.min(255, Math.round(a * 255)));

        data[idx] = Math.max(0, Math.min(255, Math.round((r - bgR * (1 - a)) / a)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round((g - bgG * (1 - a)) / a)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round((b - bgB * (1 - a)) / a)));
        data[idx + 3] = alphaByte;

        if (alphaByte > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    sctx.putImageData(imgData, 0, 0);
    if (maxX < minX || maxY < minY) return scanCanvas;

    const pad = 2;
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
    return trimTransparentImageCanvas(img);
  }
}

const prepareTransparentCertificateLogoCanvas = prepareTransparentLogoCanvas;

export function prepareCustomSealTemplateWithoutAope(
  templateImg: HTMLImageElement
): HTMLCanvasElement {
  const w = templateImg.naturalWidth;
  const h = templateImg.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w);
  canvas.height = Math.max(1, h);
  const ctx = canvas.getContext('2d');
  if (!ctx || !w || !h) return canvas;

  ctx.drawImage(templateImg, 0, 0, w, h);

  try {
    // Smoothly inpaint the baked-in "AOPE" wordmark & top yellow star tip on the 1200x896 blue flag band
    const xStart = Math.max(18, Math.round(w * 0.388));
    const xEnd = Math.min(w - 19, Math.round(w * 0.612));
    const yStart = Math.max(6, Math.round(h * 0.044));
    const yEnd = Math.min(h - 6, Math.round(h * 0.184));
    const sampleSpan = Math.max(6, Math.round(w * 0.012));
    const featherX = Math.max(8, Math.round(w * 0.012));
    const featherY = Math.max(4, Math.round(h * 0.008));

    const imgData = ctx.getImageData(0, 0, w, h);
    const { data } = imgData;
    const spanW = Math.max(1, xEnd - xStart);

    for (let y = yStart; y <= yEnd; y++) {
      const rowOff = y * w * 4;
      let lR = 0;
      let lG = 0;
      let lB = 0;
      let lCount = 0;
      for (let x = xStart - sampleSpan - 2; x < xStart - 2; x++) {
        const idx = rowOff + x * 4;
        lR += data[idx];
        lG += data[idx + 1];
        lB += data[idx + 2];
        lCount++;
      }

      let rR = 0;
      let rG = 0;
      let rB = 0;
      let rCount = 0;
      for (let x = xEnd + 3; x <= xEnd + 3 + sampleSpan; x++) {
        const idx = rowOff + x * 4;
        rR += data[idx];
        rG += data[idx + 1];
        rB += data[idx + 2];
        rCount++;
      }

      const avgLR = lCount ? lR / lCount : 48;
      const avgLG = lCount ? lG / lCount : 68;
      const avgLB = lCount ? lB / lCount : 128;
      const avgRR = rCount ? rR / rCount : avgLR;
      const avgRG = rCount ? rG / rCount : avgLG;
      const avgRB = rCount ? rB / rCount : avgLB;

      const vBlend =
        y - yStart < featherY
          ? (y - yStart) / featherY
          : yEnd - y < featherY
            ? (yEnd - y) / featherY
            : 1;

      for (let x = xStart; x <= xEnd; x++) {
        const t = (x - xStart) / spanW;
        const fillR = avgLR * (1 - t) + avgRR * t;
        const fillG = avgLG * (1 - t) + avgRG * t;
        const fillB = avgLB * (1 - t) + avgRB * t;

        const hBlend =
          x - xStart < featherX
            ? (x - xStart) / featherX
            : xEnd - x < featherX
              ? (xEnd - x) / featherX
              : 1;
        const alpha = Math.max(0, Math.min(1, hBlend * vBlend));
        const idx = rowOff + x * 4;
        data[idx] = Math.round(data[idx] * (1 - alpha) + fillR * alpha);
        data[idx + 1] = Math.round(data[idx + 1] * (1 - alpha) + fillG * alpha);
        data[idx + 2] = Math.round(data[idx + 2] * (1 - alpha) + fillB * alpha);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Keep original template canvas on readback restrictions
  }

  return canvas;
}

export function getCertificateCustomBackgroundColor(
  modality?: BirdModality
): string | undefined {
  if (modality === 'Canário-da-Terra') return '#ffffe2';
  if (modality === 'Trinca-Ferro') return '#f3ffe4';
  if (modality === 'Coleiro') return '#f0f0f0';
  return undefined;
}

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [253, 250, 241];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return [253, 250, 241];
  return [r, g, b];
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function normalizeSingleLineAddress(address: string): string {
  return address
    .replace(/\r/g, '')
    .replace(/\n+/g, ', ')
    .replace(/\s*\|\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CertificateData {
  championshipName: string;
  seasonYear: number;
  modality?: BirdModality;
  birdName: string;
  ownerName: string;
  isMember: boolean;
  stageNumber: number;
  stageName: string;
  stageDateText: string;
  stageAddress: string;
  stakeNumber: string;
  position: number;
  points: number;
  part1Songs: number;
  part2Songs: number;
  issuedAtText: string;
  eventLogoDataUrl?: string;
  certificateTheme?: StageCertificateTheme;
  statementOverride?: string;
  cardHeadingOverride?: string;
  filenameSlugOverride?: string;
}

function slugifyFilePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function buildCertificateCardHeadingText(options: {
  championshipName?: string;
  stageNumber: number;
  stageName?: string;
  stageDateText: string;
  stakeNumber?: string;
  cardHeadingOverride?: string;
}): string {
  if (options.cardHeadingOverride) return options.cardHeadingOverride;
  const stakeSuffix = options.stakeNumber ? ` · Estaca ${options.stakeNumber}` : '';
  if (isMataNorteCertificateContext(options.championshipName, options.stageName)) {
    return `Data: ${options.stageDateText}${stakeSuffix}`;
  }
  const stageCode = String(options.stageNumber).padStart(2, '0');
  return `Etapa ${stageCode} (${options.stageDateText})${stakeSuffix}`;
}

export interface CertificateMetricColumn {
  label: string;
  previewLabel: string;
  value: string;
  darkGoldColor: string;
  customSealColor: string;
  parchmentRgb: readonly [number, number, number];
  parchmentTextClass: string;
}

export function buildCertificateMetricColumns(options: {
  championshipName?: string;
  stageName?: string;
  modality?: BirdModality;
  position: number;
  points: number;
  part1Songs: number;
  part2Songs: number;
}): CertificateMetricColumn[] {
  const isTimeModality = isTimeScoredModality(options.modality);
  const isMataNorte = isMataNorteCertificateContext(
    options.championshipName,
    options.stageName
  );

  if (isMataNorte) {
    const totalSongs = options.part1Songs + options.part2Songs;
    return [
      {
        label: 'COLOCAÇÃO',
        previewLabel: 'Colocação',
        value: `${options.position}º Lugar`,
        darkGoldColor: '#f3d47f',
        customSealColor: '#0f172a',
        parchmentRgb: [15, 23, 42],
        parchmentTextClass: 'text-slate-900',
      },
      {
        label: isTimeModality ? 'TEMPO NOS 10 MIN' : 'CANTOS NOS 10 MIN',
        previewLabel: isTimeModality ? 'Tempo nos 10 min' : 'Cantos nos 10 min',
        value: formatScoreValue(options.part1Songs, options.modality),
        darkGoldColor: '#ffffff',
        customSealColor: '#0f172a',
        parchmentRgb: [15, 23, 42],
        parchmentTextClass: 'text-slate-900',
      },
      {
        label: isTimeModality ? 'TEMPO 15 MIN' : 'CANTOS 15 MIN',
        previewLabel: isTimeModality ? 'Tempo 15 min' : 'Cantos 15 min',
        value: formatScoreValue(options.part2Songs, options.modality),
        darkGoldColor: '#ffffff',
        customSealColor: '#0c4a6e',
        parchmentRgb: [3, 105, 161],
        parchmentTextClass: 'text-sky-700',
      },
      {
        label: isTimeModality ? 'TEMPO TOTAL' : 'TOTAL DE CANTOS',
        previewLabel: isTimeModality ? 'Tempo Total' : 'Total de Cantos',
        value: formatScoreValue(totalSongs, options.modality),
        darkGoldColor: '#f3d47f',
        customSealColor: '#1b5e20',
        parchmentRgb: [21, 128, 61],
        parchmentTextClass: 'text-emerald-700',
      },
    ];
  }

  const totalSongs = options.part1Songs + options.part2Songs;
  return [
    {
      label: 'COLOCAÇÃO',
      previewLabel: 'Colocação',
      value: `${options.position}º Lugar`,
      darkGoldColor: '#f3d47f',
      customSealColor: '#0f172a',
      parchmentRgb: [15, 23, 42],
      parchmentTextClass: 'text-slate-900',
    },
    {
      label: isTimeModality ? 'TEMPO 10 MIN' : 'CANTOS 10 MIN',
      previewLabel: isTimeModality ? 'Tempo 10 min' : 'Cantos 10 min',
      value: formatScoreValue(options.part1Songs, options.modality),
      darkGoldColor: '#ffffff',
      customSealColor: '#0f172a',
      parchmentRgb: [15, 23, 42],
      parchmentTextClass: 'text-slate-900',
    },
    {
      label: isTimeModality ? 'TEMPO 15 MIN' : 'CANTOS 15 MIN',
      previewLabel: isTimeModality ? 'Tempo 15 min' : 'Cantos 15 min',
      value: formatScoreValue(options.part2Songs, options.modality),
      darkGoldColor: '#ffffff',
      customSealColor: '#0c4a6e',
      parchmentRgb: [3, 105, 161],
      parchmentTextClass: 'text-sky-700',
    },
    {
      label: isTimeModality ? 'TEMPO TOTAL' : 'TOTAL DE CANTOS',
      previewLabel: isTimeModality ? 'Tempo Total' : 'Total de Cantos',
      value: formatScoreValue(totalSongs, options.modality),
      darkGoldColor: '#ffffff',
      customSealColor: '#0f172a',
      parchmentRgb: [15, 23, 42],
      parchmentTextClass: 'text-slate-900',
    },
    {
      label: 'PONTUAÇÃO',
      previewLabel: 'Pontuação',
      value: `${options.points} pts`,
      darkGoldColor: '#f3d47f',
      customSealColor: '#1b5e20',
      parchmentRgb: [21, 128, 61],
      parchmentTextClass: 'text-emerald-700',
    },
  ];
}

export function buildCertificateFilename(
  data: CertificateData,
  ext: 'png' | 'pdf'
): string {
  const stageCode = String(data.stageNumber).padStart(2, '0');
  const birdSlug = slugifyFilePart(data.birdName) || 'ave';
  const scopeSlug = data.filenameSlugOverride ?? `etapa-${stageCode}`;
  return `certificado-${birdSlug}-${scopeSlug}-${data.seasonYear}.${ext}`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function imageToPngDataUrl(
  img: HTMLImageElement | HTMLCanvasElement,
  targetLongSide = 960
): string | null {
  try {
    const srcW = img instanceof HTMLCanvasElement ? img.width : img.naturalWidth;
    const srcH = img instanceof HTMLCanvasElement ? img.height : img.naturalHeight;
    if (!srcW || !srcH) return null;
    const scale = Math.max(1, targetLongSide / Math.max(srcW, srcH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(srcW * scale);
    canvas.height = Math.round(srcH * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function drawCustomWatermarkOnCanvas(
  ctx: CanvasRenderingContext2D,
  wmSource: HTMLCanvasElement | HTMLImageElement,
  width: number,
  height: number
) {
  const srcW =
    wmSource instanceof HTMLCanvasElement ? wmSource.width : wmSource.naturalWidth;
  const srcH =
    wmSource instanceof HTMLCanvasElement ? wmSource.height : wmSource.naturalHeight;
  if (!srcW || !srcH) return;

  const maxW = width * 0.64;
  const maxH = height * 0.8;
  const scale = Math.min(maxW / srcW, maxH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const drawX = (width - drawW) / 2;
  const drawY = (height - drawH) / 2;

  ctx.save();
  ctx.globalAlpha = 0.34;
  ctx.drawImage(wmSource, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function buildCompositeBackdropDataUrl(
  loadedBackdrop: HTMLImageElement,
  trimmedWatermark: HTMLCanvasElement | HTMLImageElement | null,
  targetWidth = 1920,
  targetHeight = 1356
): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(loadedBackdrop, 0, 0, targetWidth, targetHeight);
    if (trimmedWatermark) {
      drawCustomWatermarkOnCanvas(ctx, trimmedWatermark, targetWidth, targetHeight);
    }
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function drawColeiroGoldSealText(
  ctx: CanvasRenderingContext2D,
  position: number,
  sealCx: number,
  sealCy: number,
  scale: number
) {
  const numStr = String(position);
  const numFontPx = (numStr.length >= 2 ? 23 : 26) * scale;
  const ordFontPx = (numStr.length >= 2 ? 14 : 15.5) * scale;
  const labelFontPx = 13.5 * scale;
  const fontFamily = 'Tahoma, Verdana, Geneva, sans-serif';

  ctx.save();
  ctx.textBaseline = 'alphabetic';

  ctx.font = `700 ${numFontPx}px ${fontFamily}`;
  const numW = ctx.measureText(numStr).width;
  ctx.font = `700 ${ordFontPx}px ${fontFamily}`;
  const ordW = ctx.measureText('º').width;
  const gap = 1.5 * scale;
  const totalW = numW + gap + ordW;
  const startX = sealCx - totalW / 2;
  const numBaselineY = sealCy - 1.5 * scale;
  const ordBaselineY = numBaselineY - numFontPx * 0.34;

  // Subtle light-gold highlight bevel underneath for stamped metallic finish
  ctx.fillStyle = 'rgba(255, 243, 184, 0.58)';
  ctx.textAlign = 'left';
  ctx.font = `700 ${numFontPx}px ${fontFamily}`;
  ctx.fillText(numStr, startX, numBaselineY + 1.2 * scale);
  ctx.font = `700 ${ordFontPx}px ${fontFamily}`;
  ctx.fillText('º', startX + numW + gap, ordBaselineY + 1.2 * scale);

  ctx.textAlign = 'center';
  ctx.font = `700 ${labelFontPx}px ${fontFamily}`;
  ctx.fillText('LUGAR', sealCx, sealCy + 20 * scale + 1.1 * scale);

  // Main warm engraved bronze text
  ctx.fillStyle = '#7c500f';
  ctx.textAlign = 'left';
  ctx.font = `700 ${numFontPx}px ${fontFamily}`;
  ctx.fillText(numStr, startX, numBaselineY);
  ctx.font = `700 ${ordFontPx}px ${fontFamily}`;
  ctx.fillText('º', startX + numW + gap, ordBaselineY);

  ctx.textAlign = 'center';
  ctx.font = `700 ${labelFontPx}px ${fontFamily}`;
  ctx.fillText('LUGAR', sealCx, sealCy + 20 * scale);
  ctx.restore();
}

async function renderCustomSealCertificateCanvas(
  data: CertificateData,
  templateUrl: string,
  scale = 1.5
): Promise<HTMLCanvasElement> {
  const baseW = 1200;
  const baseH = 896;
  const width = Math.round(baseW * scale);
  const height = Math.round(baseH * scale);

  const sigAsset = await loadTrimmedPresidentSignature();
  const [loadedTemplate, loadedSig, loadedCustomLogo] = await Promise.all([
    loadImageElement(templateUrl),
    sigAsset?.dataUrl ? loadImageElement(sigAsset.dataUrl) : Promise.resolve(null),
    data.eventLogoDataUrl
      ? loadImageElement(data.eventLogoDataUrl)
      : Promise.resolve(null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas não suportado neste navegador.');
  }

  ctx.fillStyle = '#fdfaf2';
  ctx.fillRect(0, 0, width, height);

  const preparedCustomLogo =
    loadedCustomLogo &&
    loadedCustomLogo.naturalWidth > 0 &&
    loadedCustomLogo.naturalHeight > 0
      ? prepareTransparentCertificateLogoCanvas(loadedCustomLogo)
      : null;

  const templateSource =
    loadedTemplate && loadedTemplate.naturalWidth > 0
      ? preparedCustomLogo
        ? prepareCustomSealTemplateWithoutAope(loadedTemplate)
        : loadedTemplate
      : null;

  if (templateSource) {
    ctx.save();
    ctx.globalAlpha = 0.84;
    ctx.drawImage(templateSource, 0, 0, width, height);
    ctx.restore();
  }

  const s = (v: number) => v * scale;
  const centerX = width / 2;

  if (preparedCustomLogo && preparedCustomLogo.width > 0 && preparedCustomLogo.height > 0) {
    const boxW = s(540);
    const boxH = s(150);
    const boxY = s(32);

    const logoScale = Math.min(
      boxW / preparedCustomLogo.width,
      boxH / preparedCustomLogo.height
    );
    const drawW = preparedCustomLogo.width * logoScale;
    const drawH = preparedCustomLogo.height * logoScale;
    ctx.drawImage(
      preparedCustomLogo,
      centerX - drawW / 2,
      boxY + (boxH - drawH) / 2,
      drawW,
      drawH
    );
  }

  // Soft ivory veil over central text area so flag/watermark stay gentle behind text
  // while keeping top AOPE logo, outer borders, and bottom-right gold seal vivid.
  ctx.save();
  ctx.translate(centerX, s(385));
  ctx.scale(s(480) / 100, s(225) / 100);
  const textMist = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
  textMist.addColorStop(0, 'rgba(253, 250, 242, 0.58)');
  textMist.addColorStop(0.6, 'rgba(253, 250, 242, 0.36)');
  textMist.addColorStop(1, 'rgba(253, 250, 242, 0)');
  ctx.fillStyle = textMist;
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gentle ivory wash behind bottom-center signature and footer
  ctx.save();
  ctx.translate(centerX, s(800));
  ctx.scale(s(260) / 100, s(72) / 100);
  const sigMist = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
  sigMist.addColorStop(0, 'rgba(253, 250, 242, 0.44)');
  sigMist.addColorStop(0.65, 'rgba(253, 250, 242, 0.22)');
  sigMist.addColorStop(1, 'rgba(253, 250, 242, 0)');
  ctx.fillStyle = sigMist;
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Brighten frosted metrics card interior for crisp contrast
  ctx.save();
  drawRoundedRect(ctx, s(115), s(456), s(970), s(160), s(16));
  ctx.fillStyle = 'rgba(255, 253, 248, 0.44)';
  ctx.fill();
  ctx.restore();

  const fontFamily = 'Tahoma, Verdana, Geneva, sans-serif';
  const stageCode = String(data.stageNumber).padStart(2, '0');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Championship Eyebrow
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${s(14.5)}px ${fontFamily}`;
  const eyebrow = `${data.championshipName.toUpperCase()} · TEMPORADA ${data.seasonYear}`;
  ctx.fillText(eyebrow, centerX, s(212), s(960));

  // Main Certificate Title
  ctx.save();
  ctx.shadowColor = 'rgba(184, 134, 11, 0.28)';
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = s(1.5);
  ctx.shadowBlur = s(2.5);
  ctx.fillStyle = '#12402b';
  ctx.font = `700 ${s(34)}px ${fontFamily}`;
  ctx.fillText('CERTIFICADO DE PARTICIPAÇÃO', centerX, s(251));
  ctx.restore();

  // Intro line
  ctx.fillStyle = '#0f172a';
  ctx.font = `italic 500 ${s(17.5)}px ${fontFamily}`;
  ctx.fillText('Certificamos oficialmente que a ave competidora', centerX, s(305));

  // Bird Name (auto-shrink if very long)
  let birdFontSize = 40;
  ctx.font = `700 ${s(birdFontSize)}px ${fontFamily}`;
  while (birdFontSize > 24 && ctx.measureText(data.birdName).width > s(900)) {
    birdFontSize -= 2;
    ctx.font = `700 ${s(birdFontSize)}px ${fontFamily}`;
  }
  ctx.fillStyle = '#113d29';
  ctx.fillText(data.birdName, centerX, s(352));

  // Owner line
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${s(17.5)}px ${fontFamily}`;
  ctx.fillText(`Proprietário: ${data.ownerName}`, centerX, s(385), s(920));

  // Participation statement
  ctx.fillStyle = '#0f172a';
  ctx.font = `italic 400 ${s(16.5)}px ${fontFamily}`;
  const statement = data.statementOverride ?? `participou do ${data.stageName}.`;
  const stmtLines = wrapCanvasText(ctx, statement, s(900));
  let stmtY = s(420);
  for (const line of stmtLines.slice(0, 2)) {
    ctx.fillText(line, centerX, stmtY);
    stmtY += s(21);
  }

  // Inside Frosted Glass Box (x: 114..1086, y: 455..617)
  const boxX = s(114);
  const boxW = s(972);
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${s(16.5)}px ${fontFamily}`;
  ctx.fillText(
    buildCertificateCardHeadingText({
      championshipName: data.championshipName,
      stageNumber: data.stageNumber,
      stageName: data.stageName,
      stageDateText: data.stageDateText,
      stakeNumber: data.stakeNumber,
      cardHeadingOverride: data.cardHeadingOverride,
    }),
    centerX,
    s(489)
  );

  const singleLineAddress = normalizeSingleLineAddress(data.stageAddress);
  if (singleLineAddress) {
    ctx.fillStyle = '#1e293b';
    let addrFontPx = 14;
    const maxAddrW = boxW - s(48);
    ctx.font = `400 ${s(addrFontPx)}px ${fontFamily}`;
    while (addrFontPx > 8.5 && ctx.measureText(singleLineAddress).width > maxAddrW) {
      addrFontPx -= 0.5;
      ctx.font = `400 ${s(addrFontPx)}px ${fontFamily}`;
    }
    ctx.fillText(singleLineAddress, centerX, s(513), maxAddrW);
  }

  // 4 Metrics Columns
  const cols = buildCertificateMetricColumns({
    championshipName: data.championshipName,
    stageName: data.stageName,
    modality: data.modality,
    position: data.position,
    points: data.points,
    part1Songs: data.part1Songs,
    part2Songs: data.part2Songs,
  });
  const colW = boxW / cols.length;
  const isFiveCols = cols.length >= 5;
  const colLabelPx = isFiveCols ? 11.2 : 12;
  const colValuePx = isFiveCols ? 23 : 25;
  cols.forEach((col, idx) => {
    const colCenter = boxX + colW * idx + colW / 2;
    ctx.fillStyle = '#334155';
    ctx.font = `600 ${s(colLabelPx)}px ${fontFamily}`;
    ctx.fillText(col.label, colCenter, s(560), colW - s(10));

    ctx.fillStyle = col.customSealColor;
    ctx.font = `700 ${s(colValuePx)}px ${fontFamily}`;
    ctx.fillText(col.value, colCenter, s(595), colW - s(10));
  });

  // Bottom Signature & Footer
  if (loadedSig && loadedSig.naturalWidth > 0 && loadedSig.naturalHeight > 0) {
    const sigMaxW = s(190);
    const sigMaxH = s(76);
    const sigScale = Math.min(
      sigMaxW / loadedSig.naturalWidth,
      sigMaxH / loadedSig.naturalHeight
    );
    const drawW = loadedSig.naturalWidth * sigScale;
    const drawH = loadedSig.naturalHeight * sigScale;
    ctx.drawImage(
      loadedSig,
      centerX - drawW / 2,
      s(806) - drawH,
      drawW,
      drawH
    );
  }

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 ${s(15.5)}px ${fontFamily}`;
  ctx.fillText('Presidente AOPE', centerX, s(830));

  ctx.fillStyle = '#1e293b';
  ctx.font = `400 ${s(11.5)}px ${fontFamily}`;
  ctx.fillText(
    `Emitido em ${data.issuedAtText} · Canto & Fibra · Documento Oficial`,
    centerX,
    s(849)
  );

  // Bottom-Right Gold Rosette Seal (1º .. 30º LUGAR)
  drawColeiroGoldSealText(ctx, data.position, s(1030.5), s(711), scale);

  return canvas;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  if (!srcW || !srcH) return;
  const imgRatio = srcW / srcH;
  const boxRatio = targetW / targetH;
  let drawW = targetW;
  let drawH = targetH;
  let drawX = 0;
  let drawY = 0;
  if (imgRatio > boxRatio) {
    drawH = targetH;
    drawW = targetH * imgRatio;
    drawX = (targetW - drawW) / 2;
  } else {
    drawW = targetW;
    drawH = targetW / imgRatio;
    drawY = (targetH - drawH) / 2;
  }
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
}

async function renderFramedLuxuryCertificateCanvas(
  data: CertificateData,
  variant: 'dark_gold' | 'forest',
  scale = 1.5
): Promise<HTMLCanvasElement> {
  const baseW = 1200;
  const baseH = 896;
  const width = Math.round(baseW * scale);
  const height = Math.round(baseH * scale);
  const isForest = variant === 'forest';

  const backdropUrl = isForest
    ? FOREST_CERT_BG_URL
    : buildDarkGoldLuxuryBackdropDataUrl(baseW, baseH);
  const frameOverlayUrl = isForest
    ? buildGoldLuxuryFrameOverlayDataUrl(baseW, baseH)
    : null;
  const cornerUrl = buildDarkGoldMetricsCornerDataUrl();
  const sealUrl = buildDarkGoldSealDataUrl();
  const defaultGoldCrestUrl = buildGoldAopeCrestDataUrl();

  const isCustomUploadedLogo = Boolean(
    data.eventLogoDataUrl && data.eventLogoDataUrl !== defaultAopeLogo
  );

  const [
    loadedBackdrop,
    loadedFrameOverlay,
    loadedCorner,
    loadedSeal,
    goldWatermarkCanvas,
    whiteSigCanvas,
    loadedCustomLogo,
    loadedDefaultGoldCrest,
  ] = await Promise.all([
    loadImageElement(backdropUrl),
    frameOverlayUrl ? loadImageElement(frameOverlayUrl) : Promise.resolve(null),
    loadImageElement(cornerUrl),
    loadImageElement(sealUrl),
    loadGoldLuxuryWatermarkCanvas(data.modality),
    loadWhitePresidentSignatureCanvas(),
    isCustomUploadedLogo && data.eventLogoDataUrl
      ? loadImageElement(data.eventLogoDataUrl)
      : Promise.resolve(null),
    !isCustomUploadedLogo
      ? loadImageElement(defaultGoldCrestUrl)
      : Promise.resolve(null),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas não suportado neste navegador.');
  }

  const s = (v: number) => v * scale;
  const centerX = width / 2;

  // 1. Backdrop (Deep obsidian gold OR sunlit forest photo + emerald atmospheric scrim + gold frame)
  if (isForest) {
    ctx.fillStyle = '#0a180f';
    ctx.fillRect(0, 0, width, height);
    if (loadedBackdrop && loadedBackdrop.naturalWidth > 0) {
      drawImageCover(ctx, loadedBackdrop, width, height);
    }

    const linearScrim = ctx.createLinearGradient(0, 0, 0, height);
    linearScrim.addColorStop(0, 'rgba(8, 22, 13, 0.56)');
    linearScrim.addColorStop(0.48, 'rgba(10, 26, 16, 0.44)');
    linearScrim.addColorStop(1, 'rgba(7, 19, 11, 0.68)');
    ctx.fillStyle = linearScrim;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(centerX, s(325));
    ctx.scale(s(540) / 100, s(260) / 100);
    const centerMist = ctx.createRadialGradient(0, 0, 0, 0, 0, 100);
    centerMist.addColorStop(0, 'rgba(6, 18, 10, 0.45)');
    centerMist.addColorStop(0.65, 'rgba(6, 18, 10, 0.20)');
    centerMist.addColorStop(1, 'rgba(6, 18, 10, 0)');
    ctx.fillStyle = centerMist;
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (loadedFrameOverlay && loadedFrameOverlay.naturalWidth > 0) {
      ctx.drawImage(loadedFrameOverlay, 0, 0, width, height);
    }
  } else if (loadedBackdrop && loadedBackdrop.naturalWidth > 0) {
    ctx.drawImage(loadedBackdrop, 0, 0, width, height);
  } else {
    ctx.fillStyle = '#11161d';
    ctx.fillRect(0, 0, width, height);
  }

  // 2. Preserved Coleiro (or modality) Watermark tinted in metallic gold behind text & metrics box
  if (
    goldWatermarkCanvas &&
    goldWatermarkCanvas.width > 0 &&
    goldWatermarkCanvas.height > 0
  ) {
    const wmMaxW = s(560);
    const wmMaxH = s(580);
    const wmScale = Math.min(
      wmMaxW / goldWatermarkCanvas.width,
      wmMaxH / goldWatermarkCanvas.height
    );
    const drawW = goldWatermarkCanvas.width * wmScale;
    const drawH = goldWatermarkCanvas.height * wmScale;
    const drawX = centerX - drawW / 2;
    const drawY = s(224) + (wmMaxH - drawH) / 2;

    ctx.save();
    ctx.globalAlpha = isForest ? 0.24 : 0.36;
    ctx.drawImage(goldWatermarkCanvas, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // 3. Top-Center Logo (transparent & large) or gold AOPE crest fallback
  const preparedCustomLogo =
    loadedCustomLogo &&
    loadedCustomLogo.naturalWidth > 0 &&
    loadedCustomLogo.naturalHeight > 0
      ? prepareTransparentCertificateLogoCanvas(loadedCustomLogo)
      : null;

  if (preparedCustomLogo && preparedCustomLogo.width > 0 && preparedCustomLogo.height > 0) {
    const boxW = s(460);
    const boxH = s(140);
    const boxY = s(46);
    const logoScale = Math.min(
      boxW / preparedCustomLogo.width,
      boxH / preparedCustomLogo.height
    );
    const drawW = preparedCustomLogo.width * logoScale;
    const drawH = preparedCustomLogo.height * logoScale;
    ctx.drawImage(
      preparedCustomLogo,
      centerX - drawW / 2,
      boxY + (boxH - drawH) / 2,
      drawW,
      drawH
    );
  } else if (loadedDefaultGoldCrest && loadedDefaultGoldCrest.naturalWidth > 0) {
    const boxW = s(290);
    const boxH = s(132);
    const boxY = s(48);
    const logoScale = Math.min(
      boxW / loadedDefaultGoldCrest.naturalWidth,
      boxH / loadedDefaultGoldCrest.naturalHeight
    );
    const drawW = loadedDefaultGoldCrest.naturalWidth * logoScale;
    const drawH = loadedDefaultGoldCrest.naturalHeight * logoScale;
    ctx.drawImage(
      loadedDefaultGoldCrest,
      centerX - drawW / 2,
      boxY + (boxH - drawH) / 2,
      drawW,
      drawH
    );
  }

  // 4. Typography (Metallic Gold & Warm Cream)
  const fontFamily = 'Tahoma, Verdana, Geneva, sans-serif';
  const stageCode = String(data.stageNumber).padStart(2, '0');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Championship Eyebrow
  ctx.fillStyle = '#f1dd9e';
  ctx.font = `700 ${s(14.5)}px ${fontFamily}`;
  const eyebrow = `${data.championshipName.toUpperCase()} · TEMPORADA ${data.seasonYear}`;
  ctx.fillText(eyebrow, centerX, s(212), s(960));

  // Main Certificate Title (Brushed Metallic Gold)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = s(2);
  ctx.shadowBlur = s(5);
  const titleGrad = ctx.createLinearGradient(0, s(222), 0, s(255));
  titleGrad.addColorStop(0, '#faeaad');
  titleGrad.addColorStop(0.55, '#e2b959');
  titleGrad.addColorStop(1, '#c08e2c');
  ctx.fillStyle = titleGrad;
  ctx.font = `700 ${s(35)}px ${fontFamily}`;
  ctx.fillText('CERTIFICADO DE PARTICIPAÇÃO', centerX, s(251));
  ctx.restore();

  // Intro line
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `italic 500 ${s(17.5)}px ${fontFamily}`;
  ctx.fillText('Certificamos oficialmente que a ave competidora', centerX, s(305));

  // Bird Name (Gold)
  let birdFontSize = 40;
  ctx.font = `700 ${s(birdFontSize)}px ${fontFamily}`;
  while (birdFontSize > 24 && ctx.measureText(data.birdName).width > s(900)) {
    birdFontSize -= 2;
    ctx.font = `700 ${s(birdFontSize)}px ${fontFamily}`;
  }
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowOffsetY = s(1.5);
  ctx.shadowBlur = s(4);
  ctx.fillStyle = '#f4d57f';
  ctx.fillText(data.birdName, centerX, s(352));
  ctx.restore();

  // Owner line
  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${s(17.5)}px ${fontFamily}`;
  ctx.fillText(`Proprietário: ${data.ownerName}`, centerX, s(385), s(920));

  // Participation statement
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `italic 400 ${s(16.5)}px ${fontFamily}`;
  const statement = data.statementOverride ?? `participou do ${data.stageName}.`;
  const stmtLines = wrapCanvasText(ctx, statement, s(900));
  let stmtY = s(420);
  for (const line of stmtLines.slice(0, 2)) {
    ctx.fillText(line, centerX, stmtY);
    stmtY += s(21);
  }

  // 5. Dark Frosted Glass Metrics Card with Gold Border & Corner Filigree
  const boxX = s(114);
  const boxY = s(456);
  const boxW = s(972);
  const boxH = s(162);
  const boxR = s(14);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
  ctx.shadowOffsetY = s(8);
  ctx.shadowBlur = s(18);
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, boxR);
  const cardFill = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
  if (isForest) {
    cardFill.addColorStop(0, 'rgba(8, 22, 13, 0.80)');
    cardFill.addColorStop(0.5, 'rgba(12, 30, 19, 0.76)');
    cardFill.addColorStop(1, 'rgba(7, 18, 11, 0.84)');
  } else {
    cardFill.addColorStop(0, 'rgba(15, 20, 27, 0.86)');
    cardFill.addColorStop(0.5, 'rgba(24, 31, 41, 0.80)');
    cardFill.addColorStop(1, 'rgba(13, 17, 23, 0.88)');
  }
  ctx.fillStyle = cardFill;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, boxR);
  ctx.lineWidth = s(1.5);
  ctx.strokeStyle = 'rgba(218, 179, 82, 0.88)';
  ctx.stroke();

  // Inner faint gold border & horizontal divider line
  drawRoundedRect(ctx, boxX + s(4), boxY + s(4), boxW - s(8), boxH - s(8), boxR - s(3));
  ctx.lineWidth = s(0.75);
  ctx.strokeStyle = 'rgba(235, 204, 118, 0.28)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(boxX + s(46), boxY + s(74));
  ctx.lineTo(boxX + boxW - s(46), boxY + s(74));
  ctx.strokeStyle = 'rgba(218, 179, 82, 0.32)';
  ctx.lineWidth = s(1);
  ctx.stroke();
  ctx.restore();

  // Four Gold Corner Filigree Ornaments inside the metrics box
  if (loadedCorner && loadedCorner.naturalWidth > 0) {
    const cornerSize = s(46);
    const inset = s(7);
    const drawCorner = (tx: number, ty: number, sx: number, sy: number) => {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(sx, sy);
      ctx.drawImage(loadedCorner, 0, 0, cornerSize, cornerSize);
      ctx.restore();
    };
    drawCorner(boxX + inset, boxY + inset, 1, 1);
    drawCorner(boxX + boxW - inset, boxY + inset, -1, 1);
    drawCorner(boxX + inset, boxY + boxH - inset, 1, -1);
    drawCorner(boxX + boxW - inset, boxY + boxH - inset, -1, -1);
  }

  // Stage Title & Address inside box
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${s(16.5)}px ${fontFamily}`;
  ctx.fillText(
    buildCertificateCardHeadingText({
      championshipName: data.championshipName,
      stageNumber: data.stageNumber,
      stageName: data.stageName,
      stageDateText: data.stageDateText,
      stakeNumber: data.stakeNumber,
      cardHeadingOverride: data.cardHeadingOverride,
    }),
    centerX,
    s(489)
  );

  const singleLineAddress = normalizeSingleLineAddress(data.stageAddress);
  if (singleLineAddress) {
    ctx.fillStyle = '#cbd5e1';
    let addrFontPx = 14;
    const maxAddrW = boxW - s(96);
    ctx.font = `400 ${s(addrFontPx)}px ${fontFamily}`;
    while (addrFontPx > 8.5 && ctx.measureText(singleLineAddress).width > maxAddrW) {
      addrFontPx -= 0.5;
      ctx.font = `400 ${s(addrFontPx)}px ${fontFamily}`;
    }
    ctx.fillText(singleLineAddress, centerX, s(513), maxAddrW);
  }

  // 4 Metrics Columns
  const cols = buildCertificateMetricColumns({
    championshipName: data.championshipName,
    stageName: data.stageName,
    modality: data.modality,
    position: data.position,
    points: data.points,
    part1Songs: data.part1Songs,
    part2Songs: data.part2Songs,
  });
  const colW = boxW / cols.length;
  const isFiveCols = cols.length >= 5;
  const colLabelPx = isFiveCols ? 11.2 : 12;
  const colValuePx = isFiveCols ? 23 : 25;
  cols.forEach((col, idx) => {
    const colCenter = boxX + colW * idx + colW / 2;
    ctx.fillStyle = '#d9be7a';
    ctx.font = `600 ${s(colLabelPx)}px ${fontFamily}`;
    ctx.fillText(col.label, colCenter, s(560), colW - s(10));

    ctx.fillStyle = col.darkGoldColor;
    ctx.font = `700 ${s(colValuePx)}px ${fontFamily}`;
    ctx.fillText(col.value, colCenter, s(596), colW - s(10));
  });

  // 6. White President Signature & Footer
  if (whiteSigCanvas && whiteSigCanvas.width > 0 && whiteSigCanvas.height > 0) {
    const sigMaxW = s(190);
    const sigMaxH = s(76);
    const sigScale = Math.min(
      sigMaxW / whiteSigCanvas.width,
      sigMaxH / whiteSigCanvas.height
    );
    const drawW = whiteSigCanvas.width * sigScale;
    const drawH = whiteSigCanvas.height * sigScale;
    ctx.drawImage(
      whiteSigCanvas,
      centerX - drawW / 2,
      s(806) - drawH,
      drawW,
      drawH
    );
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${s(15.5)}px ${fontFamily}`;
  ctx.fillText('Presidente AOPE', centerX, s(830));

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `400 ${s(11.5)}px ${fontFamily}`;
  ctx.fillText(
    `Emitido em ${data.issuedAtText} · Canto & Fibra · Documento Oficial`,
    centerX,
    s(849)
  );

  // 7. Bottom-Right Gold Rosette Seal with Black Ribbons
  const sealCx = s(1030.5);
  const sealCy = s(711);
  if (loadedSeal && loadedSeal.naturalWidth > 0) {
    const sealW = s(154);
    const sealH = s(175.56);
    ctx.drawImage(
      loadedSeal,
      sealCx - s(77),
      sealCy - s(70.84),
      sealW,
      sealH
    );
  }
  drawColeiroGoldSealText(ctx, data.position, sealCx, sealCy, scale);

  return canvas;
}

export async function exportCertificateToPng(data: CertificateData): Promise<void> {
  const effectiveTheme = resolveEffectiveCertificateTheme(
    data.modality,
    data.certificateTheme,
    data.stageName,
    data.championshipName
  );
  const customSealTemplateUrl = getCustomSealCertificateTemplateUrl(data.modality);
  if (
    effectiveTheme === 'dark_gold' ||
    effectiveTheme === 'forest' ||
    customSealTemplateUrl
  ) {
    const canvas =
      effectiveTheme === 'dark_gold' || effectiveTheme === 'forest'
        ? await renderFramedLuxuryCertificateCanvas(data, effectiveTheme, 1.5)
        : await renderCustomSealCertificateCanvas(data, customSealTemplateUrl!, 1.5);
    await downloadCanvasAsPng(
      canvas,
      buildCertificateFilename(data, 'png'),
      'Não foi possível gerar a imagem do certificado.'
    );
    return;
  }

  const customWatermarkUrl = getCertificateCustomWatermarkUrl(data.modality);
  const customBackgroundColor = getCertificateCustomBackgroundColor(data.modality);
  const backdropUrl = buildCertificateBackdropDataUrl(
    1600,
    1130,
    !customWatermarkUrl,
    customBackgroundColor
  );
  const sigAsset = await loadTrimmedPresidentSignature();
  const [
    loadedLogo,
    loadedBackdrop,
    loadedSig,
    loadedCustomWatermark,
  ] = await Promise.all([
    data.eventLogoDataUrl
      ? loadImageElement(data.eventLogoDataUrl)
      : Promise.resolve(null),
    loadImageElement(backdropUrl),
    sigAsset?.dataUrl ? loadImageElement(sigAsset.dataUrl) : Promise.resolve(null),
    customWatermarkUrl
      ? loadImageElement(customWatermarkUrl)
      : Promise.resolve(null),
  ]);

  const trimmedCustomWatermark =
    customWatermarkUrl && loadedCustomWatermark && loadedCustomWatermark.naturalWidth > 0
      ? prepareCertificateWatermarkCanvas(loadedCustomWatermark)
      : null;

  await new Promise<void>((resolve, reject) => {
    const width = 1600;
    const height = 1130;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas não suportado neste navegador.'));
      return;
    }

    // Classic textured parchment, double thin gold border, botanical corners & watermark
    if (loadedBackdrop) {
      ctx.drawImage(loadedBackdrop, 0, 0, width, height);
    } else {
      ctx.fillStyle = customBackgroundColor ?? '#faf6ec';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(34, 34, width - 68, height - 68);
      ctx.strokeStyle = '#d4af37';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(46, 46, width - 92, height - 92);
    }

    if (trimmedCustomWatermark) {
      drawCustomWatermarkOnCanvas(ctx, trimmedCustomWatermark, width, height);
    }

    const centerX = width / 2;

    // Top-center Logo (Large & Transparent)
    const preparedLogo =
      loadedLogo && loadedLogo.naturalWidth > 0 && loadedLogo.naturalHeight > 0
        ? prepareTransparentCertificateLogoCanvas(loadedLogo)
        : null;

    const logoBoxW = 520;
    const logoBoxH = 200;
    const logoBoxX = centerX - logoBoxW / 2;
    const logoBoxY = 46;

    if (preparedLogo && preparedLogo.width > 0 && preparedLogo.height > 0) {
      const scale = Math.min(
        logoBoxW / preparedLogo.width,
        logoBoxH / preparedLogo.height
      );
      const drawW = preparedLogo.width * scale;
      const drawH = preparedLogo.height * scale;
      ctx.drawImage(
        preparedLogo,
        centerX - drawW / 2,
        logoBoxY + (logoBoxH - drawH) / 2,
        drawW,
        drawH
      );
    } else {
      ctx.save();
      drawRoundedRect(ctx, logoBoxX, logoBoxY, logoBoxW, logoBoxH, 14);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = '#c59b27';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 15px Tahoma, Verdana, Geneva, sans-serif';
      ctx.fillText('LOGOMARCA DO EVENTO', centerX, logoBoxY + logoBoxH / 2 + 5);
    }

    // Championship Eyebrow
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1b4332';
    ctx.font = '700 19px Tahoma, Verdana, Geneva, sans-serif';
    const eyebrow = `${data.championshipName.toUpperCase()} · TEMPORADA ${data.seasonYear}`;
    const eyebrowLines = wrapCanvasText(ctx, eyebrow, width - 240);
    let y = 272;
    for (const line of eyebrowLines.slice(0, 2)) {
      ctx.fillText(line, centerX, y);
      y += 26;
    }

    // Main Certificate Title (Tahoma Bold in Dark Forest Green with Subtle Dimensional Finish)
    y += 24;
    ctx.save();
    ctx.shadowColor = 'rgba(184, 134, 11, 0.28)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#14452f';
    ctx.font = '700 46px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText('CERTIFICADO DE PARTICIPAÇÃO', centerX, y);
    ctx.restore();

    // Ornamental Gold Filigree Divider with Center Diamond
    y += 22;
    const divHalf = 190;
    const gradLeft = ctx.createLinearGradient(centerX - divHalf, y, centerX - 16, y);
    gradLeft.addColorStop(0, 'rgba(197, 155, 39, 0)');
    gradLeft.addColorStop(1, 'rgba(197, 155, 39, 0.95)');
    ctx.strokeStyle = gradLeft;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(centerX - divHalf, y);
    ctx.lineTo(centerX - 16, y);
    ctx.stroke();

    const gradRight = ctx.createLinearGradient(centerX + 16, y, centerX + divHalf, y);
    gradRight.addColorStop(0, 'rgba(197, 155, 39, 0.95)');
    gradRight.addColorStop(1, 'rgba(197, 155, 39, 0)');
    ctx.strokeStyle = gradRight;
    ctx.beginPath();
    ctx.moveTo(centerX + 16, y);
    ctx.lineTo(centerX + divHalf, y);
    ctx.stroke();

    ctx.fillStyle = '#c59b27';
    ctx.beginPath();
    ctx.moveTo(centerX, y - 6);
    ctx.lineTo(centerX + 6, y);
    ctx.lineTo(centerX, y + 6);
    ctx.lineTo(centerX - 6, y);
    ctx.closePath();
    ctx.fill();

    // Intro line
    y += 44;
    ctx.fillStyle = '#475569';
    ctx.font = 'italic 500 23px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText('Certificamos oficialmente que a ave competidora', centerX, y);

    // Bird Name
    y += 60;
    ctx.fillStyle = '#14452f';
    ctx.font = '700 54px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText(data.birdName, centerX, y);

    // Owner line
    y += 40;
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 23px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText(`Proprietário: ${data.ownerName}`, centerX, y);

    // Participation Statement (without hyphen or trailing date)
    y += 42;
    ctx.fillStyle = '#475569';
    ctx.font = '400 21px Tahoma, Verdana, Geneva, sans-serif';
    const stageCode = String(data.stageNumber).padStart(2, '0');
    const statementLines = wrapCanvasText(
      ctx,
      data.statementOverride ?? `participou do ${data.stageName}.`,
      width - 260
    );
    for (const line of statementLines.slice(0, 2)) {
      ctx.fillText(line, centerX, y);
      y += 28;
    }

    // Center Cream/Ivory Semitransparent Rounded Card with Soft Shadow
    y += 14;
    const boxX = 148;
    const boxW = width - 296;
    const boxH = 204;

    ctx.save();
    ctx.shadowColor = 'rgba(20, 69, 47, 0.12)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 8;
    drawRoundedRect(ctx, boxX, y, boxW, boxH, 20);
    ctx.fillStyle = customBackgroundColor
      ? hexToRgba(customBackgroundColor, 0.88)
      : 'rgba(253, 250, 241, 0.88)';
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, boxX, y, boxW, boxH, 20);
    ctx.strokeStyle = 'rgba(197, 155, 39, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Stage metadata inside card
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 21px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText(
      buildCertificateCardHeadingText({
        championshipName: data.championshipName,
        stageNumber: data.stageNumber,
        stageName: data.stageName,
        stageDateText: data.stageDateText,
        stakeNumber: data.stakeNumber,
        cardHeadingOverride: data.cardHeadingOverride,
      }),
      centerX,
      y + 42
    );

    const singleLineAddress = normalizeSingleLineAddress(data.stageAddress);
    if (singleLineAddress) {
      ctx.fillStyle = '#475569';
      let addrFontPx = 18;
      const maxAddrW = boxW - 44;
      ctx.font = `400 ${addrFontPx}px Tahoma, Verdana, Geneva, sans-serif`;
      while (addrFontPx > 10 && ctx.measureText(singleLineAddress).width > maxAddrW) {
        addrFontPx -= 0.5;
        ctx.font = `400 ${addrFontPx}px Tahoma, Verdana, Geneva, sans-serif`;
      }
      const measuredAddrW = ctx.measureText(singleLineAddress).width;
      if (measuredAddrW > maxAddrW && measuredAddrW > 0) {
        const scaleX = maxAddrW / measuredAddrW;
        ctx.save();
        ctx.translate(centerX, y + 74);
        ctx.scale(scaleX, 1);
        ctx.fillText(singleLineAddress, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(singleLineAddress, centerX, y + 74);
      }
    }

    // Subtle Gold Divider inside card
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(boxX + 44, y + 96);
    ctx.lineTo(boxX + boxW - 44, y + 96);
    ctx.stroke();

    // 4 Metrics Columns
    const cols = buildCertificateMetricColumns({
      championshipName: data.championshipName,
      stageName: data.stageName,
      modality: data.modality,
      position: data.position,
      points: data.points,
      part1Songs: data.part1Songs,
      part2Songs: data.part2Songs,
    });
    const colW = boxW / cols.length;
    const isFiveCols = cols.length >= 5;
    const colLabelPx = isFiveCols ? 14 : 15;
    const colValuePx = isFiveCols ? 28 : 31;
    cols.forEach((col, idx) => {
      const colCenter = boxX + colW * idx + colW / 2;
      ctx.fillStyle = '#64748b';
      ctx.font = `700 ${colLabelPx}px Tahoma, Verdana, Geneva, sans-serif`;
      ctx.fillText(col.label, colCenter, y + 134, colW - 14);

      const [r, g, b] = col.parchmentRgb;
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.font = `700 ${colValuePx}px Tahoma, Verdana, Geneva, sans-serif`;
      ctx.fillText(col.value, colCenter, y + 178, colW - 14);
    });

    // Bottom Signature: Handwritten Rubrica + Presidente AOPE + Footer
    const sigTextY = height - 86;
    if (loadedSig && loadedSig.naturalWidth > 0 && loadedSig.naturalHeight > 0) {
      const sigMaxW = 240;
      const sigMaxH = 104;
      const scale = Math.min(
        sigMaxW / loadedSig.naturalWidth,
        sigMaxH / loadedSig.naturalHeight
      );
      const drawW = loadedSig.naturalWidth * scale;
      const drawH = loadedSig.naturalHeight * scale;
      ctx.drawImage(
        loadedSig,
        centerX - drawW / 2,
        sigTextY - 24 - drawH,
        drawW,
        drawH
      );
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = '700 20px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText('Presidente AOPE', centerX, sigTextY);

    ctx.fillStyle = '#64748b';
    ctx.font = '400 14.5px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillText(
      `Emitido em ${data.issuedAtText} · Canto & Fibra · Documento Oficial`,
      centerX,
      sigTextY + 24
    );


    void downloadCanvasAsPng(
      canvas,
      buildCertificateFilename(data, 'png'),
      'Não foi possível gerar a imagem do certificado.'
    ).then(resolve, reject);
  });
}

export async function exportCertificateToPdf(data: CertificateData): Promise<void> {
  const effectiveTheme = resolveEffectiveCertificateTheme(
    data.modality,
    data.certificateTheme,
    data.stageName,
    data.championshipName
  );
  const customSealTemplateUrl = getCustomSealCertificateTemplateUrl(data.modality);
  if (
    effectiveTheme === 'dark_gold' ||
    effectiveTheme === 'forest' ||
    customSealTemplateUrl
  ) {
    const canvas =
      effectiveTheme === 'dark_gold' || effectiveTheme === 'forest'
        ? await renderFramedLuxuryCertificateCanvas(data, effectiveTheme, 1.5)
        : await renderCustomSealCertificateCanvas(data, customSealTemplateUrl!, 1.5);
    const imgDataUrl = canvas.toDataURL('image/png');
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });
    const pageW = doc.internal.pageSize.getWidth(); // 297
    const pageH = doc.internal.pageSize.getHeight(); // 210
    const imgRatio = canvas.width / canvas.height;
    const drawH = pageH;
    const drawW = drawH * imgRatio;
    const offsetX = (pageW - drawW) / 2;

    if (effectiveTheme === 'dark_gold') {
      doc.setFillColor(12, 16, 22);
    } else if (effectiveTheme === 'forest') {
      doc.setFillColor(10, 24, 15);
    } else {
      doc.setFillColor(245, 239, 224);
    }
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.addImage(imgDataUrl, 'PNG', offsetX, 0, drawW, drawH);
    doc.save(buildCertificateFilename(data, 'pdf'));
    return;
  }

  const customWatermarkUrl = getCertificateCustomWatermarkUrl(data.modality);
  const customBackgroundColor = getCertificateCustomBackgroundColor(data.modality);
  const backdropUrl = buildCertificateBackdropDataUrl(
    1600,
    1130,
    !customWatermarkUrl,
    customBackgroundColor
  );
  const [
    loadedLogo,
    loadedBackdrop,
    sigAsset,
    loadedCustomWatermark,
  ] = await Promise.all([
    data.eventLogoDataUrl
      ? loadImageElement(data.eventLogoDataUrl)
      : Promise.resolve(null),
    loadImageElement(backdropUrl),
    loadTrimmedPresidentSignature(),
    customWatermarkUrl
      ? loadImageElement(customWatermarkUrl)
      : Promise.resolve(null),
  ]);

  const trimmedCustomWatermark =
    customWatermarkUrl && loadedCustomWatermark && loadedCustomWatermark.naturalWidth > 0
      ? prepareCertificateWatermarkCanvas(loadedCustomWatermark)
      : null;

  const preparedPdfLogo =
    loadedLogo && loadedLogo.naturalWidth > 0 && loadedLogo.naturalHeight > 0
      ? prepareTransparentCertificateLogoCanvas(loadedLogo)
      : null;

  const pdfLogoDataUrl =
    preparedPdfLogo && preparedPdfLogo.width > 0 && preparedPdfLogo.height > 0
      ? imageToPngDataUrl(preparedPdfLogo, 960)
      : null;

  const pdfBackdropDataUrl =
    loadedBackdrop && loadedBackdrop.naturalWidth > 0 && loadedBackdrop.naturalHeight > 0
      ? trimmedCustomWatermark
        ? buildCompositeBackdropDataUrl(loadedBackdrop, trimmedCustomWatermark, 1920, 1356)
        : imageToPngDataUrl(loadedBackdrop, 1920)
      : null;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth(); // 297
  const height = doc.internal.pageSize.getHeight(); // 210
  const centerX = width / 2;

  // Classic textured parchment, double thin gold border, botanical corners & watermark
  if (pdfBackdropDataUrl) {
    doc.addImage(pdfBackdropDataUrl, 'PNG', 0, 0, width, height);
  } else {
    if (customBackgroundColor) {
      const [bgR, bgG, bgB] = hexToRgbTuple(customBackgroundColor);
      doc.setFillColor(bgR, bgG, bgB);
    } else {
      doc.setFillColor(250, 246, 236);
    }
    doc.rect(0, 0, width, height, 'F');
    doc.setDrawColor(184, 134, 11);
    doc.setLineWidth(0.55);
    doc.rect(8, 8, width - 16, height - 16);
    doc.setDrawColor(212, 175, 55);
    doc.setLineWidth(0.3);
    doc.rect(10.5, 10.5, width - 21, height - 21);
  }

  // Top-Center Logo (Large & Transparent)
  const logoBoxW = 98;
  const logoBoxH = 37;
  const logoBoxX = centerX - logoBoxW / 2;
  const logoBoxY = 10;

  if (
    pdfLogoDataUrl &&
    preparedPdfLogo &&
    preparedPdfLogo.width > 0 &&
    preparedPdfLogo.height > 0
  ) {
    const scale = Math.min(
      logoBoxW / preparedPdfLogo.width,
      logoBoxH / preparedPdfLogo.height
    );
    const drawW = preparedPdfLogo.width * scale;
    const drawH = preparedPdfLogo.height * scale;
    doc.addImage(
      pdfLogoDataUrl,
      'PNG',
      centerX - drawW / 2,
      logoBoxY + (logoBoxH - drawH) / 2,
      drawW,
      drawH
    );
  } else {
    doc.setDrawColor(197, 155, 39);
    doc.setLineWidth(0.35);
    doc.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 2, 2, 'D');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('LOGOMARCA DO EVENTO', centerX, logoBoxY + logoBoxH / 2 + 1, {
      align: 'center',
    });
  }

  // Championship eyebrow
  let y = 52;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(27, 67, 50);
  const eyebrow = `${data.championshipName.toUpperCase()} · TEMPORADA ${data.seasonYear}`;
  const eyebrowLines = doc.splitTextToSize(eyebrow, width - 48) as string[];
  doc.text(eyebrowLines, centerX, y, { align: 'center' });

  // Title (Sans-serif Dark Forest Green with subtle gold dimensional offset)
  y += Math.max(1, eyebrowLines.length) * 4 + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(212, 175, 55);
  doc.text('CERTIFICADO DE PARTICIPAÇÃO', centerX, y + 0.35, { align: 'center' });
  doc.setTextColor(20, 69, 47);
  doc.text('CERTIFICADO DE PARTICIPAÇÃO', centerX, y, { align: 'center' });

  // Gold filigree line with center diamond
  y += 3.8;
  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(0.5);
  doc.line(centerX - 36, y, centerX - 3, y);
  doc.line(centerX + 3, y, centerX + 36, y);
  doc.setFillColor(197, 155, 39);
  doc.circle(centerX, y, 0.9, 'F');

  // Intro
  y += 8.5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(10.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Certificamos oficialmente que a ave competidora', centerX, y, {
    align: 'center',
  });

  // Bird Name
  y += 10.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22.5);
  doc.setTextColor(20, 69, 47);
  doc.text(data.birdName, centerX, y, { align: 'center' });

  // Owner
  y += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`Proprietário: ${data.ownerName}`, centerX, y, {
    align: 'center',
  });

  // Participation Statement (without hyphen or trailing date)
  y += 7.5;
  const stageCode = String(data.stageNumber).padStart(2, '0');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(71, 85, 105);
  const stmtLines = doc.splitTextToSize(
    data.statementOverride ?? `participou do ${data.stageName}.`,
    width - 56
  ) as string[];
  doc.text(stmtLines, centerX, y, { align: 'center' });

  // Cream/Ivory Rounded Card with Soft Shadow Layer
  y += Math.max(1, stmtLines.length) * 4 + 3.5;
  const boxX = 28;
  const boxW = width - 56;
  const boxH = 38;

  // Soft shadow underneath card
  doc.saveGraphicsState();
  doc.setGState(new GState({ opacity: 0.08 }));
  doc.setFillColor(20, 69, 47);
  doc.roundedRect(boxX + 0.6, y + 0.9, boxW, boxH, 3.2, 3.2, 'F');
  doc.restoreGraphicsState();

  const [cardR, cardG, cardB] = hexToRgbTuple(customBackgroundColor ?? '#fdfaf1');
  doc.saveGraphicsState();
  doc.setGState(new GState({ opacity: 0.88 }));
  doc.setFillColor(cardR, cardG, cardB);
  doc.roundedRect(boxX, y, boxW, boxH, 3.2, 3.2, 'F');
  doc.restoreGraphicsState();

  doc.setDrawColor(197, 155, 39);
  doc.setLineWidth(0.35);
  doc.roundedRect(boxX, y, boxW, boxH, 3.2, 3.2, 'D');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(
    buildCertificateCardHeadingText({
      championshipName: data.championshipName,
      stageNumber: data.stageNumber,
      stageName: data.stageName,
      stageDateText: data.stageDateText,
      stakeNumber: data.stakeNumber,
      cardHeadingOverride: data.cardHeadingOverride,
    }),
    centerX,
    y + 7.5,
    { align: 'center' }
  );

  const singleLineAddress = normalizeSingleLineAddress(data.stageAddress);
  if (singleLineAddress) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    let addrFontPt = 8.2;
    const maxPdfAddrW = boxW - 10;
    doc.setFontSize(addrFontPt);
    while (addrFontPt > 4.8 && doc.getTextWidth(singleLineAddress) > maxPdfAddrW) {
      addrFontPt -= 0.2;
      doc.setFontSize(addrFontPt);
    }
    doc.text(singleLineAddress, centerX, y + 12.8, { align: 'center' });
  }

  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.25);
  doc.line(boxX + 10, y + 16.5, boxX + boxW - 10, y + 16.5);

  const metrics = buildCertificateMetricColumns({
    championshipName: data.championshipName,
    stageName: data.stageName,
    modality: data.modality,
    position: data.position,
    points: data.points,
    part1Songs: data.part1Songs,
    part2Songs: data.part2Songs,
  });
  const colW = boxW / metrics.length;
  const isFiveCols = metrics.length >= 5;
  metrics.forEach((m, idx) => {
    const cx = boxX + colW * idx + colW / 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFiveCols ? 6.8 : 7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, cx, y + 23.5, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFiveCols ? 12.2 : 13.5);
    doc.setTextColor(m.parchmentRgb[0], m.parchmentRgb[1], m.parchmentRgb[2]);
    doc.text(m.value, cx, y + 32, { align: 'center' });
  });

  // Single Signature Footer: Handwritten Rubrica + Presidente AOPE (Lowered, Without Top Line)
  const sigTextY = height - 16.5;
  if (sigAsset && sigAsset.width > 0 && sigAsset.height > 0) {
    const sigMaxW = 45;
    const sigMaxH = 19.5;
    const scale = Math.min(sigMaxW / sigAsset.width, sigMaxH / sigAsset.height);
    const drawW = sigAsset.width * scale;
    const drawH = sigAsset.height * scale;
    doc.addImage(
      sigAsset.dataUrl,
      'PNG',
      centerX - drawW / 2,
      sigTextY - 4.5 - drawH,
      drawW,
      drawH
    );
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Presidente AOPE', centerX, sigTextY, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Emitido em ${data.issuedAtText} · Canto & Fibra · Documento Oficial`,
    centerX,
    sigTextY + 4.8,
    { align: 'center' }
  );


  doc.save(buildCertificateFilename(data, 'pdf'));
}
