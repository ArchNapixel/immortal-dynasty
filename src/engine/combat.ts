/**
 * Phase 5 — Scale B: Grand Commander 4-Phase Warfare (`combat.ts`)
 *
 * Seamlessly linked to Scale A Personal Combat (`duel.ts`) for Apex Sky Duels.
 * Implements:
 * - Phase 1: Vanguard & Siege Barrage
 * - Phase 2: Legion Front Clash (Counter Triangle, Terrain, Exponent-Compressed Formations `realmGap^0.65`)
 * - Phase 3: Apex Sky Duel (auto-resolved OR live Scale A `duel.ts` handoff)
 * - Phase 4: Morale Rout, Sky-to-Ground Spillover, Total Encirclement Annihilation,
 *            and Symmetric Hidden Protectors / Emergency Allied Interventions.
 */

import {
  type BigNum,
  ONE,
  ZERO,
  add,
  formatBigNum,
  gt,
  max,
  mul,
  ratio,
  relativePowerBadge,
} from './bignum.ts';
import {
  type DuelOutcome,
  type DuelState,
  createPersonalDuel,
  getAffinityMultiplier,
} from './duel.ts';
import { createRng } from './prng.ts';
import { getStageStats } from './realms.ts';
import type { GameState } from './state.ts';
import {
  type ArmyForce,
  computeRawLegionPower,
  getApexCombatPower,
  getAverageRealmTier,
  getDominantRole,
  getRoleCounterMultiplier,
  getTotalTroopCount,
} from './units.ts';

export type FormationId = 'shieldwall' | 'wedge' | 'encircling_net' | 'grand_blade_array';
export type TargetPriorityId = 'break_morale' | 'snipe_apex' | 'protect_supply';
export type TerrainId = 'open_plains' | 'narrow_gorge' | 'storm_peaks' | 'citadel_siege';

export interface BattleDoctrine {
  readonly formation: FormationId;
  readonly formationTier: number; // 1..5
  readonly targetPriority: TargetPriorityId;
  readonly terrain: TerrainId;
  readonly warElixirsEnabled: boolean;
  readonly commitReserves: boolean;
  readonly retreatThresholdPct: number; // 0..100
  readonly emergencyBeaconArmed: boolean;
}

export interface PhaseBreakdown {
  readonly phase: 1 | 2 | 3 | 4;
  readonly title: string;
  readonly summary: string;
}

export interface GrandBattleResult {
  readonly winner: 'attacker' | 'defender' | 'draw';
  readonly attackerInitialTroops: number;
  readonly attackerSurvivingTroops: number;
  readonly defenderInitialTroops: number;
  readonly defenderSurvivingTroops: number;
  readonly totalEncirclementAnnihilation: boolean;
  readonly interventionTriggered: 'attacker_protector' | 'defender_protector' | 'emergency_beacon' | null;
  readonly apexWinner: 'attacker' | 'defender' | 'draw';
  readonly effectiveRealmGapCompressed: number;
  readonly powerBadgeLabel: string;
  readonly lootAetherStones: number;
  readonly phases: readonly PhaseBreakdown[];
}

const FORMATION_MODS: Readonly<Record<FormationId, { power: number; defense: number; encirclement: number }>> =
  Object.freeze({
    shieldwall: { power: 1.05, defense: 1.3, encirclement: 0.9 },
    wedge: { power: 1.22, defense: 0.92, encirclement: 1.0 },
    encircling_net: { power: 1.12, defense: 1.0, encirclement: 1.35 },
    grand_blade_array: { power: 1.32, defense: 1.15, encirclement: 1.1 },
  });

const TERRAIN_MODS: Readonly<Record<TerrainId, { defenderMult: number; narrowFrontageCap: boolean }>> =
  Object.freeze({
    open_plains: { defenderMult: 1.0, narrowFrontageCap: false },
    narrow_gorge: { defenderMult: 1.28, narrowFrontageCap: true },
    storm_peaks: { defenderMult: 1.12, narrowFrontageCap: false },
    citadel_siege: { defenderMult: 1.35, narrowFrontageCap: false },
  });

/**
 * Exponent-Compressed Grand Battle Formation math from ARCHITECTURE.md:
 * `effectiveGap = realmGap^0.65` so million-scale legions in Grand Formations
 * can genuinely hold off higher-realm bosses.
 */
