/**
 * Phase 2 — Tier 0 Mortal World, Starting Life Origins, Founder Origin Relics,
 * 5 Mortal-to-Immortal Awakening Pathways, Tier-0 Destiny Pity,
 * Live Lifespan Clock, Strict Designated-Heir Rule, Zero Plot Armor & Dynasty Epitaph.
 *
 * Pure, deterministic TypeScript driven by `SeededRng` — zero UI coupling.
 */

import { accumulateQi, bn, parseBigNum, serializeBigNum, toNumber } from './bignum.ts';
import { createRng, type SeededRng } from './prng.ts';
import {
  type FoundationGradeId,
  getEraForRealm,
  getMortalRankStats,
  getStageStats,
} from './realms.ts';
import { deriveAlignmentFromActions } from './will.ts';
import {
  CHRONICLE_MAX_ENTRIES,
  type CharacterSaveState,
  type ChronicleCategory,
  type ChronicleEntry,
  type FounderOriginId,
  type GameState,
  type OriginRelicId,
} from './state.ts';

export type HeirLawId = 'eldest' | 'highest_talent' | 'chosen';

export type AwakeningPathwayId =
  | 'bloodline_inheritance'
  | 'fated_treasure'
  | 'forced_cleansing'
  | 'body_path_shatter'
  | 'forbidden_grafting';

export type AetherRootQuality = 'none' | 'impure' | 'dual' | 'celestial' | 'mutant';

export interface OriginDefinition {
  readonly id: FounderOriginId;
  readonly name: string;
  readonly subtitle: string;
  readonly startingAge: number;
  readonly startsAscendant: boolean;
  readonly startingRealm: number;
  readonly startingMortalRank: number;
  readonly startingGold: number;
  readonly startingEstates: number;
  readonly startingGuards: number;
  readonly hasAetherRoot: boolean;
  readonly rootQuality: AetherRootQuality;
  readonly description: string;
}

export interface RelicDefinition {
  readonly id: OriginRelicId;
  readonly name: string;
  readonly aspect: string;
  readonly boon: string;
  readonly drawback: string;
}

export interface PathwayDefinition {
  readonly id: AwakeningPathwayId;
  readonly name: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly requirementsText: string;
}

export interface FamilyMember {
  readonly id: string;
  readonly name: string;
  readonly relation: 'spouse' | 'child';
  readonly ageYears: number;
  readonly maxLifespanYears: number;
  readonly alive: boolean;
  readonly causeOfDeath: string | null;
  readonly hasAetherRoot: boolean;
  readonly rootQuality: AetherRootQuality;
  readonly martialRank: number;
  readonly realm: number;
  readonly subRealm: number;
  readonly talentScore: number; // 1..100
  readonly bornYear: number;
}

export interface AncestorMemorial {
  readonly id: string;
  readonly name: string;
  readonly generation: number;
  readonly title: string;
  readonly bornYear: number;
  readonly diedYear: number;
  readonly ageAtDeath: number;
  readonly peakRealm: number;
  readonly peakSubRealm: number;
  readonly peakMortalRank: number;
  readonly causeOfDeath: string;
  readonly epitaphLine: string;
}

export type ActiveFocusId =
  | 'play_explore'
  | 'study_letters'
  | 'help_family'
  | 'martial_tempering'
  | 'estate_stewardship'
  | 'quiet_contemplation';

export type OrderRankId =
  | 'none'
  | 'handyman'
  | 'outer_disciple'
  | 'inner_disciple'
  | 'core_disciple'
  | 'rogue_cultivator';

export interface LifeEventChoice {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
  readonly effects?: {
    readonly goldDelta?: number;
    readonly willDelta?: number;
    readonly meritDelta?: number;
    readonly karmaDelta?: number;
    readonly prestigeDelta?: number;
    readonly resonanceDelta?: number;
    readonly martialDelta?: number;
  };
}

export interface LifeEventPopup {
  readonly id: string;
  readonly kind: 'root_ceremony' | 'order_recruit' | 'childhood' | 'youth' | 'adulthood';
  readonly age: number;
  readonly title: string;
  readonly body: string;
  readonly rolledRoot?: AetherRootQuality;
  readonly choices: readonly LifeEventChoice[];
}

export interface MortalWorldState {
  readonly gold: number;
  readonly estates: number;
  readonly guards: number;
  readonly mortalPrestige: number;
  readonly martialProgress: number; // 0..100 toward next mortal rank
  /** Passive activity focus advanced by time-skipping (+1m/+3m/+6m/+1y). */
  readonly activeFocus: ActiveFocusId;
  /** Major Activity charges remaining (max 2/year, refreshed by advancing time). */
  readonly activitiesRemaining: number;
  /** True when Martial Mastery hits 100% at Rank 2..4 and requires a Combat Trial victory to promote. */
  readonly rankTrialPending: boolean;
  /** Whether the Age 10 Aether Root Testing Ceremony has occurred. */
  readonly rootTested: boolean;
  /** Current Arcane Order / Sect membership rank. */
  readonly orderRank: OrderRankId;
  readonly orderName: string | null;
  readonly orderContribution: number;
  /** BitLife-style modal decision event waiting for player choice. */
  readonly pendingEvent: LifeEventPopup | null;
  /** Hidden Tier-0 Destiny Pity meter (`0..100`). At 100, guarantees a Threshold Catalyst. */
  readonly aetherResonance: number;
  readonly catalystUnlocked: AwakeningPathwayId | null;
  readonly hasAetherRoot: boolean;
  readonly rootQuality: AetherRootQuality;
  readonly activeCrisis: MortalCrisis | null;
  readonly completedPathway: AwakeningPathwayId | null;
}

export interface MortalCrisis {
  readonly id: string;
  readonly title: string;
  readonly kind: 'war' | 'famine' | 'plague' | 'bandits' | 'chasm_encounter' | 'catalyst';
  readonly description: string;
  readonly year: number;
  readonly choices: readonly MortalCrisisChoice[];
}

export interface MortalCrisisChoice {
  readonly id: string;
  readonly label: string;
  readonly hint: string;
}

export interface DynastyEpitaph {
  readonly dynastyName: string;
  readonly founderName: string;
  readonly finalRulerName: string;
  readonly yearsSurvived: number;
  readonly generations: number;
  readonly peakRealm: number;
  readonly peakSubRealm: number;
  readonly peakMortalRank: number;
  readonly causeOfFall: string;
  readonly origin: FounderOriginId;
  readonly relic: OriginRelicId;
  readonly hardcoreSolo: boolean;
  readonly ancestorsCount: number;
  readonly epitaphSummary: string;
}

export const STARTING_ORIGINS: readonly OriginDefinition[] = Object.freeze([
  {
    id: 'mortal_child',
    name: 'Mortal Child',
    subtitle: 'Commoner / Frontier Orphan (Age 0)',
    startingAge: 0,
    startsAscendant: false,
    startingRealm: 0,
    startingMortalRank: 1,
    startingGold: 15,
    startingEstates: 0,
    startingGuards: 0,
    hasAetherRoot: false,
    rootQuality: 'none',
    description:
      'Begin in a humble frontier village with zero arcane power. Survive mortal hardship, master steel, and forge a gateway onto the Immortal Path.',
  },
  {
    id: 'mortal_noble',
    name: 'Mortal Noble Heir',
    subtitle: 'Feudal House Scion',
    startingAge: 16,
    startsAscendant: false,
    startingRealm: 0,
    startingMortalRank: 2,
    startingGold: 320,
    startingEstates: 2,
    startingGuards: 25,
    hasAetherRoot: false,
    rootQuality: 'none',
    description:
      'Command feudal estates, coin, and sworn retainers—yet remain completely mortal until your bloodline uncovers an Aether Vein or catalyst.',
  },
  {
    id: 'wandering_prodigy',
    name: 'Wandering Martial Prodigy',
    subtitle: 'Mundane Blade Master',
    startingAge: 18,
    startsAscendant: false,
    startingRealm: 0,
    startingMortalRank: 3,
    startingGold: 80,
    startingEstates: 0,
    startingGuards: 4,
    hasAetherRoot: false,
    rootQuality: 'none',
    description:
      'Start as a seasoned Knight/Duelist amid feudal border wars—closest to shattering mortal limits through flesh and blood.',
  },
  {
    id: 'minor_order',
    name: 'Initiate of a Minor Order',
    subtitle: 'Threshold of Realm 1',
    startingAge: 16,
    startsAscendant: true,
    startingRealm: 1,
    startingMortalRank: 0,
    startingGold: 150,
    startingEstates: 1,
    startingGuards: 10,
    hasAetherRoot: true,
    rootQuality: 'impure',
    description:
      'Step directly onto Realm 1 (Body Tempering) with an awakened Aether Root and modest order backing.',
  },
  {
    id: 'immortal_born',
    name: 'Immortal-Born Child',
    subtitle: 'High-Realm Bloodline',
    startingAge: 14,
    startsAscendant: true,
    startingRealm: 2,
    startingMortalRank: 0,
    startingGold: 900,
    startingEstates: 3,
    startingGuards: 40,
    hasAetherRoot: true,
    rootQuality: 'dual',
    description:
      'Born into an established arcane lineage with innate dual-element talent—skipping early mortality for immediate court intrigue.',
  },
]);

export const ORIGIN_RELICS: readonly RelicDefinition[] = Object.freeze([
  {
    id: 'emerald_dew_vial',
    name: 'Emerald Dew Vial',
    aspect: 'Alchemy',
    boon: 'Matures Spirit Herbs 100× faster and boosts Catalyst discovery.',
    drawback: 'If exposed, triggers severe Treasure Karma.',
  },
  {
    id: 'sovereign_mirror',
    name: 'Cracked Sovereign Mirror',
    aspect: 'Wealth',
    boon: 'Duplicates coin, Aether Stones, or Artifacts for steep trade leverage.',
    drawback: 'Costs Aether and lifespan on high-tier duplications.',
  },
  {
    id: 'archmaster_ring',
    name: "Withered Archmaster's Ring",
    aspect: 'Mentor',
    boon: 'Houses a dormant Soul Remnant who accelerates martial & arcane insight.',
    drawback: 'Hides an agenda once it recovers 50% strength.',
  },
  {
    id: 'rune_tablet',
    name: 'Heaven-Defying Rune Tablet',
    aspect: 'Comprehension',
    boon: 'Boosts Law Comprehension, martial breakthroughs, and Aether Resonance.',
    drawback: 'Invites harsher Heavenly Tribulations.',
  },
  {
    id: 'slaughter_banner',
    name: 'Crimson Slaughter Banner',
    aspect: 'Dark Path',
    boon: 'Extracts fallen enemy souls and accelerates Forbidden Grafting.',
    drawback: 'Starts with permanent Blood Karma (+30).',
  },
  {
    id: 'true_mortal',
    name: 'True Mortal Origin',
    aspect: 'Hardcore',
    boon: 'Higher Heavenly Merit (+25) and a prestigious Dynasty Epitaph mark.',
    drawback: 'Zero starting relic assistance.',
  },
]);

