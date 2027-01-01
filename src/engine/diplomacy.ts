/**
 * Phase 9 — Grand Diplomacy, Vassal Kingdoms, Binding World-Will Oaths,
 * Blood-Feud Escalation Chains & Seven Spires Internal Politics (`diplomacy.ts`).
 */

import { createRng } from './prng.ts';

export type PactStatusId = 'neutral' | 'trade_pact' | 'alliance' | 'world_will_oath' | 'vassal' | 'at_war';

export type BloodFeudStage = 0 | 1 | 2 | 3 | 4;

export const BLOOD_FEUD_STAGE_LABELS: Readonly<Record<BloodFeudStage, string>> = Object.freeze({
  0: 'None',
  1: 'Arrogant Scion Slain',
  2: 'Oathbound Protector Dispatched',
  3: 'House Elder · Crimson Kill Order',
  4: 'Awakened Sleeping Ancestor',
});

export interface RivalHouse {
  readonly id: string;
  readonly name: string;
  readonly eraTier: number;
  readonly relation: number; // -100..100
  readonly fear: number; // 0..100
  readonly trust: number; // 0..100
  readonly prestige: number;
  readonly pact: PactStatusId;
  readonly bloodFeudStage: BloodFeudStage;
  readonly vassalRebellionRisk: number; // 0..100
  readonly annualTributeGold: number;
}

export interface SpireFaction {
  readonly id: string;
  readonly name: string;
  readonly lordName: string;
  readonly loyalty: number; // 0..100
  readonly ambition: number; // 0..100
}

export function createInitialRivalHouses(era: number): readonly RivalHouse[] {
  const tier = Math.max(1, era);
  return [
    {
      id: 'house-ironcrest',
      name: 'Ironcrest Grand Order',
      eraTier: tier,
      relation: 15,
      fear: 20,
      trust: 40,
      prestige: 180,
      pact: 'trade_pact',
      bloodFeudStage: 0,
      vassalRebellionRisk: 0,
      annualTributeGold: 0,
    },
    {
      id: 'house-crimson-spire',
      name: 'Crimson-Vein Dominion',
      eraTier: tier,
      relation: -40,
      fear: 35,
      trust: 10,
      prestige: 240,
      pact: 'neutral',
      bloodFeudStage: 1,
      vassalRebellionRisk: 0,
      annualTributeGold: 0,
    },
    {
      id: 'house-silverbrook',
      name: 'Silverbrook Frontier Kingdom',
      eraTier: Math.max(1, tier - 1),
      relation: 25,
      fear: 60,
      trust: 50,
      prestige: 90,
      pact: 'vassal',
      bloodFeudStage: 0,
      vassalRebellionRisk: 22,
      annualTributeGold: 140,
    },
  ];
}

export function createInitialSpires(): readonly SpireFaction[] {
  return [
    { id: 'spire-blade', name: 'Blade Spire', lordName: 'Lord Theron', loyalty: 78, ambition: 65 },
    { id: 'spire-apothecary', name: 'Apothecary Spire', lordName: 'Elder Solon', loyalty: 85, ambition: 40 },
    { id: 'spire-forge', name: 'Forge Spire', lordName: 'Master Vulkar', loyalty: 74, ambition: 55 },
    { id: 'spire-beast', name: 'Beastmaster Spire', lordName: 'Warden Lyra', loyalty: 80, ambition: 48 },
    { id: 'spire-inquisition', name: 'Inquisition Hall', lordName: 'Inquisitor Vex', loyalty: 68, ambition: 82 },
  ];
}

/**
 * Swears a Binding World-Will Oath of non-aggression & mutual defense.
 */
export function swearWorldWillOath(house: RivalHouse): RivalHouse {
  return {
    ...house,
    pact: 'world_will_oath',
    trust: Math.min(100, house.trust + 30),
    relation: Math.min(100, house.relation + 25),
  };
}

/**
 * Breaks a Binding World-Will Oath — inflicts severe Karmic Backlash & a Will-Heart scar.
 */
export function breakWorldWillOath(house: RivalHouse): {
  house: RivalHouse;
  bloodKarmaBacklash: number;
  willHeartScar: number;
  message: string;
} {
  const wasOath = house.pact === 'world_will_oath';
  const bloodKarmaBacklash = wasOath ? 35 : 0;
  const willHeartScar = wasOath ? 20 : 0;

  return {
    house: {
      ...house,
      pact: 'at_war',
      trust: 0,
      relation: -100,
    },
    bloodKarmaBacklash,
    willHeartScar,
    message: wasOath
      ? `WORLD-WILL OATH SHATTERED vs. ${house.name}! Suffered +${bloodKarmaBacklash} Blood Karma backlash & -${willHeartScar} Will-Heart!`
      : `Declared war on ${house.name}.`,
  };
}

/**
 * Escalates a Blood-Feud one step up the 4-stage chain:
 * `Scion (1) → Oathbound Protector (2) → House Elder Crimson Kill Order (3) → Awakened Sleeping Ancestor (4)`.
 */
export function escalateBloodFeud(house: RivalHouse): {
  house: RivalHouse;
  stageLabel: string;
  threatRealmBoost: number;
} {
  const nextStage = Math.min(4, house.bloodFeudStage + 1) as BloodFeudStage;
  const threatRealmBoost = nextStage === 4 ? 12 : nextStage === 3 ? 6 : nextStage === 2 ? 3 : 1;
  return {
    house: {
      ...house,
      bloodFeudStage: nextStage,
      relation: Math.max(-100, house.relation - 25),
      pact: nextStage >= 3 ? 'at_war' : house.pact,
    },
    stageLabel: BLOOD_FEUD_STAGE_LABELS[nextStage],
    threatRealmBoost,
  };
}

/**
 * Squeezes extra tribute from a Vassal Kingdom, raising gold now at the cost of higher rebellion risk,
 * then rolls whether a Vassal Rebellion erupts.
 */
export function evaluateVassalRebellion(params: {
  house: RivalHouse;
  seed: string;
  squeezeExtraTribute?: boolean;
}): { house: RivalHouse; rebelled: boolean; tributeCollected: number; message: string } {
  if (params.house.pact !== 'vassal') {
    return {
      house: params.house,
      rebelled: false,
      tributeCollected: 0,
      message: `${params.house.name} is not a vassal.`,
    };
  }

  const rng = createRng(params.seed);
  const squeeze = params.squeezeExtraTribute ?? false;
  const nextRisk = Math.min(
    100,
    Math.max(0, params.house.vassalRebellionRisk + (squeeze ? 30 : -4) - Math.round(params.house.fear * 0.15)),
  );

  if (nextRisk >= 60 && rng.chance(nextRisk / 100)) {
    return {
      house: {
        ...params.house,
        pact: 'at_war',
        vassalRebellionRisk: 100,
        relation: -90,
      },
      rebelled: true,
      tributeCollected: 0,
      message: `VASSAL REBELLION! ${params.house.name} cast off tribute chains and raised its banners in revolt!`,
    };
  }

  const tribute = Math.round(params.house.annualTributeGold * (squeeze ? 1.75 : 1.0));
  return {
    house: {
      ...params.house,
      vassalRebellionRisk: nextRisk,
    },
    rebelled: false,
    tributeCollected: tribute,
    message: `Collected +${tribute} Gold tribute from vassal ${params.house.name} (Rebellion Risk: ${nextRisk}%).`,
  };
}
