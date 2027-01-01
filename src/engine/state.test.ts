import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_MIGRATIONS,
  SaveMigrationError,
  type SaveMigration,
  clearAllSaves,
  createInitialGameState,
  deleteSaveSlot,
  exportSaveString,
  importSaveString,
  listSaveSlots,
  loadFromIndexedDB,
  migrateSaveData,
  saveRawRecordToIndexedDB,
  saveToIndexedDB,
} from './state.ts';

describe('state.ts — IndexedDB persistence & versioned save migration', () => {
  beforeEach(async () => {
    await clearAllSaves();
  });

  it('saves, lists, loads, and deletes slots in IndexedDB', async () => {
    const state = createInitialGameState({
      seed: 'idb-test-seed',
      dynastyName: 'House Solis',
      founderName: 'Aurelia Solis',
    });

    const meta = await saveToIndexedDB(state, 'slot-1');
    expect(meta.slotKey).toBe('slot-1');
    expect(meta.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);

    const slots = await listSaveSlots();
    expect(slots).toHaveLength(1);
    expect(slots[0]?.dynastyName).toBe('House Solis');

    const loaded = await loadFromIndexedDB('slot-1');
    expect(loaded).not.toBeNull();
    expect(loaded?.migrated).toBe(false);
    expect(loaded?.state.seed).toBe('idb-test-seed');
    expect(loaded?.state.character.name).toBe('Aurelia Solis');

    await deleteSaveSlot('slot-1');
    expect(await listSaveSlots()).toHaveLength(0);
  });

  it('automatically migrates a legacy v0 save in IndexedDB through v1 -> v2 and persists the upgrade', async () => {
    const legacyV0 = {
      seed: 'legacy-dynasty-0',
      dynastyName: 'House Ironwood',
      character: {
        name: 'Garrick',
        realm: 3,
        subRealm: 4,
        qi: 50000,
        qiRate: 2400,
      },
    };

    await saveRawRecordToIndexedDB('legacy-slot', legacyV0);
    const loaded = await loadFromIndexedDB('legacy-slot');

    expect(loaded).not.toBeNull();
    expect(loaded?.migrated).toBe(true);
    expect(loaded?.originalVersion).toBe(0);
    expect(loaded?.finalVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(loaded?.state.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(loaded?.state.character.currentAether).toBe('5e4');
    expect(loaded?.state.character.aetherRatePerYear).toBe('2.4e3');
    expect(loaded?.state.mortalWorld.hasAetherRoot).toBe(true);
    expect(loaded?.state.migrationLog.length).toBeGreaterThanOrEqual(2);

    // Second load should already be persisted at current version with migrated === false
    const secondLoad = await loadFromIndexedDB('legacy-slot');
    expect(secondLoad?.migrated).toBe(false);
    expect(secondLoad?.finalVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('supports sequential multi-step forward migrations (v0 -> v1 -> v2 -> v3 -> v4 -> v5 -> v6) and rejects future schemas', () => {
    const migrations: SaveMigration[] = [
      ...DEFAULT_MIGRATIONS,
      {
        fromVersion: 5,
        toVersion: 6,
        description: 'Add hypothetical v6 dynasty renown field',
        migrate: (raw) => ({
          ...raw,
          renown: 100,
        }),
      },
    ];

    const res = migrateSaveData(
      { seed: 'chain-test', character: { realm: 1, subRealm: 1 } },
      migrations,
      6,
    );

    expect(res.migrated).toBe(true);
    expect(res.originalVersion).toBe(0);
    expect(res.finalVersion).toBe(6);
    expect(res.stepsApplied).toHaveLength(6);
    expect((res.state as unknown as { renown: number }).renown).toBe(100);

    expect(() =>
      migrateSaveData({ schemaVersion: 99, seed: 'future' }, DEFAULT_MIGRATIONS, CURRENT_SCHEMA_VERSION),
    ).toThrow(SaveMigrationError);
  });

  it('round-trips compressed portable save strings and rejects corrupted payloads', () => {
    const state = createInitialGameState({ seed: 'portable-seed', dynastyName: 'House Veyra' });
    const exported = exportSaveString(state);
    expect(exported.startsWith('IDYN1:')).toBe(true);

    const imported = importSaveString(exported);
    expect(imported.state.dynastyName).toBe('House Veyra');
    expect(imported.state.seed).toBe('portable-seed');

    expect(() => importSaveString('BAD_PREFIX:abc')).toThrow(SaveMigrationError);
    expect(() => importSaveString('IDYN1:%%%corrupted%%%')).toThrow(SaveMigrationError);
  });
});
