/**
 * Phase 6 — 10-Tier Alchemy (`alchemy.ts`)
 *
 * 6 Elixir Categories × 10 Tiers × 5 Purity Grades, Alchemical Toxicity,
 * Lifespan Elixir Diminishing Returns, Crucible Quality, and
 * Manual-to-Automated Mastery Graduation.
 */

import { createRng } from './prng.ts';

export type ElixirCategoryId =
  | 'ascension'
  | 'breakthrough'
  | 'lifespan'
  | 'recovery_detox'
  | 'aptitude_root'
  | 'legion_war';

export type PurityGradeId = 'impure' | 'refined' | 'pure' | 'celestial' | 'law_veined';

export interface PuritySpec {
  readonly id: PurityGradeId;
  readonly label: string;
  readonly potencyMult: number;
  readonly toxicityAdded: number;
  readonly triggersElixirTribulation: boolean;
}

export const PURITY_GRADES: Readonly<Record<PurityGradeId, PuritySpec>> = Object.freeze({
  impure: { id: 'impure', label: 'Impure', potencyMult: 0.7, toxicityAdded: 28, triggersElixirTribulation: false },
  refined: { id: 'refined', label: 'Refined', potencyMult: 1.0, toxicityAdded: 14, triggersElixirTribulation: false },
  pure: { id: 'pure', label: 'Pure', potencyMult: 1.4, toxicityAdded: 6, triggersElixirTribulation: false },
  celestial: { id: 'celestial', label: 'Celestial', potencyMult: 2.0, toxicityAdded: 2, triggersElixirTribulation: false },
  law_veined: { id: 'law_veined', label: 'Law-Veined', potencyMult: 3.0, toxicityAdded: 0, triggersElixirTribulation: true },
});

export const ELIXIR_CATEGORIES: readonly {
  readonly id: ElixirCategoryId;
  readonly name: string;
  readonly effectSummary: string;
}[] = Object.freeze([
  { id: 'ascension', name: 'Ascension Elixir', effectSummary: 'Directly surges Aether Pool accumulation.' },
  { id: 'breakthrough', name: 'Breakthrough Elixir', effectSummary: 'Boosts Major Realm crossing odds.' },
  { id: 'lifespan', name: 'Lifespan Elixir', effectSummary: 'Extends Max Lifespan (diminishing returns).' },
  { id: 'recovery_detox', name: 'Recovery & Detox Elixir', effectSummary: 'Heals Vitality and purges Alchemical Toxicity.' },
  { id: 'aptitude_root', name: 'Aptitude / Root Elixir', effectSummary: 'Refines Aether Root purity & comprehension.' },
  { id: 'legion_war', name: 'Legion War Elixir', effectSummary: 'Buffs million-scale legions in Grand Warfare.' },
]);

export interface CraftedElixir {
  readonly id: string;
  readonly name: string;
  readonly category: ElixirCategoryId;
  readonly tier: number; // 1..10
  readonly purity: PurityGradeId;
  readonly potency: number;
  readonly toxicity: number;
  readonly triggeredTribulation: boolean;
}

export interface RecipeMasteryRecord {
  readonly recipeKey: string; // e.g. "ascension:1"
  readonly mastery: number; // 0..100
  readonly automated: boolean;
  readonly assignedElder: string | null;
}

export function getRecipeKey(category: ElixirCategoryId, tier: number): string {
  return `${category}:${Math.max(1, Math.min(10, Math.trunc(tier)))}`;
}

/**
 * Computes Lifespan Elixir diminishing returns (`baseYears / (1 + priorConsumed * 0.6)`).
 */
export function computeLifespanElixirYears(
  tier: number,
  purity: PurityGradeId,
  priorLifespanElixirsConsumed: number,
): number {
  const baseYears = Math.round(25 * Math.pow(3.2, Math.max(0, tier - 1)));
  const purityMult = PURITY_GRADES[purity].potencyMult;
  const diminishing = 1 / (1 + Math.max(0, priorLifespanElixirsConsumed) * 0.6);
  return Math.max(1, Math.round(baseYears * purityMult * diminishing));
}

/**
 * Manually brews an Elixir, rolling Purity Grade based on Crucible Tier, Leyline Harmony,
 * and existing recipe mastery, and advancing mastery toward Automated Spire Graduation (100%).
 */
export function brewElixirManual(params: {
  seed: string;
  category: ElixirCategoryId;
  tier: number;
  crucibleTier: number;
  leylineHarmonyMult: number;
  currentMastery: number;
}): { elixir: CraftedElixir; nextMastery: number; canGraduate: boolean } {
  const tier = Math.max(1, Math.min(10, Math.trunc(params.tier)));
  const rng = createRng(params.seed);

  const skillScore =
    (params.crucibleTier - tier) * 0.14 +
    (params.leylineHarmonyMult - 1.0) * 0.45 +
    params.currentMastery * 0.004;

  const roll = rng.next() + skillScore;
  let purity: PurityGradeId = 'impure';
  if (roll >= 1.18) purity = 'law_veined';
  else if (roll >= 0.92) purity = 'celestial';
  else if (roll >= 0.62) purity = 'pure';
  else if (roll >= 0.28) purity = 'refined';

  const spec = PURITY_GRADES[purity];
  const catMeta = ELIXIR_CATEGORIES.find((c) => c.id === params.category) ?? ELIXIR_CATEGORIES[0]!;
  const nextMastery = Math.min(100, params.currentMastery + rng.int(22, 34));

  const elixir: CraftedElixir = {
    id: `elx-${tier}-${rng.int(1000, 9999)}`,
    name: `Tier ${tier} ${spec.label} ${catMeta.name}`,
    category: params.category,
    tier,
    purity,
    potency: Number((tier * 10 * spec.potencyMult * params.leylineHarmonyMult).toFixed(2)),
    toxicity: spec.toxicityAdded,
    triggeredTribulation: spec.triggersElixirTribulation,
  };

  return {
    elixir,
    nextMastery,
    canGraduate: nextMastery >= 100,
  };
}

/**
 * Graduates a mastered recipe (`mastery >= 100`) to Automated Spire Production.
 */
export function graduateRecipeToSpire(
  record: RecipeMasteryRecord,
  elderName: string,
): { record: RecipeMasteryRecord; graduated: boolean; reason: string } {
  if (record.mastery < 100) {
    return {
      record,
      graduated: false,
      reason: `Recipe mastery is ${record.mastery}% (must reach 100% to automate).`,
    };
  }
  return {
    record: {
      ...record,
      automated: true,
      assignedElder: elderName,
    },
    graduated: true,
    reason: `Graduated ${record.recipeKey} to Automated Apothecary Spire under ${elderName}.`,
  };
}
