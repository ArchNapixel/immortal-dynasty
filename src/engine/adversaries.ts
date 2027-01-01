/**
 * Phase 5 — Exploit-Proof Log-Power Index, World Threat Floor &
 * 4-Layer Combinatorial Surprise Raid Director (`adversaries.ts`).
 */

import { add, logPowerIndex } from './bignum.ts';
import type { AffinityId } from './duel.ts';
import { createRng } from './prng.ts';
import {
  type ArmyForce,
  type LegionRoleId,
  computeRawLegionPower,
  getApexCombatPower,
} from './units.ts';

export type EnemyTacticId = 'blitz_encirclement' | 'siege_attrition' | 'apex_decapitation';

export interface ThreatAssessment {
  readonly forceLogPowerIndex: number;
  readonly worldThreatFloor: number;
  readonly effectiveThreatIndex: number;
  readonly disbandExploitBlocked: boolean;
}

export interface GeneratedRaid {
  readonly id: string;
  readonly name: string;
  readonly tactic: EnemyTacticId;
  readonly threat: ThreatAssessment;
  readonly enemyForce: ArmyForce;
}

/**
 * Computes the Exploit-Proof Log-Power Index (`log10(BP)`) paired with a World Threat Floor
 * anchored to `Era + Territory + Treasure Karma`, so disbanding armies cannot cheese raids.
 */
export function assessThreatIndex(params: {
  playerForce: ArmyForce;
  era: number;
  territoryCount: number;
  treasureKarma: number;
}): ThreatAssessment {
  const legionBp = computeRawLegionPower(params.playerForce.divisions);
  const apexBp = getApexCombatPower(params.playerForce.apex);
  const forceLogPowerIndex = Number(logPowerIndex(add(legionBp, apexBp)).toFixed(3));

  // World Threat Floor scales with Era, Territory, and Treasure Karma regardless of standing troops
  const eraFloor = Math.max(3.6, params.era * 6.5);
  const territoryFloor = Math.log10(Math.max(1, params.territoryCount)) * 1.1;
  const karmaFloor = Math.min(2.5, params.treasureKarma * 0.02);
  const worldThreatFloor = Number((eraFloor + territoryFloor + karmaFloor).toFixed(3));

  const effectiveThreatIndex = Math.max(forceLogPowerIndex, worldThreatFloor);
  return {
    forceLogPowerIndex,
    worldThreatFloor,
    effectiveThreatIndex,
    disbandExploitBlocked: worldThreatFloor > forceLogPowerIndex,
  };
}

const FACTION_PREFIXES = [
  'Ironwolf',
  'Crimson-Vein',
  'Ashen Spire',
  'Obsidian Vanguard',
  'Storm-Crest',
  'Dusk-Banner',
] as const;

const FACTION_TITLES = [
  'Raider Host',
  'Vanguard Legion',
  'Expeditionary Force',
  'Sovereign Punitive Army',
] as const;

/**
 * Generates a deterministic 4-layer combinatorial enemy raid (`Role × Affinity × Tactic × Realm Tier`)
 * scaled to `effectiveThreatIndex = max(ForceLogPowerIndex, WorldThreatFloor)`.
 */
export function generateRaidForce(params: {
  seed: string;
  playerForce: ArmyForce;
  era: number;
  territoryCount: number;
  treasureKarma: number;
  difficultyScale?: number;
}): GeneratedRaid {
  const rng = createRng(params.seed);
  const threat = assessThreatIndex(params);
  const scale = params.difficultyScale ?? 1.0;

  const role = rng.pick<LegionRoleId>(['flanker', 'ranged', 'heavy']);
  const affinity = rng.pick<AffinityId>(['verdant', 'flame', 'stone', 'iron', 'tide']);
  const tactic = rng.pick<EnemyTacticId>([
    'blitz_encirclement',
    'siege_attrition',
    'apex_decapitation',
  ]);

  const baseRealm = Math.max(1, Math.min(100, Math.round((params.era - 1) * 10 + rng.int(1, 5))));
  const troopCount = Math.max(
    1_200,
    Math.round(Math.pow(10, Math.min(6.5, Math.max(3, threat.effectiveThreatIndex * 0.42))) * scale),
  );

  const name = `${rng.pick(FACTION_PREFIXES)} ${rng.pick(FACTION_TITLES)}`;

  const enemyForce: ArmyForce = {
    factionName: name,
    divisions: [
      {
        id: `raid-div-${rng.int(100, 999)}`,
        name: `${name} Main Line`,
        role,
        affinity,
        realmTier: baseRealm,
        subRealm: rng.int(1, 6),
        count: troopCount,
        gearMult: 1.05,
        warElixirMult: 1.0,
        morale: 85,
      },
    ],
    apex: {
      id: `raid-apex-${rng.int(100, 999)}`,
      name: `Warlord ${rng.pick(['Kael', 'Morgath', 'Vex', 'Sable', 'Draven'])}`,
      realm: Math.min(100, baseRealm + 1),
      subRealm: rng.int(1, 8),
      foundation: 'earth',
      affinity,
      tomeMult: 1.1,
      artifactMult: 1.1,
      domainMult: 1.0,
    },
    siegeCannons: tactic === 'siege_attrition' ? 12 : 4,
    wardStrength: 1.0,
    hasHiddenProtector: rng.chance(0.25),
    hiddenProtectorRealm: Math.min(100, baseRealm + 3),
  };

  return {
    id: `raid-${rng.int(10000, 99999)}`,
    name,
    tactic,
    threat,
    enemyForce,
  };
}

