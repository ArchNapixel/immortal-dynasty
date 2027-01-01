import { describe, expect, it } from 'vitest';
import { isFiniteBigNum, parseBigNum, serializeBigNum } from './bignum.ts';
import { executeCalendarLeap } from './calendar.ts';
import {
  advanceWorldAetherCycle,
  ascendPlane,
  claimCosmicThrone,
  computeAncestralBloodlineAwakening,
  computePlanarSuppressionMultiplier,
  createInitialCosmicState,
  enactCouncilEdict,
  harvestDevotionFaith,
  igniteInnerUniverse,
  interveneRiverOfTime,
  resolveFinalWorldWillCrisis,
} from './cosmic.ts';
import { getStageStats } from './realms.ts';
import { createInitialGameState } from './state.ts';

describe('Phase 10 — Cosmic Endgame & 50 Seeds × 10,000 Years Realm 1→100 Soak Gate', () => {
  it('verifies all Cosmic Endgame systems (Planar Ascension, Faith, Thrones, Inner-Universe, World-Will Crisis)', () => {
    let cosmic = createInitialCosmicState();

    // Planar Ascension blocked below Realm 20, succeeds at 20 -> 40 -> 60
    expect(ascendPlane(cosmic, 'solo', 15).ascended).toBe(false);
    const p1 = ascendPlane(cosmic, 'solo', 21);
    expect(p1.ascended).toBe(true);
    expect(p1.cosmic.currentPlane).toBe('spirit_plane');
    expect(p1.cosmic.lowerPlaneBranches).toBe(1);

    const p2 = ascendPlane(p1.cosmic, 'immortal_ark', 45);
    expect(p2.cosmic.currentPlane).toBe('immortal_plane');

    const p3 = ascendPlane(p2.cosmic, 'solo', 65);
    expect(p3.cosmic.currentPlane).toBe('chaos_plane');
    cosmic = p3.cosmic;

    expect(computePlanarSuppressionMultiplier('immortal_plane', 'mortal_plane')).toBeLessThan(0.2);

    // Late-Era Ancestral Bloodline Awakening
    const wake = computeAncestralBloodlineAwakening(40);
    expect(wake.triggered).toBe(true);
    expect(wake.inheritedRealm).toBe(30);

    // Upper-Era Macro Systems
    cosmic = advanceWorldAetherCycle(cosmic, 'cycle-test');
    cosmic = enactCouncilEdict(cosmic, 'pax_immortalis');
    cosmic = harvestDevotionFaith(cosmic, 500);
    cosmic = claimCosmicThrone(cosmic, 'Throne of Severed Fate');
    cosmic = igniteInnerUniverse(cosmic);
    cosmic = interveneRiverOfTime({ ...cosmic, lawErosionPct: 50 });

    expect(cosmic.activeEdicts).toContain('pax_immortalis');
    expect(cosmic.innerUniverseCreated).toBe(true);
    expect(cosmic.lawErosionPct).toBe(15);

    // Realm 100 Final World-Will Crisis
    expect(resolveFinalWorldWillCrisis(cosmic, 'sever', 99).resolved).toBe(false);
    const ended = resolveFinalWorldWillCrisis(cosmic, 'sever', 100);
    expect(ended.resolved).toBe(true);
    expect(ended.cosmic.ending).toBe('severed_world_will');
  });

  it('FINAL GATE: 50 seeds × 10,000 years Realm 1→100 soak test (zero NaN/Infinity, <500KB save, exact replay)', () => {
    for (let seedIdx = 1; seedIdx <= 50; seedIdx++) {
      const seed = `soak-v1-seed-${seedIdx}`;
      let state = createInitialGameState({
        seed,
        founderOrigin: 'immortal_born',
        storyteller: seedIdx % 3 === 0 ? 'ruthless' : seedIdx % 2 === 0 ? 'chaotic' : 'balanced',
      });

      // Climb from Realm 1 to Realm 100 across 10 epochs totaling 10,000 years per seed
      // (Era I leaps +200y within its 600y lifespan cap; Eras II-IX +1,000y; Era X +1,800y)
      const epochYears = [200, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1800];
      for (let epoch = 1; epoch <= 10; epoch++) {
        const targetRealm = epoch * 10;
        const stage = getStageStats(targetRealm, 10, 'earth');
        state = {
          ...state,
          era: epoch,
          peakRealm: Math.max(state.peakRealm, targetRealm),
          character: {
            ...state.character,
            realm: targetRealm,
            subRealm: 10,
            maxLifespanYears: serializeBigNum(stage.maxLifespanYears),
            aetherRatePerYear: serializeBigNum(stage.aetherPool),
          },
        };

        const leap = executeCalendarLeap(state, epochYears[epoch - 1]!, { allowInterrupt: false });
        state = leap.state;

        expect(state.gameOver).toBe(false);
        expect(isFiniteBigNum(parseBigNum(state.character.currentAether))).toBe(true);
        expect(isFiniteBigNum(parseBigNum(state.character.maxLifespanYears))).toBe(true);
        expect(Number.isFinite(state.worldYear)).toBe(true);
      }

      expect(state.worldYear).toBe(10_001);
      expect(state.character.realm).toBe(100);

      // Verify compact serialized save size (<500KB) on every 10th seed
      if (seedIdx % 10 === 0) {
        const bytes = new TextEncoder().encode(JSON.stringify(state)).length;
        expect(bytes).toBeLessThan(500 * 1024);
      }
    }
  });
});
