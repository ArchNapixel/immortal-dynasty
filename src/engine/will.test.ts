import { describe, expect, it } from 'vitest';
import { mul, serializeBigNum } from './bignum.ts';
import { getStageStats } from './realms.ts';
import { createInitialGameState } from './state.ts';
import {
  addAffliction,
  attemptBreakthrough,
  deriveAlignmentFromActions,
  isLifespanCritical,
  meditateWillHeart,
  purgeAffliction,
  syncAlignment,
  triggerLifespanGambit,
} from './will.ts';

describe('will.ts — Phase 3 Will-Heart, Foundation Grades, Tribulation Sacrifices & Lifespan Gambits', () => {
  it('organically derives alignment from actions/karma, supports meditation, and purges Non-Lethal Scars', () => {
    let state = createInitialGameState({
      seed: 'will-test-seed',
      founderOrigin: 'minor_order',
    });

    expect(deriveAlignmentFromActions(30, 0)).toBe('righteous');
    expect(deriveAlignmentFromActions(0, 40)).toBe('dark');
    expect(deriveAlignmentFromActions(20, 20)).toBe('unorthodox');

    state = syncAlignment({
      ...state,
      character: { ...state.character, bloodKarma: 45, heavenlyMerit: 0 },
    });
    expect(state.alignment).toBe('dark');

    state = {
      ...state,
      innerDemons: 2,
      afflictions: addAffliction(state.afflictions, 'channel_blockage'),
      character: { ...state.character, willHeart: 50 },
      mortalWorld: { ...state.mortalWorld, gold: 400 },
    };

    const meditated = meditateWillHeart(state);
    expect(meditated.character.willHeart).toBeGreaterThan(50);
    expect(meditated.innerDemons).toBe(1);

    const purged = purgeAffliction(meditated, 'channel_blockage');
    expect(purged.afflictions).toHaveLength(0);
    expect(purged.mortalWorld.gold).toBeLessThan(400);
  });

  it('unlocks Desperate Lifespan Gambits only below 10% remaining lifespan', () => {
    const base = createInitialGameState({
      seed: 'gambit-seed',
      founderOrigin: 'minor_order',
    });
    expect(isLifespanCritical(base)).toBe(false);
    expect(triggerLifespanGambit(base, 'blood_burning').succeeded).toBe(false);

    const critical = {
      ...base,
      character: {
        ...base.character,
        ageYears: 88,
        maxLifespanYears: '90',
      },
    };
    expect(isLifespanCritical(critical)).toBe(true);

    const burnt = triggerLifespanGambit(critical, 'blood_burning');
    expect(burnt.succeeded).toBe(true);
    expect(burnt.state.afflictions.some((a) => a.id === 'soul_scar')).toBe(true);

    const stasis = triggerLifespanGambit(critical, 'stasis_coffin');
    expect(stasis.succeeded).toBe(true);
    expect(stasis.state.stasisActive).toBe(true);

    const shed = triggerLifespanGambit(critical, 'shell_shedding');
    expect(shed.succeeded).toBe(true);
    expect(shed.state.shellShedCount).toBe(1);
    expect(shed.state.afflictions.some((a) => a.id === 'extinction_mark')).toBe(true);
  });

  it('executes Major Realm breakthroughs with Foundation Grades and Active Artifact Sacrifice', () => {
    const stage = getStageStats(1, 10, 'mortal');
    const base = createInitialGameState({
      seed: 'breakthrough-artifact-seed',
      founderOrigin: 'minor_order',
    });

    const ready = {
      ...base,
      character: {
        ...base.character,
        realm: 1,
        subRealm: 10,
        currentAether: serializeBigNum(mul(stage.aetherRequired, 2.5)),
        willHeart: 95,
      },
    };

    expect(ready.artifacts.length).toBeGreaterThanOrEqual(1);
    const res = attemptBreakthrough(ready, {
      targetFoundation: 'heaven',
      tactic: 'artifact_sacrifice',
    });

    expect(['success', 'partial_scar']).toContain(res.outcome);
    // Artifact was permanently sacrificed regardless of roll
    expect(res.state.artifacts.length).toBe(ready.artifacts.length - 1);
    if (res.outcome === 'success') {
      expect(res.state.character.realm).toBe(2);
      expect(res.state.character.subRealm).toBe(1);
      expect(res.state.character.foundation).toBe('heaven');
    } else {
      expect(res.state.afflictions.length).toBeGreaterThanOrEqual(1);
    }
  });
});
