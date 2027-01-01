/**
 * Phase 3 — Will-Heart (0-100), Inner Demons, Alignment Paths, Non-Lethal Scars,
 * Desperate Lifespan Gambits (<10% remaining), Breakthroughs with Foundation Grades,
 * and Active Tribulation Artifact Sacrifices.
 *
 * Pure, deterministic TypeScript driven by `SeededRng`.
 */

import {
  bn,
  gte,
  mul,
  parseBigNum,
  serializeBigNum,
  sub,
  toNumber,
} from './bignum.ts';
import { handleCharacterDeath } from './mortal.ts';
import { createRng } from './prng.ts';
import {
  type FoundationGradeId,
  FOUNDATION_GRADES,
  getEraForRealm,
  getNextStage,
  getStageStats,
} from './realms.ts';
import { CHRONICLE_MAX_ENTRIES, type ChronicleCategory, type ChronicleEntry, type GameState } from './state.ts';

export type AlignmentPathId = 'righteous' | 'dark' | 'unorthodox';

export type AfflictionId =
  | 'channel_blockage'
  | 'bloodthirsty'
  | 'fractured_will'
  | 'soul_scar'
  | 'extinction_mark';

export interface Affliction {
  readonly id: AfflictionId;
  readonly name: string;
  readonly severity: number; // 1..3
  readonly effectText: string;
  readonly purgeCostGold: number;
}

export type TribulationTacticId =
  | 'body_tank'
  | 'artifact_sacrifice'
  | 'ward_disks'
  | 'rival_lightning_rod';

export type LifespanGambitId = 'blood_burning' | 'stasis_coffin' | 'shell_shedding';

export interface TreasuredArtifact {
  readonly id: string;
  readonly name: string;
  readonly tier: number;
  readonly bonusPercent: number;
}

export interface BreakthroughResult {
  readonly state: GameState;
  readonly outcome: 'success' | 'partial_scar' | 'fatal' | 'blocked';
  readonly chanceUsed: number;
  readonly message: string;
}

export const AFFLICTION_CATALOG: Readonly<Record<AfflictionId, Omit<Affliction, 'severity'>>> =
  Object.freeze({
    channel_blockage: {
      id: 'channel_blockage',
      name: 'Channel Blockage',
      effectText: '-20% Aether absorption until purged.',
      purgeCostGold: 140,
    },
    bloodthirsty: {
      id: 'bloodthirsty',
      name: 'Bloodthirsty',
      effectText: '+10 Blood Karma on breakthroughs; -10 Will-Heart ceiling.',
      purgeCostGold: 180,
    },
    fractured_will: {
      id: 'fractured_will',
      name: 'Fractured Will',
      effectText: '-12% base breakthrough stability until mended.',
      purgeCostGold: 220,
    },
    soul_scar: {
      id: 'soul_scar',
      name: 'Soul Scar',
      effectText: 'Left by Blood-Burning Breakthrough; halves passive Will recovery.',
      purgeCostGold: 300,
    },
    extinction_mark: {
      id: 'extinction_mark',
      name: '1,000-Year Extinction Mark',
      effectText: 'Shell-Shedding curse; invites recurring Extinction Tribulations.',
      purgeCostGold: 800,
    },
  });

function appendChronicle(
  chronicle: readonly ChronicleEntry[],
  year: number,
  category: ChronicleCategory,
  text: string,
): readonly ChronicleEntry[] {
  const next = [...chronicle, { year, category, text }];
  return next.length > CHRONICLE_MAX_ENTRIES ? next.slice(-CHRONICLE_MAX_ENTRIES) : next;
}

export function addAffliction(
  existing: readonly Affliction[],
  id: AfflictionId,
): readonly Affliction[] {
  const found = existing.find((a) => a.id === id);
  if (found) {
    return existing.map((a) =>
      a.id === id ? { ...a, severity: Math.min(3, a.severity + 1) } : a,
    );
  }
  const tpl = AFFLICTION_CATALOG[id];
  return [...existing, { ...tpl, severity: 1 }];
}

