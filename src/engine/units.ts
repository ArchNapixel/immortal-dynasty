/**
 * Phase 5 — Million-Scale Aggregate Legion Pools & Named Apex Commanders (`units.ts`).
 */

import { type BigNum, ZERO, add, bn, mul } from './bignum.ts';
import type { AffinityId } from './duel.ts';
import { type FoundationGradeId, getMortalRankStats, getStageStats } from './realms.ts';

export type LegionRoleId = 'flanker' | 'ranged' | 'heavy';

export interface LegionDivision {
  readonly id: string;
  readonly name: string;
  readonly role: LegionRoleId;
  readonly affinity: AffinityId;
  /** `0` = Mortal levy, `1..100` = Major Realm tier of troops in this pool. */
  readonly realmTier: number;
  readonly subRealm: number;
  readonly count: number;
  readonly gearMult: number;
  readonly warElixirMult: number;
  readonly morale: number; // 0..100
}

export interface ApexCommander {
  readonly id: string;
  readonly name: string;
  readonly realm: number;
  readonly subRealm: number;
  readonly foundation: FoundationGradeId;
  readonly affinity: AffinityId;
  readonly tomeMult: number;
  readonly artifactMult: number;
  readonly domainMult: number;
}

export interface ArmyForce {
  readonly factionName: string;
  readonly divisions: readonly LegionDivision[];
  readonly apex: ApexCommander | null;
  readonly siegeCannons: number;
  readonly wardStrength: number;
  readonly hasHiddenProtector: boolean;
  readonly hiddenProtectorRealm?: number;
}

/**
 * Tactical Counter Triangle: `Flankers > Ranged/Casters > Heavy Brutes > Flankers`.
 */
export function getRoleCounterMultiplier(attacker: LegionRoleId, defender: LegionRoleId): number {
  if (attacker === defender) return 1.0;
  if (
    (attacker === 'flanker' && defender === 'ranged') ||
    (attacker === 'ranged' && defender === 'heavy') ||
    (attacker === 'heavy' && defender === 'flanker')
  ) {
    return 1.22;
  }
  return 0.84;
}

export function getDivisionStagePower(div: LegionDivision): BigNum {
  if (div.realmTier === 0) {
    return getMortalRankStats(Math.max(1, Math.min(5, div.subRealm))).combatPower;
  }
  return getStageStats(div.realmTier, Math.max(1, Math.min(10, div.subRealm))).combatPower;
}

/**
 * Computes raw `LegionPower = Σ(LegionCount_tier × StagePower_tier × GearMult × WarElixirMult)`.
 */
export function computeRawLegionPower(divisions: readonly LegionDivision[]): BigNum {
  let total = ZERO;
  for (const d of divisions) {
    if (d.count <= 0) continue;
    const unitPower = getDivisionStagePower(d);
    const divPower = mul(mul(unitPower, bn(d.count)), d.gearMult * d.warElixirMult);
    total = add(total, divPower);
  }
  return total;
}

export function getTotalTroopCount(divisions: readonly LegionDivision[]): number {
  return divisions.reduce((sum, d) => sum + Math.max(0, d.count), 0);
}

export function getDominantRole(divisions: readonly LegionDivision[]): LegionRoleId {
  const totals: Record<LegionRoleId, number> = { flanker: 0, ranged: 0, heavy: 0 };
  for (const d of divisions) {
    totals[d.role] += Math.max(0, d.count);
  }
  if (totals.flanker >= totals.ranged && totals.flanker >= totals.heavy) return 'flanker';
  if (totals.ranged >= totals.heavy) return 'ranged';
  return 'heavy';
}

export function getAverageRealmTier(divisions: readonly LegionDivision[]): number {
  let weighted = 0;
  let count = 0;
  for (const d of divisions) {
    if (d.count <= 0) continue;
    weighted += d.realmTier * d.count;
    count += d.count;
  }
  return count > 0 ? weighted / count : 0;
}

export function getApexCombatPower(apex: ApexCommander | null): BigNum {
  if (!apex) return ZERO;
  const stage =
    apex.realm === 0
      ? getMortalRankStats(Math.max(1, Math.min(5, apex.subRealm)))
      : getStageStats(apex.realm, Math.max(1, Math.min(10, apex.subRealm)), apex.foundation);
  return mul(stage.combatPower, apex.tomeMult * apex.artifactMult * apex.domainMult);
}