// ---------------------------------------------------------------------------
// Phase 9: Shadow-of-War Nemesis Command Pyramid
// ---------------------------------------------------------------------------

export type NemesisRankId = 'captain' | 'elder' | 'grandmaster' | 'sleeping_ancestor';

export interface NemesisOfficer {
  readonly id: string;
  readonly name: string;
  readonly rank: NemesisRankId;
  readonly realm: number;
  readonly counterTraits: readonly string[];
  readonly grudgeMemory: string;
  readonly isSpyTurncoat: boolean;
  readonly alive: boolean;
}

const RANK_LADDER: readonly NemesisRankId[] = [
  'captain',
  'elder',
  'grandmaster',
  'sleeping_ancestor',
];

const COUNTER_TRAIT_POOL = [
  'Flame-Ward Barrier',
  'Ambush-Proof Scouts',
  'Formation-Breaker Aura',
  'Soul-Shielded Will',
  'Elixir-Shattering Venom',
] as const;

export function createInitialNemesisPyramid(factionName: string, baseRealm: number): readonly NemesisOfficer[] {
  return [
    {
      id: 'nem-anc-1',
      name: `Sleeping Ancestor of ${factionName}`,
      rank: 'sleeping_ancestor',
      realm: Math.min(100, baseRealm + 12),
      counterTraits: ['Ancient Law Domain'],
      grudgeMemory: 'Slumbers beneath the ancestral crypt.',
      isSpyTurncoat: false,
      alive: true,
    },
    {
      id: 'nem-gm-1',
      name: 'Grandmaster Malakor',
      rank: 'grandmaster',
      realm: Math.min(100, baseRealm + 6),
      counterTraits: ['Formation-Breaker Aura'],
      grudgeMemory: 'Commands the rival banner legions.',
      isSpyTurncoat: false,
      alive: true,
    },
    {
      id: 'nem-eld-1',
      name: 'Blood-Elder Kael',
      rank: 'elder',
      realm: Math.min(100, baseRealm + 3),
      counterTraits: ['Flame-Ward Barrier'],
      grudgeMemory: 'Swore vengeance for frontier raids.',
      isSpyTurncoat: false,
      alive: true,
    },
    {
      id: 'nem-cap-1',
      name: 'Captain Draven',
      rank: 'captain',
      realm: Math.max(1, baseRealm + 1),
      counterTraits: [],
      grudgeMemory: 'Leads vanguard skirmishers.',
      isSpyTurncoat: false,
      alive: true,
    },
  ];
}

/**
 * Promotes a surviving Nemesis officer up the Command Pyramid, raises their Realm,
 * teaches them a new Counter-Trait, and records a grudge memory.
 */
export function promoteNemesisSurvivor(
  pyramid: readonly NemesisOfficer[],
  officerId: string,
  seed: string,
  battleMemory: string,
): readonly NemesisOfficer[] {
  const rng = createRng(seed);
  return pyramid.map((o) => {
    if (o.id !== officerId || !o.alive) return o;
    const idx = RANK_LADDER.indexOf(o.rank);
    const nextRank = RANK_LADDER[Math.min(RANK_LADDER.length - 1, idx + 1)]!;
    const availableTraits = COUNTER_TRAIT_POOL.filter((t) => !o.counterTraits.includes(t));
    const newTrait = availableTraits.length > 0 ? rng.pick(availableTraits) : null;
    return {
      ...o,
      rank: nextRank,
      realm: Math.min(100, o.realm + 2),
      counterTraits: newTrait ? [...o.counterTraits, newTrait] : o.counterTraits,
      grudgeMemory: battleMemory,
    };
  });
}

/**
 * Plants a Spy / Turncoat inside the rival Command Pyramid to sabotage their defenses.
 */
export function plantSpyInPyramid(
  pyramid: readonly NemesisOfficer[],
  officerId: string,
): readonly NemesisOfficer[] {
  return pyramid.map((o) => (o.id === officerId && o.alive ? { ...o, isSpyTurncoat: true } : o));
}

