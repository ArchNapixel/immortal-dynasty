/**
 * Versioned GameState, Forward Save Migration Pipeline, Compressed Save Strings,
 * and IndexedDB Storage Layer for Immortal Dynasty.
 *
 * Schema v3 adds Phase 3 Analytical Calendar (Regent Presets, Unattended Drift),
 * Will-Heart & Inner Demons, Alignment Paths, Non-Lethal Scars/Afflictions,
 * Treasured Artifacts (for Active Tribulation Sacrifices), Stasis Coffin, and Law Intent.
 */

import LZString from 'lz-string';
import {
  type SerializedBigNum,
  bn,
  isFiniteBigNum,
  parseBigNum,
  serializeBigNum,
} from './bignum.ts';
import type { RegentPresetId } from './calendar.ts';
import {
  type AncestorMemorial,
  type DynastyEpitaph,
  type FamilyMember,
  type HeirLawId,
  type MortalWorldState,
  createInitialMortalWorld,
  getOriginDef,
} from './mortal.ts';
import { createRng } from './prng.ts';
import {
  type FoundationGradeId,
  FOUNDATION_GRADES,
  MAX_MAJOR_REALM,
  SUB_REALMS_PER_REALM,
  getEraForRealm,
  getMortalRankStats,
  getStageStats,
} from './realms.ts';
import type { RecipeMasteryRecord } from './alchemy.ts';
import type { ForgedArtifact } from './forging.ts';
import { type AscensionTome, STARTER_ARCHIVE_TOMES } from './manuals.ts';
import type { LeylineVeinState, ProceduralRelic } from './treasures.ts';
import type { Affliction, AlignmentPathId, TreasuredArtifact } from './will.ts';

export const CURRENT_SCHEMA_VERSION = 5;
export const SAVE_STRING_PREFIX = 'IDYN1:';
export const CHRONICLE_MAX_ENTRIES = 250;

export const IDB_DATABASE_NAME = 'ImmortalDynastyDB';
export const IDB_DATABASE_VERSION = 1;
export const IDB_SAVES_STORE = 'saves';
export const DEFAULT_AUTOSAVE_SLOT = 'autosave';

export type StorytellerProfile = 'balanced' | 'ruthless' | 'chaotic';

export type FounderOriginId =
  | 'mortal_child'
  | 'mortal_noble'
  | 'wandering_prodigy'
  | 'minor_order'
  | 'immortal_born';

export type OriginRelicId =
  | 'emerald_dew_vial'
  | 'sovereign_mirror'
  | 'archmaster_ring'
  | 'rune_tablet'
  | 'slaughter_banner'
  | 'true_mortal';

export type ChronicleCategory = 'milestone' | 'breakthrough' | 'dynasty' | 'war' | 'system';

export interface ChronicleEntry {
  readonly year: number;
  readonly category: ChronicleCategory;
  readonly text: string;
}

export interface CharacterSaveState {
  readonly id: string;
  readonly name: string;
  readonly ageYears: number;
  readonly maxLifespanYears: SerializedBigNum;
  /** `0` = Mortal Martial Arts, `1..100` = Major Realm. */
  readonly realm: number;
  /** `1..10` for Ascendant Realms (`0` if Tier 0 Mortal). */
  readonly subRealm: number;
  /** `1..5` for Tier 0 Mortal Martial Arts (`0` once Ascendant). */
  readonly mortalRank: number;
  readonly foundation: FoundationGradeId;
  readonly currentAether: SerializedBigNum;
  readonly aetherRatePerYear: SerializedBigNum;
  readonly willHeart: number;
  readonly heavenlyMerit: number;
  readonly bloodKarma: number;
  readonly designatedHeirId: string | null;
}

export interface CraftingArchiveState {
  readonly leyline: LeylineVeinState;
  readonly recipeMastery: readonly RecipeMasteryRecord[];
  readonly forgedArtifacts: readonly ForgedArtifact[];
  readonly archiveTomes: readonly AscensionTome[];
  readonly relics: readonly ProceduralRelic[];
  readonly lifespanElixirsUsed: number;
  readonly orderContribution: number;
}

