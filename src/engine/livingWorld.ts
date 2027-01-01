/**
 * Phase 7 — Capped-LOD Autonomous Living World (`livingWorld.ts`)
 *
 * Maintains a strict LOD cap of `80–120` Active Named NPCs (`ACTIVE_NPC_LOD_CAP = 100`)
 * with Luck, Ambition, Loyalty, autonomous Good Fortunes & Misfortunes,
 * and automatic archival into compact Memorial Records so multi-century saves
 * always remain strictly `<500KB`.
 */

import { createRng } from './prng.ts';

export const ACTIVE_NPC_LOD_CAP = 100;
export const RECENT_MEMORIAL_CAP = 60;

export type NpcRoleId = 'disciple' | 'kin' | 'companion' | 'rival';

export interface LivingNpc {
  readonly id: string;
  readonly name: string;
  readonly role: NpcRoleId;
  readonly realm: number;
  readonly ageYears: number;
  readonly maxLifespanYears: number;
  readonly luck: number; // 1..100
  readonly ambition: number; // 1..100
  readonly loyalty: number; // 0..100
  readonly alive: boolean;
  readonly lastEvent: string;
}

export interface CompactMemorial {
  readonly name: string;
  readonly role: NpcRoleId;
  readonly peakRealm: number;
  readonly diedYear: number;
  readonly note: string;
}

export interface LivingWorldState {
  readonly activeNpcs: readonly LivingNpc[];
  readonly recentMemorials: readonly CompactMemorial[];
  readonly totalArchivedCount: number;
}

const NPC_NAMES = [
  'Kaelen',
  'Lyra',
  'Soren',
  'Vesper',
  'Dorian',
  'Isolde',
  'Rowan',
  'Mira',
  'Cassian',
  'Elara',
  'Theron',
  'Valeria',
  'Alaric',
  'Seraphina',
  'Garrick',
  'Cedric',
] as const;

const NPC_EPITHETS = [
  'of the Ash Spire',
  'the Blade-Seeker',
  'of Silverbrook',
  'the Alchemist',
  'of Ironcrest',
  'the Wanderer',
] as const;

export function createInitialLivingWorld(seed: string): LivingWorldState {
  const rng = createRng(`${seed}:living-world`);
  const roles: readonly NpcRoleId[] = ['disciple', 'kin', 'companion', 'rival'];

  const activeNpcs: LivingNpc[] = Array.from({ length: 12 }, (_, idx) => {
    const realm = rng.int(1, 3);
    return {
      id: `npc-${idx + 1}`,
      name: `${rng.pick(NPC_NAMES)} ${rng.pick(NPC_EPITHETS)}`,
      role: roles[idx % roles.length]!,
      realm,
      ageYears: rng.int(16, 45),
      maxLifespanYears: 90 + realm * 45,
      luck: rng.int(20, 95),
      ambition: rng.int(20, 95),
      loyalty: idx % 4 === 3 ? rng.int(5, 35) : rng.int(55, 95),
      alive: true,
      lastEvent: 'Entered the chronicle.',
    };
  });

  return {
    activeNpcs,
    recentMemorials: [],
    totalArchivedCount: 0,
  };
}

/**
 * Simulates autonomous NPC lives across `years`, rolling Good Fortunes & Misfortunes,
 * spawning new prodigies/rivals, and enforcing the strict `ACTIVE_NPC_LOD_CAP`
 * by archiving fallen or low-relevance NPCs into compact Memorial Records.
 */