export function computeCompressedRealmGap(realmGap: number): number {
  if (realmGap <= 0) return 0;
  return Number(Math.pow(realmGap, 0.65).toFixed(3));
}

function computeFormationMultiplier(
  generalRealm: number,
  formation: FormationId,
  formationTier: number,
): number {
  const base = FORMATION_MODS[formation].power;
  const tierBonus = 1 + (Math.max(1, formationTier) - 1) * 0.12;
  const generalBonus = 1 + Math.min(0.45, generalRealm * 0.015);
  return base * tierBonus * generalBonus;
}

function computeApexDuelScore(force: ArmyForce, opponent: ArmyForce, rngFactor: number): BigNum {
  if (!force.apex) return ZERO;
  const a = force.apex;
  const stage = getStageStats(Math.max(1, a.realm), Math.max(1, a.subRealm), a.foundation);
  const weighted = add(
    add(mul(stage.attack, 0.45), mul(stage.defense, 0.25)),
    add(mul(stage.vitality, 0.15 / 4.2), mul(stage.soulSense, 0.15)),
  );
  const affMult = opponent.apex ? getAffinityMultiplier(a.affinity, opponent.apex.affinity) : 1.0;
  return mul(weighted, a.tomeMult * a.artifactMult * a.domainMult * affMult * rngFactor);
}

/**
 * Bridges a Scale B Grand Commander battle directly into a Scale A Personal Turn-Based Duel
 * when the player is personally leading the Apex Sky Duel.
 */
export function createApexSkyDuelFromBattle(
  gameState: GameState,
  enemyForce: ArmyForce,
): DuelState {
  const enemyApex = enemyForce.apex;
  return createPersonalDuel(gameState, {
    mode: 'apex_sky',
    enemyName: enemyApex?.name ?? `${enemyForce.factionName} Commander`,
    enemyRealm: enemyApex?.realm ?? 1,
    enemySubRealm: enemyApex?.subRealm ?? 1,
    enemyAffinity: enemyApex?.affinity ?? 'iron',
    seedSuffix: `apex-${enemyForce.factionName}`,
  });
}

/**
 * Resolves a complete 4-Phase Grand Commander Battle deterministically.
 * Optionally accepts `personalApexOutcome` when the player fought Phase 3 personally in `duel.ts`.
 */
