import { Award, FileText, ImageDown, RotateCcw, Upload } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import defaultAopeLogo from '../assets/aope-logo.svg';
import type {
  Bird,
  BirdModality,
  Stage,
  StageCertificateTheme,
  StageEntry,
} from '../types/championship';
import {
  buildBotanicalCornerDataUrl,
  buildCertificateWatermarkDataUrl,
  buildDarkGoldLuxuryBackdropDataUrl,
  buildDarkGoldMetricsCornerDataUrl,
  buildDarkGoldSealDataUrl,
  buildGoldAopeCrestDataUrl,
} from '../utils/certificateBackdrop';
import {
  type CertificateData,
  exportCertificateToPdf,
  exportCertificateToPng,
  getCertificateCustomBackgroundColor,
  getCertificateCustomWatermarkUrl,
  getCustomSealCertificateTemplateUrl,
  hexToRgba,
  isMataNorteMegaTorneioStage,
  loadGoldLuxuryWatermarkCanvas,
  normalizeSingleLineAddress,
  prepareCertificateWatermarkCanvas,
  prepareCustomSealTemplateWithoutAope,
  prepareTransparentCertificateLogoCanvas,
  resolveCertificateLogoUrl,
  resolveEffectiveCertificateTheme,
} from '../utils/certificateExport';
import {
  loadTrimmedPresidentSignature,
  PRESIDENT_SIGNATURE_PATH,
} from '../utils/certificateSignature';
import {
  loadImageElement,
  loadWhitePresidentSignatureCanvas,
  normalizeUploadedLogoFile,
} from '../utils/reportCanvasHelpers';
import {
  computeStageRanking,
  computeTop60Ranking,
  countConcludedStages,
  formatDatePtBr,
  formatScoreValue,
  getModalityTopLimit,
  isTimeScoredModality,
} from '../utils/scoring';

const GENERAL_TOP60_FILTER_ID = '__general_top60__';

interface CertificateGeneratorCardProps {
  championshipName: string;
  seasonYear: number;
  modality?: BirdModality;
  stages: Stage[];
  birds: Bird[];
  entries: StageEntry[];
  eventLogoDataUrl?: string;
  certificateLogoDataUrl?: string;
  onUpdateCertificateLogo?: (logoDataUrl: string | undefined) => void;
  onUpdateStageCertificateTheme?: (
    stageId: string,
    theme: StageCertificateTheme
  ) => void;
  readOnly?: boolean;
  scoringPositions?: number;
  minPart1ToScore?: number;
  lockedStageId?: string;
  preferredStageFilterId?: string;
}

interface QualifyingRecord {
  key: string;
  isGeneralRanking?: boolean;
  stage?: Stage;
  bird: Bird;
  stakeNumber: string;
  position: number;
  points: number;
  part1Songs: number;
  part2Songs: number;
  stagesDisputed?: number;
  concludedStagesCount?: number;
}

