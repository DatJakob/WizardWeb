import { ArrowLeft, PlusCircle, Trophy } from 'lucide-react';
import {
  computeStandings,
  getScoreHistory,
  type WizardGameState,
} from '../game/wizardGame';

interface RankingsScreenProps {
  state: WizardGameState;
  onBack: () => void;
  onNewGame: () => void;
}

const CHART_COLORS = [
  '#f59e0b', // Gold/Amber
  '#38bdf8', // Sky Blue
  '#4ade80', // Emerald Green
  '#fb7185', // Coral Rose
  '#facc15', // Warm Yellow
  '#2dd4bf', // Teal
];

function ScoreHistoryChart({ state }: { state: WizardGameState }) {
  const history = getScoreHistory(state);
  if (history.rounds.length < 3) {
    // Require at least 2 completed rounds (index 0 is start + 2 rounds)
    return null;
  }

  const width = 340;
  const height = 172;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 24;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  let minVal = 0;
  let maxVal = 0;
  for (const series of history.valuesByPlayer) {
    for (const v of series) {
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }
  }
  if (minVal === maxVal) {
    maxVal = minVal + 20;
  }
  const margin = Math.max(10, Math.round((maxVal - minVal) * 0.1));
  const yMin = minVal < 0 ? minVal - margin : 0;
  const yMax = maxVal + margin;
  const ySpan = Math.max(1, yMax - yMin);
  const xCount = history.rounds.length - 1;

  const toX = (idx: number) => padLeft + (idx / xCount) * innerW;
  const toY = (val: number) => padTop + innerH - ((val - yMin) / ySpan) * innerH;
  const zeroY = toY(0);

  return (
    <section className="chart-card" aria-label="Punkteverlauf">
      <h2 className="chart-title">Punkteverlauf</h2>
      <svg
        className="chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Liniendiagramm des Punkteverlaufs aller Spieler"
      >
        {/* Top / Zero / Bottom guide lines */}
        <line
          x1={padLeft}
          y1={padTop}
          x2={width - padRight}
          y2={padTop}
          stroke="#24324a"
          strokeWidth={1}
        />
        <line
          x1={padLeft}
          y1={zeroY}
          x2={width - padRight}
          y2={zeroY}
          stroke="#64748b"
          strokeDasharray="4 3"
          strokeWidth={1.2}
        />
        <line
          x1={padLeft}
          y1={padTop + innerH}
          x2={width - padRight}
          y2={padTop + innerH}
          stroke="#24324a"
          strokeWidth={1}
        />

        {/* Y axis labels */}
        <text x={padLeft - 6} y={padTop + 4} textAnchor="end" fontSize={10} fill="#94a3b8">
          {Math.round(yMax)}
        </text>
        <text x={padLeft - 6} y={zeroY + 3.5} textAnchor="end" fontSize={10} fill="#cbd5e1">
          0
        </text>
        {yMin < 0 && (
          <text
            x={padLeft - 6}
            y={padTop + innerH + 3}
            textAnchor="end"
            fontSize={10}
            fill="#94a3b8"
          >
            {Math.round(yMin)}
          </text>
        )}

        {/* X axis labels */}
        {history.rounds.map((rNum, idx) => {
          const showLabel =
            idx === 0 ||
            idx === xCount ||
            (xCount <= 6) ||
            (xCount <= 12 && idx % 2 === 0) ||
            idx % 5 === 0;
          if (!showLabel) return null;
          return (
            <text
              key={rNum}
              x={toX(idx)}
              y={height - 6}
              textAnchor="middle"
              fontSize={9.5}
              fill="#94a3b8"
            >
              {rNum === 0 ? 'S' : rNum}
            </text>
          );
        })}

        {/* Player lines */}
        {history.valuesByPlayer.map((series, p) => {
          const points = series.map((val, idx) => `${toX(idx).toFixed(1)},${toY(val).toFixed(1)}`).join(' ');
          const color = CHART_COLORS[p % CHART_COLORS.length];
          const lastVal = series[series.length - 1];
          return (
            <g key={p}>
              <polyline
                fill="none"
                stroke={color}
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
              <circle cx={toX(xCount)} cy={toY(lastVal)} r={3.2} fill={color} />
            </g>
          );
        })}
      </svg>

      <div className="chart-legend">
        {Array.from({ length: state.playerCount }, (_, p) => (
          <span className="chart-legend-item" key={p}>
            <span
              className="chart-legend-dot"
              style={{ backgroundColor: CHART_COLORS[p % CHART_COLORS.length] }}
            />
            {state.playerNames[p]}
          </span>
        ))}
      </div>
    </section>
  );
}

export function RankingsScreen({ state, onBack, onNewGame }: RankingsScreenProps) {
  const standings = computeStandings(state);
  const isGameOver = state.phase === 'gameOver';
  const totalPlayed = standings[0]?.roundsPlayed ?? 0;

  return (
    <div className="screen" id="screen-rankings">
      <header className="topbar">
        <div className="topbar-left">
          <button
            type="button"
            id="btn-rankings-back-top"
            className="icon-btn"
            aria-label="Zurück zum Punkteblock"
            onClick={onBack}
          >
            <ArrowLeft size={19} />
          </button>
          <h1 className="brand-mark">
            <Trophy size={18} />
            {isGameOver ? 'ENDERGEBNIS' : 'RANGLISTE'}
          </h1>
        </div>
        <div className="topbar-right">
          <span className="round-badge">{totalPlayed} Rd.</span>
        </div>
      </header>

      <main className="scroll-content">
        <div className="rankings-body">
          {totalPlayed === 0 && (
            <div className="empty-state">
              Noch keine Runde abgeschlossen. Sobald die erste Runde gewertet ist, erscheinen hier
              Platzierungen und Trefferquote.
            </div>
          )}

          <div className="rankings-list" aria-label="Spieler-Rangliste">
            {standings.map((st) => {
              const rankClass =
                st.rank === 1 ? 'is-r1' : st.rank === 2 ? 'is-r2' : st.rank === 3 ? 'is-r3' : '';
              const pct =
                st.roundsPlayed > 0 ? Math.round((st.hits / st.roundsPlayed) * 100) : null;
              const scoreText = st.score === 0 ? '0' : st.score > 0 ? `+${st.score}` : `${st.score}`;

              return (
                <div className={`rank-row ${rankClass}`} key={st.playerIdx}>
                  <span className="rank-pos">{st.rank}.</span>
                  <div className="rank-main">
                    <span className="rank-name">{state.playerNames[st.playerIdx]}</span>
                    <span className="rank-hits">
                      {st.hits}/{st.roundsPlayed} Treffer
                      {pct !== null ? ` (${pct}%)` : ''}
                    </span>
                  </div>
                  <span className={`rank-score${st.score < 0 ? ' is-neg' : ''}`}>{scoreText}</span>
                </div>
              );
            })}
          </div>

          <ScoreHistoryChart state={state} />
        </div>
      </main>

      <footer className="bottom-bar">
        <div className="cta-row">
          <button
            type="button"
            id="btn-rankings-back"
            className="secondary-btn"
            onClick={onBack}
          >
            <ArrowLeft size={17} />
            Block
          </button>
          <button
            type="button"
            id="btn-rankings-new-game"
            className="cta-btn cta-btn--gold"
            onClick={onNewGame}
          >
            <PlusCircle size={18} />
            Neues Spiel
          </button>
        </div>
      </footer>
    </div>
  );
}
