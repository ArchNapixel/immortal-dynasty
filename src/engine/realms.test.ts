import { describe, expect, it } from 'vitest';
import { gt, isFiniteBigNum, ratio } from './bignum.ts';
import {
  MAJOR_REALMS,
  MAX_MAJOR_REALM,
  MORTAL_MARTIAL_RANKS,
  MYTHIC_ERAS,
  SUB_REALMS_PER_REALM,
  TOTAL_ASCENDANT_STAGES,
  getMortalRankStats,
  getNextStage,
  getStageStats,
} from './realms.ts';

describe('realms.ts — 100 Major Realms × 10 Sub-Realms (1,000 stages)', () => {
  it('defines all 100 Major Realms, 10 Mythic Epochs, and 5 Mortal Martial Ranks', () => {
    expect(MAJOR_REALMS).toHaveLength(100);
    expect(MYTHIC_ERAS).toHaveLength(10);
    expect(MORTAL_MARTIAL_RANKS).toHaveLength(5);
    expect(TOTAL_ASCENDANT_STAGES).toBe(1000);
    expect(MAJOR_REALMS[0]?.name).toBe('Body Tempering');
    expect(MAJOR_REALMS[99]?.name).toBe('Limitless Omniscient Sovereign');
  });

  it('enforces the unbridgeable Mortal Chasm between Tier 0 Peak and Realm 1 Layer 1', () => {
    const peakMortal = getMortalRankStats(5);
    const realm1Layer1 = getStageStats(1, 1);

    expect(peakMortal.displayName).toContain('Peak Martial Grandmaster');
    expect(ratio(realm1Layer1.combatPower, peakMortal.combatPower)).toBeGreaterThanOrEqual(10);
  });

  it('produces zero NaN/Infinity and strictly monotonic Combat Power across all 1,000 stages', () => {
    let prev = getMortalRankStats(5).combatPower;
    let count = 0;

    for (let realm = 1; realm <= MAX_MAJOR_REALM; realm++) {
      for (let sub = 1; sub <= SUB_REALMS_PER_REALM; sub++) {
        const stage = getStageStats(realm, sub, 'mortal');
        count++;

        expect(stage.stageIndex).toBe(count);
        expect(isFiniteBigNum(stage.vitality)).toBe(true);
        expect(isFiniteBigNum(stage.aetherPool)).toBe(true);
        expect(isFiniteBigNum(stage.attack)).toBe(true);
        expect(isFiniteBigNum(stage.defense)).toBe(true);
        expect(isFiniteBigNum(stage.soulSense)).toBe(true);
        expect(isFiniteBigNum(stage.combatPower)).toBe(true);
        expect(isFiniteBigNum(stage.aetherRequired)).toBe(true);
        expect(isFiniteBigNum(stage.maxLifespanYears)).toBe(true);
        expect(isFiniteBigNum(stage.tribulationIntensity)).toBe(true);

        expect(gt(stage.combatPower, prev)).toBe(true);
        prev = stage.combatPower;
      }
    }

    expect(count).toBe(1000);
  });

  it('applies Foundation Grade multipliers and marks Planar Barriers and 5-Realm Rites', () => {
    const cracked = getStageStats(11, 10, 'cracked');
    const chaos = getStageStats(11, 10, 'chaos');
    expect(gt(chaos.combatPower, cracked.combatPower)).toBe(true);

    const barrier = getStageStats(20, 10);
    expect(barrier.isPlanarBarrier).toBe(true);
    expect(barrier.qualitativeRite).toBe('Planar Gate Awakening');

    expect(getNextStage(1, 9)).toEqual({ realm: 1, subRealm: 10 });
    expect(getNextStage(1, 10)).toEqual({ realm: 2, subRealm: 1 });
    expect(getNextStage(100, 10)).toBeNull();
  });
});
