import { describe, expect, it } from 'vitest';
import { createRng } from './prng.ts';

describe('prng.ts — deterministic split-stream PRNG', () => {
  it('replays identical sequences from the same seed and resumes from saved cursor state', () => {
    const a = createRng('house-valen-seed-42');
    const b = createRng('house-valen-seed-42');

    const seqA = Array.from({ length: 10 }, () => a.next());
    const seqB = Array.from({ length: 10 }, () => b.next());
    expect(seqA).toEqual(seqB);

    // Resume from serialized state cursor
    const savedState = a.getState();
    const resumed = createRng('ignored-seed', savedState);
    expect(a.int(1, 1000)).toBe(resumed.int(1, 1000));
    expect(a.next()).toBe(resumed.next());
  });

  it('produces independent deterministic substreams via fork without mutating parent', () => {
    const parent1 = createRng('epoch-seed');
    const parent2 = createRng('epoch-seed');

    const combatStream = parent1.fork('combat');
    const lootStream = parent1.fork('loot');

    // Forking must not advance parent1 relative to parent2
    expect(parent1.next()).toBe(parent2.next());
    expect(combatStream.next()).not.toBe(lootStream.next());
  });
});