export function CertificateGeneratorCard({
  championshipName,
  seasonYear,
  modality,
  stages,
  birds,
  entries,
  eventLogoDataUrl,
  certificateLogoDataUrl,
  onUpdateCertificateLogo,
  onUpdateStageCertificateTheme,
  readOnly = false,
  scoringPositions = 30,
  minPart1ToScore = 1,
  lockedStageId,
  preferredStageFilterId,
}: CertificateGeneratorCardProps) {
  const isTimeModality = isTimeScoredModality(modality);
  const customSealTemplateUrl = getCustomSealCertificateTemplateUrl(modality);
  const isCustomSealTemplate = Boolean(customSealTemplateUrl);
  const canEditLogo = Boolean(onUpdateCertificateLogo);
  const isMataNorteChampionship = isMataNorteMegaTorneioStage(championshipName);
  const standardPositionsLimit = Math.min(
    isCustomSealTemplate ? 30 : getModalityTopLimit(modality),
    scoringPositions
  );

  const [stageFilterId, setStageFilterId] = useState<string>(
    () => lockedStageId ?? preferredStageFilterId ?? 'all'
  );

  const activeFilterStageName = useMemo(() => {
    const targetId = lockedStageId ?? stageFilterId;
    if (!targetId || targetId === 'all' || targetId === GENERAL_TOP60_FILTER_ID) {
      return undefined;
    }
    return stages.find((s) => s.id === targetId)?.name;
  }, [lockedStageId, stageFilterId, stages]);

  const isTop60CertificateContext =
    isMataNorteChampionship || isMataNorteMegaTorneioStage(activeFilterStageName);

  const certificatePositionsLimit = isTop60CertificateContext
    ? Math.max(60, scoringPositions)
    : standardPositionsLimit;

  const [maxPosition, setMaxPosition] = useState<number>(certificatePositionsLimit);
  const [generalCertificateTheme, setGeneralCertificateTheme] =
    useState<StageCertificateTheme>('flag');
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [exportingType, setExportingType] = useState<'png' | 'pdf' | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string>(PRESIDENT_SIGNATURE_PATH);
  const [whiteSignatureUrl, setWhiteSignatureUrl] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const addressRef = useRef<HTMLParagraphElement | null>(null);
  const customTemplateContainerRef = useRef<HTMLDivElement | null>(null);
  const [addressFontPx, setAddressFontPx] = useState<number>(12);
  const [customPreviewScale, setCustomPreviewScale] = useState<number>(0.75);

  useEffect(() => {
    setMaxPosition(certificatePositionsLimit);
  }, [certificatePositionsLimit]);

  useEffect(() => {
    if (lockedStageId) {
      setStageFilterId(lockedStageId);
    }
  }, [lockedStageId]);

  useEffect(() => {
    if (!isMataNorteChampionship && stageFilterId === GENERAL_TOP60_FILTER_ID) {
      setStageFilterId('all');
    }
  }, [isMataNorteChampionship, stageFilterId]);

  useEffect(() => {
    if (lockedStageId) return;
    if (preferredStageFilterId) {
      if (preferredStageFilterId === GENERAL_TOP60_FILTER_ID && !isMataNorteChampionship) {
        return;
      }
      setStageFilterId(preferredStageFilterId);
    } else {
      setStageFilterId((prev) =>
        prev === GENERAL_TOP60_FILTER_ID ? 'all' : prev
      );
    }
  }, [lockedStageId, preferredStageFilterId, isMataNorteChampionship]);

  const cornerOrnamentUrl = useMemo(() => buildBotanicalCornerDataUrl(), []);
  const watermarkUrl = useMemo(() => buildCertificateWatermarkDataUrl(), []);
  const darkGoldBackdropUrl = useMemo(
    () => buildDarkGoldLuxuryBackdropDataUrl(1200, 896),
    []
  );
  const darkGoldCornerUrl = useMemo(
    () => buildDarkGoldMetricsCornerDataUrl(),
    []
  );
  const darkGoldSealUrl = useMemo(() => buildDarkGoldSealDataUrl(), []);
  const goldAopeCrestUrl = useMemo(() => buildGoldAopeCrestDataUrl(), []);
  const customWatermarkRawUrl = getCertificateCustomWatermarkUrl(modality);
  const customBackgroundColor = getCertificateCustomBackgroundColor(modality);
  const [customWatermarkUrl, setCustomWatermarkUrl] = useState<string | null>(
    customWatermarkRawUrl && !customWatermarkRawUrl.toLowerCase().endsWith('.jpg')
      ? customWatermarkRawUrl
      : null
  );
  const [goldWatermarkUrl, setGoldWatermarkUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadTrimmedPresidentSignature().then((res) => {
      if (active && res?.dataUrl) {
        setSignatureUrl(res.dataUrl);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!customWatermarkRawUrl) {
      setCustomWatermarkUrl(null);
      return;
    }
    if (!customWatermarkRawUrl.toLowerCase().endsWith('.jpg')) {
      setCustomWatermarkUrl(customWatermarkRawUrl);
    } else {
      setCustomWatermarkUrl(null);
    }
    let active = true;
    void loadImageElement(customWatermarkRawUrl).then((img) => {
      if (!active || !img || img.naturalWidth === 0) return;
      const prepared = prepareCertificateWatermarkCanvas(img);
      if (prepared instanceof HTMLCanvasElement) {
        try {
          setCustomWatermarkUrl(prepared.toDataURL('image/png'));
        } catch {
          setCustomWatermarkUrl(customWatermarkRawUrl);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [customWatermarkRawUrl]);

  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => a.stageNumber - b.stageNumber),
    [stages]
  );

  const clampedMaxPosition = useMemo(() => {
    const val = Math.floor(Number(maxPosition));
    if (!Number.isFinite(val)) return certificatePositionsLimit;
    return Math.max(1, Math.min(certificatePositionsLimit, val));
  }, [maxPosition, certificatePositionsLimit]);

  const effectiveStageFilterId = lockedStageId ?? stageFilterId;

  const qualifyingRecords: QualifyingRecord[] = useMemo(() => {
    if (effectiveStageFilterId === GENERAL_TOP60_FILTER_ID && !lockedStageId) {
      const generalRows = computeTop60Ranking(orderedStages, entries, birds, {
        scoringPositions: Math.max(60, scoringPositions),
        minPart1ToScore,
      });
      const concludedStagesCount = countConcludedStages(
        orderedStages,
        entries,
        minPart1ToScore
      );
      return generalRows
        .filter((row) => row.position >= 1 && row.position <= clampedMaxPosition)
        .map((row) => ({
          key: `${GENERAL_TOP60_FILTER_ID}::${row.bird.id}`,
          isGeneralRanking: true,
          bird: row.bird,
          stakeNumber: '',
          position: row.position,
          points: row.totalPoints,
          part1Songs: row.totalPart1Songs,
          part2Songs: row.totalPart2Songs,
          stagesDisputed: row.stagesDisputed,
          concludedStagesCount,
        }));
    }

    const targetStages =
      effectiveStageFilterId === 'all'
        ? orderedStages
        : orderedStages.filter((s) => s.id === effectiveStageFilterId);

    const list: QualifyingRecord[] = [];
    for (const stage of targetStages) {
      const ranked = computeStageRanking(stage, entries, birds, {
        scoringPositions,
        minPart1ToScore,
      });
      for (const row of ranked) {
        if (row.entry.part1Songs < minPart1ToScore) continue;
        if (row.position >= 1 && row.position <= clampedMaxPosition) {
          list.push({
            key: `${stage.id}::${row.bird.id}`,
            stage,
            bird: row.bird,
            stakeNumber: row.entry.stakeNumber,
            position: row.position,
            points: row.points,
            part1Songs: row.entry.part1Songs,
            part2Songs: row.entry.part2Songs,
          });
        }
      }
    }

    return list.sort((a, b) => {
      const stageA = a.stage?.stageNumber ?? 0;
      const stageB = b.stage?.stageNumber ?? 0;
      if (stageA !== stageB) {
        return stageB - stageA;
      }
      return a.position - b.position;
    });
  }, [
    orderedStages,
    effectiveStageFilterId,
    lockedStageId,
    entries,
    birds,
    clampedMaxPosition,
    scoringPositions,
    minPart1ToScore,
  ]);

  useEffect(() => {
    if (qualifyingRecords.length === 0) {
      if (selectedKey !== '') setSelectedKey('');
      return;
    }
    if (!qualifyingRecords.some((r) => r.key === selectedKey)) {
      setSelectedKey(qualifyingRecords[0].key);
    }
  }, [qualifyingRecords, selectedKey]);

  const activeRecord = useMemo(
    () => qualifyingRecords.find((r) => r.key === selectedKey) ?? null,
    [qualifyingRecords, selectedKey]
  );

  const themeTargetStage = useMemo(() => {
    if (effectiveStageFilterId === GENERAL_TOP60_FILTER_ID) return null;
    if (activeRecord?.stage) return activeRecord.stage;
    if (effectiveStageFilterId !== 'all') {
      return orderedStages.find((s) => s.id === effectiveStageFilterId) ?? null;
    }
    return orderedStages[0] ?? null;
  }, [activeRecord, effectiveStageFilterId, orderedStages]);

  const effectiveCertificateLogoUrl = resolveCertificateLogoUrl({
    championshipName,
    modality,
    stageName: themeTargetStage?.name,
    stageLogoDataUrl: themeTargetStage?.logoDataUrl,
    eventLogoDataUrl,
    certificateLogoDataUrl,
  });

  const [preparedLogoUrl, setPreparedLogoUrl] = useState<string | undefined>(
    effectiveCertificateLogoUrl
  );
  const [cleanedCustomTemplateUrl, setCleanedCustomTemplateUrl] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!effectiveCertificateLogoUrl) {
      setPreparedLogoUrl(undefined);
      return;
    }
    setPreparedLogoUrl(effectiveCertificateLogoUrl);
    let active = true;
    void loadImageElement(effectiveCertificateLogoUrl).then((img) => {
      if (!active || !img || img.naturalWidth === 0) return;
      try {
        const prepared = prepareTransparentCertificateLogoCanvas(img);
        setPreparedLogoUrl(prepared.toDataURL('image/png'));
      } catch {
        setPreparedLogoUrl(effectiveCertificateLogoUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [effectiveCertificateLogoUrl]);

  useEffect(() => {
    if (!customSealTemplateUrl || !effectiveCertificateLogoUrl) {
      setCleanedCustomTemplateUrl(null);
      return;
    }
    let active = true;
    void loadImageElement(customSealTemplateUrl).then((img) => {
      if (!active || !img || img.naturalWidth === 0) return;
      try {
        const cleaned = prepareCustomSealTemplateWithoutAope(img);
        setCleanedCustomTemplateUrl(cleaned.toDataURL('image/png'));
      } catch {
        setCleanedCustomTemplateUrl(null);
      }
    });
    return () => {
      active = false;
    };
  }, [customSealTemplateUrl, effectiveCertificateLogoUrl]);

  const activeCertificateTheme = resolveEffectiveCertificateTheme(
    modality,
    effectiveStageFilterId === GENERAL_TOP60_FILTER_ID
      ? generalCertificateTheme
      : themeTargetStage?.certificateTheme,
    themeTargetStage?.name
  );
  const isDarkGoldTheme = activeCertificateTheme === 'dark_gold';
  const usesScaled1200Layout = isDarkGoldTheme || isCustomSealTemplate;

  useEffect(() => {
    if (!isDarkGoldTheme) return;
    let active = true;
    void loadGoldLuxuryWatermarkCanvas(modality).then((canvas) => {
      if (!active || !canvas) return;
      try {
        setGoldWatermarkUrl(canvas.toDataURL('image/png'));
      } catch {
        setGoldWatermarkUrl(null);
      }
    });
    void loadWhitePresidentSignatureCanvas().then((canvas) => {
      if (!active || !canvas) return;
      try {
        setWhiteSignatureUrl(canvas.toDataURL('image/png'));
      } catch {
        setWhiteSignatureUrl(null);
      }
    });
    return () => {
      active = false;
    };
  }, [isDarkGoldTheme, modality]);

  const darkGoldCustomLogoUrl =
    effectiveCertificateLogoUrl && effectiveCertificateLogoUrl !== defaultAopeLogo
      ? (preparedLogoUrl ?? effectiveCertificateLogoUrl)
      : undefined;

  const activeStatementText = useMemo(() => {
    if (!activeRecord) return '';
    if (activeRecord.isGeneralRanking) {
      return `participou do ${championshipName}.`;
    }
    return `participou do ${activeRecord.stage?.name ?? championshipName}.`;
  }, [activeRecord, championshipName]);

  const activeCardHeadingText = useMemo(() => {
    if (!activeRecord) return '';
    if (activeRecord.isGeneralRanking) {
      return `Ranking Geral Anual · Temporada ${seasonYear}`;
    }
    const stage = activeRecord.stage;
    if (!stage) return '';
    return `Etapa ${String(stage.stageNumber).padStart(2, '0')} (${formatDatePtBr(
      stage.date
    )})${activeRecord.stakeNumber ? ` · Estaca ${activeRecord.stakeNumber}` : ''}`;
  }, [activeRecord, seasonYear]);

  const activeCardSublineText = useMemo(() => {
    if (!activeRecord) return '';
    if (activeRecord.isGeneralRanking) {
      const concluded = activeRecord.concludedStagesCount ?? 0;
      const disputed = activeRecord.stagesDisputed ?? 0;
      return `${concluded} ${concluded === 1 ? 'etapa concluída' : 'etapas concluídas'} · ${disputed} ${
        disputed === 1 ? 'participação' : 'participações'
      }`;
    }
    return activeRecord.stage?.address ?? '';
  }, [activeRecord]);

  const singleLineStageAddress = useMemo(
    () =>
      activeCardSublineText
        ? normalizeSingleLineAddress(activeCardSublineText)
        : '',
    [activeCardSublineText]
  );

  const customBirdFontPx = useMemo(() => {
    if (!usesScaled1200Layout || !activeRecord?.bird.name) return 40;
    if (typeof document === 'undefined') return 40;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return 40;
    let size = 40;
    ctx.font = `700 ${size}px Tahoma, Verdana, Geneva, sans-serif`;
    while (size > 24 && ctx.measureText(activeRecord.bird.name).width > 900) {
      size -= 2;
      ctx.font = `700 ${size}px Tahoma, Verdana, Geneva, sans-serif`;
    }
    return size;
  }, [usesScaled1200Layout, activeRecord?.bird.name]);

  useLayoutEffect(() => {
    if (!usesScaled1200Layout || !activeRecord) return;
    const el = customTemplateContainerRef.current;
    if (!el) return;

    const updateScale = () => {
      if (el.clientWidth > 0) {
        setCustomPreviewScale(el.clientWidth / 1200);
      }
    };

    updateScale();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateScale())
        : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [usesScaled1200Layout, activeRecord]);

  useLayoutEffect(() => {
    const el = addressRef.current;
    if (!el || !singleLineStageAddress) return;

    const fitAddress = () => {
      let px = usesScaled1200Layout ? 14 : window.innerWidth < 640 ? 11 : 12;
      const minPx = usesScaled1200Layout ? 8.5 : 7;
      el.style.fontSize = `${px}px`;
      while (px > minPx && el.scrollWidth > el.clientWidth + 1) {
        px -= 0.5;
        el.style.fontSize = `${px}px`;
      }
      setAddressFontPx(px);
    };

    fitAddress();
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => fitAddress())
        : null;
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [singleLineStageAddress, usesScaled1200Layout, activeRecord?.key]);

  const previewIssuedAtText = useMemo(() => {
    const now = new Date();
    return `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }, [selectedKey]);

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!canEditLogo || !onUpdateCertificateLogo) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    try {
      const normalized = await normalizeUploadedLogoFile(file);
      onUpdateCertificateLogo(normalized);
    } catch (err) {
      setLogoError(
        err instanceof Error ? err.message : 'Não foi possível carregar a logomarca.'
      );
    }
  };

  const buildCertificateData = (rec: QualifyingRecord): CertificateData => {
    const now = new Date();
    const issuedAtText = `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
    if (rec.isGeneralRanking) {
      const concluded = rec.concludedStagesCount ?? 0;
      const disputed = rec.stagesDisputed ?? 0;
      return {
        championshipName,
        seasonYear,
        modality,
        birdName: rec.bird.name,
        ownerName: rec.bird.ownerName,
        isMember: rec.bird.isMember,
        stageNumber: 0,
        stageName: championshipName,
        stageDateText: '',
        stageAddress: `${concluded} ${
          concluded === 1 ? 'etapa concluída' : 'etapas concluídas'
        } · ${disputed} ${disputed === 1 ? 'participação' : 'participações'}`,
        stakeNumber: '',
        position: rec.position,
        points: rec.points,
        part1Songs: rec.part1Songs,
        part2Songs: rec.part2Songs,
        issuedAtText,
        eventLogoDataUrl: resolveCertificateLogoUrl({
          championshipName,
          modality,
          eventLogoDataUrl,
          certificateLogoDataUrl,
        }),
        certificateTheme: generalCertificateTheme,
        statementOverride: `participou do ${championshipName}.`,
        cardHeadingOverride: `Ranking Geral Anual · Temporada ${seasonYear}`,
        filenameSlugOverride: 'top-60-geral',
      };
    }

    const stage = rec.stage!;
    return {
      championshipName,
      seasonYear,
      modality,
      birdName: rec.bird.name,
      ownerName: rec.bird.ownerName,
      isMember: rec.bird.isMember,
      stageNumber: stage.stageNumber,
      stageName: stage.name,
      stageDateText: formatDatePtBr(stage.date),
      stageAddress: stage.address,
      stakeNumber: rec.stakeNumber,
      position: rec.position,
      points: rec.points,
      part1Songs: rec.part1Songs,
      part2Songs: rec.part2Songs,
      issuedAtText,
      eventLogoDataUrl: resolveCertificateLogoUrl({
        championshipName,
        modality,
        stageName: stage.name,
        stageLogoDataUrl: stage.logoDataUrl,
        eventLogoDataUrl,
        certificateLogoDataUrl,
      }),
      certificateTheme: stage.certificateTheme,
    };
  };

  const handleDownloadPng = async (rec: QualifyingRecord) => {
    setExportingType('png');
    try {
      await exportCertificateToPng(buildCertificateData(rec));
    } finally {
      setExportingType(null);
    }
  };

  const handleDownloadPdf = async (rec: QualifyingRecord) => {
    setExportingType('pdf');
    try {
      await exportCertificateToPdf(buildCertificateData(rec));
    } finally {
      setExportingType(null);
    }
  };

  if (stages.length === 0 || birds.length === 0) {
    return null;
  }

  return (
    <section
      id="certificados-section"
      aria-label="Gerador de certificados de participação"
      className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 print:hidden"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
        <div className="flex items-start gap-2 min-w-0">
          <Award className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
              Certificados dos {certificatePositionsLimit} Primeiros Colocados
            </h2>
            <p className="text-[11px] text-slate-500">
              {lockedStageId
                ? `Disponível para os ${certificatePositionsLimit} primeiros colocados desta etapa. Selecione a ave para baixar em PNG ou PDF.`
                : `Disponível para os ${certificatePositionsLimit} primeiros colocados de cada etapa. Selecione a etapa e a ave para baixar em PNG ou PDF.`}
            </p>
          </div>
        </div>

        <span className="font-mono tabular-nums text-[11px] font-semibold text-emerald-800 shrink-0">
          {qualifyingRecords.length}{' '}
          {qualifyingRecords.length === 1 ? 'certificado disponível' : 'certificados disponíveis'}
        </span>
      </div>

      {/* Controls Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end bg-slate-50 border border-slate-200/80 rounded-lg p-2 sm:p-2.5">
        <div className="col-span-1 sm:col-span-2">
          <label
            htmlFor="cert-max-position"
            className="block text-[10px] font-semibold text-slate-600 mb-0.5"
          >
            Até Pos. (1º–{certificatePositionsLimit}º)
          </label>
          <input
            id="cert-max-position"
            type="number"
            min={1}
            max={certificatePositionsLimit}
            inputMode="numeric"
            value={maxPosition}
            onChange={(e) => setMaxPosition(Number(e.target.value))}
            className="w-full min-h-[34px] px-2 text-center font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>

        <div className="col-span-1 sm:col-span-2">
          <label
            htmlFor="cert-stage-filter"
            className="block text-[10px] font-semibold text-slate-600 mb-0.5"
          >
            Etapa
          </label>
          {lockedStageId ? (
            <div
              id="cert-stage-filter"
              className="w-full min-h-[34px] px-2 flex items-center text-xs sm:text-sm font-semibold text-slate-800 bg-slate-100 border border-slate-200 rounded-lg truncate"
            >
              {(() => {
                const st = orderedStages.find((s) => s.id === lockedStageId);
                return st
                  ? `Etapa ${String(st.stageNumber).padStart(2, '0')} — ${st.name}`
                  : 'Etapa selecionada';
              })()}
            </div>
          ) : (
            <select
              id="cert-stage-filter"
              value={stageFilterId}
              onChange={(e) => setStageFilterId(e.target.value)}
              className="w-full min-h-[34px] px-2 text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              <option value="all">Qualquer etapa</option>
              {isMataNorteChampionship && (
                <option value={GENERAL_TOP60_FILTER_ID}>Top 60 Geral Anual</option>
              )}
              {orderedStages.map((s) => (
                <option key={s.id} value={s.id}>
                  Etapa {String(s.stageNumber).padStart(2, '0')} — {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div
          className={`col-span-2 ${
            canEditLogo &&
            ((onUpdateStageCertificateTheme && themeTargetStage) ||
              effectiveStageFilterId === GENERAL_TOP60_FILTER_ID)
              ? 'sm:col-span-3'
              : canEditLogo
                ? 'sm:col-span-5'
                : (onUpdateStageCertificateTheme && themeTargetStage) ||
                    effectiveStageFilterId === GENERAL_TOP60_FILTER_ID
                  ? 'sm:col-span-5'
                  : 'sm:col-span-8'
          }`}
        >
          <label
            htmlFor="cert-record-select"
            className="block text-[10px] font-semibold text-slate-600 mb-0.5"
          >
            {effectiveStageFilterId === GENERAL_TOP60_FILTER_ID
              ? 'Ave Classificada (Top 60)'
              : 'Ave e Etapa Classificada'}
          </label>
          <select
            id="cert-record-select"
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            disabled={qualifyingRecords.length === 0}
            className="w-full min-h-[34px] px-2 text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            {qualifyingRecords.length === 0 ? (
              <option value="">Nenhuma ave entre os {clampedMaxPosition} primeiros</option>
            ) : (
              qualifyingRecords.map((rec) => (
                <option key={rec.key} value={rec.key}>
                  {rec.isGeneralRanking
                    ? `${rec.position}º Lugar · ${rec.bird.name} · Top 60 Geral (${formatScoreValue(
                        rec.part1Songs,
                        modality
                      )} / ${formatScoreValue(rec.part2Songs, modality)})`
                    : `${rec.position}º Lugar · ${rec.bird.name} · E${String(
                        rec.stage?.stageNumber ?? 0
                      ).padStart(2, '0')} (${rec.points} pts)`}
                </option>
              ))
            )}
          </select>
        </div>

        {((onUpdateStageCertificateTheme && themeTargetStage) ||
          effectiveStageFilterId === GENERAL_TOP60_FILTER_ID) && (
          <div className="col-span-2 sm:col-span-2">
            <label
              htmlFor="cert-theme-select"
              className="block text-[10px] font-semibold text-slate-600 mb-0.5"
            >
              {themeTargetStage ? 'Estilo da Etapa' : 'Estilo do Certificado'}
            </label>
            <select
              id="cert-theme-select"
              value={activeCertificateTheme}
              onChange={(e) => {
                const nextTheme = e.target.value as StageCertificateTheme;
                if (themeTargetStage && onUpdateStageCertificateTheme) {
                  onUpdateStageCertificateTheme(themeTargetStage.id, nextTheme);
                } else {
                  setGeneralCertificateTheme(nextTheme);
                }
              }}
              className="w-full min-h-[34px] px-2 text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              <option value="dark_gold">Luxo Preto &amp; Dourado</option>
              <option value="flag">
                {customSealTemplateUrl ? 'Bandeira Oficial' : 'Clássico Pergaminho'}
              </option>
            </select>
          </div>
        )}

        {canEditLogo && onUpdateCertificateLogo && (
          <div className="col-span-2 sm:col-span-3 flex items-center gap-1.5">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleLogoFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              title="Trocar logomarca nos certificados e relatórios"
              className="flex-1 min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>Trocar Logo</span>
            </button>

            {certificateLogoDataUrl !== undefined && (
              <button
                type="button"
                onClick={() => {
                  onUpdateCertificateLogo(undefined);
                  setLogoError(null);
                }}
                aria-label="Restaurar logomarca padrão nos certificados e relatórios"
                title="Restaurar logomarca padrão nos certificados e relatórios"
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-emerald-700 bg-white border border-slate-200 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {logoError && (
        <p className="text-xs font-medium text-red-700">{logoError}</p>
      )}

      {/* Empty State or Live Certificate Preview + Download Buttons */}
      {!activeRecord ? (
        <div className="bg-slate-50/70 border border-dashed border-slate-300 rounded-xl p-5 text-center text-xs sm:text-sm text-slate-600">
          Nenhuma ave classificada entre os{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {clampedMaxPosition} primeiros colocados
          </strong>{' '}
          {effectiveStageFilterId === 'all' ? 'em alguma etapa pontuada' : 'nesta etapa'} (
          {isTimeModality
            ? 'é necessário ter tempo registrado nos 10 min'
            : 'é necessário ter cantos registrados nos 10 min'}
          ).
        </div>
      ) : (
        <div className="space-y-3">
          {isDarkGoldTheme ? (
            <div
              ref={customTemplateContainerRef}
              className="relative w-full aspect-[1200/896] rounded-2xl overflow-hidden border border-[#c8a03f] shadow-md bg-[#11161d]"
            >
              <div
                style={{
                  width: 1200,
                  height: 896,
                  transform: `scale(${customPreviewScale})`,
                  transformOrigin: 'top left',
                  fontFamily: 'Tahoma, Verdana, Geneva, sans-serif',
                }}
                className="relative select-none text-center"
              >
                <img
                  src={darkGoldBackdropUrl}
                  alt={`Certificado luxo preto e dourado ${modality ?? ''}`}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />

                {goldWatermarkUrl && (
                  <div
                    style={{ left: 320, top: 224, width: 560, height: 580 }}
                    className="absolute flex items-center justify-center pointer-events-none"
                  >
                    <img
                      src={goldWatermarkUrl}
                      alt=""
                      aria-hidden="true"
                      style={{ opacity: 0.36 }}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                )}

                {darkGoldCustomLogoUrl ? (
                  <div
                    style={{ left: 370, top: 46, width: 460, height: 140 }}
                    className="absolute flex items-center justify-center bg-transparent overflow-hidden pointer-events-none"
                  >
                    <img
                      src={darkGoldCustomLogoUrl}
                      alt="Logomarca do certificado"
                      className="max-w-full max-h-full object-contain bg-transparent"
                    />
                  </div>
                ) : (
                  <div
                    style={{ left: 455, top: 48, width: 290, height: 132 }}
                    className="absolute flex items-center justify-center bg-transparent overflow-hidden pointer-events-none"
                  >
                    <img
                      src={goldAopeCrestUrl}
                      alt="Brasão AOPE"
                      className="max-w-full max-h-full object-contain bg-transparent"
                    />
                  </div>
                )}

                <p
                  style={{ top: 199, fontSize: '14.5px' }}
                  className="absolute inset-x-0 px-[120px] font-bold uppercase text-[#f1dd9e] leading-none truncate"
                >
                  {championshipName} · Temporada {seasonYear}
                </p>

                <h3
                  style={{
                    top: 221,
                    fontSize: '35px',
                    backgroundImage:
                      'linear-gradient(180deg, #faeaad 0%, #e2b959 55%, #c08e2c 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.72))',
                  }}
                  className="absolute inset-x-0 font-bold leading-none"
                >
                  CERTIFICADO DE PARTICIPAÇÃO
                </h3>

                <p
                  style={{ top: 289, fontSize: '17.5px' }}
                  className="absolute inset-x-0 italic font-medium text-[#e2e8f0] leading-none"
                >
                  Certificamos oficialmente que a ave competidora
                </p>

                <p
                  style={{
                    top: 352 - Math.round(customBirdFontPx * 0.8),
                    fontSize: `${customBirdFontPx}px`,
                    textShadow: '0 1.5px 4px rgba(0, 0, 0, 0.65)',
                  }}
                  className="absolute inset-x-0 px-[120px] font-bold text-[#f4d57f] leading-none truncate"
                >
                  {activeRecord.bird.name}
                </p>

                <p
                  style={{ top: 369, fontSize: '17.5px' }}
                  className="absolute inset-x-0 px-[140px] font-bold text-[#f8fafc] leading-none truncate"
                >
                  Proprietário: {activeRecord.bird.ownerName}
                </p>

                <p
                  style={{ top: 405, fontSize: '16.5px', lineHeight: '21px' }}
                  className="absolute left-[150px] w-[900px] italic text-[#e2e8f0]"
                >
                  {activeStatementText}
                </p>

                {/* Dark Frosted Glass Metrics Card with Gold Border & Corner Filigree */}
                <div
                  style={{
                    left: 114,
                    top: 456,
                    width: 972,
                    height: 162,
                    borderRadius: 14,
                    border: '1.5px solid rgba(218, 179, 82, 0.88)',
                    background:
                      'linear-gradient(135deg, rgba(15, 20, 27, 0.86) 0%, rgba(24, 31, 41, 0.80) 50%, rgba(13, 17, 23, 0.88) 100%)',
                    boxShadow: '0 8px 18px rgba(0, 0, 0, 0.6)',
                  }}
                  className="absolute pointer-events-none"
                >
                  <div
                    style={{
                      inset: 4,
                      borderRadius: 11,
                      border: '0.75px solid rgba(235, 204, 118, 0.28)',
                    }}
                    className="absolute"
                  />
                  <div
                    style={{
                      left: 46,
                      right: 46,
                      top: 74,
                      height: 1,
                      backgroundColor: 'rgba(218, 179, 82, 0.32)',
                    }}
                    className="absolute"
                  />
                  <img
                    src={darkGoldCornerUrl}
                    alt=""
                    aria-hidden="true"
                    style={{ left: 7, top: 7, width: 46, height: 46 }}
                    className="absolute"
                  />
                  <img
                    src={darkGoldCornerUrl}
                    alt=""
                    aria-hidden="true"
                    style={{
                      right: 7,
                      top: 7,
                      width: 46,
                      height: 46,
                      transform: 'scaleX(-1)',
                    }}
                    className="absolute"
                  />
                  <img
                    src={darkGoldCornerUrl}
                    alt=""
                    aria-hidden="true"
                    style={{
                      left: 7,
                      bottom: 7,
                      width: 46,
                      height: 46,
                      transform: 'scaleY(-1)',
                    }}
                    className="absolute"
                  />
                  <img
                    src={darkGoldCornerUrl}
                    alt=""
                    aria-hidden="true"
                    style={{
                      right: 7,
                      bottom: 7,
                      width: 46,
                      height: 46,
                      transform: 'scale(-1, -1)',
                    }}
                    className="absolute"
                  />
                </div>

                <p
                  style={{ top: 474, fontSize: '16.5px' }}
                  className="absolute left-[114px] w-[972px] font-bold text-white leading-none"
                >
                  {activeCardHeadingText}
                </p>

                {singleLineStageAddress && (
                  <p
                    ref={addressRef}
                    style={{ top: 500, fontSize: `${addressFontPx}px` }}
                    className="absolute left-[162px] w-[876px] text-[#cbd5e1] whitespace-nowrap overflow-hidden leading-none"
                  >
                    {singleLineStageAddress}
                  </p>
                )}

                <div
                  style={{ top: 549, left: 114, width: 972 }}
                  className="absolute grid grid-cols-4 text-center"
                >
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#d9be7a] leading-none"
                    >
                      COLOCAÇÃO
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-[#f3d47f] leading-none"
                    >
                      {activeRecord.position}º Lugar
                    </p>
                  </div>
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#d9be7a] leading-none"
                    >
                      PONTUAÇÃO
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-[#f3d47f] leading-none"
                    >
                      {activeRecord.points} pts
                    </p>
                  </div>
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#d9be7a] leading-none"
                    >
                      {isTimeModality ? 'TEMPO 10 MIN' : 'CANTOS 10 MIN'}
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-white leading-none"
                    >
                      {formatScoreValue(activeRecord.part1Songs, modality)}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#d9be7a] leading-none"
                    >
                      {isTimeModality ? 'TEMPO 15 MIN' : 'CANTOS 15 MIN'}
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-white leading-none"
                    >
                      {formatScoreValue(activeRecord.part2Songs, modality)}
                    </p>
                  </div>
                </div>

                {/* Bottom White Signature & Official Footer */}
                <div
                  style={{ left: 505, top: 730, width: 190, height: 76 }}
                  className="absolute flex items-end justify-center"
                >
                  {whiteSignatureUrl && (
                    <img
                      src={whiteSignatureUrl}
                      alt="Assinatura Presidente AOPE"
                      className="pointer-events-none select-none max-w-full max-h-full object-contain"
                    />
                  )}
                </div>

                <p
                  style={{ top: 816, fontSize: '15.5px' }}
                  className="absolute inset-x-0 font-bold text-[#f8fafc] leading-none"
                >
                  Presidente AOPE
                </p>

                <p
                  style={{ top: 839, fontSize: '11.5px' }}
                  className="absolute inset-x-0 text-[#cbd5e1] leading-none"
                >
                  Emitido em {previewIssuedAtText} · Canto &amp; Fibra · Documento Oficial
                </p>

                {/* Bottom-Right Gold Rosette Seal with Black Ribbons */}
                <img
                  src={darkGoldSealUrl}
                  alt=""
                  aria-hidden="true"
                  style={{ left: 953.5, top: 640.16, width: 154, height: 175.56 }}
                  className="absolute pointer-events-none select-none"
                />
                <div
                  style={{
                    left: 1030.5,
                    top: 711,
                    color: '#7c500f',
                    textShadow: '0 1.2px 0 rgba(255, 243, 184, 0.58)',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center pointer-events-none"
                >
                  <div className="inline-flex items-start justify-center font-bold leading-none">
                    <span
                      style={{
                        fontSize:
                          String(activeRecord.position).length >= 2 ? '23px' : '26px',
                      }}
                    >
                      {activeRecord.position}
                    </span>
                    <span
                      style={{
                        fontSize:
                          String(activeRecord.position).length >= 2 ? '14px' : '15.5px',
                        marginLeft: '1.5px',
                        marginTop: '1px',
                      }}
                    >
                      º
                    </span>
                  </div>
                  <span
                    style={{ fontSize: '13.5px', marginTop: '4px' }}
                    className="font-bold leading-none tracking-tight"
                  >
                    LUGAR
                  </span>
                </div>
              </div>
            </div>
          ) : customSealTemplateUrl ? (
            <div
              ref={customTemplateContainerRef}
              className="relative w-full aspect-[1200/896] rounded-2xl overflow-hidden border border-[#b8860b] shadow-sm bg-[#fdfaf2]"
            >
              <div
                style={{
                  width: 1200,
                  height: 896,
                  transform: `scale(${customPreviewScale})`,
                  transformOrigin: 'top left',
                  fontFamily: 'Tahoma, Verdana, Geneva, sans-serif',
                }}
                className="relative select-none text-center"
              >
                <img
                  src={
                    effectiveCertificateLogoUrl
                      ? (cleanedCustomTemplateUrl ?? customSealTemplateUrl)
                      : customSealTemplateUrl
                  }
                  alt={`Certificado oficial ${modality ?? ''}`}
                  style={{ opacity: 0.84 }}
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />

                {effectiveCertificateLogoUrl && (
                  <div
                    style={{
                      left: 330,
                      top: 32,
                      width: 540,
                      height: 150,
                    }}
                    className="absolute flex items-center justify-center bg-transparent pointer-events-none"
                  >
                    <img
                      src={preparedLogoUrl ?? effectiveCertificateLogoUrl}
                      alt="Logomarca do certificado"
                      className="max-w-full max-h-full object-contain bg-transparent"
                    />
                  </div>
                )}

                {/* Soft ivory wash behind central text area for crisp legibility */}
                <div
                  style={{
                    background:
                      'radial-gradient(480px 225px at 600px 385px, rgba(253, 250, 242, 0.58) 0%, rgba(253, 250, 242, 0.36) 60%, rgba(253, 250, 242, 0) 100%)',
                  }}
                  className="absolute inset-0 pointer-events-none"
                />

                {/* Gentle ivory wash behind bottom-center signature and footer */}
                <div
                  style={{
                    background:
                      'radial-gradient(260px 72px at 600px 800px, rgba(253, 250, 242, 0.44) 0%, rgba(253, 250, 242, 0.22) 65%, rgba(253, 250, 242, 0) 100%)',
                  }}
                  className="absolute inset-0 pointer-events-none"
                />

                {/* Brighter frosted metrics card interior */}
                <div
                  style={{
                    left: 115,
                    top: 456,
                    width: 970,
                    height: 160,
                    borderRadius: 16,
                    backgroundColor: 'rgba(255, 253, 248, 0.44)',
                  }}
                  className="absolute pointer-events-none"
                />

                <p
                  style={{ top: 198, fontSize: '14.5px' }}
                  className="absolute inset-x-0 px-[120px] font-bold uppercase text-[#0f172a] leading-none truncate"
                >
                  {championshipName} · Temporada {seasonYear}
                </p>

                <h3
                  style={{
                    top: 221,
                    fontSize: '34px',
                    textShadow: '0 1.5px 2.5px rgba(184, 134, 11, 0.28)',
                  }}
                  className="absolute inset-x-0 font-bold text-[#12402b] leading-none"
                >
                  CERTIFICADO DE PARTICIPAÇÃO
                </h3>

                <p
                  style={{ top: 289, fontSize: '17.5px' }}
                  className="absolute inset-x-0 italic font-medium text-[#0f172a] leading-none"
                >
                  Certificamos oficialmente que a ave competidora
                </p>

                <p
                  style={{
                    top: 352 - Math.round(customBirdFontPx * 0.8),
                    fontSize: `${customBirdFontPx}px`,
                  }}
                  className="absolute inset-x-0 px-[120px] font-bold text-[#113d29] leading-none truncate"
                >
                  {activeRecord.bird.name}
                </p>

                <p
                  style={{ top: 369, fontSize: '17.5px' }}
                  className="absolute inset-x-0 px-[140px] font-bold text-[#0f172a] leading-none truncate"
                >
                  Proprietário: {activeRecord.bird.ownerName}
                </p>

                <p
                  style={{ top: 405, fontSize: '16.5px', lineHeight: '21px' }}
                  className="absolute left-[150px] w-[900px] italic text-[#0f172a]"
                >
                  {activeStatementText}
                </p>

                {/* Frosted Glass Card Metadata */}
                <p
                  style={{ top: 474, fontSize: '16.5px' }}
                  className="absolute left-[114px] w-[972px] font-bold text-[#0f172a] leading-none"
                >
                  {activeCardHeadingText}
                </p>

                {singleLineStageAddress && (
                  <p
                    ref={addressRef}
                    style={{ top: 500, fontSize: `${addressFontPx}px` }}
                    className="absolute left-[138px] w-[924px] text-[#1e293b] whitespace-nowrap overflow-hidden leading-none"
                  >
                    {singleLineStageAddress}
                  </p>
                )}

                <div
                  style={{ top: 549, left: 114, width: 972 }}
                  className="absolute grid grid-cols-4 text-center"
                >
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#334155] leading-none"
                    >
                      COLOCAÇÃO
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-[#0f172a] leading-none"
                    >
                      {activeRecord.position}º Lugar
                    </p>
                  </div>
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#334155] leading-none"
                    >
                      PONTUAÇÃO
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-[#1b5e20] leading-none"
                    >
                      {activeRecord.points} pts
                    </p>
                  </div>
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#334155] leading-none"
                    >
                      {isTimeModality ? 'TEMPO 10 MIN' : 'CANTOS 10 MIN'}
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-[#0f172a] leading-none"
                    >
                      {formatScoreValue(activeRecord.part1Songs, modality)}
                    </p>
                  </div>
                  <div>
                    <p
                      style={{ fontSize: '12px' }}
                      className="font-semibold uppercase text-[#334155] leading-none"
                    >
                      {isTimeModality ? 'TEMPO 15 MIN' : 'CANTOS 15 MIN'}
                    </p>
                    <p
                      style={{ fontSize: '25px', marginTop: '12px' }}
                      className="font-bold text-[#0c4a6e] leading-none"
                    >
                      {formatScoreValue(activeRecord.part2Songs, modality)}
                    </p>
                  </div>
                </div>

                {/* Bottom Signature & Official Footer */}
                <div
                  style={{ left: 505, top: 730, width: 190, height: 76 }}
                  className="absolute flex items-end justify-center"
                >
                  <img
                    src={signatureUrl}
                    alt="Assinatura Presidente AOPE"
                    className="pointer-events-none select-none max-w-full max-h-full object-contain"
                  />
                </div>

                <p
                  style={{ top: 816, fontSize: '15.5px' }}
                  className="absolute inset-x-0 font-bold text-[#0f172a] leading-none"
                >
                  Presidente AOPE
                </p>

                <p
                  style={{ top: 839, fontSize: '11.5px' }}
                  className="absolute inset-x-0 text-[#1e293b] leading-none"
                >
                  Emitido em {previewIssuedAtText} · Canto &amp; Fibra · Documento Oficial
                </p>

                {/* Bottom-Right Gold Rosette Seal (1º .. 30º LUGAR) */}
                <div
                  style={{
                    left: 1030.5,
                    top: 711,
                    color: '#7c500f',
                    textShadow: '0 1.2px 0 rgba(255, 243, 184, 0.58)',
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center pointer-events-none"
                >
                  <div className="inline-flex items-start justify-center font-bold leading-none">
                    <span
                      style={{
                        fontSize:
                          String(activeRecord.position).length >= 2 ? '23px' : '26px',
                      }}
                    >
                      {activeRecord.position}
                    </span>
                    <span
                      style={{
                        fontSize:
                          String(activeRecord.position).length >= 2 ? '14px' : '15.5px',
                        marginLeft: '1.5px',
                        marginTop: '1px',
                      }}
                    >
                      º
                    </span>
                  </div>
                  <span
                    style={{ fontSize: '13.5px', marginTop: '4px' }}
                    className="font-bold leading-none tracking-tight"
                  >
                    LUGAR
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* Formal Classic Parchment Certificate Template Preview */
            <div
              style={customBackgroundColor ? { backgroundColor: customBackgroundColor } : undefined}
              className={`relative overflow-hidden rounded-2xl p-2 sm:p-3 border-[2px] border-[#b8860b] shadow-sm ${
                customBackgroundColor
                  ? ''
                  : 'bg-[radial-gradient(circle_at_50%_45%,#fdfaf2_0%,#f8f3e4_68%,#efe6cf_100%)]'
              }`}
            >
              {/* Evident centered watermark illustration */}
              {(customWatermarkRawUrl ? customWatermarkUrl : watermarkUrl) && (
                <img
                  src={customWatermarkRawUrl ? customWatermarkUrl! : watermarkUrl}
                  alt=""
                  aria-hidden="true"
                  className={
                    customWatermarkRawUrl
                      ? 'pointer-events-none select-none absolute inset-0 m-auto w-[64%] max-w-[460px] max-h-[82%] object-contain opacity-[0.34]'
                      : 'pointer-events-none select-none absolute inset-0 m-auto w-[78%] max-w-[500px] object-contain opacity-100'
                  }
                />
              )}

              {/* Four Botanical Corner Ornaments (Forest Green & Aged Gold) */}
              <img
                src={cornerOrnamentUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-1 left-1 w-16 h-16 sm:w-24 sm:h-24"
              />
              <img
                src={cornerOrnamentUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute top-1 right-1 w-16 h-16 sm:w-24 sm:h-24 -scale-x-100"
              />
              <img
                src={cornerOrnamentUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute bottom-1 left-1 w-16 h-16 sm:w-24 sm:h-24 -scale-y-100"
              />
              <img
                src={cornerOrnamentUrl}
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute bottom-1 right-1 w-16 h-16 sm:w-24 sm:h-24 -scale-x-100 -scale-y-100"
              />

              <div className="relative z-10 border border-[#d4af37] rounded-xl px-4 pt-6 pb-3 sm:px-10 sm:pt-7 sm:pb-4 text-center space-y-2.5">
                {/* Top-Center Event Logo */}
                <div className="flex justify-center">
                  {effectiveCertificateLogoUrl ? (
                    <div className="h-28 sm:h-36 flex items-center justify-center bg-transparent">
                      <img
                        src={preparedLogoUrl ?? effectiveCertificateLogoUrl}
                        alt="Logomarca do certificado"
                        className="max-h-full max-w-[380px] object-contain bg-transparent"
                      />
                    </div>
                  ) : canEditLogo ? (
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="h-28 sm:h-36 px-8 border border-dashed border-[#c59b27]/60 bg-transparent hover:bg-[#fdfaf2]/50 rounded-xl inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 transition-colors cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Logomarca do Certificado</span>
                    </button>
                  ) : null}
                </div>

                <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.12em] text-[#1b4332]">
                  {championshipName} · Temporada {seasonYear}
                </p>

                <div className="space-y-1.5">
                  <h3
                    style={{ fontFamily: 'Tahoma, Verdana, Geneva, sans-serif' }}
                    className="text-xl sm:text-3xl font-bold tracking-wide text-[#14452f] drop-shadow-[0_1px_0_rgba(212,175,55,0.45)]"
                  >
                    CERTIFICADO DE PARTICIPAÇÃO
                  </h3>
                  <div className="flex items-center justify-center gap-2">
                    <span className="w-14 sm:w-20 h-[1.5px] bg-gradient-to-r from-transparent to-[#c59b27]" />
                    <span className="w-2 h-2 rotate-45 bg-[#c59b27]" />
                    <span className="w-14 sm:w-20 h-[1.5px] bg-gradient-to-l from-transparent to-[#c59b27]" />
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 italic pt-0.5">
                  Certificamos oficialmente que a ave competidora
                </p>

                <div className="space-y-0.5">
                  <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14452f]">
                    {activeRecord.bird.name}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800">
                    Proprietário: {activeRecord.bird.ownerName}
                  </p>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 max-w-2xl mx-auto">
                  {activeRecord.isGeneralRanking ? (
                    <>
                      participou do{' '}
                      <strong className="text-slate-900">{championshipName}</strong>.
                    </>
                  ) : (
                    <>
                      participou do{' '}
                      <strong className="text-slate-900">
                        {activeRecord.stage?.name}
                      </strong>
                      .
                    </>
                  )}
                </p>

                {/* Centered Semitransparent Metrics Card Matching Certificate Color with Soft Shadow */}
                <div
                  style={
                    customBackgroundColor
                      ? { backgroundColor: hexToRgba(customBackgroundColor, 0.88) }
                      : undefined
                  }
                  className={`border border-[#d4af37]/50 rounded-2xl p-3.5 sm:p-4 shadow-[0_6px_20px_-6px_rgba(20,69,47,0.12)] max-w-2xl mx-auto space-y-2.5 ${
                    customBackgroundColor ? '' : 'bg-[#fdfaf1]/88'
                  }`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-900">
                      {activeCardHeadingText}
                    </p>
                    {singleLineStageAddress && (
                      <p
                        ref={addressRef}
                        style={{ fontSize: `${addressFontPx}px` }}
                        className="text-slate-600 whitespace-nowrap overflow-hidden text-ellipsis leading-snug"
                      >
                        {singleLineStageAddress}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#d4af37]/30 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        Colocação
                      </p>
                      <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-slate-900">
                        {activeRecord.position}º Lugar
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        Pontuação
                      </p>
                      <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-emerald-700">
                        {activeRecord.points} pts
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        {isTimeModality ? 'Tempo 10 min' : 'Cantos 10 min'}
                      </p>
                      <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-slate-900">
                        {formatScoreValue(activeRecord.part1Songs, modality)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        {isTimeModality ? 'Tempo 15 min' : 'Cantos 15 min'}
                      </p>
                      <p className="font-mono tabular-nums text-sm sm:text-base font-bold text-sky-700">
                        {formatScoreValue(activeRecord.part2Songs, modality)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Signature & Official Footer */}
                <div className="pt-3 sm:pt-4 flex flex-col items-center">
                  <img
                    src={signatureUrl}
                    alt="Assinatura Presidente AOPE"
                    className="pointer-events-none select-none h-11 sm:h-14 w-auto object-contain -mb-1"
                  />
                  <p className="text-xs sm:text-sm font-bold text-slate-900">Presidente AOPE</p>
                  <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                    Emitido em {previewIssuedAtText} · Canto &amp; Fibra · Documento Oficial
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Export Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-0.5">
            <p className="text-[11px] text-slate-500">
              Modelo pronto para envio digital (PNG) ou impressão paisagem (PDF A4).
            </p>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => void handleDownloadPng(activeRecord)}
                className="flex-1 sm:flex-none min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {exportingType === 'png' ? 'Gerando...' : 'Baixar PNG'}
                </span>
              </button>

              <button
                type="button"
                disabled={exportingType !== null}
                onClick={() => void handleDownloadPdf(activeRecord)}
                className="flex-1 sm:flex-none min-h-[34px] px-3 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{exportingType === 'pdf' ? 'Gerando...' : 'Baixar PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
