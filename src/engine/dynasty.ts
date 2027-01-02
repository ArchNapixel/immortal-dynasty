/**
 * Phase 7 — CK3-Inspired Immortal Clan Hierarchy (`dynasty.ts`)
 *
 * Main Clan → Branch Clans (Cadet Branches) → Distant Sub-Clans,
 * Branch Head vs. Dynasty Patriarch authority, Ancestral Renown,
 * and 5-Tier Permanent Clan Legacy Trees.
 */

import { createRng } from './prng.ts';

export type ClanTierId = 'main_clan' | 'branch_clan' | 'distant_sub_clan';

export type ClanLegacyTreeId =
  | 'bloodline_purity'
  | 'blade_heritage'
  | 'alchemy_lineage'
  | 'grand_diplomacy'
  | 'sovereign_destiny';

export interface ClanBranch {
  readonly id: string;
  readonly name: string;
  readonly tier: ClanTierId;
  readonly parentBranchId: string | null;
  readonly regionName: string;
  readonly branchHeadName: string;
  readonly branchHeadRealm: number;
  readonly powerIndex: number;
  readonly livingKinCount: number;
  readonly bloodlinePurityAvg: number;
  readonly feudingWithBranchId: string | null;
  readonly foundedYear: number;
}

export interface DynastyClanState {
  readonly dynastyName: string;
  readonly ancestralRenown: number;
  readonly patriarchBranchId: string;
  readonly branches: readonly ClanBranch[];
  readonly legacies: Readonly<Record<ClanLegacyTreeId, number>>; // 0..5 each
  readonly warCallActive: boolean;
}

export const CLAN_LEGACY_TREES: readonly {
  readonly id: ClanLegacyTreeId;
  readonly name: string;
  readonly perTierBonus: string;
}[] = Object.freeze([
  { id: 'bloodline_purity', name: 'Bloodline Purity', perTierBonus: '+5% hereditary bloodline purity & Spirit Root roll per tier' },
  { id: 'blade_heritage', name: 'Blade Heritage', perTierBonus: '+6% personal duel & legion attack power per tier' },
  { id: 'alchemy_lineage', name: 'Alchemy Lineage', perTierBonus: '+8% elixir purity & -10% Alchemical Toxicity per tier' },
  { id: 'grand_diplomacy', name: 'Grand Diplomacy', perTierBonus: '+10 House Prestige & +12% Renown gain per tier' },
  { id: 'sovereign_destiny', name: 'Sovereign Destiny', perTierBonus: '+5% breakthrough stability & Fortune chance per tier' },
]);

export function createInitialClanState(dynastyName: string, founderName: string, founderRealm: number): DynastyClanState {
  const mainId = 'branch-main';
  return {
    dynastyName,
    ancestralRenown: 120,
    patriarchBranchId: mainId,
    branches: [
      {
        id: mainId,
        name: `${dynastyName} (Main Clan)`,
        tier: 'main_clan',
        parentBranchId: null,
        regionName: 'Ancestral Leyline Heart',
        branchHeadName: founderName,
        branchHeadRealm: founderRealm,
        powerIndex: Math.max(4, founderRealm * 1.4 + 4),
        livingKinCount: 12,
        bloodlinePurityAvg: 82,
        feudingWithBranchId: null,
        foundedYear: 1,
      },
    ],
    legacies: {
      bloodline_purity: 0,
      blade_heritage: 0,
      alchemy_lineage: 0,
      grand_diplomacy: 0,
      sovereign_destiny: 0,
    },
    warCallActive: false,
  };
}

/**
 * Automatically determines the Dynasty Patriarch — whichever Branch Head commands
 * the highest combined `powerIndex + branchHeadRealm * 0.8`.
 */
export function resolveDynastyPatriarch(clan: DynastyClanState): DynastyClanState {
  if (clan.branches.length === 0) return clan;
  const best = [...clan.branches].sort(
    (a, b) =>
      b.powerIndex + b.branchHeadRealm * 0.8 - (a.powerIndex + a.branchHeadRealm * 0.8),
  )[0]!;
  return {
    ...clan,
    patriarchBranchId: best.id,
  };
}

/**
 * Spawns an autonomous Cadet Branch Clan or Distant Sub-Clan settled on a distant Leyline Vein.
 */
