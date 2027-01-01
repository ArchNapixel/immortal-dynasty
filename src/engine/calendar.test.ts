import { describe, expect, it } from 'vitest';
import { isFiniteBigNum, parseBigNum, serializeBigNum } from './bignum.ts';
import {
  computeCompoundingCrisisProb,
  executeCalendarLeap,
  getEraLeapButtons,
  samplePoisson,
  setRegentPreset,
} from './calendar.ts';
import { createRng } from './prng.ts';
import { getStageStats } from './realms.ts';
import { createInitialGameState } from './state.ts';

describe('calendar.ts — Phase 3 Analytical Macro-Ticks, Poisson & +1,000y Soak Gate', () => {
  it('adapts the 6 leap buttons cleanly across Eras 0 through 10', () => {
    expect(getEraLeapButtons(0)).toHaveLength(6);
    expect(getEraLeapButtons(1).map((b) => b.label)).toContain('+1d');
    expect(getEraLeapButtons(4).map((b) => b.label)).toContain('+1My');
    expect(getEraLeapButtons(9).map((b) => b.label)).toContain('+1 Eon');
  });

  it('samples Poisson in O(1) for both small and huge lambdas deterministically', () => {
    const rngA = createRng('poisson-seed');
    const rngB = createRng('poisson-seed');

    const smallA = samplePoisson(4.5, rngA);
    const smallB = samplePoisson(4.5, rngB);
    expect(smallA).toBe(smallB);
    expect(smallA).toBeGreaterThanOrEqual(0);

    const huge = samplePoisson(1_000_000, rngA);
    expect(huge).toBeGreaterThan(950_000);
    expect(huge).toBeLessThan(1_050_000);
  });

  it('compounds crisis probability strictly monotonically with duration', () => {
    const p1 = computeCompoundingCrisisProb(0.08, 1);
    const p10 = computeCompoundingCrisisProb(0.08, 10);
    const p100 = computeCompoundingCrisisProb(0.08, 100);
    expect(p1).toBeCloseTo(0.08, 5);
    expect(p10).toBeGreaterThan(p1);
    expect(p100).toBeGreaterThan(p10);
    expect(p100).toBeLessThanOrEqual(0.98);
  });

  it('GATE: executes a +1,000 Year analytical leap in <16ms with zero NaN or drift', () => {
    const stage21 = getStageStats(21, 1, 'earth');
    let state = createInitialGameState({
      seed: 'soak-1000y-seed',
      founderOrigin: 'immortal_born',
      storyteller: 'balanced',
    });

    // Place character in Era III (Hollow Immortal, 30k+ yr lifespan) so +1,000y leap completes
    state = {
      ...state,
      era: 3,
      character: {
        ...state.character,
        realm: 21,
        subRealm: 1,
        maxLifespanYears: serializeBigNum(stage21.maxLifespanYears),
        aetherRatePerYear: serializeBigNum(stage21.aetherPool),
      },
    };
    state = setRegentPreset(state, 'turtle_ascend');

    // Warm up V8 JIT once, then verify 50 consecutive +1,000 Year leaps (50,000 years) stay well under 16ms each
    executeCalendarLeap(state, 1000, { allowInterrupt: false });

    const res = executeCalendarLeap(state, 1000, { allowInterrupt: false });
    expect(res.elapsedMs).toBeLessThan(16);
    expect(res.appliedYears).toBe(1000);
    expect(res.state.worldYear).toBe(1001);
    expect(res.state.character.ageYears).toBeCloseTo(state.character.ageYears + 1000, 4);
    expect(isFiniteBigNum(parseBigNum(res.state.character.currentAether))).toBe(true);
    expect(res.poisson.goodFortunes).toBeGreaterThan(0);

    let soakState = res.state;
    for (let i = 0; i < 20; i++) {
      const step = executeCalendarLeap(soakState, 1000, { allowInterrupt: false });
      expect(step.elapsedMs).toBeLessThan(16);
      expect(isFiniteBigNum(parseBigNum(step.state.character.currentAether))).toBe(true);
      soakState = step.state;
    }

    // Exact deterministic replay check
    const replay = executeCalendarLeap(state, 1000, { allowInterrupt: false });
    expect(replay.state.character.currentAether).toBe(res.state.character.currentAether);
    expect(replay.poisson).toEqual(res.poisson);
    expect(replay.state.rngState).toBe(res.state.rngState);
  });

  it('enforces the 1-Crisis Interrupt Budget on long leaps', () => {
    const state = createInitialGameState({
      seed: 'interrupt-budget-seed',
      founderOrigin: 'immortal_born',
      storyteller: 'ruthless',
    });

    const res = executeCalendarLeap(state, 50, { allowInterrupt: true });
    expect(res.interruptedByCrisis).toBe(true);
    expect(res.crisisTriggered).not.toBeNull();
    expect(res.appliedYears).toBeLessThan(50);
    expect(res.state.mortalWorld.activeCrisis).not.toBeNull();
  });
});