export const AWAKENING_PATHWAYS: readonly PathwayDefinition[] = Object.freeze([
  {
    id: 'bloodline_inheritance',
    name: 'Generational Aether Root Inheritance',
    shortLabel: 'Bloodline Gamble',
    description:
      'Marry into arcane-touched lines and raise progeny until your designated Heir awakens a latent Aether Root.',
    requirementsText: 'Designate a living Heir born with an Aether Root, then pass the torch.',
  },
  {
    id: 'fated_treasure',
    name: 'Fated Treasure Awakening',
    shortLabel: 'Fated Treasure',
    description:
      'Consume a Celestial Spirit Fruit or Root-Ignition Elixir uncovered during expeditions or auctions.',
    requirementsText: 'Unlock Fated Treasure catalyst (or reach 100% Destiny Resonance) + 120 Gold.',
  },
  {
    id: 'forced_cleansing',
    name: 'Forced Channel Cleansing',
    shortLabel: 'Archmaster Oath',
    description:
      'Earn the favor or oath-debt of a passing High-Realm Archmaster who forcibly carves an Aether Root into your meridians.',
    requirementsText: 'Mortal Prestige >= 45 (or Catalyst) + Will-Heart >= 50 (costs 25 Will-Heart).',
  },
  {
    id: 'body_path_shatter',
    name: 'Shattering Mortal Limits Through Flesh',
    shortLabel: 'Body-Path Entry',
    description:
      'Push Peak Mortal Martial Grandmaster to the brink with Spirit Beast blood baths until your flesh cracks open Realm 1.',
    requirementsText: 'Reach Rank 5 (Peak Martial Grandmaster) + 180 Gold (risks 15% lifespan burn).',
  },
  {
    id: 'forbidden_grafting',
    name: 'Forbidden / Unorthodox Grafting',
    shortLabel: 'Forbidden Graft',
    description:
      'Fuse a slain Spirit Beast core or swear a Dark Pact for immediate entry onto Realm 1.',
    requirementsText: 'Available anytime at Rank >= 2 (adds +45 Blood Karma, -20 Will-Heart, Cracked Foundation).',
  },
]);

const FIRST_NAMES = [
  'Alaric',
  'Seraphina',
  'Cassian',
  'Lyra',
  'Theron',
  'Isolde',
  'Garrick',
  'Rowan',
  'Valeria',
  'Kaelen',
  'Mira',
  'Dorian',
  'Vesper',
  'Cedric',
  'Elara',
  'Soren',
] as const;

const SPOUSE_HOUSES = [
  'House Ashbourne',
  'House Veyra',
  'House Thornwell',
  'Silverbrook Lineage',
  'Ironcrest Clan',
  'Dawnspire Arcane House',
] as const;

export function getOriginDef(id: FounderOriginId): OriginDefinition {
  return STARTING_ORIGINS.find((o) => o.id === id) ?? STARTING_ORIGINS[0]!;
}

export function getRelicDef(id: OriginRelicId): RelicDefinition {
  return ORIGIN_RELICS.find((r) => r.id === id) ?? ORIGIN_RELICS[0]!;
}

export function createInitialMortalWorld(originId: FounderOriginId): MortalWorldState {
  const origin = getOriginDef(originId);
  return {
    gold: origin.startingGold,
    estates: origin.startingEstates,
    guards: origin.startingGuards,
    mortalPrestige: originId === 'mortal_noble' ? 25 : originId === 'wandering_prodigy' ? 15 : 5,
    martialProgress: 0,
    activeFocus: 'martial_tempering',
    activitiesRemaining: 2,
    rankTrialPending: false,
    rootTested: origin.startsAscendant,
    orderRank: originId === 'minor_order' ? 'outer_disciple' : originId === 'immortal_born' ? 'inner_disciple' : 'none',
    orderName:
      originId === 'minor_order'
        ? 'Ashvale Frontier Order'
        : originId === 'immortal_born'
          ? 'Sovereign Bloodline Court'
          : null,
    orderContribution: 0,
    pendingEvent: null,
    aetherResonance: origin.hasAetherRoot ? 100 : 0,
    catalystUnlocked: null,
    hasAetherRoot: origin.hasAetherRoot,
    rootQuality: origin.rootQuality,
    activeCrisis: null,
    completedPathway: origin.startsAscendant ? 'bloodline_inheritance' : null,
  };
}

/**
 * Deterministically rolls a mortal character's innate Aether Root at the Age 10 Testing Ceremony:
 * ~40% None (Rootless), ~46% Trash/Impure (dominant awakened root), ~10% Dual, ~3% Celestial, ~1% Mutant.
 */
export function rollInnateAetherRoot(seed: string, originId: FounderOriginId): AetherRootQuality {
  const rng = createRng(`${seed}:root-ceremony`);
  // Noble/Prodigy lines have slightly higher arcane blood traces
  const originShift = originId === 'mortal_noble' ? 0.05 : originId === 'wandering_prodigy' ? 0.02 : 0;
  const roll = Math.min(0.999, rng.next() + originShift);

  if (roll >= 0.99) return 'mutant';
  if (roll >= 0.96) return 'celestial';
  if (roll >= 0.86) return 'dual';
  if (roll >= 0.40) return 'impure';
  return 'none';
}

/**
 * Builds the realistic, merit-and-root-gated Age 10 Testing Ceremony popup.
 * A Trash/Impure root NEVER gets a free ticket into a Great House!
 */
export function buildRootTestingCeremony(state: GameState, forcedRoot?: AetherRootQuality): LifeEventPopup {
  const rolledRoot = forcedRoot ?? rollInnateAetherRoot(state.seed, state.founderOrigin);
  const age = Math.floor(state.character.ageYears);
  const isNoble = state.founderOrigin === 'mortal_noble';

  if (rolledRoot === 'none') {
    return {
      id: `ceremony-${state.worldYear}`,
      kind: 'root_ceremony',
      age,
      title: 'Age 10 · The Testing Stone Remains Dark',
      body: `A traveling envoy pressed ${state.character.name}'s palm to the Aether Testing Stone. Not a single spark answered. The envoy turned away without a word—zero Orders will accept a rootless mortal. Only the 5 Mortal-to-Immortal Pathways remain.`,
      rolledRoot,
      choices: [
        {
          id: 'accept_mortal_path',
          label: 'Clench Your Fists & Walk the Mortal Path',
          hint: 'Zero Order invites — carve your own path (+10 Will-Heart, +10% Resonance)',
        },
      ],
    };
  }

  if (rolledRoot === 'impure') {
    const choices: LifeEventChoice[] = [
      {
        id: 'join_handyman',
        label: 'Enter Ashvale Frontier Order as a Handyman / Menial Laborer',
        hint: 'Realistic Trash-Root start: sweep halls, tend herbs, earn Contribution to climb to Outer Disciple',
      },
      {
        id: 'go_rogue',
        label: 'Refuse Servitude — Walk the Rogue Cultivator Path',
        hint: 'Stay independent at Realm 1 L1 with slow Aether rate & zero Order protection',
      },
    ];
    if (isNoble) {
      choices.push({
        id: 'noble_bribe_outer',
        label: 'Spend 200 Gold & House Favors for an Outer Gate Seat',
        hint: 'Mortal Noble privilege: buy Outer Disciple entry in a Minor Order (-200 Gold)',
      });
    }
    return {
      id: `ceremony-${state.worldYear}`,
      kind: 'root_ceremony',
      age,
      title: 'Age 10 · Faint Five-Element Impure Root (Trash Grade)',
      body: `The Testing Stone gave a muddy, five-colored flicker. Great Houses and Major Orders rejected ${state.character.name} on the spot. Only a struggling frontier order is willing to take you as a menial Handyman.`,
      rolledRoot,
      choices,
    };
  }

  if (rolledRoot === 'dual') {
    return {
      id: `ceremony-${state.worldYear}`,
      kind: 'root_ceremony',
      age,
      title: 'Age 10 · Dual-Element Aether Root Awakened',
      body: `Twin hues of Aether shone cleanly from the Testing Stone! Ashvale Frontier Order offered an immediate Outer Disciple robe, while Ironcrest Great House granted a token to attempt their competitive Outer Court Exam.`,
      rolledRoot,
      choices: [
        {
          id: 'join_minor_outer',
          label: 'Accept Ashvale Frontier Order (Outer Disciple)',
          hint: 'Guaranteed entry into Realm 1 L1 with steady Order backing',
        },
        {
          id: 'exam_great_house',
          label: 'Attempt Ironcrest Great House Entrance Exam',
          hint: '65% pass odds for Great House Outer Court (+40% Aether rate); failure leaves you Rogue',
        },
      ],
    };
  }

  // Celestial or Mutant Root — Genuine Bidding War!
  return {
    id: `ceremony-${state.worldYear}`,
    kind: 'root_ceremony',
    age,
    title:
      rolledRoot === 'mutant'
        ? 'Age 10 · World-Shaking Mutant Aether Root!'
        : 'Age 10 · Single Celestial Aether Root!',
    body: `A pillar of pure radiance pierced the clouds above the Testing Stone! Elders from rival powers immediately arrived to bid for ${state.character.name}'s allegiance—though envious prodigies already glare from the shadows.`,
    rolledRoot,
    choices: [
      {
        id: 'join_minor_core',
        label: 'Ashvale Order · Direct Core Heir',
        hint: 'Huge resources & safety in a smaller pond (+200 Gold, Earth Foundation)',
      },
      {
        id: 'join_great_inner',
        label: 'Ironcrest Great House · Inner Disciple',
        hint: 'Elite Aether Vein (+65% Aether rate, Earth Foundation, fierce rivals)',
      },
      {
        id: 'join_wandering_elder',
        label: 'Wandering Archmaster · Secret Direct Apprentice',
        hint: 'Heaven Foundation + high comprehension, zero political shield',
      },
    ],
  };
}

/**
 * Resolves a BitLife-style `LifeEventPopup` (Testing Ceremony, Order Recruitment, or yearly life event).
 */
