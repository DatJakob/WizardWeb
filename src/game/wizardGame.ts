export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
export const MAX_ROUNDS = 20;
export const MAX_NAME_LEN = 12;

export type RoundPhase = 'bidding' | 'scoring' | 'gameOver';

export type GameVersion = 'standard' | 'special';

export type EntryMode = 'bids' | 'tricks';

export interface RoundData {
  /** Predicted tricks per player (-1 = unset), fixed length MAX_PLAYERS */
  bid: number[];
  /** Actual tricks won per player (-1 = unset), fixed length MAX_PLAYERS */
  tricks: number[];
  /** Net Wolke (9 3/4) bid adjustment per player, fixed length MAX_PLAYERS */
  wolkeDelta: number[];
  /** True when the Bombe special card cancelled one trick in this round */
  bombPlayed: boolean;
  bidsEntered: boolean;
  completed: boolean;
}

export interface WizardGameState {
  playerCount: number;
  playerNames: string[];
  /** 1-based current round (1..maxRoundsForPlayers(playerCount)) */
  currentRound: number;
  phase: RoundPhase;
  gameVersion: GameVersion;
  forbidExactBidSum: boolean;
  firstDealer: number;
  gameActive: boolean;
  rounds: RoundData[];
}

export interface PlayerStanding {
  playerIdx: number;
  /** 1-based rank; ties on score and hits share the same rank */
  rank: number;
  score: number;
  hits: number;
  roundsPlayed: number;
}

export interface ScoreHistorySeries {
  rounds: number[];
  valuesByPlayer: number[][];
}

export interface DraftAnalysis {
  sum: number;
  unsetCount: number;
  lastUnsetIdx: number;
  sumOthersForSelected: number;
}

function createEmptyRound(): RoundData {
  return {
    bid: Array<number>(MAX_PLAYERS).fill(-1),
    tricks: Array<number>(MAX_PLAYERS).fill(-1),
    wolkeDelta: Array<number>(MAX_PLAYERS).fill(0),
    bombPlayed: false,
    bidsEntered: false,
    completed: false,
  };
}

function createDefaultNames(): string[] {
  return Array.from({ length: MAX_PLAYERS }, (_, i) => `Sp ${i + 1}`);
}

export function createEmptyRounds(): RoundData[] {
  return Array.from({ length: MAX_ROUNDS }, () => createEmptyRound());
}

export function initDefaultGameState(): WizardGameState {
  return {
    playerCount: 4,
    playerNames: createDefaultNames(),
    currentRound: 1,
    phase: 'bidding',
    gameVersion: 'standard',
    forbidExactBidSum: true,
    firstDealer: 0,
    gameActive: false,
    rounds: createEmptyRounds(),
  };
}

export function maxRoundsForPlayers(playerCount: number): number {
  const clamped = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, Math.trunc(playerCount)));
  return Math.floor(60 / clamped);
}

export function calculateRoundDelta(bid: number, tricks: number): number {
  if (bid < 0 || tricks < 0) {
    return 0;
  }
  if (bid === tricks) {
    return 20 + 10 * tricks;
  }
  return -10 * Math.abs(bid - tricks);
}

export function getCumulativeScore(
  state: WizardGameState,
  playerIdx: number,
  upToRound1Based: number,
): number {
  if (playerIdx < 0 || playerIdx >= MAX_PLAYERS || upToRound1Based <= 0) {
    return 0;
  }
  const maxR = maxRoundsForPlayers(state.playerCount);
  const limit = Math.min(upToRound1Based, maxR);
  let total = 0;
  for (let r = 0; r < limit; r++) {
    const rd = state.rounds[r];
    if (rd && rd.completed) {
      total += calculateRoundDelta(rd.bid[playerIdx], rd.tricks[playerIdx]);
    }
  }
  return total;
}

export function getScoreHistory(state: WizardGameState): ScoreHistorySeries {
  const maxR = maxRoundsForPlayers(state.playerCount);
  const rounds: number[] = [0];
  const valuesByPlayer: number[][] = Array.from({ length: state.playerCount }, () => [0]);
  const running = Array<number>(state.playerCount).fill(0);

  for (let r = 0; r < maxR; r++) {
    const rd = state.rounds[r];
    if (!rd || !rd.completed) {
      continue;
    }
    rounds.push(r + 1);
    for (let p = 0; p < state.playerCount; p++) {
      running[p] += calculateRoundDelta(rd.bid[p], rd.tricks[p]);
      valuesByPlayer[p].push(running[p]);
    }
  }

  return { rounds, valuesByPlayer };
}

