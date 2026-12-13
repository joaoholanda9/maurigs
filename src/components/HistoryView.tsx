import {
  Archive,
  ArrowLeft,
  CalendarDays,
  Download,
  FileSpreadsheet,
  ImageDown,
  Lock,
  LockOpen,
  MapPin,
  Printer,
  Search,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BIRD_MODALITIES,
  type BirdModality,
  type ClosedStageRecord,
  type MemberFilter,
  type StageCertificateTheme,
} from '../types/championship';
import {
  AOPE_OFFICIAL_LOGO_URL,
  resolveReportLogoUrl,
  resolveStageCardLogoUrl,
} from '../utils/certificateExport';
import {
  loadImageElement,
  prepareTransparentLogoCanvas,
} from '../utils/reportCanvasHelpers';
import { exportReportToExcel, exportReportToPng } from '../utils/reportExport';
import {
  computeStageRanking,
  downloadCsvFile,
  filterByMemberStatus,
  formatDatePtBr,
  formatScoreValue,
  isTimeScoredModality,
} from '../utils/scoring';
import { CLOSED_STAGE_BADGE_CLASS, getModalityTheme } from '../utils/modalityTheme';
import { CertificateGeneratorCard } from './CertificateGeneratorCard';
import { MemberFilterControl } from './MemberFilterControl';

interface HistoryViewProps {
  closedStages: ClosedStageRecord[];
  preselectedStageKey?: string | null;
  onReopenStage: (
    stageId: string,
    championshipId: string
  ) => { ok: boolean; error?: string };
  onUpdateCertificateLogo?: (
    logoDataUrl: string | undefined,
    championshipId: string
  ) => void;
  onUpdateStageCertificateTheme?: (
    stageId: string,
    theme: StageCertificateTheme,
    championshipId: string
  ) => void;
  onClearPreselection?: () => void;
}

const FILTER_LABELS: Record<MemberFilter, string> = {
  all: 'Todos os competidores',
  members: 'Apenas Sócios',
  non_members: 'Não Sócios',
};

function makeRecordKey(championshipId: string, stageId: string): string {
  return `${championshipId}::${stageId}`;
}

function formatClosedDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function HistoryView({
  closedStages,
  preselectedStageKey,
  onReopenStage,
  onUpdateCertificateLogo,
  onUpdateStageCertificateTheme,
  onClearPreselection,
}: HistoryViewProps) {
  const [modalityFilter, setModalityFilter] = useState<'Todas' | BirdModality>('Todas');
  const [yearFilter, setYearFilter] = useState<'Todos' | number>('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  // List-first UX: null displays only closed stage cards; clicking a card opens its read-only detail
  const [selectedRecordKey, setSelectedRecordKey] = useState<string | null>(() => {
    if (
      preselectedStageKey &&
      closedStages.some(
        (r) => makeRecordKey(r.championship.id, r.stage.id) === preselectedStageKey
      )
    ) {
      return preselectedStageKey;
    }
    return null;
  });

  // Detail-view controls
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');
  const [stageSearch, setStageSearch] = useState('');
  const [confirmReopenOpen, setConfirmReopenOpen] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const [pngExportError, setPngExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!preselectedStageKey) return;
    const exists = closedStages.some(
      (r) => makeRecordKey(r.championship.id, r.stage.id) === preselectedStageKey
    );
    if (exists) {
      setSelectedRecordKey(preselectedStageKey);
    }
  }, [preselectedStageKey, closedStages]);

  useEffect(() => {
    if (!selectedRecordKey) return;
    const stillExists = closedStages.some(
      (r) => makeRecordKey(r.championship.id, r.stage.id) === selectedRecordKey
    );
    if (!stillExists) {
      setSelectedRecordKey(null);
    }
  }, [closedStages, selectedRecordKey]);

  // Reset detail filters when opening/switching a stage card
  useEffect(() => {
    setMemberFilter('all');
    setStageSearch('');
    setConfirmReopenOpen(false);
  }, [selectedRecordKey]);

  const availableYears = useMemo(() => {
    const years = new Set<number>();
    for (const r of closedStages) {
      years.add(r.championship.seasonYear);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [closedStages]);

  const normalizedListSearch = searchQuery.trim().toLowerCase();

  const filteredClosedStages = useMemo(() => {
    return closedStages.filter(({ championship, stage }) => {
      if (modalityFilter !== 'Todas' && championship.modality !== modalityFilter) {
        return false;
      }
      if (yearFilter !== 'Todos' && championship.seasonYear !== yearFilter) {
        return false;
      }
      if (normalizedListSearch) {
        const stageLabel = `etapa ${String(stage.stageNumber).padStart(2, '0')} ${stage.name}`.toLowerCase();
        const matchesStage =
          stageLabel.includes(normalizedListSearch) ||
          stage.address.toLowerCase().includes(normalizedListSearch);
        const matchesChamp = championship.name
          .toLowerCase()
          .includes(normalizedListSearch);
        const birdMap = new Map(championship.birds.map((b) => [b.id, b]));
        const matchesParticipant = championship.entries.some((e) => {
          if (e.stageId !== stage.id) return false;
          const b = birdMap.get(e.birdId);
          if (!b) return false;
          return (
            b.name.toLowerCase().includes(normalizedListSearch) ||
            b.ownerName.toLowerCase().includes(normalizedListSearch) ||
            e.stakeNumber.toLowerCase().includes(normalizedListSearch)
          );
        });
        if (!matchesStage && !matchesChamp && !matchesParticipant) {
          return false;
        }
      }
      return true;
    });
  }, [closedStages, modalityFilter, yearFilter, normalizedListSearch]);

  const cardSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        participantCount: number;
        qualifiedCount: number;
        winnerName: string;
        winnerOwner: string;
        winnerPoints: number;
      }
    >();
    for (const { championship, stage } of filteredClosedStages) {
      const key = makeRecordKey(championship.id, stage.id);
      const minP1 = championship.rules.minPart1ToScore;
      const ranked = computeStageRanking(stage, championship.entries, championship.birds, {
        scoringPositions: championship.rules.scoringPositions,
        minPart1ToScore: minP1,
      });
      const qualified = ranked.filter((r) => r.entry.part1Songs >= minP1);
      const winner = qualified[0];
      map.set(key, {
        participantCount: ranked.length,
        qualifiedCount: qualified.length,
        winnerName: winner?.bird.name ?? 'Sem pontuação',
        winnerOwner: winner?.bird.ownerName ?? '',
        winnerPoints: winner?.points ?? 0,
      });
    }
    return map;
  }, [filteredClosedStages]);

  const selectedRecord = useMemo(() => {
    if (!selectedRecordKey) return null;
    return (
      closedStages.find(
        (r) => makeRecordKey(r.championship.id, r.stage.id) === selectedRecordKey
      ) ?? null
    );
  }, [closedStages, selectedRecordKey]);

  const selectedStageLogoUrl = selectedRecord
    ? resolveReportLogoUrl({
        championshipName: selectedRecord.championship.name,
        modality: selectedRecord.championship.modality,
        stageName: selectedRecord.stage.name,
        stageLogoDataUrl: selectedRecord.stage.logoDataUrl,
        eventLogoDataUrl: selectedRecord.championship.eventLogoDataUrl,
        certificateLogoDataUrl: selectedRecord.championship.certificateLogoDataUrl,
      })
    : undefined;

  const [preparedHistoryLogoUrl, setPreparedHistoryLogoUrl] = useState<string | undefined>(
    selectedStageLogoUrl
  );

  useEffect(() => {
    if (!selectedStageLogoUrl) {
      setPreparedHistoryLogoUrl(undefined);
      return;
    }
    setPreparedHistoryLogoUrl(selectedStageLogoUrl);
    if (selectedStageLogoUrl !== AOPE_OFFICIAL_LOGO_URL) return;
    let active = true;
    void loadImageElement(selectedStageLogoUrl).then((img) => {
      if (!active || !img || img.naturalWidth === 0) return;
      try {
        const prepared = prepareTransparentLogoCanvas(img);
        setPreparedHistoryLogoUrl(prepared.toDataURL('image/png'));
      } catch {
        setPreparedHistoryLogoUrl(selectedStageLogoUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedStageLogoUrl]);

  const part1Minutes = selectedRecord?.championship.rules.part1Minutes ?? 10;
  const part2Minutes = selectedRecord?.championship.rules.part2Minutes ?? 15;
  const scoringPositions = selectedRecord?.championship.rules.scoringPositions ?? 30;
  const minPart1ToScore = selectedRecord?.championship.rules.minPart1ToScore ?? 1;
  const isTimeModality = isTimeScoredModality(selectedRecord?.championship.modality);

  const stageRanking = useMemo(() => {
    if (!selectedRecord) return [];
    return computeStageRanking(
      selectedRecord.stage,
      selectedRecord.championship.entries,
      selectedRecord.championship.birds,
      { scoringPositions, minPart1ToScore }
    );
  }, [selectedRecord, scoringPositions, minPart1ToScore]);

  const qualifiedStageRanking = useMemo(
    () => stageRanking.filter((r) => r.entry.part1Songs >= minPart1ToScore),
    [stageRanking, minPart1ToScore]
  );

  const stageCounts = useMemo(
    () => ({
      all: stageRanking.length,
      members: stageRanking.filter((r) => r.bird.isMember).length,
      nonMembers: stageRanking.filter((r) => !r.bird.isMember).length,
    }),
    [stageRanking]
  );

  const normalizedStageSearch = stageSearch.trim().toLowerCase();

  const filteredStage = useMemo(() => {
    const byMember = filterByMemberStatus(stageRanking, memberFilter);
    if (!normalizedStageSearch) return byMember;
    return byMember.filter(
      (r) =>
        r.bird.name.toLowerCase().includes(normalizedStageSearch) ||
        r.bird.ownerName.toLowerCase().includes(normalizedStageSearch) ||
        r.entry.stakeNumber.toLowerCase().includes(normalizedStageSearch)
    );
  }, [stageRanking, memberFilter, normalizedStageSearch]);

  const qualifiedFilteredStage = useMemo(
    () => filteredStage.filter((r) => r.entry.part1Songs >= minPart1ToScore),
    [filteredStage, minPart1ToScore]
  );

  const handleBackToCards = () => {
    setSelectedRecordKey(null);
    onClearPreselection?.();
  };

  const handleConfirmReopen = () => {
    if (!selectedRecord) return;
    const res = onReopenStage(selectedRecord.stage.id, selectedRecord.championship.id);
    if (res.ok) {
      setConfirmReopenOpen(false);
      setSelectedRecordKey(null);
      onClearPreselection?.();
    }
  };

  const handleExportStageExcel = () => {
    if (!selectedRecord) return;
    const { championship, stage } = selectedRecord;
    const emittedLabel = formatClosedDate(new Date().toISOString());
    const stageLabel = `Etapa ${String(stage.stageNumber).padStart(2, '0')} — ${stage.name}`;
    const tieRule =
      stage.tiebreakMode === 'manual' ? 'Desempate Manual' : 'Mesma Pontuação';

    exportReportToExcel({
      filename: `historico-${championship.modality.toLowerCase()}-etapa-${String(stage.stageNumber).padStart(2, '0')}.xlsx`,
      sheetName: `Etapa ${String(stage.stageNumber).padStart(2, '0')}`,
      metadataRows: [
        ['Evento', championship.name],
        ['Modalidade', championship.modality],
        ['Temporada', championship.seasonYear],
        ['Status da Etapa', 'Encerrada (Somente Leitura)'],
        ['Encerrada em', formatClosedDate(stage.closedAt)],
        ['Etapa', stageLabel],
        ['Data da Etapa', formatDatePtBr(stage.date)],
        ['Local / Endereço', stage.address],
        ['Participantes e Regra', `${filteredStage.length} aves · ${tieRule}`],
        ['Filtro Aplicado', FILTER_LABELS[memberFilter]],
        ['Emitido em', emittedLabel],
      ],
      headers: [
        'Posição',
        'Estaca',
        'Nome da Ave',
        'Proprietário',
        isTimeModality ? `Tempo (${part1Minutes} min)` : `Cantos (${part1Minutes} min)`,
        isTimeModality ? `Tempo (${part2Minutes} min)` : `Cantos (${part2Minutes} min)`,
        'Pontos Ganhos',
      ],
      rows: filteredStage.map((r) => [
        r.entry.part1Songs >= minPart1ToScore ? `${r.position}º` : '—',
        r.entry.stakeNumber || '—',
        r.bird.name,
        r.bird.ownerName,
        formatScoreValue(r.entry.part1Songs, championship.modality),
        formatScoreValue(r.entry.part2Songs, championship.modality),
        r.entry.part1Songs >= minPart1ToScore ? r.points : 0,
      ]),
    });
  };

  const handleExportStagePng = async () => {
    if (!selectedRecord || qualifiedFilteredStage.length === 0 || exportingPng) return;
    const { championship, stage } = selectedRecord;
    const emittedLabel = formatClosedDate(new Date().toISOString());
    const stageLabel = `Etapa ${String(stage.stageNumber).padStart(2, '0')} — ${stage.name}`;
    const tieRule =
      stage.tiebreakMode === 'manual' ? 'Desempate Manual' : 'Mesma Pontuação';

    setPngExportError(null);
    setExportingPng(true);
    try {
      await exportReportToPng({
        filename: `historico-${championship.modality.toLowerCase()}-etapa-${String(stage.stageNumber).padStart(2, '0')}.png`,
        championshipName: championship.name,
        seasonYear: championship.seasonYear,
        modality: championship.modality,
        reportTitle: 'Relatório Oficial por Etapa',
        stageHighlight: `${stage.stageNumber}ª ETAPA ${formatDatePtBr(stage.date)}`,
        stageLocation: stage.address,
        issuedAtText: emittedLabel,
        filterLabel: FILTER_LABELS[memberFilter],
        eventLogoDataUrl: selectedStageLogoUrl,
        infoBlocks: [
          {
            label: 'Etapa Encerrada',
            value: `${stageLabel} · Data: ${formatDatePtBr(stage.date)}`,
          },
          {
            label: 'Local',
            value: stage.address,
          },
          {
            label: 'Participação e Desempate',
            value: `${qualifiedFilteredStage.length} aves pontuaram · 1º ${part2Minutes}m > 2º ${part1Minutes}m > ${tieRule}`,
          },
        ],
        columns: [
          { label: 'POS', width: 76, align: 'center', emphasis: 'bold' },
          { label: 'NOME DA AVE', width: 326, align: 'center', emphasis: 'bold' },
          { label: 'PROPRIETÁRIO', width: 372, align: 'center' },
          { label: 'PARCIAL', width: 110, align: 'center' },
          { label: 'FINAL', width: 110, align: 'center' },
          { label: 'PONTUAÇÃO', width: 126, align: 'center', emphasis: 'emerald' },
        ],
        rows: qualifiedFilteredStage.map((r) => [
          `${r.position}º`,
          r.bird.name.toUpperCase(),
          r.bird.ownerName.toUpperCase(),
          formatScoreValue(r.entry.part1Songs, championship.modality),
          formatScoreValue(r.entry.part2Songs, championship.modality),
          String(r.points),
        ]),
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

  const handleExportStageCsv = () => {
    if (!selectedRecord) return;
    const { championship, stage } = selectedRecord;
    const headers = [
      'Posição',
      'Estaca',
      'Nome da Ave',
      'Proprietário',
      `${isTimeModality ? 'Tempo' : 'Cantos'} (${part1Minutes} min)`,
      `${isTimeModality ? 'Tempo' : 'Cantos'} (${part2Minutes} min)`,
      'Pontos Ganhos',
    ];
    const rows = filteredStage.map((r) => [
      r.entry.part1Songs >= minPart1ToScore ? `${r.position}º` : '—',
      r.entry.stakeNumber || '—',
      r.bird.name,
      r.bird.ownerName,
      formatScoreValue(r.entry.part1Songs, championship.modality),
      formatScoreValue(r.entry.part2Songs, championship.modality),
      r.entry.part1Songs >= minPart1ToScore ? r.points : 0,
    ]);
    downloadCsvFile(
      `historico-${championship.modality.toLowerCase()}-etapa-${String(stage.stageNumber).padStart(2, '0')}.csv`,
      headers,
      rows
    );
  };

  if (closedStages.length === 0) {
    return (
      <div className="space-y-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto">
            <Archive className="w-6 h-6 text-slate-500" />
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
            Histórico / Encerrados
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Nenhuma etapa foi encerrada ainda. Você pode encerrar qualquer etapa diretamente em{' '}
            <strong>Etapas</strong> ou na <strong>Mesa do Torneio</strong> através da opção{' '}
            <strong>Encerrar Etapa</strong>, deixando apenas aquela etapa em modo somente leitura enquanto o campeonato segue ativo.
          </p>
        </div>
      </div>
    );
  }

  // Detail View: selected closed stage opened in read-only mode
  if (selectedRecord) {
    const { championship, stage } = selectedRecord;
    const tieRuleLabel =
      stage.tiebreakMode === 'manual' ? 'Desempate manual' : 'Mesma pontuação';

    return (
      <div className="space-y-2.5 sm:space-y-3">
        {/* Top Navigation Back + Reopen Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <button
            type="button"
            onClick={handleBackToCards}
            className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar à lista de cards</span>
          </button>

          {!confirmReopenOpen && (
            <button
              type="button"
              onClick={() => setConfirmReopenOpen(true)}
              className="min-h-[36px] px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-colors cursor-pointer"
            >
              <LockOpen className="w-3.5 h-3.5" />
              <span>Reabrir Etapa</span>
            </button>
          )}
        </div>

        {confirmReopenOpen && (
          <div
            role="alertdialog"
            aria-label="Confirmar reabertura da etapa"
            className="bg-emerald-50 border border-emerald-300 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 print:hidden"
          >
            <p className="text-xs text-emerald-950">
              Reabrir a{' '}
              <strong>
                Etapa {String(stage.stageNumber).padStart(2, '0')} — {stage.name}
              </strong>
              ? Ela sairá do Histórico / Encerrados e ficará disponível para edição em{' '}
              <strong>Etapas</strong> e na <strong>Mesa do Torneio</strong>.
            </p>
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmReopenOpen(false)}
                className="min-h-[34px] px-3 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmReopen}
                className="min-h-[34px] px-3.5 py-1 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                <LockOpen className="w-3.5 h-3.5" />
                <span>Confirmar Reabertura</span>
              </button>
            </div>
          </div>
        )}

        {/* Stage Read-Only Header & Rules Summary */}
        <section className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              {selectedStageLogoUrl && (
                <img
                  src={preparedHistoryLogoUrl ?? selectedStageLogoUrl}
                  alt={`Logotipo ${championship.name}`}
                  className={
                    selectedStageLogoUrl === AOPE_OFFICIAL_LOGO_URL
                      ? 'w-16 h-11 sm:w-20 sm:h-12 object-contain bg-transparent shrink-0'
                      : 'w-10 h-10 object-contain bg-transparent shrink-0'
                  }
                />
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${getModalityTheme(championship.modality).badgeClass}`}
                  >
                    {championship.modality} · {championship.seasonYear}
                  </span>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 truncate">
                    {championship.name}
                  </p>
                </div>
                <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-tight truncate mt-0.5">
                  Etapa {String(stage.stageNumber).padStart(2, '0')} — {stage.name}
                </h1>
                <p className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-slate-800">
                    <CalendarDays className="w-3 h-3 text-slate-400" />
                    {formatDatePtBr(stage.date)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-slate-400" />
                    {stage.address}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-col items-start md:items-end gap-0.5 shrink-0">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${CLOSED_STAGE_BADGE_CLASS}`}
              >
                <Lock className="w-3 h-3" />
                Etapa Encerrada (Somente Leitura)
              </span>
              <span className="text-[11px] text-slate-500">
                Encerrada em {formatClosedDate(stage.closedAt)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Participantes
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-slate-900">
                {stageRanking.length} inscrita(s) · {qualifiedStageRanking.length} pontuaram
              </p>
            </div>
            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Tempos da Modalidade
              </p>
              <p className="mt-0.5 font-mono tabular-nums font-bold text-slate-900">
                {part1Minutes} min / {part2Minutes} min
              </p>
            </div>
            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Pontuação
              </p>
              <p className="mt-0.5 font-medium text-slate-800">
                1º ao {scoringPositions}º ({scoringPositions} a 1 pt)
              </p>
            </div>
            <div className="bg-slate-50 rounded-lg px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Desempate
              </p>
              <p className="mt-0.5 font-medium text-slate-800 truncate">
                1º {part2Minutes}m · 2º {part1Minutes}m · {tieRuleLabel}
              </p>
            </div>
          </div>

          {championship.rules.rulesNotes && (
            <p className="text-[11px] text-slate-600 bg-slate-50/80 border border-slate-200/70 rounded-lg px-2.5 py-1.5">
              <strong className="text-slate-700">Regulamento:</strong>{' '}
              {championship.rules.rulesNotes}
            </p>
          )}
        </section>

        {/* Filter + Exports Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-2 sm:p-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 print:hidden">
          <div className="relative flex-1 min-w-0 lg:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={stageSearch}
              onChange={(e) => setStageSearch(e.target.value)}
              placeholder="Buscar ave, proprietário ou estaca..."
              aria-label="Buscar na classificação da etapa"
              className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-1.5 sm:gap-2">
            <MemberFilterControl
              value={memberFilter}
              onChange={setMemberFilter}
              counts={stageCounts}
            />

            <div className="inline-flex flex-wrap items-center gap-1.5 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={() => void handleExportStagePng()}
                disabled={exportingPng || qualifiedFilteredStage.length === 0}
                title={
                  qualifiedFilteredStage.length === 0
                    ? 'É necessário ao menos uma ave pontuada para gerar a arte PNG'
                    : 'Baixar classificação da etapa em PNG'
                }
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5 text-emerald-700" />
                <span>{exportingPng ? 'Gerando PNG...' : 'PNG'}</span>
              </button>
              {pngExportError && (
                <span className="text-[11px] font-medium text-red-700">
                  {pngExportError}
                </span>
              )}
              <button
                type="button"
                onClick={handleExportStageExcel}
                disabled={filteredStage.length === 0}
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={handleExportStageCsv}
                disabled={filteredStage.length === 0}
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-700" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                disabled={filteredStage.length === 0}
                aria-label="Imprimir classificação da etapa"
                className="min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Imprimir</span>
              </button>
            </div>
          </div>
        </div>

        {/* Full Read-Only Stage Classification */}
        {filteredStage.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-center text-xs sm:text-sm text-slate-600">
            Nenhum competidor encontrado nesta etapa para os filtros atuais.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                    <th className="py-2 px-2.5 w-14">Pos.</th>
                    <th className="py-2 px-2.5 w-16">Estaca</th>
                    <th className="py-2 px-2.5">Nome da Ave</th>
                    <th className="py-2 px-2.5 hidden lg:table-cell">Proprietário</th>
                    <th className="py-2 px-2.5 text-right">{part1Minutes}m</th>
                    <th className="py-2 px-2.5 text-right">{part2Minutes}m</th>
                    <th className="py-2 px-2.5 text-right">Pontos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredStage.map((row) => {
                    const isQualified = row.entry.part1Songs >= minPart1ToScore;
                    return (
                      <tr key={row.entry.id} className="hover:bg-slate-50/70">
                        <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-slate-900">
                          {isQualified ? `${row.position}º` : '—'}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-700">
                          {row.entry.stakeNumber || '—'}
                        </td>
                        <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                          <span>{row.bird.name}</span>
                          {row.isTied && isQualified && (
                            <span className="ml-1.5 text-[11px] font-normal text-amber-700">
                              Empate
                            </span>
                          )}
                          <span className="block lg:hidden text-[11px] font-normal text-slate-500">
                            {row.bird.ownerName}
                          </span>
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-700 hidden lg:table-cell">
                          {row.bird.ownerName}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-700">
                          {formatScoreValue(row.entry.part1Songs, championship.modality)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScoreValue(row.entry.part2Songs, championship.modality)}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                            isQualified
                              ? 'text-emerald-800'
                              : 'text-slate-400 font-normal'
                          }`}
                        >
                          {isQualified ? `${row.points} pts` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="sm:hidden divide-y divide-slate-100">
              {filteredStage.map((row) => {
                const isQualified = row.entry.part1Songs >= minPart1ToScore;
                return (
                  <li key={row.entry.id} className="px-2.5 py-2 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                          {isQualified ? `${row.position}º` : '—'}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-xs font-bold text-slate-900 truncate">
                            {row.bird.name}
                            {row.isTied && isQualified ? ' · Empate' : ''}
                          </p>
                          <p className="text-[11px] text-slate-600 truncate">
                            {row.entry.stakeNumber
                              ? `Estaca ${row.entry.stakeNumber} · `
                              : ''}
                            {row.bird.ownerName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`font-mono tabular-nums text-xs font-bold shrink-0 ${
                          isQualified
                            ? 'text-emerald-800'
                            : 'text-slate-400 font-normal'
                        }`}
                      >
                        {isQualified ? `${row.points} pts` : '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>
                        {part1Minutes}m:{' '}
                        <strong className="font-mono tabular-nums text-slate-800">
                          {formatScoreValue(row.entry.part1Songs, championship.modality)}
                        </strong>
                      </span>
                      <span>
                        {part2Minutes}m:{' '}
                        <strong className="font-mono tabular-nums text-slate-900">
                          {formatScoreValue(row.entry.part2Songs, championship.modality)}
                        </strong>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Stage Certificates */}
        <CertificateGeneratorCard
          championshipName={championship.name}
          seasonYear={championship.seasonYear}
          modality={championship.modality}
          stages={[stage]}
          birds={championship.birds}
          entries={championship.entries}
          eventLogoDataUrl={championship.eventLogoDataUrl}
          certificateLogoDataUrl={championship.certificateLogoDataUrl}
          onUpdateCertificateLogo={
            onUpdateCertificateLogo
              ? (logo) => onUpdateCertificateLogo(logo, championship.id)
              : undefined
          }
          onUpdateStageCertificateTheme={
            onUpdateStageCertificateTheme
              ? (stId, theme) =>
                  onUpdateStageCertificateTheme(stId, theme, championship.id)
              : undefined
          }
          readOnly
          scoringPositions={scoringPositions}
          minPart1ToScore={minPart1ToScore}
          lockedStageId={stage.id}
        />
      </div>
    );
  }

  // Cards List Mode ONLY (Default when no card is selected)
  return (
    <div className="space-y-2.5 sm:space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900">
            Histórico / Encerrados
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-600">
            Clique em qualquer etapa encerrada para abrir a classificação completa em modo somente leitura, exportações e certificados.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 self-start sm:self-auto shrink-0">
          <Lock className="w-3.5 h-3.5" />
          <span>
            {closedStages.length}{' '}
            {closedStages.length === 1 ? 'etapa encerrada' : 'etapas encerradas'}
          </span>
        </span>
      </div>

      {/* Filters Bar: Modality + Year + Search */}
      <section
        aria-label="Filtros das etapas encerradas"
        className="bg-white border border-slate-200 rounded-xl p-2.5 grid grid-cols-2 sm:grid-cols-12 gap-2"
      >
        <div className="col-span-1 sm:col-span-3">
          <label
            htmlFor="history-modality-filter"
            className="block text-[10px] font-semibold text-slate-600 mb-0.5"
          >
            Modalidade
          </label>
          <select
            id="history-modality-filter"
            value={modalityFilter}
            onChange={(e) =>
              setModalityFilter(e.target.value as 'Todas' | BirdModality)
            }
            className="w-full min-h-[34px] px-2 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700 cursor-pointer"
          >
            <option value="Todas">Todas</option>
            {BIRD_MODALITIES.filter((mod) => mod !== 'Papa-Capim').map((mod) => (
              <option key={mod} value={mod}>
                {mod}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-1 sm:col-span-2">
          <label
            htmlFor="history-year-filter"
            className="block text-[10px] font-semibold text-slate-600 mb-0.5"
          >
            Ano
          </label>
          <select
            id="history-year-filter"
            value={yearFilter === 'Todos' ? 'Todos' : String(yearFilter)}
            onChange={(e) =>
              setYearFilter(
                e.target.value === 'Todos' ? 'Todos' : Number(e.target.value)
              )
            }
            className="w-full min-h-[34px] px-2 text-xs sm:text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700 cursor-pointer"
          >
            <option value="Todos">Todos</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-2 sm:col-span-7">
          <label
            htmlFor="history-search-input"
            className="block text-[10px] font-semibold text-slate-600 mb-0.5"
          >
            Buscar por Etapa, Campeonato, Ave ou Proprietário
          </label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="history-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Digite etapa, local, campeonato, ave ou proprietário..."
              className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
            />
          </div>
        </div>
      </section>

      {filteredClosedStages.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-5 text-center space-y-2">
          <p className="text-xs sm:text-sm font-semibold text-slate-800">
            Nenhuma etapa encerrada corresponde aos filtros atuais.
          </p>
          <button
            type="button"
            onClick={() => {
              setModalityFilter('Todas');
              setYearFilter('Todos');
              setSearchQuery('');
            }}
            className="min-h-[34px] px-3 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <section
          aria-label="Cards das etapas encerradas"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
        >
          {filteredClosedStages.map(({ championship, stage }) => {
            const key = makeRecordKey(championship.id, stage.id);
            const summary = cardSummaries.get(key);
            const theme = getModalityTheme(championship.modality);
            const cardLogoUrl = resolveStageCardLogoUrl({
              championshipName: championship.name,
              modality: championship.modality,
              stageName: stage.name,
              stageLogoDataUrl: stage.logoDataUrl,
              eventLogoDataUrl: championship.eventLogoDataUrl,
              certificateLogoDataUrl: championship.certificateLogoDataUrl,
            });
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedRecordKey(key)}
                className={`text-left rounded-2xl border border-slate-200 border-t-4 ${theme.cardBorderTopClass} ${theme.cardHoverBorderClass} bg-white hover:shadow-sm p-3 transition-all cursor-pointer space-y-2 flex flex-col justify-between`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${theme.badgeClass}`}
                    >
                      {championship.modality} · {championship.seasonYear}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${CLOSED_STAGE_BADGE_CLASS}`}
                    >
                      <Lock className="w-2.5 h-2.5" />
                      Encerrada
                    </span>
                  </div>

                  <div className="flex items-start gap-2 min-w-0">
                    {cardLogoUrl && (
                      <img
                        src={cardLogoUrl}
                        alt={`Logotipo ${stage.name}`}
                        className="w-10 h-8 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0 mt-0.5"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 leading-snug truncate">
                        Etapa {String(stage.stageNumber).padStart(2, '0')} — {stage.name}
                      </h2>
                      <p className={`text-[11px] font-semibold truncate ${theme.textAccentClass}`}>
                        {championship.name}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-0.5 text-[11px] text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="font-mono tabular-nums">
                        {formatDatePtBr(stage.date)}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-1">{stage.address}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 truncate">
                      <Trophy className="w-3 h-3 text-amber-600 shrink-0" />
                      <strong className="text-slate-800 truncate">
                        {summary?.winnerName ?? 'Sem pontuação'}
                      </strong>
                      {summary && summary.winnerPoints > 0 && (
                        <span className="font-mono tabular-nums text-emerald-800 font-semibold shrink-0">
                          ({summary.winnerPoints} pts)
                        </span>
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0 text-slate-500">
                      <Users className="w-3 h-3 text-slate-400" />
                      {summary?.participantCount ?? 0}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    Encerrada em {formatClosedDate(stage.closedAt)}
                  </p>
                </div>
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}