export function resolveLifeEventPopup(state: GameState, choiceId: string): GameState {
  const ev = state.mortalWorld.pendingEvent;
  if (!ev || state.gameOver) return state;

  const rng = createRng(state.seed, state.rngState);
  let next: GameState = {
    ...state,
    rngState: rng.getState(),
    mortalWorld: { ...state.mortalWorld, pendingEvent: null },
  };

  if (ev.kind === 'root_ceremony') {
    const root = ev.rolledRoot ?? 'none';

    const enterRealm1 = (
      orderRank: OrderRankId,
      orderName: string | null,
      foundation: FoundationGradeId,
      rateScalar: number,
      goldDelta: number,
      logText: string,
    ): GameState => {
      const stage = getStageStats(1, 1, foundation);
      return {
        ...next,
        era: getEraForRealm(1).id,
        peakRealm: Math.max(next.peakRealm, 1),
        peakSubRealm: Math.max(next.peakSubRealm, 1),
        character: {
          ...next.character,
          realm: 1,
          subRealm: 1,
          mortalRank: 0,
          foundation,
          maxLifespanYears: serializeBigNum(stage.maxLifespanYears),
          currentAether: '0',
          aetherRatePerYear: serializeBigNum(bn(Math.round(1200 * rateScalar))),
        },
        mortalWorld: {
          ...next.mortalWorld,
          rootTested: true,
          hasAetherRoot: true,
          rootQuality: root,
          orderRank,
          orderName,
          gold: Math.max(0, next.mortalWorld.gold + goldDelta),
          aetherResonance: 100,
        },
        chronicle: appendChronicle(next.chronicle, next.worldYear, 'breakthrough', logText),
      };
    };

    if (choiceId === 'accept_mortal_path') {
      return {
        ...next,
        character: { ...next.character, willHeart: Math.min(100, next.character.willHeart + 10) },
        mortalWorld: {
          ...next.mortalWorld,
          rootTested: true,
          hasAetherRoot: false,
          rootQuality: 'none',
          aetherResonance: Math.min(100, next.mortalWorld.aetherResonance + 10),
        },
        chronicle: appendChronicle(
          next.chronicle,
          next.worldYear,
          'milestone',
          `Age ${ev.age}: Testing Stone stayed dark (Rootless). Swore to defy fate through the Mortal Path.`,
        ),
      };
    }

    if (choiceId === 'join_handyman') {
      return enterRealm1(
        'handyman',
        'Ashvale Frontier Order',
        'mortal',
        0.55,
        0,
        `Age ${ev.age}: Trash Impure Root rejected by Great Houses. Entered Ashvale Frontier Order as a menial Handyman (Realm 1 L1, 0.55× Aether rate).`,
      );
    }

    if (choiceId === 'go_rogue') {
      return enterRealm1(
        'rogue_cultivator',
        null,
        'mortal',
        0.65,
        0,
        `Age ${ev.age}: Refused servitude and stepped onto Realm 1 L1 as an independent Rogue Cultivator.`,
      );
    }

    if (choiceId === 'noble_bribe_outer') {
      return enterRealm1(
        'outer_disciple',
        'Ashvale Frontier Order',
        'mortal',
        0.95,
        -200,
        `Age ${ev.age}: Spent 200 Gold and noble favors to buy an Outer Disciple seat at Ashvale Frontier Order.`,
      );
    }

    if (choiceId === 'join_minor_outer') {
      return enterRealm1(
        'outer_disciple',
        'Ashvale Frontier Order',
        'mortal',
        1.05,
        25,
        `Age ${ev.age}: Dual Root accepted directly into Ashvale Frontier Order as an Outer Disciple!`,
      );
    }

    if (choiceId === 'exam_great_house') {
      if (rng.chance(0.65)) {
        return enterRealm1(
          'outer_disciple',
          'Ironcrest Great House',
          'earth',
          1.4,
          40,
          `Age ${ev.age}: Passed the brutal Ironcrest Great House Entrance Exam! Entered the Outer Court (Earth Foundation, 1.4× Aether rate)!`,
        );
      }
      return enterRealm1(
        'rogue_cultivator',
        null,
        'mortal',
        0.75,
        0,
        `Age ${ev.age}: Eliminated in the Ironcrest Entrance Exam — forced onto the frontier as a Rogue Cultivator.`,
      );
    }

    if (choiceId === 'join_minor_core') {
      return enterRealm1(
        'core_disciple',
        'Ashvale Frontier Order',
        'earth',
        1.55,
        200,
        `Age ${ev.age}: Crowned Core Heir of Ashvale Frontier Order (+200 Gold, Earth Foundation)!`,
      );
    }

    if (choiceId === 'join_great_inner') {
      return enterRealm1(
        'inner_disciple',
        'Ironcrest Great House',
        'earth',
        1.75,
        80,
        `Age ${ev.age}: Recruited as an Inner Disciple of Ironcrest Great House (1.75× Aether rate)!`,
      );
    }

    if (choiceId === 'join_wandering_elder') {
      return enterRealm1(
        'core_disciple',
        'Wandering Archmaster',
        'heaven',
        1.65,
        0,
        `Age ${ev.age}: Accepted as secret direct apprentice to a Wandering Archmaster (Heaven Foundation)!`,
      );
    }
  }

  // Generic Childhood / Youth / Adulthood BitLife event choices with full stat & alignment effects
  const chosen = ev.choices.find((c) => c.id === choiceId);
  const fx = chosen?.effects;
  if (fx) {
    const nextMerit = Math.max(0, next.character.heavenlyMerit + (fx.meritDelta ?? 0));
    const nextKarma = Math.max(0, next.character.bloodKarma + (fx.karmaDelta ?? 0));
    const nextWill = Math.max(0, Math.min(100, next.character.willHeart + (fx.willDelta ?? 0)));
    const nextGold = Math.max(0, next.mortalWorld.gold + (fx.goldDelta ?? 0));
    const nextPrestige = Math.max(0, next.mortalWorld.mortalPrestige + (fx.prestigeDelta ?? 0));
    const nextRes = Math.min(100, Math.max(0, next.mortalWorld.aetherResonance + (fx.resonanceDelta ?? 0)));
    const nextMartial =
      next.character.realm === 0 && next.character.ageYears >= 6
        ? Math.min(100, next.mortalWorld.martialProgress + (fx.martialDelta ?? 0))
        : next.mortalWorld.martialProgress;

    return {
      ...next,
      alignment: deriveAlignmentFromActions(nextMerit, nextKarma),
      character: {
        ...next.character,
        heavenlyMerit: nextMerit,
        bloodKarma: nextKarma,
        willHeart: nextWill,
      },
      mortalWorld: {
        ...next.mortalWorld,
        gold: nextGold,
        mortalPrestige: nextPrestige,
        aetherResonance: nextRes,
        martialProgress: nextMartial,
      },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        fx.karmaDelta && fx.karmaDelta > 0 ? 'war' : 'milestone',
        `Age ${ev.age}: ${ev.title} — ${chosen.label} (${chosen.hint}).`,
      ),
    };
  }

  if (choiceId === 'study' || choiceId === 'help') {
    const nextMerit = next.character.heavenlyMerit + 5;
    return {
      ...next,
      alignment: deriveAlignmentFromActions(nextMerit, next.character.bloodKarma),
      character: {
        ...next.character,
        heavenlyMerit: nextMerit,
        willHeart: Math.min(100, next.character.willHeart + 6),
      },
      mortalWorld: {
        ...next.mortalWorld,
        aetherResonance: Math.min(100, next.mortalWorld.aetherResonance + 8),
      },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        'milestone',
        `Age ${ev.age}: ${ev.title} — chose discipline (+5 Merit, +6 Will-Heart).`,
      ),
    };
  }

  return {
    ...next,
    mortalWorld: {
      ...next.mortalWorld,
      gold: next.mortalWorld.gold + 30,
      mortalPrestige: next.mortalWorld.mortalPrestige + 4,
    },
    chronicle: appendChronicle(
      next.chronicle,
      next.worldYear,
      'milestone',
      `Age ${ev.age}: ${ev.title} — seized practical opportunity (+30 Gold, +4 Prestige).`,
    ),
  };
}

const EARLY_CHILDHOOD_EVENTS: readonly Omit<LifeEventPopup, 'id' | 'age'>[] = Object.freeze([
  {
    kind: 'childhood',
    title: 'Moonlit Wolf Cubs at the Fence',
    body: 'Two shivering wolf pups crept near the village fence under a silver moon.',
    choices: [
      { id: 'share_scraps', label: 'Quietly Toss Them Warm Scraps', hint: '+5 Merit, +6% Resonance', effects: { meritDelta: 5, resonanceDelta: 6 } },
      { id: 'call_watch', label: 'Alert the Village Watchmen', hint: '+6 Will-Heart, +2 Prestige', effects: { willDelta: 6, prestigeDelta: 2 } },
    ],
  },
  {
    kind: 'childhood',
    title: "Grandmother's Carved Wooden Sword",
    body: 'An elder carved a smooth ashwood practice blade for your small hands.',
    choices: [
      { id: 'swing_dawn', label: 'Swing It Every Dawn Until Blistered', hint: '+8 Will-Heart, +5% Resonance', effects: { willDelta: 8, resonanceDelta: 5 } },
      { id: 'trade_sweets', label: 'Trade It to a Merchant Kid for Coin', hint: '+20 Gold', effects: { goldDelta: 20 } },
    ],
  },
  {
    kind: 'childhood',
    title: 'Strange Glowing Pebble by the Brook',
    body: 'While wading in a cold creek, you pulled up a warm pebble humming faintly with Aether.',
    choices: [
      { id: 'keep_pebble', label: 'Hide It Beneath Your Pillow', hint: '+12% Aether Resonance', effects: { resonanceDelta: 12 } },
      { id: 'sell_peddler', label: 'Sell It to a Passing Peddler', hint: '+35 Gold', effects: { goldDelta: 35 } },
    ],
  },
  {
    kind: 'childhood',
    title: 'Winter Fever Sweeps the Hamlet',
    body: 'Bitter frost settled over the thatched roofs and half the lane fell ill.',
    choices: [
      { id: 'endure_cold', label: 'Grit Your Teeth & Endure the Chill', hint: '+10 Will-Heart', effects: { willDelta: 10 } },
      { id: 'fetch_water', label: 'Carry Warm Water for Neighbors', hint: '+8 Merit, +3 Prestige', effects: { meritDelta: 8, prestigeDelta: 3 } },
    ],
  },
]);

