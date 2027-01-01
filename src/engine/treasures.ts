/**
 * Phase 6 — Fivefold Leyline Harmony, Vein Depletion, Procedural Relics,
 * Celestial Omens, Treasure Karma & Living Provenance Lore (`treasures.ts`).
 */

import type { AffinityId } from './duel.ts';
import { createRng } from './prng.ts';

export type LeylineElement = Exclude<AffinityId, 'neutral'>;

export interface ProvenanceEntry {
  readonly year: number;
  readonly actor: string;
  readonly house: string;
  readonly event: string;
}

export type RelicGradeId = 'mortal' | 'spirit' | 'immortal' | 'divine' | 'primordial';

export interface ProceduralRelic {
  readonly id: string;
  readonly name: string;
  readonly grade: RelicGradeId;
  readonly element: LeylineElement;
  readonly treasureKarma: number;
  readonly celestialOmenBroadcast: boolean;
  readonly provenance: readonly ProvenanceEntry[];
}

export interface LeylineVeinState {
  readonly veinElement: LeylineElement;
  readonly crucibleElement: LeylineElement;
  readonly forgeElement: LeylineElement;
  readonly reservePct: number; // 0..100 (depleted by million-scale legions)
}

/**
 * Generating Cycle from ARCHITECTURE.md:
 * `Verdant → Flame → Stone → Iron → Tide → Verdant`
 */
const GENERATES: Readonly<Record<LeylineElement, LeylineElement>> = Object.freeze({
  verdant: 'flame',
  flame: 'stone',
  stone: 'iron',
  iron: 'tide',
  tide: 'verdant',
});

/**
 * Clashing Cycle:
 * `Verdant × Stone`, `Stone × Tide`, `Tide × Flame`, `Flame × Iron`, `Iron × Verdant`
 */
const CLASHES: Readonly<Record<LeylineElement, LeylineElement>> = Object.freeze({
  verdant: 'stone',
  stone: 'tide',
  tide: 'flame',
  flame: 'iron',
  iron: 'verdant',
});

export function evaluateElementPair(
  source: LeylineElement,
  target: LeylineElement,
): 'generating' | 'neutral' | 'clashing' {
  if (GENERATES[source] === target) return 'generating';
  if (CLASHES[source] === target || CLASHES[target] === source) return 'clashing';
  return 'neutral';
}

/**
 * Computes Fivefold Leyline Harmony multiplier across Vein → Crucible → Forge,
 * scaled by live Vein Reserve (`reservePct`).
 */
export function computeLeylineHarmony(state: LeylineVeinState): {
  multiplier: number;
  status: 'harmonious' | 'balanced' | 'friction';
  summary: string;
} {
  const link1 = evaluateElementPair(state.veinElement, state.crucibleElement);
  const link2 = evaluateElementPair(state.crucibleElement, state.forgeElement);

  let mult = 1.0;
  if (link1 === 'generating') mult *= 1.25;
  else if (link1 === 'clashing') mult *= 0.85;

  if (link2 === 'generating') mult *= 1.25;
  else if (link2 === 'clashing') mult *= 0.85;

  // Depleted veins penalize output
  const depletionFactor = state.reservePct < 25 ? 0.72 : state.reservePct < 50 ? 0.88 : 1.0;
  const finalMult = Number((mult * depletionFactor).toFixed(2));

  const status =
    finalMult >= 1.2 ? 'harmonious' : finalMult < 0.95 ? 'friction' : 'balanced';

  return {
    multiplier: finalMult,
    status,
    summary: `Vein (${state.veinElement}) → Crucible (${state.crucibleElement}) → Forge (${state.forgeElement}): ${finalMult}× (${status}, Reserve ${state.reservePct}%).`,
  };
}

/**
 * Applies yearly Leyline Vein depletion caused by supporting large legions.
 */
export function applyLeylineDepletion(
  state: LeylineVeinState,
  totalLegions: number,
  years: number,
): LeylineVeinState {
  if (totalLegions <= 0 || years <= 0) return state;
  const drain = Math.min(80, Math.round((totalLegions / 50_000) * years * 4));
  return {
    ...state,
    reservePct: Math.max(5, state.reservePct - drain),
  };
}

export function nurtureLeylineVein(state: LeylineVeinState, boostPct = 30): LeylineVeinState {
  return {
    ...state,
    reservePct: Math.min(100, state.reservePct + boostPct),
  };
}

const RELIC_ADJECTIVES = ['Astral', 'Sovereign', 'Verdant', 'Obsidian', 'Sun-Forged', 'Void-Etched'] as const;
const RELIC_NOUNS = ['Chalice', 'Crown', 'Lantern', 'Spear', 'Mirror', 'Tablet'] as const;

/**
 * Spawns a Procedural Relic with Celestial Omen broadcast, Treasure Karma,
 * and initial Dwarf-Fortress-style Provenance Lore.
 */
export function spawnProceduralRelic(params: {
  seed: string;
  era: number;
  worldYear: number;
  discovererHouse: string;
}): ProceduralRelic {
  const rng = createRng(params.seed);
  const element = rng.pick<LeylineElement>(['verdant', 'flame', 'stone', 'iron', 'tide']);

  let grade: RelicGradeId = 'mortal';
  if (params.era >= 8) grade = 'primordial';
  else if (params.era >= 6) grade = 'divine';
  else if (params.era >= 4) grade = 'immortal';
  else if (params.era >= 2) grade = 'spirit';

  const karmaMap: Record<RelicGradeId, number> = {
    mortal: 10,
    spirit: 25,
    immortal: 50,
    divine: 80,
    primordial: 120,
  };

  const name = `${rng.pick(RELIC_ADJECTIVES)} ${rng.pick(RELIC_NOUNS)} of ${element.toUpperCase()}`;
  const omen = grade !== 'mortal';

  return {
    id: `relic-${params.worldYear}-${rng.int(1000, 9999)}`,
    name,
    grade,
    element,
    treasureKarma: karmaMap[grade],
    celestialOmenBroadcast: omen,
    provenance: [
      {
        year: params.worldYear,
        actor: 'Frontier Survey',
        house: params.discovererHouse,
        event: omen
          ? `Unearthed in Year ${params.worldYear} beneath a Celestial Omen, sparking rival covetousness (+${karmaMap[grade]} Treasure Karma).`
          : `Recovered quietly in Year ${params.worldYear} by ${params.discovererHouse}.`,
      },
    ],
  };
}

/**
 * Appends a new historical provenance record to a relic or forged artifact (e.g., slain warlord or theft).
 */
export function appendProvenance(
  provenance: readonly ProvenanceEntry[],
  entry: ProvenanceEntry,
): readonly ProvenanceEntry[] {
  return [...provenance, entry];
}
