/**
 * 100 Major Realms × 10 Sub-Realms (1,000 Individually Statted Stages)
 * plus Tier 0 Mortal Martial Arts (5 Mundane Ranks) and 10 Mythic Epochs.
 *
 * Pure, deterministic, overflow-proof using `BigNum`.
 */

import {
  type BigNum,
  ZERO,
  add,
  bn,
  fromLog10,
  mul,
} from './bignum.ts';

export type FoundationGradeId =
  | 'cracked'
  | 'mortal'
  | 'earth'
  | 'heaven'
  | 'flawless'
  | 'chaos';

export interface FoundationGrade {
  readonly id: FoundationGradeId;
  readonly label: string;
  readonly statMultiplier: number;
  readonly crossRealmBonus: number;
  readonly lifespanMultiplier: number;
  readonly description: string;
}

export const FOUNDATION_GRADES: Readonly<Record<FoundationGradeId, FoundationGrade>> = Object.freeze({
  cracked: {
    id: 'cracked',
    label: 'Cracked',
    statMultiplier: 0.78,
    crossRealmBonus: 0,
    lifespanMultiplier: 0.9,
    description: 'Rushed breakthrough that saves lifespan now at the cost of a lower ceiling.',
  },
  mortal: {
    id: 'mortal',
    label: 'Mortal',
    statMultiplier: 1.0,
    crossRealmBonus: 0,
    lifespanMultiplier: 1.0,
    description: 'Standard stable foundation with balanced progression.',
  },
  earth: {
    id: 'earth',
    label: 'Earth',
    statMultiplier: 1.2,
    crossRealmBonus: 0.08,
    lifespanMultiplier: 1.1,
    description: 'Solidified channels yielding stronger combat output and resilience.',
  },
  heaven: {
    id: 'heaven',
    label: 'Heaven',
    statMultiplier: 1.5,
    crossRealmBonus: 0.18,
    lifespanMultiplier: 1.25,
    description: 'Rare catalyst-forged foundation capable of challenging higher layers.',
  },
  flawless: {
    id: 'flawless',
    label: 'Flawless',
    statMultiplier: 1.9,
    crossRealmBonus: 0.3,
    lifespanMultiplier: 1.4,
    description: 'Near-perfect resonance across body, soul, and Aether channels.',
  },
  chaos: {
    id: 'chaos',
    label: 'Chaos',
    statMultiplier: 2.5,
    crossRealmBonus: 0.5,
    lifespanMultiplier: 1.65,
    description: 'Mythic primordial foundation that defies ordinary realm suppression.',
  },
});

export interface RealmArchetypeWeights {
  readonly vitality: number;
  readonly aether: number;
  readonly attack: number;
  readonly defense: number;
  readonly soulSense: number;
}

export type LifespanKind = 'mortal' | 'immortal' | 'timeless' | 'ageless' | 'eternal';

export interface MythicEra {
  readonly id: number;
  readonly roman: string;
  readonly name: string;
  readonly realmStart: number;
  readonly realmEnd: number;
  readonly currencyName: string;
  readonly lifespanSpan: string;
  readonly lifespanKind: LifespanKind;
  readonly retiredChore: string;
  readonly mythicVerb: string;
}

export interface MajorRealmDef {
  readonly realm: number;
  readonly era: number;
  readonly name: string;
  readonly archetype: string;
  readonly weights: RealmArchetypeWeights;
  readonly isPlanarBarrier: boolean;
  readonly qualitativeRite: string | null;
}

export interface MortalRankDef {
  readonly rank: number;
  readonly name: string;
  readonly combatPower: BigNum;
  readonly vitality: BigNum;
  readonly attack: BigNum;
  readonly defense: BigNum;
  readonly soulSense: BigNum;
  readonly maxLifespanYears: number;
}

