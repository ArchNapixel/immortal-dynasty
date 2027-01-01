/**
 * Phase 8 — Delta-Only Endless Seeded World Map & Dynamic Regional Trade Caravans (`world.ts`)
 *
 * Procedurally derives any `(x, y)` coordinate deterministically from `(seed, x, y)`.
 * Persists ONLY modified nodes (`deltas`), so an infinite map costs 0 bytes until touched.
 * Tracks live regional war/beast-tide scarcity prices for Mount-&-Blade-style Trade Caravans.
 */

import { createRng } from './prng.ts';

export type NodeBiomeId =
  | 'leyline_valley'
  | 'iron_ridge'
  | 'ancient_ruin'
  | 'beast_wilds'
  | 'trade_city'
  | 'secret_rift';

export type TradeCommodityId =
  | 'healing_elixirs'
  | 'spirit_ores'
  | 'legion_armaments'
  | 'spirit_herbs';

export interface WorldMapNode {
  readonly key: string; // "x,y"
  readonly x: number;
  readonly y: number;
  readonly threatRing: number;
  readonly biome: NodeBiomeId;
  readonly name: string;
  readonly ownerHouse: string | null;
  readonly cleared: boolean;
  readonly warActive: boolean;
  readonly beastTideActive: boolean;
}

/** Delta-only record stored in save state ONLY for nodes modified by the player. */
export interface MapNodeDelta {
  readonly key: string;
  readonly ownerHouse?: string | null;
  readonly cleared?: boolean;
  readonly warActive?: boolean;
}

export interface RegionalMarketPrices {
  readonly regionKey: string;
  readonly regionName: string;
  readonly warSurge: boolean;
  readonly prices: Readonly<Record<TradeCommodityId, number>>;
}

export interface CaravanResult {
  readonly profitGold: number;
  readonly ambushed: boolean;
  readonly lostCargoPct: number;
  readonly summary: string;
}

const BIOMES: readonly NodeBiomeId[] = [
  'leyline_valley',
  'iron_ridge',
  'ancient_ruin',
  'beast_wilds',
  'trade_city',
  'secret_rift',
];

const NODE_PREFIXES = ['Ashen', 'Silver', 'Crimson', 'Verdant', 'Storm', 'Obsidian', 'Dawn', 'Frost'] as const;
const NODE_SUFFIXES = ['Vale', 'Spire', 'Crossing', 'Reach', 'Bastion', 'Hollow', 'Market', 'Rift'] as const;

export function coordKey(x: number, y: number): string {
  return `${Math.trunc(x)},${Math.trunc(y)}`;
}

/**
 * Deterministically generates any `(x, y)` node on the endless map and overlays
 * any persisted `MapNodeDelta` without mutating or storing untouched nodes.
 */
export function getWorldNode(
  seed: string,
  x: number,
  y: number,
  deltas: Readonly<Record<string, MapNodeDelta>> = {},
): WorldMapNode {
  const ix = Math.trunc(x);
  const iy = Math.trunc(y);
  const key = coordKey(ix, iy);
  const threatRing = Math.max(Math.abs(ix), Math.abs(iy));
  const rng = createRng(`${seed}:node:${key}`);

  const biome: NodeBiomeId =
    ix === 0 && iy === 0 ? 'leyline_valley' : rng.pick(BIOMES);
  const name =
    ix === 0 && iy === 0
      ? 'Ancestral Citadel Heart'
      : `${rng.pick(NODE_PREFIXES)} ${rng.pick(NODE_SUFFIXES)}`;

  const delta = deltas[key];
  return {
    key,
    x: ix,
    y: iy,
    threatRing,
    biome,
    name,
    ownerHouse: delta?.ownerHouse !== undefined ? delta.ownerHouse : ix === 0 && iy === 0 ? 'Player Dynasty' : null,
    cleared: delta?.cleared ?? (ix === 0 && iy === 0),
    warActive: delta?.warActive ?? (threatRing >= 1 && rng.chance(0.28)),
    beastTideActive: threatRing >= 2 && rng.chance(0.22),
  };
}

/**
 * Applies a delta-only modification to a map node (only modified keys exist in `deltas`).
 */
export function applyMapNodeDelta(
  deltas: Readonly<Record<string, MapNodeDelta>>,
  x: number,
  y: number,
  patch: Omit<MapNodeDelta, 'key'>,
): Readonly<Record<string, MapNodeDelta>> {
  const key = coordKey(x, y);
  const prev = deltas[key] ?? { key };
  return {
    ...deltas,
    [key]: { ...prev, ...patch, key },
  };
}

/**
 * Computes live Regional Supply & Demand prices (wars & Beast Tides spike Healing Elixirs & Armaments).
 */
export function computeRegionalPrices(node: WorldMapNode): RegionalMarketPrices {
  const warSurge = node.warActive || node.beastTideActive;
  const base: Record<TradeCommodityId, number> = {
    healing_elixirs: 60,
    spirit_ores: 45,
    legion_armaments: 80,
    spirit_herbs: 40,
  };

  return {
    regionKey: node.key,
    regionName: node.name,
    warSurge,
    prices: {
      healing_elixirs: Math.round(base.healing_elixirs * (warSurge ? 2.1 : 1.0)),
      spirit_ores: Math.round(base.spirit_ores * (node.biome === 'iron_ridge' ? 0.7 : warSurge ? 1.45 : 1.0)),
      legion_armaments: Math.round(base.legion_armaments * (warSurge ? 1.95 : 0.95)),
      spirit_herbs: Math.round(base.spirit_herbs * (node.biome === 'leyline_valley' ? 0.75 : 1.15)),
    },
  };
}

/**
 * Dispatches a Trade Caravan to a target region to sell scarce goods, rolling deterministic
 * road bandit ambush risk mitigated by escort guards.
 */
export function dispatchTradeCaravan(params: {
  seed: string;
  destination: WorldMapNode;
  commodity: TradeCommodityId;
  units: number;
  escortGuards: number;
}): CaravanResult {
  const rng = createRng(params.seed);
  const market = computeRegionalPrices(params.destination);
  const unitPrice = market.prices[params.commodity];
  const baseBuyPrice = 45;
  const grossProfit = Math.max(10, (unitPrice - baseBuyPrice) * params.units);

  const ambushRisk = Math.max(
    0.04,
    0.12 + params.destination.threatRing * 0.06 + (market.warSurge ? 0.1 : 0) - params.escortGuards * 0.008,
  );

  if (rng.chance(ambushRisk)) {
    const lostCargoPct = rng.int(25, 55);
    const netProfit = Math.round(grossProfit * (1 - lostCargoPct / 100));
    return {
      profitGold: netProfit,
      ambushed: true,
      lostCargoPct,
      summary: `Caravan to ${params.destination.name} was ambushed by road raiders (-${lostCargoPct}% cargo), netting +${netProfit} Gold.`,
    };
  }

  return {
    profitGold: grossProfit,
    ambushed: false,
    lostCargoPct: 0,
    summary: `Caravan reached ${params.destination.name}${market.warSurge ? ' during a War Scarcity surge' : ''}, netting +${grossProfit} Gold!`,
  };
}
