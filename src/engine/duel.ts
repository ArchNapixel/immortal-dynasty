/**
 * Phase 4 — Scale A: Personal Turn-Based Combat (`duel.ts`)
 *
 * Powers mortal martial duels, road ambushes, Tournament brackets, Secret Realm bosses,
 * multi-wave Heavenly Tribulation survival duels, and Apex Sky Duels.
 *
 * Uses exact `BigNum` damage & posture formulas, Telegraphed Enemy Intent,
 * 6 Core Turn Actions, Bonded Spirit Beast sub-turns, and Mortal Chasm suppression.
 */

import {
  type BigNum,
  ONE,
  ZERO,
  add,
  bn,
  clamp,
  div,
  formatBigNum,
  lte,
  max,
  mul,
  pow,
  progressRatio,
  ratio,
  relativePowerBadge,
  sub,
} from './bignum.ts';
import { createRng, type SeededRng } from './prng.ts';
import {
  type FoundationGradeId,
  getMortalRankStats,
  getStageStats,
} from './realms.ts';
import type { GameState } from './state.ts';

export type AffinityId = 'verdant' | 'flame' | 'stone' | 'iron' | 'tide' | 'neutral';

export type StatusEffectId =
  | 'burn'
  | 'bleed'
  | 'freeze'
  | 'poison'
  | 'armor_break'
  | 'staggered'
  | 'domain_locked';

export interface ActiveStatus {
  readonly id: StatusEffectId;
  readonly label: string;
  readonly turnsRemaining: number;
}

export type DuelActionKind =
  | 'technique'
  | 'guard_evade'
  | 'artifact'
  | 'elixir'
  | 'spirit_beast'
  | 'domain_trump';

export interface DuelActionPayload {
  readonly kind: DuelActionKind;
  /** Optional sub-mode: e.g. 'light' | 'heavy' | 'guard' | 'evade' | 'heal' | 'detox' | 'aether' | 'flank' | 'intercept' | 'domain' | 'blood_finisher' | 'escape' */
  readonly variant?: string;
}

export type EnemyIntentKind =
  | 'strike'
  | 'heavy_telegraph'
  | 'guard'
  | 'debuff'
  | 'tribulation_bolt'
  | 'inner_demon_assault';

export interface EnemyIntent {
  readonly kind: EnemyIntentKind;
  readonly label: string;
  readonly description: string;
  readonly damageMult: number;
  readonly postureDamage: number;
  readonly isLethalTelegraph: boolean;
}

export interface BondedBeastSpec {
  readonly name: string;
  readonly affinity: AffinityId;
  readonly powerMult: number;
  readonly ready: boolean;
}

export interface DuelCombatant {
  readonly id: string;
  readonly name: string;
  readonly title: string;
  readonly realm: number; // 0 = Mortal, 1..100 = Major Realm
  readonly subRealm: number;
  readonly foundation: FoundationGradeId;
  readonly affinity: AffinityId;
  readonly vitality: BigNum;
  readonly maxVitality: BigNum;
  readonly aether: BigNum;
  readonly maxAether: BigNum;
  readonly attack: BigNum;
  readonly defense: BigNum;
  readonly soulSense: BigNum;
  readonly combatPower: BigNum;
  readonly posture: number; // 0..100 (0 = Staggered)
  readonly willStability: number; // 0..100
  readonly toxicity: number; // 0..100
  readonly statuses: readonly ActiveStatus[];
  readonly guarding: boolean;
  readonly evading: boolean;
  readonly counterWindow: boolean;
  readonly domainActive: boolean;
  readonly shieldAbsorb: BigNum;
  readonly artifactCharges: number;
  readonly elixirsRemaining: number;
  readonly beast: BondedBeastSpec | null;
}

export type DuelMode = 'duel' | 'tribulation' | 'mortal_chasm' | 'apex_sky';
export type DuelOutcome = 'ongoing' | 'victory' | 'defeat' | 'escaped';

export interface DuelLogEntry {
  readonly turn: number;
  readonly actor: 'player' | 'enemy' | 'system';
  readonly text: string;
}