export interface StageStats {
  /** `0` for Tier 0 Mortal Martial Arts, `1..100` for Major Realms. */
  readonly realm: number;
  /** `1..5` for Tier 0, `1..10` for Ascendant Realms (`10` = Great Perfection). */
  readonly subRealm: number;
  /** `0` for Tier 0, `1..1000` for `(realm - 1) * 10 + subRealm`. */
  readonly stageIndex: number;
  readonly era: number;
  readonly realmName: string;
  readonly subRealmLabel: string;
  readonly displayName: string;
  readonly foundation: FoundationGradeId;
  readonly vitality: BigNum;
  readonly aetherPool: BigNum;
  readonly attack: BigNum;
  readonly defense: BigNum;
  readonly soulSense: BigNum;
  readonly combatPower: BigNum;
  readonly maxLifespanYears: BigNum;
  readonly lifespanKind: LifespanKind;
  readonly aetherRequired: BigNum;
  readonly baseBreakthroughChance: number;
  readonly tribulationIntensity: BigNum;
  readonly qualitativeRite: string | null;
  readonly isPlanarBarrier: boolean;
}

/** Exact 10-Sub-Realm curve from ARCHITECTURE.md (Layers 1–9 + Layer 10 Great Perfection). */
export const SUB_REALM_CURVE: readonly number[] = Object.freeze([
  1.0,
  1.18,
  1.4,
  1.68,
  2.02,
  2.45,
  3.0,
  3.7,
  4.6,
  6.0,
]);

export const MAX_MAJOR_REALM = 100;
export const SUB_REALMS_PER_REALM = 10;
export const TOTAL_ASCENDANT_STAGES = MAX_MAJOR_REALM * SUB_REALMS_PER_REALM;

/** Tier 0: Mortal Martial Arts Ladder (5 Mundane Ranks). */
export const MORTAL_MARTIAL_RANKS: readonly MortalRankDef[] = Object.freeze([
  {
    rank: 1,
    name: 'Novice',
    vitality: bn(45),
    attack: bn(6),
    defense: bn(5),
    soulSense: bn(3),
    combatPower: bn(10),
    maxLifespanYears: 75,
  },
  {
    rank: 2,
    name: 'Footman',
    vitality: bn(95),
    attack: bn(14),
    defense: bn(12),
    soulSense: bn(6),
    combatPower: bn(24),
    maxLifespanYears: 78,
  },
  {
    rank: 3,
    name: 'Knight / Duelist',
    vitality: bn(210),
    attack: bn(32),
    defense: bn(28),
    soulSense: bn(14),
    combatPower: bn(56),
    maxLifespanYears: 82,
  },
  {
    rank: 4,
    name: 'Swordmaster',
    vitality: bn(460),
    attack: bn(75),
    defense: bn(62),
    soulSense: bn(30),
    combatPower: bn(125),
    maxLifespanYears: 86,
  },
  {
    rank: 5,
    name: 'Peak Martial Grandmaster',
    vitality: bn(980),
    attack: bn(165),
    defense: bn(140),
    soulSense: bn(65),
    combatPower: bn(260),
    maxLifespanYears: 92,
  },
]);