export function simulateLivingWorldYears(params: {
  world: LivingWorldState;
  years: number;
  currentWorldYear: number;
  era: number;
  seed: string;
}): { world: LivingWorldState; digest: readonly string[] } {
  const rng = createRng(`${params.seed}:lw:${params.currentWorldYear}:${params.years}`);
  const digest: string[] = [];
  const nextActive: LivingNpc[] = [];
  const newMemorials: CompactMemorial[] = [];

  for (const npc of params.world.activeNpcs) {
    const nextAge = npc.ageYears + params.years;
    if (nextAge >= npc.maxLifespanYears) {
      newMemorials.push({
        name: npc.name,
        role: npc.role,
        peakRealm: npc.realm,
        diedYear: params.currentWorldYear,
        note: 'Lifespan exhausted',
      });
      continue;
    }

    let nextRealm = npc.realm;
    let nextMaxLife = npc.maxLifespanYears;
    let nextLoyalty = npc.loyalty;
    let lastEvent = npc.lastEvent;

    // Autonomous Good Fortune vs Misfortune roll
    const fortuneRoll = rng.next() + npc.luck * 0.003;
    const misfortuneRoll = rng.next() + (100 - npc.luck) * 0.002;

    if (fortuneRoll > 0.92) {
      nextRealm = Math.min(100, npc.realm + 1);
      nextMaxLife += Math.round(nextRealm * 35);
      lastEvent = `Uncovered an Ancient Vault & ascended to Realm ${nextRealm}!`;
      if (digest.length < 4) digest.push(`${npc.name}: ${lastEvent}`);
    } else if (misfortuneRoll > 1.06) {
      if (rng.chance(0.35)) {
        newMemorials.push({
          name: npc.name,
          role: npc.role,
          peakRealm: npc.realm,
          diedYear: params.currentWorldYear,
          note: 'Perished in Aether Deviation / Ambush',
        });
        if (digest.length < 4) digest.push(`${npc.name} perished in a frontier ambush.`);
        continue;
      }
      nextLoyalty = Math.max(0, npc.loyalty - 10);
      lastEvent = 'Survived an ambush with wounds.';
    }

    nextActive.push({
      ...npc,
      ageYears: Math.round(nextAge),
      realm: nextRealm,
      maxLifespanYears: nextMaxLife,
      loyalty: nextLoyalty,
      lastEvent,
    });
  }

  // Spawn new rising disciples/kin/rivals proportional to elapsed years
  const spawnCount = Math.min(20, Math.max(1, Math.floor(params.years / 10)));
  const roles: readonly NpcRoleId[] = ['disciple', 'kin', 'companion', 'rival'];
  for (let i = 0; i < spawnCount; i++) {
    const realm = Math.max(1, Math.min(100, params.era * 3 + rng.int(1, 4)));
    nextActive.push({
      id: `npc-${params.currentWorldYear}-${rng.int(1000, 9999)}-${i}`,
      name: `${rng.pick(NPC_NAMES)} ${rng.pick(NPC_EPITHETS)}`,
      role: rng.pick(roles),
      realm,
      ageYears: rng.int(14, 28),
      maxLifespanYears: 100 + realm * 50,
      luck: rng.int(15, 98),
      ambition: rng.int(20, 95),
      loyalty: rng.int(35, 95),
      alive: true,
      lastEvent: `Rose to prominence in Year ${params.currentWorldYear}.`,
    });
  }

  // Enforce Hard LOD Cap (`ACTIVE_NPC_LOD_CAP = 100`) — archive lowest-realm/relevance overflow
  let archivedOverflow = 0;
  let cappedActive = nextActive;
  if (nextActive.length > ACTIVE_NPC_LOD_CAP) {
    const sorted = [...nextActive].sort((a, b) => b.realm * 10 + b.luck - (a.realm * 10 + a.luck));
    cappedActive = sorted.slice(0, ACTIVE_NPC_LOD_CAP);
    const overflow = sorted.slice(ACTIVE_NPC_LOD_CAP);
    archivedOverflow = overflow.length;
    for (const o of overflow.slice(0, 10)) {
      newMemorials.push({
        name: o.name,
        role: o.role,
        peakRealm: o.realm,
        diedYear: params.currentWorldYear,
        note: 'Faded into distant branch annals',
      });
    }
  }

  const combinedMemorials = [...newMemorials, ...params.world.recentMemorials].slice(
    0,
    RECENT_MEMORIAL_CAP,
  );

  return {
    world: {
      activeNpcs: cappedActive,
      recentMemorials: combinedMemorials,
      totalArchivedCount:
        params.world.totalArchivedCount + newMemorials.length + archivedOverflow,
    },
    digest,
  };
}
