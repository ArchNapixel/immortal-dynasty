import { describe, expect, it } from 'vitest';
import {
  assignBondedBeast,
  attemptBeastCapture,
  harvestBeastDrops,
  spawnWildSpiritBeast,
} from './beasts.ts';
import { SECRET_REALMS, runSecretRealmDelve } from './secretRealms.ts';
import {
  applyMapNodeDelta,
  computeRegionalPrices,
  dispatchTradeCaravan,
  getWorldNode,
} from './world.ts';

describe('Phase 8 — Spirit Beasts, Delta-Only Endless Map, Secret Realms & Trade', () => {
  it('generates endless map nodes deterministically and persists ONLY modified deltas', () => {
    const seed = 'endless-world-seed';
    const deltas = {};

    // Exploring 50 untouched nodes stores 0 deltas
    for (let x = -5; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const a = getWorldNode(seed, x, y, deltas);
        const b = getWorldNode(seed, x, y, deltas);
        expect(a).toEqual(b);
      }
    }
    expect(Object.keys(deltas)).toHaveLength(0);

    // Modifying 2 nodes stores exactly 2 delta records
    let updated = applyMapNodeDelta(deltas, 3, -2, { ownerHouse: 'House Valen', cleared: true });
    updated = applyMapNodeDelta(updated, -4, 1, { warActive: true });
    expect(Object.keys(updated)).toHaveLength(2);
    expect(getWorldNode(seed, 3, -2, updated).ownerHouse).toBe('House Valen');
  });

  it('supports Spirit Beast capture, crafting drop harvests, and gifting pets to Heirs', () => {
    const wild = spawnWildSpiritBeast('beast-seed-1', 2, 1);
    const drops = harvestBeastDrops(wild);
    expect(drops.monsterCores).toBeGreaterThanOrEqual(1);
    expect(drops.scales).toBeGreaterThanOrEqual(2);

    // High-realm captor against weakened beast succeeds reliably
    const cap = attemptBeastCapture({
      seed: 'cap-seed-1',
      beast: { ...wild, realm: 1, hpPct: 15 },
      captorRealm: 10,
      captorName: 'Caelum',
      worldYear: 12,
    });
    expect(cap.captured).toBe(true);
    expect(cap.bonded).not.toBeNull();

    const gifted = assignBondedBeast(cap.bonded!, 'gifted_heir', 'Heir Dorian');
    expect(gifted.assignment).toBe('gifted_heir');
    expect(gifted.assignedToName).toBe('Heir Dorian');
    expect(gifted.bondLevel).toBeGreaterThan(cap.bonded!.bondLevel);
  });

  it('enforces Secret Realm strict entry caps and runs multi-stage delves', () => {
    const grotto = SECRET_REALMS[0]!; // Cap: Realm 10

    const rejected = runSecretRealmDelve({
      seed: 'delve-reject',
      realmSpec: grotto,
      delverName: 'Overleveled Patriarch',
      delverRealm: 25,
      pushToInnerVault: true,
    });
    expect(rejected.allowed).toBe(false);

    const eligible = runSecretRealmDelve({
      seed: 'delve-ok',
      realmSpec: grotto,
      delverName: 'Young Prodigy',
      delverRealm: 8,
      pushToInnerVault: true,
    });
    expect(eligible.allowed).toBe(true);
    expect(eligible.stagesCleared).toBeGreaterThanOrEqual(1);
  });

  it('spikes Regional Trade prices during War Scarcity and resolves Trade Caravans', () => {
    const peacefulNode = {
      ...getWorldNode('trade-seed', 1, 1),
      warActive: false,
      beastTideActive: false,
    };
    const warNode = { ...peacefulNode, warActive: true };

    const calmPrices = computeRegionalPrices(peacefulNode);
    const warPrices = computeRegionalPrices(warNode);
    expect(warPrices.prices.healing_elixirs).toBeGreaterThan(calmPrices.prices.healing_elixirs);
    expect(warPrices.prices.legion_armaments).toBeGreaterThan(calmPrices.prices.legion_armaments);

    const caravan = dispatchTradeCaravan({
      seed: 'caravan-run-1',
      destination: warNode,
      commodity: 'healing_elixirs',
      units: 10,
      escortGuards: 30,
    });
    expect(caravan.profitGold).toBeGreaterThan(0);
  });
});