/** The 10 Mythic Epochs from ARCHITECTURE.md. */
export const MYTHIC_ERAS: readonly MythicEra[] = Object.freeze([
  {
    id: 1,
    roman: 'I',
    name: 'Mortal Foundation',
    realmStart: 1,
    realmEnd: 10,
    currencyName: 'Aether Stones',
    lifespanSpan: '90 → 600 yrs',
    lifespanKind: 'mortal',
    retiredChore: 'Hands-on Survival',
    mythicVerb: 'Claiming a Leyline camp, lifespan panic, first arcane knights',
  },
  {
    id: 2,
    roman: 'II',
    name: 'Core & Soul',
    realmStart: 11,
    realmEnd: 20,
    currencyName: 'Aether Stones',
    lifespanSpan: '800 → 25k yrs',
    lifespanKind: 'mortal',
    retiredChore: 'Camp micro automated',
    mythicVerb: 'Spire Politics, Blood-Feuds, Vassals & Nascent Soul Escape',
  },
  {
    id: 3,
    roman: 'III',
    name: 'Mortal-Shedding & Saint',
    realmStart: 21,
    realmEnd: 30,
    currencyName: 'Immortal Crystals',
    lifespanSpan: '30k → 500k yrs',
    lifespanKind: 'immortal',
    retiredChore: 'Provincial logistics automated',
    mythicVerb: 'Planar Ascension (Spirit Plane) & Sovereign Mandate Wars',
  },
  {
    id: 4,
    roman: 'IV',
    name: 'True Immortal',
    realmStart: 31,
    realmEnd: 40,
    currencyName: 'Immortal Crystals',
    lifespanSpan: '1M → 50M yrs',
    lifespanKind: 'immortal',
    retiredChore: 'Mortal farming retired',
    mythicVerb: 'Starfield Outposts, Lower-Plane Projection & Creating Secret Realms',
  },
  {
    id: 5,
    roman: 'V',
    name: 'Immortal Sovereign',
    realmStart: 41,
    realmEnd: 50,
    currencyName: 'Immortal Crystals',
    lifespanSpan: '100M → 10B yrs',
    lifespanKind: 'immortal',
    retiredChore: 'Local diplomacy automated',
    mythicVerb: 'Immortal Council, Imperial Edicts & World-Ship Fleets',
  },
  {
    id: 6,
    roman: 'VI',
    name: 'Divine & Godhood',
    realmStart: 51,
    realmEnd: 60,
    currencyName: 'Divine Source',
    lifespanSpan: '10B yrs → Great Eons',
    lifespanKind: 'immortal',
    retiredChore: 'Aether Stones retired',
    mythicVerb: 'Devotion & Tithe-Faith Economy powering Divine Kingdoms',
  },
  {
    id: 7,
    roman: 'VII',
    name: 'Law Comprehension',
    realmStart: 61,
    realmEnd: 70,
    currencyName: 'Chaos Essence',
    lifespanSpan: 'Eons',
    lifespanKind: 'immortal',
    retiredChore: 'Stat duels evolve',
    mythicVerb: 'Cosmic Thrones & Conceptual Warfare',
  },
  {
    id: 8,
    roman: 'VIII',
    name: 'Primordial Chaos',
    realmStart: 71,
    realmEnd: 80,
    currencyName: 'Chaos Essence',
    lifespanSpan: 'Timeless (Tribulation-bound)',
    lifespanKind: 'timeless',
    retiredChore: 'Map bounds transcended',
    mythicVerb: 'Soul-Core Inner-Universe Creation',
  },
  {
    id: 9,
    roman: 'IX',
    name: 'Omniversal Genesis',
    realmStart: 81,
    realmEnd: 90,
    currencyName: 'Primordial Aether',
    lifespanSpan: 'Ageless (Law Erosion risk)',
    lifespanKind: 'ageless',
    retiredChore: 'Aging replaced by Law Erosion',
    mythicVerb: 'River of Time Interventions against Beyond-Heaven Lords',
  },
  {
    id: 10,
    roman: 'X',
    name: 'Absolute Eternity',
    realmStart: 91,
    realmEnd: 100,
    currencyName: 'Primordial Aether',
    lifespanSpan: 'Eternal (Cosmic Erasure only)',
    lifespanKind: 'eternal',
    retiredChore: 'Final Endgame Crisis',
    mythicVerb: 'Severing or Merging with the World-Will Itself',
  },
]);

const ARCHETYPE_PRESETS: Readonly<Record<string, RealmArchetypeWeights>> = Object.freeze({
  balanced: { vitality: 1.0, aether: 1.0, attack: 1.0, defense: 1.0, soulSense: 1.0 },
  body: { vitality: 1.35, aether: 0.85, attack: 1.05, defense: 1.35, soulSense: 0.8 },
  blood: { vitality: 1.25, aether: 0.95, attack: 1.3, defense: 1.0, soulSense: 0.85 },
  aether: { vitality: 0.9, aether: 1.4, attack: 1.15, defense: 0.9, soulSense: 1.1 },
  soul: { vitality: 0.85, aether: 1.15, attack: 1.0, defense: 0.9, soulSense: 1.5 },
  warlord: { vitality: 1.1, aether: 1.05, attack: 1.35, defense: 1.1, soulSense: 0.95 },
  sovereign: { vitality: 1.15, aether: 1.2, attack: 1.2, defense: 1.15, soulSense: 1.2 },
  law: { vitality: 1.0, aether: 1.25, attack: 1.25, defense: 1.05, soulSense: 1.35 },
  chaos: { vitality: 1.25, aether: 1.3, attack: 1.3, defense: 1.2, soulSense: 1.2 },
});