export interface DuelState {
  readonly id: string;
  readonly mode: DuelMode;
  readonly seed: string;
  readonly rngState: number;
  readonly turn: number;
  readonly wave: number;
  readonly totalWaves: number;
  readonly player: DuelCombatant;
  readonly enemy: DuelCombatant;
  readonly enemyIntent: EnemyIntent;
  readonly playerActsFirst: boolean;
  readonly mortalChasmActive: boolean;
  readonly outcome: DuelOutcome;
  readonly powerBadgeLabel: string;
  readonly log: readonly DuelLogEntry[];
}

/**
 * Fivefold Counter Cycle (`Verdant > Stone > Tide > Flame > Iron > Verdant`).
 */
export function getAffinityMultiplier(attacker: AffinityId, defender: AffinityId): number {
  if (attacker === 'neutral' || defender === 'neutral' || attacker === defender) return 1.0;
  const counters: Record<Exclude<AffinityId, 'neutral'>, Exclude<AffinityId, 'neutral'>> = {
    verdant: 'stone',
    stone: 'tide',
    tide: 'flame',
    flame: 'iron',
    iron: 'verdant',
  };
  if (counters[attacker] === defender) return 1.25;
  if (counters[defender] === attacker) return 0.85;
  return 1.0;
}

/**
 * Exact `BigNum` damage & mitigation formula from ARCHITECTURE.md:
 *   RawDmg       = Attack × SkillMult × TomeMult × ArtifactMult × AffinityCounter × DomainMult × rng(0.92, 1.08)
 *   MitigatedDmg = RawDmg / (1 + (TargetDefense / RawDmg)^0.75)
 */
export function computeDuelDamage(params: {
  attack: BigNum;
  targetDefense: BigNum;
  skillMult: number;
  tomeMult?: number;
  artifactMult?: number;
  affinityMult?: number;
  domainMult?: number;
  variance?: number;
  staggeredTarget?: boolean;
  mortalChasmSuppressed?: boolean;
}): { rawDmg: BigNum; mitigatedDmg: BigNum } {
  const {
    attack,
    targetDefense,
    skillMult,
    tomeMult = 1.0,
    artifactMult = 1.0,
    affinityMult = 1.0,
    domainMult = 1.0,
    variance = 1.0,
    staggeredTarget = false,
    mortalChasmSuppressed = false,
  } = params;

  const combinedMult =
    skillMult *
    tomeMult *
    artifactMult *
    affinityMult *
    domainMult *
    variance *
    (staggeredTarget ? 1.5 : 1.0) *
    (mortalChasmSuppressed ? 0.08 : 1.0);

  const rawDmg = mul(attack, Math.max(0.01, combinedMult));
  if (lte(rawDmg, ZERO)) {
    return { rawDmg: ZERO, mitigatedDmg: ZERO };
  }

  // Overflow-proof (TargetDefense / RawDmg)^0.75
  const defToRaw = div(targetDefense, rawDmg);
  const mitigationTerm = add(ONE, pow(defToRaw, 0.75));
  const mitigatedDmg = max(ONE, div(rawDmg, mitigationTerm));

  return { rawDmg, mitigatedDmg };
}

function buildCombatantFromStage(params: {
  id: string;
  name: string;
  realm: number;
  subRealm: number;
  foundation: FoundationGradeId;
  affinity: AffinityId;
  willStability: number;
  artifactCharges: number;
  elixirsRemaining: number;
  beast: BondedBeastSpec | null;
  statScale?: number;
  titleOverride?: string;
}): DuelCombatant {
  const stage =
    params.realm === 0
      ? getMortalRankStats(Math.max(1, Math.min(5, params.subRealm)))
      : getStageStats(params.realm, Math.max(1, Math.min(10, params.subRealm)), params.foundation);

  const scale = params.statScale ?? 1.0;
  const maxVitality = mul(stage.vitality, scale);
  const maxAether = params.realm === 0 ? bn(100) : mul(stage.aetherPool, scale);

  return {
    id: params.id,
    name: params.name,
    title: params.titleOverride ?? stage.displayName,
    realm: params.realm,
    subRealm: params.subRealm,
    foundation: params.foundation,
    affinity: params.affinity,
    vitality: maxVitality,
    maxVitality,
    aether: maxAether,
    maxAether,
    attack: mul(stage.attack, scale),
    defense: mul(stage.defense, scale),
    soulSense: mul(stage.soulSense, scale),
    combatPower: mul(stage.combatPower, scale),
    posture: 100,
    willStability: Math.max(0, Math.min(100, params.willStability)),
    toxicity: 0,
    statuses: [],
    guarding: false,
    evading: false,
    counterWindow: false,
    domainActive: false,
    shieldAbsorb: ZERO,
    artifactCharges: params.artifactCharges,
    elixirsRemaining: params.elixirsRemaining,
    beast: params.beast,
  };
}

