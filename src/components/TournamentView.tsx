import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  Download,
  Lock,
  LockOpen,
  Maximize2,
  Plus,
  Search,
  Shuffle,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Bird,
  BirdModality,
  MemberFilter,
  RankedStageEntry,
  Stage,
  StageEntry,
  TiebreakMode,
} from '../types/championship';
import {
  compareStakeNumbers,
  computeStageRanking,
  downloadCsvFile,
  filterByMemberStatus,
  filterMataNorteScoringBirds,
  findBirdsWithSameName,
  formatDatePtBr,
  formatScoreValue,
  formatTenthsAsTime,
  getDuplicateBirdNameKeys,
  getNextAvailableStakeNumber,
  isTimeScoredModality,
  normalizeBirdName,
} from '../utils/scoring';
import { getModalityTheme } from '../utils/modalityTheme';
import { MemberFilterControl } from './MemberFilterControl';
import { JudgeFocusModal, StageStopwatch, useStageTimer } from './StageStopwatch';
import { StakeNumberInput } from './StakeNumberInput';
import { TimeScoreInput } from './TimeScoreInput';

interface TournamentViewProps {
  championshipName: string;
  seasonYear: number;
  modality?: BirdModality;
  part1Minutes?: number;
  part2Minutes?: number;
  scoringPositions?: number;
  minPart1ToScore?: number;
  readOnly?: boolean;
  stages: Stage[];
  birds: Bird[];
  entries: StageEntry[];
  selectedStageId: string | null;
  onSelectStage: (stageId: string) => void;
  onGoToStages: () => void;
  onGoToBirds: () => void;
  onAddBird: (input: {
    name: string;
    ownerName: string;
    isMember: boolean;
  }) => { ok: boolean; error?: string; bird?: Bird };
  onEnrollBird: (stageId: string, birdId: string, stakeNumber?: string) => void;
  onEnrollMultipleBirds: (
    stageId: string,
    birdIds: string[],
    stakesByBirdId?: Record<string, string>
  ) => void;
  onRemoveBirdFromStage: (stageId: string, birdId: string) => void;
  onUpdateStakeNumber: (entryId: string, stakeNumber: string) => void;
  onUpdateSongs: (
    entryId: string,
    field: 'part1Songs' | 'part2Songs',
    value: number
  ) => void;
  onIncrementSong: (
    entryId: string,
    field: 'part1Songs' | 'part2Songs',
    delta: number
  ) => void;
  onSetTiebreakMode: (stageId: string, mode: TiebreakMode) => void;
  onSwapTiebreakOrder: (entryIdA: string, entryIdB: string) => void;
  onUpdateManualTiebreakOrder: (entryId: string, order: number) => void;
  onDrawTieGroupRandomly: (entryIds: string[]) => void;
  onCloseStage?: (stageId: string) => { ok: boolean; error?: string };
  onReopenStage?: (stageId: string) => { ok: boolean; error?: string };
  onOpenHistoryStage?: (stageId: string) => void;
}

type StageSubTab = 'contagem' | 'classificacao';

interface SongCountInputProps {
  id: string;
  value: number;
  ariaLabel: string;
  title?: string;
  className: string;
  disabled?: boolean;
  onChangeValue: (nextValue: number) => void;
  onEnterNext?: () => void;
}

function SongCountInput({
  id,
  value,
  ariaLabel,
  title,
  className,
  disabled = false,
  onChangeValue,
  onEnterNext,
}: SongCountInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  return (
    <input
      id={id}
      type="number"
      min={0}
      inputMode="numeric"
      aria-label={ariaLabel}
      title={title}
      value={draft}
      disabled={disabled}
      onFocus={(e) => {
        if (disabled) return;
        setIsFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        if (disabled) return;
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '') {
          onChangeValue(0);
          return;
        }
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed)) {
          onChangeValue(Math.max(0, parsed));
        }
      }}
      onBlur={() => {
        setIsFocused(false);
        const parsed = Number.parseInt(draft, 10);
        const clean = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
        setDraft(String(clean));
        if (!disabled) {
          onChangeValue(clean);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (onEnterNext) {
            onEnterNext();
          } else {
            e.currentTarget.blur();
          }
        }
      }}
      className={className}
    />
  );
}

