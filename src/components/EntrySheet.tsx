import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Flame, Minus, Plus } from 'lucide-react';
import {
  MAX_PLAYERS,
  calculateRoundDelta,
  computeDraftAnalysis,
  getDealerForRound,
  getExpectedTrickSum,
  getFirstBidderForRound,
  isNumberForbiddenForSelected,
  type EntryMode,
  type WizardGameState,
} from '../game/wizardGame';

interface EntrySheetProps {
  state: WizardGameState;
  round1Based: number;
  mode: EntryMode;
  editingExisting: boolean;
  onCancel: () => void;
  onSwitchMode: (nextMode: EntryMode) => void;
  onAdjustBid: (playerIdx: number, delta: -1 | 1) => void;
  onSave: (draft: number[], bombPlayed?: boolean) => void;
}

function getInitialDraft(state: WizardGameState, round1Based: number, mode: EntryMode): number[] {
  const rd = state.rounds[round1Based - 1];
  return Array.from({ length: MAX_PLAYERS }, (_, p) => {
    if (!rd) return -1;
    return mode === 'bids' ? rd.bid[p] : rd.tricks[p];
  });
}

function getInitialSelected(state: WizardGameState, round1Based: number, draft: number[]): number {
  const firstBidder = getFirstBidderForRound(state, round1Based);
  for (let i = 0; i < state.playerCount; i++) {
    const p = (firstBidder + i) % state.playerCount;
    if ((draft[p] ?? -1) < 0) {
      return p;
    }
  }
  return firstBidder;
}