export interface GameState {
  readonly schemaVersion: number;
  readonly saveId: string;
  readonly slotName: string;
  readonly createdAt: number;
  readonly updatedAt: number;
  readonly seed: string;
  readonly rngState: number;
  readonly worldYear: number;
  readonly worldDay: number;
  readonly era: number;
  readonly storyteller: StorytellerProfile;
  readonly regentPreset: RegentPresetId;
  readonly unattendedDrift: number;
  readonly founderOrigin: FounderOriginId;
  readonly originRelic: OriginRelicId;
  readonly alignment: AlignmentPathId;
  readonly innerDemons: number;
  readonly afflictions: readonly Affliction[];
  readonly artifacts: readonly TreasuredArtifact[];
  readonly stasisActive: boolean;
  readonly shellShedCount: number;
  readonly lawIntent: string | null;
  readonly hardcoreSolo: boolean;
  readonly heirLaw: HeirLawId;
  readonly dynastyName: string;
  readonly generation: number;
  readonly peakRealm: number;
  readonly peakSubRealm: number;
  readonly peakMortalRank: number;
  readonly character: CharacterSaveState;
  readonly family: readonly FamilyMember[];
  readonly ancestors: readonly AncestorMemorial[];
  readonly mortalWorld: MortalWorldState;
  readonly crafting: CraftingArchiveState;
  readonly gameOver: boolean;
  readonly epitaph: DynastyEpitaph | null;
  readonly chronicle: readonly ChronicleEntry[];
  readonly migrationLog: readonly string[];
}

export interface NewGameOptions {
  readonly seed?: string;
  readonly dynastyName?: string;
  readonly founderName?: string;
  readonly slotName?: string;
  readonly storyteller?: StorytellerProfile;
  readonly founderOrigin?: FounderOriginId;
  readonly originRelic?: OriginRelicId;
  readonly hardcoreSolo?: boolean;
  readonly heirLaw?: HeirLawId;
  readonly alignment?: AlignmentPathId;
  readonly regentPreset?: RegentPresetId;
}

export interface SaveMigration {
  readonly fromVersion: number;
  readonly toVersion: number;
  readonly description: string;
  readonly migrate: (raw: Record<string, unknown>) => Record<string, unknown>;
}

export interface MigrationResult<T = GameState> {
  readonly state: T;
  readonly originalVersion: number;
  readonly finalVersion: number;
  readonly migrated: boolean;
  readonly stepsApplied: readonly string[];
}

export interface SaveSlotRecord {
  readonly slotKey: string;
  readonly slotName: string;
  readonly dynastyName: string;
  readonly schemaVersion: number;
  readonly worldYear: number;
  readonly realm: number;
  readonly subRealm: number;
  readonly updatedAt: number;
  readonly payload: GameState;
}

export type SaveSlotMeta = Omit<SaveSlotRecord, 'payload'>;

export class SaveMigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveMigrationError';
  }
}

const DEFAULT_STARTING_ARTIFACTS: readonly TreasuredArtifact[] = Object.freeze([
  {
    id: 'art-ancestral-sigil',
    name: 'Ancestral Barrier Sigil',
    tier: 1,
    bonusPercent: 28,
  },
]);

export function createDefaultCraftingState(): CraftingArchiveState {
  return {
    leyline: {
      veinElement: 'verdant',
      crucibleElement: 'flame',
      forgeElement: 'stone',
      reservePct: 100,
    },
    recipeMastery: [],
    forgedArtifacts: [],
    archiveTomes: [...STARTER_ARCHIVE_TOMES],
    relics: [],
    lifespanElixirsUsed: 0,
    orderContribution: 200,
  };
}

/**
 * Built-in forward migration registry:
 * - `v0 → v1`: Upgrades legacy unversioned saves into canonical v1 with normalized BigNum fields.
 * - `v1 → v2`: Adds Phase 2 Mortal World, Heir Law, Family, Hall of Ancestors, and Epitaph.
 * - `v2 → v3`: Adds Phase 3 Calendar Drift/Regent Preset, Will-Heart Alignment, Afflictions & Artifacts.
 */
