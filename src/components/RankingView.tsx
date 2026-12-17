import {
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  ImageDown,
  Lock,
  Printer,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  AOPE_OFFICIAL_LOGO_URL,
  isMataNorteMegaTorneioStage,
  resolveReportLogoUrl,
} from '../utils/certificateExport';
import type {
  Bird,
  BirdModality,
  GeneralRankingRow,
  MemberFilter,
  ModalityRules,
  Stage,
  StageCertificateTheme,
  StageEntry,
} from '../types/championship';
import {
  CANARIO_WATERMARK_URL,
  loadEnhancedWatermarkCanvas,
  loadImageElement,
  normalizeUploadedLogoFile,
  prepareTransparentLogoCanvas,
} from '../utils/reportCanvasHelpers';
import { exportReportToExcel, exportReportToPng } from '../utils/reportExport';
import {
  calculateApprovalPercent,
  computeGeneralRanking,
  computeStageRanking,
  computeTop60Ranking,
  countConcludedStages,
  filterByMemberStatus,
  formatDatePtBr,
  formatPercentPtBr,
  formatScoreValue,
  getRankingReportTopLimit,
  isTimeScoredModality,
  MAX_STAGES,
} from '../utils/scoring';
import { getModalityTheme } from '../utils/modalityTheme';
import { BirdEvolutionChart } from './BirdEvolutionChart';
import { CertificateGeneratorCard } from './CertificateGeneratorCard';
import { MemberFilterControl } from './MemberFilterControl';

interface RankingViewProps {
  championshipName: string;
  seasonYear: number;
  modality?: BirdModality;
  plannedStages?: number;
  rules?: ModalityRules;
  readOnly?: boolean;
  stages: Stage[];
  birds: Bird[];
  entries: StageEntry[];
  eventLogoDataUrl?: string;
  certificateLogoDataUrl?: string;
  rankingLogoDataUrl?: string;
  onUpdateCertificateLogo: (logoDataUrl: string | undefined) => void;
  onUpdateRankingLogo?: (logoDataUrl: string | undefined) => void;
  onUpdateStageCertificateTheme?: (
    stageId: string,
    theme: StageCertificateTheme
  ) => void;
  onOpenStageTournament: (stageId: string) => void;
}

type ReportMode = 'general' | 'top' | 'top60' | 'stage';

const FILTER_LABELS: Record<MemberFilter, string> = {
  all: 'Todos os competidores',
  members: 'Apenas Sócios',
  non_members: 'Não Sócios',
};