const CHILDHOOD_EVENTS: readonly Omit<LifeEventPopup, 'id' | 'age'>[] = Object.freeze([
  {
    kind: 'childhood',
    title: 'Old Herbalist at the Village Gate',
    body: 'An eccentric herbalist asks for help sorting dried spirit leaves before dusk.',
    choices: [
      { id: 'help_herbalist', label: 'Assist Carefully Until Dusk', hint: '+6 Merit, +6 Will, +8% Resonance', effects: { meritDelta: 6, willDelta: 6, resonanceDelta: 8 } },
      { id: 'demand_coin', label: 'Negotiate Payment Upfront', hint: '+35 Gold, +3 Prestige', effects: { goldDelta: 35, prestigeDelta: 3 } },
    ],
  },
  {
    kind: 'childhood',
    title: 'The Village Bully & the Orphan',
    body: 'The bailiff’s older son cornered a younger orphan behind the granary to take their bread.',
    choices: [
      { id: 'defend_orphan', label: 'Step In & Take the First Blow', hint: '+8 Merit, +8 Will, +8% Martial', effects: { meritDelta: 8, willDelta: 8, martialDelta: 8 } },
      { id: 'pocket_coins', label: 'Snatch the Dropped Coins While They Fight', hint: '+40 Gold, +10 Blood Karma', effects: { goldDelta: 40, karmaDelta: 10 } },
    ],
  },
  {
    kind: 'childhood',
    title: "Blacksmith's Sooty Forge",
    body: 'The frontier smith offers to let you work the heavy bellows beside glowing iron.',
    choices: [
      { id: 'work_bellows', label: 'Pump the Bellows Till Sunset', hint: '+12% Martial Mastery, +25 Gold', effects: { martialDelta: 12, goldDelta: 25 } },
      { id: 'steal_dagger', label: 'Slip a Quenched Dagger Into Your Sleeve', hint: '+15% Martial, +12 Blood Karma', effects: { martialDelta: 15, karmaDelta: 12 } },
    ],
  },
  {
    kind: 'childhood',
    title: "Wandering Bard's Tale of Immortals",
    body: 'A scarred bard sang of Sword-Saints splitting mountains and ancient Aether Veins.',
    choices: [
      { id: 'memorize_verses', label: 'Memorize Every Verse & Stance', hint: '+10% Resonance, +6 Will-Heart', effects: { resonanceDelta: 10, willDelta: 6 } },
      { id: 'pickpocket_crowd', label: 'Cut Purses While the Crowd Listens', hint: '+55 Gold, +12 Blood Karma', effects: { goldDelta: 55, karmaDelta: 12 } },
    ],
  },
  {
    kind: 'childhood',
    title: 'Injured Silver-Winged Hawk',
    body: 'You found a rare mountain hawk tangled in iron snare-wire outside the pines.',
    choices: [
      { id: 'heal_hawk', label: 'Bind Its Wing & Set It Free', hint: '+10 Merit, +10% Resonance', effects: { meritDelta: 10, resonanceDelta: 10 } },
      { id: 'sell_feathers', label: 'Sell Its Silver Plumes at Market', hint: '+50 Gold, +6 Blood Karma', effects: { goldDelta: 50, karmaDelta: 6 } },
    ],
  },
  {
    kind: 'childhood',
    title: 'Collapsed Shrine in the Pine Woods',
    body: 'Deep in the mist stands a moss-covered shrine from a forgotten arcane era.',
    choices: [
      { id: 'clean_altar', label: 'Sweep the Moss & Offer Three Bows', hint: '+8 Merit, +12% Resonance', effects: { meritDelta: 8, resonanceDelta: 12 } },
      { id: 'pry_bells', label: 'Pry Off the Ancient Bronze Bells', hint: '+65 Gold, +10 Blood Karma', effects: { goldDelta: 65, karmaDelta: 10 } },
    ],
  },
  {
    kind: 'childhood',
    title: 'Merchant Caravan Lost in Fog',
    body: 'A wealthy spice wagon lost the ridge road as night wolves began howling.',
    choices: [
      { id: 'guide_safely', label: 'Lead Them Back to the Lantern Road', hint: '+8 Merit, +40 Gold, +5 Prestige', effects: { meritDelta: 8, goldDelta: 40, prestigeDelta: 5 } },
      { id: 'extort_toll', label: 'Demand Half Their Purse First', hint: '+85 Gold, +10 Blood Karma', effects: { goldDelta: 85, karmaDelta: 10 } },
    ],
  },
]);

const YOUTH_EVENTS: readonly Omit<LifeEventPopup, 'id' | 'age'>[] = Object.freeze([
  {
    kind: 'youth',
    title: 'Rival Youth Challenge in the Square',
    body: 'A brash squire mocks your bloodline before the town elders and draws a blunted blade.',
    choices: [
      { id: 'clean_bout', label: 'Meet Him Honorably in the Ring', hint: '+14% Martial, +6 Prestige, +5 Merit', effects: { martialDelta: 14, prestigeDelta: 6, meritDelta: 5 } },
      { id: 'dirty_sand', label: 'Blind Him with Pocket-Sand & Claim the Wager', hint: '+60 Gold, +12 Blood Karma', effects: { goldDelta: 60, karmaDelta: 12 } },
    ],
  },
  {
    kind: 'youth',
    title: 'Midnight Black-Market Peddler',
    body: 'A hooded smuggler offers a torn page of an unorthodox breathing technique for 40 Gold.',
    choices: [
      { id: 'buy_page', label: 'Buy & Study the Forbidden Scrap', hint: '-40 Gold, +15% Resonance, +8 Blood Karma', effects: { goldDelta: -40, resonanceDelta: 15, karmaDelta: 8 } },
      { id: 'report_watch', label: 'Report the Smuggler to the Watch', hint: '+10 Merit, +6 Prestige, +25 Gold', effects: { meritDelta: 10, prestigeDelta: 6, goldDelta: 25 } },
    ],
  },
  {
    kind: 'youth',
    title: 'Moonlit Sword-Master Passing Through',
    body: 'A cloaked veteran practiced silent sword forms in the courtyard at midnight.',
    choices: [
      { id: 'observe_bow', label: 'Watch Silently & Bow Three Times', hint: '+16% Martial, +10% Resonance', effects: { martialDelta: 16, resonanceDelta: 10 } },
      { id: 'ask_pointer', label: 'Boldly Ask for a Single Sparring Exchange', hint: '+10 Will-Heart, +8 Prestige', effects: { willDelta: 10, prestigeDelta: 8 } },
    ],
  },
  {
    kind: 'youth',
    title: "Tax Collector's Cruel Levy",
    body: 'Armed bailiffs arrived demanding double grain taxes after a lean harvest.',
    choices: [
      { id: 'stand_villagers', label: 'Stand Beside the Villagers & Negotiate', hint: '+12 Merit, +8 Prestige', effects: { meritDelta: 12, prestigeDelta: 8 } },
      { id: 'side_bailiff', label: 'Help Enforce the Levy for a Cut', hint: '+90 Gold, +15 Blood Karma', effects: { goldDelta: 90, karmaDelta: 15 } },
    ],
  },
  {
    kind: 'youth',
    title: 'Border Scout Night Watch',
    body: 'Wolf-riders were spotted near the pass; volunteers are called for torch duty.',
    choices: [
      { id: 'take_watch', label: 'Stand Watch on the Ridge All Night', hint: '+12% Martial, +8 Will, +5 Merit', effects: { martialDelta: 12, willDelta: 8, meritDelta: 5 } },
      { id: 'sell_rations', label: 'Skim & Sell Spare Rations', hint: '+65 Gold, +10 Blood Karma', effects: { goldDelta: 65, karmaDelta: 10 } },
    ],
  },
]);

/**
 * Picks a varied, age-appropriate BitLife-style life event from the 16-event pool.
 */
export function rollAgeLifeEvent(age: number, worldYear: number, rng: SeededRng): LifeEventPopup {
  const pool =
    age < 6 ? EARLY_CHILDHOOD_EVENTS : age < 13 ? CHILDHOOD_EVENTS : YOUTH_EVENTS;
  const tpl = rng.pick(pool);
  return {
    ...tpl,
    id: `life-ev-${worldYear}-${rng.int(100, 999)}`,
    age: Math.floor(age),
  };
}

/**
 * Age-gated Childhood / Youth / Order Activity executor (uses 1 Major Activity charge).
 */
export function performLifeActivity(
  state: GameState,
  activityId: 'study_scrolls' | 'village_chores' | 'order_duties' | 'scripture_hall' | 'order_promotion',
): { state: GameState; message: string } {
  if (state.gameOver) return { state, message: 'Dynasty has fallen.' };
  if ((state.mortalWorld.activitiesRemaining ?? 0) <= 0 && activityId !== 'order_promotion') {
    return { state, message: 'No Activity charges left — advance time (+6m or +1y) to refresh.' };
  }

  const nextCharges =
    activityId === 'order_promotion'
      ? state.mortalWorld.activitiesRemaining
      : Math.max(0, state.mortalWorld.activitiesRemaining - 1);

  if (activityId === 'scripture_hall') {
    const curAether = parseBigNum(state.character.currentAether);
    const rate = parseBigNum(state.character.aetherRatePerYear);
    const bonusAether = accumulateQi(curAether, rate, 0.4);
    return {
      state: {
        ...state,
        character: {
          ...state.character,
          currentAether: serializeBigNum(bonusAether),
          willHeart: Math.min(100, state.character.willHeart + 8),
        },
        mortalWorld: {
          ...state.mortalWorld,
          activitiesRemaining: nextCharges,
          orderContribution: (state.mortalWorld.orderContribution ?? 0) + 12,
        },
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'milestone',
          `Age ${Math.floor(state.character.ageYears)}: Studied in the ${state.mortalWorld.orderName ?? 'Order'} Scripture Hall (+Aether, +8 Will-Heart, +12 Contrib).`,
        ),
      },
      message: 'Studied in the Scripture Hall (+Aether, +8 Will, +12 Contrib).',
    };
  }

  if (activityId === 'study_scrolls') {
    return {
      state: {
        ...state,
        character: { ...state.character, willHeart: Math.min(100, state.character.willHeart + 8) },
        mortalWorld: {
          ...state.mortalWorld,
          activitiesRemaining: nextCharges,
          aetherResonance: Math.min(100, state.mortalWorld.aetherResonance + 10),
        },
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'milestone',
          `Age ${Math.floor(state.character.ageYears)}: Studied ancient scrolls (+8 Will-Heart, +10% Resonance).`,
        ),
      },
      message: 'Studied ancient scrolls (+8 Will-Heart, +10% Resonance).',
    };
  }

  if (activityId === 'village_chores') {
    return {
      state: {
        ...state,
        mortalWorld: {
          ...state.mortalWorld,
          gold: state.mortalWorld.gold + 35,
          activitiesRemaining: nextCharges,
        },
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'milestone',
          `Age ${Math.floor(state.character.ageYears)}: Apprenticed in the village (+35 Gold).`,
        ),
      },
      message: 'Completed village apprenticeship work (+35 Gold).',
    };
  }

  if (activityId === 'order_duties') {
    const gain = state.mortalWorld.orderRank === 'handyman' ? 35 : 50;
    return {
      state: {
        ...state,
        mortalWorld: {
          ...state.mortalWorld,
          gold: state.mortalWorld.gold + 25,
          orderContribution: (state.mortalWorld.orderContribution ?? 0) + gain,
          activitiesRemaining: nextCharges,
        },
        chronicle: appendChronicle(
          state.chronicle,
          state.worldYear,
          'milestone',
          `Age ${Math.floor(state.character.ageYears)}: Tended herb gardens & Order chores (+${gain} Order Contribution, +25 Gold).`,
        ),
      },
      message: `Completed Order duties (+${gain} Contribution, +25 Gold).`,
    };
  }

  // Order Promotion Climb (Handyman -> Outer -> Inner -> Core Disciple!)
  const ladder: readonly OrderRankId[] = ['handyman', 'outer_disciple', 'inner_disciple', 'core_disciple'];
  const idx = ladder.indexOf(state.mortalWorld.orderRank);
  if (idx < 0 || idx >= ladder.length - 1) {
    return { state, message: 'No further Order rank promotions available.' };
  }
  const reqContribution = (idx + 1) * 100;
  if ((state.mortalWorld.orderContribution ?? 0) < reqContribution) {
    return {
      state,
      message: `Requires ${reqContribution} Order Contribution to challenge for promotion (have ${state.mortalWorld.orderContribution ?? 0}).`,
    };
  }

  const nextRank = ladder[idx + 1]!;
  const rateBoost = 1.3;
  const curRate = parseBigNum(state.character.aetherRatePerYear);
  const nextRate = serializeBigNum(bn(Math.round(Math.max(1200, toNumber(curRate) * rateBoost))));

  return {
    state: {
      ...state,
      character: { ...state.character, aetherRatePerYear: nextRate },
      mortalWorld: {
        ...state.mortalWorld,
        orderRank: nextRank,
        orderContribution: (state.mortalWorld.orderContribution ?? 0) - reqContribution,
      },
      chronicle: appendChronicle(
        state.chronicle,
        state.worldYear,
        'breakthrough',
        `ORDER PROMOTION! Rose to ${nextRank.replace('_', ' ').toUpperCase()} in ${state.mortalWorld.orderName ?? 'your Order'} (+30% Aether absorption)!`,
      ),
    },
    message: `Promoted to ${nextRank.replace('_', ' ')} (+30% Aether rate)!`,
  };
}