export function resolveGrandBattle(params: {
  seed: string;
  attacker: ArmyForce;
  defender: ArmyForce;
  doctrine: BattleDoctrine;
  personalApexOutcome?: DuelOutcome;
}): GrandBattleResult {
  const rng = createRng(params.seed);
  const { attacker, defender, doctrine } = params;
  const phases: PhaseBreakdown[] = [];

  const attInitial = getTotalTroopCount(attacker.divisions);
  const defInitial = getTotalTroopCount(defender.divisions);

  // --- Phase 1: Vanguard & Siege Barrage ---
  const attBarragePct = Math.min(0.18, attacker.siegeCannons * 0.012 / Math.max(1, defender.wardStrength));
  const defBarragePct = Math.min(0.18, defender.siegeCannons * 0.012 / Math.max(1, attacker.wardStrength));
  phases.push({
    phase: 1,
    title: 'Vanguard & Siege Barrage',
    summary: `Attacker siege cannons inflicted ${Math.round(attBarragePct * 100)}% pre-clash attrition; defender wards & counter-fire inflicted ${Math.round(defBarragePct * 100)}%.`,
  });

  // --- Phase 2: Legion Front Clash ---
  const rawAttPower = computeRawLegionPower(attacker.divisions);
  const rawDefPower = computeRawLegionPower(defender.divisions);

  const attRole = getDominantRole(attacker.divisions);
  const defRole = getDominantRole(defender.divisions);
  const counterMult = getRoleCounterMultiplier(attRole, defRole);
  const terrainMod = TERRAIN_MODS[doctrine.terrain];

  const attFormMult = computeFormationMultiplier(
    attacker.apex?.realm ?? 1,
    doctrine.formation,
    doctrine.formationTier,
  );
  const defFormMult = computeFormationMultiplier(defender.apex?.realm ?? 1, 'shieldwall', 2);

  const warElixirBoost = doctrine.warElixirsEnabled ? 1.18 : 1.0;
  const reserveBoost = doctrine.commitReserves ? 1.12 : 1.0;

  let effAttPower = mul(
    rawAttPower,
    (1 - defBarragePct) * attFormMult * counterMult * warElixirBoost * reserveBoost,
  );
  let effDefPower = mul(
    rawDefPower,
    (1 - attBarragePct) * defFormMult * terrainMod.defenderMult,
  );

  // Narrow gorge caps raw numerical frontage advantage
  if (terrainMod.narrowFrontageCap && gt(effAttPower, mul(effDefPower, 3))) {
    effAttPower = mul(effDefPower, 3);
  }

  // Exponent-Compressed Grand Battle Formations against higher-realm Apex bosses
  const avgAttRealm = getAverageRealmTier(attacker.divisions);
  const avgDefRealm = getAverageRealmTier(defender.divisions);
  const realmGap = Math.abs((defender.apex?.realm ?? avgDefRealm) - avgAttRealm);
  const effectiveRealmGapCompressed = computeCompressedRealmGap(realmGap);

  const badge = relativePowerBadge(
    add(effAttPower, getApexCombatPower(attacker.apex)),
    add(effDefPower, getApexCombatPower(defender.apex)),
    attacker.apex?.realm ?? Math.round(avgAttRealm),
    defender.apex?.realm ?? Math.round(avgDefRealm),
  );

  phases.push({
    phase: 2,
    title: 'Legion Front Clash',
    summary: `${attacker.factionName} (${attRole}, ${formatBigNum(effAttPower)} Eff. Power) clashed with ${defender.factionName} (${defRole}, ${formatBigNum(effDefPower)} Eff. Power) under ${doctrine.formation} · Compressed Realm Gap: ${effectiveRealmGapCompressed}.`,
  });

  // --- Phase 3: Apex Sky Duel (Seamless Scale A link or deterministic score) ---
  let apexWinner: 'attacker' | 'defender' | 'draw' = 'draw';
  if (params.personalApexOutcome) {
    apexWinner =
      params.personalApexOutcome === 'victory'
        ? 'attacker'
        : params.personalApexOutcome === 'defeat'
          ? 'defender'
          : 'draw';
    phases.push({
      phase: 3,
      title: 'Apex Sky Duel (Personal Combat)',
      summary: `Resolved personally via Scale A Combat: ${apexWinner === 'attacker' ? `${attacker.apex?.name ?? 'Commander'} triumphed in the skies!` : apexWinner === 'defender' ? 'Enemy Apex prevailed!' : 'Stalemate / tactical disengagement.'}`,
    });
  } else {
    const attApexScore = computeApexDuelScore(attacker, defender, rng.float(0.92, 1.08));
    const defApexScore = computeApexDuelScore(defender, attacker, rng.float(0.92, 1.08));
    const apexRatio = ratio(attApexScore, max(ONE, defApexScore));
    if (apexRatio >= 1.05) apexWinner = 'attacker';
    else if (apexRatio <= 0.95) apexWinner = 'defender';
    phases.push({
      phase: 3,
      title: 'Apex Sky Duel',
      summary: `${attacker.apex?.name ?? 'No Apex'} (${formatBigNum(attApexScore)}) vs. ${defender.apex?.name ?? 'No Apex'} (${formatBigNum(defApexScore)}) → ${apexWinner.toUpperCase()} dominance.`,
    });
  }

  // --- Phase 4: Morale Rout, Sky-to-Ground Spillover, Total Encirclement & Symmetric Interventions ---
  // Sky-to-Ground Spillover (mitigated by Grand Formations & Citadel Wards)
  const spilloverMitigation = 1 / Math.max(1, doctrine.formationTier * 0.45 * defender.wardStrength);
  const attSpillover = apexWinner === 'attacker' ? 1 + 0.35 * spilloverMitigation : 1.0;
  const defSpillover = apexWinner === 'defender' ? 1 + 0.35 * spilloverMitigation : 1.0;

  const finalAttScore = mul(effAttPower, attSpillover);
  const finalDefScore = mul(effDefPower, defSpillover);
  const powerRatio = ratio(finalAttScore, max(ONE, finalDefScore));

  let winner: 'attacker' | 'defender' | 'draw' =
    powerRatio >= 1.05 ? 'attacker' : powerRatio <= 0.95 ? 'defender' : 'draw';

  // Total Encirclement & Zero Plot Armor check:
  // If one side is outnumbered >= 10:1 of similar realm without a superior Apex protector, total annihilation!
  let totalEncirclementAnnihilation = false;
  let interventionTriggered: GrandBattleResult['interventionTriggered'] = null;

  const equalRealmEncirclement = Math.abs(avgAttRealm - avgDefRealm) <= 1;
  const attEncircled =
    equalRealmEncirclement &&
    defInitial >= attInitial * 10 &&
    attInitial > 0 &&
    apexWinner !== 'attacker';
  const defEncircled =
    equalRealmEncirclement &&
    attInitial >= defInitial * 10 &&
    defInitial > 0 &&
    apexWinner !== 'defender';

  let attSurviving = attInitial;
  let defSurviving = defInitial;

  if (attEncircled) {
    if (attacker.hasHiddenProtector || doctrine.emergencyBeaconArmed) {
      interventionTriggered = attacker.hasHiddenProtector
        ? 'attacker_protector'
        : 'emergency_beacon';
      attSurviving = Math.max(1, Math.round(attInitial * 0.35));
      defSurviving = Math.max(0, Math.round(defInitial * 0.92));
      winner = 'defender';
    } else {
      totalEncirclementAnnihilation = true;
      attSurviving = 0;
      defSurviving = Math.max(1, Math.round(defInitial * 0.96));
      winner = 'defender';
    }
  } else if (defEncircled) {
    if (defender.hasHiddenProtector) {
      interventionTriggered = 'defender_protector';
      defSurviving = Math.max(1, Math.round(defInitial * 0.35));
      attSurviving = Math.max(0, Math.round(attInitial * 0.92));
      winner = 'attacker';
    } else {
      totalEncirclementAnnihilation = true;
      defSurviving = 0;
      attSurviving = Math.max(1, Math.round(attInitial * 0.96));
      winner = 'attacker';
    }
  } else {
    // Standard proportional casualties
    const attLossRate = Math.min(0.85, Math.max(0.05, 0.35 / Math.max(0.25, powerRatio)));
    const defLossRate = Math.min(0.85, Math.max(0.05, 0.35 * Math.min(4, powerRatio)));
    attSurviving = Math.max(0, Math.round(attInitial * (1 - attLossRate)));
    defSurviving = Math.max(0, Math.round(defInitial * (1 - defLossRate)));
  }

  const lootAetherStones =
    winner === 'attacker' ? Math.round((defInitial - defSurviving) * 0.45 + 120) : 0;

  let phase4Summary =
    totalEncirclementAnnihilation
      ? `TOTAL ENCIRCLEMENT ANNIHILATION (Zero Plot Armor): The trapped force suffered 100% annihilation with no Apex rescue!`
      : interventionTriggered
        ? `EMERGENCY INTERVENTION (${interventionTriggered.replace('_', ' ')}): A high-realm protector tore through space to shatter the encirclement and extract 35% of the trapped force!`
        : `Morale rout & Sky-to-Ground spillover concluded. Attacker survivors: ${attSurviving.toLocaleString()}/${attInitial.toLocaleString()}; Defender survivors: ${defSurviving.toLocaleString()}/${defInitial.toLocaleString()}.`;

  if (lootAetherStones > 0) {
    phase4Summary += ` Captured +${lootAetherStones.toLocaleString()} Aether Stones.`;
  }

  phases.push({
    phase: 4,
    title: 'Morale Rout, Spillover & Aftermath',
    summary: phase4Summary,
  });

  return {
    winner,
    attackerInitialTroops: attInitial,
    attackerSurvivingTroops: attSurviving,
    defenderInitialTroops: defInitial,
    defenderSurvivingTroops: defSurviving,
    totalEncirclementAnnihilation,
    interventionTriggered,
    apexWinner,
    effectiveRealmGapCompressed,
    powerBadgeLabel: badge.label,
    lootAetherStones,
    phases,
  };
}
