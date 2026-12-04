import type { PngColumn } from './reportExport';
import {
  drawAutoFittedCellText,
  drawHighlightedAutoSizedLine,
  drawTwoLineHeaderText,
  type HighlightSegment,
  loadImageElement,
  splitHighlightedTokens,
  trimTransparentImageCanvas,
} from './reportCanvasHelpers';

const CANARIO_BACKDROP_URL = '/assets/aistudio/CTVerdadeiro_c322a937.jpg';
const AOPE_HEADER_REF_URL = '/assets/aistudio/23.Etapa.08.11.26..._93aa1413.png';

function extractReferenceAopeLogoCanvas(
  refImg: HTMLImageElement | null
): HTMLCanvasElement | null {
  if (!refImg || refImg.naturalWidth < 1414 || refImg.naturalHeight < 240) {
    return null;
  }

  try {
    const sx = 1;
    const sy = 30;
    const sw = 463;
    const sh = 167;
    const offscreen = document.createElement('canvas');
    offscreen.width = sw;
    offscreen.height = sh;
    const octx = offscreen.getContext('2d');
    if (!octx) return null;

    octx.drawImage(refImg, sx, sy, sw, sh, 0, 0, sw, sh);
    const imgData = octx.getImageData(0, 0, sw, sh);
    const data = imgData.data;

    const visited = new Uint8Array(sw * sh);
    const queue = new Int32Array(sw * sh);
    let head = 0;
    let tail = 0;

    const isBlackBg = (idx: number) =>
      data[idx] <= 12 && data[idx + 1] <= 12 && data[idx + 2] <= 12;

    const tryEnqueue = (x: number, y: number) => {
      const p = y * sw + x;
      if (visited[p]) return;
      if (isBlackBg(p * 4)) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < sw; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      tryEnqueue(0, y);
      tryEnqueue(sw - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      data[p * 4 + 3] = 0;
      const x = p % sw;
      const y = (p - x) / sw;
      if (x > 0) tryEnqueue(x - 1, y);
      if (x + 1 < sw) tryEnqueue(x + 1, y);
      if (y > 0) tryEnqueue(x, y - 1);
      if (y + 1 < sh) tryEnqueue(x, y + 1);
    }

    octx.putImageData(imgData, 0, 0);
    return offscreen;
  } catch {
    return null;
  }
}

export interface CanarioPosterParams {
  filename: string;
  championshipName: string;
  seasonYear: number;
  modality?: string;
  reportTitle: string;
  stageHighlight?: string;
  resolvedLocation: string;
  issuedAtText: string;
  isDefaultAope: boolean;
  loadedCustomLogo: HTMLImageElement | null;
  whiteSignatureCanvas: HTMLCanvasElement | null;
  columns: PngColumn[];
  rows: (string | number)[][];
}

function drawPosterAopeCrest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  ctx.translate(x, y);

  const fontSize = Math.round(h * 0.92);
  const baseY = h * 0.84;
  ctx.font = `900 ${fontSize}px Tahoma, Verdana, Geneva, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const drawLetter = (char: string, lx: number) => {
    ctx.save();
    ctx.translate(lx, baseY);
    ctx.scale(1.0, 1);

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(char, 0, 0);

    const grad = ctx.createLinearGradient(0, -fontSize * 0.78, 0, 6);
    grad.addColorStop(0, '#2a3038');
    grad.addColorStop(0.5, '#12161b');
    grad.addColorStop(1, '#20262e');
    ctx.fillStyle = grad;
    ctx.fillText(char, 0, 0);
    ctx.restore();
  };

  drawLetter('A', w * 0.13);
  drawLetter('P', w * 0.67);
  drawLetter('E', w * 0.89);

  const cx = w * 0.40;
  const cy = h * 0.50;
  const rOuter = h * 0.44;
  const rInner = rOuter * 0.72;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.lineWidth = 4.4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#15191f';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.fillStyle = '#090c10';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.stroke();

  ctx.translate(cx, cy);
  const bs = rInner / 32;
  ctx.scale(bs, bs);

  ctx.beginPath();
  ctx.moveTo(-22, 16);
  ctx.quadraticCurveTo(0, 11, 22, 15);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  const birdGrad = ctx.createLinearGradient(-16, -20, 18, 14);
  birdGrad.addColorStop(0, '#ffe600');
  birdGrad.addColorStop(0.55, '#fff04d');
  birdGrad.addColorStop(1, '#fef9c3');
  ctx.fillStyle = birdGrad;
  ctx.beginPath();
  ctx.moveTo(-2, -19);
  ctx.bezierCurveTo(6, -20, 12, -16, 15, -10);
  ctx.lineTo(24, -12);
  ctx.lineTo(15, -6);
  ctx.lineTo(22, -2);
  ctx.lineTo(12, -1);
  ctx.bezierCurveTo(9, 6, 10, 13, 6, 15);
  ctx.bezierCurveTo(0, 17, -8, 15, -13, 10);
  ctx.lineTo(-26, 21);
  ctx.lineTo(-28, 16);
  ctx.lineTo(-14, 2);
  ctx.bezierCurveTo(-16, -8, -11, -17, -2, -19);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#05151b';
  ctx.beginPath();
  ctx.arc(9, -11, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function computeFlexibleCanarioColumnWidths(
  ctx: CanvasRenderingContext2D,
  columns: PngColumn[],
  rows: (string | number)[][],
  totalWidth: number,
  rowFontBase: number
): number[] {
  const baseTotal = columns.reduce((acc, c) => acc + c.width, 0) || totalWidth;
  const fallbackScale = totalWidth / baseTotal;
  if (columns.length === 0) return [];

  const ownerIdx = columns.findIndex((c) => /propriet[aá]rio/i.test(c.label));
  if (ownerIdx === -1) {
    return columns.map((c) => c.width * fallbackScale);
  }
  const birdIdx = columns.findIndex((c) => /\bave\b/i.test(c.label));

  const headerNeeds: number[] = [];
  const valueNeeds: number[] = [];

  ctx.save();
  for (let c = 0; c < columns.length; c++) {
    const col = columns[c];
    ctx.font = '800 16.5px Tahoma, Verdana, Geneva, sans-serif';
    const headerW = ctx.measureText(col.label.toUpperCase()).width * 0.92 + 18;
    headerNeeds.push(headerW);

    const cellFontSize =
      c === 0
        ? rowFontBase
        : col.emphasis === 'emerald'
          ? rowFontBase + 0.5
          : rowFontBase - 0.5;
    const cellScale = c === 0 || col.emphasis === 'emerald' ? 0.94 : 0.90;
    ctx.font = `400 ${cellFontSize}px Tahoma, Verdana, Geneva, sans-serif`;

    let maxValW = 0;
    for (let r = 0; r < rows.length; r++) {
      const valStr = String(rows[r]?.[c] ?? '');
      const w = ctx.measureText(valStr).width * cellScale + 20;
      if (w > maxValW) maxValW = w;
    }
    valueNeeds.push(maxValW);
  }
  ctx.restore();

  const widths = new Array<number>(columns.length).fill(0);
  const flexSet = new Set<number>([ownerIdx]);
  if (birdIdx !== -1 && birdIdx !== ownerIdx) {
    flexSet.add(birdIdx);
  }

  let fixedSum = 0;
  for (let c = 0; c < columns.length; c++) {
    if (flexSet.has(c)) continue;
    const minHeaderW = Math.max(c === 0 ? 54 : 68, headerNeeds[c]);
    const needW = Math.max(minHeaderW, valueNeeds[c]);
    const baseScaled = columns[c].width * fallbackScale;
    // Keep non-flex columns compact to their actual content while never starving header titles
    const w = Math.max(minHeaderW, Math.min(baseScaled, needW));
    widths[c] = w;
    fixedSum += w;
  }

  const remainingW = Math.max(120, totalWidth - fixedSum);

  if (flexSet.size === 1) {
    widths[ownerIdx] = remainingW;
  } else {
    const birdMin = Math.max(120, headerNeeds[birdIdx]);
    const ownerMin = Math.max(130, headerNeeds[ownerIdx]);
    const birdNeed = Math.max(birdMin, valueNeeds[birdIdx]);
    const ownerNeed = Math.max(ownerMin, valueNeeds[ownerIdx]);
    const needSum = birdNeed + ownerNeed;

    if (needSum <= remainingW) {
      const surplus = remainingW - needSum;
      const birdRatio = birdNeed / needSum;
      widths[birdIdx] = birdNeed + surplus * birdRatio;
      widths[ownerIdx] = remainingW - widths[birdIdx];
    } else if (birdMin + ownerMin <= remainingW) {
      const flexPool = remainingW - (birdMin + ownerMin);
      const birdExtra = Math.max(0, birdNeed - birdMin);
      const ownerExtra = Math.max(0, ownerNeed - ownerMin);
      const extraSum = birdExtra + ownerExtra || 1;
      widths[birdIdx] = birdMin + flexPool * (birdExtra / extraSum);
      widths[ownerIdx] = remainingW - widths[birdIdx];
    } else {
      widths[birdIdx] = remainingW * (birdNeed / needSum);
      widths[ownerIdx] = remainingW - widths[birdIdx];
    }
  }

  // Ensure exact totalWidth sum
  const currentSum = widths.reduce((acc, w) => acc + w, 0);
  if (Math.abs(currentSum - totalWidth) > 0.01 && currentSum > 0) {
    widths[ownerIdx] += totalWidth - currentSum;
  }

  return widths;
}

export async function renderCanarioPosterPng({
  filename,
  championshipName,
  seasonYear,
  modality,
  reportTitle,
  stageHighlight,
  resolvedLocation,
  issuedAtText,
  isDefaultAope,
  loadedCustomLogo,
  whiteSignatureCanvas,
  columns,
  rows,
}: CanarioPosterParams): Promise<void> {
  const [backdropImg, headerRefImg] = await Promise.all([
    loadImageElement(CANARIO_BACKDROP_URL),
    loadImageElement(AOPE_HEADER_REF_URL),
  ]);
  const refAopeLogoCanvas = extractReferenceAopeLogoCanvas(headerRefImg);

  await new Promise<void>((resolve, reject) => {
    // Instagram Portrait Feed 4:5 base dimensions (1080 x 1350 at 2x resolution = 2160 x 2700)
    const width = 1080;
    const targetHeight = 1350;

    const headerHeight = resolvedLocation ? 184 : 168;
    const tableHeaderHeight = 40;
    const footerHeight = 96;
    const availBodyH = targetHeight - headerHeight - tableHeaderHeight - footerHeight;
    const maxStageParticipants = 30;
    const minRowFor30 = availBodyH / maxStageParticipants;
    const minInstagramBodyH = Math.max(
      0,
      566 - headerHeight - tableHeaderHeight - footerHeight
    );
    const rowHeight =
      rows.length <= 0
        ? 42
        : rows.length > maxStageParticipants
          ? minRowFor30
          : Math.max(
              minRowFor30,
              Math.min(42, availBodyH / rows.length),
              minInstagramBodyH / rows.length
            );
    const gridHeight =
      rows.length > 0 ? Math.ceil(rows.length * rowHeight) : minInstagramBodyH;
    const bodyHeight = Math.max(gridHeight, minInstagramBodyH);
    const height = headerHeight + tableHeaderHeight + bodyHeight + footerHeight;

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas não suportado neste navegador.'));
      return;
    }

    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Top Black Header Band (#000000)
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, headerHeight);

    const logoX = 6;
    const logoY = 4;
    const logoBoxW = 432;
    const logoBoxH = headerHeight - 8;

    if (
      !isDefaultAope &&
      loadedCustomLogo &&
      loadedCustomLogo.naturalWidth > 0 &&
      loadedCustomLogo.naturalHeight > 0
    ) {
      const logoSource = trimTransparentImageCanvas(loadedCustomLogo);
      const srcW =
        logoSource instanceof HTMLCanvasElement
          ? logoSource.width
          : logoSource.naturalWidth;
      const srcH =
        logoSource instanceof HTMLCanvasElement
          ? logoSource.height
          : logoSource.naturalHeight;
      const scaleImg = Math.min(logoBoxW / srcW, logoBoxH / srcH);
      const drawW = srcW * scaleImg;
      const drawH = srcH * scaleImg;
      ctx.drawImage(
        logoSource,
        logoX + (logoBoxW - drawW) / 2,
        logoY + (logoBoxH - drawH) / 2,
        drawW,
        drawH
      );
    } else if (refAopeLogoCanvas) {
      const scaleLogo = Math.min(
        logoBoxW / refAopeLogoCanvas.width,
        logoBoxH / refAopeLogoCanvas.height
      );
      const drawW = refAopeLogoCanvas.width * scaleLogo;
      const drawH = refAopeLogoCanvas.height * scaleLogo;
      ctx.drawImage(
        refAopeLogoCanvas,
        logoX + (logoBoxW - drawW) / 2,
        logoY + (logoBoxH - drawH) / 2,
        drawW,
        drawH
      );
    } else {
      drawPosterAopeCrest(ctx, logoX, logoY, logoBoxW, logoBoxH);
    }

    const titleX = logoX + logoBoxW + 14;
    const titleMaxW = width - titleX - 20;

    const yearSuffix = championshipName.includes(String(seasonYear))
      ? ''
      : ` ${seasonYear}`;
    const rawLine1 = `${championshipName.toUpperCase()}${yearSuffix}`;
    const line1Text = /\bAOPE\b/i.test(rawLine1) ? rawLine1 : `${rawLine1} AOPE`;
    const line1Segments = splitHighlightedTokens(
      line1Text,
      /\bAOPE\b/gi,
      '#FFE600',
      '#ffffff'
    );

    const line2Text = modality
      ? `MODALIDADE ${modality.toUpperCase()}`
      : reportTitle.toUpperCase();
    const line2Segments: HighlightSegment[] = [
      { text: line2Text, color: '#ffffff' },
    ];

    const line3Text = (stageHighlight || reportTitle).toUpperCase();
    const hasStageToken = /\d+ª\s+ETAPA/i.test(line3Text);
    const line3Segments = hasStageToken
      ? splitHighlightedTokens(line3Text, /\d+ª\s+ETAPA/gi, '#FFE600', '#ffffff')
      : [{ text: line3Text, color: '#FFE600' }];

    const line1StartPx = Math.round(width * 0.035);
    const line2StartPx = Math.round(width * 0.032);
    const line3StartPx = Math.round(width * 0.031);
    const startY = resolvedLocation
      ? Math.round(headerHeight / 2 - 40)
      : Math.round(headerHeight / 2 - 22);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    drawHighlightedAutoSizedLine(
      ctx,
      line1Segments,
      titleX,
      startY,
      titleMaxW,
      line1StartPx,
      21,
      400,
      0.78
    );
    drawHighlightedAutoSizedLine(
      ctx,
      line2Segments,
      titleX,
      startY + 34,
      titleMaxW,
      line2StartPx,
      19,
      400,
      0.80
    );
    drawHighlightedAutoSizedLine(
      ctx,
      line3Segments,
      titleX,
      startY + 67,
      titleMaxW,
      line3StartPx,
      18,
      400,
      0.82
    );

    if (resolvedLocation) {
      drawTwoLineHeaderText(
        ctx,
        `LOCAL: ${resolvedLocation.toUpperCase()}`,
        titleX,
        startY + 88,
        16,
        titleMaxW,
        13,
        9,
        0.88,
        400
      );
    }
    ctx.restore();

    // 2. Solid Bright Canary Yellow Table Header Strip (#FFE600) with Bold Column Titles
    const headerBarY = headerHeight;
    const rowFontBase = Math.min(18, Math.max(12.5, rowHeight * 0.46));
    const colWidths = computeFlexibleCanarioColumnWidths(
      ctx,
      columns,
      rows,
      width,
      rowFontBase
    );

    ctx.fillStyle = '#FFE600';
    ctx.fillRect(0, headerBarY, width, tableHeaderHeight);

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, headerBarY + 0.8);
    ctx.lineTo(width, headerBarY + 0.8);
    ctx.stroke();

    let curX = 0;
    for (let c = 0; c < columns.length; c++) {
      const col = columns[c];
      const cw = colWidths[c];

      if (c > 0) {
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(curX, headerBarY);
        ctx.lineTo(curX, headerBarY + tableHeaderHeight);
        ctx.stroke();
      }

      ctx.save();
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawAutoFittedCellText(
        ctx,
        col.label.toUpperCase(),
        curX + cw / 2,
        headerBarY + tableHeaderHeight / 2 + 1,
        cw - 10,
        16.5,
        11,
        0.92,
        800
      );
      ctx.restore();

      curX += cw;
    }

    // 3. Table Body Area: 70% Opacity CTVerdadeiro Photo + Crisp White Grid Lines
    const tableBodyY = headerBarY + tableHeaderHeight;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, tableBodyY, width, bodyHeight);

    if (
      backdropImg &&
      backdropImg.naturalWidth > 0 &&
      backdropImg.naturalHeight > 0
    ) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, tableBodyY, width, bodyHeight);
      ctx.clip();

      const coverScale = Math.max(
        width / backdropImg.naturalWidth,
        bodyHeight / backdropImg.naturalHeight
      );
      const bgW = backdropImg.naturalWidth * coverScale;
      const bgH = backdropImg.naturalHeight * coverScale;
      const bgX = (width - bgW) * 0.5;
      const rawBgY = tableBodyY + bodyHeight * 0.5 - bgH * 0.44;
      const bgY = Math.max(
        tableBodyY + bodyHeight - bgH,
        Math.min(tableBodyY, rawBgY)
      );
      ctx.globalAlpha = 0.70;
      ctx.drawImage(backdropImg, bgX, bgY, bgW, bgH);
      ctx.restore();
    }

    let rowY = tableBodyY;
    rows.forEach((row, rIdx) => {
      const isScoredRow = String(row[0] ?? '').trim() !== '—';
      const podiumTier: 'gold' | 'silver' | 'bronze' | null =
        isScoredRow && rIdx === 0
          ? 'gold'
          : isScoredRow && rIdx === 1
            ? 'silver'
            : isScoredRow && rIdx === 2
              ? 'bronze'
              : null;

      if (podiumTier === 'gold') {
        ctx.fillStyle = 'rgba(180, 128, 12, 0.30)';
      } else if (podiumTier === 'silver') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      } else if (podiumTier === 'bronze') {
        ctx.fillStyle = 'rgba(154, 72, 24, 0.30)';
      } else if (rIdx % 2 === 0) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      } else {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      }
      ctx.fillRect(0, rowY, width, rowHeight);

      let cellX = 0;
      columns.forEach((col, cIdx) => {
        const cw = colWidths[cIdx];
        const valStr = String(row[cIdx] ?? '');

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
        ctx.shadowBlur = 5;

        const textX = cellX + cw / 2;
        const textY = rowY + rowHeight / 2 + 0.5;

        if (cIdx === 0) {
          ctx.fillStyle =
            podiumTier === 'gold'
              ? '#fde047'
              : podiumTier === 'silver'
                ? '#f8fafc'
                : podiumTier === 'bronze'
                  ? '#fdba74'
                  : '#ffffff';
          drawAutoFittedCellText(
            ctx,
            valStr,
            textX,
            textY,
            cw - 8,
            rowFontBase,
            10.5,
            0.94,
            400
          );
        } else if (col.emphasis === 'emerald') {
          ctx.fillStyle =
            podiumTier === 'gold'
              ? '#fef08a'
              : podiumTier === 'silver'
                ? '#ffffff'
                : podiumTier === 'bronze'
                  ? '#fed7aa'
                  : '#ffffff';
          drawAutoFittedCellText(
            ctx,
            valStr,
            textX,
            textY,
            cw - 10,
            rowFontBase + 0.5,
            10.5,
            0.94,
            400
          );
        } else {
          ctx.fillStyle =
            podiumTier === 'gold'
              ? '#fffbeb'
              : podiumTier === 'silver'
                ? '#f8fafc'
                : podiumTier === 'bronze'
                  ? '#fff7ed'
                  : '#ffffff';
          drawAutoFittedCellText(
            ctx,
            valStr,
            textX,
            textY,
            cw - 10,
            rowFontBase - 0.5,
            10,
            0.90,
            400
          );
        }
        ctx.restore();

        cellX += cw;
      });

      rowY += rowHeight;
    });

    // Crisp White Horizontal & Vertical Grid Lines + Outer Borders
    const gridBottomY = tableBodyY + gridHeight;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.25;

    ctx.beginPath();
    ctx.moveTo(0, tableBodyY);
    ctx.lineTo(width, tableBodyY);
    ctx.stroke();

    for (let r = 1; r <= rows.length; r++) {
      const ly = tableBodyY + r * rowHeight;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(width, ly);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(0.75, tableBodyY);
    ctx.lineTo(0.75, gridBottomY);
    ctx.moveTo(width - 0.75, tableBodyY);
    ctx.lineTo(width - 0.75, gridBottomY);
    ctx.stroke();

    let vx = 0;
    for (let c = 0; c < colWidths.length - 1; c++) {
      vx += colWidths[c];
      ctx.beginPath();
      ctx.moveTo(vx, tableBodyY);
      ctx.lineTo(vx, gridBottomY);
      ctx.stroke();
    }
    ctx.restore();

    // 4. Bottom Black Footer Band + White President Signature + Official Footer
    const footerStartY = tableBodyY + bodyHeight;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, footerStartY, width, footerHeight);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, footerStartY);
    ctx.lineTo(width, footerStartY);
    ctx.stroke();

    const footerY = height - 13;
    const sigTextY = footerY - 18;

    if (whiteSignatureCanvas) {
      const sigMaxW = 165;
      const sigMaxH = 48;
      const sigScale = Math.min(
        sigMaxW / whiteSignatureCanvas.width,
        sigMaxH / whiteSignatureCanvas.height
      );
      const drawW = whiteSignatureCanvas.width * sigScale;
      const drawH = whiteSignatureCanvas.height * sigScale;
      ctx.drawImage(
        whiteSignatureCanvas,
        width / 2 - drawW / 2,
        sigTextY - 10 - drawH,
        drawW,
        drawH
      );
    }

    ctx.save();
    ctx.font = '400 15px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Presidente AOPE', width / 2, sigTextY);

    ctx.font = '400 11.5px Tahoma, Verdana, Geneva, sans-serif';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.fillText(
      `Emitido em ${issuedAtText} · Canto & Fibra · Documento Oficial`,
      width / 2,
      footerY
    );
    ctx.restore();

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Não foi possível gerar a imagem PNG.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        filename.endsWith('.png') ? filename : `${filename}.png`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      resolve();
    }, 'image/png');
  });
}
