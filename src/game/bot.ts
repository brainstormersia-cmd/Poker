import { evaluateBestHand } from './evaluator';
import type { ClientActionPayload, ClientSnapshot, LegalActions } from './types';

function rand(): number {
  return Math.random();
}

function preflopScore(cardA: number, cardB: number, suited: boolean): number {
  const high = Math.max(cardA, cardB);
  const low = Math.min(cardA, cardB);
  if (high === low) {
    if (high >= 11) return 0.92;
    if (high >= 8) return 0.78;
    return 0.62;
  }
  let score = (high - 2) / 24 + (low - 2) / 36;
  if (suited) score += 0.1;
  if (high - low === 1) score += 0.08;
  if (high === 14 && low >= 10) score += 0.18;
  return Math.min(0.95, Math.max(0.15, score));
}

function chooseDiscardIds(snapshot: ClientSnapshot): string[] {
  const self = snapshot.players.find((p) => p.id === snapshot.selfPlayerId);
  if (!self?.visibleCards || self.visibleCards.length !== 5) return [];

  const cards = self.visibleCards;
  const evalHand = evaluateBestHand(cards);

  // Stand pat with straight or better
  if (evalHand.category >= 4) return [];

  // Count ranks
  const rankCounts = new Map<number, number>();
  for (const c of cards) {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
  }

  // Keep trips, two pair, or pair
  if (evalHand.category >= 1) {
    return cards.filter((c) => (rankCounts.get(c.rank) ?? 0) === 1).map((c) => c.id);
  }

  // Check 4-card flush draw
  const suitCounts = new Map<string, number>();
  for (const c of cards) suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  const flushSuit = Array.from(suitCounts.entries()).find(([, count]) => count === 4)?.[0];
  if (flushSuit) {
    return cards.filter((c) => c.suit !== flushSuit).map((c) => c.id);
  }

  // Otherwise keep top 2 high cards, discard 3
  const sorted = cards.slice().sort((a, b) => b.rank - a.rank);
  return sorted.slice(2).map((c) => c.id);
}

export function decideBotAction(snapshot: ClientSnapshot, actionId: string): ClientActionPayload | null {
  const legal: LegalActions | null = snapshot.legalActions;
  if (!legal) return null;

  const self = snapshot.players.find((p) => p.id === snapshot.selfPlayerId);
  if (!self || !self.visibleCards) return null;

  // Five Card Draw exchange
  if (legal.canDraw) {
    return {
      actionId,
      type: 'draw',
      discardCardIds: chooseDiscardIds(snapshot),
    };
  }

  const callAmt = legal.callAmount;
  const pot = Math.max(snapshot.totalPot, snapshot.config.bigBlind);
  const potOdds = callAmt / (pot + callAmt);

  let strength = 0.4;
  if (snapshot.config.variant === 'holdem' && snapshot.communityCards.length === 0 && self.visibleCards.length === 2) {
    strength = preflopScore(
      self.visibleCards[0].rank,
      self.visibleCards[1].rank,
      self.visibleCards[0].suit === self.visibleCards[1].suit
    );
  } else {
    const evalHand = evaluateBestHand([...self.visibleCards, ...snapshot.communityCards]);
    strength = Math.min(0.99, 0.25 + evalHand.category * 0.16 + ((evalHand.tiebreaker[0] ?? 2) / 14) * 0.14);
  }

  // Small randomness so bots feel natural & varied
  const jitter = (rand() - 0.5) * 0.18;
  const effective = Math.min(1, Math.max(0, strength + jitter));

  // Very strong hand: bet/raise or occasional all-in
  if (effective > 0.78 && (legal.canRaise || legal.canBet)) {
    const target = rand() > 0.65 ? legal.fullPotTo : legal.halfPotTo;
    const clamped = Math.max(legal.minBetOrRaiseTo, Math.min(legal.maxBetOrRaiseTo, target));
    if (clamped >= legal.allInTo && effective > 0.9 && rand() > 0.55) {
      return { actionId, type: 'allin' };
    }
    return {
      actionId,
      type: legal.canRaise ? 'raise' : 'bet',
      amount: clamped,
    };
  }

  // Good hand: bet moderate or call
  if (effective > 0.56) {
    if (legal.canCheck && rand() > 0.45 && legal.canBet) {
      const amt = Math.max(legal.minBetOrRaiseTo, Math.min(legal.maxBetOrRaiseTo, legal.halfPotTo));
      return { actionId, type: 'bet', amount: amt };
    }
    if (legal.canCall && potOdds <= 0.45) {
      return { actionId, type: 'call' };
    }
    if (legal.canCheck) return { actionId, type: 'check' };
  }

  // Weak/medium hand
  if (legal.canCheck) {
    // Occasional bluff
    if (legal.canBet && rand() > 0.86) {
      return { actionId, type: 'bet', amount: legal.minBetOrRaiseTo };
    }
    return { actionId, type: 'check' };
  }

  if (legal.canCall && (potOdds < effective * 0.65 || callAmt <= snapshot.config.bigBlind)) {
    return { actionId, type: 'call' };
  }

  if (legal.canFold) return { actionId, type: 'fold' };
  if (legal.canCall) return { actionId, type: 'call' };
  return { actionId, type: 'allin' };
}