function rollNextEnemyIntent(
  mode: DuelMode,
  turn: number,
  wave: number,
  rng: SeededRng,
): EnemyIntent {
  if (mode === 'tribulation') {
    const isInnerDemon = wave % 2 === 0;
    if (turn % 2 === 0) {
      return {
        kind: isInnerDemon ? 'inner_demon_assault' : 'tribulation_bolt',
        label: isInnerDemon ? 'Heart-Shattering Phantom Strike' : 'Heavenly Extinction Bolt',
        description: isInnerDemon
          ? 'Telegraphed soul assault! Evade, Guard, or Break Posture to cancel.'
          : 'Telegraphed lethal lightning wave! Guard, Evade, or deploy Barrier Artifact.',
        damageMult: 1.85 + wave * 0.15,
        postureDamage: 40,
        isLethalTelegraph: true,
      };
    }
    return {
      kind: 'strike',
      label: isInnerDemon ? 'Whispering Doubt' : 'Arcing Thunder Lash',
      description: 'Steady tribulation pressure wearing down Vitality and Posture.',
      damageMult: 1.05 + wave * 0.1,
      postureDamage: 22,
      isLethalTelegraph: false,
    };
  }

  const roll = rng.next();
  if (turn > 1 && roll < 0.34) {
    return {
      kind: 'heavy_telegraph',
      label: 'Telegraphed Finisher: Severing Cleave',
      description: 'Charging a lethal blow for next turn! Guard, Evade for Counter, or Break Posture.',
      damageMult: 2.1,
      postureDamage: 45,
      isLethalTelegraph: true,
    };
  }
  if (roll < 0.52) {
    return {
      kind: 'guard',
      label: 'Iron Bastion Stance',
      description: 'Enemy braces defense and recovers +25 Posture.',
      damageMult: 0,
      postureDamage: 0,
      isLethalTelegraph: false,
    };
  }
  if (roll < 0.72) {
    return {
      kind: 'debuff',
      label: 'Searing Meridian Strike',
      description: 'Inflicts Burn and chips away at Posture.',
      damageMult: 0.9,
      postureDamage: 24,
      isLethalTelegraph: false,
    };
  }
  return {
    kind: 'strike',
    label: 'Relentless Blade Assault',
    description: 'Direct martial or Law strike.',
    damageMult: 1.15,
    postureDamage: 20,
    isLethalTelegraph: false,
  };
}

function hasStatus(c: DuelCombatant, id: StatusEffectId): boolean {
  return c.statuses.some((s) => s.id === id);
}

function upsertStatus(
  statuses: readonly ActiveStatus[],
  id: StatusEffectId,
  label: string,
  turns: number,
): readonly ActiveStatus[] {
  const existing = statuses.find((s) => s.id === id);
  if (existing) {
    return statuses.map((s) =>
      s.id === id ? { ...s, turnsRemaining: Math.max(s.turnsRemaining, turns) } : s,
    );
  }
  return [...statuses, { id, label, turnsRemaining: turns }];
}

function tickStatuses(c: DuelCombatant): { combatant: DuelCombatant; notes: string[] } {
  const notes: string[] = [];
  let hp = c.vitality;

  for (const st of c.statuses) {
    if (st.id === 'burn' || st.id === 'bleed' || st.id === 'poison') {
      const dot = max(ONE, mul(c.maxVitality, 0.05));
      hp = max(ZERO, sub(hp, dot));
      notes.push(`${c.name} suffered ${formatBigNum(dot)} ${st.label} damage.`);
    }
  }

  const remaining = c.statuses
    .map((s) => ({ ...s, turnsRemaining: s.turnsRemaining - 1 }))
    .filter((s) => s.turnsRemaining > 0);

  return {
    combatant: {
      ...c,
      vitality: hp,
      statuses: remaining,
    },
    notes,
  };
}