export const DEFAULT_MIGRATIONS: readonly SaveMigration[] = Object.freeze([
  {
    fromVersion: 0,
    toVersion: 1,
    description: 'Upgrade legacy unversioned save into schema v1 with normalized BigNum fields',
    migrate: (raw) => {
      const now = Date.now();
      const seed = typeof raw.seed === 'string' && raw.seed.length > 0 ? raw.seed : 'legacy-seed';
      const rng = createRng(seed);
      const rawChar =
        raw.character && typeof raw.character === 'object'
          ? (raw.character as Record<string, unknown>)
          : {};

      const realm =
        typeof rawChar.realm === 'number' && Number.isInteger(rawChar.realm)
          ? Math.max(0, Math.min(MAX_MAJOR_REALM, rawChar.realm))
          : 0;
      const subRealm =
        realm === 0
          ? 0
          : typeof rawChar.subRealm === 'number' && Number.isInteger(rawChar.subRealm)
            ? Math.max(1, Math.min(SUB_REALMS_PER_REALM, rawChar.subRealm))
            : 1;
      const mortalRank =
        realm === 0
          ? typeof rawChar.mortalRank === 'number'
            ? Math.max(1, Math.min(5, Math.trunc(rawChar.mortalRank)))
            : 1
          : 0;

      const stage = realm === 0 ? getMortalRankStats(mortalRank) : getStageStats(realm, subRealm);

      const coerceBn = (val: unknown, fallback: string): string => {
        if (typeof val === 'number' && Number.isFinite(val)) return serializeBigNum(bn(val));
        if (typeof val === 'string') {
          try {
            return serializeBigNum(parseBigNum(val));
          } catch {
            return fallback;
          }
        }
        return fallback;
      };

      const existingLog = Array.isArray(raw.migrationLog)
        ? raw.migrationLog.filter((item): item is string => typeof item === 'string')
        : [];

      return {
        schemaVersion: 1,
        saveId: typeof raw.saveId === 'string' ? raw.saveId : `migrated-${now}`,
        slotName: typeof raw.slotName === 'string' ? raw.slotName : 'Migrated Chronicle',
        createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
        updatedAt: now,
        seed,
        rngState: typeof raw.rngState === 'number' ? raw.rngState >>> 0 : rng.getState(),
        worldYear: typeof raw.worldYear === 'number' ? Math.max(1, Math.trunc(raw.worldYear)) : 1,
        worldDay: typeof raw.worldDay === 'number' ? Math.max(1, Math.min(365, Math.trunc(raw.worldDay))) : 1,
        era: realm === 0 ? 0 : getEraForRealm(realm).id,
        storyteller:
          raw.storyteller === 'ruthless' || raw.storyteller === 'chaotic'
            ? raw.storyteller
            : 'balanced',
        founderOrigin:
          raw.founderOrigin === 'mortal_noble' ||
          raw.founderOrigin === 'wandering_prodigy' ||
          raw.founderOrigin === 'minor_order' ||
          raw.founderOrigin === 'immortal_born'
            ? raw.founderOrigin
            : 'mortal_child',
        originRelic:
          raw.originRelic === 'emerald_dew_vial' ||
          raw.originRelic === 'sovereign_mirror' ||
          raw.originRelic === 'archmaster_ring' ||
          raw.originRelic === 'rune_tablet' ||
          raw.originRelic === 'slaughter_banner'
            ? raw.originRelic
            : 'true_mortal',
        dynastyName: typeof raw.dynastyName === 'string' ? raw.dynastyName : 'House Aurelian',
        generation: typeof raw.generation === 'number' ? Math.max(1, Math.trunc(raw.generation)) : 1,
        character: {
          id: typeof rawChar.id === 'string' ? rawChar.id : 'founder-1',
          name: typeof rawChar.name === 'string' ? rawChar.name : 'Aldric',
          ageYears: typeof rawChar.ageYears === 'number' ? Math.max(0, rawChar.ageYears) : 16,
          maxLifespanYears: coerceBn(
            rawChar.maxLifespanYears,
            serializeBigNum(stage.maxLifespanYears),
          ),
          realm,
          subRealm,
          mortalRank,
          foundation:
            typeof rawChar.foundation === 'string' && rawChar.foundation in FOUNDATION_GRADES
              ? (rawChar.foundation as FoundationGradeId)
              : 'mortal',
          currentAether: coerceBn(rawChar.currentAether ?? rawChar.qi, '0'),
          aetherRatePerYear: coerceBn(rawChar.aetherRatePerYear ?? rawChar.qiRate, '0'),
          willHeart: typeof rawChar.willHeart === 'number' ? Math.max(0, Math.min(100, rawChar.willHeart)) : 75,
          heavenlyMerit: typeof rawChar.heavenlyMerit === 'number' ? rawChar.heavenlyMerit : 0,
          bloodKarma: typeof rawChar.bloodKarma === 'number' ? rawChar.bloodKarma : 0,
          designatedHeirId:
            typeof rawChar.designatedHeirId === 'string' ? rawChar.designatedHeirId : null,
        },
        chronicle: Array.isArray(raw.chronicle) ? raw.chronicle.slice(-CHRONICLE_MAX_ENTRIES) : [],
        migrationLog: [...existingLog, 'v0->v1: Upgraded legacy save to schema v1'],
      };
    },
  },
  {
    fromVersion: 1,
    toVersion: 2,
    description: 'Add Phase 2 Mortal World, Strict Heir Law, Family, Ancestors, and Epitaph',
    migrate: (raw) => {
      const origin = (
        typeof raw.founderOrigin === 'string' ? raw.founderOrigin : 'mortal_child'
      ) as FounderOriginId;
      const char = (raw.character ?? {}) as Record<string, unknown>;
      const realm = typeof char.realm === 'number' ? char.realm : 0;
      const subRealm = typeof char.subRealm === 'number' ? char.subRealm : 0;
      const mortalRank = typeof char.mortalRank === 'number' ? char.mortalRank : realm === 0 ? 1 : 0;

      const existingLog = Array.isArray(raw.migrationLog)
        ? raw.migrationLog.filter((item): item is string => typeof item === 'string')
        : [];

      const mortalWorld = createInitialMortalWorld(origin);
      const patchedMortalWorld: MortalWorldState =
        realm > 0
          ? {
              ...mortalWorld,
              hasAetherRoot: true,
              rootQuality: mortalWorld.rootQuality === 'none' ? 'impure' : mortalWorld.rootQuality,
              aetherResonance: 100,
            }
          : mortalWorld;

      return {
        ...raw,
        schemaVersion: 2,
        hardcoreSolo: typeof raw.hardcoreSolo === 'boolean' ? raw.hardcoreSolo : false,
        heirLaw:
          raw.heirLaw === 'highest_talent' || raw.heirLaw === 'chosen' ? raw.heirLaw : 'eldest',
        peakRealm: typeof raw.peakRealm === 'number' ? raw.peakRealm : realm,
        peakSubRealm: typeof raw.peakSubRealm === 'number' ? raw.peakSubRealm : subRealm,
        peakMortalRank: typeof raw.peakMortalRank === 'number' ? raw.peakMortalRank : mortalRank,
        family: Array.isArray(raw.family) ? raw.family : [],
        ancestors: Array.isArray(raw.ancestors) ? raw.ancestors : [],
        mortalWorld:
          raw.mortalWorld && typeof raw.mortalWorld === 'object'
            ? raw.mortalWorld
            : patchedMortalWorld,
        gameOver: typeof raw.gameOver === 'boolean' ? raw.gameOver : false,
        epitaph: raw.epitaph && typeof raw.epitaph === 'object' ? raw.epitaph : null,
        migrationLog: [
          ...existingLog,
          'v1->v2: Added Phase 2 Mortal World, Strict Heir Law, Family, Ancestors, and Epitaph',
        ],
      };
    },
  },
  {
    fromVersion: 2,
    toVersion: 3,
    description: 'Add Phase 3 Calendar Presets, Drift, Alignment, Inner Demons, Afflictions, and Artifacts',
    migrate: (raw) => {
      const existingLog = Array.isArray(raw.migrationLog)
        ? raw.migrationLog.filter((item): item is string => typeof item === 'string')
        : [];
      return {
        ...raw,
        schemaVersion: 3,
        regentPreset:
          raw.regentPreset === 'aggressive_expansion' || raw.regentPreset === 'alchemy_focus'
            ? raw.regentPreset
            : 'turtle_ascend',
        unattendedDrift: typeof raw.unattendedDrift === 'number' ? raw.unattendedDrift : 0,
        alignment:
          raw.alignment === 'dark' || raw.alignment === 'unorthodox' ? raw.alignment : 'righteous',
        innerDemons: typeof raw.innerDemons === 'number' ? raw.innerDemons : 0,
        afflictions: Array.isArray(raw.afflictions) ? raw.afflictions : [],
        artifacts: Array.isArray(raw.artifacts) ? raw.artifacts : [...DEFAULT_STARTING_ARTIFACTS],
        stasisActive: typeof raw.stasisActive === 'boolean' ? raw.stasisActive : false,
        shellShedCount: typeof raw.shellShedCount === 'number' ? raw.shellShedCount : 0,
        lawIntent: typeof raw.lawIntent === 'string' ? raw.lawIntent : null,
        migrationLog: [
          ...existingLog,
          'v2->v3: Added Phase 3 Calendar Presets, Drift, Alignment, Inner Demons, Afflictions, and Artifacts',
        ],
      };
    },
  },
  {
    fromVersion: 3,
    toVersion: 4,
    description: 'Add Phase 6 Fivefold Leylines, Alchemy Mastery, Forged Artifacts, Grand Archive & Relics',
    migrate: (raw) => {
      const existingLog = Array.isArray(raw.migrationLog)
        ? raw.migrationLog.filter((item): item is string => typeof item === 'string')
        : [];
      return {
        ...raw,
        schemaVersion: 4,
        crafting:
          raw.crafting && typeof raw.crafting === 'object'
            ? raw.crafting
            : createDefaultCraftingState(),
        migrationLog: [
          ...existingLog,
          'v3->v4: Added Phase 6 Fivefold Leylines, Alchemy Mastery, Forged Artifacts, Grand Archive & Relics',
        ],
      };
    },
  },
  {
    fromVersion: 4,
    toVersion: 5,
    description: 'Add BitLife Age 10 Root Testing Ceremony, Order Rank/Contribution, Active Focus & Life Event Popups',
    migrate: (raw) => {
      const existingLog = Array.isArray(raw.migrationLog)
        ? raw.migrationLog.filter((item): item is string => typeof item === 'string')
        : [];
      const mw = (raw.mortalWorld ?? {}) as Record<string, unknown>;
      const char = (raw.character ?? {}) as Record<string, unknown>;
      const isAscendant = typeof char.realm === 'number' && char.realm > 0;
      return {
        ...raw,
        schemaVersion: 5,
        mortalWorld: {
          ...mw,
          activeFocus: mw.activeFocus ?? 'martial_tempering',
          activitiesRemaining: typeof mw.activitiesRemaining === 'number' ? mw.activitiesRemaining : 2,
          rankTrialPending: Boolean(mw.rankTrialPending),
          rootTested: typeof mw.rootTested === 'boolean' ? mw.rootTested : isAscendant,
          orderRank: typeof mw.orderRank === 'string' ? mw.orderRank : isAscendant ? 'outer_disciple' : 'none',
          orderName: typeof mw.orderName === 'string' ? mw.orderName : null,
          orderContribution: typeof mw.orderContribution === 'number' ? mw.orderContribution : 0,
          pendingEvent: mw.pendingEvent ?? null,
        },
        migrationLog: [
          ...existingLog,
          'v4->v5: Added BitLife Age 10 Root Testing Ceremony, Order Rank & Active Focus',
        ],
      };
    },
  },
]);

