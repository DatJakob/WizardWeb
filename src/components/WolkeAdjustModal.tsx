import { Cloud, Minus, Plus, X } from 'lucide-react';
import { getDealerForRound, type WizardGameState } from '../game/wizardGame';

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
  const dealer = getDealerForRound(state, round1Based);
  const bidSum = Array.from({ length: state.playerCount }, (_, p) => {
    const val = rd?.bid[p] ?? -1;
    return val >= 0 ? val : 0;
  }).reduce((acc, v) => acc + v, 0);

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
            WOLKE (9 ¾) · R{round1Based}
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
          <p className="wolke-hint">
            Ansage während der Runde um −1 oder +1 anpassen (Summe = {round1Based} ist dabei
            erlaubt).
          </p>

          <div className="wolke-list">
            {Array.from({ length: state.playerCount }, (_, p) => {
              const bidVal = rd?.bid[p] ?? 0;
              const delta = rd?.wolkeDelta[p] ?? 0;
              const originalBid = bidVal - delta;
              const isDealer = p === dealer;

              return (
                <div className="wolke-row" key={p}>
                  <div className="wolke-row__info">
                    <span className="wolke-row__name">
                      {state.playerNames[p]}
                      {isDealer ? ' *' : ''}
                    </span>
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
                      className="wolke-step-btn"
                      disabled={bidVal <= 0}
                      aria-label={`Ansage von ${state.playerNames[p]} um 1 verringern`}
                      onClick={() => onAdjustBid(p, -1)}
                    >
                      <Minus size={16} />
                      <span>1</span>
                    </button>
                    <button
                      type="button"
                      id={`btn-wolke-plus-${p}`}
                      className="wolke-step-btn wolke-step-btn--plus"
                      disabled={bidVal >= round1Based}
                      aria-label={`Ansage von ${state.playerNames[p]} um 1 erhöhen`}
                      onClick={() => onAdjustBid(p, 1)}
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
            <div className="wolke-sum-bar" id="wolke-sum-bar">
              <span>Ansagen-Summe</span>
              <strong>
                {bidSum} / {round1Based}
              </strong>
            </div>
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