/**
 * Creates a deterministic Personal Duel or Mortal Chasm encounter from `GameState`.
 */
export function createPersonalDuel(
  state: GameState,
  options: {
    mode?: DuelMode;
    enemyName?: string;
    enemyRealm?: number;
    enemySubRealm?: number;
    enemyAffinity?: AffinityId;
    seedSuffix?: string;
  } = {},
): DuelState {
  const mode = options.mode ?? 'duel';
  const seed = `${state.seed}:duel:${state.worldYear}:${options.seedSuffix ?? mode}`;
  const rng = createRng(seed);

  const playerRealm = state.character.realm;
  const playerSub = playerRealm === 0 ? Math.max(1, state.character.mortalRank) : state.character.subRealm;

  const enemyRealm =
    options.enemyRealm ??
    (mode === 'mortal_chasm' ? 1 : playerRealm);
  const enemySub =
    options.enemySubRealm ??
    (mode === 'mortal_chasm' ? 1 : playerSub);

  const player = buildCombatantFromStage({
    id: state.character.id,
    name: state.character.name,
    realm: playerRealm,
    subRealm: playerSub,
    foundation: state.character.foundation,
    affinity: 'flame',
    willStability: state.character.willHeart,
    artifactCharges: Math.max(2, state.artifacts.length + 1),
    elixirsRemaining: 3,
    beast: {
      name: playerRealm > 0 ? 'Azure-Mane Spirit Hound' : 'Frontier Warhound',
      affinity: 'verdant',
      powerMult: 0.45,
      ready: true,
    },
  });

  const enemy = buildCombatantFromStage({
    id: `enemy-${rng.int(100, 999)}`,
    name:
      options.enemyName ??
      (mode === 'mortal_chasm'
        ? 'Rogue Realm 1 Ascendant'
        : mode === 'tribulation'
          ? 'Wave 1 · Azure Tribulation Cloud'
          : 'Rival House Champion'),
    realm: enemyRealm,
    subRealm: enemySub,
    foundation: 'mortal',
    affinity: options.enemyAffinity ?? 'iron',
    willStability: 80,
    artifactCharges: 1,
    elixirsRemaining: 1,
    beast: null,
    statScale: mode === 'tribulation' ? 0.85 : 0.96,
  });

  const playerSpeed = ratio(player.soulSense, max(ONE, enemy.soulSense)) * rng.float(0.95, 1.05);
  const playerActsFirst = playerSpeed >= 1.0;
  const mortalChasmActive = player.realm === 0 && enemy.realm >= 1;
  const badge = relativePowerBadge(player.combatPower, enemy.combatPower, player.realm, enemy.realm);
  const intent = rollNextEnemyIntent(mode, 1, 1, rng);

  return {
    id: `duel-${rng.int(10000, 99999)}`,
    mode,
    seed,
    rngState: rng.getState(),
    turn: 1,
    wave: 1,
    totalWaves: mode === 'tribulation' ? (player.realm >= 20 ? 5 : 3) : 1,
    player,
    enemy,
    enemyIntent: intent,
    playerActsFirst,
    mortalChasmActive,
    outcome: 'ongoing',
    powerBadgeLabel: badge.label,
    log: [
      {
        turn: 1,
        actor: 'system',
        text: mortalChasmActive
          ? `THE MORTAL CHASM: ${player.name} (${player.title}) faces ${enemy.name} (${enemy.title}) — mundane steel suffers 92% Aether Barrier suppression!`
          : `DUEL BEGINS: ${player.name} (${player.title}) vs. ${enemy.name} (${enemy.title}) · ${badge.label}.`,
      },
    ],
  };
}

/**
 * Convenience factory for Multi-Wave Heavenly Tribulation Survival Duels.
 */
export function createTribulationDuel(state: GameState): DuelState {
  const effectiveRealm = Math.max(1, state.character.realm);
  const effectiveSub = Math.max(1, state.character.subRealm || 1);
  return createPersonalDuel(state, {
    mode: 'tribulation',
    enemyName: 'Wave 1 · Heavenly Tribulation Lightning',
    enemyRealm: effectiveRealm,
    enemySubRealm: effectiveSub,
    enemyAffinity: 'tide',
    seedSuffix: `trib-${effectiveRealm}-${effectiveSub}`,
  });
}