/**
 * Organically derives a character's Alignment Path from their actual deeds,
 * techniques, and Karma/Merit ledger rather than a manual toggle.
 * - Dark: High Blood Karma from forbidden grafting, slaughter banners, or rival rods.
 * - Righteous: High Heavenly Merit with low Blood Karma.
 * - Unorthodox: Pragmatic middle ground or mixed merit & blood karma.
 */
export function deriveAlignmentFromActions(
  heavenlyMerit: number,
  bloodKarma: number,
): AlignmentPathId {
  if (bloodKarma >= 25 && bloodKarma >= heavenlyMerit + 15) {
    return 'dark';
  }
  if (heavenlyMerit >= 15 && bloodKarma < 15) {
    return 'righteous';
  }
  return 'unorthodox';
}

export function syncAlignment(state: GameState): GameState {
  const derived = deriveAlignmentFromActions(
    state.character.heavenlyMerit,
    state.character.bloodKarma,
  );
  if (derived === state.alignment) return state;
  return {
    ...state,
    alignment: derived,
    chronicle: appendChronicle(
      state.chronicle,
      state.worldYear,
      'milestone',
      `THE WORLD TAKES NOTE: Through deeds and chosen techniques, ${state.character.name} is now branded on the ${derived.toUpperCase()} Path.`,
    ),
  };
}

/**
 * Purges a Non-Lethal Affliction using gold/resources and restores Will-Heart stability.
 */
export function purgeAffliction(state: GameState, afflictionId: AfflictionId): GameState {
  const target = state.afflictions.find((a) => a.id === afflictionId);
  if (!target) return state;
  const cost = target.purgeCostGold * target.severity;
  if (state.mortalWorld.gold < cost) return state;

  return {
    ...state,
    afflictions: state.afflictions.filter((a) => a.id !== afflictionId),
    character: {
      ...state.character,
      willHeart: Math.min(100, state.character.willHeart + 10),
    },
    mortalWorld: {
      ...state.mortalWorld,
      gold: state.mortalWorld.gold - cost,
    },
    chronicle: appendChronicle(
      state.chronicle,
      state.worldYear,
      'milestone',
      `Purged ${target.name} (-${cost} Gold, +10 Will-Heart).`,
    ),
  };
}

/**
 * Meditates to calm Inner Demons and restore Will-Heart stability.
 */
export function meditateWillHeart(state: GameState): GameState {
  if (state.gameOver) return state;
  const hasSoulScar = state.afflictions.some((a) => a.id === 'soul_scar');
  const gain = hasSoulScar ? 8 : 16;
  const demonsCleared = Math.min(state.innerDemons, 1);

  return {
    ...state,
    innerDemons: Math.max(0, state.innerDemons - demonsCleared),
    character: {
      ...state.character,
      willHeart: Math.min(100, state.character.willHeart + gain),
    },
    chronicle: appendChronicle(
      state.chronicle,
      state.worldYear,
      'milestone',
      `${state.character.name} stilled their mind (+${gain} Will-Heart${demonsCleared ? ', quelled 1 Inner Demon' : ''}).`,
    ),
  };
}

/**
 * Checks if `<10%` lifespan remains (unlocking Desperate Lifespan Gambits).
 */
export function isLifespanCritical(state: GameState): boolean {
  if (state.character.realm === 0) return false;
  const maxLife = toNumber(parseBigNum(state.character.maxLifespanYears));
  if (!Number.isFinite(maxLife) || maxLife <= 0) return false;
  const remainingFraction = (maxLife - state.character.ageYears) / maxLife;
  return remainingFraction < 0.1;
}

/**
 * Triggers one of the 3 Desperate Lifespan Gambits when `<10%` lifespan remains.
 */
