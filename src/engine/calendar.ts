/**
 * Phase 3 — Analytical Calendar, Era-Adaptive Time-Skip Bar, O(1) Macro-Ticks,
 * Poisson Event Sampling, Compounding Crisis Risk, Unattended Drift,
 * 1-Crisis Interrupt Budget, World-Will Storyteller & Regent Standing Presets.
 *
 * Designed so `+1,000 Year` (and even `+1 Great Eon`) leaps execute in <1ms
 * with zero floating-point drift or NaN.
 */

import {
  accumulateQi,
  mul,
  parseBigNum,
  serializeBigNum,
  toNumber,
} from './bignum.ts';
import {
  type LifeEventPopup,
  type MortalCrisis,
  buildRootTestingCeremony,
  handleCharacterDeath,
  resolveDesignatedHeirId,
  rollAgeLifeEvent,
} from './mortal.ts';
import { createRng, type SeededRng } from './prng.ts';
import { getMortalRankStats } from './realms.ts';
import {
  CHRONICLE_MAX_ENTRIES,
  type ChronicleCategory,
  type ChronicleEntry,
  type GameState,
  type StorytellerProfile,
} from './state.ts';

export type RegentPresetId = 'turtle_ascend' | 'aggressive_expansion' | 'alchemy_focus';

export interface LeapButtonSpec {
  readonly id: string;
  readonly label: string;
  readonly years: number;
}

export interface PoissonEventSummary {
  readonly goodFortunes: number;
  readonly misfortunes: number;
  readonly enlightenments: number;
  readonly borderSparks: number;
}

export interface CalendarLeapResult {
  readonly state: GameState;
  readonly requestedYears: number;
  readonly appliedYears: number;
  readonly interruptedByCrisis: boolean;
  readonly crisisTriggered: MortalCrisis | null;
  readonly crisisProbability: number;
  readonly driftDelta: number;
  readonly poisson: PoissonEventSummary;
  readonly elapsedMs: number;
}

export interface StorytellerConfig {
  readonly id: StorytellerProfile;
  readonly label: string;
  readonly baseCrisisRatePerYear: number;
  readonly fortuneRatePerYear: number;
  readonly misfortuneRatePerYear: number;
  readonly driftMultiplier: number;
  readonly description: string;
}

export const STORYTELLER_PROFILES: Readonly<Record<StorytellerProfile, StorytellerConfig>> =
  Object.freeze({
    balanced: {
      id: 'balanced',
      label: 'Balanced Order',
      baseCrisisRatePerYear: 0.08,
      fortuneRatePerYear: 0.14,
      misfortuneRatePerYear: 0.09,
      driftMultiplier: 1.0,
      description: 'Steady tension-and-recovery rhythm.',
    },
    ruthless: {
      id: 'ruthless',
      label: 'Ruthless Heavens',
      baseCrisisRatePerYear: 0.16,
      fortuneRatePerYear: 0.1,
      misfortuneRatePerYear: 0.18,
      driftMultiplier: 1.45,
      description: 'Tighter raid intervals, harsher Tribulations, faster Nemesis evolution.',
    },
    chaotic: {
      id: 'chaotic',
      label: 'Chaotic Fate',
      baseCrisisRatePerYear: 0.13,
      fortuneRatePerYear: 0.24,
      misfortuneRatePerYear: 0.17,
      driftMultiplier: 1.25,
      description: 'Wild swings between Golden Ages, Celestial Relics, and sudden Catastrophes.',
    },
  });

export const REGENT_PRESETS: Readonly<
  Record<
    RegentPresetId,
    {
      readonly id: RegentPresetId;
      readonly label: string;
      readonly aetherMult: number;
      readonly goldMult: number;
      readonly driftRate: number;
      readonly crisisMult: number;
      readonly description: string;
    }
  >