/**
 * Creates a fresh deterministic `GameState` at `CURRENT_SCHEMA_VERSION`.
 */
export function createInitialGameState(options: NewGameOptions = {}): GameState {
  const now = Date.now();
  const seed = options.seed?.trim() || `dynasty-${now}`;
  const rng = createRng(seed);

  const founderOrigin = options.founderOrigin ?? 'mortal_child';
  const originDef = getOriginDef(founderOrigin);
  const originRelic = options.originRelic ?? 'emerald_dew_vial';
  const storyteller = options.storyteller ?? 'balanced';
  const regentPreset = options.regentPreset ?? 'turtle_ascend';
  const alignment: AlignmentPathId =
    options.alignment ??
    (originRelic === 'slaughter_banner'
      ? 'dark'
      : originRelic === 'true_mortal'
        ? 'righteous'
        : 'unorthodox');
  const dynastyName = options.dynastyName?.trim() || 'House Valen';
  const founderName = options.founderName?.trim() || 'Caelum Valen';
  const slotName = options.slotName?.trim() || `${dynastyName} Chronicle`;
  const hardcoreSolo = options.hardcoreSolo ?? false;
  const heirLaw = options.heirLaw ?? 'eldest';

  const realm = originDef.startingRealm;
  const subRealm = originDef.startsAscendant ? 1 : 0;
  const mortalRank = originDef.startingMortalRank;
  const foundation: FoundationGradeId = founderOrigin === 'immortal_born' ? 'earth' : 'mortal';

  const stage =
    realm === 0 ? getMortalRankStats(mortalRank) : getStageStats(realm, subRealm, foundation);

  const startingRate = originDef.startsAscendant ? serializeBigNum(bn(1200)) : '0';

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    saveId: `save-${rng.int(100000, 999999)}-${now}`,
    slotName,
    createdAt: now,
    updatedAt: now,
    seed,
    rngState: rng.getState(),
    worldYear: 1,
    worldDay: 1,
    era: realm === 0 ? 0 : getEraForRealm(realm).id,
    storyteller,
    regentPreset,
    unattendedDrift: 0,
    founderOrigin,
    originRelic,
    alignment,
    innerDemons: 0,
    afflictions: [],
    artifacts: [...DEFAULT_STARTING_ARTIFACTS],
    stasisActive: false,
    shellShedCount: 0,
    lawIntent: null,
    hardcoreSolo,
    heirLaw,
    dynastyName,
    generation: 1,
    peakRealm: realm,
    peakSubRealm: subRealm,
    peakMortalRank: mortalRank,
    character: {
      id: 'founder-1',
      name: founderName,
      ageYears: originDef.startingAge,
      maxLifespanYears: serializeBigNum(stage.maxLifespanYears),
      realm,
      subRealm,
      mortalRank,
      foundation,
      currentAether: '0',
      aetherRatePerYear: startingRate,
      willHeart: 80,
      heavenlyMerit: originRelic === 'true_mortal' ? 25 : 0,
      bloodKarma: originRelic === 'slaughter_banner' ? 30 : 0,
      designatedHeirId: null,
    },
    family: [],
    ancestors: [],
    mortalWorld: createInitialMortalWorld(founderOrigin),
    crafting: createDefaultCraftingState(),
    gameOver: false,
    epitaph: null,
    chronicle: [
      {
        year: 1,
        category: 'milestone',
        text: `${founderName} founded the chronicle of ${dynastyName} as a ${originDef.name} (${stage.displayName}).`,
      },
    ],
    migrationLog: [],
  };
}