export function setActiveFocus(state: GameState, focus: ActiveFocusId): GameState {
  return {
    ...state,
    mortalWorld: {
      ...state.mortalWorld,
      activeFocus: focus,
    },
  };
}

/**
 * Resolves the outcome of a Frontier Monster Hunt or Mortal Rank Breakthrough Trial.
 * Consumes 1 Major Activity charge; victory grants Combat Insight, Gold, Resonance,
 * and breaks through `rankTrialPending` into the next Mortal Martial Rank!
 */
export function resolveMonsterHuntOutcome(
  state: GameState,
  won: boolean,
  enemyLabel = 'Frontier Beast',
): GameState {
  if (state.gameOver) return state;
  const rng = createRng(state.seed, state.rngState);
  const remainingCharges = Math.max(0, state.mortalWorld.activitiesRemaining - 1);

  if (!won) {
    const nextWill = Math.max(0, state.character.willHeart - 12);
    return {
      ...state,
      rngState: rng.getState(),
      character: { ...state.character, willHeart: nextWill },
      mortalWorld: { ...state.mortalWorld, activitiesRemaining: remainingCharges },
      chronicle: appendChronicle(
        state.chronicle,
        state.worldYear,
        'war',
        `${state.character.name} was forced back by ${enemyLabel} (-12 Will-Heart).`,
      ),
    };
  }

  const goldLoot = rng.int(35, 85) + state.character.mortalRank * 15;
  const resonanceGain = rng.int(8, 15);
  const nextResonance = Math.min(100, state.mortalWorld.aetherResonance + resonanceGain);
  const catalystUnlocked =
    state.mortalWorld.catalystUnlocked ?? (nextResonance >= 100 ? 'fated_treasure' : null);

  let nextRank = state.character.mortalRank;
  let nextProgress = state.mortalWorld.martialProgress;
  let nextTrialPending = state.mortalWorld.rankTrialPending;
  let nextMaxLifespan = state.character.maxLifespanYears;
  let chronicle = state.chronicle;

  if (state.character.realm === 0) {
    if (nextTrialPending && nextRank < 5) {
      nextRank += 1;
      nextProgress = 0;
      nextTrialPending = false;
      const rankStats = getMortalRankStats(nextRank);
      nextMaxLifespan = serializeBigNum(rankStats.maxLifespanYears);
      chronicle = appendChronicle(
        chronicle,
        state.worldYear,
        'breakthrough',
        `COMBAT BREAKTHROUGH! Slaying ${enemyLabel} shattered ${state.character.name}'s bottleneck — promoted to ${rankStats.displayName} (+${goldLoot} Gold)!`,
      );
    } else if (nextRank < 5) {
      const insightGain = rng.int(16, 26);
      nextProgress = Math.min(100, nextProgress + insightGain);
      if (nextProgress >= 100) {
        if (nextRank === 1) {
          nextRank = 2;
          nextProgress = 0;
          const rankStats = getMortalRankStats(2);
          nextMaxLifespan = serializeBigNum(rankStats.maxLifespanYears);
          chronicle = appendChronicle(
            chronicle,
            state.worldYear,
            'breakthrough',
            `Slaying ${enemyLabel} forged ${state.character.name} into a ${rankStats.displayName} (+${goldLoot} Gold)!`,
          );
        } else {
          nextTrialPending = true;
          chronicle = appendChronicle(
            chronicle,
            state.worldYear,
            'war',
            `Slew ${enemyLabel} (+${goldLoot} Gold, Mastery 100%) — a Rank Breakthrough Combat Trial is now required to ascend further!`,
          );
        }
      } else {
        chronicle = appendChronicle(
          chronicle,
          state.worldYear,
          'war',
          `Slew ${enemyLabel} (+${goldLoot} Gold, +${insightGain}% Combat Insight, +${resonanceGain}% Resonance).`,
        );
      }
    } else {
      chronicle = appendChronicle(
        chronicle,
        state.worldYear,
        'war',
        `Slew ${enemyLabel} (+${goldLoot} Gold, +${resonanceGain}% Resonance).`,
      );
    }
  } else {
    chronicle = appendChronicle(
      chronicle,
      state.worldYear,
      'war',
      `Vanquished ${enemyLabel} (+${goldLoot} Gold).`,
    );
  }

  return {
    ...state,
    rngState: rng.getState(),
    peakMortalRank: Math.max(state.peakMortalRank, nextRank),
    character: {
      ...state.character,
      mortalRank: nextRank,
      maxLifespanYears: nextMaxLifespan,
    },
    mortalWorld: {
      ...state.mortalWorld,
      gold: state.mortalWorld.gold + goldLoot,
      mortalPrestige: state.mortalWorld.mortalPrestige + 8,
      martialProgress: nextProgress,
      rankTrialPending: nextTrialPending,
      activitiesRemaining: remainingCharges,
      aetherResonance: nextResonance,
      catalystUnlocked,
    },
    chronicle,
  };
}

function appendChronicle(
  chronicle: readonly ChronicleEntry[],
  year: number,
  category: ChronicleCategory,
  text: string,
): readonly ChronicleEntry[] {
  const next = [...chronicle, { year, category, text }];
  return next.length > CHRONICLE_MAX_ENTRIES ? next.slice(-CHRONICLE_MAX_ENTRIES) : next;
}

/**
 * Selects the designated living Heir automatically according to the active `HeirLawId`
 * (or preserves the player's manually chosen living child under `'chosen'`).
 */
export function resolveDesignatedHeirId(
  family: readonly FamilyMember[],
  heirLaw: HeirLawId,
  currentDesignatedId: string | null,
): string | null {
  const livingChildren = family.filter((m) => m.relation === 'child' && m.alive);
  if (livingChildren.length === 0) return null;

  if (heirLaw === 'chosen' && currentDesignatedId) {
    const stillAlive = livingChildren.find((c) => c.id === currentDesignatedId);
    if (stillAlive) return stillAlive.id;
  }

  if (heirLaw === 'highest_talent') {
    const sorted = [...livingChildren].sort((a, b) => {
      const rootDiff = (b.hasAetherRoot ? 1 : 0) - (a.hasAetherRoot ? 1 : 0);
      if (rootDiff !== 0) return rootDiff;
      if (b.talentScore !== a.talentScore) return b.talentScore - a.talentScore;
      return b.ageYears - a.ageYears;
    });
    return sorted[0]?.id ?? null;
  }

  // Default: eldest living child
  const eldest = [...livingChildren].sort((a, b) => b.ageYears - a.ageYears);
  return eldest[0]?.id ?? null;
}

export function setHeirLaw(state: GameState, heirLaw: HeirLawId): GameState {
  const designatedHeirId = resolveDesignatedHeirId(
    state.family,
    heirLaw,
    state.character.designatedHeirId,
  );
  return {
    ...state,
    heirLaw,
    character: {
      ...state.character,
      designatedHeirId,
    },
  };
}

export function designateHeir(state: GameState, childId: string): GameState {
  const target = state.family.find(
    (m) => m.id === childId && m.relation === 'child' && m.alive,
  );
  if (!target) return state;

  return {
    ...state,
    heirLaw: 'chosen',
    character: {
      ...state.character,
      designatedHeirId: target.id,
    },
    chronicle: appendChronicle(
      state.chronicle,
      state.worldYear,
      'dynasty',
      `${target.name} has been formally proclaimed Official Heir of ${state.dynastyName}.`,
    ),
  };
}

/**
 * Permanently enshrines the fallen character in the Hall of Ancestors and transfers control
 * strictly to the designated living Heir. If no living designated Heir exists (or Hardcore
 * Solo-Founder is enabled), triggers true Game Over with a Dynasty Epitaph.
 */
