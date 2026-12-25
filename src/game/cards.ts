import type { Card, Rank, Suit } from './types';

export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

const RANK_CODE: Record<Rank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: 'T',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export const RANK_DISPLAY: Record<Rank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

export const RANK_NAME_IT: Record<Rank, string> = {
  2: 'Due',
  3: 'Tre',
  4: 'Quattro',
  5: 'Cinque',
  6: 'Sei',
  7: 'Sette',
  8: 'Otto',
  9: 'Nove',
  10: 'Dieci',
  11: 'Fante',
  12: 'Donna',
  13: 'Re',
  14: 'Asso',
};

export const RANK_PLURAL_IT: Record<Rank, string> = {
  2: 'Due',
  3: 'Tre',
  4: 'Quattro',
  5: 'Cinque',
  6: 'Sei',
  7: 'Sette',
  8: 'Otto',
  9: 'Nove',
  10: 'Dieci',
  11: 'Fanti',
  12: 'Donne',
  13: 'Re',
  14: 'Assi',
};

export const SUIT_SYMBOL: Record<Suit, string> = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

export const SUIT_NAME_IT: Record<Suit, string> = {
  S: 'Picche',
  H: 'Cuori',
  D: 'Quadri',
  C: 'Fiori',
};

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${RANK_CODE[rank]}${suit}`,
        suit,
        rank,
      });
    }
  }
  return deck;
}

/**
 * Cryptographically secure uniform random integer in [0, max).
 * Uses rejection sampling to avoid modulo bias.
 */
function cryptoRandomInt(max: number): number {
  if (max <= 1) return 0;
  const gCrypto = globalThis.crypto;
  if (!gCrypto || typeof gCrypto.getRandomValues !== 'function') {
    throw new Error('Secure crypto RNG unavailable in this runtime.');
  }
  const range = 0x100000000;
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    gCrypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % max;
}

/**
 * Fisher-Yates shuffle using CSPRNG. Returns a new shuffled array.
 */
export function shuffleDeck(cards: Card[]): Card[] {
  const copy = cards.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function cardToLabel(card: Card): string {
  return `${RANK_DISPLAY[card.rank]}${SUIT_SYMBOL[card.suit]}`;
}

export function cardFromId(id: string): Card {
  const clean = id.trim().toUpperCase();
  const suit = clean.slice(-1) as Suit;
  const code = clean.slice(0, -1);
  const rankMap: Record<string, Rank> = {
    '2': 2,
    '3': 3,
    '4': 4,
    '5': 5,
    '6': 6,
    '7': 7,
    '8': 8,
    '9': 9,
    T: 10,
    '10': 10,
    J: 11,
    Q: 12,
    K: 13,
    A: 14,
  };
  const rank = rankMap[code];
  if (!rank || !SUITS.includes(suit)) {
    throw new Error(`Invalid card id: ${id}`);
  }
  return { id: `${RANK_CODE[rank]}${suit}`, suit, rank };
}

export function formatChips(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}