export function validateGameState(candidate: unknown): GameState {
  if (!candidate || typeof candidate !== 'object') {
    throw new SaveMigrationError('Save payload must be an object');
  }
  const s = candidate as Record<string, unknown>;

  if (typeof s.schemaVersion !== 'number' || !Number.isInteger(s.schemaVersion)) {
    throw new SaveMigrationError('Invalid schemaVersion');
  }
  if (typeof s.seed !== 'string' || s.seed.length === 0) {
    throw new SaveMigrationError('Missing or invalid seed');
  }
  if (!s.character || typeof s.character !== 'object') {
    throw new SaveMigrationError('Missing character object');
  }

  const c = s.character as Record<string, unknown>;
  if (
    typeof c.realm !== 'number' ||
    !Number.isInteger(c.realm) ||
    c.realm < 0 ||
    c.realm > MAX_MAJOR_REALM
  ) {
    throw new SaveMigrationError(`Invalid character realm: ${String(c.realm)}`);
  }

  if (c.realm > 0) {
    if (
      typeof c.subRealm !== 'number' ||
      !Number.isInteger(c.subRealm) ||
      c.subRealm < 1 ||
      c.subRealm > SUB_REALMS_PER_REALM
    ) {
      throw new SaveMigrationError(`Invalid character subRealm: ${String(c.subRealm)}`);
    }
  }

  for (const field of ['maxLifespanYears', 'currentAether', 'aetherRatePerYear'] as const) {
    const rawVal = c[field];
    if (typeof rawVal !== 'string') {
      throw new SaveMigrationError(`Character field "${field}" must be a serialized BigNum string`);
    }
    const parsed = parseBigNum(rawVal);
    if (!isFiniteBigNum(parsed)) {
      throw new SaveMigrationError(`Character field "${field}" is not a finite BigNum`);
    }
  }

  if (typeof c.ageYears !== 'number' || !Number.isFinite(c.ageYears) || c.ageYears < 0) {
    throw new SaveMigrationError('Invalid character ageYears');
  }

  return candidate as GameState;
}