export function triggerLifespanGambit(
  state: GameState,
  gambit: LifespanGambitId,
): { state: GameState; succeeded: boolean; message: string } {
  if (state.gameOver) {
    return { state, succeeded: false, message: 'Dynasty has already fallen.' };
  }
  if (!isLifespanCritical(state)) {
    return {
      state,
      succeeded: false,
      message: 'Desperate Lifespan Gambits unlock only below 10% remaining lifespan (Realm 1+).',
    };
  }

  switch (gambit) {
    case 'blood_burning': {
      const stage = getStageStats(
        state.character.realm,
        state.character.subRealm,
        state.character.foundation,
      );
      const next: GameState = {
        ...state,
        afflictions: addAffliction(state.afflictions, 'soul_scar'),
        character: {
          ...state.character,
          currentAether: serializeBigNum(stage.aetherRequired),
          willHeart: Math.max(0, state.character.willHeart - 12),
        },
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'breakthrough',
          `BLOOD-BURNING GAMBIT: ${state.character.name} ignited their vital essence to fill their Aether pool for an emergency breakthrough — suffering a permanent Soul Scar!`,
        ),
      };
      return {
        state: next,
        succeeded: true,
        message: 'Aether Pool surged to 100% for emergency breakthrough (inflicted Soul Scar).',
      };
    }

    case 'stasis_coffin': {
      const next: GameState = {
        ...state,
        stasisActive: !state.stasisActive,
        unattendedDrift: Math.min(100, state.unattendedDrift + 20),
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'dynasty',
          state.stasisActive
            ? `${state.character.name} unsealed the Stasis Coffin and resumed active rule.`
            : `STASIS COFFIN: ${state.character.name} froze their aging in a Stasis Coffin — Regent autopilot engaged (+20 Unattended Drift).`,
        ),
      };
      return {
        state: next,
        succeeded: true,
        message: next.stasisActive
          ? 'Entered Stasis Coffin (aging frozen, higher coup risk).'
          : 'Exited Stasis Coffin.',
      };
    }

    case 'shell_shedding': {
      const currentMax = parseBigNum(state.character.maxLifespanYears);
      const bonusYears = bn(1000 * (state.shellShedCount + 1));
      const newMax = bn(toNumber(currentMax) + toNumber(bonusYears));
      const next: GameState = {
        ...state,
        shellShedCount: state.shellShedCount + 1,
        afflictions: addAffliction(state.afflictions, 'extinction_mark'),
        character: {
          ...state.character,
          maxLifespanYears: serializeBigNum(newMax),
          willHeart: Math.max(0, state.character.willHeart - 15),
        },
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'breakthrough',
          `SHELL-SHEDDING HOLLOW IMMORTAL: ${state.character.name} shed their decaying mortal shell (+${toNumber(bonusYears)} yrs lifespan), incurring the 1,000-Year Extinction Mark!`,
        ),
      };
      return {
        state: next,
        succeeded: true,
        message: `Shed mortal shell for +${toNumber(bonusYears)} years (incurred Extinction Mark).`,
      };
    }
  }
}

/**
 * Attempts a cultivation breakthrough to the next Sub-Realm or Major Realm.
 * Supports Foundation Grade selection, Active Tribulation Artifact Sacrifices,
 * and Non-Lethal Scars on partial failures.
 */
