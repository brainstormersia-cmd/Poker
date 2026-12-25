import { RANK_NAME_IT, RANK_PLURAL_IT, SUIT_NAME_IT } from './cards';
import type { Card, HandEvaluation, Rank } from './types';

function sortDesc(cards: Card[]): Card[] {
  return cards.slice().sort((a, b) => b.rank - a.rank);
}

function getStraightHigh(ranksDescUnique: number[]): number {
  if (ranksDescUnique.length < 5) return 0;
  // Standard straight check
  for (let i = 0; i <= ranksDescUnique.length - 5; i++) {
    if (
      ranksDescUnique[i] - ranksDescUnique[i + 4] === 4 &&
      ranksDescUnique[i + 1] === ranksDescUnique[i] - 1 &&
      ranksDescUnique[i + 2] === ranksDescUnique[i] - 2 &&
      ranksDescUnique[i + 3] === ranksDescUnique[i] - 3
    ) {
      return ranksDescUnique[i];
    }
  }
  // Wheel straight A-2-3-4-5
  if (
    ranksDescUnique.includes(14) &&
    ranksDescUnique.includes(5) &&
    ranksDescUnique.includes(4) &&
    ranksDescUnique.includes(3) &&
    ranksDescUnique.includes(2)
  ) {
    return 5;
  }
  return 0;
}

export function compareVectors(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}

export function compareEvaluations(a: HandEvaluation, b: HandEvaluation): number {
  if (a.category !== b.category) return a.category - b.category;
  return compareVectors(a.tiebreaker, b.tiebreaker);
}