export function handleCharacterDeath(state: GameState, causeOfDeath: string): GameState {
  const fallen = state.character;
  const stageLabel =
    fallen.realm === 0
      ? getMortalRankStats(Math.max(1, fallen.mortalRank)).displayName
      : getStageStats(fallen.realm, Math.max(1, fallen.subRealm), fallen.foundation).displayName;

  const memorial: AncestorMemorial = {
    id: fallen.id,
    name: fallen.name,
    generation: state.generation,
    title: stageLabel,
    bornYear: Math.max(1, Math.round(state.worldYear - fallen.ageYears)),
    diedYear: state.worldYear,
    ageAtDeath: Math.round(fallen.ageYears),
    peakRealm: fallen.realm,
    peakSubRealm: fallen.subRealm,
    peakMortalRank: fallen.mortalRank,
    causeOfDeath,
    epitaphLine: `Generation ${state.generation} · Fell at age ${Math.round(fallen.ageYears)} (${causeOfDeath}).`,
  };

  const nextAncestors = [...state.ancestors, memorial];
  const peakRealm = Math.max(state.peakRealm, fallen.realm);
  const peakSubRealm =
    fallen.realm > state.peakRealm
      ? fallen.subRealm
      : fallen.realm === state.peakRealm
        ? Math.max(state.peakSubRealm, fallen.subRealm)
        : state.peakSubRealm;
  const peakMortalRank = Math.max(state.peakMortalRank, fallen.mortalRank);

  // Strict Heir Rule check
  const heirId = state.hardcoreSolo
    ? null
    : resolveDesignatedHeirId(state.family, state.heirLaw, fallen.designatedHeirId);
  const heir = heirId
    ? state.family.find((m) => m.id === heirId && m.relation === 'child' && m.alive) ?? null
    : null;

  if (!heir) {
    const fallReason = state.hardcoreSolo
      ? `${fallen.name} perished (${causeOfDeath}) under the Hardcore Solo-Founder oath.`
      : `${fallen.name} perished (${causeOfDeath}) with no living designated Heir to carry the flame.`;

    const epitaph: DynastyEpitaph = {
      dynastyName: state.dynastyName,
      founderName: state.ancestors[0]?.name ?? fallen.name,
      finalRulerName: fallen.name,
      yearsSurvived: state.worldYear,
      generations: state.generation,
      peakRealm,
      peakSubRealm,
      peakMortalRank,
      causeOfFall: fallReason,
      origin: state.founderOrigin,
      relic: state.originRelic,
      hardcoreSolo: state.hardcoreSolo,
      ancestorsCount: nextAncestors.length,
      epitaphSummary: `${state.dynastyName} endured ${state.worldYear} years across ${state.generation} generation(s), reaching ${
        peakRealm > 0
          ? getStageStats(peakRealm, Math.max(1, peakSubRealm)).displayName
          : getMortalRankStats(Math.max(1, peakMortalRank)).displayName
      }.`,
    };

    return {
      ...state,
      gameOver: true,
      epitaph,
      peakRealm,
      peakSubRealm,
      peakMortalRank,
      ancestors: nextAncestors,
      chronicle: appendChronicle(
        state.chronicle,
        state.worldYear,
        'dynasty',
        `DYNASTY FALLEN: ${fallReason}`,
      ),
    };
  }

  // Transfer control strictly to the designated living Heir
  const heirAwakens = heir.hasAetherRoot && heir.realm === 0;
  const nextRealm = heirAwakens ? 1 : heir.realm;
  const nextSubRealm = nextRealm > 0 ? Math.max(1, heir.subRealm) : 0;
  const nextMortalRank = nextRealm === 0 ? Math.max(1, heir.martialRank) : 0;
  const nextFoundation: FoundationGradeId =
    heir.rootQuality === 'celestial' || heir.rootQuality === 'mutant' ? 'earth' : 'mortal';

  const stage =
    nextRealm === 0
      ? getMortalRankStats(nextMortalRank)
      : getStageStats(nextRealm, nextSubRealm, nextFoundation);

  const nextCharacter: CharacterSaveState = {
    id: heir.id,
    name: heir.name,
    ageYears: heir.ageYears,
    maxLifespanYears: serializeBigNum(stage.maxLifespanYears),
    realm: nextRealm,
    subRealm: nextSubRealm,
    mortalRank: nextMortalRank,
    foundation: nextFoundation,
    currentAether: '0',
    aetherRatePerYear: nextRealm > 0 ? serializeBigNum(bn(1200)) : '0',
    willHeart: 80,
    heavenlyMerit: Math.round(fallen.heavenlyMerit * 0.5),
    bloodKarma: Math.round(fallen.bloodKarma * 0.35),
    designatedHeirId: null,
  };

  // Remaining living family members stay in the house roster (removing the newly crowned heir from child slot)
  const remainingFamily = state.family.filter((m) => m.id !== heir.id && m.relation !== 'spouse');

  const chronicleMsg = heirAwakens
    ? `${fallen.name} perished (${causeOfDeath}). Control transfers to Generation ${state.generation + 1} Heir ${heir.name}, whose latent ${heir.rootQuality} Aether Root ignites — stepping onto Realm 1 (Body Tempering)!`
    : `${fallen.name} perished (${causeOfDeath}). Control transfers strictly to Generation ${state.generation + 1} Heir ${heir.name} (${stage.displayName}).`;

  return {
    ...state,
    generation: state.generation + 1,
    era: nextRealm === 0 ? 0 : getEraForRealm(nextRealm).id,
    peakRealm: Math.max(peakRealm, nextRealm),
    peakSubRealm: nextRealm > peakRealm ? nextSubRealm : peakSubRealm,
    peakMortalRank: Math.max(peakMortalRank, nextMortalRank),
    character: nextCharacter,
    family: remainingFamily,
    ancestors: nextAncestors,
    mortalWorld: {
      ...state.mortalWorld,
      hasAetherRoot: heir.hasAetherRoot,
      rootQuality: heir.rootQuality,
      martialProgress: 0,
      completedPathway: heirAwakens ? 'bloodline_inheritance' : state.mortalWorld.completedPathway,
      activeCrisis: null,
    },
    chronicle: appendChronicle(state.chronicle, state.worldYear, 'dynasty', chronicleMsg),
  };
}

/**
 * Trains Tier 0 Mortal Martial Arts (Novice -> Peak Martial Grandmaster) and accumulates
 * hidden Tier-0 Destiny Pity (`aetherResonance`).
 */
export function trainMortalMartialArts(state: GameState): GameState {
  if (state.gameOver || state.character.realm > 0) return state;

  const rng = createRng(state.seed, state.rngState);
  const relicBonus =
    state.originRelic === 'archmaster_ring' || state.originRelic === 'rune_tablet' ? 12 : 0;
  const gain = rng.int(22, 36) + relicBonus;
  const resonanceGain = rng.int(8, 14) + (state.originRelic === 'rune_tablet' ? 5 : 0);

  let nextRank = state.character.mortalRank;
  let nextProgress = state.mortalWorld.martialProgress + gain;
  let chronicle = state.chronicle;
  let nextMaxLifespan = state.character.maxLifespanYears;

  if (nextRank < 5 && nextProgress >= 100) {
    nextRank += 1;
    nextProgress -= 100;
    const rankStats = getMortalRankStats(nextRank);
    nextMaxLifespan = serializeBigNum(rankStats.maxLifespanYears);
    chronicle = appendChronicle(
      chronicle,
      state.worldYear,
      'breakthrough',
      `${state.character.name} ascended the mundane ladder to ${rankStats.displayName} (BP ${rankStats.combatPower.m.toFixed(0)}e${rankStats.combatPower.e}).`,
    );
  } else if (nextRank === 5) {
    nextProgress = 100;
    chronicle = appendChronicle(
      chronicle,
      state.worldYear,
      'milestone',
      `${state.character.name} honed Peak Martial Grandmaster techniques—feeling the unbridgeable chasm before True Ascension.`,
    );
  } else {
    chronicle = appendChronicle(
      chronicle,
      state.worldYear,
      'milestone',
      `${state.character.name} drilled blade and body arts (+${gain}% toward next mortal rank).`,
    );
  }

  const nextResonance = Math.min(100, state.mortalWorld.aetherResonance + resonanceGain);
  const catalystUnlocked =
    state.mortalWorld.catalystUnlocked ??
    (nextResonance >= 100 ? 'fated_treasure' : null);

  if (catalystUnlocked && !state.mortalWorld.catalystUnlocked) {
    chronicle = appendChronicle(
      chronicle,
      state.worldYear,
      'milestone',
      `DESTINY CATALYST: Years of mortal striving stirred Aether Resonance — a Fated Treasure Awakening rumor reached ${state.dynastyName}!`,
    );
  }

  return advancePrologueTime(
    {
      ...state,
      rngState: rng.getState(),
      peakMortalRank: Math.max(state.peakMortalRank, nextRank),
      character: {
        ...state.character,
        mortalRank: nextRank,
        maxLifespanYears: nextMaxLifespan,
      },
      mortalWorld: {
        ...state.mortalWorld,
        martialProgress: nextProgress,
        mortalPrestige: state.mortalWorld.mortalPrestige + 4,
        aetherResonance: nextResonance,
        catalystUnlocked,
      },
      chronicle,
    },
    0.5,
  );
}

/**
 * Arranges a marriage alliance (optionally targeting a minor arcane house for higher
 * chance of birthing an Heir with a latent Aether Root).
 */
export function seekMarriageAlliance(state: GameState, arcaneHouse: boolean): GameState {
  if (state.gameOver) return state;
  const cost = arcaneHouse ? 120 : 25;
  if (state.mortalWorld.gold < cost) return state;

  const existingSpouse = state.family.find((m) => m.relation === 'spouse' && m.alive);
  if (existingSpouse) return state;

  const rng = createRng(state.seed, state.rngState);
  const spouseName = `${rng.pick(FIRST_NAMES)} of ${rng.pick(SPOUSE_HOUSES)}`;
  const hasRoot = arcaneHouse ? rng.chance(0.65) : rng.chance(0.15);
  const spouse: FamilyMember = {
    id: `spouse-${state.worldYear}-${rng.int(100, 999)}`,
    name: spouseName,
    relation: 'spouse',
    ageYears: Math.max(16, Math.round(state.character.ageYears + rng.int(-3, 3))),
    maxLifespanYears: hasRoot ? 115 : 82,
    alive: true,
    causeOfDeath: null,
    hasAetherRoot: hasRoot,
    rootQuality: hasRoot ? (arcaneHouse ? 'dual' : 'impure') : 'none',
    martialRank: rng.int(1, 3),
    realm: 0,
    subRealm: 0,
    talentScore: hasRoot ? rng.int(65, 92) : rng.int(25, 60),
    bornYear: Math.max(1, state.worldYear - 18),
  };

  const resonanceGain = arcaneHouse ? 20 : 8;
  const nextResonance = Math.min(100, state.mortalWorld.aetherResonance + resonanceGain);

  return {
    ...state,
    rngState: rng.getState(),
    family: [...state.family, spouse],
    mortalWorld: {
      ...state.mortalWorld,
      gold: state.mortalWorld.gold - cost,
      mortalPrestige: state.mortalWorld.mortalPrestige + (arcaneHouse ? 15 : 5),
      aetherResonance: nextResonance,
      catalystUnlocked:
        state.mortalWorld.catalystUnlocked ?? (nextResonance >= 100 ? 'fated_treasure' : null),
    },
    chronicle: appendChronicle(
      state.chronicle,
      state.worldYear,
      'dynasty',
      `${state.character.name} wed ${spouseName}${hasRoot ? ' (carries a latent Aether Root bloodline!)' : ''}.`,
    ),
  };
}

/**
 * Raises a new child with a living spouse; inherits Aether Root probability boosted by
 * spouse lineage, arcane origin, and hidden Tier-0 Destiny Pity.
 */
