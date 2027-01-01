/**
 * Phase 5 — Citadel Economy, Stronghold Tiers, Era-Tiered Currencies (1,000:1),
 * Direct Bestowal & Mentoring, and Legion Doctrines / Rank Stipends (`domain.ts`).
 */

import { type BigNum, ZERO, add, bn, div, gte, mul, sub } from './bignum.ts';

export type StrongholdTierId =
  | 'leyline_camp'
  | 'mountain_keep'
  | 'minor_order'
  | 'great_house'
  | 'grand_citadel'
  | 'holy_dominion'
  | 'immortal_dynasty';

export interface StrongholdTierDef {
  readonly id: StrongholdTierId;
  readonly rank: number;
  readonly name: string;
  readonly maxLegions: number;
  readonly wardStrength: number;
  readonly upgradeCost: number;
  readonly description: string;
}

export const STRONGHOLD_TIERS: readonly StrongholdTierDef[] = Object.freeze([
  { id: 'leyline_camp', rank: 1, name: 'Leyline Camp', maxLegions: 2_000, wardStrength: 1.0, upgradeCost: 0, description: 'Humble frontier encampment over a minor vein.' },
  { id: 'mountain_keep', rank: 2, name: 'Mountain Keep', maxLegions: 15_000, wardStrength: 1.2, upgradeCost: 350, description: 'Fortified stone keep with basic barrier wards.' },
  { id: 'minor_order', rank: 3, name: 'Minor Order', maxLegions: 80_000, wardStrength: 1.45, upgradeCost: 1_500, description: 'Recognized arcane order with outer disciples and halls.' },
  { id: 'great_house', rank: 4, name: 'Great House', maxLegions: 400_000, wardStrength: 1.75, upgradeCost: 8_000, description: 'Regional hegemon commanding banner armies.' },
  { id: 'grand_citadel', rank: 5, name: 'Grand Citadel', maxLegions: 2_500_000, wardStrength: 2.15, upgradeCost: 45_000, description: 'Multi-spire citadel powered by a Grand Leyline Array.' },
  { id: 'holy_dominion', rank: 6, name: 'Holy Dominion', maxLegions: 20_000_000, wardStrength: 2.7, upgradeCost: 250_000, description: 'Continental sovereign seat across lower and upper planes.' },
  { id: 'immortal_dynasty', rank: 7, name: 'Immortal Dynasty', maxLegions: 200_000_000, wardStrength: 3.5, upgradeCost: 1_500_000, description: 'Star-sea imperial throne ruling across realms.' },
]);

export type EraCurrencyId =
  | 'aether_stones'
  | 'immortal_crystals'
  | 'divine_source'
  | 'chaos_essence'
  | 'primordial_aether';

export const ERA_CURRENCY_ORDER: readonly EraCurrencyId[] = Object.freeze([
  'aether_stones',
  'immortal_crystals',
  'divine_source',
  'chaos_essence',
  'primordial_aether',
]);

export const ERA_CURRENCY_LABELS: Readonly<Record<EraCurrencyId, string>> = Object.freeze({
  aether_stones: 'Aether Stones (Era I–II)',
  immortal_crystals: 'Immortal Crystals (Era III–V)',
  divine_source: 'Divine Source (Era VI)',
  chaos_essence: 'Chaos Essence (Era VII–VIII)',
  primordial_aether: 'Primordial Aether (Era IX–X)',
});

export type StipendTierId = 'spartan' | 'standard' | 'lavish';

export interface StipendProfile {
  readonly id: StipendTierId;
  readonly label: string;
  readonly upkeepMult: number;
  readonly moraleBonus: number;
  readonly gearMult: number;
}

export const STIPEND_PROFILES: Readonly<Record<StipendTierId, StipendProfile>> = Object.freeze({
  spartan: { id: 'spartan', label: 'Spartan', upkeepMult: 0.65, moraleBonus: -10, gearMult: 0.9 },
  standard: { id: 'standard', label: 'Standard', upkeepMult: 1.0, moraleBonus: 0, gearMult: 1.0 },
  lavish: { id: 'lavish', label: 'Lavish', upkeepMult: 1.65, moraleBonus: 15, gearMult: 1.22 },
});

export type HeroRoleId =
  | 'seclusion'
  | 'legion_general'
  | 'regent'
  | 'spire_lord'
  | 'shadow_protector';

export interface NamedHero {
  readonly id: string;
  readonly name: string;
  readonly realm: number;
  readonly subRealm: number;
  readonly role: HeroRoleId;
  readonly loyalty: number; // 0..100
  readonly coreTome: string;
  readonly combatArt: string;
  readonly gearMult: number;
}

export interface CitadelDomainState {
  readonly strongholdTier: StrongholdTierId;
  readonly treasury: Readonly<Record<EraCurrencyId, BigNum>>;
  readonly stipend: StipendTierId;
  readonly territoryCount: number;
  readonly treasureKarma: number;
  readonly heroes: readonly NamedHero[];
}

