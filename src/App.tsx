/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BirdsView } from './components/BirdsView';
import { HistoryView } from './components/HistoryView';
import { MobileRegisterView } from './components/MobileRegisterView';
import { MobileBottomNav, TopNav } from './components/Navigation';
import { NewChampionshipModal } from './components/NewChampionshipModal';
import { OverviewPanel } from './components/OverviewPanel';
import { RankingView } from './components/RankingView';
import { StagesView } from './components/StagesView';
import { TournamentView } from './components/TournamentView';
import { useChampionshipStore } from './hooks/useChampionshipStore';
import type { AppTab } from './types/championship';
import {
  AOPE_OFFICIAL_LOGO_URL,
  isAopePernambucanoColeiroChampionship,
} from './utils/certificateExport';

export default function App() {
  const store = useChampionshipStore();
  const [activeTab, setActiveTab] = useState<AppTab>('painel');
  const [newChampionshipModalOpen, setNewChampionshipModalOpen] = useState(false);
  const [historyFocusKey, setHistoryFocusKey] = useState<string | null>(null);
  const [selectedStageId, setSelectedStageId] = useState<string | null>(() => {
    const ordered = [...store.state.stages].sort(
      (a, b) => a.stageNumber - b.stageNumber
    );
    return ordered[ordered.length - 1]?.id ?? null;
  });

  const activeChamp = store.activeChampionship;
  const isReadOnly = activeChamp.status === 'Encerrado';

  // Reset selected stage when switching championships
  useEffect(() => {
    const ordered = [...activeChamp.stages].sort(
      (a, b) => a.stageNumber - b.stageNumber
    );
    setSelectedStageId(ordered[ordered.length - 1]?.id ?? null);
  }, [activeChamp.id]);

  useEffect(() => {
    document.title = `Canto & Fibra — ${activeChamp.name} (${activeChamp.modality} · ${activeChamp.seasonYear})`;
  }, [activeChamp.name, activeChamp.modality, activeChamp.seasonYear]);

  const handleOpenStageTournament = (stageId: string) => {
    setSelectedStageId(stageId);
    setActiveTab('torneio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickStartTournament = () => {
    const ordered = [...store.state.stages].sort(
      (a, b) => a.stageNumber - b.stageNumber
    );
    if (!selectedStageId || !ordered.some((s) => s.id === selectedStageId)) {
      const target = ordered[ordered.length - 1]?.id ?? null;
      setSelectedStageId(target);
    }
    setActiveTab('torneio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTab = (tab: AppTab) => {
    setHistoryFocusKey(null);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectChampionship = (championshipId: string) => {
    store.selectChampionship(championshipId);
    if (activeTab === 'historico') {
      setHistoryFocusKey(null);
      setActiveTab('painel');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenHistoryStage = (stageId: string) => {
    setHistoryFocusKey(`${activeChamp.id}::${stageId}`);
    setActiveTab('historico');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteChampionship = (championshipId: string) => {
    const res = store.deleteChampionship(championshipId);
    if (res.ok && historyFocusKey?.startsWith(`${championshipId}::`)) {
      setHistoryFocusKey(null);
    }
    return res;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF9] text-slate-900 overflow-x-clip">
      <TopNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onQuickStartTournament={handleQuickStartTournament}
        activeChampionship={activeChamp}
        activeChampionships={store.activeChampionships}
        closedCount={store.closedStageRecords.length}
        onSelectChampionship={handleSelectChampionship}
        onOpenNewChampionship={() => setNewChampionshipModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-2.5 sm:px-4 pt-2.5 sm:pt-3.5 pb-16 md:pb-6">
        {activeTab === 'painel' && (
          <OverviewPanel
            championship={activeChamp}
            multiState={store.multiState}
            state={store.state}
            onOpenStageTournament={handleOpenStageTournament}
            onGoToStages={() => handleSelectTab('etapas')}
            onGoToBirds={() => handleSelectTab('aves')}
            onGoToRanking={() => handleSelectTab('ranking')}
            onGoToHistory={() => handleSelectTab('historico')}
            onDeleteChampionship={handleDeleteChampionship}
            onUpdateSettings={store.updateChampionshipSettings}
            onUpdateStageReminder={store.updateStageReminder}
            onUpdateStageLogo={store.updateStageLogo}
            onImportJson={store.importStateJson}
            onResetToEmpty={store.resetToEmpty}
            onLoadSampleData={store.loadSampleData}
          />
        )}

        {activeTab === 'torneio' && (
          <TournamentView
            championshipName={store.state.championshipName}
            seasonYear={store.state.seasonYear}
            modality={activeChamp.modality}
            part1Minutes={activeChamp.rules.part1Minutes}
            part2Minutes={activeChamp.rules.part2Minutes}
            scoringPositions={activeChamp.rules.scoringPositions}
            minPart1ToScore={activeChamp.rules.minPart1ToScore}
            readOnly={isReadOnly}
            stages={store.state.stages}
            birds={store.state.birds}
            entries={store.state.entries}
            selectedStageId={selectedStageId}
            onSelectStage={setSelectedStageId}
            onGoToStages={() => handleSelectTab('etapas')}
            onGoToBirds={() => handleSelectTab('aves')}
            onAddBird={store.addBird}
            onEnrollBird={store.enrollBirdInStage}
            onEnrollMultipleBirds={store.enrollMultipleBirdsInStage}
            onRemoveBirdFromStage={store.removeBirdFromStage}
            onUpdateStakeNumber={store.updateEntryStakeNumber}
            onUpdateSongs={store.updateEntrySongs}
            onIncrementSong={store.incrementEntrySong}
            onSetTiebreakMode={store.setStageTiebreakMode}
            onSwapTiebreakOrder={store.swapManualTiebreakOrder}
            onUpdateManualTiebreakOrder={store.updateManualTiebreakOrder}
            onDrawTieGroupRandomly={store.drawTieGroupRandomly}
            onCloseStage={store.closeStage}
            onReopenStage={store.reopenStage}
            onOpenHistoryStage={handleOpenHistoryStage}
          />
        )}

        {activeTab === 'registro' && (
          <MobileRegisterView
            championshipName={store.state.championshipName}
            seasonYear={store.state.seasonYear}
            modality={activeChamp.modality}
            part1Minutes={activeChamp.rules.part1Minutes}
            part2Minutes={activeChamp.rules.part2Minutes}
            scoringPositions={activeChamp.rules.scoringPositions}
            minPart1ToScore={activeChamp.rules.minPart1ToScore}
            readOnly={isReadOnly}
            stages={store.state.stages}
            birds={store.state.birds}
            entries={store.state.entries}
            selectedStageId={selectedStageId}
            onSelectStage={setSelectedStageId}
            onGoToStages={() => handleSelectTab('etapas')}
            onGoToBirds={() => handleSelectTab('aves')}
            onEnrollBird={store.enrollBirdInStage}
            onRemoveBirdFromStage={store.removeBirdFromStage}
            onUpdateStakeNumber={store.updateEntryStakeNumber}
            onUpdateSongs={store.updateEntrySongs}
          />
        )}

        {activeTab === 'etapas' && (
          <StagesView
            championshipName={store.state.championshipName}
            seasonYear={store.state.seasonYear}
            modality={activeChamp.modality}
            plannedStages={activeChamp.plannedStages}
            scoringPositions={activeChamp.rules.scoringPositions}
            minPart1ToScore={activeChamp.rules.minPart1ToScore}
            readOnly={isReadOnly}
            stages={store.state.stages}
            birds={store.state.birds}
            entries={store.state.entries}
            eventLogoDataUrl={store.state.eventLogoDataUrl}
            certificateLogoDataUrl={store.state.certificateLogoDataUrl}
            onAddStage={(input) => {
              const res = store.addStage(input);
              if (res.ok && res.stage) {
                setSelectedStageId(res.stage.id);
              }
              return res;
            }}
            onUpdateStage={store.updateStage}
            onUpdateStageLogo={store.updateStageLogo}
            onDeleteStage={store.deleteStage}
            onOpenStageTournament={handleOpenStageTournament}
            onEnrollBird={store.enrollBirdInStage}
            onRemoveBirdFromStage={store.removeBirdFromStage}
            onUpdateStakeNumber={store.updateEntryStakeNumber}
            onCloseStage={store.closeStage}
            onReopenStage={store.reopenStage}
            onOpenHistoryStage={handleOpenHistoryStage}
          />
        )}

        {activeTab === 'aves' && (
          <BirdsView
            championshipName={store.state.championshipName}
            seasonYear={store.state.seasonYear}
            modality={activeChamp.modality}
            part1Minutes={activeChamp.rules.part1Minutes}
            part2Minutes={activeChamp.rules.part2Minutes}
            scoringPositions={activeChamp.rules.scoringPositions}
            minPart1ToScore={activeChamp.rules.minPart1ToScore}
            readOnly={isReadOnly}
            birds={store.state.birds}
            stages={store.state.stages}
            entries={store.state.entries}
            eventLogoDataUrl={
              isAopePernambucanoColeiroChampionship(
                store.state.championshipName,
                activeChamp.modality
              )
                ? AOPE_OFFICIAL_LOGO_URL
                : (store.state.certificateLogoDataUrl ?? store.state.eventLogoDataUrl)
            }
            missingModalityBirdsCount={store.missingModalityBirdsCount}
            onAddBird={store.addBird}
            onImportMissingModalityBirds={store.importMissingModalityBirds}
            onUpdateBird={store.updateBird}
            onDeleteBird={store.deleteBird}
          />
        )}

        {activeTab === 'ranking' && (
          <RankingView
            championshipName={store.state.championshipName}
            seasonYear={store.state.seasonYear}
            modality={activeChamp.modality}
            plannedStages={activeChamp.plannedStages}
            rules={activeChamp.rules}
            readOnly={isReadOnly}
            stages={store.state.stages}
            birds={store.state.birds}
            entries={store.state.entries}
            eventLogoDataUrl={store.state.eventLogoDataUrl}
            certificateLogoDataUrl={store.state.certificateLogoDataUrl}
            rankingLogoDataUrl={store.state.rankingLogoDataUrl}
            onUpdateCertificateLogo={store.updateCertificateLogo}
            onUpdateRankingLogo={store.updateRankingLogo}
            onUpdateStageCertificateTheme={store.updateStageCertificateTheme}
            onOpenStageTournament={handleOpenStageTournament}
          />
        )}

        {activeTab === 'historico' && (
          <HistoryView
            closedStages={store.closedStageRecords}
            preselectedStageKey={historyFocusKey}
            onReopenStage={(stageId, championshipId) =>
              store.reopenStage(stageId, championshipId)
            }
            onUpdateCertificateLogo={(logo, championshipId) =>
              store.updateCertificateLogo(logo, championshipId)
            }
            onUpdateStageCertificateTheme={(stageId, theme, championshipId) =>
              store.updateStageCertificateTheme(stageId, theme, championshipId)
            }
            onClearPreselection={() => setHistoryFocusKey(null)}
          />
        )}
      </main>

      <MobileBottomNav activeTab={activeTab} onSelectTab={handleSelectTab} />

      <NewChampionshipModal
        isOpen={newChampionshipModalOpen}
        modalityBirdCounts={store.modalityBirdCounts}
        onClose={() => setNewChampionshipModalOpen(false)}
        onCreate={(input) => {
          const res = store.createChampionship(input);
          if (res.ok) {
            setActiveTab('painel');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return res;
        }}
      />
    </div>
  );
}
