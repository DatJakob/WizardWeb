import { useState } from 'react';
import { ArrowRight, Cloud, Layers, X } from 'lucide-react';
import {
  MAX_NAME_LEN,
  MAX_PLAYERS,
  MIN_PLAYERS,
  isDefaultPlayerName,
  maxRoundsForPlayers,
  type GameVersion,
  type WizardGameState,
} from '../game/wizardGame';

interface SetupScreenProps {
  state: WizardGameState;
  onResume: () => void;
  onStartGame: (
    playerCount: number,
    forbidExactBidSum: boolean,
    names: string[],
    gameVersion: GameVersion,
  ) => void;
}

const PLAYER_COUNTS = Array.from(
  { length: MAX_PLAYERS - MIN_PLAYERS + 1 },
  (_, i) => MIN_PLAYERS + i,
);

export function SetupScreen({ state, onResume, onStartGame }: SetupScreenProps) {
  const [gameVersion, setGameVersion] = useState<GameVersion>(state.gameVersion);
  const [playerCount, setPlayerCount] = useState<number>(state.playerCount);
  const [forbidExactSum, setForbidExactSum] = useState<boolean>(state.forbidExactBidSum);
  const [names, setNames] = useState<string[]>(() => [...state.playerNames]);

  const totalRounds = maxRoundsForPlayers(playerCount);

  const handleNameChange = (idx: number, value: string) => {
    setNames((prev) => {
      const next = [...prev];
      next[idx] = value;
      return next;
    });
  };

  const handleSubmit = () => {
    onStartGame(playerCount, forbidExactSum, names, gameVersion);
  };

  return (
    <div className="screen" id="screen-setup">
      <header className="topbar">
        <div className="topbar-left">
          <h1 className="brand-mark">
            <img src="/favicon.svg" alt="" className="brand-icon" />
            WIZARD
          </h1>
          <span className="round-badge">Neues Spiel</span>
        </div>
        {state.gameActive && (
          <div className="topbar-right">
            <button
              type="button"
              id="btn-setup-resume"
              className="nav-btn nav-btn--slate"
              onClick={onResume}
            >
              Fortsetzen
              <ArrowRight size={14} />
            </button>
          </div>
        )}
      </header>

      <main className="scroll-content">
        <div className="setup-body">
          <p className="setup-intro">
            Digitaler Punkteblock für euren Wizard-Abend. Alle Spielstände bleiben lokal auf dem
            Gerät gespeichert.
          </p>

          <section aria-labelledby="setup-version-heading">
            <div className="section-heading">
              <h2 id="setup-version-heading" className="section-title">
                Version
              </h2>
            </div>
            <div className="version-grid" role="group" aria-label="Spielversion wählen">
              <button
                type="button"
                id="btn-version-standard"
                className={`version-card${gameVersion === 'standard' ? ' is-active' : ''}`}
                aria-pressed={gameVersion === 'standard'}
                onClick={() => setGameVersion('standard')}
              >
                <span className="version-card__head">
                  <Layers size={16} />
                  Standard
                </span>
                <span className="version-card__desc">Klassisch (60 Karten)</span>
              </button>
              <button
                type="button"
                id="btn-version-special"
                className={`version-card version-card--special${gameVersion === 'special' ? ' is-active' : ''}`}
                aria-pressed={gameVersion === 'special'}
                onClick={() => setGameVersion('special')}
              >
                <span className="version-card__head">
                  <Cloud size={16} />
                  Sonderversion
                </span>
                <span className="version-card__desc">Mit Wolke 9 ¾ &amp; Bombe</span>
              </button>
            </div>
          </section>

          <section aria-labelledby="setup-players-heading">
            <div className="section-heading">
              <h2 id="setup-players-heading" className="section-title">
                Spieleranzahl
              </h2>
              <span className="section-meta">{totalRounds} Runden</span>
            </div>
            <div className="player-count-grid" role="group" aria-label="Spieleranzahl wählen">
              {PLAYER_COUNTS.map((count) => {
                const active = count === playerCount;
                return (
                  <button
                    key={count}
                    type="button"
                    id={`btn-player-count-${count}`}
                    className={`count-card${active ? ' is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setPlayerCount(count)}
                  >
                    <span className="count-card__num">{count}</span>
                    <span className="count-card__rounds">{maxRoundsForPlayers(count)} Rd.</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="setup-names-heading">
            <div className="section-heading">
              <h2 id="setup-names-heading" className="section-title">
                Spielernamen
              </h2>
              <span className="section-meta">max. {MAX_NAME_LEN} Zeichen</span>
            </div>
            <div className="names-grid">
              {Array.from({ length: playerCount }, (_, idx) => {
                const value = names[idx] ?? '';
                return (
                  <div className="name-field" key={idx}>
                    <span className="name-field__index">{idx + 1}</span>
                    <input
                      id={`input-player-name-${idx}`}
                      className="name-field__input"
                      type="text"
                      maxLength={MAX_NAME_LEN}
                      enterKeyHint={idx === playerCount - 1 ? 'done' : 'next'}
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={`Sp ${idx + 1}`}
                      value={value}
                      aria-label={`Name für Spieler ${idx + 1}`}
                      onChange={(e) => handleNameChange(idx, e.target.value)}
                      onFocus={(e) => {
                        if (isDefaultPlayerName(idx, e.currentTarget.value)) {
                          e.currentTarget.select();
                        }
                      }}
                    />
                    {value.length > 0 && (
                      <button
                        type="button"
                        className="name-field__clear"
                        aria-label={`Name für Spieler ${idx + 1} löschen`}
                        onClick={() => handleNameChange(idx, '')}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="setup-rules-heading">
            <div className="section-heading">
              <h2 id="setup-rules-heading" className="section-title">
                Optionen
              </h2>
            </div>
            <button
              type="button"
              id="btn-setup-rule-toggle"
              className={`rule-card${forbidExactSum ? ' is-on' : ''}`}
              role="switch"
              aria-checked={forbidExactSum}
              onClick={() => setForbidExactSum((prev) => !prev)}
            >
              <span className="rule-card__text">
                <span className="rule-card__title">Hausregel: Summe ≠ Runde</span>
                <span className="rule-card__desc">
                  Letzter Ansager darf nicht genau aufgehen lassen.
                </span>
              </span>
              <span className={`toggle-pill${forbidExactSum ? ' is-on' : ''}`}>
                {forbidExactSum ? 'AN' : 'AUS'}
              </span>
            </button>
          </section>
        </div>
      </main>

      <footer className="bottom-bar">
        <button
          type="button"
          id="btn-start-game"
          className="cta-btn cta-btn--green"
          onClick={handleSubmit}
        >
          Spiel starten
          <ArrowRight size={19} />
        </button>
      </footer>
    </div>
  );
}
