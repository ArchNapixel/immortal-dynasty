import { describe, expect, it } from 'vitest';
import {
  createInitialNemesisPyramid,
  plantSpyInPyramid,
  promoteNemesisSurvivor,
} from './adversaries.ts';
import {
  breakWorldWillOath,
  createInitialRivalHouses,
  escalateBloodFeud,
  evaluateVassalRebellion,
  swearWorldWillOath,
} from './diplomacy.ts';
import {
  createAuctionLot,
  resolveCrossHouseAuction,
  runGrandTournament,
} from './events.ts';

describe('Phase 9 — Grand Diplomacy, Vassals, Nemesis Pyramid & World Events', () => {
  it('enforces Binding World-Will Oath Karmic Backlash and 4-Stage Blood-Feud escalation', () => {
    const houses = createInitialRivalHouses(2);
    const sworn = swearWorldWillOath(houses[0]!);
    expect(sworn.pact).toBe('world_will_oath');

    const broken = breakWorldWillOath(sworn);
    expect(broken.bloodKarmaBacklash).toBe(35);
    expect(broken.willHeartScar).toBe(20);
    expect(broken.house.pact).toBe('at_war');

    let feudHouse = houses[1]!;
    for (let i = 0; i < 4; i++) {
      feudHouse = escalateBloodFeud(feudHouse).house;
    }
    expect(feudHouse.bloodFeudStage).toBe(4);
    expect(feudHouse.pact).toBe('at_war');
  });

  it('collects Vassal tribute and triggers Vassal Rebellion when squeezed to high risk', () => {
    const vassal = createInitialRivalHouses(2)[2]!;
    const calm = evaluateVassalRebellion({
      house: vassal,
      seed: 'vassal-calm',
      squeezeExtraTribute: false,
    });
    expect(calm.rebelled).toBe(false);
    expect(calm.tributeCollected).toBeGreaterThan(0);

    const highRiskVassal = { ...vassal, vassalRebellionRisk: 95, fear: 0 };
    const revolt = evaluateVassalRebellion({
      house: highRiskVassal,
      seed: 'vassal-revolt',
      squeezeExtraTribute: true,
    });
    expect(revolt.rebelled).toBe(true);
    expect(revolt.house.pact).toBe('at_war');
  });

  it('promotes surviving Nemesis officers with Counter-Traits and plants Spies/Turncoats', () => {
    let pyramid = createInitialNemesisPyramid('Crimson-Vein', 5);
    const captain = pyramid.find((o) => o.rank === 'captain')!;

    pyramid = promoteNemesisSurvivor(pyramid, captain.id, 'prom-1', 'Survived frontier ambush.');
    const promoted = pyramid.find((o) => o.id === captain.id)!;
    expect(promoted.rank).toBe('elder');
    expect(promoted.realm).toBe(captain.realm + 2);
    expect(promoted.counterTraits.length).toBe(1);

    pyramid = plantSpyInPyramid(pyramid, promoted.id);
    expect(pyramid.find((o) => o.id === promoted.id)?.isSpyTurncoat).toBe(true);
  });

  it('runs Grand Martial Tournaments and Cross-House Auctions with Treasure Karma', () => {
    const tourn = runGrandTournament({
      seed: 'tourn-seed',
      entrantName: 'Caelum',
      entrantRealm: 12,
      tournamentTierRealm: 5,
    });
    expect(tourn.roundsWon).toBeGreaterThanOrEqual(2);
    expect(tourn.renownEarned).toBeGreaterThan(0);

    const lot = createAuctionLot('lot-seed', 2);
    const win = resolveCrossHouseAuction({
      seed: 'bid-win',
      lot,
      playerMaxBid: lot.reserveValue * 3,
      currentTreasureKarma: 50,
    });
    expect(win.won).toBe(true);
    expect(win.treasureKarmaAdded).toBe(lot.treasureKarmaGain);
  });
});