export function sireProgeny(state: GameState): GameState {
  if (state.gameOver) return state;
  const spouse = state.family.find((m) => m.relation === 'spouse' && m.alive);
  if (!spouse) return state;

  const rng = createRng(state.seed, state.rngState);
  const childName = `${rng.pick(FIRST_NAMES)} ${state.dynastyName.replace(/^House\s+/i, '')}`;

  // Tier-0 Destiny Pity boosts child Aether Root chance so bloodlines don't stall endlessly
  const pityBonus = state.mortalWorld.aetherResonance / 200; // up to +0.50
  const baseRootChance =
    (spouse.hasAetherRoot ? 0.45 : 0.14) +
    (state.mortalWorld.hasAetherRoot ? 0.35 : 0) +
    pityBonus;
  const hasRoot = rng.chance(Math.min(0.95, baseRootChance));
  const rootQuality: AetherRootQuality = !hasRoot
    ? 'none'
    : rng.chance(0.15)
      ? 'celestial'
      : rng.chance(0.4)
        ? 'dual'
        : 'impure';

  const child: FamilyMember = {
    id: `child-${state.worldYear}-${rng.int(1000, 9999)}`,
    name: childName,
    relation: 'child',
    ageYears: 0,
    maxLifespanYears: hasRoot ? 120 : 80,
    alive: true,
    causeOfDeath: null,
    hasAetherRoot: hasRoot,
    rootQuality,
    martialRank: 1,
    realm: 0,
    subRealm: 0,
    talentScore: hasRoot ? rng.int(70, 98) : rng.int(20, 65),
    bornYear: state.worldYear,
  };

  const nextFamily = [...state.family, child];
  const nextHeirId = resolveDesignatedHeirId(
    nextFamily,
    state.heirLaw,
    state.character.designatedHeirId,
  );

  return {
    ...state,
    rngState: rng.getState(),
    family: nextFamily,
    character: {
      ...state.character,
      designatedHeirId: nextHeirId,
    },
    mortalWorld: {
      ...state.mortalWorld,
      aetherResonance: Math.min(100, state.mortalWorld.aetherResonance + 12),
    },
    chronicle: appendChronicle(
      state.chronicle,
      state.worldYear,
      'dynasty',
      `A child, ${childName}, was born to ${state.dynastyName}${
        hasRoot ? ` — blessed with a ${rootQuality} Aether Root!` : ' (mortal constitution).'
      }`,
    ),
  };
}

/**
 * Embarks on a frontier expedition (consumes 1 Major Activity charge) to gather coin,
 * prestige, and uncover a Threshold Catalyst.
 */
export function launchFrontierExpedition(state: GameState): GameState {
  if (state.gameOver || state.mortalWorld.activitiesRemaining <= 0) return state;

  const rng = createRng(state.seed, state.rngState);
  const goldFound = rng.int(45, 115) + (state.originRelic === 'sovereign_mirror' ? 40 : 0);
  const resonanceGain = rng.int(18, 28) + (state.originRelic === 'emerald_dew_vial' ? 12 : 0);
  const nextResonance = Math.min(100, state.mortalWorld.aetherResonance + resonanceGain);

  let catalyst = state.mortalWorld.catalystUnlocked;
  let msg = `Frontier expedition returned with +${goldFound} Gold and heightened Aether Resonance (${nextResonance}%).`;

  if (!catalyst && (nextResonance >= 100 || rng.chance(0.28))) {
    catalyst = rng.chance(0.55) ? 'fated_treasure' : 'forced_cleansing';
    msg =
      catalyst === 'fated_treasure'
        ? `EXPEDITION DISCOVERY: Found tracks to a Celestial Spirit Fruit (+${goldFound} Gold)! Fated Treasure Awakening unlocked.`
        : `EXPEDITION ENCOUNTER: Aided a wounded High-Realm Archmaster (+${goldFound} Gold)! Forced Channel Cleansing unlocked.`;
  }

  return advancePrologueTime(
    {
      ...state,
      rngState: rng.getState(),
      mortalWorld: {
        ...state.mortalWorld,
        gold: state.mortalWorld.gold + goldFound,
        mortalPrestige: state.mortalWorld.mortalPrestige + 8,
        activitiesRemaining: Math.max(0, state.mortalWorld.activitiesRemaining - 1),
        aetherResonance: nextResonance,
        catalystUnlocked: catalyst,
      },
      chronicle: appendChronicle(state.chronicle, state.worldYear, 'milestone', msg),
    },
    0.5,
  );
}

/**
 * Attempts one of the 5 Mortal-to-Immortal Awakening Pathways to cross the chasm into Realm 1.
 */
export function attemptAwakeningPathway(
  state: GameState,
  pathway: AwakeningPathwayId,
): { state: GameState; succeeded: boolean; reason: string } {
  if (state.gameOver) {
    return { state, succeeded: false, reason: 'Dynasty has already fallen.' };
  }
  if (state.character.realm > 0) {
    return { state, succeeded: false, reason: 'Already on the Immortal Path.' };
  }

  const promoteToRealm1 = (
    base: GameState,
    foundation: FoundationGradeId,
    rootQuality: AetherRootQuality,
    willDelta: number,
    karmaDelta: number,
    goldCost: number,
    ageBurnYears: number,
    narrative: string,
  ): GameState => {
    const stage = getStageStats(1, 1, foundation);
    const nextKarma = Math.max(0, base.character.bloodKarma + karmaDelta);
    const nextChar: CharacterSaveState = {
      ...base.character,
      ageYears: base.character.ageYears + ageBurnYears,
      maxLifespanYears: serializeBigNum(stage.maxLifespanYears),
      realm: 1,
      subRealm: 1,
      mortalRank: 0,
      foundation,
      currentAether: '0',
      aetherRatePerYear: serializeBigNum(bn(1200)),
      willHeart: Math.max(0, Math.min(100, base.character.willHeart + willDelta)),
      bloodKarma: nextKarma,
    };

    return {
      ...base,
      era: getEraForRealm(1).id,
      alignment: deriveAlignmentFromActions(nextChar.heavenlyMerit, nextChar.bloodKarma),
      peakRealm: Math.max(base.peakRealm, 1),
      peakSubRealm: Math.max(base.peakSubRealm, 1),
      character: nextChar,
      mortalWorld: {
        ...base.mortalWorld,
        gold: Math.max(0, base.mortalWorld.gold - goldCost),
        hasAetherRoot: true,
        rootQuality,
        completedPathway: pathway,
      },
      chronicle: appendChronicle(base.chronicle, base.worldYear, 'breakthrough', narrative),
    };
  };

  switch (pathway) {
    case 'bloodline_inheritance': {
      const heirId = resolveDesignatedHeirId(
        state.family,
        state.heirLaw,
        state.character.designatedHeirId,
      );
      const heir = state.family.find((m) => m.id === heirId && m.alive);
      if (!heir || !heir.hasAetherRoot) {
        return {
          state,
          succeeded: false,
          reason: 'Requires a living designated Heir born with a latent Aether Root.',
        };
      }
      const next = handleCharacterDeath(state, 'Abdicated & passed the torch to an awakened Heir');
      return {
        state: next,
        succeeded: true,
        reason: `${heir.name} inherited the dynasty and ignited Realm 1!`,
      };
    }

    case 'fated_treasure': {
      const unlocked =
        state.mortalWorld.catalystUnlocked === 'fated_treasure' ||
        state.mortalWorld.aetherResonance >= 100;
      if (!unlocked || state.mortalWorld.gold < 120) {
        return {
          state,
          succeeded: false,
          reason: 'Requires Fated Treasure catalyst (or 100% Destiny Resonance) and 120 Gold.',
        };
      }
      const next = promoteToRealm1(
        state,
        'earth',
        'dual',
        5,
        0,
        120,
        0,
        `FATED TREASURE AWAKENING: ${state.character.name} consumed a Celestial Spirit Fruit, forcibly igniting an Earth-grade Aether Root and crossing into Realm 1 (Body Tempering)!`,
      );
      return { state: next, succeeded: true, reason: 'Awakened via Fated Treasure!' };
    }

    case 'forced_cleansing': {
      const eligible =
        state.mortalWorld.catalystUnlocked === 'forced_cleansing' ||
        state.mortalWorld.mortalPrestige >= 45;
      if (!eligible || state.character.willHeart < 50) {
        return {
          state,
          succeeded: false,
          reason: 'Requires Mortal Prestige >= 45 (or Catalyst) and Will-Heart >= 50.',
        };
      }
      const next = promoteToRealm1(
        state,
        'mortal',
        'impure',
        -25,
        0,
        0,
        0,
        `FORCED CHANNEL CLEANSING: A passing Archmaster defied World-Will to carve an Aether Root into ${state.character.name} in an agonizing baptism — stepping onto Realm 1 (Body Tempering)!`,
      );
      return { state: next, succeeded: true, reason: 'Awakened via Forced Channel Cleansing!' };
    }

    case 'body_path_shatter': {
      if (state.character.mortalRank < 5 || state.mortalWorld.gold < 180) {
        return {
          state,
          succeeded: false,
          reason: 'Requires Rank 5 (Peak Martial Grandmaster) and 180 Gold for Spirit Beast blood baths.',
        };
      }
      const next = promoteToRealm1(
        state,
        'earth',
        'mutant',
        10,
        0,
        180,
        5,
        `BODY-PATH SHATTERING: ${state.character.name} pushed Peak Martial Grandmaster flesh past mortal limits in Spirit Beast blood baths, cracking open Realm 1 (Body Tempering)!`,
      );
      return { state: next, succeeded: true, reason: 'Shattered mortal limits through flesh!' };
    }

    case 'forbidden_grafting': {
      if (state.character.mortalRank < 2) {
        return {
          state,
          succeeded: false,
          reason: 'Requires at least Mortal Rank 2 (Footman) to survive Forbidden Grafting.',
        };
      }
      const next = promoteToRealm1(
        state,
        'cracked',
        'impure',
        -20,
        45,
        0,
        0,
        `FORBIDDEN GRAFTING: ${state.character.name} fused a slain Spirit Beast core onto their meridians — stepping onto Realm 1 with a Cracked Foundation and +45 Blood Karma.`,
      );
      return { state: next, succeeded: true, reason: 'Entered Realm 1 via Forbidden Grafting!' };
    }
  }
}

function maybeGenerateMortalCrisis(state: GameState, rng: SeededRng): MortalCrisis | null {
  if (state.character.realm > 0 || state.mortalWorld.activeCrisis) return state.mortalWorld.activeCrisis;

  const crisisRoll =
    state.storyteller === 'ruthless' ? 0.42 : state.storyteller === 'chaotic' ? 0.36 : 0.26;
  if (!rng.chance(crisisRoll)) return null;

  const kind = rng.pick(['war', 'famine', 'plague', 'bandits', 'chasm_encounter'] as const);
  const id = `crisis-${state.worldYear}-${rng.int(100, 999)}`;

  switch (kind) {
    case 'war':
      return {
        id,
        kind,
        year: state.worldYear,
        title: 'Feudal Border War',
        description:
          'A neighboring warlord levies armies across the frontier, threatening estates and levies alike.',
        choices: [
          { id: 'rally', label: 'Lead the Retainers Personally', hint: '+Prestige & Resonance, real death risk' },
          { id: 'tribute', label: 'Pay War Tribute (60 Gold)', hint: 'Safe if affordable, -60 Gold' },
        ],
      };
    case 'plague':
      return {
        id,
        kind,
        year: state.worldYear,
        title: 'Winter Fever Plague',
        description:
          'A virulent fever sweeps the valley. Without plot armor, no noble or heir is immune.',
        choices: [
          { id: 'apothecaries', label: 'Hire Apothecaries (50 Gold)', hint: 'Reduces household mortality' },
          { id: 'endure', label: 'Seal the Gates & Endure', hint: 'Free, higher family mortality risk' },
        ],
      };
    case 'famine':
      return {
        id,
        kind,
        year: state.worldYear,
        title: 'Harvest Failure & Famine',
        description:
          'Drought scorches the feudal granaries. Starving refugees march past the estate.',
        choices: [
          { id: 'relief', label: 'Open Granaries (40 Gold)', hint: '+10 Heavenly Merit, +10 Resonance' },
          { id: 'hoard', label: 'Guard the Vaults', hint: 'Keep Gold, -5 Will-Heart' },
        ],
      };
    case 'bandits':
      return {
        id,
        kind,
        year: state.worldYear,
        title: 'Ironwolf Bandit Raid',
        description: 'Mounted raiders strike a trade caravan flying your house colors.',
        choices: [
          { id: 'ambush', label: 'Counter-Ambush the Raiders', hint: '+Gold & Martial XP, minor injury risk' },
          { id: 'yield', label: 'Abandon the Caravan', hint: 'Zero casualties, -35 Gold' },
        ],
      };
    case 'chasm_encounter':
      return {
        id,
        kind,
        year: state.worldYear,
        title: 'The Unbridgeable Chasm',
        description:
          'A lone Realm 1 Layer 1 rogue ascendant demands tribute at the gate. Even a Peak Martial Grandmaster cannot pierce an Aether Barrier.',
        choices: [
          { id: 'kneel', label: 'Offer Respect & Tribute (50 Gold)', hint: 'Survive and gain +15 Aether Resonance' },
          { id: 'defy', label: 'Draw Mundane Steel in Defiance', hint: 'Near-certain fatal blow without Ascendant power' },
        ],
      };
  }
}

