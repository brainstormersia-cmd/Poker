import type { PlayerState, PotInfo } from './types';

/**
 * Calculates exact main pot and side pots from player commitments.
 * Folded players contribute dead chips to the pots up to their totalCommitted,
 * but are never eligible to win.
 * Guarantees sum(pots) === sum(player.totalCommitted).
 */
export function buildPots(players: PlayerState[]): PotInfo[] {
  const contributors = players.filter((p) => p.totalCommitted > 0);
  if (contributors.length === 0) return [];

  const distinctLevels = Array.from(new Set(contributors.map((p) => p.totalCommitted))).sort((a, b) => a - b);
  const pots: PotInfo[] = [];

  let prevLevel = 0;
  for (const level of distinctLevels) {
    const slice = level - prevLevel;
    if (slice <= 0) continue;

    let amount = 0;
    const eligiblePlayerIds: string[] = [];

    for (const p of contributors) {
      if (p.totalCommitted >= level) {
        amount += slice;
        if (!p.folded) {
          eligiblePlayerIds.push(p.id);
        }
      }
    }

    if (amount > 0) {
      // If a player committed more than anyone else remaining (uncalled bet)
      // or multiple eligible players share the same tier, merge consecutive tiers
      // with identical eligible player sets to keep pots clean and readable.
      const prevPot = pots[pots.length - 1];
      const sameEligible =
        prevPot &&
        prevPot.eligiblePlayerIds.length === eligiblePlayerIds.length &&
        prevPot.eligiblePlayerIds.every((id, idx) => id === eligiblePlayerIds[idx]);

      if (sameEligible) {
        prevPot.amount += amount;
      } else if (eligiblePlayerIds.length === 0 && prevPot) {
        // Dead money from folded players at a higher level attaches to previous valid pot
        prevPot.amount += amount;
      } else {
        pots.push({
          amount,
          eligiblePlayerIds,
          label: pots.length === 0 ? 'Piatto Principale' : `Side Pot ${pots.length}`,
        });
      }
    }

    prevLevel = level;
  }

  return pots;
}

export function getTotalPot(players: PlayerState[]): number {
  return players.reduce((sum, p) => sum + p.totalCommitted, 0);
}
