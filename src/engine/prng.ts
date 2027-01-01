/**
 * Deterministic split-stream seeded PRNG (Mulberry32 + FNV-1a seed hashing).
 *
 * Guarantees exact replay across sessions and independent substreams (`fork`)
 * so UI inspection or peripheral rolls never perturb core simulation sequences.
 */

export interface SeededRng {
  /** Uniform float in `[0, 1)`. */
  next(): number;
  /** Inclusive integer in `[min, max]`. */
  int(min: number, max: number): number;
  /** Uniform float in `[min, max)`. */
  float(min: number, max: number): number;
  /** Returns `true` with probability `p` in `[0, 1]`. */
  chance(probability: number): boolean;
  /** Deterministically picks one element from a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** Creates an independent deterministic child stream without mutating this stream. */
  fork(streamName: string): SeededRng;
  /** Returns the current 32-bit unsigned integer cursor for serialization. */
  getState(): number;
}

/**
 * Deterministic 32-bit FNV-1a hash with avalanche mixing.
 */
export function hashSeed(seed: string | number): number {
  const input = typeof seed === 'number' ? String(seed) : seed;
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Murmur3 finalizer avalanche
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Creates a deterministic Mulberry32 PRNG from a seed and optional saved cursor state.
 */
export function createRng(seed: string | number, initialState?: number): SeededRng {
  let state = (initialState !== undefined ? initialState : hashSeed(seed)) >>> 0;

  const nextUint32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };

  const next = (): number => nextUint32() / 0x100000000;

  const int = (min: number, max: number): number => {
    if (max < min) {
      throw new RangeError(`PRNG int(min, max) invalid bounds: min=${min}, max=${max}`);
    }
    if (min === max) return min;
    const span = max - min + 1;
    return min + Math.floor(next() * span);
  };

  const float = (min: number, max: number): number => {
    if (max < min) {
      throw new RangeError(`PRNG float(min, max) invalid bounds: min=${min}, max=${max}`);
    }
    return min + next() * (max - min);
  };

  const chance = (probability: number): boolean => {
    if (probability <= 0) return false;
    if (probability >= 1) return true;
    return next() < probability;
  };

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) {
      throw new RangeError('Cannot pick from an empty array');
    }
    return items[Math.floor(next() * items.length)] as T;
  };

  const fork = (streamName: string): SeededRng => {
    const derivedSeed = hashSeed(`${state}:${streamName}`);
    return createRng(derivedSeed, derivedSeed);
  };

  const getState = (): number => state;

  return { next, int, float, chance, pick, fork, getState };
}