export function EntrySheet({
  state,
  round1Based,
  mode,
  editingExisting,
  onCancel,
  onSwitchMode,
  onAdjustBid,
  onSave,
}: EntrySheetProps) {
  const rd = state.rounds[round1Based - 1];
  const isBids = mode === 'bids';
  const isSpecial = state.gameVersion === 'special';
  const [draft, setDraft] = useState<number[]>(() => getInitialDraft(state, round1Based, mode));
  const [selectedPlayer, setSelectedPlayer] = useState<number>(() =>
    getInitialSelected(state, round1Based, getInitialDraft(state, round1Based, mode)),
  );
  const [bombPlayed, setBombPlayed] = useState<boolean>(() => Boolean(rd?.bombPlayed));

  const dealer = getDealerForRound(state, round1Based);
  const canSwitchMode = editingExisting && Boolean(rd?.bidsEntered);
  const activeBomb = isSpecial && !isBids && bombPlayed;
  const expectedTrickSum = getExpectedTrickSum(round1Based, activeBomb);
  const allowWolkeExactSum = isBids && editingExisting && isSpecial;

  const analysis = useMemo(
    () => computeDraftAnalysis(draft, state.playerCount, selectedPlayer),
    [draft, state.playerCount, selectedPlayer],
  );

  const validToSave = useMemo(() => {
    if (analysis.unsetCount > 0) return false;
    if (isBids && state.forbidExactBidSum && analysis.sum === round1Based && !allowWolkeExactSum) {
      return false;
    }
    if (!isBids && analysis.sum !== expectedTrickSum) return false;
    return true;
  }, [
    analysis.unsetCount,
    analysis.sum,
    isBids,
    state.forbidExactBidSum,
    round1Based,
    allowWolkeExactSum,
    expectedTrickSum,
  ]);

  const numCount = round1Based + 1; // 0..round1Based
  const remainingForSelected = expectedTrickSum - analysis.sumOthersForSelected;
  const selectedBid = rd?.bid[selectedPlayer] ?? -1;
  const selectedVal = draft[selectedPlayer] ?? -1;

  const gridCols =
    numCount <= 5 ? numCount : numCount <= 6 ? 3 : numCount <= 10 ? 5 : numCount <= 12 ? 6 : 5;
  const isLargePad = numCount <= 6;

  const handleNumberTap = (val: number) => {
    const isHardForbidden =
      analysis.unsetCount > 0 &&
      isNumberForbiddenForSelected(state, round1Based, mode, draft, selectedPlayer, val);
    if (isHardForbidden) {
      return;
    }
    const nextDraft = [...draft];
    nextDraft[selectedPlayer] = val;
    setDraft(nextDraft);

    // Auto-advance clockwise to the next unset player
    for (let step = 1; step < state.playerCount; step++) {
      const nextP = (selectedPlayer + step) % state.playerCount;
      if ((nextDraft[nextP] ?? -1) < 0) {
        setSelectedPlayer(nextP);
        break;
      }
    }
  };

  let sumPillClass = '';
  if (isBids) {
    if (analysis.unsetCount === 0 && state.forbidExactBidSum && analysis.sum === round1Based) {
      sumPillClass = 'is-warn';
    }
  } else {
    if (analysis.sum === expectedTrickSum) {
      sumPillClass = 'is-ok';
    } else if (analysis.unsetCount === 0) {
      sumPillClass = 'is-bad';
    }
  }

  let statusText = '';
  let statusClass = '';
  if (isBids) {
    if (analysis.unsetCount === 0 && state.forbidExactBidSum && analysis.sum === round1Based) {
      if (allowWolkeExactSum) {
        statusText = `Summe = ${round1Based} (durch 9 ¾ erlaubt)`;
        statusClass = 'is-warn';
      } else {
        statusText = `Summe darf nicht ${round1Based} sein!`;
        statusClass = 'is-error';
      }
    } else if (analysis.unsetCount > 0) {
      statusText = `Geber: ${state.playerNames[dealer]} · Noch ${analysis.unsetCount} offen`;
    } else {
      statusText = `Alle Ansagen fertig · Geber: ${state.playerNames[dealer]}`;
      statusClass = 'is-success';
    }
  } else {
    if (analysis.unsetCount === 0 && analysis.sum !== expectedTrickSum) {
      statusText = `Summe muss genau ${expectedTrickSum} sein!${activeBomb ? ' (Bombe)' : ''} (aktuell ${analysis.sum})`;
      statusClass = 'is-error';
    } else if (selectedVal >= 0 && selectedBid >= 0) {
      const delta = calculateRoundDelta(selectedBid, selectedVal);
      statusText = `${state.playerNames[selectedPlayer]}: ${delta >= 0 ? `+${delta}` : delta} Punkte`;
      statusClass = delta >= 0 ? 'is-success' : 'is-error';
    } else {
      const diff = expectedTrickSum - analysis.sum;
      statusText = `Offen: ${diff} Stich${Math.abs(diff) === 1 ? '' : 'e'}${activeBomb ? ' · Bombe aktiv' : ''}`;
    }
  }

  const hasAutoRemaining =
    !isBids &&
    analysis.unsetCount === 1 &&
    analysis.lastUnsetIdx === selectedPlayer &&
    remainingForSelected >= 0 &&
    remainingForSelected <= round1Based;

  return (
    <div className="screen entry-screen" id="screen-entry">
      <header className={`topbar ${isBids ? 'topbar--blue' : 'topbar--green'}`}>
        <div className="topbar-left">
          <button
            type="button"
            id="btn-entry-back"
            className="icon-btn"
            aria-label="Zurück zum Punkteblock"
            onClick={onCancel}
          >
            <ArrowLeft size={19} />
          </button>
          <h1 className="entry-title">
            R{round1Based} {isBids ? 'Ansagen' : 'Stiche'}
          </h1>
        </div>
        <div className="topbar-right">
          {canSwitchMode && (
            <button
              type="button"
              id="btn-entry-mode-switch"
              className="mode-switch-pill"
              onClick={() => onSwitchMode(isBids ? 'tricks' : 'bids')}
            >
              {isBids ? '→ Stiche' : '→ Ansagen'}
            </button>
          )}
          <span className={`sum-pill ${sumPillClass}`} id="entry-sum-pill">
            {analysis.sum}/{isBids ? round1Based : expectedTrickSum}
          </span>
        </div>
      </header>

      <main className="scroll-content">
        <div className="entry-body">
          {/* Player selector cards */}
          <section
            className={`entry-players-grid cols-${state.playerCount}`}
            aria-label="Spieler auswählen"
          >
            {Array.from({ length: state.playerCount }, (_, p) => {
              const val = draft[p] ?? -1;
              const bidVal = rd?.bid[p] ?? -1;
              const isSelected = p === selectedPlayer;
              const isDealer = p === dealer;
              const showTrickEval = !isBids && val >= 0 && bidVal >= 0;
              const isHit = showTrickEval && val === bidVal;
              const isMiss = showTrickEval && val !== bidVal;
              const delta = showTrickEval ? calculateRoundDelta(bidVal, val) : 0;

              const cardClasses = [
                'player-card',
                isSelected ? `is-selected ${isBids ? 'is-bids' : 'is-tricks'}` : '',
                isHit ? 'is-hit' : '',
                isMiss ? 'is-miss' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={p}
                  type="button"
                  id={`btn-entry-player-${p}`}
                  className={cardClasses}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedPlayer(p)}
                >
                  <span className="player-card__name">
                    {state.playerNames[p]}
                    {isDealer ? '*' : ''}
                  </span>
                  <span className={`player-card__val${val < 0 ? ' is-unset' : ''}`}>
                    {val < 0 ? '?' : val}
                  </span>
                  <span className="player-card__meta">
                    {!isBids && bidVal >= 0
                      ? showTrickEval
                        ? `Ans:${bidVal} (${delta >= 0 ? `+${delta}` : delta})`
                        : `Ans: ${bidVal}`
                      : isDealer
                        ? 'Geber'
                        : '\u00A0'}
                  </span>
                </button>
              );
            })}
          </section>

          {/* Current selected player prompt */}
          <div className="entry-prompt-bar">
            <span className="entry-prompt-bar__name">
              {isBids ? 'Ansage' : 'Stiche'} für {state.playerNames[selectedPlayer]}
              {selectedPlayer === dealer ? ' *' : ''}
            </span>
            {!isBids && isSpecial && selectedBid >= 0 ? (
              <div className="entry-wolke-inline">
                <span className="entry-prompt-bar__hint">
                  Ans: <strong>{selectedBid}</strong>
                </span>
                <button
                  type="button"
                  id="btn-entry-wolke-minus"
                  className="inline-step-btn"
                  disabled={selectedBid <= 0}
                  aria-label="Ansage mit Wolke 9 ¾ um 1 verringern"
                  onClick={() => onAdjustBid(selectedPlayer, -1)}
                >
                  <Minus size={13} />1
                </button>
                <button
                  type="button"
                  id="btn-entry-wolke-plus"
                  className="inline-step-btn inline-step-btn--plus"
                  disabled={selectedBid >= round1Based}
                  aria-label="Ansage mit Wolke 9 ¾ um 1 erhöhen"
                  onClick={() => onAdjustBid(selectedPlayer, 1)}
                >
                  <Plus size={13} />1
                </button>
              </div>
            ) : (
              <span className="entry-prompt-bar__hint">
                {!isBids && selectedBid >= 0
                  ? `Angesagt: ${selectedBid}`
                  : isBids && state.forbidExactBidSum
                    ? allowWolkeExactSum
                      ? `9 ¾ aktiv`
                      : `Summe ≠ ${round1Based}`
                    : `0 bis ${round1Based}`}
              </span>
            )}
          </div>

          {/* Adaptive number pad */}
          <section
            className="num-grid"
            style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
            aria-label="Zahlen eingeben"
          >
            {Array.from({ length: numCount }, (_, val) => {
              const wouldViolateRule = isNumberForbiddenForSelected(
                state,
                round1Based,
                mode,
                draft,
                selectedPlayer,
                val,
              );
              const isHardForbidden = wouldViolateRule && analysis.unsetCount > 0;
              const isEditableConflict =
                wouldViolateRule && analysis.unsetCount === 0 && !allowWolkeExactSum;
              const isCurrent = selectedVal === val;
              const isBidHint = !isBids && selectedBid === val;
              const isAutoRemaining = hasAutoRemaining && remainingForSelected === val;

              const btnClasses = [
                'num-btn',
                isLargePad ? 'is-large' : '',
                isHardForbidden ? 'is-forbidden' : '',
                !isHardForbidden && isCurrent
                  ? isBids
                    ? 'is-current-bid'
                    : 'is-current-trick'
                  : '',
                !isHardForbidden && !isCurrent && isEditableConflict ? 'is-conflict-warn' : '',
                !isHardForbidden && !isCurrent && !isEditableConflict && isAutoRemaining
                  ? 'is-auto-remaining'
                  : '',
                !isHardForbidden && !isCurrent && !isEditableConflict && !isAutoRemaining && isBidHint
                  ? 'is-bid-hint'
                  : '',
              ]
                .filter(Boolean)
                .join(' ');

              let tagText = '';
              if (isHardForbidden) tagText = 'Gesperrt';
              else if (isEditableConflict) tagText = `Sum=${round1Based}`;
              else if (isAutoRemaining && isBidHint) tagText = 'Rest·Ans';
              else if (isAutoRemaining) tagText = 'Rest';
              else if (isBidHint) tagText = 'Ansage';

              return (
                <button
                  key={val}
                  type="button"
                  id={`btn-entry-num-${val}`}
                  className={btnClasses}
                  disabled={isHardForbidden}
                  aria-label={
                    isHardForbidden
                      ? `${val} gesperrt wegen Regel Summe ungleich ${round1Based}`
                      : isEditableConflict
                        ? `${val} (ergibt Summe ${round1Based}, noch anpassen vor Speichern)`
                        : isAutoRemaining
                          ? `${val} (Rest)`
                          : `${val}`
                  }
                  onClick={() => handleNumberTap(val)}
                >
                  <span className="num-btn__digit">{val}</span>
                  {tagText && <span className="num-btn__tag">{tagText}</span>}
                </button>
              );
            })}
          </section>

          {/* Bombe special card toggle (Sonderversion, tricks mode only) */}
          {!isBids && isSpecial && (
            <button
              type="button"
              id="btn-entry-bomb-toggle"
              className={`bomb-toggle${bombPlayed ? ' is-on' : ''}`}
              role="switch"
              aria-checked={bombPlayed}
              onClick={() => setBombPlayed((prev) => !prev)}
            >
              <span className="bomb-toggle__left">
                <Flame size={17} />
                <span className="bomb-toggle__text">
                  <span className="bomb-toggle__title">Bombe im Stich (−1 Stich)</span>
                  <span className="bomb-toggle__sub">
                    Erwartete Stiche: {expectedTrickSum} statt {round1Based}
                  </span>
                </span>
              </span>
              <span className={`toggle-pill${bombPlayed ? ' is-on' : ''}`}>
                {bombPlayed ? 'AN' : 'AUS'}
              </span>
            </button>
          )}

          {/* Compact contextual legend */}
          {(isBids ? state.forbidExactBidSum : true) && (
            <div className="entry-legend" aria-hidden="true">
              {isBids && state.forbidExactBidSum && (
                <span className="legend-chip">
                  <span className="legend-swatch legend-swatch--red" />
                  Gesperrt (Summe ≠ {round1Based})
                </span>
              )}
              {!isBids && (
                <>
                  <span className="legend-chip">
                    <span className="legend-swatch legend-swatch--blue" />
                    Ansage
                  </span>
                  <span className="legend-chip">
                    <span className="legend-swatch legend-swatch--green" />
                    Reststiche
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="bottom-bar">
        <div className={`entry-status-line ${statusClass}`} id="entry-status-line">
          {statusText}
        </div>
        <button
          type="button"
          id="btn-entry-save"
          className={`cta-btn ${isBids ? 'cta-btn--blue' : 'cta-btn--green'}`}
          disabled={!validToSave}
          onClick={() => onSave(draft, isSpecial && !isBids ? bombPlayed : undefined)}
        >
          <Check size={19} />
          {isBids ? 'Ansagen speichern' : 'Stiche speichern'}
          {validToSave && <ArrowRight size={17} />}
        </button>
      </footer>
    </div>
  );
}
