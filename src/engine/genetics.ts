/**
 * Phase 7 — Aether Roots, Mutant Affinities & Hereditary Ancient Bloodlines (`genetics.ts`).
 */

import { createRng } from './prng.ts';

export type ExtendedAetherRootId =
  | 'none'
  | 'five_impure'
  | 'dual_triple'
  | 'single_celestial'
  | 'mutant_lightning'
  | 'mutant_ice'
  | 'mutant_wind'
  | 'mutant_blade'
  | 'mutant_space'
  | 'mutant_time'
  | 'primordial_chaos';

export type AncientBloodlineId =
  | 'none'
  | 'azure_dragon_vein'
  | 'phoenix_flame_blood'
  | 'innate_blade_body'
  | 'void_devouring_physique';

export interface GeneticProfile {
  readonly aetherRoot: ExtendedAetherRootId;
  readonly bloodline: AncientBloodlineId;
  /** `0..100` hereditary purity percentage. */
  readonly bloodlinePurity: number;
  readonly cultivationSpeedMult: number;
}

export const ANCIENT_BLOODLINES: Readonly<
  Record<AncientBloodlineId, { name: string; bonusText: string; maxSpeedBonus: number }>
> = Object.freeze({
  none: { name: 'Mortal Blood', bonusText: 'No ancient constitution.', maxSpeedBonus: 0 },
  azure_dragon_vein: {
    name: 'Azure Dragon Vein',
    bonusText: 'Massive Vitality, Lifespan & Verdant/Lightning resonance.',
    maxSpeedBonus: 0.45,
  },
  phoenix_flame_blood: {
    name: 'Phoenix Flame Blood',
    bonusText: 'Flame regeneration, Nirvana tribulation resilience.',
    maxSpeedBonus: 0.45,
  },
  innate_blade_body: {
    name: 'Innate Blade Body',
    bonusText: 'Superior weapon comprehension & cross-realm strike power.',
    maxSpeedBonus: 0.4,
  },
  void_devouring_physique: {
    name: 'Void-Devouring Physique',
    bonusText: 'Devours enemy Aether & resists Law Erosion.',
    maxSpeedBonus: 0.55,
  },
});

const ROOT_SPEED_MULT: Readonly<Record<ExtendedAetherRootId, number>> = Object.freeze({
  none: 0,
  five_impure: 1.0,
  dual_triple: 1.35,
  single_celestial: 1.9,
  mutant_lightning: 2.25,
  mutant_ice: 2.2,
  mutant_wind: 2.15,
  mutant_blade: 2.3,
  mutant_space: 2.6,
  mutant_time: 2.75,
  primordial_chaos: 3.5,
});

/**
 * Computes hereditary Aether Root & Ancient Bloodline purity for a child
 * from two parents plus Clan Legacy bloodline purity tier (`0..5`).
 */
export function inheritGenetics(params: {
  seed: string;
  parentA: GeneticProfile;
  parentB: GeneticProfile;
  bloodlineLegacyTier?: number; // 0..5
  isDistantSubClan?: boolean;
}): GeneticProfile {
  const rng = createRng(params.seed);
  const legacyBonus = (params.bloodlineLegacyTier ?? 0) * 5;
  const dilutionPenalty = params.isDistantSubClan ? 14 : 0;

  // Inherit dominant bloodline
  const bloodline: AncientBloodlineId =
    params.parentA.bloodline !== 'none'
      ? params.parentA.bloodline
      : params.parentB.bloodline;

  const avgPurity =
    bloodline === 'none'
      ? 0
      : Math.round((params.parentA.bloodlinePurity + params.parentB.bloodlinePurity) / 2);

  // Atavistic spike (5% chance to surge purity) vs normal inheritance with slight drift
  const atavisticSpike = bloodline !== 'none' && rng.chance(0.08) ? rng.int(12, 24) : 0;
  const purity =
    bloodline === 'none'
      ? 0
      : Math.max(
          1,
          Math.min(100, avgPurity + rng.int(-8, 10) + legacyBonus + atavisticSpike - dilutionPenalty),
        );

  // Inherit Aether Root
  const rootRoll = rng.next() + legacyBonus * 0.008;
  let aetherRoot: ExtendedAetherRootId = params.parentA.aetherRoot;
  if (rootRoll >= 0.99) aetherRoot = 'primordial_chaos';
  else if (rootRoll >= 0.9) {
    aetherRoot = rng.pick([
      'mutant_lightning',
      'mutant_ice',
      'mutant_wind',
      'mutant_blade',
      'mutant_space',
      'mutant_time',
    ] as const);
  } else if (rootRoll >= 0.72) aetherRoot = 'single_celestial';
  else if (rootRoll >= 0.4) aetherRoot = 'dual_triple';
  else if (aetherRoot === 'none') aetherRoot = 'five_impure';

  const bloodlineBonus =
    (ANCIENT_BLOODLINES[bloodline].maxSpeedBonus * purity) / 100;
  const cultivationSpeedMult = Number((ROOT_SPEED_MULT[aetherRoot] * (1 + bloodlineBonus)).toFixed(2));

  return {
    aetherRoot,
    bloodline,
    bloodlinePurity: purity,
    cultivationSpeedMult,
  };
}