export function createInitialDomainState(): CitadelDomainState {
  return {
    strongholdTier: 'minor_order',
    treasury: {
      aether_stones: bn(2500),
      immortal_crystals: ZERO,
      divine_source: ZERO,
      chaos_essence: ZERO,
      primordial_aether: ZERO,
    },
    stipend: 'standard',
    territoryCount: 3,
    treasureKarma: 10,
    heroes: [
      {
        id: 'hero-vanguard-1',
        name: 'Elder Theron Ironblade',
        realm: 3,
        subRealm: 5,
        role: 'legion_general',
        loyalty: 82,
        coreTome: 'Iron-Vein Ascension Method',
        combatArt: 'Severing Halberd Array',
        gearMult: 1.15,
      },
      {
        id: 'hero-shadow-1',
        name: 'Shadow Elder Vesper',
        realm: 5,
        subRealm: 2,
        role: 'shadow_protector',
        loyalty: 88,
        coreTome: 'Veiled Astral Scripture',
        combatArt: 'Void-Step Interception',
        gearMult: 1.25,
      },
    ],
  };
}

/**
 * Lossy `1,000:1` upward Era Currency conversion (prevents 100-realm inflation).
 */
export function convertEraCurrencyUpward(
  domain: CitadelDomainState,
  from: EraCurrencyId,
  targetAmount: number,
): { domain: CitadelDomainState; converted: boolean; reason: string } {
  const fromIdx = ERA_CURRENCY_ORDER.indexOf(from);
  if (fromIdx < 0 || fromIdx >= ERA_CURRENCY_ORDER.length - 1) {
    return { domain, converted: false, reason: 'Already at the highest Era currency tier.' };
  }
  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    return { domain, converted: false, reason: 'Conversion amount must be positive.' };
  }

  const to = ERA_CURRENCY_ORDER[fromIdx + 1]!;
  const cost = mul(bn(targetAmount), 1000);
  const available = domain.treasury[from];
  if (!gte(available, cost)) {
    return {
      domain,
      converted: false,
      reason: `Need 1,000 ${from} per 1 ${to}.`,
    };
  }

  return {
    domain: {
      ...domain,
      treasury: {
        ...domain.treasury,
        [from]: sub(available, cost),
        [to]: add(domain.treasury[to], bn(targetAmount)),
      },
    },
    converted: true,
    reason: `Converted ${targetAmount * 1000} ${from} into ${targetAmount} ${to} (1,000:1).`,
  };
}

/**
 * Direct Bestowal & Mentoring: gifts currency/tomes or assigns a role to a named hero,
 * boosting loyalty and combat readiness.
 */
export function bestowHero(
  domain: CitadelDomainState,
  heroId: string,
  bestowal: {
    role?: HeroRoleId;
    coreTome?: string;
    combatArt?: string;
    giftAetherStones?: number;
  },
): CitadelDomainState {
  const giftCost = bestowal.giftAetherStones ? bn(bestowal.giftAetherStones) : ZERO;
  if (bestowal.giftAetherStones && !gte(domain.treasury.aether_stones, giftCost)) {
    return domain;
  }

  const heroes = domain.heroes.map((h) => {
    if (h.id !== heroId) return h;
    const loyaltyBoost = bestowal.giftAetherStones ? Math.min(20, Math.round(bestowal.giftAetherStones / 50)) : 4;
    const gearBoost = bestowal.giftAetherStones ? 0.06 : 0;
    return {
      ...h,
      role: bestowal.role ?? h.role,
      coreTome: bestowal.coreTome ?? h.coreTome,
      combatArt: bestowal.combatArt ?? h.combatArt,
      loyalty: Math.min(100, h.loyalty + loyaltyBoost),
      gearMult: Number((h.gearMult + gearBoost).toFixed(2)),
    };
  });

  return {
    ...domain,
    treasury: {
      ...domain.treasury,
      aether_stones: sub(domain.treasury.aether_stones, giftCost),
    },
    heroes,
  };
}

export function getStrongholdDef(id: StrongholdTierId): StrongholdTierDef {
  return STRONGHOLD_TIERS.find((t) => t.id === id) ?? STRONGHOLD_TIERS[0]!;
}

export function upgradeStronghold(domain: CitadelDomainState): {
  domain: CitadelDomainState;
  upgraded: boolean;
  reason: string;
} {
  const idx = STRONGHOLD_TIERS.findIndex((t) => t.id === domain.strongholdTier);
  if (idx < 0 || idx >= STRONGHOLD_TIERS.length - 1) {
    return { domain, upgraded: false, reason: 'Already at Immortal Dynasty tier.' };
  }
  const next = STRONGHOLD_TIERS[idx + 1]!;
  const cost = bn(next.upgradeCost);
  if (!gte(domain.treasury.aether_stones, cost)) {
    return {
      domain,
      upgraded: false,
      reason: `Requires ${next.upgradeCost.toLocaleString()} Aether Stones to upgrade to ${next.name}.`,
    };
  }
  return {
    domain: {
      ...domain,
      strongholdTier: next.id,
      treasury: {
        ...domain.treasury,
        aether_stones: sub(domain.treasury.aether_stones, cost),
      },
    },
    upgraded: true,
    reason: `Stronghold ascended to ${next.name} (Max Legions: ${next.maxLegions.toLocaleString()}).`,
  };
}

/**
 * Computes annual Aether Stone upkeep for a total troop count under the active stipend.
 */
export function computeLegionUpkeep(totalTroops: number, stipend: StipendTierId): BigNum {
  if (totalTroops <= 0) return ZERO;
  const profile = STIPEND_PROFILES[stipend];
  return div(mul(bn(totalTroops), profile.upkeepMult), 10);
}
