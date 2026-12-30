import { useCallback, useEffect, useState } from 'react';
import {
  commitRoundBids,
  commitRoundTricks,
  startNewGame,
  updatePlayerName,
  type EntryMode,
  type WizardGameState,
} from './game/wizardGame';
import {
  loadGameState,
  loadKeepAwakePref,
  saveGameState,
  saveKeepAwakePref,
} from './game/storage';
import { useWakeLock } from './hooks/useWakeLock';
import { SetupScreen } from './components/SetupScreen';
import { ScorepadScreen } from './components/ScorepadScreen';
import { EntrySheet } from './components/EntrySheet';
import { RankingsScreen } from './components/RankingsScreen';
import { OptionsModal } from './components/OptionsModal';
import { RenameModal } from './components/RenameModal';

type ScreenId = 'setup' | 'scorepad' | 'entry' | 'rankings';

interface EntryContext {
  round1Based: number;
  mode: EntryMode;
  editingExisting: boolean;
}

export function App() {
  const [gameState, setGameState] = useState<WizardGameState>(() => loadGameState());
  const [screen, setScreen] = useState<ScreenId>(() =>
    gameState.gameActive ? 'scorepad' : 'setup',
  );
  const [entryContext, setEntryContext] = useState<EntryContext>({
    round1Based: 1,
    mode: 'bids',
    editingExisting: false,
  });
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [renameIdx, setRenameIdx] = useState<number | null>(null);
  const [keepAwake, setKeepAwake] = useState<boolean>(() => loadKeepAwakePref());

  const wakeLock = useWakeLock(keepAwake && screen !== 'setup');

  // Persist every gameState update immediately to localStorage
  useEffect(() => {
    saveGameState(gameState);
  }, [gameState]);

  // Close overlays on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (renameIdx !== null) {
          setRenameIdx(null);
        } else if (optionsOpen) {
          setOptionsOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [optionsOpen, renameIdx]);

  const handleStartGame = useCallback(
    (playerCount: number, forbidExactBidSum: boolean, names: string[]) => {
      setGameState((prev) => startNewGame(prev, playerCount, forbidExactBidSum, names));
      setScreen('scorepad');
    },
    [],
  );

  const handleOpenEntry = useCallback(
    (round1Based: number, mode: EntryMode, editingExisting: boolean) => {
      setEntryContext({ round1Based, mode, editingExisting });
      setScreen('entry');
    },
    [],
  );

  const handleSwitchEntryMode = useCallback((nextMode: EntryMode) => {
    setEntryContext((prev) => {
      const rd = gameState.rounds[prev.round1Based - 1];
      if (nextMode === 'tricks' && !rd?.bidsEntered) {
        return prev;
      }
      return {
        ...prev,
        mode: nextMode,
        editingExisting: true,
      };
    });
  }, [gameState.rounds]);

  const handleSaveEntry = useCallback(
    (draft: number[]) => {
      if (entryContext.mode === 'bids') {
        setGameState((prev) => commitRoundBids(prev, entryContext.round1Based, draft));
        setScreen('scorepad');
      } else {
        const nextState = commitRoundTricks(gameState, entryContext.round1Based, draft);
        setGameState(nextState);
        if (nextState.phase === 'gameOver' && !entryContext.editingExisting) {
          setScreen('rankings');
        } else {
          setScreen('scorepad');
        }
      }
    },
    [entryContext, gameState],
  );

  const handleSaveRename = useCallback(
    (newName: string) => {
      if (renameIdx === null) return;
      setGameState((prev) => updatePlayerName(prev, renameIdx, newName));
      setRenameIdx(null);
    },
    [renameIdx],
  );

  const handleToggleRule = useCallback(() => {
    setGameState((prev) => ({
      ...prev,
      forbidExactBidSum: !prev.forbidExactBidSum,
    }));
  }, []);

  const handleCycleDealer = useCallback(() => {
    setGameState((prev) => ({
      ...prev,
      firstDealer: (prev.firstDealer + 1) % prev.playerCount,
    }));
  }, []);

  const handleToggleKeepAwake = useCallback(() => {
    setKeepAwake((prev) => {
      const next = !prev;
      saveKeepAwakePref(next);
      return next;
    });
  }, []);

  return (
    <div className="app-backdrop">
      <div className="app-shell">
        {screen === 'setup' && (
          <SetupScreen
            key={`${gameState.playerCount}-${gameState.forbidExactBidSum}-${gameState.playerNames.join('|')}`}
            state={gameState}
            onResume={() => setScreen('scorepad')}
            onStartGame={handleStartGame}
          />
        )}

        {screen === 'scorepad' && (
          <ScorepadScreen
            state={gameState}
            onOpenOptions={() => setOptionsOpen(true)}
            onOpenRankings={() => setScreen('rankings')}
            onOpenNewGame={() => setScreen('setup')}
            onRenamePlayer={(idx) => setRenameIdx(idx)}
            onOpenEntry={handleOpenEntry}
          />
        )}

        {screen === 'entry' && (
          <EntrySheet
            key={`${entryContext.round1Based}-${entryContext.mode}`}
            state={gameState}
            round1Based={entryContext.round1Based}
            mode={entryContext.mode}
            editingExisting={entryContext.editingExisting}
            onCancel={() => setScreen('scorepad')}
            onSwitchMode={handleSwitchEntryMode}
            onSave={handleSaveEntry}
          />
        )}

        {screen === 'rankings' && (
          <RankingsScreen
            state={gameState}
            onBack={() => setScreen('scorepad')}
            onNewGame={() => setScreen('setup')}
          />
        )}

        {optionsOpen && (
          <OptionsModal
            state={gameState}
            keepAwake={keepAwake}
            wakeLockSupported={wakeLock.supported}
            wakeLockActive={wakeLock.active}
            onToggleRule={handleToggleRule}
            onCycleDealer={handleCycleDealer}
            onToggleKeepAwake={handleToggleKeepAwake}
            onNewGame={() => {
              setOptionsOpen(false);
              setScreen('setup');
            }}
            onClose={() => setOptionsOpen(false)}
          />
        )}

        {renameIdx !== null && (
          <RenameModal
            playerIdx={renameIdx}
            currentName={gameState.playerNames[renameIdx]}
            onSave={handleSaveRename}
            onCancel={() => setRenameIdx(null)}
          />
        )}
      </div>
    </div>
  );
}

export default App;