export function migrateSaveData(
  raw: unknown,
  migrations: readonly SaveMigration[] = DEFAULT_MIGRATIONS,
  targetVersion: number = CURRENT_SCHEMA_VERSION,
): MigrationResult<GameState> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new SaveMigrationError('Cannot migrate non-object save data');
  }

  let working: Record<string, unknown> = structuredClone(raw as Record<string, unknown>);
  const rawVersion = working.schemaVersion;
  const originalVersion =
    typeof rawVersion === 'number' && Number.isInteger(rawVersion) && rawVersion >= 0
      ? rawVersion
      : 0;

  if (originalVersion > targetVersion) {
    throw new SaveMigrationError(
      `Save schemaVersion ${originalVersion} is newer than supported version ${targetVersion}`,
    );
  }

  let currentVersion = originalVersion;
  const stepsApplied: string[] = [];

  while (currentVersion < targetVersion) {
    const step = migrations.find((m) => m.fromVersion === currentVersion);
    if (!step) {
      throw new SaveMigrationError(
        `Missing save migration path from schemaVersion ${currentVersion} to ${targetVersion}`,
      );
    }
    if (step.toVersion <= currentVersion) {
      throw new SaveMigrationError(
        `Invalid non-advancing migration: ${step.fromVersion} -> ${step.toVersion}`,
      );
    }
    working = step.migrate(working);
    working.schemaVersion = step.toVersion;
    stepsApplied.push(`v${step.fromVersion}->v${step.toVersion}: ${step.description}`);
    currentVersion = step.toVersion;
  }

  const validated = validateGameState(working);
  return {
    state: validated,
    originalVersion,
    finalVersion: currentVersion,
    migrated: stepsApplied.length > 0,
    stepsApplied,
  };
}