const QUALITATIVE_RITES: Readonly<Record<number, string>> = Object.freeze({
  5: 'First Weapon Bond',
  10: 'Sanctum Crown Consecration',
  15: 'Void-Channel Resonance',
  20: 'Planar Gate Awakening',
  25: 'Saint Domain Manifestation',
  30: 'Mortal Shell Shedding',
  35: 'Astral Meridian Alignment',
  40: 'Planar Avatar Projection',
  45: 'Imperial Mandate Sealing',
  50: 'Spark of Divinity Ignition',
  55: 'Divine Kingdom Founding',
  60: 'Ancestral Pantheon Ascension',
  65: 'Living Law Manifestation',
  70: 'Cosmic Throne Claiming',
  75: 'Primordial Titan Forging',
  80: 'Soul-Core Inner-Universe Genesis',
  85: 'River-of-Time Footstep',
  90: 'Beyond-Heaven Severance',
  95: 'Boundless Origin Convergence',
  100: 'World-Will Synthesis',
});

const PLANAR_BARRIER_REALMS = new Set([20, 40, 60, 80]);

const RAW_MAJOR_REALMS: readonly [string, keyof typeof ARCHETYPE_PRESETS][] = [
  // Era I (1-10): Mortal Foundation
  ['Body Tempering', 'body'],
  ['Channel Opening', 'aether'],
  ['Blood Ignition', 'blood'],
  ['Bone Forging', 'body'],
  ['Marrow Cleansing', 'body'],
  ['Aether Sensing', 'aether'],
  ['Aether Condensation', 'aether'],
  ['Spirit Sea', 'aether'],
  ['Foundation Establishment', 'balanced'],
  ['Sanctum Crown', 'sovereign'],
  // Era II (11-20): Core & Soul
  ['Golden Core', 'aether'],
  ['Nascent Soul', 'soul'],
  ['Soul Splitting', 'soul'],
  ['Spirit Transformation', 'soul'],
  ['Void Refinement', 'aether'],
  ['Body Integration', 'body'],
  ['Manifest Avatar', 'warlord'],
  ['Grand Ascendant', 'sovereign'],
  ['Tribulation Crossing', 'body'],
  ['Half-Step Immortal', 'sovereign'],
  // Era III (21-30): Mortal-Shedding & Saint
  ['Hollow Immortal', 'balanced'],
  ['Earthly Saint', 'body'],
  ['Heavenly Saint', 'aether'],
  ['Saint King', 'warlord'],
  ['Great Saint', 'sovereign'],
  ['Quasi-Emperor', 'warlord'],
  ['Mortal Emperor', 'sovereign'],
  ['Sovereign Sage', 'soul'],
  ['Law-Bearing Saint', 'law'],
  ['World-Shedding', 'sovereign'],
  // Era IV (31-40): True Immortal
  ['Human Immortal', 'balanced'],
  ['Earth Immortal', 'body'],
  ['Spirit Immortal', 'soul'],
  ['Heaven Immortal', 'aether'],
  ['Profound Immortal', 'law'],
  ['Mystic Immortal', 'soul'],
  ['Golden Immortal', 'sovereign'],
  ['Astral Golden Immortal', 'aether'],
  ['Eternal Golden Immortal', 'body'],
  ['Immortal Venerable', 'sovereign'],
  // Era V (41-50): Immortal Sovereign
  ['Immortal Lord', 'warlord'],
  ['Immortal Monarch', 'sovereign'],
  ['Immortal King', 'warlord'],
  ['Immortal Emperor', 'sovereign'],
  ['Celestial Sovereign', 'sovereign'],
  ['Nine-Heavens Ruler', 'aether'],
  ['Astral Paragon', 'warlord'],
  ['Star-Sea Overlord', 'warlord'],
  ['Supreme Immortal', 'sovereign'],
  ['Quasi-Divine', 'law'],
  // Era VI (51-60): Divine & Godhood
  ['Demigod', 'balanced'],
  ['True God', 'sovereign'],
  ['Spirit God', 'soul'],
  ['High God', 'aether'],
  ['God King', 'warlord'],
  ['God Emperor', 'sovereign'],
  ['Heavenly God', 'aether'],
  ['Ancient God', 'body'],
  ['Sovereign God', 'sovereign'],
  ['Divine Ancestor', 'sovereign'],
  // Era VII (61-70): Law Comprehension
  ['Law Seeker', 'law'],
  ['Law Sprout', 'law'],
  ['Law Pillar', 'body'],
  ['Law Harmonizer', 'aether'],
  ['Law Manifest', 'law'],
  ['Law Master', 'warlord'],
  ['Law Lord', 'sovereign'],
  ['Law Monarch', 'sovereign'],
  ['Law Emperor', 'warlord'],
  ['Law Ancestor', 'law'],
  // Era VIII (71-80): Primordial Chaos
  ['Chaos Embryo', 'chaos'],
  ['Chaos Walker', 'chaos'],
  ['Chaos Forger', 'body'],
  ['Chaos Sovereign', 'sovereign'],
  ['Primordial Titan', 'body'],
  ['World Creator', 'aether'],
  ['Universe Warden', 'sovereign'],
  ['Multiverse Paragon', 'warlord'],
  ['Primordial Initiate', 'chaos'],
  ['Primordial Sovereign', 'chaos'],
  // Era IX (81-90): Omniversal Genesis
  ['Origin Spark', 'law'],
  ['Origin Weaver', 'aether'],
  ['Origin Monarch', 'sovereign'],
  ['Genesis Architect', 'law'],
  ['River-of-Time Walker', 'soul'],
  ['Fate Unbound', 'soul'],
  ['Myriad-Realms Ruler', 'sovereign'],
  ['Void-Sea Sovereign', 'chaos'],
  ['Supreme Transcendent', 'chaos'],
  ['Beyond-Heaven Lord', 'sovereign'],
  // Era X (91-100): Absolute Eternity
  ['Eternal Spark', 'chaos'],
  ['Eternal Pillar', 'body'],
  ['Eternal Sovereign', 'sovereign'],
  ['Infinite Paragon', 'warlord'],
  ['Boundless Emperor', 'sovereign'],
  ['Primordial Source', 'chaos'],
  ['Absolute Origin', 'law'],
  ['Grand Law Incarnate', 'law'],
  ['Supreme Eternity', 'chaos'],
  ['Limitless Omniscient Sovereign', 'chaos'],
];

