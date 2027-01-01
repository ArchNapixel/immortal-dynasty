/**
 * Phase 8 — Realm-Capped Secret Realms & Multi-Stage Pocket Dimension Delves (`secretRealms.ts`)
 *
 * Enforces strict `maxEntryRealm` caps so younger prodigies and heirs stay vital in every Era.
 */

import { createRng } from './prng.ts';

export interface SecretRealmSpec {
  readonly id: string;
  readonly name: string;
  readonly minEntryRealm: number;
  readonly maxEntryRealm: number;
  readonly stages: number;
  readonly rewardSummary: string;
}

export interface DelveResult {
  readonly allowed: boolean;
  readonly stagesCleared: number;
  readonly survived: boolean;
  readonly goldLoot: number;
  readonly beastEggFound: boolean;
  readonly relicFound: boolean;
  readonly log: readonly string[];
}

export const SECRET_REALMS: readonly SecretRealmSpec[] = Object.freeze([
  {
    id: 'sr-emerald-grotto',
    name: 'Emerald Foundation Grotto',
    minEntryRealm: 1,
    maxEntryRealm: 10,
    stages: 3,
    rewardSummary: 'Foundation catalysts, Spirit Beast eggs & Era I relics (Cap: Realm 10).',
  },
  {
    id: 'sr-nascent-spire',
    name: 'Shattered Nascent Spire',
    minEntryRealm: 11,
    maxEntryRealm: 20,
    stages: 3,
    rewardSummary: 'Soul-Tempering Elixirs & Ancient Sword Tomes (Cap: Realm 20).',
  },
  {
    id: 'sr-astral-vault',
    name: 'Astral Saint Vault',
    minEntryRealm: 21,
    maxEntryRealm: 40,
    stages: 3,
    rewardSummary: 'Immortal Crystals, Star-Sea charts & Mythic Cores (Cap: Realm 40).',
  },
]);

/**
 * Enforces the Realm Entry Cap and executes a deterministic 3-stage expedition delve.
 */
export function runSecretRealmDelve(params: {
  seed: string;
  realmSpec: SecretRealmSpec;
  delverName: string;
  delverRealm: number;
  pushToInnerVault: boolean;
}): DelveResult {
  if (params.delverRealm < params.realmSpec.minEntryRealm) {
    return {
      allowed: false,
      stagesCleared: 0,
      survived: true,
      goldLoot: 0,
      beastEggFound: false,
      relicFound: false,
      log: [
        `${params.delverName} (Realm ${params.delverRealm}) is below the minimum threshold (Realm ${params.realmSpec.minEntryRealm}) for ${params.realmSpec.name}.`,
      ],
    };
  }

  if (params.delverRealm > params.realmSpec.maxEntryRealm) {
    return {
      allowed: false,
      stagesCleared: 0,
      survived: true,
      goldLoot: 0,
      beastEggFound: false,
      relicFound: false,
      log: [
        `REALM ENTRY CAP REJECTED: ${params.realmSpec.name} rejects anyone above Realm ${params.realmSpec.maxEntryRealm} (${params.delverName} is Realm ${params.delverRealm}). Send a younger prodigy or Heir!`,
      ],
    };
  }

  const rng = createRng(params.seed);
  const log: string[] = [];
  let goldLoot = 0;
  let stagesCleared = 0;
  let beastEggFound = false;
  let relicFound = false;

  const targetStages = params.pushToInnerVault ? params.realmSpec.stages : 2;
  const stageNames = ['Outer Ruin', 'Guardian Trial', 'Inner Sanctum Vault'] as const;

  for (let s = 1; s <= targetStages; s++) {
    const danger = 0.08 * s - (params.delverRealm - params.realmSpec.minEntryRealm) * 0.015;
    if (rng.chance(Math.max(0.03, danger))) {
      log.push(`Stage ${s} (${stageNames[s - 1]}): Ancient trap overwhelmed ${params.delverName}! Forced emergency retreat.`);
      return {
        allowed: true,
        stagesCleared,
        survived: true,
        goldLoot,
        beastEggFound,
        relicFound,
        log,
      };
    }

    stagesCleared = s;
    const loot = rng.int(80, 180) * s;
    goldLoot += loot;
    log.push(`Stage ${s} (${stageNames[s - 1]}) cleared: +${loot} Gold.`);

    if (s === 2 && rng.chance(0.45)) {
      beastEggFound = true;
      log.push('Discovered a dormant Spirit Beast Egg!');
    }
    if (s === 3 && rng.chance(0.65)) {
      relicFound = true;
      log.push('Unsealed an ancient Secret Realm Relic from the Inner Vault!');
    }
  }

  return {
    allowed: true,
    stagesCleared,
    survived: true,
    goldLoot,
    beastEggFound,
    relicFound,
    log,
  };
}
