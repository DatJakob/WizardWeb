import { describe, expect, it } from 'vitest';
import {
  MAX_NAME_LEN,
  MAX_PLAYERS,
  adjustRoundBidByDelta,
  calculateRoundDelta,
  commitRoundBids,
  commitRoundTricks,
  computeDraftAnalysis,
  computeStandings,
  getCumulativeScore,
  getDealerForRound,
  getExpectedTrickSum,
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
  it('forbids the exact value only for the dealer once all non-dealers have entered bids', () => {
    const state = startNewGame(initDefaultGameState(), 4, true);
    // Round 4, firstDealer = 0 -> dealer is player 3
    // Non-dealers 0..2 bid [1, 1, 0] -> sumNonDealers = 2, dealer (3) cannot bid 2
    const dealerLastUnset = [1, 1, 0, -1, -1, -1];
    expect(isNumberForbiddenForSelected(state, 4, 'bids', dealerLastUnset, 3, 2)).toBe(true);
    expect(isNumberForbiddenForSelected(state, 4, 'bids', dealerLastUnset, 3, 0)).toBe(false);
    expect(isNumberForbiddenForSelected(state, 4, 'bids', dealerLastUnset, 3, 1)).toBe(false);

    // Non-dealers are NEVER forbidden, even when unsetCount === 0 or unsetCount === 1
    const fullDraft = [1, 1, 0, 1, -1, -1];
    expect(isNumberForbiddenForSelected(state, 4, 'bids', fullDraft, 3, 2)).toBe(true);
    expect(isNumberForbiddenForSelected(state, 4, 'bids', fullDraft, 0, 2)).toBe(false);
    expect(isNumberForbiddenForSelected(state, 4, 'bids', fullDraft, 1, 2)).toBe(false);
    expect(isNumberForbiddenForSelected(state, 4, 'bids', fullDraft, 2, 1)).toBe(false);

    // Non-dealer is the last unset player while dealer already has a bid -> non-dealer still NOT forbidden
    const nonDealerLastUnset = [1, 1, -1, 1, -1, -1];
    expect(isNumberForbiddenForSelected(state, 4, 'bids', nonDealerLastUnset, 2, 1)).toBe(false);
    expect(isNumberForbiddenForSelected(state, 4, 'bids', nonDealerLastUnset, 2, 0)).toBe(false);

    // Dealer is NOT forbidden while any non-dealer is still unset
    const nonDealerStillUnset = [1, -1, 0, -1, -1, -1];
    expect(isNumberForbiddenForSelected(state, 4, 'bids', nonDealerStillUnset, 3, 3)).toBe(false);

    // Round 1, dealer is player 0
    const r1NonDealersDone = [-1, 0, 0, 0, -1, -1];
    expect(isNumberForbiddenForSelected(state, 1, 'bids', r1NonDealersDone, 0, 1)).toBe(true);
    expect(isNumberForbiddenForSelected(state, 1, 'bids', r1NonDealersDone, 0, 0)).toBe(false);
    expect(isNumberForbiddenForSelected(state, 1, 'bids', r1NonDealersDone, 1, 1)).toBe(false);

    // Nothing forbidden when sumNonDealers > round1Based
    const overBidDraft = [2, 2, 1, -1, -1, -1];
    for (let v = 0; v <= 4; v++) {
      expect(isNumberForbiddenForSelected(state, 4, 'bids', overBidDraft, 3, v)).toBe(false);
    }

    // Not forbidden in tricks mode or when rule is off
    expect(isNumberForbiddenForSelected(state, 4, 'tricks', dealerLastUnset, 3, 2)).toBe(false);
    const ruleOff = { ...state, forbidExactBidSum: false };
    expect(isNumberForbiddenForSelected(ruleOff, 4, 'bids', dealerLastUnset, 3, 2)).toBe(false);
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
    expect(clean.gameVersion).toBe('standard');
    expect(clean.forbidExactBidSum).toBe(true);
    expect(clean.firstDealer).toBe(0);
    expect(clean.playerNames[0]).toBe('Max');
    expect(clean.playerNames[1]).toBe('Sp 2');
    expect(clean.playerNames[2]).toBe('Sp 3');
    expect(clean.playerNames[3]).toBe('Lena');
    expect(clean.rounds[0].bid).toEqual([0, -1, -1, -1, -1, -1]);
    expect(clean.rounds[0].tricks).toEqual([1, 0, -1, -1, -1, -1]);
    expect(clean.rounds[0].wolkeDelta).toEqual([0, 0, 0, 0, 0, 0]);
    expect(clean.rounds[0].bombPlayed).toBe(false);
    expect(clean.rounds).toHaveLength(20);
    expect(clean.playerNames).toHaveLength(MAX_PLAYERS);
  });

  it('defaults forbidExactBidSum to true in initDefaultGameState', () => {
    expect(initDefaultGameState().forbidExactBidSum).toBe(true);
  });

  it('preserves valid Sonderversion fields, clamps wolkeDelta to [-1, 1], and keeps at most one player', () => {
    const clean = sanitizeGameState({
      playerCount: 4,
      gameVersion: 'special',
      forbidExactBidSum: false,
      rounds: [
        {
          bid: [1, 0, 1, 0],
          tricks: [0, 0, 0, 0],
          wolkeDelta: [1, -99, -1, 0, 0, 0],
          bombPlayed: true,
          bidsEntered: true,
          completed: false,
        },
        {
          bid: [1, 0, 1, 0],
          tricks: [0, 0, 0, 0],
          wolkeDelta: [2, -1, 1, 0, 0, 0],
          bombPlayed: false,
          bidsEntered: true,
          completed: false,
        },
      ],
    });
    expect(clean.gameVersion).toBe('special');
    expect(clean.forbidExactBidSum).toBe(true);
    expect(clean.rounds[0].wolkeDelta).toEqual([1, 0, 0, 0, 0, 0]);
    expect(clean.rounds[0].bombPlayed).toBe(true);
    expect(clean.rounds[1].wolkeDelta).toEqual([0, -1, 0, 0, 0, 0]);
  });
});