export function getDealerForRound(state: WizardGameState, round1Based: number): number {
  if (state.playerCount <= 0 || round1Based <= 0) {
    return 0;
  }
  return (state.firstDealer + round1Based - 1) % state.playerCount;
}

export function getFirstBidderForRound(state: WizardGameState, round1Based: number): number {
  if (state.playerCount <= 0) {
    return 0;
  }
  return (getDealerForRound(state, round1Based) + 1) % state.playerCount;
}

export function isDefaultPlayerName(playerIdx: number, name: string): boolean {
  return name === `Sp ${playerIdx + 1}`;
}

export function normalizePlayerName(playerIdx: number, rawName: string): string {
  const trimmed = rawName.trim().slice(0, MAX_NAME_LEN).trim();
  if (trimmed.length === 0) {
    return `Sp ${playerIdx + 1}`;
  }
  return trimmed;
}

export function updatePlayerName(
  state: WizardGameState,
  playerIdx: number,
  rawName: string,
): WizardGameState {
  if (playerIdx < 0 || playerIdx >= MAX_PLAYERS) {
    return state;
  }
  const nextNames = [...state.playerNames];
  nextNames[playerIdx] = normalizePlayerName(playerIdx, rawName);
  return {
    ...state,
    playerNames: nextNames,
  };
}

export function getExpectedTrickSum(round1Based: number, bombPlayed: boolean): number {
  const base = Math.max(0, Math.trunc(round1Based));
  return bombPlayed ? Math.max(0, base - 1) : base;
}

export function startNewGame(
  state: WizardGameState,
  playerCount: number,
  forbidExactBidSum = true,
  playerNames?: string[],
  gameVersion?: GameVersion,
): WizardGameState {
  const clampedCount = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, Math.trunc(playerCount)));
  const names = createDefaultNames();
  const sourceNames = playerNames ?? state.playerNames;
  for (let p = 0; p < MAX_PLAYERS; p++) {
    names[p] = normalizePlayerName(p, sourceNames[p] ?? '');
  }
  return {
    playerCount: clampedCount,
    playerNames: names,
    currentRound: 1,
    phase: 'bidding',
    gameVersion: gameVersion ?? state.gameVersion,
    forbidExactBidSum,
    firstDealer: 0,
    gameActive: true,
    rounds: createEmptyRounds(),
  };
}

export function commitRoundBids(
  state: WizardGameState,
  round1Based: number,
  bids: number[],
): WizardGameState {
  const maxR = maxRoundsForPlayers(state.playerCount);
  if (round1Based < 1 || round1Based > maxR) {
    return state;
  }
  const idx = round1Based - 1;
  const nextRounds = state.rounds.map((rd, r) => {
    if (r !== idx) {
      return rd;
    }
    const nextBid = [...rd.bid];
    for (let p = 0; p < state.playerCount; p++) {
      nextBid[p] = bids[p] ?? -1;
    }
    return {
      ...rd,
      bid: nextBid,
      wolkeDelta: Array<number>(MAX_PLAYERS).fill(0),
      bidsEntered: true,
    };
  });

  const nextPhase: RoundPhase =
    round1Based === state.currentRound && state.phase === 'bidding' ? 'scoring' : state.phase;

  return {
    ...state,
    phase: nextPhase,
    rounds: nextRounds,
  };
}

/**
 * Adjusts a player's bid mid-round (e.g. Wolke 9 3/4 card: +1 or -1).
 * Intentionally does NOT block on forbidExactBidSum because mid-round shifts
 * may legally cause the total bid sum to equal the round number.
 */