> = Object.freeze({
  turtle_ascend: {
    id: 'turtle_ascend',
    label: 'Turtle & Ascend',
    aetherMult: 1.2,
    goldMult: 0.85,
    driftRate: 0.65,
    crisisMult: 0.75,
    description: '+20% Qi rate, lower crisis & drift, reduced expansion income.',
  },
  aggressive_expansion: {
    id: 'aggressive_expansion',
    label: 'Aggressive Expansion',
    aetherMult: 0.9,
    goldMult: 1.45,
    driftRate: 1.35,
    crisisMult: 1.35,
    description: '+45% Gold/Prestige income, higher border sparks and drift.',
  },
  alchemy_focus: {
    id: 'alchemy_focus',
    label: 'Alchemy Focus',
    aetherMult: 1.1,
    goldMult: 1.1,
    driftRate: 0.95,
    crisisMult: 0.95,
    description: 'Balanced Qi & treasury growth with steady Will-Heart recovery.',
  },
});

/**
 * Returns the 6 Era-Adaptive Time-Skip buttons matching the current Era (0..10).
 */
export function getEraLeapButtons(era: number): readonly LeapButtonSpec[] {
  if (era <= 0) {
    return [
      { id: '1d', label: '+1d', years: 1 / 365 },
      { id: '1w', label: '+1w', years: 7 / 365 },
      { id: '1m', label: '+1m', years: 1 / 12 },
      { id: '1y', label: '+1y', years: 1 },
      { id: '3y', label: '+3y', years: 3 },
      { id: '5y', label: '+5y', years: 5 },
    ];
  }
  if (era === 1) {
    return [
      { id: '1d', label: '+1d', years: 1 / 365 },
      { id: '1w', label: '+1w', years: 7 / 365 },
      { id: '1m', label: '+1m', years: 1 / 12 },
      { id: '1y', label: '+1y', years: 1 },
      { id: '5y', label: '+5y', years: 5 },
      { id: '10y', label: '+10y', years: 10 },
    ];
  }
  if (era <= 3) {
    return [
      { id: '1m', label: '+1m', years: 1 / 12 },
      { id: '1y', label: '+1y', years: 1 },
      { id: '5y', label: '+5y', years: 5 },
      { id: '25y', label: '+25y', years: 25 },
      { id: '100y', label: '+100y', years: 100 },
      { id: '1ky', label: '+1ky', years: 1000 },
    ];
  }
  if (era <= 6) {
    return [
      { id: '10y', label: '+10y', years: 10 },
      { id: '100y', label: '+100y', years: 100 },
      { id: '1ky', label: '+1ky', years: 1_000 },
      { id: '10ky', label: '+10ky', years: 10_000 },
      { id: '100ky', label: '+100ky', years: 100_000 },
      { id: '1My', label: '+1My', years: 1_000_000 },
    ];
  }
  return [
    { id: '1ky', label: '+1ky', years: 1_000 },
    { id: '100ky', label: '+100ky', years: 100_000 },
    { id: '1My', label: '+1My', years: 1_000_000 },
    { id: '100My', label: '+100My', years: 100_000_000 },
    { id: '1By', label: '+1By', years: 1_000_000_000 },
    { id: '1Eon', label: '+1 Eon', years: 10_000_000_000 },
  ];
}

/**
 * O(1) Poisson sampler (`λ = rate * dt`).
 * Uses Knuth exact algorithm for `λ <= 30` and Box-Muller Gaussian approximation for `λ > 30`.
 */
export function samplePoisson(lambda: number, rng: SeededRng): number {
  if (!Number.isFinite(lambda) || lambda <= 0) return 0;

  if (lambda <= 30) {
    const L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k += 1;
      p *= rng.next();
    } while (p > L);
    return k - 1;
  }

  // O(1) Gaussian approximation for large lambda (accurate and constant-time even at λ = 10^9)
  const u1 = Math.max(1e-12, rng.next());
  const u2 = rng.next();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * z));
}

/**
 * Compounding crisis probability over `dt` years: `1 - (1 - p)^dt`.
 */