export function attemptBreakthrough(
  state: GameState,
  options: {
    targetFoundation?: FoundationGradeId;
    tactic?: TribulationTacticId;
    sacrificeArtifactId?: string;
  } = {},
): BreakthroughResult {
  if (state.gameOver) {
    return { state, outcome: 'blocked', chanceUsed: 0, message: 'Dynasty has already fallen.' };
  }
  if (state.character.realm === 0) {
    return {
      state,
      outcome: 'blocked',
      chanceUsed: 0,
      message: 'Mortal characters must cross into Realm 1 via an Awakening Pathway first.',
    };
  }

  const currentStage = getStageStats(
    state.character.realm,
    state.character.subRealm,
    state.character.foundation,
  );
  const nextCoords = getNextStage(state.character.realm, state.character.subRealm);
  if (!nextCoords) {
    return {
      state,
      outcome: 'blocked',
      chanceUsed: 0,
      message: 'Already reached Realm 100 Layer 10 (Limitless Omniscient Sovereign).',
    };
  }

  const isMajorCrossing = nextCoords.realm > state.character.realm;
  const chosenFoundation: FoundationGradeId = isMajorCrossing
    ? options.targetFoundation ?? state.character.foundation
    : state.character.foundation;

  // Foundation Aether cost modifier (Cracked costs less; Chaos costs significantly more)
  const foundationCostMult: Record<FoundationGradeId, number> = {
    cracked: 0.7,
    mortal: 1.0,
    earth: 1.25,
    heaven: 1.6,
    flawless: 2.1,
    chaos: 3.0,
  };

  const requiredAether = isMajorCrossing
    ? mul(currentStage.aetherRequired, foundationCostMult[chosenFoundation])
    : currentStage.aetherRequired;

  const currentAether = parseBigNum(state.character.currentAether);
  if (!gte(currentAether, requiredAether)) {
    return {
      state,
      outcome: 'blocked',
      chanceUsed: 0,
      message: `Insufficient Aether for ${FOUNDATION_GRADES[chosenFoundation].label} breakthrough.`,
    };
  }

  const rng = createRng(state.seed, state.rngState);
  let chance = currentStage.baseBreakthroughChance;

  // Will-Heart, Merit, Blood Karma & Affliction modifiers
  chance += (state.character.willHeart - 60) * 0.003;
  chance += Math.min(0.12, state.character.heavenlyMerit * 0.0015);
  chance -= Math.min(0.18, state.character.bloodKarma * 0.002);
  chance -= state.innerDemons * 0.05;
  if (state.afflictions.some((a) => a.id === 'fractured_will')) {
    chance -= 0.12;
  }

  // Active Tribulation Tactics on Major Realm crossings
  let remainingArtifacts = state.artifacts;
  let goldAfter = state.mortalWorld.gold;
  let karmaDelta = 0;
  let tacticNote = '';

  const tactic = options.tactic ?? 'body_tank';
  if (isMajorCrossing) {
    if (tactic === 'artifact_sacrifice') {
      const sacrifice = options.sacrificeArtifactId
        ? state.artifacts.find((a) => a.id === options.sacrificeArtifactId)
        : state.artifacts[0];
      if (!sacrifice) {
        return {
          state,
          outcome: 'blocked',
          chanceUsed: 0,
          message: 'No Treasured Artifact available to sacrifice against the Tribulation.',
        };
      }
      remainingArtifacts = state.artifacts.filter((a) => a.id !== sacrifice.id);
      chance += sacrifice.bonusPercent / 100;
      tacticNote = ` (sacrificed ${sacrifice.name} to absorb lightning)`;
    } else if (tactic === 'ward_disks') {
      if (goldAfter < 150) {
        return {
          state,
          outcome: 'blocked',
          chanceUsed: 0,
          message: 'Requires 150 Gold to deploy Citadel Ward Disks.',
        };
      }
      goldAfter -= 150;
      chance += 0.16;
      tacticNote = ' (deployed Ward Disks)';
    } else if (tactic === 'rival_lightning_rod') {
      chance += 0.22;
      karmaDelta += 25;
      tacticNote = ' (channeled a captured rival as a lightning rod, +25 Blood Karma)';
    }
  }

  const finalChance = Math.max(0.05, Math.min(0.98, Number(chance.toFixed(3))));
  const roll = rng.next();
  const leftoverAether = sub(currentAether, requiredAether);

  if (roll <= finalChance) {
    const nextStage = getStageStats(nextCoords.realm, nextCoords.subRealm, chosenFoundation);
    // Scale yearly Aether absorption cleanly with the new stage
    const nextRate = mul(nextStage.aetherPool, 0.32);
    const nextPeakRealm = Math.max(state.peakRealm, nextCoords.realm);
    const nextPeakSub =
      nextCoords.realm > state.peakRealm
        ? nextCoords.subRealm
        : nextCoords.realm === state.peakRealm
          ? Math.max(state.peakSubRealm, nextCoords.subRealm)
          : state.peakSubRealm;

    const lawIntent =
      state.lawIntent ??
      (nextCoords.realm >= 11
        ? state.alignment === 'dark'
          ? 'Law of Slaughter'
          : state.alignment === 'righteous'
            ? 'Law of the Unyielding Mountain'
            : 'Law of Myriad Elixirs'
        : null);

    const nextState: GameState = syncAlignment({
      ...state,
      rngState: rng.getState(),
      era: getEraForRealm(nextCoords.realm).id,
      peakRealm: nextPeakRealm,
      peakSubRealm: nextPeakSub,
      artifacts: remainingArtifacts,
      lawIntent,
      character: {
        ...state.character,
        realm: nextCoords.realm,
        subRealm: nextCoords.subRealm,
        foundation: chosenFoundation,
        maxLifespanYears: serializeBigNum(nextStage.maxLifespanYears),
        currentAether: serializeBigNum(leftoverAether),
        aetherRatePerYear: serializeBigNum(nextRate),
        willHeart: Math.min(100, state.character.willHeart + (isMajorCrossing ? 8 : 3)),
        bloodKarma: state.character.bloodKarma + karmaDelta,
      },
      mortalWorld: {
        ...state.mortalWorld,
        gold: goldAfter,
      },
      chronicle: appendChronicle(
        state.chronicle,
        state.worldYear,
        'breakthrough',
        `BREAKTHROUGH: ${state.character.name} ascended to ${nextStage.displayName} [${FOUNDATION_GRADES[chosenFoundation].label}]${tacticNote}!`,
      ),
    });

    return {
      state: nextState,
      outcome: 'success',
      chanceUsed: finalChance,
      message: `Ascended to ${nextStage.displayName}!`,
    };
  }

  // Failure path: Non-Lethal Afflictions unless Will-Heart collapses on a Major Tribulation
  const fatalRoll = isMajorCrossing && state.character.willHeart <= 20 && rng.chance(0.5);
  const partialState: GameState = {
    ...state,
    rngState: rng.getState(),
    artifacts: remainingArtifacts,
    innerDemons: state.innerDemons + 1,
    mortalWorld: { ...state.mortalWorld, gold: goldAfter },
    character: {
      ...state.character,
      currentAether: serializeBigNum(mul(currentAether, 0.45)),
      willHeart: Math.max(0, state.character.willHeart - 15),
      bloodKarma: state.character.bloodKarma + karmaDelta,
    },
  };

  if (fatalRoll) {
    const dead = handleCharacterDeath(
      partialState,
      `Shattered by ${currentStage.realmName} Heavenly Tribulation`,
    );
    return {
      state: dead,
      outcome: 'fatal',
      chanceUsed: finalChance,
      message: 'Tribulation shattered body and soul!',
    };
  }

  const scarId = rng.pick(['channel_blockage', 'fractured_will', 'bloodthirsty'] as const);
  const scarred: GameState = {
    ...partialState,
    rngState: rng.getState(),
    afflictions: addAffliction(partialState.afflictions, scarId),
    chronicle: appendChronicle(
      partialState.chronicle,
      partialState.worldYear,
      'breakthrough',
      `TRIBULATION SCAR: ${partialState.character.name} failed the ${currentStage.displayName} crossing${tacticNote}, surviving with ${AFFLICTION_CATALOG[scarId].name} (+1 Inner Demon).`,
    ),
  };

  return {
    state: scarred,
    outcome: 'partial_scar',
    chanceUsed: finalChance,
    message: `Survived failed breakthrough with non-lethal ${AFFLICTION_CATALOG[scarId].name}.`,
  };
}
