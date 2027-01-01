import { describe, expect, it } from 'vitest';
import {
  brewElixirManual,
  computeLifespanElixirYears,
  getRecipeKey,
  graduateRecipeToSpire,
} from './alchemy.ts';
import { forgeArtifact } from './forging.ts';
import { STARTER_ARCHIVE_TOMES, canStudyTome } from './manuals.ts';
import {
  appendProvenance,
  applyLeylineDepletion,
  computeLeylineHarmony,
  nurtureLeylineVein,
  spawnProceduralRelic,
} from './treasures.ts';

describe('Phase 6 — Crafting, Tomes, Fivefold Leylines & Provenance Lore', () => {
  it('computes Fivefold Leyline Harmony (Generating Cycle vs Clash) and Vein Depletion', () => {
    const harmonious = computeLeylineHarmony({
      veinElement: 'verdant',
      crucibleElement: 'flame',
      forgeElement: 'stone',
      reservePct: 100,
    });
    expect(harmonious.status).toBe('harmonious');
    expect(harmonious.multiplier).toBeGreaterThan(1.5);

    const clashing = computeLeylineHarmony({
      veinElement: 'verdant',
      crucibleElement: 'stone',
      forgeElement: 'tide',
      reservePct: 100,
    });
    expect(clashing.status).toBe('friction');
    expect(clashing.multiplier).toBeLessThan(0.8);

    const depleted = applyLeylineDepletion(
      { veinElement: 'verdant', crucibleElement: 'flame', forgeElement: 'stone', reservePct: 100 },
      500_000,
      2,
    );
    expect(depleted.reservePct).toBeLessThan(50);
    expect(nurtureLeylineVein(depleted, 30).reservePct).toBeGreaterThan(depleted.reservePct);
  });

  it('handles Alchemy diminishing lifespan returns and Manual-to-Automated Mastery Graduation', () => {
    const first = computeLifespanElixirYears(2, 'pure', 0);
    const fourth = computeLifespanElixirYears(2, 'pure', 3);
    expect(first).toBeGreaterThan(fourth);

    let mastery = 0;
    for (let i = 0; i < 5 && mastery < 100; i++) {
      const res = brewElixirManual({
        seed: `brew-${i}`,
        category: 'ascension',
        tier: 1,
        crucibleTier: 2,
        leylineHarmonyMult: 1.56,
        currentMastery: mastery,
      });
      mastery = res.nextMastery;
    }
    expect(mastery).toBe(100);

    const grad = graduateRecipeToSpire(
      { recipeKey: getRecipeKey('ascension', 1), mastery, automated: false, assignedElder: null },
      'Elder Solon',
    );
    expect(grad.graduated).toBe(true);
    expect(grad.record.automated).toBe(true);
  });

  it('forges Hero & Legion Warships with Living Provenance Lore and checks Archive Tome gates', () => {
    const warship = forgeArtifact({
      seed: 'warship-seed',
      kind: 'star_sea_warship',
      tier: 6,
      eternalFlameTier: 7,
      leylineHarmonyMult: 1.56,
      forgerName: 'Caelum Valen',
      dynastyName: 'House Valen',
      worldYear: 420,
    });
    expect(warship.provenance).toHaveLength(1);
    const updatedLore = appendProvenance(warship.provenance, {
      year: 455,
      actor: 'Admiral Vex',
      house: 'House Valen',
      event: 'Shattered the Obsidian Armada at Star-Gate Nine.',
    });
    expect(updatedLore).toHaveLength(2);

    const highTome = STARTER_ARCHIVE_TOMES[3]!;
    expect(
      canStudyTome({
        tome: highTome,
        rootQuality: 'impure',
        comprehension: 80,
        orderContribution: 1000,
      }).allowed,
    ).toBe(false);
    expect(
      canStudyTome({
        tome: highTome,
        rootQuality: 'celestial',
        comprehension: 80,
        orderContribution: 1000,
      }).allowed,
    ).toBe(true);

    const relic = spawnProceduralRelic({
      seed: 'omen-relic',
      era: 5,
      worldYear: 500,
      discovererHouse: 'House Valen',
    });
    expect(relic.celestialOmenBroadcast).toBe(true);
    expect(relic.treasureKarma).toBeGreaterThanOrEqual(50);
  });
});
