/**
 * Phase 8 — 100-Realm Spirit Beast Ecology, Crafting Drops,
 * Catching & Pet Bonding, and Beast-King Domains (`beasts.ts`).
 */

import type { AffinityId } from './duel.ts';
import { createRng } from './prng.ts';

export type BeastAssignmentId = 'personal_mount' | 'citadel_guardian' | 'gifted_heir';

export interface WildSpiritBeast {
  readonly id: string;
  readonly species: string;
  readonly realm: number; // 1..100
  readonly affinity: AffinityId;
  readonly hpPct: number; // weakened beasts are easier to capture
  readonly isAlpha: boolean;
}

export interface BondedSpiritBeast {
  readonly id: string;
  readonly name: string;
  readonly species: string;
  readonly realm: number;
  readonly affinity: AffinityId;
  readonly assignment: BeastAssignmentId;
  readonly assignedToName: string;
  readonly bondLevel: number; // 1..100
  readonly provenanceNote: string;
}

export interface BeastHarvestDrops {
  readonly monsterCores: number;
  readonly scales: number;
  readonly bloodEssence: number;
}

export interface BeastKingDomain {
  readonly id: string;
  readonly name: string;
  readonly sovereignRealm: number;
  readonly affinity: AffinityId;
  readonly standing: number; // -100..100
  readonly pact: 'hostile' | 'wary' | 'truce' | 'allied';
}

const SPECIES_POOL = [
  'Azure-Mane Direwolf',
  'Crimson-Crest Roc',
  'Ironhide Mountain Tortoise',
  'Tide-Caller Leviathan',
  'Thunder-Horned Qilin',
  'Obsidian Void-Panther',
  'Sun-Feathered Phoenix',
  'Star-Devouring Wyrm',
] as const;

export function spawnWildSpiritBeast(seed: string, threatRing: number, era: number): WildSpiritBeast {
  const rng = createRng(seed);
  const realm = Math.max(1, Math.min(100, (era - 1) * 10 + threatRing + rng.int(0, 3)));
  const affinity = rng.pick<AffinityId>(['verdant', 'flame', 'stone', 'iron', 'tide']);
  const species = rng.pick(SPECIES_POOL);
  return {
    id: `wild-beast-${rng.int(1000, 9999)}`,
    species,
    realm,
    affinity,
    hpPct: rng.int(20, 65),
    isAlpha: rng.chance(0.25),
  };
}

/**
 * Attempts to capture a weakened wild Spirit Beast using Soul-Binding Chains.
 */
export function attemptBeastCapture(params: {
  seed: string;
  beast: WildSpiritBeast;
  captorRealm: number;
  captorName: string;
  worldYear: number;
}): { captured: boolean; bonded: BondedSpiritBeast | null; chance: number; reason: string } {
  const rng = createRng(params.seed);
  const realmDiff = params.captorRealm - params.beast.realm;
  const weakenBonus = (100 - params.beast.hpPct) * 0.006;
  const chance = Math.max(0.08, Math.min(0.95, 0.35 + realmDiff * 0.08 + weakenBonus));

  if (rng.next() <= chance) {
    const bonded: BondedSpiritBeast = {
      id: `pet-${params.worldYear}-${rng.int(1000, 9999)}`,
      name: `${params.beast.species} (${params.beast.affinity})`,
      species: params.beast.species,
      realm: params.beast.realm,
      affinity: params.beast.affinity,
      assignment: 'personal_mount',
      assignedToName: params.captorName,
      bondLevel: 25,
      provenanceNote: `Captured in Year ${params.worldYear} by ${params.captorName} using Soul-Binding Chains.`,
    };
    return {
      captured: true,
      bonded,
      chance: Number(chance.toFixed(2)),
      reason: `Bound ${bonded.name} (Realm ${bonded.realm}) with Soul-Binding Chains!`,
    };
  }

  return {
    captured: false,
    bonded: null,
    chance: Number(chance.toFixed(2)),
    reason: `${params.beast.species} snapped the Soul-Binding Chains and fled!`,
  };
}

/**
 * Assigns a bonded Spirit Beast as Personal Mount, Citadel Guardian, or Gifts it to an Heir/Disciple.
 */
export function assignBondedBeast(
  pet: BondedSpiritBeast,
  assignment: BeastAssignmentId,
  assignedToName: string,
): BondedSpiritBeast {
  return {
    ...pet,
    assignment,
    assignedToName,
    bondLevel: Math.min(100, pet.bondLevel + 8),
  };
}

/**
 * Harvests Monster Cores, Scales, and Blood Essence from a slain Spirit Beast.
 */
export function harvestBeastDrops(beast: WildSpiritBeast): BeastHarvestDrops {
  const alphaMult = beast.isAlpha ? 2 : 1;
  return {
    monsterCores: Math.max(1, Math.round(beast.realm * 0.5 * alphaMult)),
    scales: Math.max(2, Math.round(beast.realm * 1.4 * alphaMult)),
    bloodEssence: Math.max(1, Math.round(beast.realm * 0.8 * alphaMult)),
  };
}

export function createInitialBeastKingDomains(era: number): readonly BeastKingDomain[] {
  const baseRealm = Math.max(5, era * 10);
  return [
    {
      id: 'bk-verdant-forest',
      name: 'Emerald Canopy Beast-King Domain',
      sovereignRealm: baseRealm + 2,
      affinity: 'verdant',
      standing: 10,
      pact: 'truce',
    },
    {
      id: 'bk-obsidian-peaks',
      name: 'Obsidian Peak Wyrm-Sovereign',
      sovereignRealm: baseRealm + 5,
      affinity: 'stone',
      standing: -35,
      pact: 'wary',
    },
  ];
}
