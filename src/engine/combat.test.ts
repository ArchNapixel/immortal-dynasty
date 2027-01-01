import { describe, expect, it } from 'vitest';
import { assessThreatIndex, generateRaidForce } from './adversaries.ts';
import { eq, bn } from './bignum.ts';
import {
  type BattleDoctrine,
  computeCompressedRealmGap,
  createApexSkyDuelFromBattle,
  resolveGrandBattle,
} from './combat.ts';
import {
  bestowHero,
  convertEraCurrencyUpward,
  createInitialDomainState,
  upgradeStronghold,
} from './domain.ts';
import { createInitialGameState } from './state.ts';
import type { ArmyForce } from './units.ts';

const STANDARD_DOCTRINE: BattleDoctrine = {
  formation: 'grand_blade_array',
  formationTier: 3,
  targetPriority: 'break_morale',
  terrain: 'open_plains',
  warElixirsEnabled: true,
  commitReserves: true,
  retreatThresholdPct: 20,
  emergencyBeaconArmed: false,
};

describe('Phase 5 — Citadel Economy, Exploit-Proof Threat Floor & Grand Commander Warfare', () => {
  it('enforces Total Encirclement Annihilation (1,000 vs 100,000 equal realm = 0 survivors without rescue)', () => {
    const smallForce: ArmyForce = {
      factionName: 'Trapped Remnant',
      divisions: [
        {
          id: 'd1',
          name: 'Outnumbered Guard',
          role: 'heavy',
          affinity: 'stone',
          realmTier: 5,
          subRealm: 3,
          count: 1_000,
          gearMult: 1.0,
          warElixirMult: 1.0,
          morale: 80,
        },
      ],
      apex: null,
      siegeCannons: 0,
      wardStrength: 1.0,
      hasHiddenProtector: false,
    };

    const massiveHost: ArmyForce = {
      factionName: 'Imperial Encirclers',
      divisions: [
        {
          id: 'd2',
          name: 'Encircling Army',
          role: 'flanker',
          affinity: 'iron',
          realmTier: 5,
          subRealm: 3,
          count: 100_000,
          gearMult: 1.0,
          warElixirMult: 1.0,
          morale: 90,
        },
      ],
      apex: null,
      siegeCannons: 10,
      wardStrength: 1.0,
      hasHiddenProtector: false,
    };

    const annihilated = resolveGrandBattle({
      seed: 'encirclement-zero-plot-armor',
      attacker: smallForce,
      defender: massiveHost,
      doctrine: STANDARD_DOCTRINE,
    });

    expect(annihilated.totalEncirclementAnnihilation).toBe(true);
    expect(annihilated.attackerSurvivingTroops).toBe(0);
    expect(annihilated.winner).toBe('defender');

    // Symmetric Emergency Intervention: Shadow Protector saves 35% of the trapped force
    const rescued = resolveGrandBattle({
      seed: 'encirclement-shadow-rescue',
      attacker: { ...smallForce, hasHiddenProtector: true },
      defender: massiveHost,
      doctrine: STANDARD_DOCTRINE,
    });
    expect(rescued.totalEncirclementAnnihilation).toBe(false);
    expect(rescued.interventionTriggered).toBe('attacker_protector');
    expect(rescued.attackerSurvivingTroops).toBeGreaterThan(0);
  });

  it('compresses realm gap via exponent-compressed formations (realmGap^0.65)', () => {
    expect(computeCompressedRealmGap(0)).toBe(0);
    expect(computeCompressedRealmGap(10)).toBeCloseTo(Math.pow(10, 0.65), 2);
    expect(computeCompressedRealmGap(10)).toBeLessThan(10);
  });

  it('blocks army-disband raid exploits via the World Threat Floor', () => {
    const emptyArmy: ArmyForce = {
      factionName: 'Disbanded Cheese',
      divisions: [],
      apex: null,
      siegeCannons: 0,
      wardStrength: 1.0,
      hasHiddenProtector: false,
    };

    const assessment = assessThreatIndex({
      playerForce: emptyArmy,
      era: 3,
      territoryCount: 12,
      treasureKarma: 50,
    });

    expect(assessment.forceLogPowerIndex).toBe(0);
    expect(assessment.disbandExploitBlocked).toBe(true);
    expect(assessment.effectiveThreatIndex).toBe(assessment.worldThreatFloor);
    expect(assessment.worldThreatFloor).toBeGreaterThan(15);

    const raid = generateRaidForce({
      seed: 'raid-floor-seed',
      playerForce: emptyArmy,
      era: 3,
      territoryCount: 12,
      treasureKarma: 50,
    });
    expect(raid.enemyForce.divisions[0]?.count).toBeGreaterThanOrEqual(1_200);
  });

  it('handles 1,000:1 Era currency conversion, stronghold upgrades, Direct Bestowal & Scale A Apex handoff', () => {
    let domain = createInitialDomainState();
    const conv = convertEraCurrencyUpward(domain, 'aether_stones', 2);
    expect(conv.converted).toBe(true);
    expect(eq(conv.domain.treasury.immortal_crystals, bn(2))).toBe(true);
    expect(eq(conv.domain.treasury.aether_stones, bn(500))).toBe(true);

    domain = bestowHero(domain, domain.heroes[0]!.id, { giftAetherStones: 200 });
    expect(domain.heroes[0]!.loyalty).toBeGreaterThan(82);

    const funded = { ...domain, treasury: { ...domain.treasury, aether_stones: bn(20_000) } };
    const up = upgradeStronghold(funded);
    expect(up.upgraded).toBe(true);
    expect(up.domain.strongholdTier).toBe('great_house');

    // Scale B -> Scale A Apex Sky Duel handoff
    const state = createInitialGameState({ seed: 'apex-handoff', founderOrigin: 'minor_order' });
    const raid = generateRaidForce({
      seed: 'raid-apex',
      playerForce: {
        factionName: state.dynastyName,
        divisions: [],
        apex: null,
        siegeCannons: 0,
        wardStrength: 1,
        hasHiddenProtector: false,
      },
      era: 1,
      territoryCount: 2,
      treasureKarma: 10,
    });
    const skyDuel = createApexSkyDuelFromBattle(state, raid.enemyForce);
    expect(skyDuel.mode).toBe('apex_sky');
    expect(skyDuel.outcome).toBe('ongoing');
  });
});
