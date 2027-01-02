/**
 * Phase 6 — 10-Tier Ascension Tomes & Grand Archive (`manuals.ts`)
 *
 * 10 Tiers × 4 Grades (`Mortal → Earth → Heaven → Primordial`) across
 * Core Methods, Combat Arts, Movement Arts, and Auxiliary Tomes,
 * gated by Spirit Root, Comprehension, and Order Contribution.
 */

import type { AffinityId } from './duel.ts';
import type { AetherRootQuality } from './mortal.ts';
import type { ProvenanceEntry } from './treasures.ts';

export type TomeCategoryId = 'core_method' | 'combat_art' | 'movement_art' | 'auxiliary';
export type TomeGradeId = 'mortal' | 'earth' | 'heaven' | 'primordial';

export interface AscensionTome {
  readonly id: string;
  readonly name: string;
  readonly category: TomeCategoryId;
  readonly tier: number; // 1..10
  readonly grade: TomeGradeId;
  readonly affinity: AffinityId;
  readonly aetherRateMult: number;
  readonly combatMult: number;
  readonly minRootQuality: AetherRootQuality;
  readonly minComprehension: number;
  readonly contributionCost: number;
  readonly provenance: readonly ProvenanceEntry[];
}

const ROOT_RANK: Readonly<Record<AetherRootQuality, number>> = Object.freeze({
  none: 0,
  impure: 1,
  dual: 2,
  celestial: 3,
  mutant: 4,
});

export const STARTER_ARCHIVE_TOMES: readonly AscensionTome[] = Object.freeze([
  {
    id: 'tome-iron-vein',
    name: 'Iron-Vein Foundation Scripture',
    category: 'core_method',
    tier: 1,
    grade: 'mortal',
    affinity: 'iron',
    aetherRateMult: 1.2,
    combatMult: 1.05,
    minRootQuality: 'impure',
    minComprehension: 10,
    contributionCost: 50,
    provenance: [
      { year: 1, actor: 'Order Founders', house: 'Grand Archive', event: 'Inscribed as the standard Era I foundation text.' },
    ],
  },
  {
    id: 'tome-crimson-halberd',
    name: 'Crimson Sun Halberd Codex',
    category: 'combat_art',
    tier: 2,
    grade: 'earth',
    affinity: 'flame',
    aetherRateMult: 1.05,
    combatMult: 1.32,
    minRootQuality: 'impure',
    minComprehension: 25,
    contributionCost: 140,
    provenance: [
      { year: 1, actor: 'Marshal Ignis', house: 'Grand Archive', event: 'Compiled after a century of frontier sieges.' },
    ],
  },
  {
    id: 'tome-astral-step',
    name: 'Nine-Winds Astral Step',
    category: 'movement_art',
    tier: 3,
    grade: 'heaven',
    affinity: 'verdant',
    aetherRateMult: 1.15,
    combatMult: 1.25,
    minRootQuality: 'dual',
    minComprehension: 45,
    contributionCost: 320,
    provenance: [
      { year: 1, actor: 'Wind-Saint Seraph', house: 'Grand Archive', event: 'Recovered from an ancient sky-spire vault.' },
    ],
  },
  {
    id: 'tome-primordial-cauldron',
    name: 'Primordial Fivefold Crucible Canon',
    category: 'auxiliary',
    tier: 5,
    grade: 'primordial',
    affinity: 'stone',
    aetherRateMult: 1.45,
    combatMult: 1.15,
    minRootQuality: 'celestial',
    minComprehension: 70,
    contributionCost: 900,
    provenance: [
      { year: 1, actor: 'Arch-Alchemist Solon', house: 'Grand Archive', event: 'Sealed inside the inner sanctum for Grandmaster heirs.' },
    ],
  },
]);

/**
 * Checks whether a character meets the Spirit Root, Comprehension, and Order Contribution
 * gates to study or be bestowed a Tome from the Grand Archive.
 */
export function canStudyTome(params: {
  tome: AscensionTome;
  rootQuality: AetherRootQuality;
  comprehension: number;
  orderContribution: number;
}): { allowed: boolean; reason: string } {
  if (ROOT_RANK[params.rootQuality] < ROOT_RANK[params.tome.minRootQuality]) {
    return {
      allowed: false,
      reason: `Requires at least ${params.tome.minRootQuality} Spirit Root.`,
    };
  }
  if (params.comprehension < params.tome.minComprehension) {
    return {
      allowed: false,
      reason: `Requires Comprehension >= ${params.tome.minComprehension}.`,
    };
  }
  if (params.orderContribution < params.tome.contributionCost) {
    return {
      allowed: false,
      reason: `Requires ${params.tome.contributionCost} Order Contribution.`,
    };
  }
  return { allowed: true, reason: `Eligible to study ${params.tome.name}.` };
}
