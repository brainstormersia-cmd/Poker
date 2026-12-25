import test from 'node:test';
import assert from 'node:assert/strict';
import { cardFromId, createDeck, shuffleDeck } from './cards';
import { evaluateBestHand, evaluateFiveCards } from './evaluator';
import {
  addBot,
  addPlayer,
  advanceStreetOrRunout,
  applyPlayerAction,
  buildSnapshot,
  createRoomState,
  getLegalActions,
  handleTurnTimeout,
  startHand,
} from './engine';
import { buildPots } from './pots';

test('CSPRNG Fisher-Yates shuffle produces 52 unique cards', () => {
  const deck = createDeck();
  const shuffled = shuffleDeck(deck);
  assert.equal(shuffled.length, 52);
  const ids = new Set(shuffled.map((c) => c.id));
  assert.equal(ids.size, 52);
});

test('hand evaluator accurately classifies all rankings including wheel straight', () => {
  const royal = evaluateFiveCards(['AS', 'KS', 'QS', 'JS', 'TS'].map(cardFromId));
  assert.equal(royal.category, 9);
  assert.equal(royal.nameIt, 'Scala Reale');

  const sf = evaluateFiveCards(['9H', '8H', '7H', '6H', '5H'].map(cardFromId));
  assert.equal(sf.category, 8);

  const quads = evaluateFiveCards(['AD', 'AC', 'AH', 'AS', '2C'].map(cardFromId));
  assert.equal(quads.category, 7);
  assert.equal(quads.nameIt, 'Poker');

  const full = evaluateFiveCards(['KD', 'KC', 'KH', '5S', '5D'].map(cardFromId));
  assert.equal(full.category, 6);
  assert.equal(full.nameIt, 'Full');

  const flush = evaluateFiveCards(['2D', '5D', '9D', 'JD', 'AD'].map(cardFromId));
  assert.equal(flush.category, 5);

  const wheel = evaluateFiveCards(['AS', '2H', '3C', '4D', '5S'].map(cardFromId));
  assert.equal(wheel.category, 4);
  assert.equal(wheel.tiebreaker[0], 5);

  const trips = evaluateFiveCards(['7S', '7H', '7C', 'KD', '2S'].map(cardFromId));
  assert.equal(trips.category, 3);

  const twoPair = evaluateFiveCards(['QS', 'QH', '4C', '4D', 'AS'].map(cardFromId));
  assert.equal(twoPair.category, 2);

  const pair = evaluateFiveCards(['JC', 'JD', '9S', '5H', '2C'].map(cardFromId));
  assert.equal(pair.category, 1);

  const high = evaluateFiveCards(['AS', 'JH', '9D', '6C', '3S'].map(cardFromId));
  assert.equal(high.category, 0);

  // 7-card best hand picks royal flush over flush
  const seven = evaluateBestHand(['AS', 'KS', 'QS', 'JS', 'TS', '2S', '3H'].map(cardFromId));
  assert.equal(seven.category, 9);
});

test('side pots and split pots conserve exact chips across staggered all-ins', () => {
  const room = createRoomState('1234', { startingChips: 1000, smallBlind: 25, bigBlind: 50 });
  const a = addPlayer(room, { name: 'A', avatarId: 'marco' }).player!;
  const b = addPlayer(room, { name: 'B', avatarId: 'giulia' }).player!;
  const c = addPlayer(room, { name: 'C', avatarId: 'luca' }).player!;
  a.totalCommitted = 100;
  a.allIn = true;
  a.stack = 0;
  b.totalCommitted = 400;
  b.allIn = true;
  b.stack = 0;
  c.totalCommitted = 400;
  c.stack = 600;

  const pots = buildPots([a, b, c]);
  assert.equal(pots.length, 2);
  assert.equal(pots[0].amount, 300);
  assert.deepEqual(pots[0].eligiblePlayerIds.sort(), [a.id, b.id, c.id].sort());
  assert.equal(pots[1].amount, 600);
  assert.deepEqual(pots[1].eligiblePlayerIds.sort(), [b.id, c.id].sort());
  assert.equal(pots[0].amount + pots[1].amount, 900);
});

test('Texas Hold\'em heads-up assigns Dealer as SB acting first preflop and hides hole cards on TV', () => {
  const room = createRoomState('4826', { variant: 'holdem', startingChips: 2000, smallBlind: 25, bigBlind: 50 });
  const p1 = addPlayer(room, { name: 'Marco', avatarId: 'marco' }).player!;
  const p2 = addPlayer(room, { name: 'Giulia', avatarId: 'giulia' }).player!;

  const res = startHand(room);
  assert.equal(res.error, undefined);
  assert.equal(room.sbPlayerId, p1.id);
  assert.equal(room.bbPlayerId, p2.id);
  assert.equal(room.activePlayerId, p1.id); // Heads-up: SB acts first preflop

  // Privacy check: TV snapshot hides ALL hole cards
  const tvSnap = buildSnapshot(room, 'tv', null);
  for (const pv of tvSnap.players) {
    assert.equal(pv.visibleCards, null);
    assert.equal(pv.cardCount, 2);
  }

  // Player 1 sees only own cards
  const p1Snap = buildSnapshot(room, 'player', p1.id);
  assert.equal(p1Snap.players.find((p) => p.id === p1.id)?.visibleCards?.length, 2);
  assert.equal(p1Snap.players.find((p) => p.id === p2.id)?.visibleCards, null);

  // Check duplicate cards across deck + players
  const seen = new Set([...p1.holeCards, ...p2.holeCards, ...room.deck].map((c) => c.id));
  assert.equal(seen.size, 52);

  // Minimum raise preflop must be >= 100 (BB 50 + raise 50)
  const legal = getLegalActions(room, p1.id)!;
  assert.equal(legal.callAmount, 25);
  assert.equal(legal.minBetOrRaiseTo, 100);
  const badRaise = applyPlayerAction(room, p1.id, { actionId: 'bad', type: 'raise', amount: 75 });
  assert.ok(badRaise.error);
});