function applyIncomingHit(
  defender: DuelCombatant,
  mitigatedDmg: BigNum,
  postureDamage: number,
  log: DuelLogEntry[],
  turn: number,
  actor: 'player' | 'enemy',
): DuelCombatant {
  let remainingDmg = mitigatedDmg;
  let nextShield = defender.shieldAbsorb;
  let nextPosture = defender.posture;
  let nextStatuses = defender.statuses;
  let nextCounter = defender.counterWindow;

  if (defender.evading) {
    nextCounter = true;
    log.push({
      turn,
      actor,
      text: `${defender.name} evaded cleanly using a Movement Art — Counter Window opened (+40% next strike)!`,
    });
    return {
      ...defender,
      evading: false,
      counterWindow: nextCounter,
    };
  }

  if (defender.guarding) {
    remainingDmg = max(ONE, mul(remainingDmg, 0.45));
    postureDamage = Math.round(postureDamage * 0.45);
  }

  if (!lte(nextShield, ZERO)) {
    if (lte(remainingDmg, nextShield)) {
      nextShield = sub(nextShield, remainingDmg);
      remainingDmg = ZERO;
    } else {
      remainingDmg = sub(remainingDmg, nextShield);
      nextShield = ZERO;
    }
  }

  const nextHp = max(ZERO, sub(defender.vitality, remainingDmg));
  nextPosture = Math.max(0, nextPosture - postureDamage);

  if (nextPosture === 0 && !hasStatus(defender, 'staggered')) {
    nextStatuses = upsertStatus(nextStatuses, 'staggered', 'Staggered', 2);
    log.push({
      turn,
      actor,
      text: `POSTURE BROKEN! ${defender.name} is STAGGERED (next hit deals 1.5× critical damage & telegraphed move canceled)!`,
    });
  }

  return {
    ...defender,
    vitality: nextHp,
    posture: nextPosture,
    shieldAbsorb: nextShield,
    statuses: nextStatuses,
    counterWindow: nextCounter,
  };
}

/**
 * Executes one full turn of Personal Turn-Based Combat for any of the 6 Core Turn Actions.
 */