export function exportSaveString(state: GameState): string {
  const json = JSON.stringify(state);
  const compressed = LZString.compressToEncodedURIComponent(json);
  return `${SAVE_STRING_PREFIX}${compressed}`;
}

export function importSaveString(
  encoded: string,
  migrations: readonly SaveMigration[] = DEFAULT_MIGRATIONS,
  targetVersion: number = CURRENT_SCHEMA_VERSION,
): MigrationResult<GameState> {
  const trimmed = encoded.trim();
  if (!trimmed.startsWith(SAVE_STRING_PREFIX)) {
    throw new SaveMigrationError(`Invalid save string format (expected prefix "${SAVE_STRING_PREFIX}")`);
  }

  const payload = trimmed.slice(SAVE_STRING_PREFIX.length);
  const decompressed = LZString.decompressFromEncodedURIComponent(payload);
  if (!decompressed) {
    throw new SaveMigrationError('Failed to decompress save string (corrupted or truncated)');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decompressed);
  } catch {
    throw new SaveMigrationError('Decompressed save string is not valid JSON');
  }

  return migrateSaveData(parsed, migrations, targetVersion);
}

function getIndexedDB(): IDBFactory {
  if (typeof globalThis.indexedDB === 'undefined') {
    throw new SaveMigrationError('IndexedDB is not available in this environment');
  }
  return globalThis.indexedDB;
}

function openSaveDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const idb = getIndexedDB();
    const request = idb.open(IDB_DATABASE_NAME, IDB_DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_SAVES_STORE)) {
        const store = db.createObjectStore(IDB_SAVES_STORE, { keyPath: 'slotKey' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new SaveMigrationError(`Failed to open IndexedDB: ${request.error?.message ?? 'unknown error'}`));
  });
}

function toSlotRecord(slotKey: string, state: GameState): SaveSlotRecord {
  const updatedAt = Date.now();
  const stamped: GameState = { ...state, updatedAt };
  return {
    slotKey,
    slotName: stamped.slotName,
    dynastyName: stamped.dynastyName,
    schemaVersion: stamped.schemaVersion,
    worldYear: stamped.worldYear,
    realm: stamped.character.realm,
    subRealm: stamped.character.subRealm,
    updatedAt,
    payload: stamped,
  };
}

