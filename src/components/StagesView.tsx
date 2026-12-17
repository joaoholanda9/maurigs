import {
  AlertTriangle,
  Archive,
  ArrowRight,
  CalendarDays,
  Hash,
  ImagePlus,
  Lock,
  LockOpen,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { Bird, BirdModality, Stage, StageEntry } from '../types/championship';
import { resolveStageCardLogoUrl } from '../utils/certificateExport';
import { CLOSED_STAGE_BADGE_CLASS, getModalityTheme } from '../utils/modalityTheme';
import { normalizeUploadedLogoFile } from '../utils/reportCanvasHelpers';
import {
  compareStakeNumbers,
  filterMataNorteScoringBirds,
  formatDatePtBr,
  getNextAvailableStakeNumber,
} from '../utils/scoring';
import { StakeNumberInput } from './StakeNumberInput';

interface StagesViewProps {
  championshipName: string;
  seasonYear: number;
  modality?: BirdModality;
  plannedStages: number;
  scoringPositions?: number;
  minPart1ToScore?: number;
  readOnly?: boolean;
  stages: Stage[];
  birds: Bird[];
  entries: StageEntry[];
  eventLogoDataUrl?: string;
  certificateLogoDataUrl?: string;
  onAddStage: (input: {
    stageNumber: number;
    name: string;
    date: string;
    address: string;
    logoDataUrl?: string;
  }) => { ok: boolean; error?: string; stage?: Stage };
  onUpdateStage: (
    id: string,
    input: {
      stageNumber: number;
      name: string;
      date: string;
      address: string;
      logoDataUrl?: string;
    }
  ) => { ok: boolean; error?: string };
  onUpdateStageLogo?: (stageId: string, logoDataUrl: string | undefined) => void;
  onDeleteStage: (id: string) => void;
  onCloseStage: (stageId: string) => { ok: boolean; error?: string };
  onReopenStage: (stageId: string) => { ok: boolean; error?: string };
  onOpenStageTournament: (stageId: string) => void;
  onOpenHistoryStage?: (stageId: string) => void;
  onEnrollBird: (stageId: string, birdId: string, stakeNumber?: string) => void;
  onRemoveBirdFromStage: (stageId: string, birdId: string) => void;
  onUpdateStakeNumber: (entryId: string, stakeNumber: string) => void;
}

export function StagesView({
  championshipName,
  seasonYear,
  modality,
  plannedStages,
  scoringPositions = 30,
  minPart1ToScore = 1,
  readOnly = false,
  stages,
  birds,
  entries,
  eventLogoDataUrl,
  certificateLogoDataUrl,
  onAddStage,
  onUpdateStage,
  onUpdateStageLogo,
  onDeleteStage,
  onCloseStage,
  onReopenStage,
  onOpenStageTournament,
  onOpenHistoryStage,
  onEnrollBird,
  onRemoveBirdFromStage,
  onUpdateStakeNumber,
}: StagesViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<Stage | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null);
  const [confirmReopenId, setConfirmReopenId] = useState<string | null>(null);

  // Estacas modal state
  const [stakesStageId, setStakesStageId] = useState<string | null>(null);
  const [newBirdId, setNewBirdId] = useState<string>('');
  const [sortByStake, setSortByStake] = useState<boolean>(true);

  const [stageNumber, setStageNumber] = useState<number>(1);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [address, setAddress] = useState('');
  const [logoDataUrlDraft, setLogoDataUrlDraft] = useState<string | undefined>(
    undefined
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [cardLogoError, setCardLogoError] = useState<string | null>(null);
  const cardLogoInputRef = useRef<HTMLInputElement | null>(null);
  const cardLogoTargetStageIdRef = useRef<string | null>(null);
  const modalLogoInputRef = useRef<HTMLInputElement | null>(null);

  const birdMap = useMemo(() => new Map(birds.map((b) => [b.id, b])), [birds]);

  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => a.stageNumber - b.stageNumber),
    [stages]
  );

  const stageStatsMap = useMemo(() => {
    const map = new Map<string, { enrolled: number; withStake: number }>();
    for (const e of entries) {
      if (!birdMap.has(e.birdId)) continue;
      const prev = map.get(e.stageId) ?? { enrolled: 0, withStake: 0 };
      prev.enrolled += 1;
      if (e.stakeNumber.trim() !== '') {
        prev.withStake += 1;
      }
      map.set(e.stageId, prev);
    }
    return map;
  }, [entries, birdMap]);

  const stakesStage = useMemo(
    () => stages.find((s) => s.id === stakesStageId) ?? null,
    [stages, stakesStageId]
  );

  const stakesStageEntries = useMemo(() => {
    if (!stakesStage) return [];
    const list = entries
      .filter((e) => e.stageId === stakesStage.id && birdMap.has(e.birdId))
      .map((entry) => ({
        entry,
        bird: birdMap.get(entry.birdId)!,
      }));

    list.sort((a, b) => {
      if (sortByStake) {
        const cmp = compareStakeNumbers(a.entry.stakeNumber, b.entry.stakeNumber);
        if (cmp !== 0) return cmp;
      }
      return a.bird.name.localeCompare(b.bird.name, 'pt-BR');
    });

    return list;
  }, [stakesStage, entries, birdMap, sortByStake]);

  const nextStakeSuggestion = useMemo(
    () => getNextAvailableStakeNumber(stakesStageEntries.map((i) => i.entry)),
    [stakesStageEntries]
  );

  const duplicateStakeSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { entry } of stakesStageEntries) {
      const s = entry.stakeNumber.trim().toUpperCase();
      if (!s) continue;
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [key, count] of counts.entries()) {
      if (count > 1) dups.add(key);
    }
    return dups;
  }, [stakesStageEntries]);

  const { birds: registeredBirds } = useMemo(
    () =>
      filterMataNorteScoringBirds(championshipName, stages, entries, birds, {
        scoringPositions,
        minPart1ToScore,
      }),
    [championshipName, stages, entries, birds, scoringPositions, minPart1ToScore]
  );

  const unenrolledBirdsForStakes = useMemo(() => {
    const enrolledIds = new Set(stakesStageEntries.map((i) => i.bird.id));
    return registeredBirds
      .filter((b) => !enrolledIds.has(b.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [registeredBirds, stakesStageEntries]);

  const nextAvailableNumber = useMemo(() => {
    const used = new Set(stages.map((s) => s.stageNumber));
    for (let i = 1; i <= plannedStages; i++) {
      if (!used.has(i)) return i;
    }
    return plannedStages;
  }, [stages, plannedStages]);

  const openCreateModal = () => {
    if (readOnly || stages.length >= plannedStages) return;
    setEditingStage(null);
    setStageNumber(nextAvailableNumber);
    setName(`Etapa ${String(nextAvailableNumber).padStart(2, '0')}`);
    setDate(new Date().toISOString().slice(0, 10));
    setAddress('');
    setLogoDataUrlDraft(undefined);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (stage: Stage) => {
    if (readOnly || stage.closedAt) return;
    setEditingStage(stage);
    setStageNumber(stage.stageNumber);
    setName(stage.name);
    setDate(stage.date);
    setAddress(stage.address);
    setLogoDataUrlDraft(stage.logoDataUrl);
    setFormError(null);
    setModalOpen(true);
  };

  const openStakesModal = (stageId: string) => {
    setStakesStageId(stageId);
    setNewBirdId('');
  };

  const isStakesStageClosed = Boolean(stakesStage?.closedAt);
  const isStakesReadOnly = readOnly || isStakesStageClosed;

  const handleEnrollWithStake = (e: React.FormEvent) => {
    e.preventDefault();
    if (isStakesReadOnly || !stakesStage || !newBirdId) return;
    onEnrollBird(stakesStage.id, newBirdId);
    setNewBirdId('');
  };

  const handleAutoNumberEmptyStakes = () => {
    if (isStakesReadOnly) return;
    const usedNumbers = new Set(
      stakesStageEntries
        .map((i) => Number.parseInt(i.entry.stakeNumber, 10))
        .filter((n) => Number.isFinite(n) && n > 0)
    );
    let nextNum = 1;
    for (const item of stakesStageEntries) {
      if (item.entry.stakeNumber.trim() === '') {
        while (usedNumbers.has(nextNum)) nextNum++;
        usedNumbers.add(nextNum);
        onUpdateStakeNumber(item.entry.id, String(nextNum).padStart(2, '0'));
        nextNum++;
      }
    }
  };

  const handleCardLogoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetStageId = cardLogoTargetStageIdRef.current;
    cardLogoTargetStageIdRef.current = null;
    if (!file || !targetStageId || !onUpdateStageLogo) return;
    setCardLogoError(null);
    try {
      const normalized = await normalizeUploadedLogoFile(file, {
        maxW: 800,
        maxH: 400,
      });
      onUpdateStageLogo(targetStageId, normalized);
    } catch (err) {
      setCardLogoError(
        err instanceof Error ? err.message : 'Não foi possível carregar a logomarca.'
      );
    }
  };

  const handleModalLogoFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError(null);
    try {
      const normalized = await normalizeUploadedLogoFile(file, {
        maxW: 800,
        maxH: 400,
      });
      setLogoDataUrlDraft(normalized);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Não foi possível carregar a logomarca.'
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!name.trim() || !date || !address.trim()) {
      setFormError('Informe o número/nome, a data e o endereço completo da etapa.');
      return;
    }
    if (stageNumber < 1 || stageNumber > plannedStages) {
      setFormError(`O número da etapa deve estar entre 1 e ${plannedStages}.`);
      return;
    }

    const res = editingStage
      ? onUpdateStage(editingStage.id, {
          stageNumber,
          name,
          date,
          address,
          logoDataUrl: logoDataUrlDraft,
        })
      : onAddStage({
          stageNumber,
          name,
          date,
          address,
          logoDataUrl: logoDataUrlDraft,
        });

    if (!res.ok) {
      setFormError(res.error ?? 'Não foi possível salvar a etapa.');
      return;
    }

    setModalOpen(false);
  };

  const limitReached = stages.length >= plannedStages;

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {readOnly && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-300 rounded-xl px-3 py-2 flex items-center gap-2 text-xs text-amber-950"
        >
          <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            <strong>Campeonato Encerrado:</strong> A edição, criação e exclusão de etapas e estacas está bloqueada.
          </span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {modality && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${getModalityTheme(modality).badgeClass}`}
              >
                {modality}
              </span>
            )}
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 truncate">
              {championshipName} · Temporada {seasonYear}
            </p>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            Etapas do Campeonato
          </h1>
          <p className="text-xs text-slate-600">
            Até {plannedStages} etapas previstas ·{' '}
            <span className="font-mono tabular-nums font-medium text-slate-800">
              {stages.length}/{plannedStages} cadastradas
            </span>
          </p>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={openCreateModal}
            disabled={limitReached}
            className="min-h-[36px] px-3 py-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{limitReached ? `Limite de ${plannedStages} Etapas` : 'Nova Etapa'}</span>
          </button>
        )}
      </div>

      {cardLogoError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-xs font-medium text-red-800"
        >
          {cardLogoError}
        </div>
      )}

      {onUpdateStageLogo && (
        <input
          ref={cardLogoInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleCardLogoFileChange(e)}
          className="hidden"
        />
      )}

      {/* Stage List */}
      {orderedStages.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Nenhuma etapa cadastrada
          </h2>
          <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
            Cadastre as etapas da temporada (até {plannedStages} ao longo do ano) com data, endereço e numeração das estacas.
          </p>
          {!readOnly && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-3 min-h-[36px] px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar Etapa 01</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {orderedStages.map((stage) => {
            const stats = stageStatsMap.get(stage.id) ?? {
              enrolled: 0,
              withStake: 0,
            };
            const isStageClosed = Boolean(stage.closedAt);
            const isCardReadOnly = readOnly || isStageClosed;
            const stageCardLogoUrl = resolveStageCardLogoUrl({
              championshipName,
              modality,
              stageName: stage.name,
              stageLogoDataUrl: stage.logoDataUrl,
              eventLogoDataUrl,
              certificateLogoDataUrl,
            });
            return (
              <article
                key={stage.id}
                className={`rounded-2xl p-3 flex flex-col justify-between gap-2.5 border ${
                  isStageClosed
                    ? 'bg-slate-50/80 border-slate-300'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      {stageCardLogoUrl && (
                        <img
                          src={stageCardLogoUrl}
                          alt={`Logotipo ${stage.name}`}
                          className="w-11 h-9 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0 mt-0.5"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-mono tabular-nums text-emerald-800 font-semibold">
                            Etapa {String(stage.stageNumber).padStart(2, '0')}
                          </span>
                          {isStageClosed && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${CLOSED_STAGE_BADGE_CLASS}`}
                            >
                              <Lock className="w-2.5 h-2.5" />
                              Encerrada
                            </span>
                          )}
                          <span
                            className={`px-1.5 py-0.5 rounded-md font-mono tabular-nums text-[11px] font-bold border ${
                              stats.enrolled > 0
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-slate-50 text-slate-500 border-slate-200'
                            }`}
                          >
                            {stats.enrolled} {stats.enrolled === 1 ? 'ave' : 'aves'}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500">
                            {stats.withStake} {stats.withStake === 1 ? 'estaca' : 'estacas'}
                          </span>
                        </div>
                        <h2 className="mt-1 font-display text-sm sm:text-base font-bold text-slate-900 leading-snug truncate">
                          {stage.name}
                        </h2>
                      </div>
                    </div>

                    {!isCardReadOnly && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        {onUpdateStageLogo && (
                          <button
                            type="button"
                            onClick={() => {
                              cardLogoTargetStageIdRef.current = stage.id;
                              cardLogoInputRef.current?.click();
                            }}
                            title={
                              stage.logoDataUrl
                                ? 'Trocar logomarca desta etapa'
                                : 'Colocar logomarca nesta etapa'
                            }
                            aria-label={`Colocar ou trocar logomarca de ${stage.name}`}
                            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                          >
                            <ImagePlus className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onUpdateStageLogo && stage.logoDataUrl && (
                          <button
                            type="button"
                            onClick={() => onUpdateStageLogo(stage.id, undefined)}
                            title="Restaurar logomarca padrão desta etapa"
                            aria-label={`Restaurar logomarca padrão de ${stage.name}`}
                            className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-emerald-700 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(stage)}
                          aria-label={`Editar ${stage.name}`}
                          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmCloseId(null);
                            setConfirmReopenId(null);
                            setConfirmDeleteId(
                              confirmDeleteId === stage.id ? null : stage.id
                            );
                          }}
                          aria-label={`Excluir ${stage.name}`}
                          className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-0.5 text-xs text-slate-600">
                    <p className="flex items-center gap-1.5">
                      <CalendarDays className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono tabular-nums">
                        {formatDatePtBr(stage.date)}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-2">{stage.address}</span>
                    </p>
                  </div>
                </div>

                {confirmDeleteId === stage.id ? (
                  <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl p-2">
                    <span className="text-xs font-medium text-red-900">
                      Excluir etapa?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[30px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteStage(stage.id);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[30px] px-2.5 text-xs font-semibold text-white bg-red-600 rounded-lg cursor-pointer"
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ) : confirmCloseId === stage.id ? (
                  <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 space-y-2">
                    <p className="text-[11px] font-medium text-amber-950 leading-snug">
                      Encerrar esta etapa? Apenas ela ficará em modo somente leitura no{' '}
                      <strong>Histórico</strong>, enquanto o campeonato segue ativo.
                    </p>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmCloseId(null)}
                        className="min-h-[30px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCloseStage(stage.id);
                          setConfirmCloseId(null);
                        }}
                        className="min-h-[30px] px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
                      >
                        <Lock className="w-3 h-3" />
                        <span>Confirmar</span>
                      </button>
                    </div>
                  </div>
                ) : confirmReopenId === stage.id ? (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-2.5 space-y-2">
                    <p className="text-[11px] font-medium text-emerald-950 leading-snug">
                      Reabrir esta etapa para edição em Etapas e Mesa do Torneio?
                    </p>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmReopenId(null)}
                        className="min-h-[30px] px-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onReopenStage(stage.id);
                          setConfirmReopenId(null);
                        }}
                        className="min-h-[30px] px-2.5 inline-flex items-center gap-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        <LockOpen className="w-3 h-3" />
                        <span>Reabrir</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => openStakesModal(stage.id)}
                        className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Hash className="w-3.5 h-3.5" />
                        <span>Estacas ({stats.withStake})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenStageTournament(stage.id)}
                        className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>{isStageClosed ? 'Consultar Mesa' : 'Abrir Mesa'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {!readOnly && (
                      isStageClosed ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          {onOpenHistoryStage && (
                            <button
                              type="button"
                              onClick={() => onOpenHistoryStage(stage.id)}
                              className="min-h-[32px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>Ver Histórico</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              setConfirmCloseId(null);
                              setConfirmReopenId(stage.id);
                            }}
                            className={`min-h-[32px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                              onOpenHistoryStage ? '' : 'col-span-2'
                            }`}
                          >
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>Reabrir Etapa</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            setConfirmReopenId(null);
                            setConfirmCloseId(stage.id);
                          }}
                          className="w-full min-h-[32px] px-2.5 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 text-amber-700" />
                          <span>Encerrar Etapa</span>
                        </button>
                      )
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Manage Stakes (Estacas) Modal */}
      {stakesStage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Estacas da Etapa ${stakesStage.stageNumber}`}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-xl max-h-[88vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
            <div className="sm:hidden w-9 h-1 bg-slate-300 rounded-full mx-auto mt-2 shrink-0" />
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900 truncate">
                  Estacas — Etapa {String(stakesStage.stageNumber).padStart(2, '0')}
                </h2>
                <p className="text-[11px] text-slate-500 truncate">
                  Registre, altere ou exclua o número da estaca a qualquer momento.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStakesStageId(null)}
                aria-label="Fechar gerenciador de estacas"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Read-only notice for closed stage inside stakes modal */}
            {isStakesStageClosed && (
              <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-xs text-amber-950 shrink-0">
                <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>
                  <strong>Etapa encerrada:</strong> estacas e inscrições em modo somente leitura.
                </span>
              </div>
            )}

            {/* Enroll Bird by Entry Order Form */}
            {!isStakesReadOnly && (
              <form
                onSubmit={handleEnrollWithStake}
                className="p-3 bg-slate-50/80 border-b border-slate-200 space-y-2 shrink-0"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-9">
                    <label htmlFor="stake-bird-select" className="sr-only">
                      Selecionar ave para inscrever
                    </label>
                    <select
                      id="stake-bird-select"
                      value={newBirdId}
                      onChange={(e) => setNewBirdId(e.target.value)}
                      disabled={unenrolledBirdsForStakes.length === 0}
                      className="w-full min-h-[38px] px-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-50"
                    >
                      <option value="">
                        {unenrolledBirdsForStakes.length === 0
                          ? 'Todas as aves já estão inscritas'
                          : 'Selecionar ave para inscrever...'}
                      </option>
                      {unenrolledBirdsForStakes.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.ownerName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={!newBirdId}
                      className="w-full min-h-[38px] px-3 py-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 rounded-xl transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Adicionar</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600">
                  Estaca atribuída automaticamente pela ordem de entrada (próxima:{' '}
                  <strong className="font-mono text-slate-900">#{nextStakeSuggestion}</strong>).
                </p>

                {stakesStageEntries.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="inline-flex items-center gap-0.5 p-0.5 bg-white border border-slate-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setSortByStake(true)}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                          sortByStake
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Ordem de Estaca
                      </button>
                      <button
                        type="button"
                        onClick={() => setSortByStake(false)}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                          !sortByStake
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Ordem Alfabética
                      </button>
                    </div>

                    {!isStakesReadOnly &&
                      stakesStageEntries.some((i) => i.entry.stakeNumber.trim() === '') && (
                        <button
                          type="button"
                          onClick={handleAutoNumberEmptyStakes}
                          className="min-h-[30px] px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer"
                        >
                          Numerar vazias automaticamente
                        </button>
                      )}
                  </div>
                )}

                {duplicateStakeSet.size > 0 && (
                  <div className="flex items-center gap-2 p-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>
                      Estaca repetida ({Array.from(duplicateStakeSet).join(', ')}). Ajuste abaixo antes do início.
                    </span>
                  </div>
                )}
              </form>
            )}

            {/* Editable Stakes List */}
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {stakesStageEntries.length === 0 ? (
                <div className="p-6 text-center text-xs sm:text-sm text-slate-600">
                  Nenhuma ave inscrita nesta etapa ainda. Selecione uma ave acima para definir sua estaca.
                </div>
              ) : (
                stakesStageEntries.map(({ entry, bird }) => {
                  const normalized = entry.stakeNumber.trim().toUpperCase();
                  const isDup = normalized !== '' && duplicateStakeSet.has(normalized);
                  return (
                    <div
                      key={entry.id}
                      className="px-3.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-xs sm:text-sm text-slate-900 truncate">
                          {bird.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          <span>{bird.ownerName}</span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={
                              bird.isMember
                                ? 'font-medium text-emerald-800'
                                : 'text-slate-500'
                            }
                          >
                            {bird.isMember ? 'Sócio' : 'Não sócio'}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <label
                          htmlFor={`stage-stake-${entry.id}`}
                          className="text-[11px] font-medium text-slate-600"
                        >
                          Est.
                        </label>
                        <StakeNumberInput
                          id={`stage-stake-${entry.id}`}
                          value={entry.stakeNumber}
                          disabled={isStakesReadOnly}
                          onCommit={(nextVal) => onUpdateStakeNumber(entry.id, nextVal)}
                          placeholder="—"
                          ariaLabel={`Número da estaca de ${bird.name}`}
                          className={`w-16 min-h-[34px] text-center font-mono tabular-nums text-xs sm:text-sm font-bold uppercase rounded-lg border focus:outline-none focus:ring-2 disabled:opacity-70 ${
                            isDup
                              ? 'bg-amber-50 border-amber-400 text-amber-900 focus:ring-amber-600'
                              : 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:ring-emerald-700'
                          }`}
                        />

                        {!isStakesReadOnly && (
                          <>
                            <button
                              type="button"
                              onClick={() => onUpdateStakeNumber(entry.id, '')}
                              disabled={!entry.stakeNumber}
                              title="Excluir número da estaca"
                              aria-label={`Limpar estaca de ${bird.name}`}
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onRemoveBirdFromStage(stakesStage.id, bird.id)}
                              title="Remover ave da etapa"
                              aria-label={`Remover ${bird.name} da etapa`}
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-slate-500">
                Alterações salvas automaticamente.
              </span>
              <button
                type="button"
                onClick={() => setStakesStageId(null)}
                className="min-h-[36px] px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Stage Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingStage ? 'Editar etapa' : 'Cadastrar nova etapa'}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
            <div className="sm:hidden w-9 h-1 bg-slate-300 rounded-full mx-auto mt-2" />
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                {editingStage ? 'Editar Etapa' : 'Nova Etapa do Campeonato'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fechar formulário"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-3.5 sm:p-4 space-y-3">
              {formError && (
                <div
                  role="alert"
                  className="p-2.5 text-xs font-medium text-red-900 bg-red-50 border border-red-200 rounded-xl"
                >
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label
                    htmlFor="stage-number"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Nº Etapa (1–{plannedStages})
                  </label>
                  <input
                    id="stage-number"
                    type="number"
                    min={1}
                    max={plannedStages}
                    required
                    value={stageNumber}
                    onChange={(e) => setStageNumber(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs sm:text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="stage-date"
                    className="block text-[11px] font-semibold text-slate-700 mb-1"
                  >
                    Data da Etapa
                  </label>
                  <input
                    id="stage-date"
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 text-xs sm:text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="stage-name"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Nome / Título da Etapa
                </label>
                <input
                  id="stage-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Etapa 04 — Troféu dos Campeões"
                  className="w-full min-h-[38px] px-3 py-1.5 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label
                  htmlFor="stage-address"
                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                >
                  Endereço Completo
                </label>
                <textarea
                  id="stage-address"
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número, bairro, local/ginásio e cidade/UF"
                  className="w-full px-3 py-2 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Logomarca da Etapa (opcional)
                </span>
                <input
                  ref={modalLogoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleModalLogoFileChange(e)}
                  className="hidden"
                />
                <div className="flex items-center gap-2.5 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                  {logoDataUrlDraft ? (
                    <img
                      src={logoDataUrlDraft}
                      alt="Prévia da logomarca da etapa"
                      className="w-14 h-10 rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-10 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
                      <ImagePlus className="w-4 h-4" />
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => modalLogoInputRef.current?.click()}
                      className="min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>
                        {logoDataUrlDraft ? 'Trocar Logo' : 'Colocar Logo'}
                      </span>
                    </button>
                    {logoDataUrlDraft && (
                      <button
                        type="button"
                        onClick={() => setLogoDataUrlDraft(undefined)}
                        className="min-h-[32px] px-2 py-1 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remover</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                >
                  {editingStage ? 'Salvar Etapa' : 'Cadastrar Etapa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
