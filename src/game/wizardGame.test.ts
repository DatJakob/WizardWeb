import { describe, expect, it } from 'vitest';
import {
  MAX_NAME_LEN,
  MAX_PLAYERS,
  calculateRoundDelta,
  commitRoundBids,
  commitRoundTricks,
  computeDraftAnalysis,
  computeStandings,
  getCumulativeScore,
  getDealerForRound,
  getFirstBidderForRound,
  getScoreHistory,
  initDefaultGameState,
  isDefaultPlayerName,
  isNumberForbiddenForSelected,
  maxRoundsForPlayers,
  normalizePlayerName,
  sanitizeGameState,
  startNewGame,
  updatePlayerName,
} from './wizardGame';

describe('maxRoundsForPlayers', () => {
  it('computes 60 / playerCount and clamps to 3..6', () => {
    expect(maxRoundsForPlayers(1)).toBe(20);
    expect(maxRoundsForPlayers(3)).toBe(20);
    expect(maxRoundsForPlayers(4)).toBe(15);
    expect(maxRoundsForPlayers(5)).toBe(12);
    expect(maxRoundsForPlayers(6)).toBe(10);
    expect(maxRoundsForPlayers(9)).toBe(10);
  });
});

describe('calculateRoundDelta', () => {
  it('returns 0 when bid or tricks are unset', () => {
    expect(calculateRoundDelta(-1, 0)).toBe(0);
    expect(calculateRoundDelta(1, -1)).toBe(0);
  });

  it('awards 20 + 10 * tricks on exact match', () => {
    expect(calculateRoundDelta(0, 0)).toBe(20);
    expect(calculateRoundDelta(1, 1)).toBe(30);
    expect(calculateRoundDelta(5, 5)).toBe(70);
  });

  it('penalizes -10 per trick off on miss', () => {
    expect(calculateRoundDelta(2, 0)).toBe(-20);
    expect(calculateRoundDelta(0, 3)).toBe(-30);
    expect(calculateRoundDelta(4, 3)).toBe(-10);
  });
});

describe('dealer and first bidder rotation', () => {
  it('rotates clockwise across rounds respecting firstDealer', () => {
    const state = startNewGame(initDefaultGameState(), 4, false);
    expect(getDealerForRound(state, 1)).toBe(0);
    expect(getFirstBidderForRound(state, 1)).toBe(1);
    expect(getDealerForRound(state, 2)).toBe(1);
    expect(getFirstBidderForRound(state, 2)).toBe(2);
    expect(getDealerForRound(state, 4)).toBe(3);
    expect(getFirstBidderForRound(state, 4)).toBe(0);
    expect(getDealerForRound(state, 5)).toBe(0);

    const shifted = { ...state, firstDealer: 2 };
    expect(getDealerForRound(shifted, 1)).toBe(2);
    expect(getFirstBidderForRound(shifted, 1)).toBe(3);
    expect(getDealerForRound(shifted, 3)).toBe(0);
  });
});

describe('player names', () => {
  it('detects default names and normalizes edge inputs', () => {
    expect(isDefaultPlayerName(0, 'Sp 1')).toBe(true);
    expect(isDefaultPlayerName(0, 'Anna')).toBe(false);
    expect(normalizePlayerName(2, '   ')).toBe('Sp 3');
    expect(normalizePlayerName(1, '  Maximilian von Berg  ')).toBe(
      'Maximilian von Berg'.slice(0, MAX_NAME_LEN).trim(),
    );

    const updated = updatePlayerName(initDefaultGameState(), 0, 'Jakob');
    expect(updated.playerNames[0]).toBe('Jakob');
    expect(updated.playerNames[1]).toBe('Sp 2');
  });
});