export function executeDuelTurn(state: DuelState, action: DuelActionPayload): DuelState {
  if (state.outcome !== 'ongoing') return state;

  const rng: SeededRng = createRng(state.seed, state.rngState);
  const log: DuelLogEntry[] = [...state.log];
  const turn = state.turn;

  let player: DuelCombatant = {
    ...state.player,
    guarding: false,
    evading: false,
    beast: state.player.beast ? { ...state.player.beast, ready: true } : null,
  };
  let enemy: DuelCombatant = {
    ...state.enemy,
    guarding: false,
    evading: false,
  };

  // --- 1. Player Action ---
  const affinityMult = getAffinityMultiplier(player.affinity, enemy.affinity);
  const domainMult = player.domainActive ? 1.35 : 1.0;
  const counterMult = player.counterWindow ? 1.4 : 1.0;
  const enemyStaggered = hasStatus(enemy, 'staggered');

  if (action.kind === 'domain_trump' && action.variant === 'escape') {
    const escapeChance = state.mortalChasmActive ? 0.65 : 0.78;
    if (rng.chance(escapeChance)) {
      log.push({
        turn,
        actor: 'player',
        text: `${player.name} triggered an Escape Art and disengaged from the battlefield!`,
      });
      return {
        ...state,
        rngState: rng.getState(),
        player,
        enemy,
        outcome: 'escaped',
        log,
      };
    }
    log.push({
      turn,
      actor: 'player',
      text: `${player.name} attempted to flee, but ${enemy.name} sealed the escape route!`,
    });
  } else if (action.kind === 'technique') {
    const isHeavy = action.variant === 'heavy';
    const aetherCost = max(ONE, mul(player.maxAether, isHeavy ? 0.22 : 0.1));
    const hasEnoughAether = !lte(player.aether, aetherCost);
    const skillMult = isHeavy && hasEnoughAether ? 1.55 : 1.05;
    const postureDmg = isHeavy && hasEnoughAether ? 38 : 22;

    if (hasEnoughAether) {
      player = { ...player, aether: sub(player.aether, aetherCost), counterWindow: false };
    } else {
      player = { ...player, counterWindow: false };
    }

    const { mitigatedDmg } = computeDuelDamage({
      attack: player.attack,
      targetDefense: enemy.defense,
      skillMult: skillMult * counterMult,
      affinityMult,
      domainMult,
      variance: rng.float(0.92, 1.08),
      staggeredTarget: enemyStaggered,
      mortalChasmSuppressed: state.mortalChasmActive,
    });

    log.push({
      turn,
      actor: 'player',
      text: `${player.name} unleashed ${isHeavy ? 'Heavy Law Technique' : 'Martial Strike'} for ${formatBigNum(mitigatedDmg)} damage (-${postureDmg} Posture).`,
    });
    enemy = applyIncomingHit(enemy, mitigatedDmg, postureDmg, log, turn, 'player');
    if (enemyStaggered) {
      enemy = {
        ...enemy,
        posture: 100,
        statuses: enemy.statuses.filter((s) => s.id !== 'staggered'),
      };
    }
  } else if (action.kind === 'guard_evade') {
    const isEvade = action.variant === 'evade';
    player = {
      ...player,
      guarding: !isEvade,
      evading: isEvade,
      posture: Math.min(100, player.posture + (isEvade ? 15 : 28)),
    };
    log.push({
      turn,
      actor: 'player',
      text: isEvade
        ? `${player.name} activated Movement Art Evade (ready to sidestep telegraphed finisher).`
        : `${player.name} raised Guard (-55% incoming damage, +28 Posture).`,
    });
  } else if (action.kind === 'artifact') {
    if (player.artifactCharges > 0) {
      const shield = mul(player.maxVitality, 0.3);
      const { mitigatedDmg } = computeDuelDamage({
        attack: player.attack,
        targetDefense: enemy.defense,
        skillMult: 1.35 * counterMult,
        artifactMult: 1.25,
        affinityMult,
        domainMult,
        variance: rng.float(0.95, 1.05),
        staggeredTarget: enemyStaggered,
        mortalChasmSuppressed: false, // Relics can pierce Aether Barriers
      });
      player = {
        ...player,
        artifactCharges: player.artifactCharges - 1,
        shieldAbsorb: add(player.shieldAbsorb, shield),
        counterWindow: false,
      };
      log.push({
        turn,
        actor: 'player',
        text: `${player.name} invoked a Treasured Artifact: +${formatBigNum(shield)} Barrier & ${formatBigNum(mitigatedDmg)} Law strike!`,
      });
      enemy = applyIncomingHit(enemy, mitigatedDmg, 30, log, turn, 'player');
    } else {
      log.push({ turn, actor: 'player', text: 'Artifact charges exhausted — turn lost!' });
    }
  } else if (action.kind === 'elixir') {
    if (player.elixirsRemaining > 0) {
      const variant = action.variant ?? 'heal';
      if (variant === 'detox') {
        player = {
          ...player,
          elixirsRemaining: player.elixirsRemaining - 1,
          toxicity: Math.max(0, player.toxicity - 40),
          statuses: player.statuses.filter((s) => s.id !== 'poison' && s.id !== 'burn'),
        };
        log.push({
          turn,
          actor: 'player',
          text: `${player.name} drank a Purifying Elixir (-40 Toxicity, cleansed Burn/Poison).`,
        });
      } else if (variant === 'aether') {
        const gain = mul(player.maxAether, 0.45);
        player = {
          ...player,
          elixirsRemaining: player.elixirsRemaining - 1,
          aether: clamp(add(player.aether, gain), ZERO, player.maxAether),
          toxicity: Math.min(100, player.toxicity + 18),
        };
        log.push({
          turn,
          actor: 'player',
          text: `${player.name} drank an Aether Spirit Elixir (+${formatBigNum(gain)} Aether, +18 Toxicity).`,
        });
      } else {
        const heal = mul(player.maxVitality, 0.36);
        player = {
          ...player,
          elixirsRemaining: player.elixirsRemaining - 1,
          vitality: clamp(add(player.vitality, heal), ZERO, player.maxVitality),
          toxicity: Math.min(100, player.toxicity + 18),
        };
        log.push({
          turn,
          actor: 'player',
          text: `${player.name} drank a Vitality Elixir (+${formatBigNum(heal)} HP, +18 Toxicity).`,
        });
      }
    } else {
      log.push({ turn, actor: 'player', text: 'No Elixirs remaining!' });
    }
  } else if (action.kind === 'spirit_beast') {
    const beast = player.beast;
    if (beast) {
      const beastVariant = action.variant ?? 'flank';
      if (beastVariant === 'intercept') {
        const shield = mul(player.maxVitality, 0.25);
        player = { ...player, shieldAbsorb: add(player.shieldAbsorb, shield) };
        log.push({
          turn,
          actor: 'player',
          text: `${beast.name} intercepted (+${formatBigNum(shield)} Guard Barrier).`,
        });
      } else {
        const { mitigatedDmg } = computeDuelDamage({
          attack: mul(player.attack, beast.powerMult),
          targetDefense: enemy.defense,
          skillMult: 1.25,
          affinityMult: getAffinityMultiplier(beast.affinity, enemy.affinity),
          variance: rng.float(0.95, 1.05),
          staggeredTarget: enemyStaggered,
          mortalChasmSuppressed: state.mortalChasmActive,
        });
        log.push({
          turn,
          actor: 'player',
          text: `${beast.name} flanked ${enemy.name} for ${formatBigNum(mitigatedDmg)} damage (-26 Posture)!`,
        });
        enemy = applyIncomingHit(enemy, mitigatedDmg, 26, log, turn, 'player');
      }
    }
  } else if (action.kind === 'domain_trump') {
    if (action.variant === 'blood_finisher') {
      const selfCost = max(ONE, mul(player.maxVitality, 0.15));
      const { mitigatedDmg } = computeDuelDamage({
        attack: player.attack,
        targetDefense: enemy.defense,
        skillMult: 2.5 * counterMult,
        affinityMult,
        domainMult,
        variance: rng.float(0.95, 1.05),
        staggeredTarget: enemyStaggered,
        mortalChasmSuppressed: false, // Forbidden blood-burn pierces suppression at heavy self-cost
      });
      player = {
        ...player,
        vitality: max(ONE, sub(player.vitality, selfCost)),
        counterWindow: false,
      };
      log.push({
        turn,
        actor: 'player',
        text: `FORBIDDEN TRUMP CARD! ${player.name} burned ${formatBigNum(selfCost)} Vitality to strike for ${formatBigNum(mitigatedDmg)} damage!`,
      });
      enemy = applyIncomingHit(enemy, mitigatedDmg, 48, log, turn, 'player');
    } else {
      player = { ...player, domainActive: true };
      enemy = {
        ...enemy,
        statuses: upsertStatus(enemy.statuses, 'domain_locked', 'Domain-Locked', 3),
      };
      log.push({
        turn,
        actor: 'player',
        text: `PERSONAL DOMAIN DEPLOYED! +35% damage output and ${enemy.name} is Domain-Locked.`,
      });
    }
  }

  // --- 2. Check Enemy Defeat / Next Tribulation Wave ---
  if (lte(enemy.vitality, ZERO)) {
    if (state.mode === 'tribulation' && state.wave < state.totalWaves) {
      const nextWave = state.wave + 1;
      const isInnerDemon = nextWave % 2 === 0;
      const nextEnemy = buildCombatantFromStage({
        id: `trib-wave-${nextWave}`,
        name: isInnerDemon
          ? `Wave ${nextWave} · Inner Demon Manifestation`
          : `Wave ${nextWave} · Crimson Tribulation Lightning`,
        realm: enemy.realm,
        subRealm: enemy.subRealm,
        foundation: 'mortal',
        affinity: isInnerDemon ? 'flame' : 'tide',
        willStability: 90,
        artifactCharges: 0,
        elixirsRemaining: 0,
        beast: null,
        statScale: 0.85 + nextWave * 0.12,
      });
      const nextIntent = rollNextEnemyIntent(state.mode, turn + 1, nextWave, rng);
      log.push({
        turn,
        actor: 'system',
        text: `WAVE ${state.wave} SURVIVED! ${nextEnemy.name} descends from the heavens!`,
      });
      return {
        ...state,
        rngState: rng.getState(),
        turn: turn + 1,
        wave: nextWave,
        player,
        enemy: nextEnemy,
        enemyIntent: nextIntent,
        log,
      };
    }

    log.push({
      turn,
      actor: 'system',
      text:
        state.mode === 'tribulation'
          ? `HEAVENLY TRIBULATION CONQUERED! ${player.name} endured all ${state.totalWaves} waves!`
          : `VICTORY! ${player.name} defeated ${enemy.name} in ${turn} turns.`,
    });
    return {
      ...state,
      rngState: rng.getState(),
      player,
      enemy,
      outcome: 'victory',
      log,
    };
  }

  // --- 3. Enemy Turn (Canceled if Staggered!) ---
  if (hasStatus(enemy, 'staggered')) {
    log.push({
      turn,
      actor: 'enemy',
      text: `${enemy.name} is STAGGERED — "${state.enemyIntent.label}" was canceled!`,
    });
    enemy = {
      ...enemy,
      posture: 60,
      statuses: enemy.statuses.filter((s) => s.id !== 'staggered'),
    };
  } else if (state.enemyIntent.kind === 'guard') {
    enemy = {
      ...enemy,
      guarding: true,
      posture: Math.min(100, enemy.posture + 25),
    };
    log.push({
      turn,
      actor: 'enemy',
      text: `${enemy.name} held ${state.enemyIntent.label} (+25 Posture).`,
    });
  } else {
    const enemyAffMult = getAffinityMultiplier(enemy.affinity, player.affinity);
    const { mitigatedDmg } = computeDuelDamage({
      attack: enemy.attack,
      targetDefense: player.defense,
      skillMult: state.enemyIntent.damageMult,
      affinityMult: enemyAffMult,
      variance: rng.float(0.92, 1.08),
      staggeredTarget: hasStatus(player, 'staggered'),
    });

    log.push({
      turn,
      actor: 'enemy',
      text: `${enemy.name} executed ${state.enemyIntent.label} for ${formatBigNum(mitigatedDmg)} damage.`,
    });
    player = applyIncomingHit(
      player,
      mitigatedDmg,
      state.enemyIntent.postureDamage,
      log,
      turn,
      'enemy',
    );
    if (state.enemyIntent.kind === 'debuff') {
      player = {
        ...player,
        statuses: upsertStatus(player.statuses, 'burn', 'Burn', 2),
      };
    }
  }

  // --- 4. End-of-turn Status & Toxicity Tick ---
  const pTick = tickStatuses(player);
  player = pTick.combatant;
  for (const n of pTick.notes) log.push({ turn, actor: 'system', text: n });

  if (player.toxicity >= 60) {
    const toxDmg = max(ONE, mul(player.maxVitality, 0.06));
    player = { ...player, vitality: max(ZERO, sub(player.vitality, toxDmg)) };
    log.push({
      turn,
      actor: 'system',
      text: `Alchemical Toxicity (${player.toxicity}%) burned ${formatBigNum(toxDmg)} Vitality!`,
    });
  }

  const eTick = tickStatuses(enemy);
  enemy = eTick.combatant;
  for (const n of eTick.notes) log.push({ turn, actor: 'system', text: n });

  let outcome: DuelOutcome = 'ongoing';
  if (lte(player.vitality, ZERO)) {
    outcome = 'defeat';
    log.push({
      turn,
      actor: 'system',
      text: `DEFEAT: ${player.name} fell to ${enemy.name} on Turn ${turn}.`,
    });
  } else if (lte(enemy.vitality, ZERO)) {
    outcome = 'victory';
    log.push({
      turn,
      actor: 'system',
      text: `VICTORY: ${enemy.name} succumbed on Turn ${turn}.`,
    });
  }

  const nextIntent = rollNextEnemyIntent(state.mode, turn + 1, state.wave, rng);

  return {
    ...state,
    rngState: rng.getState(),
    turn: turn + 1,
    player,
    enemy,
    enemyIntent: nextIntent,
    outcome,
    log,
  };
}

export function getHealthPct(c: DuelCombatant): number {
  return Math.round(progressRatio(c.vitality, c.maxVitality) * 100);
}

export function getAetherPct(c: DuelCombatant): number {
  return Math.round(progressRatio(c.aether, c.maxAether) * 100);
}