export function TournamentView({
  championshipName,
  seasonYear,
  modality,
  part1Minutes = 10,
  part2Minutes = 15,
  scoringPositions = 30,
  minPart1ToScore = 1,
  readOnly = false,
  stages,
  birds,
  entries,
  selectedStageId,
  onSelectStage,
  onGoToStages,
  onGoToBirds,
  onAddBird,
  onEnrollBird,
  onEnrollMultipleBirds,
  onRemoveBirdFromStage,
  onUpdateStakeNumber,
  onUpdateSongs,
  onIncrementSong,
  onSetTiebreakMode,
  onSwapTiebreakOrder,
  onUpdateManualTiebreakOrder,
  onDrawTieGroupRandomly,
  onCloseStage,
  onReopenStage,
  onOpenHistoryStage,
}: TournamentViewProps) {
  const isTimeModality = isTimeScoredModality(modality);
  const timer = useStageTimer(part1Minutes, part2Minutes);
  const [subTab, setSubTab] = useState<StageSubTab>('contagem');
  const [contagemOrder, setContagemOrder] = useState<
    'enrollment' | 'ranking' | 'part1' | 'stake'
  >('enrollment');
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [frozenRankOrder, setFrozenRankOrder] = useState<string[] | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const [enrollDrawerOpen, setEnrollDrawerOpen] = useState(false);
  const [enrollSearch, setEnrollSearch] = useState('');
  const [enrollStakeByBird, setEnrollStakeByBird] = useState<Record<string, string>>({});
  const [enrollStakeMissingBirdId, setEnrollStakeMissingBirdId] = useState<string | null>(null);
  const [newBirdFormOpen, setNewBirdFormOpen] = useState(false);
  const [newBirdName, setNewBirdName] = useState('');
  const [newBirdOwner, setNewBirdOwner] = useState('');
  const [newBirdIsMember, setNewBirdIsMember] = useState(true);
  const [newBirdStake, setNewBirdStake] = useState('');
  const [newBirdError, setNewBirdError] = useState<string | null>(null);
  const [confirmNewBirdSameName, setConfirmNewBirdSameName] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');
  const [judgeModalOpen, setJudgeModalOpen] = useState(false);
  const [focusedEntryId, setFocusedEntryId] = useState<string | null>(null);
  const [confirmCloseStageOpen, setConfirmCloseStageOpen] = useState(false);
  const [confirmReopenStageOpen, setConfirmReopenStageOpen] = useState(false);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
    };
  }, []);

  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => a.stageNumber - b.stageNumber),
    [stages]
  );

  const currentStage = useMemo(() => {
    if (orderedStages.length === 0) return null;
    return orderedStages.find((s) => s.id === selectedStageId) ?? orderedStages[0];
  }, [orderedStages, selectedStageId]);

  const isStageClosed = Boolean(currentStage?.closedAt);
  const isStageReadOnly = readOnly || isStageClosed;

  useEffect(() => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    setEditingRowId(null);
    setFrozenRankOrder(null);
    setConfirmCloseStageOpen(false);
    setConfirmReopenStageOpen(false);
  }, [currentStage?.id, contagemOrder]);

  useEffect(() => {
    if (isStageReadOnly) {
      setEnrollDrawerOpen(false);
      setJudgeModalOpen(false);
      setConfirmCloseStageOpen(false);
    } else {
      setConfirmReopenStageOpen(false);
    }
  }, [isStageReadOnly]);

  useEffect(() => {
    if (!enrollDrawerOpen) {
      setEnrollStakeByBird({});
      setEnrollStakeMissingBirdId(null);
      setNewBirdFormOpen(false);
      setNewBirdName('');
      setNewBirdOwner('');
      setNewBirdIsMember(true);
      setNewBirdStake('');
      setNewBirdError(null);
      setConfirmNewBirdSameName(false);
    }
  }, [enrollDrawerOpen, currentStage?.id]);

  // Ranking ordenado: 2ª parte (maior->menor) -> 1ª parte desempate (maior->menor) -> ordem de registro
  const stageRanking: RankedStageEntry[] = useMemo(() => {
    if (!currentStage) return [];
    return computeStageRanking(currentStage, entries, birds, {
      scoringPositions,
      minPart1ToScore,
    });
  }, [currentStage, entries, birds, scoringPositions, minPart1ToScore]);

  const duplicateStakeSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { entry } of stageRanking) {
      const s = entry.stakeNumber.trim().toUpperCase();
      if (!s) continue;
      counts.set(s, (counts.get(s) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [key, count] of counts.entries()) {
      if (count > 1) dups.add(key);
    }
    return dups;
  }, [stageRanking]);

  const enrollmentOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!currentStage) return map;
    let idx = 0;
    for (const entry of entries) {
      if (entry.stageId === currentStage.id) {
        map.set(entry.id, idx++);
      }
    }
    return map;
  }, [entries, currentStage]);

  const part1SortedRanking = useMemo(() => {
    return [...stageRanking].sort((a, b) => {
      if (b.entry.part1Songs !== a.entry.part1Songs) {
        return b.entry.part1Songs - a.entry.part1Songs;
      }
      if (b.entry.part2Songs !== a.entry.part2Songs) {
        return b.entry.part2Songs - a.entry.part2Songs;
      }
      return (
        (enrollmentOrderMap.get(a.entry.id) ?? 0) -
        (enrollmentOrderMap.get(b.entry.id) ?? 0)
      );
    });
  }, [stageRanking, enrollmentOrderMap]);

  const part1PositionMap = useMemo(() => {
    const map = new Map<string, number>();
    let lastScore: number | null = null;
    let lastRank = 0;
    for (let i = 0; i < part1SortedRanking.length; i++) {
      const item = part1SortedRanking[i];
      if (item.entry.part1Songs <= 0) continue;
      const rank = lastScore === item.entry.part1Songs ? lastRank : i + 1;
      map.set(item.entry.id, rank);
      lastScore = item.entry.part1Songs;
      lastRank = rank;
    }
    return map;
  }, [part1SortedRanking]);

  const stakeSortedRanking = useMemo(() => {
    return [...stageRanking].sort((a, b) => {
      const stakeCmp = compareStakeNumbers(a.entry.stakeNumber, b.entry.stakeNumber);
      if (stakeCmp !== 0) return stakeCmp;
      return (
        (enrollmentOrderMap.get(a.entry.id) ?? 0) -
        (enrollmentOrderMap.get(b.entry.id) ?? 0)
      );
    });
  }, [stageRanking, enrollmentOrderMap]);

  const contagemParticipants = useMemo(() => {
    if (contagemOrder === 'enrollment') {
      return [...stageRanking].sort(
        (a, b) =>
          (enrollmentOrderMap.get(a.entry.id) ?? 0) -
          (enrollmentOrderMap.get(b.entry.id) ?? 0)
      );
    }

    const activeSorted =
      contagemOrder === 'part1'
        ? part1SortedRanking
        : contagemOrder === 'stake'
          ? stakeSortedRanking
          : stageRanking;

    if (editingRowId && frozenRankOrder) {
      const orderIndex = new Map(frozenRankOrder.map((id, idx) => [id, idx]));
      return [...activeSorted].sort((a, b) => {
        const idxA = orderIndex.get(a.entry.id);
        const idxB = orderIndex.get(b.entry.id);
        if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
        if (idxA !== undefined) return -1;
        if (idxB !== undefined) return 1;
        return 0;
      });
    }

    return activeSorted;
  }, [
    stageRanking,
    part1SortedRanking,
    stakeSortedRanking,
    contagemOrder,
    enrollmentOrderMap,
    editingRowId,
    frozenRankOrder,
  ]);

  const handleRowInputsFocus = (entryId: string) => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    if (editingRowId !== entryId) {
      setEditingRowId(entryId);
      const baseOrder =
        contagemOrder === 'part1'
          ? part1SortedRanking
          : contagemOrder === 'stake'
            ? stakeSortedRanking
            : stageRanking;
      setFrozenRankOrder(baseOrder.map((r) => r.entry.id));
    }
  };

  const handleRowInputsBlur = () => {
    if (blurTimerRef.current !== null) {
      window.clearTimeout(blurTimerRef.current);
    }
    blurTimerRef.current = window.setTimeout(() => {
      setEditingRowId(null);
      setFrozenRankOrder(null);
      blurTimerRef.current = null;
    }, 120);
  };

  const filteredParticipants = useMemo(() => {
    const q = participantSearch.trim().toLowerCase();
    if (!q) return contagemParticipants;
    return contagemParticipants.filter(
      ({ bird, entry }) =>
        bird.name.toLowerCase().includes(q) ||
        bird.ownerName.toLowerCase().includes(q) ||
        entry.stakeNumber.toLowerCase().includes(q)
    );
  }, [contagemParticipants, participantSearch]);

  const nextStakeSuggestion = useMemo(
    () => getNextAvailableStakeNumber(stageRanking.map((r) => r.entry)),
    [stageRanking]
  );

  const usedStakeSet = useMemo(() => {
    const set = new Set<string>();
    for (const { entry } of stageRanking) {
      const normalized = entry.stakeNumber.trim().toUpperCase();
      if (normalized) set.add(normalized);
    }
    return set;
  }, [stageRanking]);

  const handleEnrollWithStake = (birdId: string) => {
    if (!currentStage) return;
    const customStake = (enrollStakeByBird[birdId] ?? '').trim().toUpperCase();
    if (!customStake) {
      setEnrollStakeMissingBirdId(birdId);
      const input = document.getElementById(`enroll-stake-${birdId}`) as HTMLInputElement | null;
      input?.focus();
      input?.select();
      return;
    }
    setEnrollStakeMissingBirdId((prev) => (prev === birdId ? null : prev));
    onEnrollBird(currentStage.id, birdId, customStake);
    setEnrollStakeByBird((prev) => {
      if (!(birdId in prev)) return prev;
      const next = { ...prev };
      delete next[birdId];
      return next;
    });
  };

  const { birds: registeredBirds, isMataNorteRestricted } = useMemo(
    () =>
      filterMataNorteScoringBirds(championshipName, stages, entries, birds, {
        scoringPositions,
        minPart1ToScore,
      }),
    [championshipName, stages, entries, birds, scoringPositions, minPart1ToScore]
  );

  const newBirdSameNameMatches = useMemo(
    () => findBirdsWithSameName(registeredBirds, newBirdName),
    [registeredBirds, newBirdName]
  );

  const openNewBirdModal = (prefillName = '') => {
    if (isMataNorteRestricted) return;
    setNewBirdName(prefillName);
    setNewBirdOwner('');
    setNewBirdIsMember(true);
    setNewBirdStake('');
    setNewBirdError(null);
    setConfirmNewBirdSameName(false);
    setNewBirdFormOpen(true);
    setEnrollDrawerOpen(true);
  };

  const handleSaveNewBird = (andEnroll: boolean) => {
    if (!currentStage || isMataNorteRestricted) return;
    const trimmedName = newBirdName.trim();
    const trimmedOwner = newBirdOwner.trim();
    const trimmedStake = newBirdStake.trim().toUpperCase();

    if (!trimmedName || !trimmedOwner) {
      setNewBirdError('Informe o nome da ave e o proprietário.');
      return;
    }

    if (andEnroll && !trimmedStake) {
      setNewBirdError('Informe o número da estaca para cadastrar e inscrever na etapa.');
      const input = document.getElementById('torneio-new-bird-stake') as HTMLInputElement | null;
      input?.focus();
      return;
    }

    if (newBirdSameNameMatches.length > 0 && !confirmNewBirdSameName) {
      setNewBirdError(
        `Já existe ave cadastrada com o nome "${trimmedName}". Marque a confirmação abaixo se desejar cadastrar mesmo assim.`
      );
      return;
    }

    const res = onAddBird({
      name: trimmedName,
      ownerName: trimmedOwner,
      isMember: newBirdIsMember,
    });

    if (!res.ok || !res.bird) {
      setNewBirdError(res.error ?? 'Não foi possível cadastrar a ave.');
      return;
    }

    if (andEnroll) {
      onEnrollBird(currentStage.id, res.bird.id, trimmedStake);
    }

    setNewBirdName('');
    setNewBirdOwner('');
    setNewBirdIsMember(true);
    setNewBirdStake('');
    setNewBirdError(null);
    setConfirmNewBirdSameName(false);
    setNewBirdFormOpen(false);
    setEnrollSearch('');
  };

  const enrolledBirdIds = useMemo(
    () => new Set(stageRanking.map((p) => p.bird.id)),
    [stageRanking]
  );

  const duplicateNameKeys = useMemo(
    () => getDuplicateBirdNameKeys(registeredBirds),
    [registeredBirds]
  );

  const availableBirdsToEnroll = useMemo(() => {
    const q = enrollSearch.trim().toLowerCase();
    return registeredBirds
      .filter((b) => !enrolledBirdIds.has(b.id))
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.ownerName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [registeredBirds, enrolledBirdIds, enrollSearch]);

  const qualifiedStageRanking = useMemo(
    () => stageRanking.filter((r) => r.entry.part1Songs >= minPart1ToScore),
    [stageRanking, minPart1ToScore]
  );

  const pendingPart1Count = stageRanking.length - qualifiedStageRanking.length;

  const rankingCounts = useMemo(
    () => ({
      all: qualifiedStageRanking.length,
      members: qualifiedStageRanking.filter((r) => r.bird.isMember).length,
      nonMembers: qualifiedStageRanking.filter((r) => !r.bird.isMember).length,
    }),
    [qualifiedStageRanking]
  );

  const filteredStageRanking = useMemo(
    () => filterByMemberStatus(qualifiedStageRanking, memberFilter),
    [qualifiedStageRanking, memberFilter]
  );

  const tieGroups = useMemo(() => {
    const map = new Map<string, RankedStageEntry[]>();
    for (const r of qualifiedStageRanking) {
      if (r.isTied) {
        const list = map.get(r.tieGroupKey) ?? [];
        list.push(r);
        map.set(r.tieGroupKey, list);
      }
    }
    return Array.from(map.entries()).map(([key, items]) => ({
      key,
      part2: items[0].entry.part2Songs,
      part1: items[0].entry.part1Songs,
      items,
    }));
  }, [qualifiedStageRanking]);

  const openJudgeMode = (entryId?: string) => {
    if (isStageReadOnly) return;
    const target = entryId ?? contagemParticipants[0]?.entry.id ?? null;
    setFocusedEntryId(target);
    setJudgeModalOpen(true);
  };

  const handleExportStageCsv = () => {
    if (!currentStage) return;
    const headers = [
      'Posição',
      'Nome da Ave',
      'Proprietário',
      isTimeModality ? `Tempo (${part1Minutes} min)` : `Cantos (${part1Minutes} min)`,
      isTimeModality ? `Tempo (${part2Minutes} min)` : `Cantos (${part2Minutes} min)`,
      'Pontos Ganhos',
    ];
    const rows = filteredStageRanking.map((r) => [
      r.entry.part1Songs >= minPart1ToScore ? `${r.position}º` : '—',
      r.bird.name,
      r.bird.ownerName,
      formatScoreValue(r.entry.part1Songs, modality),
      formatScoreValue(r.entry.part2Songs, modality),
      r.points,
    ]);
    downloadCsvFile(
      `etapa-${String(currentStage.stageNumber).padStart(2, '0')}-classificacao.csv`,
      headers,
      rows
    );
  };

  if (!currentStage) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
          {championshipName} · {modality ? `${modality} · ` : ''}Temporada {seasonYear}
        </p>
        <h1 className="mt-1 font-display text-lg font-bold text-slate-900">
          Nenhuma etapa cadastrada para o torneio
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
          {readOnly
            ? 'Este campeonato foi encerrado sem etapas cadastradas.'
            : isTimeModality
              ? 'Cadastre pelo menos uma etapa do campeonato para inscrever as aves e iniciar a marcação de tempo (0:00.0).'
              : 'Cadastre pelo menos uma etapa do campeonato para inscrever as aves e iniciar a contagem de cantos.'}
        </p>
        {!readOnly && (
          <button
            type="button"
            onClick={onGoToStages}
            className="mt-4 min-h-[40px] px-4 py-2 inline-flex items-center gap-1.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Etapa</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 sm:space-y-2.5">
      {readOnly ? (
        <div className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-800">
          <Lock className="w-3.5 h-3.5 text-slate-700 shrink-0" />
          <span>
            <strong>Campeonato encerrado:</strong> as notas, estacas e regras de desempate estão em modo somente leitura.
          </span>
        </div>
      ) : isStageClosed ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950">
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Etapa encerrada (somente leitura):</strong> esta etapa foi arquivada no Histórico. O campeonato continua ativo para novas etapas.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {onOpenHistoryStage && (
              <button
                type="button"
                onClick={() => onOpenHistoryStage(currentStage.id)}
                className="min-h-[30px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Ver no Histórico</span>
              </button>
            )}
            {onReopenStage && !confirmReopenStageOpen && (
              <button
                type="button"
                onClick={() => setConfirmReopenStageOpen(true)}
                className="min-h-[30px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 bg-emerald-100/80 hover:bg-emerald-200/80 border border-emerald-300 rounded-lg cursor-pointer"
              >
                <LockOpen className="w-3.5 h-3.5" />
                <span>Reabrir Etapa</span>
              </button>
            )}
          </div>
        </div>
      ) : null}

      {confirmReopenStageOpen && isStageClosed && !readOnly && onReopenStage && (
        <div
          role="alertdialog"
          aria-label="Confirmar reabertura da etapa"
          className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <p className="text-xs font-medium text-emerald-950">
            Reabrir a <strong>Etapa {String(currentStage.stageNumber).padStart(2, '0')}</strong> para voltar a editar notas, estacas e desempate?
          </p>
          <div className="flex items-center justify-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReopenStageOpen(false)}
              className="min-h-[32px] px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onReopenStage(currentStage.id);
                setConfirmReopenStageOpen(false);
              }}
              className="min-h-[32px] px-3 inline-flex items-center gap-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
            >
              <LockOpen className="w-3.5 h-3.5" />
              <span>Confirmar Reabertura</span>
            </button>
          </div>
        </div>
      )}

      {/* Compact Stage Selector + Sub-tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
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
          {!isStageReadOnly && onCloseStage && !confirmCloseStageOpen && (
            <button
              type="button"
              onClick={() => setConfirmCloseStageOpen(true)}
              className="min-h-[28px] px-2.5 py-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Lock className="w-3 h-3 text-amber-700" />
              <span>Encerrar Etapa</span>
            </button>
          )}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-1.5">
          <div className="flex-1 min-w-0">
            <select
              id="stage-selector"
              aria-label="Etapa selecionada"
              value={currentStage.id}
              onChange={(e) => onSelectStage(e.target.value)}
              className="w-full h-[36px] px-2.5 font-display text-xs sm:text-sm font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700 cursor-pointer"
            >
              {orderedStages.map((s) => (
                <option key={s.id} value={s.id}>
                  Etapa {String(s.stageNumber).padStart(2, '0')} — {s.name} (
                  {formatDatePtBr(s.date)}){s.closedAt ? ' [Encerrada]' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 md:inline-flex items-center gap-0.5 p-0.5 h-[36px] bg-slate-100 rounded-lg border border-slate-200/80 shrink-0">
            <button
              type="button"
              onClick={() => setSubTab('contagem')}
              className={`h-full px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'contagem'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Contagem
            </button>
            <button
              type="button"
              onClick={() => setSubTab('classificacao')}
              className={`h-full px-2.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'classificacao'
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Classificação ({qualifiedStageRanking.length})
            </button>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 leading-tight">
          <span className="font-mono tabular-nums text-slate-700">
            {formatDatePtBr(currentStage.date)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-full">{currentStage.address}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700">
            {stageRanking.length} aves
          </span>
        </p>

        {confirmCloseStageOpen && !isStageReadOnly && onCloseStage && (
          <div
            role="alertdialog"
            aria-label="Confirmar encerramento da etapa"
            className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <p className="text-xs text-amber-950">
              Encerrar a <strong>Etapa {String(currentStage.stageNumber).padStart(2, '0')} — {currentStage.name}</strong>? Apenas esta etapa ficará em modo somente leitura no{' '}
              <strong>Histórico / Encerrados</strong>; o campeonato segue ativo para novas etapas.
            </p>
            <div className="flex items-center justify-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmCloseStageOpen(false)}
                className="min-h-[32px] px-3 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseStage(currentStage.id);
                  setConfirmCloseStageOpen(false);
                }}
                className="min-h-[32px] px-3 inline-flex items-center gap-1 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Confirmar Encerramento</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {subTab === 'contagem' ? (
        <div className="space-y-2">
          {/* Official Countdown Stopwatch */}
          {!isStageReadOnly && <StageStopwatch timer={timer} />}

          {/* Compact Participants Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center gap-1.5 sm:gap-2">
            <div className="relative w-full md:flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={participantSearch}
                onChange={(e) => setParticipantSearch(e.target.value)}
                placeholder="Buscar entrada, estaca ou ave..."
                aria-label="Filtrar aves inscritas na etapa"
                className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between md:justify-end gap-1.5 shrink-0">
              {stageRanking.length > 1 && (
                <div
                  role="group"
                  aria-label="Ordenação da contagem"
                  className="inline-flex flex-wrap sm:flex-nowrap items-center gap-0.5 p-0.5 min-h-[34px] bg-slate-100 rounded-lg border border-slate-200/80 max-w-full"
                >
                  <button
                    type="button"
                    onClick={() => setContagemOrder('enrollment')}
                    className={`h-[28px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      contagemOrder === 'enrollment'
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Inscrição
                  </button>
                  <button
                    type="button"
                    onClick={() => setContagemOrder('ranking')}
                    className={`h-[28px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      contagemOrder === 'ranking'
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Posição
                  </button>
                  <button
                    type="button"
                    onClick={() => setContagemOrder('part1')}
                    title={
                      isTimeModality
                        ? `Ordenar pelos melhores tempos nos ${part1Minutes}m`
                        : `Ordenar pelos melhores cantos nos ${part1Minutes}m`
                    }
                    className={`h-[28px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      contagemOrder === 'part1'
                        ? 'bg-white text-emerald-800 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Melhores {part1Minutes}m
                  </button>
                  <button
                    type="button"
                    onClick={() => setContagemOrder('stake')}
                    title="Ordenar pela numeração das estacas"
                    className={`h-[28px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      contagemOrder === 'stake'
                        ? 'bg-white text-amber-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Por Estaca
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1.5 ml-auto sm:ml-0 shrink-0">
                {!isStageReadOnly && stageRanking.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openJudgeMode()}
                    title={
                      isTimeModality
                        ? 'Modo Mesa (marcação de tempo em tempo real)'
                        : 'Modo Mesa (+1 Canto em tempo real)'
                    }
                    className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Modo Mesa</span>
                  </button>
                )}

                {!isStageReadOnly && (
                  <>
                    {!isMataNorteRestricted && (
                      <button
                        type="button"
                        onClick={() => openNewBirdModal('')}
                        className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Cadastrar Ave</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEnrollDrawerOpen(true)}
                      className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Inscrever</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {duplicateStakeSet.size > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                Estaca duplicada ({Array.from(duplicateStakeSet).join(', ')}). Ajuste abaixo.
              </span>
            </div>
          )}

          {/* Ultra-Compact Competitor Rows */}
          {stageRanking.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
              <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                Nenhuma ave inscrita nesta etapa
              </h2>
              <p className="mt-1 text-xs text-slate-600 max-w-md mx-auto">
                {isStageReadOnly
                  ? 'Nenhuma ave foi inscrita nesta etapa antes do encerramento.'
                  : isTimeModality
                    ? `Inscreva as aves por ordem de entrada. A pontuação (${scoringPositions} a 1 pt) só passa a valer após registrar pelo menos ${formatTenthsAsTime(minPart1ToScore)} nos ${part1Minutes} minutos.`
                    : `Inscreva as aves por ordem de entrada. A pontuação (${scoringPositions} a 1 pt) só passa a valer após registrar pelo menos ${minPart1ToScore} canto(s) nos ${part1Minutes} minutos.`}
              </p>
              {!isStageReadOnly && (
                <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                  {!isMataNorteRestricted && (
                    <button
                      type="button"
                      onClick={() => openNewBirdModal('')}
                      className="min-h-[38px] px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-xl cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Cadastrar Ave</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEnrollDrawerOpen(true)}
                    className="min-h-[38px] px-4 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Inscrever Aves</span>
                  </button>
                </div>
              )}
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center text-xs sm:text-sm text-slate-600">
              Nenhuma ave inscrita corresponde à busca.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
              {filteredParticipants.map(({ entry, bird, position, points }) => {
                const normalizedStake = entry.stakeNumber.trim().toUpperCase();
                const isDupStake =
                  normalizedStake !== '' && duplicateStakeSet.has(normalizedStake);
                const isQualified = entry.part1Songs >= minPart1ToScore;
                const part2Locked = isStageReadOnly || !isQualified;
                const part2LockHint = !isQualified
                  ? isTimeModality
                    ? `Registre primeiro pelo menos ${formatTenthsAsTime(minPart1ToScore)} nos ${part1Minutes}m para validar a pontuação e liberar os ${part2Minutes}m.`
                    : `Registre primeiro pelo menos ${minPart1ToScore} canto(s) nos ${part1Minutes}m para validar a pontuação e liberar os ${part2Minutes}m.`
                  : undefined;
                return (
                  <div
                    key={entry.id}
                    className="px-2.5 py-1.5 sm:px-3 sm:py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2"
                  >
                    {/* Position, Points, Bird & Stake */}
                    <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                        <div className="w-14 shrink-0 leading-tight">
                          {contagemOrder === 'part1' ? (
                            <>
                              <span
                                className={`block font-mono tabular-nums text-xs sm:text-sm font-bold ${
                                  part1PositionMap.has(entry.id)
                                    ? 'text-emerald-800'
                                    : 'text-slate-400'
                                }`}
                              >
                                {part1PositionMap.has(entry.id)
                                  ? `${part1PositionMap.get(entry.id)}º`
                                  : '—'}
                              </span>
                              <span
                                className={`block tabular-nums leading-tight ${
                                  part1PositionMap.has(entry.id)
                                    ? 'text-[10px] font-semibold text-emerald-700'
                                    : 'text-[10px] font-medium text-slate-500'
                                }`}
                              >
                                {part1PositionMap.has(entry.id)
                                  ? `nos ${part1Minutes}m`
                                  : `Ag. ${part1Minutes}m`}
                              </span>
                            </>
                          ) : (
                            <>
                              <span
                                className={`block font-mono tabular-nums text-xs sm:text-sm font-bold ${
                                  isQualified ? 'text-slate-900' : 'text-slate-400'
                                }`}
                              >
                                {isQualified ? `${position}º` : '—'}
                              </span>
                              <span
                                className={`block tabular-nums leading-tight ${
                                  isQualified
                                    ? 'font-mono text-[10px] sm:text-[11px] font-bold text-red-600'
                                    : 'text-[10px] font-medium text-slate-500'
                                }`}
                              >
                                {isQualified
                                  ? `${String(points).padStart(2, '0')} pts`
                                  : `Ag. ${part1Minutes}m`}
                              </span>
                            </>
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="font-display text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
                            {bird.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate leading-tight">
                            {bird.ownerName}
                            <span aria-hidden="true"> · </span>
                            <span
                              className={
                                bird.isMember ? 'text-emerald-800 font-medium' : ''
                              }
                            >
                              {bird.isMember ? 'Sócio' : 'Não sócio'}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Inline Stake (yellow card) + Remove on mobile */}
                      <div className="flex items-center gap-1 sm:hidden shrink-0">
                        <div
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg border ${
                            isDupStake
                              ? 'bg-amber-100 border-amber-500'
                              : 'bg-yellow-50 border-yellow-300'
                          }`}
                        >
                          <span className="text-[10px] font-semibold text-yellow-900">
                            Est.
                          </span>
                          <StakeNumberInput
                            value={entry.stakeNumber}
                            disabled={isStageReadOnly}
                            onCommit={(nextVal) => onUpdateStakeNumber(entry.id, nextVal)}
                            placeholder="—"
                            ariaLabel={`Estaca de ${bird.name}`}
                            className={`w-10 min-h-[28px] text-center font-mono tabular-nums text-xs font-bold uppercase rounded-md border focus:outline-none focus:ring-2 disabled:opacity-75 disabled:cursor-not-allowed ${
                              isDupStake
                                ? 'bg-white border-amber-400 text-amber-900 focus:ring-amber-600'
                                : 'bg-white border-yellow-300 text-slate-900 focus:ring-yellow-500'
                            }`}
                          />
                        </div>
                        {!isStageReadOnly && (
                          <button
                            type="button"
                            onClick={() => onRemoveBirdFromStage(currentStage.id, bird.id)}
                            aria-label={`Remover ${bird.name}`}
                            className="min-h-[30px] min-w-[30px] inline-flex items-center justify-center rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Right Side: Stake yellow card (tablet/desktop) + numeric counts */}
                    <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                      <div
                        className={`hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded-lg border ${
                          isDupStake
                            ? 'bg-amber-100 border-amber-500'
                            : 'bg-yellow-50 border-yellow-300'
                        }`}
                      >
                        <label
                          htmlFor={`torneio-stake-${entry.id}`}
                          className="text-[10px] font-semibold text-yellow-900 whitespace-nowrap"
                        >
                          Est.
                        </label>
                        <StakeNumberInput
                          id={`torneio-stake-${entry.id}`}
                          value={entry.stakeNumber}
                          disabled={isStageReadOnly}
                          onCommit={(nextVal) => onUpdateStakeNumber(entry.id, nextVal)}
                          placeholder="—"
                          ariaLabel={`Número da estaca de ${bird.name}`}
                          className={`w-11 min-h-[30px] text-center font-mono tabular-nums text-xs font-bold uppercase rounded-md border focus:outline-none focus:ring-2 disabled:opacity-75 disabled:cursor-not-allowed ${
                            isDupStake
                              ? 'bg-white border-amber-400 text-amber-900 focus:ring-amber-600'
                              : 'bg-white border-yellow-300 text-slate-900 focus:ring-yellow-500'
                          }`}
                        />
                      </div>

                      {/* Part 1 & Part 2 Song Count Cards */}
                      <div
                        onFocus={() => handleRowInputsFocus(entry.id)}
                        onBlur={handleRowInputsBlur}
                        className="grid grid-cols-2 gap-1.5 flex-1 sm:flex-none"
                      >
                        <div
                          className={`flex items-center justify-between gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg border ${
                            timer.activeRound === 'part1'
                              ? 'bg-emerald-50/50 border-emerald-300'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <label
                            htmlFor={`p1-${entry.id}`}
                            className="text-[10px] sm:text-[11px] font-semibold text-slate-600 whitespace-nowrap"
                          >
                            {part1Minutes}m
                          </label>
                          {isTimeModality ? (
                            <TimeScoreInput
                              id={`p1-${entry.id}`}
                              value={entry.part1Songs}
                              disabled={isStageReadOnly}
                              ariaLabel={`Tempo ${part1Minutes} minutos de ${bird.name}`}
                              onChangeValue={(nextVal) =>
                                onUpdateSongs(entry.id, 'part1Songs', nextVal)
                              }
                              onEnterNext={() => {
                                const nextInput = document.getElementById(
                                  `p2-${entry.id}`
                                ) as HTMLInputElement | null;
                                nextInput?.focus();
                                nextInput?.select();
                              }}
                              className="w-[68px] sm:w-[74px] min-h-[30px] text-center font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-75 disabled:cursor-not-allowed"
                            />
                          ) : (
                            <SongCountInput
                              id={`p1-${entry.id}`}
                              value={entry.part1Songs}
                              disabled={isStageReadOnly}
                              ariaLabel={`Cantos ${part1Minutes} minutos de ${bird.name}`}
                              onChangeValue={(nextVal) =>
                                onUpdateSongs(entry.id, 'part1Songs', nextVal)
                              }
                              onEnterNext={() => {
                                const nextInput = document.getElementById(
                                  `p2-${entry.id}`
                                ) as HTMLInputElement | null;
                                nextInput?.focus();
                                nextInput?.select();
                              }}
                              className="w-14 min-h-[30px] text-center font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:opacity-75 disabled:cursor-not-allowed"
                            />
                          )}
                        </div>

                        <div
                          title={part2LockHint}
                          className={`flex items-center justify-between gap-1 px-1.5 sm:px-2 py-0.5 rounded-lg border transition-colors ${
                            !isQualified
                              ? 'bg-slate-100 border-slate-200 opacity-80'
                              : timer.activeRound === 'part2'
                                ? 'bg-sky-100/80 border-sky-300'
                                : 'bg-sky-50 border-sky-200'
                          }`}
                        >
                          <label
                            htmlFor={`p2-${entry.id}`}
                            className={`text-[10px] sm:text-[11px] font-semibold whitespace-nowrap ${
                              !isQualified ? 'text-slate-400' : 'text-sky-900'
                            }`}
                          >
                            {part2Minutes}m
                          </label>
                          {isTimeModality ? (
                            <TimeScoreInput
                              id={`p2-${entry.id}`}
                              value={entry.part2Songs}
                              disabled={part2Locked}
                              title={part2LockHint}
                              ariaLabel={`Tempo ${part2Minutes} minutos de ${bird.name}`}
                              onChangeValue={(nextVal) =>
                                onUpdateSongs(entry.id, 'part2Songs', nextVal)
                              }
                              className="w-[68px] sm:w-[74px] min-h-[30px] text-center font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 bg-white border border-sky-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-600 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                            />
                          ) : (
                            <SongCountInput
                              id={`p2-${entry.id}`}
                              value={entry.part2Songs}
                              disabled={part2Locked}
                              title={part2LockHint}
                              ariaLabel={`Cantos ${part2Minutes} minutos de ${bird.name}`}
                              onChangeValue={(nextVal) =>
                                onUpdateSongs(entry.id, 'part2Songs', nextVal)
                              }
                              className="w-14 min-h-[30px] text-center font-mono tabular-nums text-xs sm:text-sm font-bold text-slate-900 bg-white border border-sky-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-600 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                            />
                          )}
                        </div>
                      </div>

                      {!isStageReadOnly && (
                        <button
                          type="button"
                          onClick={() => onRemoveBirdFromStage(currentStage.id, bird.id)}
                          aria-label={`Remover ${bird.name} da etapa`}
                          className="hidden sm:inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Classificação e Desempate */
        <div className="space-y-2.5">
          {/* Tiebreak Rule & Mode Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 space-y-2.5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Classificação e Desempate
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-600">
                  1º {isTimeModality ? 'Tempo' : 'Cantos'} {part2Minutes}m · 2º{' '}
                  {isTimeModality ? 'Tempo' : 'Cantos'} {part1Minutes}m · 3º Empate total (
                  {currentStage.tiebreakMode === 'manual' ? 'manual' : 'compartilhado'}).
                </p>
              </div>

              {!isStageReadOnly && (
                <div className="grid grid-cols-2 sm:inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200/80 w-full sm:w-auto self-start">
                  <button
                    type="button"
                    onClick={() => onSetTiebreakMode(currentStage.id, 'manual')}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      currentStage.tiebreakMode === 'manual'
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Desempate Manual
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetTiebreakMode(currentStage.id, 'shared')}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      currentStage.tiebreakMode === 'shared'
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Mesma Pontuação
                  </button>
                </div>
              )}
            </div>

            {tieGroups.length > 0 && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-950">
                    <p className="font-semibold">
                      Empate total ({tieGroups.length}{' '}
                      {tieGroups.length === 1 ? 'grupo' : 'grupos'})
                    </p>
                    <p className="text-amber-900/90">
                      {currentStage.tiebreakMode === 'manual'
                        ? isStageReadOnly
                          ? 'Ordem de desempate definida manualmente.'
                          : 'Ajuste a ordem manual abaixo ou sorteie o vencedor.'
                        : 'As aves empatadas recebem a mesma colocação e pontuação.'}
                    </p>
                  </div>
                </div>

                {currentStage.tiebreakMode === 'manual' && !isStageReadOnly && (
                  <div className="space-y-2">
                    {tieGroups.map((group) => (
                      <div
                        key={group.key}
                        className="bg-white border border-amber-200/90 rounded-xl p-2.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800">
                            <span className="font-mono tabular-nums">
                              {formatScoreValue(group.part2, modality)}
                            </span>{' '}
                            ({part2Minutes}m) ·{' '}
                            <span className="font-mono tabular-nums">
                              {formatScoreValue(group.part1, modality)}
                            </span>{' '}
                            ({part1Minutes}m)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onDrawTieGroupRandomly(group.items.map((i) => i.entry.id))
                            }
                            className="min-h-[32px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <Shuffle className="w-3 h-3" />
                            <span>Sortear</span>
                          </button>
                        </div>

                        <div className="divide-y divide-slate-100">
                          {group.items.map((item, idx) => (
                            <div
                              key={item.entry.id}
                              className="py-1.5 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="font-mono tabular-nums text-xs font-bold text-slate-900 mr-1.5">
                                  {item.position}º
                                </span>
                                <span className="text-xs sm:text-sm font-semibold text-slate-900">
                                  {item.bird.name}
                                </span>
                                <span className="ml-1.5 text-[11px] font-mono text-slate-500">
                                  {item.entry.stakeNumber
                                    ? `Est. ${item.entry.stakeNumber}`
                                    : ''}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <label
                                  className="sr-only"
                                  htmlFor={`tie-order-${item.entry.id}`}
                                >
                                  Ordem de desempate
                                </label>
                                <input
                                  id={`tie-order-${item.entry.id}`}
                                  type="number"
                                  min={1}
                                  value={item.entry.manualTiebreakOrder}
                                  onChange={(e) =>
                                    onUpdateManualTiebreakOrder(
                                      item.entry.id,
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-12 min-h-[32px] text-center font-mono tabular-nums text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                                />
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() =>
                                    onSwapTiebreakOrder(
                                      item.entry.id,
                                      group.items[idx - 1].entry.id
                                    )
                                  }
                                  aria-label={`Subir ${item.bird.name}`}
                                  className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === group.items.length - 1}
                                  onClick={() =>
                                    onSwapTiebreakOrder(
                                      item.entry.id,
                                      group.items[idx + 1].entry.id
                                    )
                                  }
                                  aria-label={`Descer ${item.bird.name}`}
                                  className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Ranking Filter + Export Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MemberFilterControl
              value={memberFilter}
              onChange={setMemberFilter}
              counts={rankingCounts}
            />

            <button
              type="button"
              onClick={handleExportStageCsv}
              disabled={filteredStageRanking.length === 0}
              className="min-h-[34px] px-2.5 py-1 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>

          {pendingPart1Count > 0 && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                {pendingPart1Count}{' '}
                {pendingPart1Count === 1
                  ? 'ave inscrita ainda aguarda'
                  : 'aves inscritas ainda aguardam'}{' '}
                a marcação obrigatória dos {part1Minutes}m na aba Contagem para validar a pontuação.
              </span>
            </div>
          )}

          {/* Stage Ranking Table */}
          {filteredStageRanking.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 text-center text-xs sm:text-sm text-slate-600">
              {qualifiedStageRanking.length === 0 && stageRanking.length > 0
                ? `Nenhuma ave possui marcação válida nos ${part1Minutes}m ainda. Registre pelo menos os ${part1Minutes}m na aba Contagem para pontuar.`
                : 'Nenhum competidor encontrado para esta seleção.'}
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                      <th className="py-2 px-2.5 w-14">Pos.</th>
                      <th className="py-2 px-2.5">Ave</th>
                      <th className="py-2 px-2.5 hidden lg:table-cell">Proprietário</th>
                      <th className="py-2 px-2.5 text-right">{part1Minutes}m</th>
                      <th className="py-2 px-2.5 text-right">{part2Minutes}m</th>
                      <th className="py-2 px-2.5 text-right">Pontos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {filteredStageRanking.map((row, idx) => (
                      <tr
                        key={row.entry.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-slate-900">
                          {row.entry.part1Songs >= minPart1ToScore ? `${row.position}º` : '—'}
                          {memberFilter !== 'all' && row.entry.part1Songs >= minPart1ToScore && (
                            <span className="ml-1 text-[11px] font-normal text-slate-400">
                              (#{idx + 1})
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                          {row.bird.name}
                          {row.isTied && (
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
                          {formatScoreValue(row.entry.part1Songs, modality)}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScoreValue(row.entry.part2Songs, modality)}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                            row.entry.part1Songs >= minPart1ToScore
                              ? 'text-red-600'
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

              <ul className="sm:hidden divide-y divide-slate-100">
                {filteredStageRanking.map((row, idx) => (
                  <li key={row.entry.id} className="px-2.5 py-2 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span
                          className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                            row.entry.part1Songs >= minPart1ToScore
                              ? 'text-slate-900'
                              : 'text-slate-400'
                          }`}
                        >
                          {row.entry.part1Songs >= minPart1ToScore ? `${row.position}º` : '—'}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-xs font-bold text-slate-900 truncate">
                            {row.bird.name}
                          </p>
                          <p className="text-[11px] text-slate-600 truncate">
                            {row.bird.ownerName}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono tabular-nums text-xs font-bold ${
                            row.entry.part1Songs >= minPart1ToScore
                              ? 'text-red-600'
                              : 'text-slate-400 font-normal'
                          }`}
                        >
                          {row.entry.part1Songs >= minPart1ToScore ? `${row.points} pts` : '—'}
                        </span>
                        {memberFilter !== 'all' && row.entry.part1Songs >= minPart1ToScore && (
                          <p className="text-[10px] font-mono text-slate-400">
                            #{idx + 1} no filtro
                          </p>
                        )}
                      </div>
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
                      {row.isTied && (
                        <span className="font-medium text-amber-700">Empate</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Enroll Birds Modal / Sheet */}
      {!isStageReadOnly && enrollDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Inscrever aves na etapa"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-lg max-h-[85vh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 overflow-hidden shadow-xl">
            <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5 shrink-0" />
            <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div>
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Inscrever Aves — Etapa {String(currentStage.stageNumber).padStart(2, '0')}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {availableBirdsToEnroll.length}{' '}
                  {availableBirdsToEnroll.length === 1
                    ? 'ave disponível'
                    : 'aves disponíveis'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnrollDrawerOpen(false)}
                aria-label="Fechar inscrição"
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 border-b border-slate-100 space-y-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={enrollSearch}
                    onChange={(e) => setEnrollSearch(e.target.value)}
                    placeholder="Buscar ave ou proprietário..."
                    className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-700"
                  />
                </div>
                {!isMataNorteRestricted && (
                  <button
                    type="button"
                    onClick={() => {
                      if (newBirdFormOpen) {
                        setNewBirdFormOpen(false);
                        setNewBirdError(null);
                      } else {
                        openNewBirdModal(enrollSearch.trim());
                      }
                    }}
                    className={`min-h-[34px] px-2.5 py-1 inline-flex items-center gap-1 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      newBirdFormOpen
                        ? 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{newBirdFormOpen ? 'Fechar Cadastro' : 'Nova Ave'}</span>
                  </button>
                )}
              </div>

              {!isMataNorteRestricted && newBirdFormOpen && (
                <div className="p-2.5 bg-slate-50 border border-emerald-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
                      Cadastrar Nova Ave
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Sugestão livre: <strong className="font-mono text-slate-800">#{nextStakeSuggestion}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="torneio-new-bird-name"
                        className="block text-[11px] font-semibold text-slate-700 mb-0.5"
                      >
                        Nome da Ave *
                      </label>
                      <input
                        id="torneio-new-bird-name"
                        type="text"
                        value={newBirdName}
                        onChange={(e) => {
                          setNewBirdName(e.target.value);
                          setConfirmNewBirdSameName(false);
                          if (newBirdError) setNewBirdError(null);
                        }}
                        placeholder="Ex: Relâmpago"
                        className="w-full min-h-[34px] px-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="torneio-new-bird-owner"
                        className="block text-[11px] font-semibold text-slate-700 mb-0.5"
                      >
                        Proprietário *
                      </label>
                      <input
                        id="torneio-new-bird-owner"
                        type="text"
                        value={newBirdOwner}
                        onChange={(e) => {
                          setNewBirdOwner(e.target.value);
                          if (newBirdError) setNewBirdError(null);
                        }}
                        placeholder="Nome do criador"
                        className="w-full min-h-[34px] px-2.5 py-1 text-xs sm:text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 p-0.5 bg-white border border-slate-200 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setNewBirdIsMember(true)}
                        className={`min-h-[28px] px-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          newBirdIsMember
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Sócio
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewBirdIsMember(false)}
                        className={`min-h-[28px] px-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          !newBirdIsMember
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Não sócio
                      </button>
                    </div>

                    <div
                      className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg border ${
                        newBirdStake.trim() && usedStakeSet.has(newBirdStake.trim().toUpperCase())
                          ? 'bg-amber-100 border-amber-500'
                          : 'bg-yellow-50 border-yellow-300'
                      }`}
                    >
                      <label
                        htmlFor="torneio-new-bird-stake"
                        className="text-[11px] font-semibold text-yellow-900 select-none"
                      >
                        Estaca *
                      </label>
                      <input
                        id="torneio-new-bird-stake"
                        type="text"
                        inputMode="text"
                        maxLength={10}
                        value={newBirdStake}
                        onChange={(e) => {
                          setNewBirdStake(e.target.value.toUpperCase());
                          if (newBirdError) setNewBirdError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveNewBird(true);
                          }
                        }}
                        placeholder="Nº"
                        className="w-12 min-h-[28px] text-center font-mono tabular-nums text-xs font-bold uppercase bg-white border border-yellow-300 text-slate-900 rounded-md focus:outline-none focus:ring-2 focus:ring-yellow-500"
                      />
                    </div>
                  </div>

                  {newBirdStake.trim() !== '' &&
                    usedStakeSet.has(newBirdStake.trim().toUpperCase()) && (
                      <p className="text-[11px] font-medium text-amber-800">
                        A estaca #{newBirdStake.trim().toUpperCase()} já está em uso nesta etapa.
                      </p>
                    )}

                  {newBirdSameNameMatches.length > 0 && (
                    <label className="flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmNewBirdSameName}
                        onChange={(e) => {
                          setConfirmNewBirdSameName(e.target.checked);
                          if (e.target.checked && newBirdError) setNewBirdError(null);
                        }}
                        className="mt-0.5 rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                      />
                      <span>
                        Já existe ave chamada <strong>{newBirdName.trim()}</strong> (
                        {newBirdSameNameMatches.map((b) => b.ownerName).join(', ')}). Confirmar novo cadastro mesmo assim.
                      </span>
                    </label>
                  )}

                  {newBirdError && (
                    <p className="text-xs font-medium text-red-600">{newBirdError}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleSaveNewBird(false)}
                      className="min-h-[32px] px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg cursor-pointer"
                    >
                      Só Cadastrar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveNewBird(true)}
                      className="min-h-[32px] px-3 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                    >
                      Cadastrar e Inscrever
                    </button>
                  </div>
                </div>
              )}

              {!newBirdFormOpen && availableBirdsToEnroll.length > 0 && (
                <p className="text-[11px] text-slate-600 leading-snug">
                  Digite a estaca ao lado da ave e clique em <strong className="text-slate-800">Inscrever</strong> (livre: <strong className="font-mono text-slate-900">#{nextStakeSuggestion}</strong>).
                </p>
              )}

              {!newBirdFormOpen && availableBirdsToEnroll.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    onEnrollMultipleBirds(
                      currentStage.id,
                      availableBirdsToEnroll.map((b) => b.id),
                      enrollStakeByBird
                    );
                    setEnrollStakeByBird({});
                    setEnrollStakeMissingBirdId(null);
                  }}
                  className="w-full min-h-[34px] px-3 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer"
                >
                  Inscrever todas as {availableBirdsToEnroll.length} aves (estacas automáticas)
                </button>
              )}
            </div>

            <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
              {registeredBirds.length === 0 ? (
                <div className="p-5 text-center space-y-2.5">
                  <p className="text-xs sm:text-sm text-slate-600">
                    Nenhuma ave cadastrada no sistema ainda.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {!isMataNorteRestricted && (
                      <button
                        type="button"
                        onClick={() => openNewBirdModal(enrollSearch.trim())}
                        className="min-h-[36px] px-3.5 py-1.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Cadastrar Ave Agora</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEnrollDrawerOpen(false);
                        onGoToBirds();
                      }}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      Ir para Aves
                    </button>
                  </div>
                </div>
              ) : availableBirdsToEnroll.length === 0 ? (
                <div className="p-5 text-center space-y-2">
                  <p className="text-xs sm:text-sm text-slate-500">
                    {enrollSearch.trim()
                      ? `Nenhuma ave disponível encontrada para "${enrollSearch.trim()}".`
                      : 'Todas as aves cadastradas já estão inscritas nesta etapa.'}
                  </p>
                  {!newBirdFormOpen && !isMataNorteRestricted && (
                    <button
                      type="button"
                      onClick={() => openNewBirdModal(enrollSearch.trim())}
                      className="min-h-[34px] px-3 py-1 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {enrollSearch.trim()
                          ? `Cadastrar "${enrollSearch.trim()}"`
                          : 'Cadastrar Nova Ave'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                availableBirdsToEnroll.map((bird) => {
                  const draftStake = enrollStakeByBird[bird.id] ?? '';
                  const normalizedDraft = draftStake.trim().toUpperCase();
                  const isDraftDup =
                    normalizedDraft !== '' && usedStakeSet.has(normalizedDraft);
                  const isMissingStake =
                    enrollStakeMissingBirdId === bird.id && normalizedDraft === '';
                  return (
                    <div
                      key={bird.id}
                      className="px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-xs sm:text-sm text-slate-900 truncate inline-flex items-center gap-1.5 max-w-full">
                          <span className="truncate">{bird.name}</span>
                          {duplicateNameKeys.has(normalizeBirdName(bird.name)) && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-900 border border-amber-300 rounded-md shrink-0">
                              Mesmo nome
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          <span>{bird.ownerName}</span>
                          <span aria-hidden="true"> · </span>
                          <span>{bird.isMember ? 'Sócio' : 'Não sócio'}</span>
                        </p>
                        {isMissingStake && (
                          <p className="text-[11px] font-medium text-red-600 mt-0.5">
                            Informe o nº da estaca ao lado antes de inscrever.
                          </p>
                        )}
                        {isDraftDup && (
                          <p className="text-[11px] font-medium text-amber-700 mt-0.5">
                            Estaca #{normalizedDraft} já está em uso nesta etapa.
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div
                          title={
                            isDraftDup
                              ? `A estaca #${normalizedDraft} já está em uso nesta etapa`
                              : 'Informe o número da estaca para inscrever'
                          }
                          className={`flex items-center gap-1 px-1.5 py-0.5 rounded-lg border ${
                            isMissingStake
                              ? 'bg-red-50 border-red-400'
                              : isDraftDup
                                ? 'bg-amber-100 border-amber-500'
                                : 'bg-yellow-50 border-yellow-300'
                          }`}
                        >
                          <label
                            htmlFor={`enroll-stake-${bird.id}`}
                            className={`text-[10px] font-semibold select-none ${
                              isMissingStake ? 'text-red-800' : 'text-yellow-900'
                            }`}
                          >
                            Est.
                          </label>
                          <input
                            id={`enroll-stake-${bird.id}`}
                            type="text"
                            inputMode="text"
                            maxLength={10}
                            value={draftStake}
                            onChange={(e) => {
                              const nextVal = e.target.value.toUpperCase();
                              if (enrollStakeMissingBirdId === bird.id && nextVal.trim() !== '') {
                                setEnrollStakeMissingBirdId(null);
                              }
                              setEnrollStakeByBird((prev) => ({
                                ...prev,
                                [bird.id]: nextVal,
                              }));
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleEnrollWithStake(bird.id);
                              }
                            }}
                            placeholder="Nº"
                            aria-label={`Número da estaca para inscrever ${bird.name}`}
                            className={`w-11 min-h-[28px] text-center font-mono tabular-nums text-xs font-bold uppercase rounded-md border focus:outline-none focus:ring-2 ${
                              isMissingStake
                                ? 'bg-white border-red-400 text-red-900 focus:ring-red-500'
                                : isDraftDup
                                  ? 'bg-white border-amber-400 text-amber-900 focus:ring-amber-600'
                                  : 'bg-white border-yellow-300 text-slate-900 focus:ring-yellow-500'
                            }`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleEnrollWithStake(bird.id)}
                          className="min-h-[32px] px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Inscrever
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Judge Real-time Modal */}
      {!isStageReadOnly && (
        <JudgeFocusModal
          isOpen={judgeModalOpen}
          onClose={() => setJudgeModalOpen(false)}
          modality={modality}
          minPart1ToScore={minPart1ToScore}
          timer={timer}
          items={contagemParticipants.map(({ entry, bird }) => ({ entry, bird }))}
          focusedEntryId={focusedEntryId}
          onSelectEntry={setFocusedEntryId}
          onIncrement={onIncrementSong}
          onUpdateExact={onUpdateSongs}
        />
      )}
    </div>
  );
}
