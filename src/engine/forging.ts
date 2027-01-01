/**
 * Phase 6 — 10-Tier Artifact Forging (`forging.ts`)
 *
 * 10 Equipment Tiers × 5 Craft Qualities (`Flawed → Heaven-Defying`) for both
 * Hero Gear and Million-Scale Legion Armaments / Siege Cannons / Star-Sea Warships,
 * plus Eternal Flames, Artifact Tribulations, and Living Provenance Lore.
 */

import { createRng } from './prng.ts';
import type { ProvenanceEntry } from './treasures.ts';

export type ForgeTargetKind =
  | 'hero_weapon'
  | 'hero_armor'
  | 'hero_ward'
  | 'legion_armaments'
  | 'siege_cannon'
  | 'star_sea_warship';

export type CraftQualityId =
  | 'flawed'
  | 'tempered'
  | 'masterwork'
  | 'mythic'
  | 'heaven_defying';

export interface CraftQualitySpec {
  readonly id: CraftQualityId;
  readonly label: string;
  readonly powerMult: number;
  readonly triggersArtifactTribulation: boolean;
}

export const CRAFT_QUALITIES: Readonly<Record<CraftQualityId, CraftQualitySpec>> = Object.freeze({
  flawed: { id: 'flawed', label: 'Flawed', powerMult: 0.8, triggersArtifactTribulation: false },
  tempered: { id: 'tempered', label: 'Tempered', powerMult: 1.0, triggersArtifactTribulation: false },
  masterwork: { id: 'masterwork', label: 'Masterwork', powerMult: 1.35, triggersArtifactTribulation: false },
  mythic: { id: 'mythic', label: 'Mythic', powerMult: 1.85, triggersArtifactTribulation: true },
  heaven_defying: { id: 'heaven_defying', label: 'Heaven-Defying', powerMult: 2.6, triggersArtifactTribulation: true },
});

export interface ForgedArtifact {
  readonly id: string;
  readonly name: string;
  readonly kind: ForgeTargetKind;
  readonly tier: number; // 1..10
  readonly quality: CraftQualityId;
  readonly powerMult: number;
  readonly triggeredTribulation: boolean;
  readonly provenance: readonly ProvenanceEntry[];
}

const KIND_LABELS: Readonly<Record<ForgeTargetKind, string>> = Object.freeze({
  hero_weapon: 'Law-Forged Blade',
  hero_armor: 'Aegis Warplate',
  hero_ward: 'Sanctum Barrier Sigil',
  legion_armaments: 'Legion Halberd Panoply',
  siege_cannon: 'Aether-Stone Siege Cannon',
  star_sea_warship: 'Star-Sea Warship',
});

/**
 * Forges a Hero Artifact or Legion War-Engine with Eternal Flame & Leyline Harmony modifiers
 * and stamps its founding Provenance Lore entry.
 */
export function forgeArtifact(params: {
  seed: string;
  kind: ForgeTargetKind;
  tier: number;
  eternalFlameTier: number;
  leylineHarmonyMult: number;
  forgerName: string;
  dynastyName: string;
  worldYear: number;
}): ForgedArtifact {
  const tier = Math.max(1, Math.min(10, Math.trunc(params.tier)));
  const rng = createRng(params.seed);

  const score =
    rng.next() +
    (params.eternalFlameTier - tier) * 0.12 +
    (params.leylineHarmonyMult - 1.0) * 0.45;

  let quality: CraftQualityId = 'flawed';
  if (score >= 1.2) quality = 'heaven_defying';
  else if (score >= 0.9) quality = 'mythic';
  else if (score >= 0.58) quality = 'masterwork';
  else if (score >= 0.25) quality = 'tempered';

  const qSpec = CRAFT_QUALITIES[quality];
  const powerMult = Number((1 + tier * 0.18 * qSpec.powerMult * params.leylineHarmonyMult).toFixed(2));

  const provenance: ProvenanceEntry[] = [
    {
      year: params.worldYear,
      actor: params.forgerName,
      house: params.dynastyName,
      event: `Forged in Year ${params.worldYear} as a Tier ${tier} ${qSpec.label} ${KIND_LABELS[params.kind]}${
        qSpec.triggersArtifactTribulation ? ' amidst an Artifact Tribulation.' : '.'
      }`,
    },
  ];

  return {
    id: `forge-${tier}-${rng.int(1000, 9999)}`,
    name: `T${tier} ${qSpec.label} ${KIND_LABELS[params.kind]}`,
    kind: params.kind,
    tier,
    quality,
    powerMult,
    triggeredTribulation: qSpec.triggersArtifactTribulation,
    provenance,
  };
}