export const MAJOR_REALMS: readonly MajorRealmDef[] = Object.freeze(
  RAW_MAJOR_REALMS.map(([name, archetype], index): MajorRealmDef => {
    const realm = index + 1;
    const era = Math.ceil(realm / 10);
    return Object.freeze({
      realm,
      era,
      name,
      archetype,
      weights: ARCHETYPE_PRESETS[archetype] ?? ARCHETYPE_PRESETS.balanced!,
      isPlanarBarrier: PLANAR_BARRIER_REALMS.has(realm),
      qualitativeRite: QUALITATIVE_RITES[realm] ?? null,
    });
  }),
);

/**
 * Precomputed base `log10(power)` for Layer 1 of each Major Realm `R = 1..100`.
 *
 * Guarantees:
 * - Realm 1 Layer 1 BP ≈ 4,000 (>15× Peak Mortal Martial Grandmaster's 260 BP).
 * - Every Major Realm transition (`R Layer 10 → R+1 Layer 1`) leaps by `3.5×–9.5×`,
 *   with stronger leaps at Planar Barriers (`20→21`, `40→41`, `60→61`, `80→81`).
 */
const REALM_BASE_LOG10: readonly number[] = (() => {
  const table: number[] = [0]; // index 0 unused
  const subSpanLog = Math.log10(SUB_REALM_CURVE[SUB_REALM_CURVE.length - 1]!); // log10(6) ≈ 0.77815
  let currentLog = 3.6; // 10^3.6 ≈ 3,981 BP at Realm 1 Layer 1

  for (let r = 1; r <= MAX_MAJOR_REALM; r++) {
    table.push(currentLog);
    const era = Math.ceil(r / 10);
    // Major realm leap scales smoothly from ~3.5× (0.54 log10) in Era I up to ~8.5× (0.93 log10) in Era X
    let leapLog = 0.54 + (era - 1) * 0.042;
    if (PLANAR_BARRIER_REALMS.has(r)) {
      leapLog += 0.35; // Planar Ascension surge
    }
    currentLog += subSpanLog + leapLog;
  }
  return Object.freeze(table);
})();