test('Full Texas Hold\'em hand conserves total chips through showdown', () => {
  const room = createRoomState('9001', { variant: 'holdem', startingChips: 1500, smallBlind: 25, bigBlind: 50 });
  const p1 = addPlayer(room, { name: 'Marco', avatarId: 'marco' }).player!;
  const p2 = addPlayer(room, { name: 'Giulia', avatarId: 'giulia' }).player!;
  const p3 = addPlayer(room, { name: 'Luca', avatarId: 'luca' }).player!;

  startHand(room);
  const initialTotal = 4500;
  let guard = 0;

  while (room.phase !== 'showdown' && guard < 40) {
    guard++;
    const actor = room.activePlayerId!;
    const legal = getLegalActions(room, actor)!;
    if (legal.canCheck) {
      applyPlayerAction(room, actor, { actionId: `a${guard}`, type: 'check' });
    } else if (legal.canCall) {
      applyPlayerAction(room, actor, { actionId: `a${guard}`, type: 'call' });
    } else {
      applyPlayerAction(room, actor, { actionId: `a${guard}`, type: 'fold' });
    }
    const currentSum = room.players.reduce((s, p) => s + p.stack + p.totalCommitted, 0);
    assert.equal(currentSum, initialTotal);
  }

  assert.equal(room.phase, 'showdown');
  assert.ok(room.showdown);
  const finalTotal = p1.stack + p2.stack + p3.stack;
  assert.equal(finalTotal, initialTotal);
});

test('Full Five Card Draw hand supports discard/exchange and deck reshuffle safety', () => {
  const room = createRoomState('7777', {
    variant: 'draw',
    startingChips: 3000,
    smallBlind: 25,
    bigBlind: 50,
    ante: 25,
  });
  for (let i = 0; i < 6; i++) addBot(room);
  const initialTotal = room.players.reduce((s, p) => s + p.stack, 0);

  startHand(room);
  assert.equal(room.phase, 'draw_bet1');

  // Round 1: everyone checks
  for (let i = 0; i < 6; i++) {
    const actor = room.activePlayerId!;
    applyPlayerAction(room, actor, { actionId: `b1_${i}`, type: 'check' });
  }
  assert.equal(room.phase, 'draw_exchange');

  // Exchange phase: every player discards 5 cards (30 replacements from 22 remaining cards -> forces safe reshuffle!)
  for (let i = 0; i < 6; i++) {
    const actorId = room.activePlayerId!;
    const player = room.players.find((p) => p.id === actorId)!;
    const discardIds = player.holeCards.map((c) => c.id);
    const res = applyPlayerAction(room, actorId, {
      actionId: `dr_${i}`,
      type: 'draw',
      discardCardIds: discardIds,
    });
    assert.equal(res.error, undefined);
    assert.equal(player.holeCards.length, 5);
  }

  assert.ok(room.deckReshuffledCount >= 1);
  assert.equal(room.phase, 'draw_bet2');

  // No duplicate live cards across all 6 players!
  const liveCards = room.players.flatMap((p) => p.holeCards.map((c) => c.id));
  assert.equal(liveCards.length, 30);
  assert.equal(new Set(liveCards).size, 30);

  // Round 2: everyone checks to showdown
  for (let i = 0; i < 6; i++) {
    const actor = room.activePlayerId!;
    applyPlayerAction(room, actor, { actionId: `b2_${i}`, type: 'check' });
  }

  assert.equal(room.phase, 'showdown');
  const finalTotal = room.players.reduce((s, p) => s + p.stack, 0);
  assert.equal(finalTotal, initialTotal);
});

test('Timeout auto-checks when possible and folds when facing a bet', () => {
  const room = createRoomState('2222', { variant: 'holdem', startingChips: 1000, smallBlind: 25, bigBlind: 50 });
  const p1 = addPlayer(room, { name: 'A', avatarId: 'marco' }).player!;
  const p2 = addPlayer(room, { name: 'B', avatarId: 'giulia' }).player!;
  startHand(room);
  // Facing BB, timeout should fold p1
  handleTurnTimeout(room);
  assert.equal(p1.folded, true);
  assert.equal(room.phase, 'showdown');
  assert.equal(p2.stack, 1025);
});

test('All-in runout advances streets to showdown with chip conservation', () => {
  const room = createRoomState('5555', { variant: 'holdem', startingChips: 1000, smallBlind: 25, bigBlind: 50 });
  const p1 = addPlayer(room, { name: 'A', avatarId: 'marco' }).player!;
  const p2 = addPlayer(room, { name: 'B', avatarId: 'giulia' }).player!;
  startHand(room);

  applyPlayerAction(room, p1.id, { actionId: 'ai1', type: 'allin' });
  const r2 = applyPlayerAction(room, p2.id, { actionId: 'ai2', type: 'call' });
  assert.equal(r2.needsRunoutStep, true);
  assert.equal(room.allInRunout, true);
  assert.equal(room.communityCards.length, 3);

  advanceStreetOrRunout(room); // turn
  assert.equal(room.communityCards.length, 4);
  advanceStreetOrRunout(room); // river
  assert.equal(room.communityCards.length, 5);
  advanceStreetOrRunout(room); // showdown
  assert.equal(room.phase, 'showdown');
  assert.equal(p1.stack + p2.stack, 2000);
});