export function evaluateFiveCards(cards: Card[]): HandEvaluation {
  if (cards.length !== 5) {
    throw new Error(`evaluateFiveCards expects 5 cards, got ${cards.length}`);
  }
  const sorted = sortDesc(cards);
  const suits = new Set(sorted.map((c) => c.suit));
  const isFlush = suits.size === 1;

  const counts = new Map<number, number>();
  for (const c of sorted) {
    counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  }

  const uniqueRanks = Array.from(counts.keys()).sort((a, b) => b - a);
  const straightHigh = getStraightHigh(uniqueRanks);
  const isStraight = straightHigh > 0;

  // Group by (count desc, rank desc)
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  const suitName = SUIT_NAME_IT[sorted[0].suit];

  // Royal Flush / Straight Flush
  if (isFlush && isStraight) {
    const bestFive =
      straightHigh === 5
        ? sortDesc(sorted.filter((c) => c.rank !== 14)).concat(sorted.filter((c) => c.rank === 14))
        : sorted;
    if (straightHigh === 14) {
      return {
        category: 9,
        tiebreaker: [14],
        bestFive,
        nameIt: 'Scala Reale',
        detailIt: `Scala Reale a ${suitName}`,
        explanationIt: `Cinque carte consecutive dal Dieci all'Asso dello stesso seme (${suitName}): la combinazione più alta del poker.`,
      };
    }
    return {
      category: 8,
      tiebreaker: [straightHigh],
      bestFive,
      nameIt: 'Scala Colore',
      detailIt: `Scala Colore al ${RANK_NAME_IT[straightHigh as Rank]} di ${suitName}`,
      explanationIt: `Cinque carte consecutive dello stesso seme (${suitName}).`,
    };
  }

  // Four of a Kind
  if (groups[0][1] === 4) {
    const quadRank = groups[0][0] as Rank;
    const kicker = groups[1][0] as Rank;
    const ordered = sorted.filter((c) => c.rank === quadRank).concat(sorted.filter((c) => c.rank === kicker));
    return {
      category: 7,
      tiebreaker: [quadRank, kicker],
      bestFive: ordered,
      nameIt: 'Poker',
      detailIt: `Poker di ${RANK_PLURAL_IT[quadRank]}`,
      explanationIt: `Quattro carte dello stesso valore (${RANK_PLURAL_IT[quadRank]}) con kicker ${RANK_NAME_IT[kicker]}.`,
    };
  }

  // Full House
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    const tripRank = groups[0][0] as Rank;
    const pairRank = groups[1][0] as Rank;
    const ordered = sorted.filter((c) => c.rank === tripRank).concat(sorted.filter((c) => c.rank === pairRank));
    return {
      category: 6,
      tiebreaker: [tripRank, pairRank],
      bestFive: ordered,
      nameIt: 'Full',
      detailIt: `Full di ${RANK_PLURAL_IT[tripRank]} e ${RANK_PLURAL_IT[pairRank]}`,
      explanationIt: `Un tris di ${RANK_PLURAL_IT[tripRank]} accompagnato da una coppia di ${RANK_PLURAL_IT[pairRank]}.`,
    };
  }

  // Flush
  if (isFlush) {
    const tb = sorted.map((c) => c.rank);
    return {
      category: 5,
      tiebreaker: tb,
      bestFive: sorted,
      nameIt: 'Colore',
      detailIt: `Colore di ${suitName} al ${RANK_NAME_IT[tb[0] as Rank]}`,
      explanationIt: `Cinque carte dello stesso seme (${suitName}), carta più alta ${RANK_NAME_IT[tb[0] as Rank]}.`,
    };
  }

  // Straight
  if (isStraight) {
    const ordered =
      straightHigh === 5
        ? sortDesc(sorted.filter((c) => c.rank !== 14)).concat(sorted.filter((c) => c.rank === 14))
        : sorted;
    return {
      category: 4,
      tiebreaker: [straightHigh],
      bestFive: ordered,
      nameIt: 'Scala',
      detailIt: `Scala al ${RANK_NAME_IT[straightHigh as Rank]}`,
      explanationIt: `Cinque carte di valore consecutivo con carta più alta ${RANK_NAME_IT[straightHigh as Rank]}.`,
    };
  }

  // Three of a Kind
  if (groups[0][1] === 3) {
    const tripRank = groups[0][0] as Rank;
    const kickers = [groups[1][0], groups[2][0]];
    const ordered = sorted.filter((c) => c.rank === tripRank).concat(sorted.filter((c) => c.rank !== tripRank));
    return {
      category: 3,
      tiebreaker: [tripRank, ...kickers],
      bestFive: ordered,
      nameIt: 'Tris',
      detailIt: `Tris di ${RANK_PLURAL_IT[tripRank]}`,
      explanationIt: `Tre carte dello stesso valore (${RANK_PLURAL_IT[tripRank]}).`,
    };
  }

  // Two Pair
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const highPair = groups[0][0] as Rank;
    const lowPair = groups[1][0] as Rank;
    const kicker = groups[2][0] as Rank;
    const ordered = sorted
      .filter((c) => c.rank === highPair)
      .concat(sorted.filter((c) => c.rank === lowPair))
      .concat(sorted.filter((c) => c.rank === kicker));
    return {
      category: 2,
      tiebreaker: [highPair, lowPair, kicker],
      bestFive: ordered,
      nameIt: 'Doppia Coppia',
      detailIt: `Doppia Coppia di ${RANK_PLURAL_IT[highPair]} e ${RANK_PLURAL_IT[lowPair]}`,
      explanationIt: `Due coppie distinte: ${RANK_PLURAL_IT[highPair]} e ${RANK_PLURAL_IT[lowPair]}, kicker ${RANK_NAME_IT[kicker]}.`,
    };
  }

  // One Pair
  if (groups[0][1] === 2) {
    const pairRank = groups[0][0] as Rank;
    const kickers = groups.slice(1).map((g) => g[0]);
    const ordered = sorted.filter((c) => c.rank === pairRank).concat(sorted.filter((c) => c.rank !== pairRank));
    return {
      category: 1,
      tiebreaker: [pairRank, ...kickers],
      bestFive: ordered,
      nameIt: 'Coppia',
      detailIt: `Coppia di ${RANK_PLURAL_IT[pairRank]}`,
      explanationIt: `Due carte uguali di valore ${RANK_NAME_IT[pairRank]}.`,
    };
  }

  // High Card
  const tb = sorted.map((c) => c.rank);
  return {
    category: 0,
    tiebreaker: tb,
    bestFive: sorted,
    nameIt: 'Carta Alta',
    detailIt: `Carta Alta ${RANK_NAME_IT[tb[0] as Rank]}`,
    explanationIt: `Nessuna coppia o scala: comanda la carta più alta (${RANK_NAME_IT[tb[0] as Rank]}).`,
  };
}