export function foundBranchClan(params: {
  clan: DynastyClanState;
  seed: string;
  parentBranchId: string;
  founderName: string;
  regionName: string;
  worldYear: number;
  headRealm: number;
}): DynastyClanState {
  const rng = createRng(params.seed);
  const parent = params.clan.branches.find((b) => b.id === params.parentBranchId) ?? params.clan.branches[0]!;
  const tier: ClanTierId = parent.tier === 'main_clan' ? 'branch_clan' : 'distant_sub_clan';
  const purityDrop = tier === 'distant_sub_clan' ? 18 : 10;

  const newBranch: ClanBranch = {
    id: `branch-${params.worldYear}-${rng.int(100, 999)}`,
    name: `${params.clan.dynastyName} of ${params.regionName}`,
    tier,
    parentBranchId: parent.id,
    regionName: params.regionName,
    branchHeadName: params.founderName,
    branchHeadRealm: params.headRealm,
    powerIndex: Number((params.headRealm * 1.2 + rng.float(2.5, 5.5)).toFixed(2)),
    livingKinCount: rng.int(6, 18),
    bloodlinePurityAvg: Math.max(10, parent.bloodlinePurityAvg - purityDrop),
    feudingWithBranchId: null,
    foundedYear: params.worldYear,
  };

  return resolveDynastyPatriarch({
    ...params.clan,
    branches: [...params.clan.branches, newBranch],
  });
}

/**
 * Generates yearly Ancestral Renown from living kin and independent Branch Clans.
 */
export function accumulateAncestralRenown(clan: DynastyClanState, years: number): DynastyClanState {
  if (years <= 0) return clan;
  const diplomacyBonus = 1 + clan.legacies.grand_diplomacy * 0.12;
  const yearlyGain = clan.branches.reduce((sum, b) => {
    const tierWeight = b.tier === 'main_clan' ? 1.5 : b.tier === 'branch_clan' ? 2.2 : 1.8;
    return sum + (b.livingKinCount * 0.35 + b.branchHeadRealm * 1.2) * tierWeight;
  }, 0);

  return {
    ...clan,
    ancestralRenown: Math.round(clan.ancestralRenown + yearlyGain * diplomacyBonus * years),
  };
}

/**
 * Spends Ancestral Renown to unlock the next tier (1..5) of a permanent Clan Legacy Tree.
 */
export function unlockClanLegacy(
  clan: DynastyClanState,
  tree: ClanLegacyTreeId,
): { clan: DynastyClanState; unlocked: boolean; reason: string } {
  const currentTier = clan.legacies[tree];
  if (currentTier >= 5) {
    return { clan, unlocked: false, reason: 'Legacy tree already mastered at Tier 5.' };
  }
  const cost = (currentTier + 1) * 150;
  if (clan.ancestralRenown < cost) {
    return { clan, unlocked: false, reason: `Requires ${cost} Ancestral Renown.` };
  }
  return {
    clan: {
      ...clan,
      ancestralRenown: clan.ancestralRenown - cost,
      legacies: {
        ...clan.legacies,
        [tree]: currentTier + 1,
      },
    },
    unlocked: true,
    reason: `Unlocked ${tree.replace('_', ' ')} Tier ${currentTier + 1} (-${cost} Renown).`,
  };
}

/**
 * Dynasty Patriarch Powers: End Inter-Branch Feuds or Call All Branches to War.
 */
export function executePatriarchDecree(
  clan: DynastyClanState,
  decree: 'call_all_to_war' | 'end_feuds' | 'recall_prodigy',
): { clan: DynastyClanState; message: string } {
  if (decree === 'call_all_to_war') {
    return {
      clan: { ...clan, warCallActive: true },
      message: `Dynasty Patriarch summoned all ${clan.branches.length} Clan Branches to total war!`,
    };
  }
  if (decree === 'end_feuds') {
    return {
      clan: {
        ...clan,
        branches: clan.branches.map((b) => ({ ...b, feudingWithBranchId: null })),
      },
      message: 'Dynasty Patriarch enforced Bloodline Peace across all Branch Clans.',
    };
  }
  return {
    clan: {
      ...clan,
      ancestralRenown: Math.max(0, clan.ancestralRenown - 40),
    },
    message: 'Recalled a high-talent Branch Prodigy to the Main Clan sanctum (-40 Renown).',
  };
}