export async function saveToIndexedDB(
  state: GameState,
  slotKey: string = DEFAULT_AUTOSAVE_SLOT,
): Promise<SaveSlotMeta> {
  const db = await openSaveDatabase();
  const record = toSlotRecord(slotKey, state);

  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_SAVES_STORE, 'readwrite');
    const store = tx.objectStore(IDB_SAVES_STORE);
    store.put(record);

    tx.oncomplete = () => {
      db.close();
      const { payload: _payload, ...meta } = record;
      resolve(meta);
    };
    tx.onerror = () => {
      db.close();
      reject(new SaveMigrationError(`IndexedDB save failed: ${tx.error?.message ?? 'unknown error'}`));
    };
  });
}

export async function saveRawRecordToIndexedDB(
  slotKey: string,
  rawPayload: Record<string, unknown>,
): Promise<void> {
  const db = await openSaveDatabase();
  const record = {
    slotKey,
    slotName: typeof rawPayload.slotName === 'string' ? rawPayload.slotName : slotKey,
    dynastyName: typeof rawPayload.dynastyName === 'string' ? rawPayload.dynastyName : 'Unknown',
    schemaVersion: typeof rawPayload.schemaVersion === 'number' ? rawPayload.schemaVersion : 0,
    worldYear: typeof rawPayload.worldYear === 'number' ? rawPayload.worldYear : 1,
    realm: 0,
    subRealm: 0,
    updatedAt: Date.now(),
    payload: rawPayload,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_SAVES_STORE, 'readwrite');
    tx.objectStore(IDB_SAVES_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new SaveMigrationError(`IndexedDB raw save failed: ${tx.error?.message ?? 'unknown error'}`));
    };
  });
}

export async function loadFromIndexedDB(
  slotKey: string = DEFAULT_AUTOSAVE_SLOT,
  migrations: readonly SaveMigration[] = DEFAULT_MIGRATIONS,
  targetVersion: number = CURRENT_SCHEMA_VERSION,
): Promise<MigrationResult<GameState> | null> {
  const db = await openSaveDatabase();

  const record = await new Promise<SaveSlotRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(IDB_SAVES_STORE, 'readonly');
    const req = tx.objectStore(IDB_SAVES_STORE).get(slotKey);
    req.onsuccess = () => resolve(req.result as SaveSlotRecord | undefined);
    req.onerror = () =>
      reject(new SaveMigrationError(`IndexedDB load failed: ${req.error?.message ?? 'unknown error'}`));
    tx.oncomplete = () => db.close();
  });

  if (!record) return null;

  const result = migrateSaveData(record.payload, migrations, targetVersion);
  if (result.migrated) {
    await saveToIndexedDB(result.state, slotKey);
  }
  return result;
}

export async function listSaveSlots(): Promise<SaveSlotMeta[]> {
  const db = await openSaveDatabase();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_SAVES_STORE, 'readonly');
    const req = tx.objectStore(IDB_SAVES_STORE).getAll();
    req.onsuccess = () => {
      const records = (req.result as SaveSlotRecord[]) ?? [];
      const metas: SaveSlotMeta[] = records
        .map(({ payload: _payload, ...meta }) => meta)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(metas);
    };
    req.onerror = () =>
      reject(new SaveMigrationError(`IndexedDB list failed: ${req.error?.message ?? 'unknown error'}`));
    tx.oncomplete = () => db.close();
  });
}

export async function deleteSaveSlot(slotKey: string): Promise<void> {
  const db = await openSaveDatabase();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_SAVES_STORE, 'readwrite');
    tx.objectStore(IDB_SAVES_STORE).delete(slotKey);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new SaveMigrationError(`IndexedDB delete failed: ${tx.error?.message ?? 'unknown error'}`));
    };
  });
}

export async function clearAllSaves(): Promise<void> {
  const db = await openSaveDatabase();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_SAVES_STORE, 'readwrite');
    tx.objectStore(IDB_SAVES_STORE).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(new SaveMigrationError(`IndexedDB clear failed: ${tx.error?.message ?? 'unknown error'}`));
    };
  });
}
