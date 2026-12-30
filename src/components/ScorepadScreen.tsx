import { useEffect, useMemo, useRef } from 'react';
import { ArrowRight, Cloud, SlidersHorizontal, Star, Trophy } from 'lucide-react';
import {
  calculateRoundDelta,
  getDealerForRound,
  getFirstBidderForRound,
  maxRoundsForPlayers,
  type EntryMode,
  type WizardGameState,
} from '../game/wizardGame';

interface ScorepadScreenProps {
  state: WizardGameState;
  onOpenOptions: () => void;
  onOpenRankings: () => void;
  onOpenNewGame: () => void;
  onOpenWolkeAdjust: () => void;
  onRenamePlayer: (playerIdx: number) => void;
  onOpenEntry: (round1Based: number, mode: EntryMode, editingExisting: boolean) => void;
}

function marginTierClass(round1Based: number, isActive: boolean): string {
  if (isActive) return 'sp-margin--active';
  if (round1Based <= 10) return 'sp-margin--t1';
  if (round1Based <= 12) return 'sp-margin--t2';
  if (round1Based <= 15) return 'sp-margin--t3';
  return 'sp-margin--t4';
}

export function ScorepadScreen({
  state,
  onOpenOptions,
  onOpenRankings,
  onOpenNewGame,
  onOpenWolkeAdjust,
  onRenamePlayer,
  onOpenEntry,
}: ScorepadScreenProps) {
  const activeRowRef = useRef<HTMLDivElement | null>(null);
  const playerCount = state.playerCount;
  const maxR = maxRoundsForPlayers(playerCount);
  const dealer = getDealerForRound(state, state.currentRound);
  const firstBidder = getFirstBidderForRound(state, state.currentRound);
  const isSpecial = state.gameVersion === 'special';

  // Precompute cumulative score rows & current totals
  const { cumulativeRows, currentTotals, hasCompletedRound } = useMemo(() => {
    const running = Array<number>(playerCount).fill(0);
    const rows: number[][] = [];
    let anyDone = false;

    for (let r = 0; r < maxR; r++) {
      const rd = state.rounds[r];
      if (rd?.completed) {
        anyDone = true;
        for (let p = 0; p < playerCount; p++) {
          running[p] += calculateRoundDelta(rd.bid[p], rd.tricks[p]);
        }
      }
      rows.push([...running]);
    }
    return {
      cumulativeRows: rows,
      currentTotals: running,
      hasCompletedRound: anyDone,
    };
  }, [state.rounds, playerCount, maxR]);

  useEffect(() => {
    if (activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [state.currentRound, state.phase, playerCount]);

  const gridTemplateColumns = `30px repeat(${playerCount}, minmax(0, 1fr))`;

  const handleRowActivate = (round1Based: number) => {
    const rd = state.rounds[round1Based - 1];
    if (!rd) return;
    if (rd.completed) {
      onOpenEntry(round1Based, 'tricks', true);
    } else if (round1Based === state.currentRound) {
      if (state.phase === 'bidding') {
        onOpenEntry(round1Based, 'bids', false);
      } else if (state.phase === 'scoring') {
        onOpenEntry(round1Based, 'tricks', rd.bidsEntered);
      }
    } else if (rd.bidsEntered) {
      onOpenEntry(round1Based, 'bids', true);
    }
  };

  const handleCtaClick = () => {
    if (state.phase === 'bidding') {
      onOpenEntry(state.currentRound, 'bids', false);
    } else if (state.phase === 'scoring') {
      const rd = state.rounds[state.currentRound - 1];
      onOpenEntry(state.currentRound, 'tricks', Boolean(rd?.bidsEntered));
    } else {
      onOpenRankings();
    }
  };

  const ctaLabel =
    state.phase === 'bidding'
      ? `R${state.currentRound}: Ansagen eintragen`
      : state.phase === 'scoring'
        ? `R${state.currentRound}: Stiche eintragen`
        : 'Endergebnis anzeigen';

  const ctaClass =
    state.phase === 'bidding'
      ? 'cta-btn--blue'
      : state.phase === 'scoring'
        ? 'cta-btn--green'
        : 'cta-btn--gold';

  return (
    <div className={`screen players-${playerCount}`} id="screen-scorepad">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            id="btn-options"
            className="icon-btn"
            aria-label="Optionen öffnen"
            onClick={onOpenOptions}
          >
            <SlidersHorizontal size={18} />
          </button>
          <h1 className="brand-mark">
            <img src="/favicon.svg" alt="" className="brand-icon" />
            WIZARD
          </h1>
          <span className="round-badge" id="scorepad-round-badge">
            {state.phase === 'gameOver' ? `ENDE (${maxR})` : `R ${state.currentRound}/${maxR}`}
          </span>
        </div>

        <div className="topbar-right">
          <button
            type="button"
            id="btn-rankings"
            className="nav-btn nav-btn--slate"
            onClick={onOpenRankings}
          >
            <Trophy size={14} />
            Rang
          </button>
          <button
            type="button"
            id="btn-new-game"
            className="nav-btn nav-btn--gold"
            onClick={onOpenNewGame}
          >
            Neu
          </button>
        </div>
      </header>

      {/* Sticky player column headers */}
      <div className="scorepad-header-row" style={{ gridTemplateColumns }}>
        <div className="sp-corner" aria-hidden="true">
          #
        </div>
        {Array.from({ length: playerCount }, (_, p) => {
          const isDealer = state.phase !== 'gameOver' && p === dealer;
          const total = currentTotals[p];
          return (
            <button
              key={p}
              type="button"
              id={`btn-header-player-${p}`}
              className={`sp-player-hdr${isDealer ? ' is-dealer' : ''}`}
              aria-label={`${state.playerNames[p]} umbenennen${isDealer ? ' (aktueller Geber)' : ''}`}
              onClick={() => onRenamePlayer(p)}
            >
              {isDealer && <span className="sp-dealer-bar" aria-hidden="true" />}
              <span className="sp-hdr-name">
                <span className="sp-hdr-name-text">{state.playerNames[p]}</span>
                {isDealer && (
                  <span className="sp-hdr-star" aria-label="Geber">
                    *
                  </span>
                )}
              </span>
              {hasCompletedRound && (
                <span className={`sp-hdr-total${total < 0 ? ' is-neg' : ''}`}>{total}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable authentic Wizard scorepad table */}
      <main className="scroll-content scorepad-grid-scroll" aria-label="Wizard Punkteblock">
        {Array.from({ length: maxR }, (_, r) => {
          const round1 = r + 1;
          const rd = state.rounds[r];
          const isActive = state.phase !== 'gameOver' && round1 === state.currentRound;
          const isClickable = Boolean(rd?.completed || isActive || rd?.bidsEntered);
          const rowClasses = [
            'sp-row',
            r % 2 === 1 ? 'is-even' : '',
            isActive ? 'is-active' : '',
            isClickable ? 'is-clickable' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <div
              key={round1}
              ref={isActive ? activeRowRef : null}
              id={`scorepad-row-${round1}`}
              className={rowClasses}
              style={{ gridTemplateColumns }}
              role={isClickable ? 'button' : undefined}
              tabIndex={isClickable ? 0 : undefined}
              aria-label={
                isClickable
                  ? `Runde ${round1} ${rd?.completed ? 'korrigieren' : 'bearbeiten'}`
                  : `Runde ${round1}`
              }
              onClick={isClickable ? () => handleRowActivate(round1) : undefined}
              onKeyDown={
                isClickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleRowActivate(round1);
                      }
                    }
                  : undefined
              }
            >
              <div className={`sp-margin ${marginTierClass(round1, isActive)}`}>{round1}</div>
              {Array.from({ length: playerCount }, (_, p) => {
                const score = cumulativeRows[r][p];
                const bidVal = rd?.bid[p] ?? -1;
                const wolkeDelta = rd?.wolkeDelta[p] ?? 0;
                const trickVal = rd?.tricks[p] ?? -1;
                const isDone = Boolean(rd?.completed);
                const isHit = isDone && bidVal >= 0 && bidVal === trickVal;
                const isMiss = isDone && bidVal >= 0 && bidVal !== trickVal;
                const isPending = !isDone && Boolean(rd?.bidsEntered) && bidVal >= 0;

                const bidClass = isHit
                  ? 'is-hit'
                  : isMiss
                    ? 'is-miss'
                    : isPending
                      ? 'is-pending'
                      : '';

                const showBid = bidVal >= 0 && (isDone || isPending);

                return (
                  <div className="sp-cell-group" key={p}>
                    <div className={`sp-score${isDone && score < 0 ? ' is-neg' : ''}`}>
                      {isDone ? score : ''}
                    </div>
                    <div
                      className={`sp-bid ${bidClass}`}
                      title={
                        wolkeDelta !== 0
                          ? `Wolke 9 ¾: ${wolkeDelta > 0 ? `+${wolkeDelta}` : wolkeDelta}`
                          : undefined
                      }
                    >
                      {showBid ? (
                        <span className="sp-bid-inner">
                          <span>{bidVal}</span>
                          {wolkeDelta !== 0 && (
                            <span
                              className="sp-bid-delta"
                              aria-label={`Wolke ${wolkeDelta > 0 ? `plus ${wolkeDelta}` : wolkeDelta}`}
                            >
                              {wolkeDelta > 0 ? '↑' : '↓'}
                            </span>
                          )}
                        </span>
                      ) : (
                        ''
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}

        <div className="scorepad-hint-row">
          Tipp: Runde antippen zum Korrigieren · Namen oben antippen zum Umbenennen
        </div>
      </main>

      <footer className="bottom-bar">
        <div className="dealer-strip">
          <span className="dealer-strip__item">
            {state.phase === 'gameOver' ? (
              <>
                <strong>Partie beendet</strong> · {maxR} Runden gespielt
              </>
            ) : (
              <>
                <Star size={12} className="dealer-dot" fill="currentColor" />
                Geber: <strong>{state.playerNames[dealer]}</strong> · Start:{' '}
                <strong>{state.playerNames[firstBidder]}</strong>
              </>
            )}
          </span>
          <span className="dealer-strip__chips">
            {isSpecial && <span className="rule-chip rule-chip--special">9 ¾</span>}
            {state.forbidExactBidSum && <span className="rule-chip">Summe ≠ R</span>}
          </span>
        </div>

        {isSpecial && state.phase === 'scoring' ? (
          <div className="scorepad-cta-row">
            <button
              type="button"
              id="btn-wolke-adjust"
              className="wolke-cta-btn"
              aria-label="Ansage mit Wolke 9 dreiviertel anpassen"
              onClick={onOpenWolkeAdjust}
            >
              <Cloud size={17} />
              <span>9 ¾ (±1)</span>
            </button>
            <button
              type="button"
              id="btn-scorepad-cta"
              className={`cta-btn ${ctaClass}`}
              onClick={handleCtaClick}
            >
              {ctaLabel}
              <ArrowRight size={19} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            id="btn-scorepad-cta"
            className={`cta-btn ${ctaClass}`}
            onClick={handleCtaClick}
          >
            {ctaLabel}
            <ArrowRight size={19} />
          </button>
        )}
      </footer>
    </div>
  );
}