describe('round progression and past-round editing', () => {
  it('advances bidding -> scoring -> next round -> gameOver cleanly', () => {
    let state = startNewGame(initDefaultGameState(), 6, true); // 10 rounds
    expect(state.gameActive).toBe(true);
    expect(state.currentRound).toBe(1);
    expect(state.phase).toBe('bidding');

    state = commitRoundBids(state, 1, [0, 0, 1, 0, 0, 1]);
    expect(state.phase).toBe('scoring');
    expect(state.rounds[0].bidsEntered).toBe(true);
    expect(state.rounds[0].completed).toBe(false);

    state = commitRoundTricks(state, 1, [0, 1, 0, 0, 0, 0]);
    expect(state.currentRound).toBe(2);
    expect(state.phase).toBe('bidding');
    expect(state.rounds[0].completed).toBe(true);
    expect(getCumulativeScore(state, 0, 1)).toBe(20);
    expect(getCumulativeScore(state, 1, 1)).toBe(-10);
    expect(getCumulativeScore(state, 2, 1)).toBe(-10);

    // Editing a past round's bids preserves completed & tricks and updates scores
    state = commitRoundBids(state, 1, [0, 1, 0, 0, 0, 0]);
    expect(state.currentRound).toBe(2);
    expect(state.phase).toBe('bidding');
    expect(state.rounds[0].completed).toBe(true);
    expect(getCumulativeScore(state, 1, 1)).toBe(30);
    expect(getCumulativeScore(state, 2, 1)).toBe(20);

    // Play through round 10 to trigger gameOver
    for (let r = 2; r <= 10; r++) {
      state = commitRoundBids(state, r, [0, 0, 0, 0, 0, 0]);
      state = commitRoundTricks(state, r, [r, 0, 0, 0, 0, 0]);
    }
    expect(state.phase).toBe('gameOver');
    expect(state.currentRound).toBe(10);

    const history = getScoreHistory(state);
    expect(history.rounds).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(history.valuesByPlayer).toHaveLength(6);
    expect(history.valuesByPlayer[0][10]).toBe(getCumulativeScore(state, 0, 10));
  });
});

describe('isNumberForbiddenForSelected (Summe != R)', () => {
  it('forbids the exact value that would make bids sum to round number for the last bidder', () => {
    const state = startNewGame(initDefaultGameState(), 4, true);
    // Round 3, players 0..2 bid [1, 1, 0] -> sumOthers = 2, player 3 is last unset -> 1 is forbidden
    const draft = [1, 1, 0, -1, -1, -1];
    expect(isNumberForbiddenForSelected(state, 3, 'bids', draft, 3, 1)).toBe(true);
    expect(isNumberForbiddenForSelected(state, 3, 'bids', draft, 3, 0)).toBe(false);
    expect(isNumberForbiddenForSelected(state, 3, 'bids', draft, 3, 2)).toBe(false);

    // When editing a player while everyone is set (unsetCount === 0)
    const fullDraft = [1, 1, 0, 2, -1, -1];
    expect(isNumberForbiddenForSelected(state, 3, 'bids', fullDraft, 3, 1)).toBe(true);
    expect(isNumberForbiddenForSelected(state, 3, 'bids', fullDraft, 0, 0)).toBe(true);

    // Not forbidden when more than 1 player is unset
    const earlyDraft = [1, -1, -1, -1, -1, -1];
    expect(isNumberForbiddenForSelected(state, 3, 'bids', earlyDraft, 1, 2)).toBe(false);

    // Not forbidden in tricks mode or when rule is off
    expect(isNumberForbiddenForSelected(state, 3, 'tricks', draft, 3, 1)).toBe(false);
    const ruleOff = { ...state, forbidExactBidSum: false };
    expect(isNumberForbiddenForSelected(ruleOff, 3, 'bids', draft, 3, 1)).toBe(false);
  });

  it('analyzes draft sums and remaining accurately', () => {
    const res = computeDraftAnalysis([1, 2, -1, 0, -1, -1], 4, 2);
    expect(res).toEqual({
      sum: 3,
      unsetCount: 1,
      lastUnsetIdx: 2,
      sumOthersForSelected: 3,
    });
  });
});