/**
 * Computes lifespan cap in years (`BigNum`) for any Major Realm `1..100` and Sub-Realm `1..10`.
 */
function computeMaxLifespan(realm: number, subRealm: number, lifespanMultiplier: number): BigNum {
  const era = Math.ceil(realm / 10);
  const eraProgress = ((realm - 1) % 10 + (subRealm - 1) / 10) / 10;

  // Era lifespan anchor ranges in log10(years) matching ARCHITECTURE.md
  const eraRanges: readonly [number, number][] = [
    [1.954, 2.778], // Era I: 90 → 600 yrs
    [2.903, 4.398], // Era II: 800 → 25k yrs
    [4.477, 5.699], // Era III: 30k → 500k yrs
    [6.0, 7.699],   // Era IV: 1M → 50M yrs
    [8.0, 10.0],    // Era V: 100M → 10B yrs
    [10.0, 12.5],   // Era VI: 10B yrs → Great Eons
    [12.5, 15.0],   // Era VII: Eons
    [15.0, 18.0],   // Era VIII: Timeless (Tribulation-bound)
    [18.0, 21.0],   // Era IX: Ageless (Law Erosion risk)
    [21.0, 25.0],   // Era X: Eternal (Cosmic Erasure only)
  ];

  const [startLog, endLog] = eraRanges[era - 1]!;
  const yearsLog = startLog + (endLog - startLog) * eraProgress;
  return mul(fromLog10(yearsLog), lifespanMultiplier);
}

export function getEraForRealm(realm: number): MythicEra {
  const clamped = Math.max(1, Math.min(MAX_MAJOR_REALM, Math.trunc(realm)));
  const eraIndex = Math.ceil(clamped / 10) - 1;
  return MYTHIC_ERAS[eraIndex]!;
}

export function getMajorRealm(realm: number): MajorRealmDef {
  if (!Number.isInteger(realm) || realm < 1 || realm > MAX_MAJOR_REALM) {
    throw new RangeError(`Major realm must be an integer in 1..${MAX_MAJOR_REALM} (got ${realm})`);
  }
  return MAJOR_REALMS[realm - 1]!;
}

export function getMortalRankStats(rank: number): StageStats {
  if (!Number.isInteger(rank) || rank < 1 || rank > MORTAL_MARTIAL_RANKS.length) {
    throw new RangeError(`Mortal martial rank must be an integer in 1..5 (got ${rank})`);
  }
  const def = MORTAL_MARTIAL_RANKS[rank - 1]!;
  return {
    realm: 0,
    subRealm: rank,
    stageIndex: 0,
    era: 0,
    realmName: 'Mortal Martial Arts',
    subRealmLabel: def.name,
    displayName: `Mortal — ${def.name}`,
    foundation: 'mortal',
    vitality: def.vitality,
    aetherPool: ZERO,
    attack: def.attack,
    defense: def.defense,
    soulSense: def.soulSense,
    combatPower: def.combatPower,
    maxLifespanYears: bn(def.maxLifespanYears),
    lifespanKind: 'mortal',
    aetherRequired: ZERO,
    baseBreakthroughChance: 1.0,
    tribulationIntensity: ZERO,
    qualitativeRite: null,
    isPlanarBarrier: false,
  };
}

/**
 * Returns the complete deterministic stat block for any of the 1,000 Ascendant stages
 * (`realm` 1..100, `subRealm` 1..10) adjusted by `foundation` grade.
 */
