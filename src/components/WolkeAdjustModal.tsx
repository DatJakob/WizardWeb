import { Cloud, Minus, Plus, X } from 'lucide-react';
import { type WizardGameState } from '../game/wizardGame';

interface WolkeAdjustModalProps {
  state: WizardGameState;
  round1Based: number;
  onAdjustBid: (playerIdx: number, delta: -1 | 1) => void;
  onClose: () => void;
}

export function WolkeAdjustModal({
  state,
  round1Based,
  onAdjustBid,
  onClose,
}: WolkeAdjustModalProps) {
  const rd = state.rounds[round1Based - 1];
  const activeWolkePlayer = Array.from(
    { length: state.playerCount },
    (_, idx) => rd?.wolkeDelta[idx] ?? 0,
  ).findIndex((d) => d !== 0);

  return (
    <div
      className="modal-backdrop"
      id="modal-wolke"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wolke-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="wolke-modal-title" className="modal-title wolke-modal-title">
            <Cloud size={17} />
            WOLKE (9 ¾)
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
          <div className="wolke-list">
            {Array.from({ length: state.playerCount }, (_, p) => {
              const bidVal = rd?.bid[p] ?? 0;
              const delta = rd?.wolkeDelta[p] ?? 0;
              const originalBid = bidVal - delta;
              const isMinusActive = delta === -1;
              const isPlusActive = delta === 1;
              const minusDisabled = !isMinusActive && (activeWolkePlayer !== -1 || bidVal <= 0);
              const plusDisabled =
                !isPlusActive && (activeWolkePlayer !== -1 || bidVal >= round1Based);

              return (
                <div className={`wolke-row${delta !== 0 ? ' is-active' : ''}`} key={p}>
                  <div className="wolke-row__info">
                    <span className="wolke-row__name">{state.playerNames[p]}</span>
                    <div className="wolke-row__meta">
                      <span className="wolke-row__current">
                        Ansage: <strong>{bidVal}</strong>
                      </span>
                      {delta !== 0 && (
                        <span className="wolke-badge">
                          {delta > 0 ? `+${delta}` : delta} (vorher {originalBid})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="wolke-stepper">
                    <button
                      type="button"
                      id={`btn-wolke-minus-${p}`}
                      className={`wolke-step-btn${isMinusActive ? ' is-active' : ''}`}
                      disabled={minusDisabled}
                      aria-pressed={isMinusActive}
                      aria-label={
                        isMinusActive
                          ? `Wolke −1 für ${state.playerNames[p]} rückgängig machen`
                          : `Ansage von ${state.playerNames[p]} um 1 verringern`
                      }
                      onClick={() => onAdjustBid(p, isMinusActive ? 1 : -1)}
                    >
                      <Minus size={16} />
                      <span>1</span>
                    </button>
                    <button
                      type="button"
                      id={`btn-wolke-plus-${p}`}
                      className={`wolke-step-btn wolke-step-btn--plus${isPlusActive ? ' is-active' : ''}`}
                      disabled={plusDisabled}
                      aria-pressed={isPlusActive}
                      aria-label={
                        isPlusActive
                          ? `Wolke +1 für ${state.playerNames[p]} rückgängig machen`
                          : `Ansage von ${state.playerNames[p]} um 1 erhöhen`
                      }
                      onClick={() => onAdjustBid(p, isPlusActive ? -1 : 1)}
                    >
                      <Plus size={16} />
                      <span>1</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="wolke-footer">
            <button
              type="button"
              id="btn-wolke-done"
              className="cta-btn cta-btn--gold"
              onClick={onClose}
            >
              Fertig
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