describe('computeStandings', () => {
  it('sorts by score desc, then hits desc, then playerIdx asc with shared ranks on exact ties', () => {
    let state = startNewGame(initDefaultGameState(), 4, false);
    // Round 1: p0=0/0 (+20,1h), p1=1/1 (+30,1h), p2=0/0 (+20,1h), p3=0/2 (-20,0h)
    state = commitRoundBids(state, 1, [0, 1, 0, 0]);
    state = commitRoundTricks(state, 1, [0, 1, 0, 2]);
    // Round 2: p0=1/0 (-10 -> 10,1h), p1=0/2 (-20 -> 10,1h), p2=0/1 (-10 -> 10,1h), p3=1/1 (+30 -> 10,1h)
    state = commitRoundBids(state, 2, [1, 0, 0, 1]);
    state = commitRoundTricks(state, 2, [0, 2, 1, 1]);
    // Round 3: p0=0/0 (+20 -> 30,2h), p1=1/1 (+30 -> 40,2h), p2=0/0 (+20 -> 30,2h), p3=2/2 (+40 -> 50,2h)
    // Now make p0 and p2 tie exactly (score 30, hits 2), p1 (40, 2h), p3 (50, 2h)
    state = commitRoundBids(state, 3, [0, 1, 0, 2]);
    state = commitRoundTricks(state, 3, [0, 1, 0, 2]);

    const standings = computeStandings(state);
    expect(standings.map((s) => ({ p: s.playerIdx, rank: s.rank, score: s.score, hits: s.hits }))).toEqual([
      { p: 3, rank: 1, score: 50, hits: 2 },
      { p: 1, rank: 2, score: 40, hits: 2 },
      { p: 0, rank: 3, score: 30, hits: 2 },
      { p: 2, rank: 3, score: 30, hits: 2 },
    ]);

    // Tie-break by hits when scores match (both score 30: p0 has 2 hits, p1 has 1 hit)
    let exactHitBreak = startNewGame(initDefaultGameState(), 3, false);
    exactHitBreak = commitRoundBids(exactHitBreak, 1, [0, 0, 0]);
    exactHitBreak = commitRoundTricks(exactHitBreak, 1, [0, 1, 0]); // p0=+20(1h), p1=-10(0h)
    exactHitBreak = commitRoundBids(exactHitBreak, 2, [0, 0, 0]);
    exactHitBreak = commitRoundTricks(exactHitBreak, 2, [0, 1, 0]); // p0=+40(2h), p1=-20(0h)
    exactHitBreak = commitRoundBids(exactHitBreak, 3, [1, 3, 0]);
    exactHitBreak = commitRoundTricks(exactHitBreak, 3, [0, 3, 0]); // p0=+30(2h), p1=+30(1h), p2=+60(3h)
    const hb = computeStandings(exactHitBreak);
    expect(hb[0]).toMatchObject({ playerIdx: 2, rank: 1, score: 60, hits: 3 });
    expect(hb[1]).toMatchObject({ playerIdx: 0, rank: 2, score: 30, hits: 2 });
    expect(hb[2]).toMatchObject({ playerIdx: 1, rank: 3, score: 30, hits: 1 });
  });
});

describe('sanitizeGameState', () => {
  it('falls back safely on corrupted or out-of-range inputs', () => {
    expect(sanitizeGameState(null)).toEqual(initDefaultGameState());
    expect(sanitizeGameState('broken')).toEqual(initDefaultGameState());

    const dirty = {
      playerCount: 99, // clamped to 4 (maxR = 15)
      playerNames: ['  Max  ', '', 123, 'Lena'],
      currentRound: 99, // clamped to 15
      phase: 'invalid', // falls back to bidding
      forbidExactBidSum: 1,
      firstDealer: 8, // resets to 0
      gameActive: true,
      rounds: [
        { bid: [0, 99, -5], tricks: [1, 0, -1], bidsEntered: true, completed: true },
      ],
    };

    const clean = sanitizeGameState(dirty);
    expect(clean.playerCount).toBe(4);
    expect(clean.currentRound).toBe(15);
    expect(clean.phase).toBe('bidding');
    expect(clean.forbidExactBidSum).toBe(true);
    expect(clean.firstDealer).toBe(0);
    expect(clean.playerNames[0]).toBe('Max');
    expect(clean.playerNames[1]).toBe('Sp 2');
    expect(clean.playerNames[2]).toBe('Sp 3');
    expect(clean.playerNames[3]).toBe('Lena');
    expect(clean.rounds[0].bid).toEqual([0, -1, -1, -1, -1, -1]);
    expect(clean.rounds[0].tricks).toEqual([1, 0, -1, -1, -1, -1]);
    expect(clean.rounds).toHaveLength(20);
    expect(clean.playerNames).toHaveLength(MAX_PLAYERS);
  });
});