/**
 * Resolves the active Mortal World crisis deterministically with Zero Plot Armor.
 */
export function resolveMortalCrisis(state: GameState, choiceId: string): GameState {
  const crisis = state.mortalWorld.activeCrisis;
  if (!crisis || state.gameOver) return state;

  const rng = createRng(state.seed, state.rngState);
  let next: GameState = {
    ...state,
    rngState: rng.getState(),
    mortalWorld: {
      ...state.mortalWorld,
      activeCrisis: null,
    },
  };

  if (crisis.kind === 'chasm_encounter' && choiceId === 'defy') {
    const survived = state.character.mortalRank >= 5 && rng.chance(0.15);
    if (!survived) {
      return handleCharacterDeath(
        next,
        'Slain in one strike across the Mortal Chasm by a Realm 1 Ascendant',
      );
    }
    return {
      ...next,
      rngState: rng.getState(),
      mortalWorld: {
        ...next.mortalWorld,
        aetherResonance: Math.min(100, next.mortalWorld.aetherResonance + 30),
        mortalPrestige: next.mortalWorld.mortalPrestige + 20,
      },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        'war',
        `${next.character.name} barely survived defying a Realm 1 Ascendant, gaining +30% Aether Resonance!`,
      ),
    };
  }

  if (crisis.kind === 'chasm_encounter') {
    return {
      ...next,
      mortalWorld: {
        ...next.mortalWorld,
        gold: Math.max(0, next.mortalWorld.gold - 50),
        aetherResonance: Math.min(100, next.mortalWorld.aetherResonance + 15),
      },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        'milestone',
        `Paid tribute to the Realm 1 Ascendant and studied their Aether aura (+15% Resonance).`,
      ),
    };
  }

  if (crisis.kind === 'war') {
    if (choiceId === 'rally') {
      const deathRisk = Math.max(0.06, 0.24 - state.character.mortalRank * 0.03);
      if (rng.chance(deathRisk)) {
        return handleCharacterDeath(next, 'Fell on the field during a Feudal Border War');
      }
      return {
        ...next,
        rngState: rng.getState(),
        mortalWorld: {
          ...next.mortalWorld,
          gold: next.mortalWorld.gold + 70,
          mortalPrestige: next.mortalWorld.mortalPrestige + 15,
          aetherResonance: Math.min(100, next.mortalWorld.aetherResonance + 12),
        },
        chronicle: appendChronicle(
          next.chronicle,
          next.worldYear,
          'war',
          `Victory in the Feudal Border War (+70 Gold, +15 Prestige).`,
        ),
      };
    }
    return {
      ...next,
      mortalWorld: {
        ...next.mortalWorld,
        gold: Math.max(0, next.mortalWorld.gold - 60),
      },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        'war',
        `Paid 60 Gold war tribute to spare ${next.dynastyName} from siege.`,
      ),
    };
  }

  if (crisis.kind === 'plague') {
    const hiredHelp = choiceId === 'apothecaries' && next.mortalWorld.gold >= 50;
    const goldAfter = hiredHelp ? next.mortalWorld.gold - 50 : next.mortalWorld.gold;
    const mortalityChance = hiredHelp ? 0.08 : 0.28;

    let chronicle = next.chronicle;
    const updatedFamily = next.family.map((m) => {
      if (!m.alive) return m;
      if (rng.chance(mortalityChance)) {
        chronicle = appendChronicle(
          chronicle,
          next.worldYear,
          'dynasty',
          `PLAGUE TRAGEDY: ${m.name} succumbed to the Winter Fever Plague.`,
        );
        return { ...m, alive: false, causeOfDeath: 'Winter Fever Plague' };
      }
      return m;
    });

    const nextHeirId = resolveDesignatedHeirId(
      updatedFamily,
      next.heirLaw,
      next.character.designatedHeirId,
    );

    next = {
      ...next,
      rngState: rng.getState(),
      family: updatedFamily,
      character: { ...next.character, designatedHeirId: nextHeirId },
      mortalWorld: { ...next.mortalWorld, gold: goldAfter },
      chronicle,
    };

    if (rng.chance(hiredHelp ? 0.03 : 0.14)) {
      return handleCharacterDeath(next, 'Winter Fever Plague');
    }
    return next;
  }

  if (crisis.kind === 'famine') {
    if (choiceId === 'relief' && next.mortalWorld.gold >= 40) {
      const nextMerit = next.character.heavenlyMerit + 10;
      return {
        ...next,
        alignment: deriveAlignmentFromActions(nextMerit, next.character.bloodKarma),
        character: { ...next.character, heavenlyMerit: nextMerit },
        mortalWorld: {
          ...next.mortalWorld,
          gold: next.mortalWorld.gold - 40,
          aetherResonance: Math.min(100, next.mortalWorld.aetherResonance + 10),
        },
        chronicle: appendChronicle(
          next.chronicle,
          next.worldYear,
          'milestone',
          `Opened granaries during the famine (+10 Heavenly Merit, +10% Resonance).`,
        ),
      };
    }
    return {
      ...next,
      character: { ...next.character, willHeart: Math.max(0, next.character.willHeart - 5) },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        'milestone',
        `Guarded the vaults through the famine (-5 Will-Heart).`,
      ),
    };
  }

  // Bandits
  if (choiceId === 'ambush') {
    return {
      ...next,
      mortalWorld: {
        ...next.mortalWorld,
        gold: next.mortalWorld.gold + 55,
        martialProgress: Math.min(100, next.mortalWorld.martialProgress + 15),
      },
      chronicle: appendChronicle(
        next.chronicle,
        next.worldYear,
        'war',
        `Routed the Ironwolf raiders (+55 Gold, +15% Martial Mastery).`,
      ),
    };
  }

  return {
    ...next,
    mortalWorld: { ...next.mortalWorld, gold: Math.max(0, next.mortalWorld.gold - 35) },
    chronicle: appendChronicle(
      next.chronicle,
      next.worldYear,
      'war',
      `Abandoned the caravan to Ironwolf raiders (-35 Gold).`,
    ),
  };
}

/**
 * Advances the prologue lifespan clock by `deltaYears` (e.g. `0.25`, `1`, `5`).
 * Updates character aging, family aging & natural mortality, passive income,
 * Aether accumulation (if Ascendant), and rolls Mortal World crises.
 */
export function advancePrologueTime(state: GameState, deltaYears: number): GameState {
  if (state.gameOver || deltaYears <= 0) return state;

  const rng = createRng(state.seed, state.rngState);
  const exactYear = state.worldYear + (state.worldDay - 1) / 365 + deltaYears;
  const nextWorldYear = Math.floor(exactYear);
  const nextWorldDay = Math.max(1, Math.min(365, Math.floor((exactYear - nextWorldYear) * 365) + 1));
  const nextAge = Number((state.character.ageYears + deltaYears).toFixed(2));
  const maxLifespanNum = toNumber(parseBigNum(state.character.maxLifespanYears));

  // Age living family members (zero plot armor — natural old age kills them permanently)
  let chronicle = state.chronicle;
  const nextFamily = state.family.map((member) => {
    if (!member.alive) return member;
    const aged = Number((member.ageYears + deltaYears).toFixed(2));
    if (aged >= member.maxLifespanYears) {
      chronicle = appendChronicle(
        chronicle,
        Math.floor(nextWorldYear),
        'dynasty',
        `${member.name} passed away of old age at ${Math.floor(aged)} years.`,
      );
      return { ...member, ageYears: aged, alive: false, causeOfDeath: 'Old Age' };
    }
    return { ...member, ageYears: aged };
  });

  const nextHeirId = resolveDesignatedHeirId(
    nextFamily,
    state.heirLaw,
    state.character.designatedHeirId,
  );

  // Passive estate income & Aether accumulation if Ascendant
  const income = Math.round((state.mortalWorld.estates * 22 + 8) * deltaYears);
  let nextAether = state.character.currentAether;
  if (state.character.realm > 0) {
    const cur = parseBigNum(state.character.currentAether);
    const rate = parseBigNum(state.character.aetherRatePerYear);
    nextAether = serializeBigNum(accumulateQi(cur, rate, deltaYears));
  }

  let nextState: GameState = {
    ...state,
    rngState: rng.getState(),
    worldYear: nextWorldYear,
    worldDay: nextWorldDay,
    character: {
      ...state.character,
      ageYears: nextAge,
      currentAether: nextAether,
      designatedHeirId: nextHeirId,
    },
    family: nextFamily,
    mortalWorld: {
      ...state.mortalWorld,
      gold: state.mortalWorld.gold + income,
      activitiesRemaining: Math.min(
        2,
        state.mortalWorld.activitiesRemaining + Math.floor(deltaYears * 2),
      ),
    },
    chronicle,
  };

  // Check active character lifespan expiration
  if (nextAge >= maxLifespanNum) {
    return handleCharacterDeath(nextState, 'Lifespan Exhausted (Old Age)');
  }

  // Roll a Mortal World crisis if still Tier 0 and no crisis is active
  if (nextState.character.realm === 0 && !nextState.mortalWorld.activeCrisis && deltaYears >= 1) {
    const crisis = maybeGenerateMortalCrisis(nextState, rng);
    nextState = {
      ...nextState,
      rngState: rng.getState(),
      mortalWorld: {
        ...nextState.mortalWorld,
        activeCrisis: crisis,
      },
    };
  }

  return nextState;
}