export function computeCompoundingCrisisProb(yearlyRate: number, dtYears: number): number {
  if (yearlyRate <= 0 || dtYears <= 0) return 0;
  const clampedP = Math.min(0.99, Math.max(0, yearlyRate));
  return Math.min(0.98, Math.max(0, 1 - Math.pow(1 - clampedP, dtYears)));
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

export function setRegentPreset(state: GameState, regentPreset: RegentPresetId): GameState {
  return { ...state, regentPreset };
}

function buildInterruptCrisis(state: GameState, year: number, rng: SeededRng): MortalCrisis {
  const isSeclusionCoup = state.stasisActive || state.unattendedDrift >= 60;
  if (isSeclusionCoup) {
    return {
      id: `coup-${year}-${rng.int(100, 999)}`,
      kind: 'war',
      year,
      title: 'Regent Seclusion Coup',
      description:
        'Unattended Drift boiled over during your long leap — ambitious elders and border factions moved against the inner sanctum.',
      choices: [
        { id: 'rally', label: 'Shatter the Gate & Crush the Traitors', hint: '+Prestige & Gold, combat risk' },
        { id: 'tribute', label: 'Buy Off the Conspirators (60 Gold)', hint: 'Immediate de-escalation' },
      ],
    };
  }

  return {
    id: `macro-${year}-${rng.int(100, 999)}`,
    kind: 'bandits',
    year,
    title: 'Frontier Calamity Interrupt',
    description:
      'A compounding border crisis broke out during your time-skip, halting the leap under the 1-Crisis Interrupt Budget.',
    choices: [
      { id: 'ambush', label: 'Dispatch Retainers to Counter-Strike', hint: '+55 Gold & Mastery' },
      { id: 'yield', label: 'Cede the Outpost (-35 Gold)', hint: 'Zero casualties' },
    ],
  };
}

/**
 * Executes an O(1) analytical macro-tick across `dtYears` (days, years, centuries, or eons).
 * Enforces the 1-Crisis Interrupt Budget, closed-form Qi/income integration,
 * Poisson discrete event sampling, and lifespan/heir checks.
 */
export function executeCalendarLeap(
  state: GameState,
  dtYears: number,
  options: { allowInterrupt?: boolean } = {},
): CalendarLeapResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  if (state.gameOver || !Number.isFinite(dtYears) || dtYears <= 0) {
    return {
      state,
      requestedYears: dtYears,
      appliedYears: 0,
      interruptedByCrisis: false,
      crisisTriggered: null,
      crisisProbability: 0,
      driftDelta: 0,
      poisson: { goodFortunes: 0, misfortunes: 0, enlightenments: 0, borderSparks: 0 },
      elapsedMs: 0,
    };
  }

  const allowInterrupt = options.allowInterrupt ?? true;
  const rng = createRng(state.seed, state.rngState);
  const storyteller = STORYTELLER_PROFILES[state.storyteller];
  const preset = REGENT_PRESETS[state.regentPreset];

  // Compounding crisis probability (1-Crisis Interrupt Budget)
  const driftFactor = 1 + state.unattendedDrift / 100;
  const yearlyCrisisRate =
    storyteller.baseCrisisRatePerYear * preset.crisisMult * driftFactor * (state.stasisActive ? 1.5 : 1);
  const crisisProbability = computeCompoundingCrisisProb(yearlyCrisisRate, dtYears);

  let interruptedByCrisis = false;
  let appliedYears = dtYears;
  const canTriggerAdultCrisis = state.character.realm > 0 || state.character.ageYears >= 13;
  if (
    allowInterrupt &&
    canTriggerAdultCrisis &&
    dtYears >= 1 &&
    !state.mortalWorld.activeCrisis &&
    rng.chance(crisisProbability)
  ) {
    interruptedByCrisis = true;
    // Interrupt occurs partway through the leap (deterministic fraction in 0.25..0.85)
    appliedYears = Number((dtYears * rng.float(0.25, 0.85)).toFixed(4));
  }

  // O(1) Poisson sampling for discrete events over `appliedYears`
  const poisson: PoissonEventSummary = {
    goodFortunes: samplePoisson(storyteller.fortuneRatePerYear * appliedYears, rng),
    misfortunes: samplePoisson(storyteller.misfortuneRatePerYear * appliedYears, rng),
    enlightenments: samplePoisson(0.05 * appliedYears, rng),
    borderSparks: samplePoisson(0.07 * preset.crisisMult * appliedYears, rng),
  };

  // Closed-form Qi integration (with Channel Blockage affliction penalty if present)
  const blockagePenalty = state.afflictions.some((a) => a.id === 'channel_blockage') ? 0.8 : 1.0;
  let nextAether = state.character.currentAether;
  if (state.character.realm > 0) {
    const cur = parseBigNum(state.character.currentAether);
    const baseRate = parseBigNum(state.character.aetherRatePerYear);
    const effectiveRate = mul(baseRate, preset.aetherMult * blockagePenalty);
    nextAether = serializeBigNum(accumulateQi(cur, effectiveRate, appliedYears));
  }

  const prevTotalDays = (state.worldYear - 1) * 365 + (state.worldDay - 1);
  const nextExactYear = state.worldYear + (state.worldDay - 1) / 365 + appliedYears;
  const nextWorldYear = Math.floor(nextExactYear + 1e-9);
  const nextWorldDay = Math.max(
    1,
    Math.min(365, Math.floor((nextExactYear - nextWorldYear) * 365 + 1e-9) + 1),
  );
  const nextTotalDays = (nextWorldYear - 1) * 365 + (nextWorldDay - 1);
  const accruedByRate = (annualRate: number): number => {
    if (annualRate <= 0) return 0;
    if (appliedYears >= 1) return Math.round(annualRate * appliedYears);
    return Math.max(
      0,
      Math.floor((nextTotalDays * annualRate) / 365 + 1e-9) -
        Math.floor((prevTotalDays * annualRate) / 365 + 1e-9),
    );
  };

  // Closed-form treasury, prestige & Active Focus passive progression
  const focus = state.mortalWorld.activeFocus ?? 'martial_tempering';
  const estateFocusBonus =
    focus === 'estate_stewardship' ? 1.6 : focus === 'help_family' ? 1.35 : 1.0;
  const passiveGoldAnnual = (state.mortalWorld.estates * 22 + 10) * preset.goldMult * estateFocusBonus;
  const passiveGold = accruedByRate(passiveGoldAnnual);
  const eventGold =
    Math.min(500_000, poisson.goodFortunes * 18) - Math.min(250_000, poisson.misfortunes * 12);
  const nextGold = Math.max(0, state.mortalWorld.gold + passiveGold + eventGold);

  // Passive Childhood / Martial / Contemplation ticks driven strictly by elapsed calendar time
  // (Early childhood ages 0..5 do not train martial arts yet)
  let nextMortalRank = state.character.mortalRank;
  let nextMartialProgress = state.mortalWorld.martialProgress;
  let nextRankTrialPending = state.mortalWorld.rankTrialPending ?? false;
  let nextResonance = state.mortalWorld.aetherResonance;
  let nextCatalyst = state.mortalWorld.catalystUnlocked;
  let nextMaxLifespanStr = state.character.maxLifespanYears;
  let focusChronicleNote: string | null = null;

  if (state.character.realm === 0 && state.character.ageYears >= 6) {
    if (
      (focus === 'martial_tempering' || focus === 'play_explore') &&
      !nextRankTrialPending &&
      nextMortalRank < 5
    ) {
      // Childhood Play & Explore builds gentle early physical foundation (half speed of adult Martial Tempering)
      const isChildPlay = focus === 'play_explore' || state.character.ageYears < 13;
      const yearlyRateByRank = [0, 40, 25, 16, 10, 0];
      const relicBonus =
        state.originRelic === 'archmaster_ring' || state.originRelic === 'rune_tablet' ? 1.2 : 1.0;
      const stageFactor = isChildPlay ? 0.55 : 1.0;
      const gained = accruedByRate((yearlyRateByRank[nextMortalRank] ?? 15) * relicBonus * stageFactor);
      nextMartialProgress = Math.min(100, nextMartialProgress + gained);
      nextResonance = Math.min(100, nextResonance + accruedByRate(isChildPlay ? 6 : 4));

      if (nextMartialProgress >= 100) {
        if (nextMortalRank === 1) {
          nextMortalRank = 2;
          nextMartialProgress = 0;
          nextMaxLifespanStr = serializeBigNum(getMortalRankStats(2).maxLifespanYears);
          focusChronicleNote = `Years of disciplined tempering elevated ${state.character.name} to Mortal — Footman!`;
        } else {
          nextRankTrialPending = true;
          focusChronicleNote = `BOTTLENECK REACHED (100% Mastery): Defeat a Frontier Beast or Martial Rival in Combat to break through to ${getMortalRankStats(nextMortalRank + 1).subRealmLabel}!`;
        }
      }
    } else if (focus === 'quiet_contemplation' || focus === 'study_letters') {
      nextResonance = Math.min(100, nextResonance + accruedByRate(9));
    } else if (focus === 'help_family') {
      nextResonance = Math.min(100, nextResonance + accruedByRate(3));
    }

    if (!nextCatalyst && nextResonance >= 100) {
      nextCatalyst = 'fated_treasure';
      focusChronicleNote =
        focusChronicleNote ??
        `DESTINY CATALYST: Sustained Qi Resonance unlocked Fated Treasure Awakening!`;
    }
  }

  // Refresh Major Activity charges as calendar time advances (max 2 per year; +1 per 6 months)
  const prevHalfYears = Math.floor((state.worldYear * 365 + (state.worldDay - 1)) / 182);
  const nextHalfYears = Math.floor((nextWorldYear * 365 + (nextWorldDay - 1)) / 182);
  const activityRefill = Math.max(0, nextHalfYears - prevHalfYears);
  const nextActivitiesRemaining = Math.min(
    2,
    (state.mortalWorld.activitiesRemaining ?? 2) + activityRefill,
  );

  // Unattended Drift accumulation (longer leaps compound drift; short leaps decay drift)
  const rawDriftDelta =
    appliedYears >= 5
      ? Math.min(35, Math.round(Math.log10(appliedYears) * 10 * storyteller.driftMultiplier * preset.driftRate))
      : -Math.min(state.unattendedDrift, Math.round(appliedYears * 4));
  const nextDrift = Math.max(0, Math.min(100, state.unattendedDrift + rawDriftDelta));

  // Will-Heart gentle recovery (boosted by Quiet Contemplation, halved by Soul Scar)
  const soulScar = state.afflictions.some((a) => a.id === 'soul_scar');
  const contemplationWillBonus = focus === 'quiet_contemplation' ? 6 : 0;
  const willDelta =
    Math.min(25, Math.round(appliedYears * ((soulScar ? 0.5 : 1.2) + contemplationWillBonus))) +
    Math.min(10, poisson.enlightenments * 2) -
    Math.min(15, poisson.misfortunes);
  const nextWill = Math.max(0, Math.min(100, state.character.willHeart + willDelta));

  // Aging (frozen if Stasis Coffin is active)
  const ageDelta = state.stasisActive ? 0 : appliedYears;
  const nextAge = Number((state.character.ageYears + ageDelta).toFixed(4));
  const maxLifespanNum = toNumber(parseBigNum(nextMaxLifespanStr));

  // Age family members in O(family.length)
  let chronicle = state.chronicle;
  const nextFamily = state.family.map((m) => {
    if (!m.alive) return m;
    const aged = Number((m.ageYears + appliedYears).toFixed(2));
    if (aged >= m.maxLifespanYears) {
      chronicle = appendChronicle(
        chronicle,
        nextWorldYear,
        'dynasty',
        `${m.name} passed away of old age at ${Math.floor(aged)} years.`,
      );
      return { ...m, ageYears: aged, alive: false, causeOfDeath: 'Old Age' };
    }
    return { ...m, ageYears: aged };
  });

  const nextHeirId = resolveDesignatedHeirId(
    nextFamily,
    state.heirLaw,
    state.character.designatedHeirId,
  );

  // Add a compact 1-line Era Annal digest for multi-year leaps
  if (appliedYears >= 1) {
    const yrsLabel = appliedYears >= 1000 ? `${Math.round(appliedYears).toLocaleString()}y` : `${appliedYears.toFixed(appliedYears % 1 === 0 ? 0 : 1)}y`;
    chronicle = appendChronicle(
      chronicle,
      nextWorldYear,
      'milestone',
      `Leap +${yrsLabel} (${preset.label}): ${poisson.goodFortunes} fortunes, ${poisson.misfortunes} misfortunes, ${poisson.enlightenments} enlightenments${
        interruptedByCrisis ? ' — INTERRUPTED BY CRISIS.' : '.'
      }`,
    );
  }

  if (focusChronicleNote) {
    chronicle = appendChronicle(chronicle, nextWorldYear, 'breakthrough', focusChronicleNote);
  }

  let crisisTriggered: MortalCrisis | null = null;
  if (interruptedByCrisis) {
    crisisTriggered = buildInterruptCrisis(state, nextWorldYear, rng);
  }

  // Trigger Age 10 Spirit Root Testing Ceremony automatically when crossing age 10!
  let pendingEvent: LifeEventPopup | null = state.mortalWorld.pendingEvent ?? null;
  if (
    !pendingEvent &&
    state.character.realm === 0 &&
    !(state.mortalWorld.rootTested ?? false) &&
    nextAge >= 10
  ) {
    pendingEvent = buildRootTestingCeremony({
      ...state,
      worldYear: nextWorldYear,
      character: { ...state.character, ageYears: nextAge },
    });
  } else if (!pendingEvent && !crisisTriggered && appliedYears >= 1 && nextAge >= 2 && nextAge < 20 && rng.chance(0.55)) {
    pendingEvent = rollAgeLifeEvent(nextAge, nextWorldYear, rng);
  }

  // Passive Order Contribution if serving inside an Order under Order Chores focus
  const inOrder =
    state.mortalWorld.orderRank !== 'none' && state.mortalWorld.orderRank !== 'rogue_cultivator';
  const orderContribGain =
    inOrder && (focus === 'estate_stewardship' || focus === 'help_family')
      ? accruedByRate(28)
      : inOrder
        ? accruedByRate(8)
        : 0;

  let nextState: GameState = {
    ...state,
    rngState: rng.getState(),
    worldYear: nextWorldYear,
    worldDay: nextWorldDay,
    peakMortalRank: Math.max(state.peakMortalRank, nextMortalRank),
    unattendedDrift: nextDrift,
    character: {
      ...state.character,
      ageYears: nextAge,
      mortalRank: nextMortalRank,
      maxLifespanYears: nextMaxLifespanStr,
      currentAether: nextAether,
      willHeart: nextWill,
      designatedHeirId: nextHeirId,
    },
    family: nextFamily,
    mortalWorld: {
      ...state.mortalWorld,
      gold: nextGold,
      mortalPrestige:
        state.mortalWorld.mortalPrestige +
        (focus === 'estate_stewardship' ? Math.round(3 * appliedYears) : 0),
      orderContribution: (state.mortalWorld.orderContribution ?? 0) + orderContribGain,
      martialProgress: nextMartialProgress,
      rankTrialPending: nextRankTrialPending,
      activitiesRemaining: nextActivitiesRemaining,
      aetherResonance: nextResonance,
      catalystUnlocked: nextCatalyst,
      activeCrisis: crisisTriggered ?? state.mortalWorld.activeCrisis,
      pendingEvent,
    },
    chronicle,
  };

  if (!state.stasisActive && nextAge >= maxLifespanNum) {
    nextState = handleCharacterDeath(nextState, 'Lifespan Exhausted (Old Age)');
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    state: nextState,
    requestedYears: dtYears,
    appliedYears,
    interruptedByCrisis,
    crisisTriggered,
    crisisProbability,
    driftDelta: rawDriftDelta,
    poisson,
    elapsedMs: Number((t1 - t0).toFixed(3)),
  };
}