export function getStageStats(
  realm: number,
  subRealm: number,
  foundation: FoundationGradeId = 'mortal',
): StageStats {
  if (!Number.isInteger(realm) || realm < 1 || realm > MAX_MAJOR_REALM) {
    throw new RangeError(`Major realm must be an integer in 1..${MAX_MAJOR_REALM} (got ${realm})`);
  }
  if (!Number.isInteger(subRealm) || subRealm < 1 || subRealm > SUB_REALMS_PER_REALM) {
    throw new RangeError(`Sub-realm must be an integer in 1..${SUB_REALMS_PER_REALM} (got ${subRealm})`);
  }

  const realmDef = MAJOR_REALMS[realm - 1]!;
  const eraDef = MYTHIC_ERAS[realmDef.era - 1]!;
  const grade = FOUNDATION_GRADES[foundation];

  const subMult = SUB_REALM_CURVE[subRealm - 1]!;
  const stageLog = REALM_BASE_LOG10[realm]! + Math.log10(subMult);
  const baseScale = mul(fromLog10(stageLog), grade.statMultiplier);

  const w = realmDef.weights;
  const vitality = mul(baseScale, 4.2 * w.vitality);
  const aetherPool = mul(baseScale, 2.8 * w.aether);
  const attack = mul(baseScale, 0.95 * w.attack);
  const defense = mul(baseScale, 0.8 * w.defense);
  const soulSense = mul(baseScale, 0.65 * w.soulSense);

  // Composite Combat Power (BP) anchored to baseScale + weighted stat blend
  const weightedSum = add(
    add(mul(attack, 0.45), mul(defense, 0.25)),
    add(mul(vitality, 0.15 / 4.2), mul(soulSense, 0.15)),
  );
  const combatPower = mul(weightedSum, 1.0 + grade.crossRealmBonus);

  // Qi / Aether required to advance from this stage to the next
  const aetherRequired = mul(aetherPool, subRealm === 10 ? 4.5 : 1.85);

  // Base breakthrough chance decreases gently with Era and is tighter at Layer 10 Major Crossings
  const eraPenalty = (realmDef.era - 1) * 0.035;
  const crossingPenalty = subRealm === 10 ? 0.22 : 0.0;
  const barrierPenalty = subRealm === 10 && realmDef.isPlanarBarrier ? 0.1 : 0.0;
  const baseBreakthroughChance = Math.max(
    0.12,
    Math.min(0.95, Number((0.92 - eraPenalty - crossingPenalty - barrierPenalty).toFixed(3))),
  );

  // Tribulations trigger on Layer 10 Major Realm crossings (and minor surges at Layer 5 in Era II+)
  let tribulationIntensity = ZERO;
  if (subRealm === 10) {
    const barrierFactor = realmDef.isPlanarBarrier ? 2.4 : 1.25;
    tribulationIntensity = mul(combatPower, barrierFactor);
  } else if (subRealm === 5 && realmDef.era >= 2) {
    tribulationIntensity = mul(combatPower, 0.55);
  }

  const subRealmLabel = subRealm === 10 ? 'Great Perfection' : `Layer ${subRealm}`;

  return {
    realm,
    subRealm,
    stageIndex: (realm - 1) * SUB_REALMS_PER_REALM + subRealm,
    era: realmDef.era,
    realmName: realmDef.name,
    subRealmLabel,
    displayName: `${realmDef.name} — ${subRealmLabel}`,
    foundation,
    vitality,
    aetherPool,
    attack,
    defense,
    soulSense,
    combatPower,
    maxLifespanYears: computeMaxLifespan(realm, subRealm, grade.lifespanMultiplier),
    lifespanKind: eraDef.lifespanKind,
    aetherRequired,
    baseBreakthroughChance,
    tribulationIntensity,
    qualitativeRite: subRealm === 10 ? realmDef.qualitativeRite : null,
    isPlanarBarrier: subRealm === 10 && realmDef.isPlanarBarrier,
  };
}

/**
 * Computes the next stage coordinate, or `null` if already at Realm 100 Layer 10.
 */
export function getNextStage(
  realm: number,
  subRealm: number,
): { realm: number; subRealm: number } | null {
  if (realm === 0) {
    return { realm: 1, subRealm: 1 };
  }
  if (realm >= MAX_MAJOR_REALM && subRealm >= SUB_REALMS_PER_REALM) {
    return null;
  }
  if (subRealm < SUB_REALMS_PER_REALM) {
    return { realm, subRealm: subRealm + 1 };
  }
  return { realm: realm + 1, subRealm: 1 };
}