export function adjustRoundBidByDelta(
  state: WizardGameState,
  round1Based: number,
  playerIdx: number,
  delta: -1 | 1,
): WizardGameState {
  const maxR = maxRoundsForPlayers(state.playerCount);
  if (round1Based < 1 || round1Based > maxR) {
    return state;
  }
  if (playerIdx < 0 || playerIdx >= state.playerCount) {
    return state;
  }
  const idx = round1Based - 1;
  const target = state.rounds[idx];
  if (!target || !target.bidsEntered) {
    return state;
  }
  const activeWolkePlayer = target.wolkeDelta.findIndex(
    (d, p) => p < state.playerCount && d !== 0,
  );
  if (activeWolkePlayer !== -1 && activeWolkePlayer !== playerIdx) {
    return state;
  }
  const existingDelta = target.wolkeDelta[playerIdx] ?? 0;
  const nextWolkeDelta = existingDelta + delta;
  if (Math.abs(nextWolkeDelta) > 1) {
    return state;
  }
  const currentBid = target.bid[playerIdx] ?? -1;
  if (currentBid < 0) {
    return state;
  }
  const nextBidVal = currentBid + delta;
  if (nextBidVal < 0 || nextBidVal > round1Based) {
    return state;
  }

  const nextRounds = state.rounds.map((rd, r) => {
    if (r !== idx) {
      return rd;
    }
    const nextBid = [...rd.bid];
    const nextWolke = [...rd.wolkeDelta];
    nextBid[playerIdx] = nextBidVal;
    nextWolke[playerIdx] = nextWolkeDelta;
    return {
      ...rd,
      bid: nextBid,
      wolkeDelta: nextWolke,
    };
  });

  return {
    ...state,
    rounds: nextRounds,
  };
}

export function commitRoundTricks(
  state: WizardGameState,
  round1Based: number,
  tricks: number[],
  bombPlayed?: boolean,
): WizardGameState {
  const maxR = maxRoundsForPlayers(state.playerCount);
  if (round1Based < 1 || round1Based > maxR) {
    return state;
  }
  const idx = round1Based - 1;
  const nextRounds = state.rounds.map((rd, r) => {
    if (r !== idx) {
      return rd;
    }
    const nextTricks = [...rd.tricks];
    for (let p = 0; p < state.playerCount; p++) {
      nextTricks[p] = tricks[p] ?? -1;
    }
    return {
      ...rd,
      tricks: nextTricks,
      bombPlayed: bombPlayed ?? rd.bombPlayed,
      completed: true,
    };
  });

  let nextRound = state.currentRound;
  let nextPhase = state.phase;
  if (round1Based === state.currentRound && state.phase !== 'gameOver') {
    if (state.currentRound < maxR) {
      nextRound = state.currentRound + 1;
      nextPhase = 'bidding';
    } else {
      nextPhase = 'gameOver';
    }
  }

  return {
    ...state,
    currentRound: nextRound,
    phase: nextPhase,
    rounds: nextRounds,
  };
}

export function computeDraftAnalysis(
  draft: number[],
  playerCount: number,
  selectedPlayer: number,
): DraftAnalysis {
  let sum = 0;
  let unsetCount = 0;
  let lastUnsetIdx = 0;
  let sumOthersForSelected = 0;

  for (let p = 0; p < playerCount; p++) {
    const val = draft[p] ?? -1;
    if (val < 0) {
      unsetCount++;
      lastUnsetIdx = p;
    } else {
      sum += val;
      if (p !== selectedPlayer) {
        sumOthersForSelected += val;
      }
    }
  }

  return { sum, unsetCount, lastUnsetIdx, sumOthersForSelected };
}

export function isNumberForbiddenForSelected(
  state: WizardGameState,
  round1Based: number,
  mode: EntryMode,
  draft: number[],
  selectedPlayer: number,
  value: number,
): boolean {
  if (mode !== 'bids' || !state.forbidExactBidSum) {
    return false;
  }
  const dealer = getDealerForRound(state, round1Based);
  if (selectedPlayer !== dealer) {
    return false;
  }
  let sumNonDealers = 0;
  for (let p = 0; p < state.playerCount; p++) {
    if (p === dealer) {
      continue;
    }
    const val = draft[p] ?? -1;
    if (val < 0) {
      return false;
    }
    sumNonDealers += val;
  }
  return sumNonDealers + value === round1Based;
}

export function computeStandings(state: WizardGameState): PlayerStanding[] {
  const maxR = maxRoundsForPlayers(state.playerCount);
  const count = state.playerCount;
  const list: PlayerStanding[] = [];

  for (let p = 0; p < count; p++) {
    let score = 0;
    let hits = 0;
    let roundsPlayed = 0;
    for (let r = 0; r < maxR; r++) {
      const rd = state.rounds[r];
      if (rd && rd.completed) {
        roundsPlayed++;
        score += calculateRoundDelta(rd.bid[p], rd.tricks[p]);
        if (rd.bid[p] === rd.tricks[p]) {
          hits++;
        }
      }
    }
    list.push({ playerIdx: p, rank: 1, score, hits, roundsPlayed });
  }

  list.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.hits !== a.hits) return b.hits - a.hits;
    return a.playerIdx - b.playerIdx;
  });

  for (let i = 0; i < list.length; i++) {
    if (i > 0 && list[i].score === list[i - 1].score && list[i].hits === list[i - 1].hits) {
      list[i].rank = list[i - 1].rank;
    } else {
      list[i].rank = i + 1;
    }
  }

  return list;
}