export function RankingView({
  championshipName,
  seasonYear,
  modality,
  plannedStages = MAX_STAGES,
  rules,
  readOnly = false,
  stages,
  birds,
  entries,
  eventLogoDataUrl,
  certificateLogoDataUrl,
  rankingLogoDataUrl,
  onUpdateCertificateLogo,
  onUpdateRankingLogo,
  onUpdateStageCertificateTheme,
  onOpenStageTournament,
}: RankingViewProps) {
  const part1Minutes = rules?.part1Minutes ?? 10;
  const part2Minutes = rules?.part2Minutes ?? 15;
  const scoringPositions = rules?.scoringPositions ?? 30;
  const minPart1ToScore = rules?.minPart1ToScore ?? 1;
  const topLimit = getRankingReportTopLimit(modality);
  const isTimeModality = isTimeScoredModality(modality);
  const isCanarioModality = modality === 'Canário-da-Terra';

  const [reportMode, setReportMode] = useState<ReportMode>('general');
  const [top60Page, setTop60Page] = useState<1 | 2>(1);
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedBirdId, setExpandedBirdId] = useState<string | null>(null);
  const [canarioWatermarkUrl, setCanarioWatermarkUrl] = useState<string | null>(null);
  const [rankingLogoError, setRankingLogoError] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [pngExportError, setPngExportError] = useState<string | null>(null);
  const rankingLogoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isCanarioModality) {
      setCanarioWatermarkUrl(null);
      return;
    }
    let active = true;
    void loadEnhancedWatermarkCanvas(CANARIO_WATERMARK_URL, [234, 179, 8], 0.54).then(
      (canvas) => {
        if (!active || !canvas) return;
        try {
          setCanarioWatermarkUrl(canvas.toDataURL('image/png'));
        } catch {
          setCanarioWatermarkUrl(CANARIO_WATERMARK_URL);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [isCanarioModality]);

  const concludedCount = useMemo(
    () => countConcludedStages(stages, entries, minPart1ToScore),
    [stages, entries, minPart1ToScore]
  );
  const maxDisputedPoints = concludedCount * scoringPositions;
  const approvalHeaderLabel =
    concludedCount > 0 ? `Aprov. (E${concludedCount})` : 'Aprov.';
  const approvalReferenceText =
    concludedCount > 0
      ? `Etapa ${concludedCount} (Teto ${maxDisputedPoints} pts)`
      : 'Aguardando etapa concluída';

  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => a.stageNumber - b.stageNumber),
    [stages]
  );

  const stageBirdCountMap = useMemo(() => {
    const birdIds = new Set(birds.map((b) => b.id));
    const counts = new Map<string, number>();
    for (const entry of entries) {
      if (!birdIds.has(entry.birdId)) continue;
      counts.set(entry.stageId, (counts.get(entry.stageId) ?? 0) + 1);
    }
    return counts;
  }, [birds, entries]);

  const [selectedStageId, setSelectedStageId] = useState<string>(() => {
    return orderedStages[0]?.id ?? '';
  });

  useEffect(() => {
    if (orderedStages.length === 0) {
      if (selectedStageId !== '') setSelectedStageId('');
      return;
    }
    if (!orderedStages.some((s) => s.id === selectedStageId)) {
      setSelectedStageId(orderedStages[0].id);
    }
  }, [orderedStages, selectedStageId]);

  const isMataNorteChampionship = isMataNorteMegaTorneioStage(championshipName);
  const mataNorteStage = useMemo(
    () => orderedStages.find((s) => isMataNorteMegaTorneioStage(s.name)) ?? null,
    [orderedStages]
  );
  const isTop60Enabled = isMataNorteChampionship || Boolean(mataNorteStage);

  useEffect(() => {
    if (!isTop60Enabled && reportMode === 'top60') {
      setReportMode('general');
    }
  }, [isTop60Enabled, reportMode]);

  const activeStage = useMemo(() => {
    if (orderedStages.length === 0) return null;
    return orderedStages.find((s) => s.id === selectedStageId) ?? orderedStages[0];
  }, [orderedStages, selectedStageId]);

  const currentReportStage = useMemo(() => {
    if (orderedStages.length === 0) return null;
    const withEntries = [...orderedStages]
      .reverse()
      .find((s) => entries.some((e) => e.stageId === s.id));
    return withEntries ?? orderedStages[orderedStages.length - 1];
  }, [orderedStages, entries]);

  const top60TargetStage =
    reportMode === 'top60'
      ? (mataNorteStage ??
          (isMataNorteChampionship
            ? (orderedStages.length === 1
                ? orderedStages[0]
                : (currentReportStage ?? orderedStages[0] ?? null))
            : null))
      : null;

  const reportLogoDataUrl = resolveReportLogoUrl({
    championshipName,
    modality,
    stageName:
      reportMode === 'stage'
        ? activeStage?.name
        : top60TargetStage?.name,
    stageLogoDataUrl:
      reportMode === 'stage'
        ? activeStage?.logoDataUrl
        : top60TargetStage?.logoDataUrl,
    rankingLogoDataUrl: reportMode === 'general' ? rankingLogoDataUrl : undefined,
    eventLogoDataUrl,
    certificateLogoDataUrl,
  });

  const canEditGeneralRankingLogo =
    reportMode === 'general' && !readOnly && Boolean(onUpdateRankingLogo);

  const handleGeneralRankingLogoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateRankingLogo) return;
    setRankingLogoError(null);
    try {
      const normalized = await normalizeUploadedLogoFile(file, {
        maxW: 800,
        maxH: 400,
      });
      onUpdateRankingLogo(normalized);
    } catch (err) {
      setRankingLogoError(
        err instanceof Error ? err.message : 'Não foi possível carregar a logomarca.'
      );
    }
  };

  const [preparedReportLogoUrl, setPreparedReportLogoUrl] = useState<string | undefined>(
    reportLogoDataUrl
  );

  useEffect(() => {
    if (!reportLogoDataUrl) {
      setPreparedReportLogoUrl(undefined);
      return;
    }
    setPreparedReportLogoUrl(reportLogoDataUrl);
    let active = true;
    void loadImageElement(reportLogoDataUrl).then((img) => {
      if (!active || !img || img.naturalWidth === 0) return;
      try {
        const prepared = prepareTransparentLogoCanvas(img);
        setPreparedReportLogoUrl(prepared.toDataURL('image/png'));
      } catch {
        setPreparedReportLogoUrl(reportLogoDataUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [reportLogoDataUrl]);

  const generalRanking: GeneralRankingRow[] = useMemo(
    () =>
      computeGeneralRanking(stages, entries, birds, {
        scoringPositions,
        minPart1ToScore,
      }),
    [stages, entries, birds, scoringPositions, minPart1ToScore]
  );

  const stageRanking = useMemo(() => {
    if (!activeStage) return [];
    return computeStageRanking(activeStage, entries, birds, {
      scoringPositions,
      minPart1ToScore,
    }).filter((r) => r.entry.part1Songs >= minPart1ToScore);
  }, [activeStage, entries, birds, scoringPositions, minPart1ToScore]);

  const generalCounts = useMemo(
    () => ({
      all: generalRanking.length,
      members: generalRanking.filter((r) => r.bird.isMember).length,
      nonMembers: generalRanking.filter((r) => !r.bird.isMember).length,
    }),
    [generalRanking]
  );

  const stageCounts = useMemo(
    () => ({
      all: stageRanking.length,
      members: stageRanking.filter((r) => r.bird.isMember).length,
      nonMembers: stageRanking.filter((r) => !r.bird.isMember).length,
    }),
    [stageRanking]
  );

  const filteredGeneral = useMemo(() => {
    const byMember = filterByMemberStatus(generalRanking, memberFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byMember;
    return byMember.filter(
      (r) =>
        r.bird.name.toLowerCase().includes(q) ||
        r.bird.ownerName.toLowerCase().includes(q)
    );
  }, [generalRanking, memberFilter, searchQuery]);

  const topGeneral = useMemo(
    () => filteredGeneral.slice(0, topLimit),
    [filteredGeneral, topLimit]
  );

  const top60FullRanking = useMemo(() => {
    if (!isTop60Enabled) return [];
    const targetStages =
      !isMataNorteChampionship && mataNorteStage ? [mataNorteStage] : orderedStages;
    return computeTop60Ranking(targetStages, entries, birds, {
      scoringPositions: Math.max(60, scoringPositions),
      minPart1ToScore,
    });
  }, [
    isTop60Enabled,
    isMataNorteChampionship,
    mataNorteStage,
    orderedStages,
    entries,
    birds,
    scoringPositions,
    minPart1ToScore,
  ]);

  const top60Counts = useMemo(
    () => ({
      all: top60FullRanking.length,
      members: top60FullRanking.filter((r) => r.bird.isMember).length,
      nonMembers: top60FullRanking.filter((r) => !r.bird.isMember).length,
    }),
    [top60FullRanking]
  );

  const top60General = useMemo(() => {
    if (!isTop60Enabled) return [];
    const byMember = filterByMemberStatus(top60FullRanking, memberFilter);
    const q = searchQuery.trim().toLowerCase();
    const searched = q
      ? byMember.filter(
          (r) =>
            r.bird.name.toLowerCase().includes(q) ||
            r.bird.ownerName.toLowerCase().includes(q)
        )
      : byMember;
    return searched.slice(0, 60).map((r) => ({
      bird: r.bird,
      position: r.position,
      totalPart1Songs: r.totalPart1Songs,
      totalPart2Songs: r.totalPart2Songs,
    }));
  }, [isTop60Enabled, top60FullRanking, memberFilter, searchQuery]);
  const top60Page1 = useMemo(() => top60General.slice(0, 30), [top60General]);
  const top60Page2 = useMemo(() => top60General.slice(30, 60), [top60General]);
  const activeTop60Rows = top60Page === 2 ? top60Page2 : top60Page1;

  useEffect(() => {
    if (top60Page === 2 && top60Page2.length === 0) {
      setTop60Page(1);
    }
  }, [top60Page, top60Page2.length]);

  const displayedGeneralRows =
    reportMode === 'top' ? topGeneral : filteredGeneral;

  const filteredStage = useMemo(() => {
    const byMember = filterByMemberStatus(stageRanking, memberFilter);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byMember;
    return byMember.filter(
      (r) =>
        r.bird.name.toLowerCase().includes(q) ||
        r.bird.ownerName.toLowerCase().includes(q) ||
        r.entry.stakeNumber.toLowerCase().includes(q)
    );
  }, [stageRanking, memberFilter, searchQuery]);

  const issuedAtText = useMemo(() => {
    const now = new Date();
    return `${now.toLocaleDateString('pt-BR')} às ${now.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }, [reportMode, memberFilter, selectedStageId, top60Page]);

  const reportTitle =
    reportMode === 'top'
      ? `Relatório dos ${topLimit} Primeiros Colocados no Geral`
      : reportMode === 'top60'
        ? 'Top 60'
        : reportMode === 'general'
          ? 'Ranking Geral Anual'
          : 'Relatório Oficial por Etapa';

  const buildEventExportData = () => {
    const issuedNow = new Date();
    const emittedLabel = `${issuedNow.toLocaleDateString('pt-BR')} às ${issuedNow.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;

    if (reportMode === 'top60') {
      const part1ColLabel = isTimeModality
        ? `Tempo ${part1Minutes}m`
        : `Cantos ${part1Minutes}m`;
      const part2ColLabel = isTimeModality
        ? `Tempo ${part2Minutes}m`
        : `Cantos ${part2Minutes}m`;

      const reportStage =
        mataNorteStage ??
        (isMataNorteChampionship
          ? (orderedStages.length === 1
              ? orderedStages[0]
              : (currentReportStage ?? orderedStages[0] ?? null))
          : currentReportStage);
      const showSingleStageInfo = Boolean(
        reportStage && (mataNorteStage || orderedStages.length === 1)
      );
      const stageTitleLabel = reportStage
        ? `Etapa ${String(reportStage.stageNumber).padStart(2, '0')} — ${reportStage.name}`
        : undefined;

      const metadataRows: (string | number)[][] = [
        ['Evento', championshipName],
        ['Modalidade', modality ?? 'Coleiro'],
        ['Temporada', seasonYear],
        ['Relatório', 'Top 60 (Sem Pontuação · Cantos 10m e 15m · 2 páginas de 30)'],
        ...(showSingleStageInfo && reportStage
          ? [
              ['Etapa', stageTitleLabel!],
              ['Data da Etapa', formatDatePtBr(reportStage.date)],
              ['Local / Endereço', reportStage.address],
              ...(reportStage.closedAt
                ? [['Status da Etapa', 'Encerrada']]
                : []),
            ]
          : [
              [
                'Etapas do Campeonato',
                `${stages.length} de ${plannedStages} (${concludedCount} concluída${concludedCount === 1 ? '' : 's'})`,
              ],
            ]),
        ['Competidores no Relatório', top60General.length],
        ['Filtro Aplicado', FILTER_LABELS[memberFilter]],
        ['Emitido em', emittedLabel],
      ];

      const headers = ['Pos.', 'Ave', 'Proprietário', part1ColLabel, part2ColLabel];

      const excelRows = top60General.map((r) => [
        `${r.position}º`,
        r.bird.name,
        r.bird.ownerName,
        formatScoreValue(r.totalPart1Songs, modality),
        formatScoreValue(r.totalPart2Songs, modality),
      ]);

      const currentStageHeaderLabel = reportStage
        ? `${reportStage.stageNumber}ª ETAPA ${formatDatePtBr(reportStage.date)}`
        : undefined;
      const pageRangeLabel = top60Page === 1 ? '1º AO 30º' : '31º AO 60º';

      return {
        baseFilename: `relatorio-top-60-pagina-${top60Page}`,
        sheetName: 'Top 60',
        stageHighlight:
          showSingleStageInfo && reportStage
            ? `${reportStage.stageNumber}ª ETAPA ${formatDatePtBr(reportStage.date)} · TOP 60 · PÁG. ${top60Page}/2 (${pageRangeLabel})`
            : `TOP 60 · PÁGINA ${top60Page}/2 (${pageRangeLabel})${
                currentStageHeaderLabel ? ` · ${currentStageHeaderLabel}` : ''
              }`,
        stageLocation: reportStage?.address,
        emittedLabel,
        metadataRows,
        headers,
        excelRows,
        pngColumns: [
          { label: 'POS', width: 82, align: 'center' as const, emphasis: 'bold' as const },
          { label: 'NOME DA AVE', width: 348, align: 'center' as const, emphasis: 'bold' as const },
          { label: 'PROPRIETÁRIO', width: 410, align: 'center' as const },
          {
            label: isTimeModality ? `TEMPO ${part1Minutes}M` : `CANTOS ${part1Minutes}M`,
            width: 140,
            align: 'center' as const,
          },
          {
            label: isTimeModality ? `TEMPO ${part2Minutes}M` : `CANTOS ${part2Minutes}M`,
            width: 140,
            align: 'center' as const,
            emphasis: 'emerald' as const,
          },
        ],
        pngRows: activeTop60Rows.map((r) => [
          `${r.position}º`,
          r.bird.name.toUpperCase(),
          r.bird.ownerName.toUpperCase(),
          formatScoreValue(r.totalPart1Songs, modality),
          formatScoreValue(r.totalPart2Songs, modality),
        ]),
        infoBlocks: [
          {
            label: showSingleStageInfo && reportStage
              ? reportStage.closedAt
                ? 'Etapa Encerrada'
                : 'Etapa'
              : 'Etapas',
            value:
              showSingleStageInfo && reportStage
                ? `${stageTitleLabel} (${formatDatePtBr(reportStage.date)})`
                : `${stages.length} de ${plannedStages} (${concludedCount} concluída${concludedCount === 1 ? '' : 's'})`,
          },
          ...(showSingleStageInfo && reportStage
            ? [
                {
                  label: 'Local',
                  value: reportStage.address,
                },
              ]
            : []),
          {
            label: 'Competidores',
            value: `${top60General.length} classificados · Página ${top60Page}/2 (${activeTop60Rows.length} aves)`,
          },
          ...(!showSingleStageInfo
            ? [
                {
                  label: 'Formato',
                  value: `Top 60 sem pontuação · ${part1ColLabel} e ${part2ColLabel} · 2 páginas de 30 participantes`,
                },
              ]
            : []),
        ],
      };
    }

    if (reportMode === 'general' || reportMode === 'top') {
      const targetRows = reportMode === 'top' ? topGeneral : filteredGeneral;
      const metadataRows: (string | number)[][] = [
        ['Evento', championshipName],
        ['Modalidade', modality ?? 'Coleiro'],
        ['Temporada', seasonYear],
        ['Relatório', reportTitle],
        [
          'Etapas do Campeonato',
          `${stages.length} de ${plannedStages} (${concludedCount} concluída${concludedCount === 1 ? '' : 's'})`,
        ],
        ['Competidores no Relatório', targetRows.length],
        ['Filtro Aplicado', FILTER_LABELS[memberFilter]],
        [
          'Critério de Desempate',
          isTimeModality
            ? 'Maior tempo total em todas as etapas'
            : 'Maior número total de cantos em todas as etapas',
        ],
        ['Base de Aproveitamento', approvalReferenceText],
        ['Emitido em', emittedLabel],
      ];

      const headers = [
        'Pos.',
        'Ave',
        'Proprietário',
        isTimeModality ? `Tempo ${part1Minutes}m` : `Cantos ${part1Minutes}m`,
        isTimeModality ? `Tempo ${part2Minutes}m` : `Cantos ${part2Minutes}m`,
        isTimeModality ? 'Tempo Total' : 'Total Cantos',
        'Pontos',
        approvalHeaderLabel,
      ];

      const excelRows = targetRows.map((r) => [
        `${r.position}º`,
        r.bird.name,
        r.bird.ownerName,
        formatScoreValue(r.totalPart1Songs, modality),
        formatScoreValue(r.totalPart2Songs, modality),
        formatScoreValue(r.totalSongs, modality),
        r.totalPoints,
        formatPercentPtBr(
          calculateApprovalPercent(r.totalPoints, concludedCount, scoringPositions)
        ),
      ]);

      const currentStageHeaderLabel = currentReportStage
        ? `${currentReportStage.stageNumber}ª ETAPA ${formatDatePtBr(currentReportStage.date)}`
        : undefined;

      return {
        baseFilename:
          reportMode === 'top'
            ? `relatorio-top-${topLimit}-geral`
            : 'ranking-geral-campeonato',
        sheetName:
          reportMode === 'top' ? `Top ${topLimit} Geral` : 'Ranking Geral',
        stageHighlight:
          reportMode === 'top'
            ? `TOP ${topLimit} GERAL${currentStageHeaderLabel ? ` · ${currentStageHeaderLabel}` : ''}`
            : `RANKING GERAL ANUAL${currentStageHeaderLabel ? ` · ${currentStageHeaderLabel}` : ''}`,
        stageLocation: currentReportStage?.address,
        emittedLabel,
        metadataRows,
        headers,
        excelRows,
        pngColumns: [
          { label: 'POS', width: 74, align: 'center' as const, emphasis: 'bold' as const },
          { label: 'NOME DA AVE', width: 286, align: 'center' as const, emphasis: 'bold' as const },
          { label: 'PROPRIETÁRIO', width: 332, align: 'center' as const },
          { label: 'PARCIAL', width: 100, align: 'center' as const },
          { label: 'FINAL', width: 100, align: 'center' as const },
          { label: 'PONTUAÇÃO', width: 118, align: 'center' as const, emphasis: 'emerald' as const },
          { label: 'APROV.', width: 110, align: 'center' as const, emphasis: 'emerald' as const },
        ],
        pngRows: targetRows.map((r) => [
          `${r.position}º`,
          r.bird.name.toUpperCase(),
          r.bird.ownerName.toUpperCase(),
          formatScoreValue(r.totalPart1Songs, modality),
          formatScoreValue(r.totalPart2Songs, modality),
          String(r.totalPoints),
          formatPercentPtBr(
            calculateApprovalPercent(r.totalPoints, concludedCount, scoringPositions)
          ),
        ]),
        infoBlocks: [
          {
            label: 'Etapas',
            value: `${stages.length} de ${plannedStages} (${concludedCount} concluída${concludedCount === 1 ? '' : 's'})`,
          },
          {
            label: 'Competidores',
            value:
              reportMode === 'top'
                ? `${topGeneral.length} primeiros colocados (de ${filteredGeneral.length})`
                : `${displayedGeneralRows.length} de ${birds.length} aves`,
          },
          {
            label: 'Pontuação e Desempate',
            value: `1º ao ${scoringPositions}º lugar (${scoringPositions} a 1 pt) · Desempate: ${
              isTimeModality ? 'maior tempo total' : 'maior total de cantos'
            } · ${approvalReferenceText}`,
          },
        ],
      };
    }

    if (!activeStage) return null;
    const stageLabel = `Etapa ${String(activeStage.stageNumber).padStart(2, '0')} — ${activeStage.name}`;
    const tieRule =
      activeStage.tiebreakMode === 'manual' ? 'Desempate Manual' : 'Mesma Pontuação';

    const metadataRows: (string | number)[][] = [
      ['Evento', championshipName],
      ['Modalidade', modality ?? 'Coleiro'],
      ['Temporada', seasonYear],
      ['Relatório', reportTitle],
      ['Etapa', stageLabel],
      ['Data da Etapa', formatDatePtBr(activeStage.date)],
      ['Local / Endereço', activeStage.address],
      ['Participantes e Regra', `${filteredStage.length} aves · ${tieRule}`],
      ['Filtro Aplicado', FILTER_LABELS[memberFilter]],
      ['Emitido em', emittedLabel],
    ];

    const headers = [
      'Posição',
      'Estaca',
      'Nome da Ave',
      'Proprietário',
      isTimeModality ? `Tempo (${part1Minutes} min)` : `Cantos (${part1Minutes} min)`,
      isTimeModality ? `Tempo (${part2Minutes} min)` : `Cantos (${part2Minutes} min)`,
      'Pontos Ganhos',
    ];

    const excelRows = filteredStage.map((r) => [
      r.entry.part1Songs >= minPart1ToScore ? `${r.position}º` : '—',
      r.entry.stakeNumber || '—',
      r.bird.name,
      r.bird.ownerName,
      formatScoreValue(r.entry.part1Songs, modality),
      formatScoreValue(r.entry.part2Songs, modality),
      r.points,
    ]);

    return {
      baseFilename: `relatorio-etapa-${String(activeStage.stageNumber).padStart(2, '0')}`,
      sheetName: `Etapa ${String(activeStage.stageNumber).padStart(2, '0')}`,
      stageHighlight: `${activeStage.stageNumber}ª ETAPA ${formatDatePtBr(activeStage.date)}`,
      stageLocation: activeStage.address,
      emittedLabel,
      metadataRows,
      headers,
      excelRows,
      pngColumns: [
        { label: 'POS', width: 76, align: 'center' as const, emphasis: 'bold' as const },
        { label: 'NOME DA AVE', width: 326, align: 'center' as const, emphasis: 'bold' as const },
        { label: 'PROPRIETÁRIO', width: 372, align: 'center' as const },
        { label: 'PARCIAL', width: 110, align: 'center' as const },
        { label: 'FINAL', width: 110, align: 'center' as const },
        { label: 'PONTUAÇÃO', width: 126, align: 'center' as const, emphasis: 'emerald' as const },
      ],
      pngRows: filteredStage.map((r) => [
        r.entry.part1Songs >= minPart1ToScore ? `${r.position}º` : '—',
        r.bird.name.toUpperCase(),
        r.bird.ownerName.toUpperCase(),
        formatScoreValue(r.entry.part1Songs, modality),
        formatScoreValue(r.entry.part2Songs, modality),
        r.entry.part1Songs >= minPart1ToScore ? String(r.points) : '—',
      ]),
      infoBlocks: [
        {
          label: 'Etapa',
          value: `${stageLabel} · Data: ${formatDatePtBr(activeStage.date)}`,
        },
        {
          label: 'Local',
          value: activeStage.address,
        },
        {
          label: 'Participação e Desempate',
          value: `${filteredStage.length} aves participantes · 1º ${part2Minutes}m > 2º ${part1Minutes}m > ${tieRule}`,
        },
      ],
    };
  };

  const handleExportExcel = () => {
    const data = buildEventExportData();
    if (!data) return;
    exportReportToExcel({
      filename: `${data.baseFilename}.xlsx`,
      sheetName: data.sheetName,
      metadataRows: data.metadataRows,
      headers: data.headers,
      rows: data.excelRows,
    });
  };

  const handleExportPng = async () => {
    const data = buildEventExportData();
    if (!data || exportingPng) return;
    setPngExportError(null);
    setExportingPng(true);
    try {
      await exportReportToPng({
        filename: `${data.baseFilename}.png`,
        championshipName,
        seasonYear,
        modality,
        reportTitle,
        stageHighlight: data.stageHighlight,
        stageLocation: data.stageLocation,
        issuedAtText: data.emittedLabel,
        filterLabel: FILTER_LABELS[memberFilter],
        eventLogoDataUrl: reportLogoDataUrl,
        infoBlocks: data.infoBlocks,
        columns: data.pngColumns,
        rows: data.pngRows,
      });
    } catch (err) {
      setPngExportError(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar o relatório em PNG.'
      );
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="space-y-2.5">
      {readOnly && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-800 print:hidden">
          <Lock className="w-3.5 h-3.5 text-slate-700 shrink-0" />
          <span>
            <strong>Campeonato encerrado:</strong> os rankings e relatórios estão consolidados em modo somente leitura.
          </span>
        </div>
      )}

      {/* Header + Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 print:hidden">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
            {modality && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${getModalityTheme(modality).badgeClass}`}
              >
                {modality}
              </span>
            )}
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-600 truncate">
              {championshipName} · Temporada {seasonYear}
            </p>
          </div>
          <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900">
            Rankings e Relatórios
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-600">
            Classificação geral, Top {topLimit} e relatórios oficiais ·{' '}
            {isTimeModality
              ? 'Desempate no geral pelo maior tempo total (0:00.0).'
              : 'Desempate no geral pelo total de cantos.'}
          </p>
        </div>

        <div
          className={`${
            isTop60Enabled ? 'grid-cols-2' : 'grid-cols-3'
          } grid sm:inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200/80 w-full sm:w-auto self-start shrink-0`}
        >
          <button
            type="button"
            onClick={() => setReportMode('general')}
            className={`min-h-[32px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              reportMode === 'general'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Geral Anual
          </button>
          <button
            type="button"
            onClick={() => setReportMode('top')}
            className={`min-h-[32px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              reportMode === 'top'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Top {topLimit} Geral
          </button>
          {isTop60Enabled && (
            <button
              type="button"
              onClick={() => setReportMode('top60')}
              className={`min-h-[32px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                reportMode === 'top60'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Top 60
            </button>
          )}
          <button
            type="button"
            onClick={() => setReportMode('stage')}
            className={`min-h-[32px] px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              reportMode === 'stage'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Por Etapa
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-2.5 space-y-1.5 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          {reportMode === 'stage' && orderedStages.length > 0 && activeStage ? (
            <div className="flex-1 md:max-w-lg min-w-0">
              <label htmlFor="report-stage-select" className="sr-only">
                Selecionar etapa para relatório
              </label>
              <select
                id="report-stage-select"
                value={activeStage.id}
                onChange={(e) => setSelectedStageId(e.target.value)}
                className="w-full min-h-[34px] px-2.5 py-1 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700 cursor-pointer"
              >
                {orderedStages.map((s) => {
                  const count = stageBirdCountMap.get(s.id) ?? 0;
                  return (
                    <option key={s.id} value={s.id}>
                      Etapa {String(s.stageNumber).padStart(2, '0')} — {s.name} (
                      {formatDatePtBr(s.date)}) · {count} {count === 1 ? 'ave' : 'aves'}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div className="relative flex-1 md:max-w-sm min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar ave ou proprietário..."
                aria-label="Filtrar ranking por ave ou proprietário"
                className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between sm:justify-end gap-1.5 sm:gap-2">
            <MemberFilterControl
              value={memberFilter}
              onChange={setMemberFilter}
              counts={
                reportMode === 'stage'
                  ? stageCounts
                  : reportMode === 'top60'
                    ? top60Counts
                    : generalCounts
              }
            />

            <div className="inline-flex items-center gap-1.5 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => void handleExportPng()}
                disabled={
                  exportingPng ||
                  (reportMode === 'stage'
                    ? filteredStage.length === 0
                    : reportMode === 'top60'
                      ? activeTop60Rows.length === 0
                      : displayedGeneralRows.length === 0)
                }
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {exportingPng
                    ? 'Gerando PNG...'
                    : reportMode === 'top60'
                      ? `PNG (Pág. ${top60Page})`
                      : 'PNG'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={
                  reportMode === 'stage'
                    ? filteredStage.length === 0
                    : reportMode === 'top60'
                      ? top60General.length === 0
                      : displayedGeneralRows.length === 0
                }
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={
                  reportMode === 'stage'
                    ? filteredStage.length === 0
                    : reportMode === 'top60'
                      ? top60General.length === 0
                      : displayedGeneralRows.length === 0
                }
                aria-label="Imprimir relatório"
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Imprimir</span>
              </button>
            </div>
          </div>
        </div>
        {pngExportError && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
            <span>{pngExportError}</span>
            <button
              type="button"
              onClick={() => setPngExportError(null)}
              aria-label="Fechar aviso"
              className="p-0.5 text-red-700 hover:text-red-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Official Event Header Present in ALL Reports */}
      <section
        aria-label="Cabeçalho com informações do evento"
        className={`bg-white border border-slate-200 rounded-xl p-3 space-y-2 ${
          reportMode === 'top60' ? 'print:hidden' : ''
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2.5 min-w-0">
            {(reportLogoDataUrl || canEditGeneralRankingLogo) && (
              <div className="flex flex-col items-center gap-1 shrink-0">
                {reportLogoDataUrl && (
                  <img
                    src={preparedReportLogoUrl ?? reportLogoDataUrl}
                    alt={`Logotipo ${championshipName}`}
                    className={
                      reportLogoDataUrl === AOPE_OFFICIAL_LOGO_URL ||
                      (reportMode === 'general' && Boolean(rankingLogoDataUrl))
                        ? 'w-16 h-12 sm:w-24 sm:h-14 object-contain bg-transparent shrink-0'
                        : 'w-12 h-12 sm:w-16 sm:h-16 object-contain bg-transparent shrink-0'
                    }
                  />
                )}
                {canEditGeneralRankingLogo && onUpdateRankingLogo && (
                  <div className="flex items-center gap-1 print:hidden">
                    <input
                      ref={rankingLogoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleGeneralRankingLogoChange(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => rankingLogoInputRef.current?.click()}
                      title="Colocar ou trocar logomarca do Ranking Geral Anual"
                      className="px-1.5 py-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md cursor-pointer"
                    >
                      <Upload className="w-2.5 h-2.5 text-emerald-700 shrink-0" />
                      <span>{rankingLogoDataUrl ? 'Trocar' : 'Logo'}</span>
                    </button>
                    {rankingLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateRankingLogo(undefined);
                          setRankingLogoError(null);
                        }}
                        aria-label="Restaurar logomarca padrão do Ranking Geral Anual"
                        title="Restaurar logomarca padrão do Ranking Geral Anual"
                        className="p-0.5 inline-flex items-center justify-center text-slate-500 hover:text-red-700 hover:bg-red-50 border border-slate-200 rounded-md cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            <div className="min-w-0">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-emerald-800 truncate ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                {championshipName} · {modality ? `${modality} · ` : ''}Temporada {seasonYear}
              </p>
              <h2
                className={`font-display text-sm sm:text-base font-bold text-slate-900 leading-tight truncate ${
                  isCanarioModality ? 'print:text-xl' : ''
                }`}
              >
                {reportTitle}
              </h2>
            </div>
          </div>

          <div
            className={`text-left sm:text-right text-[11px] text-slate-500 shrink-0 ${
              isCanarioModality ? 'print:text-xs' : ''
            }`}
          >
            <p className="font-mono tabular-nums">Emissão: {issuedAtText}</p>
            <p className="font-medium text-slate-700">{FILTER_LABELS[memberFilter]}</p>
          </div>
        </div>
        {rankingLogoError && reportMode === 'general' && (
          <p className="text-[11px] font-medium text-red-700 print:hidden">
            {rankingLogoError}
          </p>
        )}

        {reportMode === 'stage' && activeStage ? (
          <div
            className={`bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-2 text-xs space-y-0.5 ${
              isCanarioModality ? 'print:text-sm' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className={`font-display font-bold text-slate-900 text-xs sm:text-sm ${
                  isCanarioModality ? 'print:text-base' : ''
                }`}
              >
                Etapa {String(activeStage.stageNumber).padStart(2, '0')} — {activeStage.name}
              </p>
              <span className="font-mono tabular-nums font-semibold text-slate-700">
                {formatDatePtBr(activeStage.date)}
              </span>
            </div>
            <p className="text-slate-700">
              <span className="font-semibold text-slate-800">Local:</span> {activeStage.address}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-slate-600">
              <span>
                <strong className="font-mono tabular-nums text-slate-900">
                  {filteredStage.length}
                </strong>{' '}
                aves participantes ·{' '}
                {activeStage.tiebreakMode === 'manual'
                  ? 'Desempate Manual'
                  : 'Mesma Pontuação'}
              </span>
              {!readOnly && !activeStage.closedAt ? (
                <button
                  type="button"
                  onClick={() => onOpenStageTournament(activeStage.id)}
                  className="font-semibold text-emerald-800 hover:underline cursor-pointer print:hidden"
                >
                  Editar estacas e contagens
                </button>
              ) : activeStage.closedAt ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  <Lock className="w-3 h-3" />
                  Etapa encerrada
                </span>
              ) : null}
            </div>
          </div>
        ) : reportMode === 'top60' ? (
          <div
            className={`grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-xs ${
              isCanarioModality ? 'print:text-sm' : ''
            }`}
          >
            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                {top60TargetStage && (mataNorteStage || orderedStages.length === 1)
                  ? top60TargetStage.closedAt
                    ? 'Etapa Encerrada'
                    : 'Etapa Top 60'
                  : 'Etapas do Campeonato'}
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-slate-900 truncate">
                {top60TargetStage && (mataNorteStage || orderedStages.length === 1)
                  ? `Etapa ${String(top60TargetStage.stageNumber).padStart(2, '0')} — ${top60TargetStage.name} (${formatDatePtBr(top60TargetStage.date)})`
                  : `${stages.length} de ${plannedStages} (${concludedCount} concluída${
                      concludedCount === 1 ? '' : 's'
                    })`}
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                {top60TargetStage && (mataNorteStage || orderedStages.length === 1)
                  ? 'Local da Etapa'
                  : 'Divisão das Páginas'}
              </p>
              <p className="mt-0.5 font-medium text-slate-800 truncate">
                {top60TargetStage && (mataNorteStage || orderedStages.length === 1)
                  ? top60TargetStage.address
                  : 'Página 1 (1º ao 30º) · Página 2 (31º ao 60º)'}
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                Competidores no Top 60
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-slate-900">
                {top60General.length} classificados (30 por página)
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                Página Selecionada
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-emerald-800">
                Página {top60Page} de 2 ({activeTop60Rows.length} aves · sem pontuação)
              </p>
            </div>
          </div>
        ) : (
          <div
            className={`grid grid-cols-2 lg:grid-cols-4 gap-1.5 text-xs ${
              isCanarioModality ? 'print:text-sm' : ''
            }`}
          >
            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                Etapas do Campeonato
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-slate-900">
                {stages.length} de {plannedStages} ({concludedCount} concluída
                {concludedCount === 1 ? '' : 's'})
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                Competidores no Relatório
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-slate-900">
                {reportMode === 'top'
                  ? `${topGeneral.length} primeiros (de ${filteredGeneral.length})`
                  : `${displayedGeneralRows.length} de ${birds.length} aves`}
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                Pontuação por Etapa
              </p>
              <p className="mt-0.5 font-medium text-slate-800">
                1º ao {scoringPositions}º lugar ({scoringPositions} a 1 pt)
              </p>
            </div>

            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wide text-slate-500 ${
                  isCanarioModality ? 'print:text-xs' : ''
                }`}
              >
                Base de Aproveitamento
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-emerald-800">
                {approvalReferenceText}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Report Content */}
      {reportMode === 'top60' ? (
        top60General.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
            <p className="text-sm text-slate-600">
              Nenhuma ave encontrada para o Top 60 com os filtros atuais.
            </p>
          </div>
        ) : (
          <>
            {/* Screen 2-Page Switcher & Table (30 participants per page, no points) */}
            <div className="space-y-2.5 print:hidden">
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Top 60 sem pontuação
                  </span>{' '}
                  · {isTimeModality ? `Tempo ${part1Minutes}m e ${part2Minutes}m` : `Cantos ${part1Minutes}m e ${part2Minutes}m`} · Dividido em 2 páginas com 30 participantes cada
                </div>
                <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200/80 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTop60Page(1)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      top60Page === 1
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    Página 1 · 1º ao 30º ({top60Page1.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTop60Page(2)}
                    disabled={top60Page2.length === 0}
                    className={`min-h-[32px] px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      top60Page === 2
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900 font-medium'
                    }`}
                  >
                    Página 2 · 31º ao 60º ({top60Page2.length})
                  </button>
                </div>
              </div>

              <div className="relative bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                        <th className="py-2 px-3 w-20">Pos.</th>
                        <th className="py-2 px-3">Nome da Ave</th>
                        <th className="py-2 px-3">Proprietário</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">
                          {isTimeModality ? `Tempo ${part1Minutes}m` : `Cantos ${part1Minutes}m`}
                        </th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">
                          {isTimeModality ? `Tempo ${part2Minutes}m` : `Cantos ${part2Minutes}m`}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                      {activeTop60Rows.map((row, idx) => (
                        <tr
                          key={row.bird.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-1.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                            {row.position}º
                            {memberFilter !== 'all' && (
                              <span className="ml-1 text-[11px] font-normal text-slate-400">
                                (#{(top60Page - 1) * 30 + idx + 1})
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-3 font-semibold text-slate-900">
                            {row.bird.name}
                          </td>
                          <td className="py-1.5 px-3 text-slate-700">
                            {row.bird.ownerName}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatScoreValue(row.totalPart1Songs, modality)}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatScoreValue(row.totalPart2Songs, modality)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className="sm:hidden divide-y divide-slate-100">
                  {activeTop60Rows.map((row, idx) => (
                    <li
                      key={row.bird.id}
                      className="px-3 py-2 space-y-1"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0">
                            {row.position}º
                          </span>
                          <div className="min-w-0">
                            <p className="font-display text-xs font-bold text-slate-900 truncate">
                              {row.bird.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {row.bird.ownerName}
                            </p>
                          </div>
                        </div>
                        {memberFilter !== 'all' && (
                          <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                            #{(top60Page - 1) * 30 + idx + 1}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span>
                          {part1Minutes}m:{' '}
                          <strong className="font-mono tabular-nums text-slate-800">
                            {formatScoreValue(row.totalPart1Songs, modality)}
                          </strong>
                        </span>
                        <span>
                          {part2Minutes}m:{' '}
                          <strong className="font-mono tabular-nums text-slate-900">
                            {formatScoreValue(row.totalPart2Songs, modality)}
                          </strong>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Dedicated 2-Page Print Layout for Top 60 (Page 1: 1º-30º, Page 2: 31º-60º) */}
            <div className="hidden print:block space-y-6">
              {[
                {
                  pageNum: 1,
                  rangeLabel: '1º ao 30º',
                  rows: top60Page1,
                  offset: 0,
                },
                ...(top60Page2.length > 0
                  ? [
                      {
                        pageNum: 2,
                        rangeLabel: '31º ao 60º',
                        rows: top60Page2,
                        offset: 30,
                      },
                    ]
                  : []),
              ].map((pageBlock) => (
                <div
                  key={pageBlock.pageNum}
                  className={
                    pageBlock.pageNum > 1
                      ? 'print:break-before-page space-y-2.5'
                      : 'space-y-2.5'
                  }
                >
                  <section className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {reportLogoDataUrl && (
                          <img
                            src={preparedReportLogoUrl ?? reportLogoDataUrl}
                            alt={`Logotipo ${championshipName}`}
                            className={
                              reportLogoDataUrl === AOPE_OFFICIAL_LOGO_URL
                                ? 'w-20 h-14 object-contain bg-transparent shrink-0'
                                : 'w-14 h-14 object-contain bg-transparent shrink-0'
                            }
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 truncate">
                            {top60TargetStage && (mataNorteStage || orderedStages.length === 1)
                              ? `Etapa ${String(top60TargetStage.stageNumber).padStart(2, '0')} — ${top60TargetStage.name} (${formatDatePtBr(top60TargetStage.date)}) · `
                              : ''}
                            {championshipName} · {modality ? `${modality} · ` : ''}Temporada {seasonYear}
                          </p>
                          <h2 className="font-display text-lg font-bold text-slate-900 leading-tight">
                            Top 60 · Página {pageBlock.pageNum} de{' '}
                            {top60Page2.length > 0 ? 2 : 1} ({pageBlock.rangeLabel})
                          </h2>
                          {top60TargetStage && (mataNorteStage || orderedStages.length === 1) && (
                            <p className="text-[11px] text-slate-600 truncate">
                              Local: {top60TargetStage.address}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-xs text-slate-500 shrink-0">
                        <p className="font-mono tabular-nums">Emissão: {issuedAtText}</p>
                        <p className="font-medium text-slate-700">{FILTER_LABELS[memberFilter]}</p>
                      </div>
                    </div>
                  </section>

                  <div className="relative bg-white border border-slate-200 rounded-xl overflow-visible">
                    {isCanarioModality && canarioWatermarkUrl && (
                      <img
                        src={canarioWatermarkUrl}
                        alt=""
                        aria-hidden="true"
                        className="print-color-exact pointer-events-none select-none absolute inset-0 m-auto w-[72%] max-w-[460px] max-h-[88%] object-contain opacity-[0.30]"
                      />
                    )}
                    <table className="relative z-10 w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-700">
                          <th className="py-2 px-3 w-20">Pos.</th>
                          <th className="py-2 px-3">Nome da Ave</th>
                          <th className="py-2 px-3">Proprietário</th>
                          <th className="py-2 px-3 text-right whitespace-nowrap">
                            {isTimeModality ? `Tempo ${part1Minutes}m` : `Cantos ${part1Minutes}m`}
                          </th>
                          <th className="py-2 px-3 text-right whitespace-nowrap">
                            {isTimeModality ? `Tempo ${part2Minutes}m` : `Cantos ${part2Minutes}m`}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/80 text-sm">
                        {pageBlock.rows.map((row, idx) => (
                          <tr key={row.bird.id}>
                            <td className="py-1.5 px-3 font-mono tabular-nums font-bold text-slate-900">
                              {row.position}º
                              {memberFilter !== 'all' && (
                                <span className="ml-1 text-xs font-normal text-slate-400">
                                  (#{pageBlock.offset + idx + 1})
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 px-3 font-semibold text-slate-900">
                              {row.bird.name}
                            </td>
                            <td className="py-1.5 px-3 text-slate-700">
                              {row.bird.ownerName}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                              {formatScoreValue(row.totalPart1Songs, modality)}
                            </td>
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatScoreValue(row.totalPart2Songs, modality)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      ) : reportMode === 'general' || reportMode === 'top' ? (
        displayedGeneralRows.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
            <p className="text-sm text-slate-600">
              Nenhuma ave encontrada para o relatório com os filtros atuais.
            </p>
          </div>
        ) : (
          <div
            className={`relative bg-white border border-slate-200 rounded-xl overflow-hidden ${
              isCanarioModality ? 'print:overflow-visible' : ''
            }`}
          >
            {isCanarioModality && canarioWatermarkUrl && (
              <img
                src={canarioWatermarkUrl}
                alt=""
                aria-hidden="true"
                className="hidden print:block print-color-exact pointer-events-none select-none absolute inset-0 m-auto w-[72%] max-w-[460px] max-h-[88%] object-contain opacity-[0.30]"
              />
            )}

            {/* Tablet & Desktop General / Top Ranking Table */}
            <div
              className={`relative z-10 hidden sm:block overflow-x-auto ${
                isCanarioModality ? 'print:block print:overflow-visible' : ''
              }`}
            >
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr
                    className={`border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 ${
                      isCanarioModality
                        ? 'print:bg-transparent print:text-sm print:font-bold print:text-slate-800'
                        : ''
                    }`}
                  >
                    <th className={`py-2 px-2.5 w-14 ${isCanarioModality ? 'print:py-2.5 print:px-3 print:w-16' : ''}`}>Pos.</th>
                    <th className={`py-2 px-2.5 ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>Ave</th>
                    <th className={`py-2 px-2.5 hidden lg:table-cell ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>Proprietário</th>
                    <th className={`py-2 px-2.5 text-right ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>
                      {isTimeModality ? 'Tempo' : 'Cantos'}
                    </th>
                    <th className={`py-2 px-2.5 text-right ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>Pontos</th>
                    <th className={`py-2 px-2.5 text-right whitespace-nowrap ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>
                      {approvalHeaderLabel}
                    </th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y divide-slate-100 text-xs sm:text-sm ${
                    isCanarioModality ? 'print:divide-slate-200/80 print:text-base' : ''
                  }`}
                >
                  {displayedGeneralRows.map((row, idx) => {
                    const isExpanded = expandedBirdId === row.bird.id;
                    const rowPercent = calculateApprovalPercent(
                      row.totalPoints,
                      concludedCount,
                      scoringPositions
                    );
                    return (
                      <Fragment key={row.bird.id}>
                        <tr
                          onClick={() =>
                            setExpandedBirdId(isExpanded ? null : row.bird.id)
                          }
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                          <td
                            className={`py-1.5 px-2.5 font-mono tabular-nums font-bold text-slate-900 ${
                              isCanarioModality ? 'print:py-2.5 print:px-3 print:text-lg' : ''
                            }`}
                          >
                            {row.position}º
                            {memberFilter !== 'all' && (
                              <span
                                className={`ml-1 text-[11px] font-normal text-slate-400 ${
                                  isCanarioModality ? 'print:text-xs' : ''
                                }`}
                              >
                                (#{idx + 1})
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-1.5 px-2.5 font-semibold text-slate-900 ${
                              isCanarioModality ? 'print:py-2.5 print:px-3 print:font-bold' : ''
                            }`}
                          >
                            <span className="inline-flex items-center gap-1">
                              <span>{row.bird.name}</span>
                              {row.stageBreakdowns.length > 0 &&
                                (isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-slate-400 print:hidden" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 print:hidden" />
                                ))}
                            </span>
                            <span
                              className={`block lg:hidden text-[11px] font-normal text-slate-500 ${
                                isCanarioModality ? 'print:text-xs' : ''
                              }`}
                            >
                              {row.bird.ownerName}
                            </span>
                          </td>
                          <td
                            className={`py-1.5 px-2.5 text-slate-700 hidden lg:table-cell ${
                              isCanarioModality ? 'print:py-2.5 print:px-3' : ''
                            }`}
                          >
                            {row.bird.ownerName}
                          </td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-700 ${
                              isCanarioModality ? 'print:py-2.5 print:px-3 print:font-semibold' : ''
                            }`}
                          >
                            {formatScoreValue(row.totalSongs, modality)}
                          </td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap ${
                              isCanarioModality ? 'print:py-2.5 print:px-3' : ''
                            }`}
                          >
                            {row.totalPoints} pts
                          </td>
                          <td
                            className={`py-1.5 px-2.5 text-right font-mono tabular-nums font-bold text-emerald-800 whitespace-nowrap ${
                              isCanarioModality ? 'print:py-2.5 print:px-3' : ''
                            }`}
                          >
                            {formatPercentPtBr(rowPercent)}
                          </td>
                        </tr>

                        {isExpanded && row.stageBreakdowns.length > 0 && (
                          <tr key={`${row.bird.id}-detail`} className="bg-emerald-50/50">
                            <td colSpan={6} className="px-3 py-2">
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                                {row.stageBreakdowns.map((b, bIdx) => {
                                  const cumulativePts = row.stageBreakdowns
                                    .slice(0, bIdx + 1)
                                    .reduce((sum, item) => sum + item.points, 0);
                                  const stagePct = calculateApprovalPercent(
                                    cumulativePts,
                                    b.stageNumber,
                                    scoringPositions
                                  );
                                  return (
                                    <div
                                      key={b.stageId}
                                      className={`bg-emerald-50/90 border border-emerald-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${
                                        isCanarioModality ? 'print:text-sm' : ''
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <p className="font-semibold text-emerald-950 truncate">
                                          Etapa {String(b.stageNumber).padStart(2, '0')} ·{' '}
                                          {b.part1Songs >= minPart1ToScore
                                            ? `${b.position}º`
                                            : '—'}
                                        </p>
                                        <p
                                          className={`text-[11px] text-emerald-800/80 font-mono tabular-nums ${
                                            isCanarioModality ? 'print:text-xs' : ''
                                          }`}
                                        >
                                          {part1Minutes}m: {formatScoreValue(b.part1Songs, modality)} ·{' '}
                                          {part2Minutes}m: {formatScoreValue(b.part2Songs, modality)} · Acum:{' '}
                                          {formatPercentPtBr(stagePct)}
                                        </p>
                                      </div>
                                      <span className="font-mono tabular-nums font-bold text-emerald-900 shrink-0">
                                        {b.part1Songs >= minPart1ToScore
                                          ? `+${b.points} pts`
                                          : '—'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Compact General / Top Ranking Cards */}
            <ul
              className={`relative z-10 sm:hidden divide-y divide-slate-100 ${
                isCanarioModality ? 'print:hidden' : ''
              }`}
            >
              {displayedGeneralRows.map((row, idx) => {
                const isExpanded = expandedBirdId === row.bird.id;
                const rowPercent = calculateApprovalPercent(
                  row.totalPoints,
                  concludedCount,
                  scoringPositions
                );
                return (
                  <li key={row.bird.id} className="px-2.5 py-2 space-y-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBirdId(isExpanded ? null : row.bird.id)
                      }
                      className="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                    >
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-sm font-bold text-slate-900 shrink-0">
                          {row.position}º
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-xs font-bold text-slate-900 truncate">
                            {row.bird.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {row.bird.ownerName}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-xs font-bold text-emerald-800 leading-tight">
                          {formatPercentPtBr(rowPercent)}
                        </p>
                        <p className="font-mono tabular-nums text-[11px] font-semibold text-slate-700">
                          {row.totalPoints} pts
                          {memberFilter !== 'all' ? ` · #${idx + 1}` : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>
                        {isTimeModality ? 'Tempo:' : 'Cantos:'}{' '}
                        <strong className="font-mono tabular-nums text-slate-800">
                          {formatScoreValue(row.totalSongs, modality)}
                        </strong>
                      </span>
                      {row.stageBreakdowns.length > 0 && (
                        <span className="text-emerald-800 font-medium print:hidden">
                          {isExpanded ? 'Ocultar' : 'Detalhes'}
                        </span>
                      )}
                    </div>

                    {isExpanded && row.stageBreakdowns.length > 0 && (
                      <div className="pt-1.5 space-y-1 border-t border-emerald-100">
                        {row.stageBreakdowns.map((b, bIdx) => {
                          const cumulativePts = row.stageBreakdowns
                            .slice(0, bIdx + 1)
                            .reduce((sum, item) => sum + item.points, 0);
                          const stagePct = calculateApprovalPercent(
                            cumulativePts,
                            b.stageNumber,
                            scoringPositions
                          );
                          return (
                            <div
                              key={b.stageId}
                              className="flex items-center justify-between text-[11px] bg-emerald-50/90 border border-emerald-200 rounded-lg px-2.5 py-1.5"
                            >
                              <span className="text-emerald-950 font-medium">
                                E{String(b.stageNumber).padStart(2, '0')} (
                                {b.part1Songs >= minPart1ToScore ? `${b.position}º` : '—'}) ·{' '}
                                <span className="font-mono text-emerald-800">
                                  {formatScoreValue(b.part1Songs, modality)}/
                                  {formatScoreValue(b.part2Songs, modality)}
                                </span>
                              </span>
                              <span className="font-mono font-bold text-emerald-900">
                                {b.part1Songs >= minPart1ToScore ? `+${b.points} pts` : '—'} ·{' '}
                                {formatPercentPtBr(stagePct)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )
      ) : !activeStage ? (
        <div className="bg-white border border-slate-200 rounded-xl p-5 text-center text-xs sm:text-sm text-slate-600">
          Cadastre etapas para visualizar relatórios individuais.
        </div>
      ) : filteredStage.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-5 text-center text-xs sm:text-sm text-slate-600">
          Nenhum competidor registrado nesta etapa para o filtro selecionado.
        </div>
      ) : (
        <div
          className={`relative bg-white border border-slate-200 rounded-xl overflow-hidden ${
            isCanarioModality ? 'print:overflow-visible' : ''
          }`}
        >
          {isCanarioModality && canarioWatermarkUrl && (
            <img
              src={canarioWatermarkUrl}
              alt=""
              aria-hidden="true"
              className="hidden print:block print-color-exact pointer-events-none select-none absolute inset-0 m-auto w-[72%] max-w-[460px] max-h-[88%] object-contain opacity-[0.30]"
            />
          )}

          <div
            className={`relative z-10 hidden sm:block overflow-x-auto ${
              isCanarioModality ? 'print:block print:overflow-visible' : ''
            }`}
          >
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className={`border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600 ${
                    isCanarioModality
                      ? 'print:bg-transparent print:text-sm print:font-bold print:text-slate-800'
                      : ''
                  }`}
                >
                  <th className={`py-2 px-2.5 w-14 ${isCanarioModality ? 'print:py-2.5 print:px-3 print:w-16' : ''}`}>Pos.</th>
                  <th className={`py-2 px-2.5 w-16 ${isCanarioModality ? 'print:py-2.5 print:px-3 print:w-20' : ''}`}>Estaca</th>
                  <th className={`py-2 px-2.5 ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>Nome da Ave</th>
                  <th className={`py-2 px-2.5 hidden lg:table-cell ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>Proprietário</th>
                  <th className={`py-2 px-2.5 text-right ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>{part1Minutes}m</th>
                  <th className={`py-2 px-2.5 text-right ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>{part2Minutes}m</th>
                  <th className={`py-2 px-2.5 text-right ${isCanarioModality ? 'print:py-2.5 print:px-3' : ''}`}>Pontos</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y divide-slate-100 text-xs sm:text-sm ${
                  isCanarioModality ? 'print:divide-slate-200/80 print:text-base' : ''
                }`}
              >
                {filteredStage.map((row, idx) => (
                  <tr key={row.entry.id} className="hover:bg-slate-50/80 transition-colors">
                    <td
                      className={`py-1.5 px-2.5 font-mono tabular-nums font-bold text-slate-900 ${
                        isCanarioModality ? 'print:py-2.5 print:px-3 print:text-lg' : ''
                      }`}
                    >
                      {row.entry.part1Songs >= minPart1ToScore ? `${row.position}º` : '—'}
                      {memberFilter !== 'all' && row.entry.part1Songs >= minPart1ToScore && (
                        <span
                          className={`ml-1 text-[11px] font-normal text-slate-400 ${
                            isCanarioModality ? 'print:text-xs' : ''
                          }`}
                        >
                          (#{idx + 1})
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-1.5 px-2.5 font-mono tabular-nums text-slate-700 ${
                        isCanarioModality ? 'print:py-2.5 print:px-3' : ''
                      }`}
                    >
                      {row.entry.stakeNumber || '—'}
                    </td>
                    <td
                      className={`py-1.5 px-2.5 font-semibold text-slate-900 ${
                        isCanarioModality ? 'print:py-2.5 print:px-3 print:font-bold' : ''
                      }`}
                    >
                      {row.bird.name}
                      <span
                        className={`block lg:hidden text-[11px] font-normal text-slate-500 ${
                          isCanarioModality ? 'print:text-xs' : ''
                        }`}
                      >
                        {row.bird.ownerName}
                      </span>
                    </td>
                    <td
                      className={`py-1.5 px-2.5 text-slate-700 hidden lg:table-cell ${
                        isCanarioModality ? 'print:py-2.5 print:px-3' : ''
                      }`}
                    >
                      {row.bird.ownerName}
                    </td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-700 ${
                        isCanarioModality ? 'print:py-2.5 print:px-3 print:font-semibold' : ''
                      }`}
                    >
                      {formatScoreValue(row.entry.part1Songs, modality)}
                    </td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 ${
                        isCanarioModality ? 'print:py-2.5 print:px-3 print:font-bold' : ''
                      }`}
                    >
                      {formatScoreValue(row.entry.part2Songs, modality)}
                    </td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                        isCanarioModality ? 'print:py-2.5 print:px-3' : ''
                      } ${
                        row.entry.part1Songs >= minPart1ToScore
                          ? 'text-emerald-800'
                          : 'text-slate-400 font-normal'
                      }`}
                    >
                      {row.entry.part1Songs >= minPart1ToScore ? `${row.points} pts` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul
            className={`relative z-10 sm:hidden divide-y divide-slate-100 ${
              isCanarioModality ? 'print:hidden' : ''
            }`}
          >
            {filteredStage.map((row) => (
              <li key={row.entry.id} className="px-2.5 py-2 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                      {row.entry.part1Songs >= minPart1ToScore ? `${row.position}º` : '—'}
                    </span>
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-slate-900 truncate">
                        {row.bird.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        <span className="font-mono font-medium text-slate-700">
                          {row.entry.stakeNumber
                            ? `Estaca ${row.entry.stakeNumber}`
                            : 'Sem estaca'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{row.bird.ownerName}</span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                      row.entry.part1Songs >= minPart1ToScore
                        ? 'text-emerald-800'
                        : 'text-slate-400 font-normal'
                    }`}
                  >
                    {row.entry.part1Songs >= minPart1ToScore ? `${row.points} pts` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>
                    {part1Minutes}m:{' '}
                    <strong className="font-mono tabular-nums text-slate-800">
                      {formatScoreValue(row.entry.part1Songs, modality)}
                    </strong>
                  </span>
                  <span>
                    {part2Minutes}m:{' '}
                    <strong className="font-mono tabular-nums text-slate-900">
                      {formatScoreValue(row.entry.part2Songs, modality)}
                    </strong>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recharts Bird Score Evolution Line Chart */}
      <BirdEvolutionChart
        birds={birds}
        stages={stages}
        entries={entries}
        generalRanking={generalRanking}
        modality={modality}
        part1Minutes={part1Minutes}
        part2Minutes={part2Minutes}
        scoringPositions={scoringPositions}
        minPart1ToScore={minPart1ToScore}
      />

      {/* Participation Certificates Generator (PNG / PDF) */}
      <CertificateGeneratorCard
        championshipName={championshipName}
        seasonYear={seasonYear}
        modality={modality}
        stages={stages}
        birds={birds}
        entries={entries}
        eventLogoDataUrl={eventLogoDataUrl}
        certificateLogoDataUrl={certificateLogoDataUrl}
        onUpdateCertificateLogo={onUpdateCertificateLogo}
        onUpdateStageCertificateTheme={onUpdateStageCertificateTheme}
        readOnly={readOnly}
        scoringPositions={scoringPositions}
        minPart1ToScore={minPart1ToScore}
        preferredStageFilterId={
          reportMode === 'top60' && isTop60Enabled
            ? (mataNorteStage?.id ?? currentReportStage?.id ?? orderedStages[0]?.id)
            : reportMode === 'stage' && activeStage
              ? activeStage.id
              : undefined
        }
      />
    </div>
  );
}
