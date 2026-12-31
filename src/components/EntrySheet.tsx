import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Cloud, Flame } from 'lucide-react';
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
  onOpenWolkeAdjust: () => void;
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
  onOpenWolkeAdjust,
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
      !allowWolkeExactSum &&
      isNumberForbiddenForSelected(state, round1Based, mode, draft, selectedPlayer, val);
    if (isHardForbidden) {
      return;
    }
    const nextDraft = [...draft];
    nextDraft[selectedPlayer] = val;

    if (isBids && state.forbidExactBidSum && !allowWolkeExactSum && selectedPlayer !== dealer) {
      let allNonDealersSet = true;
      let sumNonDealers = 0;
      for (let p = 0; p < state.playerCount; p++) {
        if (p === dealer) continue;
        const v = nextDraft[p] ?? -1;
        if (v < 0) {
          allNonDealersSet = false;
          break;
        }
        sumNonDealers += v;
      }
      if (
        allNonDealersSet &&
        (nextDraft[dealer] ?? -1) >= 0 &&
        sumNonDealers + nextDraft[dealer] === round1Based
      ) {
        nextDraft[dealer] = -1;
        setDraft(nextDraft);
        setSelectedPlayer(dealer);
        return;
      }
    }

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

  const showTrickSumError = !isBids && analysis.unsetCount === 0 && analysis.sum !== expectedTrickSum;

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
          <h1 className="entry-topbar-title">
            {isBids ? 'ANSAGEN' : 'STICHE'}
          </h1>
          <span className="entry-topbar-round">Runde {round1Based}</span>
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
                isDealer ? 'is-dealer' : '',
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
                  {isDealer && <span className="sp-dealer-bar" aria-hidden="true" />}
                  <span className="player-card__name">{state.playerNames[p]}</span>
                  <span className={`player-card__val${val < 0 ? ' is-unset' : ''}`}>
                    {val < 0 ? '?' : val}
                  </span>
                  <span className="player-card__meta">
                    {!isBids && bidVal >= 0
                      ? showTrickEval
                        ? `Ans:${bidVal} (${delta >= 0 ? `+${delta}` : delta})`
                        : `Ans: ${bidVal}`
                      : '\u00A0'}
                  </span>
                </button>
              );
            })}
          </section>

          {/* Adaptive digit-only number pad */}
          <section
            className="num-grid"
            style={{ gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))` }}
            aria-label="Zahlen eingeben"
          >
            {Array.from({ length: numCount }, (_, val) => {
              const isHardForbidden =
                !allowWolkeExactSum &&
                isNumberForbiddenForSelected(state, round1Based, mode, draft, selectedPlayer, val);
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
                !isHardForbidden && !isCurrent && isAutoRemaining ? 'is-auto-remaining' : '',
                !isHardForbidden && !isCurrent && !isAutoRemaining && isBidHint
                  ? 'is-bid-hint'
                  : '',
              ]
                .filter(Boolean)
                .join(' ');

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
                      : isAutoRemaining
                        ? `${val} (Rest)`
                        : `${val}`
                  }
                  onClick={() => handleNumberTap(val)}
                >
                  <span className="num-btn__digit">{val}</span>
                </button>
              );
            })}
          </section>

          {/* Special cards (Sonderversion, tricks mode only) */}
          {!isBids && isSpecial && (
            <div className="entry-special-row">
              <button
                type="button"
                id="btn-entry-wolke-adjust"
                className="entry-wolke-btn"
                aria-label="Wolke 9 ¾ Ansage anpassen"
                onClick={onOpenWolkeAdjust}
              >
                <Cloud size={16} />
                <span>9 ¾ (±1)</span>
              </button>
              <button
                type="button"
                id="btn-entry-bomb-toggle"
                className={`bomb-toggle${bombPlayed ? ' is-on' : ''}`}
                role="switch"
                aria-checked={bombPlayed}
                onClick={() => setBombPlayed((prev) => !prev)}
              >
                <span className="bomb-toggle__left">
                  <Flame size={16} />
                  <span className="bomb-toggle__title">Bombe (−1)</span>
                </span>
                <span className={`toggle-pill${bombPlayed ? ' is-on' : ''}`}>
                  {bombPlayed ? 'AN' : 'AUS'}
                </span>
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="bottom-bar">
        {showTrickSumError && (
          <div className="entry-status-line is-error" id="entry-status-line">
            Summe muss {expectedTrickSum} sein!
          </div>
        )}
        <div className="entry-cta-row">
          <div
            className={`entry-sum-box ${isBids ? 'is-bids' : 'is-tricks'} ${sumPillClass}`}
            id="entry-sum-pill"
            aria-label={
              isBids
                ? `Angesagt: ${analysis.sum} von ${round1Based}`
                : `Stiche: ${analysis.sum} von ${expectedTrickSum}`
            }
          >
            <span className="entry-sum-box__val">
              {analysis.sum}/{isBids ? round1Based : expectedTrickSum}
            </span>
            <span className="entry-sum-box__label">
              {isBids ? 'Angesagt' : 'Stiche'}
            </span>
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
        </div>
      </footer>
    </div>
  );
}
