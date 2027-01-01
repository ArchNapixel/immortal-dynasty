/**
 * Phase 10 — Cosmic Endgame Systems (Realms 21–100, Eras III–X) (`cosmic.ts`)
 *
 * Implements:
 * - Planar Ascension (Solo vs. Immortal Ark, Lower-Plane Branches, Upper-Plane Suppression)
 * - World Aether Cycles (Golden Age 2×, Waning Age 0.25×, Great Cataclysm)
 * - Late-Era Ancestral Bloodline Awakening (Era III+ Heir inheritance)
 * - Era V Immortal Council & Imperial Edicts
 * - Era VI Devotion & Tithe-Faith Economy
 * - Era VII Cosmic Thrones & Conceptual Warfare
 * - Era VIII Soul-Core Inner-Universe Creation
 * - Era IX River-of-Time Interventions & Law Erosion
 * - Era X Final World-Will Crisis (Sever vs. Merge)
 */

import { type BigNum, add, bn, mul } from './bignum.ts';
import { createRng } from './prng.ts';

export type PlaneId = 'mortal_plane' | 'spirit_plane' | 'immortal_plane' | 'chaos_plane';

export type WorldAetherCycleId = 'golden_age' | 'waning_age' | 'great_cataclysm';

export type CouncilEdictId = 'pax_immortalis' | 'star_sea_tithe' | 'forbidden_law_ban';

export type CosmicEndingId = 'none' | 'severed_world_will' | 'merged_world_will';

export interface CosmicEndgameState {
  readonly currentPlane: PlaneId;
  readonly lowerPlaneBranches: number;
  readonly aetherCycle: WorldAetherCycleId;
  readonly activeEdicts: readonly CouncilEdictId[];
  readonly devotionShrines: number;
  readonly devotionFaithPool: BigNum;
  readonly claimedCosmicThrones: readonly string[];
  readonly innerUniverseCreated: boolean;
  readonly innerUniversePopulation: BigNum;
  readonly lawErosionPct: number; // 0..100 (Era IX+ replaces mortal aging)
  readonly riverOfTimeInterventions: number;
  readonly ending: CosmicEndingId;
}

export const PLANE_ORDER: readonly PlaneId[] = Object.freeze([
  'mortal_plane',
  'spirit_plane',
  'immortal_plane',
  'chaos_plane',
]);

export const PLANE_LABELS: Readonly<Record<PlaneId, string>> = Object.freeze({
  mortal_plane: 'Mortal Plane (Realms 1–20)',
  spirit_plane: 'Spirit Plane (Realms 21–40)',
  immortal_plane: 'Immortal Plane (Realms 41–60)',
  chaos_plane: 'Primordial Chaos Plane (Realms 61–100)',
});

export const AETHER_CYCLE_MODS: Readonly<
  Record<WorldAetherCycleId, { label: string; aetherMult: number; prodigyMult: number }>
> = Object.freeze({
  golden_age: { label: 'Golden Age (2× Aether)', aetherMult: 2.0, prodigyMult: 1.8 },
  waning_age: { label: 'Waning Age (0.25× Aether)', aetherMult: 0.25, prodigyMult: 0.6 },
  great_cataclysm: { label: 'Great Cataclysm (0.5× Aether · High Crisis)', aetherMult: 0.5, prodigyMult: 1.2 },
});

export function createInitialCosmicState(): CosmicEndgameState {
  return {
    currentPlane: 'mortal_plane',
    lowerPlaneBranches: 0,
    aetherCycle: 'golden_age',
    activeEdicts: [],
    devotionShrines: 0,
    devotionFaithPool: bn(0),
    claimedCosmicThrones: [],
    innerUniverseCreated: false,
    innerUniversePopulation: bn(0),
    lawErosionPct: 0,
    riverOfTimeInterventions: 0,
    ending: 'none',
  };
}

/**
 * Executes Planar Ascension across a Planar Barrier (`20→21`, `40→41`, `60→61`).
 * - `'solo'`: Leaves behind a Lower-Plane Branch sending Devotion & Prodigies upward.
 * - `'immortal_ark'`: Carries citadel & legions upward together.
 */
export function ascendPlane(
  cosmic: CosmicEndgameState,
  mode: 'solo' | 'immortal_ark',
  characterRealm: number,
): { cosmic: CosmicEndgameState; ascended: boolean; message: string } {
  const idx = PLANE_ORDER.indexOf(cosmic.currentPlane);
  if (idx >= PLANE_ORDER.length - 1) {
    return { cosmic, ascended: false, message: 'Already residing in the Primordial Chaos Plane.' };
  }
  const requiredRealm = (idx + 1) * 20;
  if (characterRealm < requiredRealm) {
    return {
      cosmic,
      ascended: false,
      message: `Planar Barrier requires Realm >= ${requiredRealm} (currently Realm ${characterRealm}).`,
    };
  }

  const nextPlane = PLANE_ORDER[idx + 1]!;
  const nextCosmic: CosmicEndgameState = {
    ...cosmic,
    currentPlane: nextPlane,
    lowerPlaneBranches: cosmic.lowerPlaneBranches + (mode === 'solo' ? 1 : 0),
    devotionShrines: cosmic.devotionShrines + (mode === 'solo' ? 12 : 4),
  };

  return {
    cosmic: nextCosmic,
    ascended: true,
    message:
      mode === 'solo'
        ? `SOLO PLANAR ASCENSION to ${PLANE_LABELS[nextPlane]}! Left behind a Lower-Plane Branch generating Devotion & Prodigies.`
        : `IMMORTAL ARK ASCENSION to ${PLANE_LABELS[nextPlane]}! Your entire Citadel and legions crossed the Planar Barrier intact.`,
  };
}

