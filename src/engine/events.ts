/**
 * Phase 9 — Calendar Grand Tournaments & Cross-House Auctions (`events.ts`).
 */

import { createRng } from './prng.ts';

export interface TournamentResult {
  readonly roundsWon: number;
  readonly champion: boolean;
  readonly renownEarned: number;
  readonly prestigeEarned: number;
  readonly prodigyRecruited: string | null;
  readonly log: readonly string[];
}

export interface AuctionLot {
  readonly id: string;
  readonly itemName: string;
  readonly startingBid: number;
  readonly reserveValue: number;
  readonly treasureKarmaGain: number;
}

export interface AuctionResult {
  readonly won: boolean;
  readonly finalPrice: number;
  readonly treasureKarmaAdded: number;
  readonly postAuctionAmbush: boolean;
  readonly summary: string;
}

/**
 * Runs a deterministic 3-round Grand Martial Tournament bracket (`Quarterfinal → Semifinal → Grand Final`).
 */
export function runGrandTournament(params: {
  seed: string;
  entrantName: string;
  entrantRealm: number;
  tournamentTierRealm: number;
}): TournamentResult {
  const rng = createRng(params.seed);
  const roundNames = ['Quarterfinal', 'Semifinal', 'Grand Final'] as const;
  const log: string[] = [];
  let roundsWon = 0;

  for (let r = 0; r < 3; r++) {
    const oppRealm = params.tournamentTierRealm + r;
    const winOdds = Math.max(
      0.15,
      Math.min(0.95, 0.55 + (params.entrantRealm - oppRealm) * 0.14),
    );
    if (rng.chance(winOdds)) {
      roundsWon += 1;
      log.push(`${roundNames[r]}: ${params.entrantName} triumphed over a Realm ${oppRealm} rival!`);
    } else {
      log.push(`${roundNames[r]}: ${params.entrantName} fell to a Realm ${oppRealm} prodigy.`);
      break;
    }
  }

  const champion = roundsWon === 3;
  const renownEarned = roundsWon * 35 + (champion ? 80 : 0);
  const prestigeEarned = roundsWon * 20 + (champion ? 50 : 0);
  const prodigyRecruited = champion
    ? `${rng.pick(['Kaelen', 'Seraphina', 'Theron', 'Lyra'])} the Tournament Prodigy`
    : null;

  if (prodigyRecruited) {
    log.push(`CHAMPION PRIZE: ${prodigyRecruited} petitioned to join your house!`);
  }

  return {
    roundsWon,
    champion,
    renownEarned,
    prestigeEarned,
    prodigyRecruited,
    log,
  };
}

export function createAuctionLot(seed: string, era: number): AuctionLot {
  const rng = createRng(seed);
  const items = [
    'Celestial Root-Ignition Elixir',
    'Sun-Forged Sovereign Halberd',
    'Ancient Void-Step Movement Tome',
    'Dormant Thunder-Qilin Egg',
  ] as const;
  const base = Math.max(150, era * 220);
  return {
    id: `lot-${rng.int(1000, 9999)}`,
    itemName: rng.pick(items),
    startingBid: base,
    reserveValue: Math.round(base * rng.float(1.25, 1.8)),
    treasureKarmaGain: 20 + era * 8,
  };
}

/**
 * Resolves a Cross-House Auction against rule-based rival bidders, rolling a
 * high-Karma Post-Auction Ambush if the player wins a prized relic!
 */
export function resolveCrossHouseAuction(params: {
  seed: string;
  lot: AuctionLot;
  playerMaxBid: number;
  currentTreasureKarma: number;
}): AuctionResult {
  const rng = createRng(params.seed);
  const rivalMaxBid = Math.round(params.lot.reserveValue * rng.float(0.85, 1.15));

  if (params.playerMaxBid < Math.max(params.lot.startingBid, rivalMaxBid)) {
    return {
      won: false,
      finalPrice: rivalMaxBid,
      treasureKarmaAdded: 0,
      postAuctionAmbush: false,
      summary: `Outbid on ${params.lot.itemName} — a rival house claimed it for ${rivalMaxBid} Gold.`,
    };
  }

  const finalPrice = Math.min(params.playerMaxBid, Math.max(params.lot.startingBid, rivalMaxBid + 20));
  const totalKarma = params.currentTreasureKarma + params.lot.treasureKarmaGain;
  const ambushRisk = Math.min(0.85, totalKarma * 0.008);
  const postAuctionAmbush = rng.chance(ambushRisk);

  return {
    won: true,
    finalPrice,
    treasureKarmaAdded: params.lot.treasureKarmaGain,
    postAuctionAmbush,
    summary: postAuctionAmbush
      ? `Won ${params.lot.itemName} for ${finalPrice} Gold (+${params.lot.treasureKarmaGain} Karma) — POST-AUCTION AMBUSH triggered outside the city gates!`
      : `Won ${params.lot.itemName} for ${finalPrice} Gold (+${params.lot.treasureKarmaGain} Treasure Karma).`,
  };
}