function isValidPhase(value: unknown): value is RoundPhase {
  return value === 'bidding' || value === 'scoring' || value === 'gameOver';
}

function sanitizeNumberArray(raw: unknown, maxVal: number): number[] {
  const out = Array<number>(MAX_PLAYERS).fill(-1);
  if (!Array.isArray(raw)) {
    return out;
  }
  for (let p = 0; p < MAX_PLAYERS; p++) {
    const val = raw[p];
    if (typeof val === 'number' && Number.isInteger(val) && val >= -1 && val <= maxVal) {
      out[p] = val;
    }
  }
  return out;
}

function sanitizeWolkeDeltaArray(raw: unknown, playerCount: number): number[] {
  const out = Array<number>(MAX_PLAYERS).fill(0);
  if (!Array.isArray(raw)) {
    return out;
  }
  let assigned = false;
  for (let p = 0; p < playerCount && p < MAX_PLAYERS; p++) {
    const val = raw[p];
    if (!assigned && (val === -1 || val === 1)) {
      out[p] = val;
      assigned = true;
    }
  }
  return out;
}

export function sanitizeGameState(raw: unknown): WizardGameState {
  const fallback = initDefaultGameState();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }
  const obj = raw as Partial<Record<keyof WizardGameState, unknown>>;

  const rawCount = typeof obj.playerCount === 'number' && Number.isFinite(obj.playerCount)
    ? Math.trunc(obj.playerCount)
    : 4;
  const playerCount = rawCount >= MIN_PLAYERS && rawCount <= MAX_PLAYERS ? rawCount : 4;
  const maxR = maxRoundsForPlayers(playerCount);

  const rawNames = Array.isArray(obj.playerNames) ? obj.playerNames : [];
  const playerNames = Array.from({ length: MAX_PLAYERS }, (_, p) => {
    const candidate = rawNames[p];
    return typeof candidate === 'string' ? normalizePlayerName(p, candidate) : `Sp ${p + 1}`;
  });

  const rawRound = typeof obj.currentRound === 'number' && Number.isFinite(obj.currentRound)
    ? Math.trunc(obj.currentRound)
    : 1;
  const currentRound = Math.min(maxR, Math.max(1, rawRound));

  const phase: RoundPhase = isValidPhase(obj.phase) ? obj.phase : 'bidding';
  const gameVersion: GameVersion = obj.gameVersion === 'special' ? 'special' : 'standard';
  const forbidExactBidSum = true;

  const rawDealer = typeof obj.firstDealer === 'number' && Number.isFinite(obj.firstDealer)
    ? Math.trunc(obj.firstDealer)
    : 0;
  const firstDealer = rawDealer >= 0 && rawDealer < playerCount ? rawDealer : 0;

  const gameActive = Boolean(obj.gameActive);

  const rawRounds = Array.isArray(obj.rounds) ? obj.rounds : [];
  const rounds: RoundData[] = Array.from({ length: MAX_ROUNDS }, (_, r) => {
    const item = rawRounds[r];
    if (!item || typeof item !== 'object') {
      return createEmptyRound();
    }
    const rd = item as Partial<Record<keyof RoundData, unknown>>;
    const maxVal = r + 1;
    return {
      bid: sanitizeNumberArray(rd.bid, maxVal),
      tricks: sanitizeNumberArray(rd.tricks, maxVal),
      wolkeDelta: sanitizeWolkeDeltaArray(rd.wolkeDelta, playerCount),
      bombPlayed: Boolean(rd.bombPlayed),
      bidsEntered: Boolean(rd.bidsEntered),
      completed: Boolean(rd.completed),
    };
  });

  return {
    playerCount,
    playerNames,
    currentRound,
    phase,
    gameVersion,
    forbidExactBidSum,
    firstDealer,
    gameActive,
    rounds,
  };
}