/**
 * Computes Upper-Plane Suppression when an upper-plane envoy descends into a lower plane.
 */
export function computePlanarSuppressionMultiplier(envoyPlane: PlaneId, targetPlane: PlaneId): number {
  const diff = PLANE_ORDER.indexOf(envoyPlane) - PLANE_ORDER.indexOf(targetPlane);
  if (diff <= 0) return 1.0;
  return Number(Math.pow(0.35, diff).toFixed(3));
}

/**
 * Rotates the macro World Aether Cycle deterministically.
 */
export function advanceWorldAetherCycle(
  cosmic: CosmicEndgameState,
  seed: string,
): CosmicEndgameState {
  const rng = createRng(seed);
  const next = rng.pick<WorldAetherCycleId>(['golden_age', 'waning_age', 'great_cataclysm']);
  return { ...cosmic, aetherCycle: next };
}

/**
 * Late-Era Ancestral Bloodline Awakening (Era III+):
 * When a high-realm Patriarch falls in battle, the designated Heir inherits ~75% of their Realm
 * instead of suffering an unrecoverable 30-realm reset (at the cost of a Blood-Feud / Instability scar).
 */
export function computeAncestralBloodlineAwakening(fallenRealm: number): {
  triggered: boolean;
  inheritedRealm: number;
  instabilityScar: boolean;
} {
  if (fallenRealm < 21) {
    return { triggered: false, inheritedRealm: 1, instabilityScar: false };
  }
  return {
    triggered: true,
    inheritedRealm: Math.max(15, Math.floor(fallenRealm * 0.75)),
    instabilityScar: true,
  };
}

/**
 * Era V: Enacts an Immortal Council Edict.
 */
export function enactCouncilEdict(
  cosmic: CosmicEndgameState,
  edict: CouncilEdictId,
): CosmicEndgameState {
  if (cosmic.activeEdicts.includes(edict)) return cosmic;
  return { ...cosmic, activeEdicts: [...cosmic.activeEdicts, edict] };
}

/**
 * Era VI: Collects Devotion & Tithe-Faith from lower-plane shrines.
 */
export function harvestDevotionFaith(cosmic: CosmicEndgameState, years: number): CosmicEndgameState {
  const shrines = Math.max(1, cosmic.devotionShrines + cosmic.lowerPlaneBranches * 10);
  const gain = mul(bn(shrines * 250), Math.max(1, years));
  return {
    ...cosmic,
    devotionShrines: shrines,
    devotionFaithPool: add(cosmic.devotionFaithPool, gain),
  };
}

/**
 * Era VII: Claims a Cosmic Throne for Conceptual Warfare.
 */
export function claimCosmicThrone(cosmic: CosmicEndgameState, throneName: string): CosmicEndgameState {
  if (cosmic.claimedCosmicThrones.includes(throneName)) return cosmic;
  return {
    ...cosmic,
    claimedCosmicThrones: [...cosmic.claimedCosmicThrones, throneName],
  };
}

/**
 * Era VIII: Ignites a Soul-Core Inner-Universe housing your dynasty inside your own being.
 */
export function igniteInnerUniverse(cosmic: CosmicEndgameState): CosmicEndgameState {
  return {
    ...cosmic,
    innerUniverseCreated: true,
    innerUniversePopulation: add(cosmic.innerUniversePopulation, bn(1_000_000_000)),
  };
}

/**
 * Era IX: Executes a River-of-Time Intervention to purge Law Erosion.
 */
export function interveneRiverOfTime(cosmic: CosmicEndgameState): CosmicEndgameState {
  return {
    ...cosmic,
    lawErosionPct: Math.max(0, cosmic.lawErosionPct - 35),
    riverOfTimeInterventions: cosmic.riverOfTimeInterventions + 1,
  };
}

/**
 * Era X (Realm 100): Resolves the Final World-Will Crisis — Sever or Merge with the World-Will itself.
 */
export function resolveFinalWorldWillCrisis(
  cosmic: CosmicEndgameState,
  choice: 'sever' | 'merge',
  characterRealm: number,
): { cosmic: CosmicEndgameState; resolved: boolean; message: string } {
  if (characterRealm < 100) {
    return {
      cosmic,
      resolved: false,
      message: `The Final World-Will Crisis unlocks at Realm 100 (currently Realm ${characterRealm}).`,
    };
  }
  const ending: CosmicEndingId = choice === 'sever' ? 'severed_world_will' : 'merged_world_will';
  return {
    cosmic: { ...cosmic, ending },
    resolved: true,
    message:
      choice === 'sever'
        ? 'FINAL VICTORY — SEVERED WORLD-WILL: You shattered the shackles of heaven and stand as the Limitless Omniscient Sovereign beyond fate!'
        : 'FINAL VICTORY — MERGED WITH WORLD-WILL: Your dynasty became the eternal Law of all realms, guiding myriad universes forever!',
  };
}