describe('Sonderversion (Wolke 9 3/4 & Bombe)', () => {
  it('computes expected trick sum respecting bombPlayed', () => {
    expect(getExpectedTrickSum(1, false)).toBe(1);
    expect(getExpectedTrickSum(1, true)).toBe(0);
    expect(getExpectedTrickSum(5, false)).toBe(5);
    expect(getExpectedTrickSum(5, true)).toBe(4);
    expect(getExpectedTrickSum(0, true)).toBe(0);
  });

  it('allows only one Wolke (±1) adjustment per round, supports undo, allows sum == R, and tracks score', () => {
    let state = startNewGame(initDefaultGameState(), 4, true, undefined, 'special');
    expect(state.gameVersion).toBe('special');

    // No-op before bids are entered
    const beforeBids = adjustRoundBidByDelta(state, 2, 0, 1);
    expect(beforeBids).toBe(state);

    // Round 2 bids sum to 1 (rule Summe != 2 satisfied)
    state = commitRoundBids(state, 2, [0, 0, 1, 0]);
    expect(state.rounds[1].wolkeDelta).toEqual([0, 0, 0, 0, 0, 0]);

    // Wolke +1 on player 1 -> bid sum becomes 2 == R (allowed even though forbidExactBidSum is true)
    state = adjustRoundBidByDelta(state, 2, 1, 1);
    expect(state.rounds[1].bid[1]).toBe(1);
    expect(state.rounds[1].wolkeDelta[1]).toBe(1);

    // Cannot stack +2 on player 1
    const stacked = adjustRoundBidByDelta(state, 2, 1, 1);
    expect(stacked.rounds[1].bid[1]).toBe(1);
    expect(stacked.rounds[1].wolkeDelta[1]).toBe(1);

    // Cannot adjust another player while player 1 has an active Wolke delta
    const secondPlayerBlocked = adjustRoundBidByDelta(state, 2, 2, -1);
    expect(secondPlayerBlocked.rounds[1].bid[2]).toBe(1);
    expect(secondPlayerBlocked.rounds[1].wolkeDelta[2]).toBe(0);

    // Undo player 1 back to 0 unlocks all players again
    state = adjustRoundBidByDelta(state, 2, 1, -1);
    expect(state.rounds[1].bid[1]).toBe(0);
    expect(state.rounds[1].wolkeDelta[1]).toBe(0);

    // Lower clamp at 0 still blocks -1 on a 0-bid player
    const lowerClamped = adjustRoundBidByDelta(state, 2, 0, -1);
    expect(lowerClamped.rounds[1].bid[0]).toBe(0);
    expect(lowerClamped.rounds[1].wolkeDelta[0]).toBe(0);

    // Now player 2 -1 succeeds
    state = adjustRoundBidByDelta(state, 2, 2, -1);
    expect(state.rounds[1].bid[2]).toBe(0);
    expect(state.rounds[1].wolkeDelta[2]).toBe(-1);

    // Undo player 2, commit tricks with bombPlayed = true (total tricks 1 instead of 2)
    state = adjustRoundBidByDelta(state, 2, 2, 1);
    expect(state.rounds[1].bid[2]).toBe(1);
    expect(state.rounds[1].wolkeDelta[2]).toBe(0);
    state = commitRoundTricks(state, 2, [0, 1, 0, 0], true);
    expect(state.rounds[1].bombPlayed).toBe(true);
    expect(getCumulativeScore(state, 1, 2)).toBe(-10); // bid 0, tricks 1 -> -10

    // Retroactive Wolke +1 on completed round immediately recalculates cumulative score
    state = adjustRoundBidByDelta(state, 2, 1, 1);
    expect(state.rounds[1].bid[1]).toBe(1);
    expect(state.rounds[1].wolkeDelta[1]).toBe(1);
    expect(getCumulativeScore(state, 1, 2)).toBe(30); // bid 1, tricks 1 -> +30

    // Retroactive undo returns score back to -10
    state = adjustRoundBidByDelta(state, 2, 1, -1);
    expect(state.rounds[1].bid[1]).toBe(0);
    expect(state.rounds[1].wolkeDelta[1]).toBe(0);
    expect(getCumulativeScore(state, 1, 2)).toBe(-10);

    // Full bid overwrite resets wolkeDelta
    state = adjustRoundBidByDelta(state, 2, 1, 1);
    state = commitRoundBids(state, 2, [0, 1, 0, 0]);
    expect(state.rounds[1].wolkeDelta).toEqual([0, 0, 0, 0, 0, 0]);
  });
});
