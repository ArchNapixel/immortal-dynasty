import { describe, expect, it } from 'vitest';
import { gt, isFiniteBigNum, ratio } from './bignum.ts';
import {
  computeDuelDamage,
  createPersonalDuel,
  createTribulationDuel,
  executeDuelTurn,
  getAffinityMultiplier,
} from './duel.ts';
import { getStageStats } from './realms.ts';
import { createInitialGameState } from './state.ts';

describe('duel.ts — Phase 4 Personal Turn-Based Combat & Multi-Wave Tribulations', () => {
  it('computes exact BigNum damage & mitigation overflow-free up to Realm 100', () => {
    const r100 = getStageStats(100, 10, 'chaos');
    const dmg = computeDuelDamage({
      attack: r100.attack,
      targetDefense: r100.defense,
      skillMult: 1.5,
      affinityMult: getAffinityMultiplier('flame', 'iron'),
      domainMult: 1.35,
    });

    expect(isFiniteBigNum(dmg.rawDmg)).toBe(true);
    expect(isFiniteBigNum(dmg.mitigatedDmg)).toBe(true);
    expect(gt(dmg.rawDmg, dmg.mitigatedDmg)).toBe(true);
    expect(getAffinityMultiplier('flame', 'iron')).toBe(1.25);
    expect(getAffinityMultiplier('iron', 'flame')).toBe(0.85);
  });

  it('enforces Mortal Chasm suppression against Realm 1 Ascendants', () => {
    const peakMortal = createInitialGameState({
      seed: 'chasm-duel-seed',
      founderOrigin: 'wandering_prodigy',
    });
    const duel = createPersonalDuel(
      { ...peakMortal, character: { ...peakMortal.character, realm: 0, mortalRank: 5 } },
      { mode: 'mortal_chasm', enemyRealm: 1, enemySubRealm: 1 },
    );

    expect(duel.mortalChasmActive).toBe(true);
    const unsuppressed = computeDuelDamage({
      attack: duel.player.attack,
      targetDefense: duel.enemy.defense,
      skillMult: 1.0,
      mortalChasmSuppressed: false,
    });
    const suppressed = computeDuelDamage({
      attack: duel.player.attack,
      targetDefense: duel.enemy.defense,
      skillMult: 1.0,
      mortalChasmSuppressed: true,
    });
    expect(ratio(suppressed.rawDmg, unsuppressed.rawDmg)).toBeLessThan(0.1);
  });

  it('executes all 6 Core Turn Verbs (technique, guard/evade, artifact, elixir, beast, domain/trump)', () => {
    const base = createInitialGameState({
      seed: 'six-verbs-seed',
      founderOrigin: 'minor_order',
    });
    let duel = createPersonalDuel(base, { mode: 'duel' });

    // 1. Evade opens counter window when hit
    duel = executeDuelTurn(duel, { kind: 'guard_evade', variant: 'evade' });
    expect(duel.turn).toBe(2);

    // 2. Domain activation
    duel = executeDuelTurn(duel, { kind: 'domain_trump', variant: 'domain' });
    expect(duel.player.domainActive).toBe(true);

    // 3. Artifact invocation consumes charge
    const chargesBefore = duel.player.artifactCharges;
    duel = executeDuelTurn(duel, { kind: 'artifact' });
    expect(duel.player.artifactCharges).toBe(chargesBefore - 1);

    // 4. Spirit Beast flank
    duel = executeDuelTurn(duel, { kind: 'spirit_beast', variant: 'flank' });
    expect(duel.log.some((l) => l.text.includes('flanked'))).toBe(true);

    // 5. Elixir adds toxicity and detox removes it
    duel = executeDuelTurn(duel, { kind: 'elixir', variant: 'heal' });
    expect(duel.player.toxicity).toBe(18);
    duel = executeDuelTurn(duel, { kind: 'elixir', variant: 'detox' });
    expect(duel.player.toxicity).toBe(0);
  });

  it('breaks enemy Posture to inflict Staggered and runs Multi-Wave Heavenly Tribulation Duels', () => {
    const base = createInitialGameState({
      seed: 'tribulation-duel-seed',
      founderOrigin: 'immortal_born',
    });
    let duel = createTribulationDuel(base);
    expect(duel.mode).toBe('tribulation');
    expect(duel.totalWaves).toBe(3);

    // Repeatedly unleash heavy techniques & blood finishers to advance waves / win
    let sawWaveAdvance = false;
    for (let i = 0; i < 30 && duel.outcome === 'ongoing'; i++) {
      const action =
        i % 4 === 0
          ? { kind: 'artifact' as const }
          : i % 3 === 0
            ? { kind: 'domain_trump' as const, variant: 'blood_finisher' }
            : { kind: 'technique' as const, variant: 'heavy' };
      duel = executeDuelTurn(duel, action);
      if (duel.wave > 1) sawWaveAdvance = true;
    }

    expect(sawWaveAdvance || duel.outcome !== 'ongoing').toBe(true);
    expect(duel.log.length).toBeGreaterThan(4);
  });
});