/**
 * Evaluates best 5-card poker hand from 5, 6, or 7 cards.
 */
export function evaluateBestHand(cards: Card[]): HandEvaluation {
  if (cards.length < 5) {
    const sorted = sortDesc(cards);
    const high = sorted[0]?.rank ?? 2;
    return {
      category: 0,
      tiebreaker: sorted.map((c) => c.rank),
      bestFive: sorted,
      nameIt: 'Carta Alta',
      detailIt: `Carta Alta ${RANK_NAME_IT[high as Rank]}`,
      explanationIt: 'In attesa delle carte comuni per completare la combinazione.',
    };
  }
  if (cards.length === 5) {
    return evaluateFiveCards(cards);
  }

  let best: HandEvaluation | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compareEvaluations(candidate, best) > 0) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best!;
}

/**
 * Helpful beginner-mode hint explaining draws and hand strength.
 */
export function describeHandHint(holeCards: Card[], communityCards: Card[], isDraw: boolean): string {
  const all = isDraw ? holeCards : [...holeCards, ...communityCards];
  if (all.length === 2) {
    const [a, b] = sortDesc(all);
    if (a.rank === b.rank) {
      if (a.rank >= 11) return `Ottima coppia alta (${RANK_PLURAL_IT[a.rank]}): valuta un rilancio deciso.`;
      return `Coppia servita di ${RANK_PLURAL_IT[a.rank]}: mano solida per vedere il flop.`;
    }
    const suited = a.suit === b.suit;
    const gap = a.rank - b.rank;
    if (a.rank === 14 && b.rank >= 10) {
      return `Mano forte (${RANK_NAME_IT[a.rank]} e ${RANK_NAME_IT[b.rank]}${suited ? ' dello stesso seme' : ''}).`;
    }
    if (suited && gap <= 2) {
      return `Carte consecutive dello stesso seme: ottimo potenziale di Scala e Colore.`;
    }
    if (a.rank >= 12 && b.rank >= 10) {
      return `Due carte alte: buona partenza se il prezzo per entrare è basso.`;
    }
    return `Mano speculativa: procedi con prudenza se c'è un rilancio elevato.`;
  }

  const evalHand = evaluateBestHand(all);
  if (isDraw) {
    if (evalHand.category >= 3) return `${evalHand.detailIt} — valuta di mantenere tutte le carte (Servito).`;
    if (evalHand.category === 2) return `${evalHand.detailIt} — cambia la quinta carta per cercare un Full.`;
    if (evalHand.category === 1) return `${evalHand.detailIt} — tieni la coppia e cambia le altre tre carte.`;
    return `Carta alta: seleziona le carte più basse per provare a costruire una coppia, scala o colore.`;
  }

  // Detect flush/straight draw on Hold'em flop/turn
  if (communityCards.length < 5 && evalHand.category < 4) {
    const suitCounts = new Map<string, number>();
    for (const c of all) suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
    const hasFlushDraw = Array.from(suitCounts.values()).some((v) => v === 4);
    const ranks = Array.from(new Set(all.map((c) => c.rank))).sort((a, b) => a - b);
    let maxRun = 1;
    let curRun = 1;
    for (let i = 1; i < ranks.length; i++) {
      if (ranks[i] === ranks[i - 1] + 1) {
        curRun++;
        maxRun = Math.max(maxRun, curRun);
      } else {
        curRun = 1;
      }
    }
    if (hasFlushDraw && maxRun >= 4) {
      return `${evalHand.detailIt} · Progetto di Scala e Colore!`;
    }
    if (hasFlushDraw) return `${evalHand.detailIt} · Progetto di Colore (4 carte dello stesso seme).`;
    if (maxRun >= 4) return `${evalHand.detailIt} · Progetto di Scala aperta.`;
  }

  return `${evalHand.detailIt} — ${evalHand.explanationIt}`;
}
