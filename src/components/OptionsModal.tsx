import { useState } from 'react';
import { ChevronRight, Cloud, RotateCcw, Sun, X } from 'lucide-react';
import { getDealerForRound, type WizardGameState } from '../game/wizardGame';

interface OptionsModalProps {
  state: WizardGameState;
  keepAwake: boolean;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  onToggleGameVersion: () => void;
  onToggleRule: () => void;
  onCycleDealer: () => void;
  onToggleKeepAwake: () => void;
  onNewGame: () => void;
  onClose: () => void;
}

export function OptionsModal({
  state,
  keepAwake,
  wakeLockSupported,
  wakeLockActive,
  onToggleGameVersion,
  onToggleRule,
  onCycleDealer,
  onToggleKeepAwake,
  onNewGame,
  onClose,
}: OptionsModalProps) {
  const [resetArmed, setResetArmed] = useState(false);
  const currentDealer = getDealerForRound(state, state.currentRound);
  const isSpecial = state.gameVersion === 'special';

  const handleResetClick = () => {
    if (!resetArmed) {
      setResetArmed(true);
      return;
    }
    setResetArmed(false);
    onNewGame();
  };

  return (
    <div
      className="modal-backdrop"
      id="modal-options"
      role="dialog"
      aria-modal="true"
      aria-labelledby="options-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="options-modal-title" className="modal-title">
            Optionen
          </h2>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 30, height: 30 }}
            aria-label="Schließen"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <button
            type="button"
            id="btn-opt-version-toggle"
            className={`modal-row-btn${isSpecial ? ' modal-row-btn--special' : ''}`}
            role="switch"
            aria-checked={isSpecial}
            onClick={onToggleGameVersion}
          >
            <span className="modal-row-label">
              <span className="modal-row-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Cloud size={15} />
                Spielversion
              </span>
              <span className="modal-row-sub">
                {isSpecial
                  ? 'Sonderversion — Wolke 9 ¾ & Bombe aktiv'
                  : 'Standard — klassisches Wizard (60 Karten)'}
              </span>
            </span>
            <span className={`toggle-pill${isSpecial ? ' is-on' : ''}`}>
              {isSpecial ? '9 ¾' : 'STD'}
            </span>
          </button>

          <button
            type="button"
            id="btn-opt-rule-toggle"
            className="modal-row-btn"
            role="switch"
            aria-checked={state.forbidExactBidSum}
            onClick={onToggleRule}
          >
            <span className="modal-row-label">
              <span className="modal-row-title">Regel „Summe ≠ R“</span>
              <span className="modal-row-sub">Sperrt die verbotene letzte Ansage</span>
            </span>
            <span className={`toggle-pill${state.forbidExactBidSum ? ' is-on' : ''}`}>
              {state.forbidExactBidSum ? 'AN' : 'AUS'}
            </span>
          </button>

          <button
            type="button"
            id="btn-opt-dealer-cycle"
            className="modal-row-btn modal-row-btn--dealer"
            onClick={onCycleDealer}
          >
            <span className="modal-row-label">
              <span className="modal-row-title">Geber wechseln</span>
              <span className="modal-row-sub">
                Aktuell (R{state.currentRound}): {state.playerNames[currentDealer]}
              </span>
            </span>
            <ChevronRight size={18} color="#fbbf24" />
          </button>

          <button
            type="button"
            id="btn-opt-wake-lock"
            className="modal-row-btn"
            role="switch"
            aria-checked={keepAwake && wakeLockSupported}
            disabled={!wakeLockSupported}
            onClick={onToggleKeepAwake}
          >
            <span className="modal-row-label">
              <span className="modal-row-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Sun size={15} />
                Display wach halten
              </span>
              <span className="modal-row-sub">
                {!wakeLockSupported
                  ? 'Nicht unterstützt in diesem Browser'
                  : keepAwake
                    ? wakeLockActive
                      ? 'Aktiv — Display bleibt an'
                      : 'Wird beim nächsten Fokus aktiviert'
                    : 'Aus — normaler Standby'}
              </span>
            </span>
            <span
              className={`toggle-pill${keepAwake && wakeLockSupported ? ' is-on' : ''}`}
            >
              {!wakeLockSupported ? '—' : keepAwake ? 'AN' : 'AUS'}
            </span>
          </button>

          <div className="modal-actions">
            <button
              type="button"
              id="btn-opt-new-game"
              className={`modal-danger-btn${resetArmed ? ' is-armed' : ''}`}
              onClick={handleResetClick}
            >
              {resetArmed ? (
                'Wirklich neu?'
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <RotateCcw size={15} />
                  Neues Spiel
                </span>
              )}
            </button>
            <button
              type="button"
              id="btn-opt-close"
              className="modal-close-btn"
              onClick={onClose}
            >
              Schließen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
