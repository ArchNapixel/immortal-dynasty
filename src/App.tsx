import { useEffect, useMemo, useState } from 'react';
import {
  formatBigNum,
  logPowerIndex,
  parseBigNum,
  progressRatio,
  relativePowerBadge,
  serializeBigNum,
} from './engine/bignum.ts';
import {
  type FoundationGradeId,
  FOUNDATION_GRADES,
  MAJOR_REALMS,
  MORTAL_MARTIAL_RANKS,
  MYTHIC_ERAS,
  getEraForRealm,
  getMortalRankStats,
  getStageStats,
} from './engine/realms.ts';
import {
  CURRENT_SCHEMA_VERSION,
  type GameState,
  type SaveSlotMeta,
  createInitialGameState,
  deleteSaveSlot,
  exportSaveString,
  importSaveString,
  listSaveSlots,
  loadFromIndexedDB,
  saveToIndexedDB,
} from './engine/state.ts';

export default function App() {
  const [selectedRealm, setSelectedRealm] = useState<number>(1);
  const [selectedSubRealm, setSelectedSubRealm] = useState<number>(1);
  const [foundation, setFoundation] = useState<FoundationGradeId>('mortal');

  const [compareRealm, setCompareRealm] = useState<number>(11);
  const [compareSubRealm, setCompareSubRealm] = useState<number>(1);

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState({
      seed: 'immortal-dynasty-alpha',
      dynastyName: 'House Valen',
      founderName: 'Caelum Valen',
      founderOrigin: 'minor_order',
    }),
  );
  const [slots, setSlots] = useState<SaveSlotMeta[]>([]);
  const [saveString, setSaveString] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>(
    'Phase 1 Engine Ready — IndexedDB schema v' + CURRENT_SCHEMA_VERSION,
  );

  const currentStage = useMemo(
    () =>
      selectedRealm === 0
        ? getMortalRankStats(Math.min(5, selectedSubRealm))
        : getStageStats(selectedRealm, selectedSubRealm, foundation),
    [selectedRealm, selectedSubRealm, foundation],
  );

  const compareStage = useMemo(
    () =>
      compareRealm === 0
        ? getMortalRankStats(Math.min(5, compareSubRealm))
        : getStageStats(compareRealm, compareSubRealm, 'mortal'),
    [compareRealm, compareSubRealm],
  );

  const era = useMemo(
    () => (selectedRealm === 0 ? null : getEraForRealm(selectedRealm)),
    [selectedRealm],
  );

  const powerBadge = useMemo(
    () =>
      relativePowerBadge(
        currentStage.combatPower,
        compareStage.combatPower,
        selectedRealm,
        compareRealm,
      ),
    [currentStage.combatPower, compareStage.combatPower, selectedRealm, compareRealm],
  );

  const currentAetherBn = useMemo(
    () => parseBigNum(gameState.character.currentAether),
    [gameState.character.currentAether],
  );

  const qiProgress = useMemo(
    () => progressRatio(currentAetherBn, currentStage.aetherRequired),
    [currentAetherBn, currentStage.aetherRequired],
  );

  const refreshSlots = async () => {
    try {
      const list = await listSaveSlots();
      setSlots(list);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to list IndexedDB slots');
    }
  };

  useEffect(() => {
    void refreshSlots();
  }, []);

  const handleSaveSlot = async () => {
    try {
      const updated: GameState = {
        ...gameState,
        era: selectedRealm === 0 ? 0 : getEraForRealm(selectedRealm).id,
        character: {
          ...gameState.character,
          realm: selectedRealm,
          subRealm: selectedRealm === 0 ? 0 : selectedSubRealm,
          mortalRank: selectedRealm === 0 ? Math.min(5, selectedSubRealm) : 0,
          foundation,
          maxLifespanYears: serializeBigNum(currentStage.maxLifespanYears),
        },
      };
      setGameState(updated);
      const meta = await saveToIndexedDB(updated, 'autosave');
      setStatusMessage(
        `Saved "${meta.slotName}" to IndexedDB (schema v${meta.schemaVersion}, Realm ${meta.realm} L${meta.subRealm}).`,
      );
      await refreshSlots();
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleLoadSlot = async (slotKey: string) => {
    try {
      const res = await loadFromIndexedDB(slotKey);
      if (!res) {
        setStatusMessage(`No save found in slot "${slotKey}".`);
        return;
      }
      setGameState(res.state);
      setSelectedRealm(res.state.character.realm);
      setSelectedSubRealm(
        res.state.character.realm === 0
          ? res.state.character.mortalRank
          : res.state.character.subRealm,
      );
      setFoundation(res.state.character.foundation);
      setStatusMessage(
        res.migrated
          ? `Loaded & migrated "${slotKey}" from v${res.originalVersion} to v${res.finalVersion}.`
          : `Loaded "${slotKey}" (schema v${res.finalVersion}, seed "${res.state.seed}").`,
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Load failed');
    }
  };

  const handleExport = () => {
    const encoded = exportSaveString(gameState);
    setSaveString(encoded);
    setStatusMessage(`Exported compressed save string (${encoded.length} chars).`);
  };

  const handleImport = () => {
    if (!saveString.trim()) return;
    try {
      const res = importSaveString(saveString);
      setGameState(res.state);
      setSelectedRealm(res.state.character.realm);
      setSelectedSubRealm(
        res.state.character.realm === 0
          ? res.state.character.mortalRank
          : res.state.character.subRealm,
      );
      setFoundation(res.state.character.foundation);
      setStatusMessage(
        `Imported "${res.state.dynastyName}" (v${res.originalVersion} → v${res.finalVersion}).`,
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Import failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              Phase 1 · Core Math & Persistence Engine
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-50">
              Immortal Dynasty
            </h1>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-300">
              100 Realms · 1,000 Stages
            </span>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-medium text-amber-300">
              Schema v{CURRENT_SCHEMA_VERSION}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-6 lg:grid-cols-3">
        {/* Realm & Stage Inspector */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-100">
                {currentStage.displayName}
              </h2>
              <p className="text-xs text-slate-400">
                {era
                  ? `Era ${era.roman}: ${era.name} · Currency: ${era.currencyName} · Lifespan: ${era.lifespanSpan}`
                  : 'Tier 0: Mortal World · Unbridgeable Martial Chasm'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-wider text-slate-400">Combat Power</p>
              <p className="font-mono text-xl font-bold text-amber-300">
                {formatBigNum(currentStage.combatPower)}
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                Log-Power Index: {logPowerIndex(currentStage.combatPower).toFixed(2)}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="grid gap-4 rounded-lg border border-slate-800/80 bg-slate-950/60 p-4 sm:grid-cols-3">
            <label className="block text-xs text-slate-300">
              <span className="mb-1 flex justify-between font-medium">
                <span>Major Realm</span>
                <span className="font-mono text-amber-300">
                  {selectedRealm === 0 ? 'Tier 0' : `R${selectedRealm}`}
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedRealm}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setSelectedRealm(next);
                  if (next === 0 && selectedSubRealm > 5) setSelectedSubRealm(5);
                }}
                className="w-full accent-amber-400"
              />
            </label>

            <label className="block text-xs text-slate-300">
              <span className="mb-1 flex justify-between font-medium">
                <span>{selectedRealm === 0 ? 'Mortal Rank' : 'Sub-Realm'}</span>
                <span className="font-mono text-amber-300">
                  {selectedRealm === 0
                    ? MORTAL_MARTIAL_RANKS[Math.min(5, selectedSubRealm) - 1]?.name
                    : selectedSubRealm === 10
                      ? 'Great Perfection'
                      : `Layer ${selectedSubRealm}`}
                </span>
              </span>
              <input
                type="range"
                min={1}
                max={selectedRealm === 0 ? 5 : 10}
                value={selectedRealm === 0 ? Math.min(5, selectedSubRealm) : selectedSubRealm}
                onChange={(e) => setSelectedSubRealm(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>

            <label className="block text-xs text-slate-300">
              <span className="mb-1 block font-medium">Foundation Grade</span>
              <select
                value={foundation}
                onChange={(e) => setFoundation(e.target.value as FoundationGradeId)}
                disabled={selectedRealm === 0}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 disabled:opacity-40"
              >
                {Object.values(FOUNDATION_GRADES).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label} ({g.statMultiplier}×)
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Stat Grid */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ['Vitality (HP)', formatBigNum(currentStage.vitality)],
              ['Aether Pool (Qi)', formatBigNum(currentStage.aetherPool)],
              ['Attack (Law Force)', formatBigNum(currentStage.attack)],
              ['Defense (Barrier)', formatBigNum(currentStage.defense)],
              ['Soul Sense', formatBigNum(currentStage.soulSense)],
              [
                'Max Lifespan',
                `${formatBigNum(currentStage.maxLifespanYears)} yrs (${currentStage.lifespanKind})`,
              ],
              ['Aether Required', formatBigNum(currentStage.aetherRequired)],
              ['Breakthrough Base', `${Math.round(currentStage.baseBreakthroughChance * 100)}%`],
              ['Tribulation Power', formatBigNum(currentStage.tribulationIntensity)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-lg border border-slate-800/80 bg-slate-950/50 px-3 py-2.5"
              >
                <p className="text-[11px] text-slate-400">{label}</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-slate-100">{value}</p>
              </div>
            ))}
          </div>

          {(currentStage.qualitativeRite || currentStage.isPlanarBarrier) && (
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              {currentStage.qualitativeRite && (
                <span className="rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-indigo-300">
                  Mid-Era Rite: {currentStage.qualitativeRite}
                </span>
              )}
              {currentStage.isPlanarBarrier && (
                <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300">
                  Planar Ascension Barrier
                </span>
              )}
            </div>
          )}

          {/* Qi Progress & Power Comparator */}
          <div className="mt-5 grid gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
            <div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Aether / Qi Progress</span>
                <span className="font-mono">{(qiProgress * 100).toFixed(1)}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${Math.round(qiProgress * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                Canonical BigNum: {serializeBigNum(currentStage.aetherRequired)}
              </p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">Compare vs.</span>
                <select
                  value={compareRealm}
                  onChange={(e) => setCompareRealm(Number(e.target.value))}
                  className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-slate-200"
                >
                  <option value={0}>Tier 0: Peak Mortal</option>
                  {MAJOR_REALMS.map((r) => (
                    <option key={r.realm} value={r.realm}>
                      R{r.realm}: {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={compareRealm === 0 ? 5 : 10}
                  value={compareSubRealm}
                  onChange={(e) =>
                    setCompareSubRealm(
                      Math.max(1, Math.min(compareRealm === 0 ? 5 : 10, Number(e.target.value) || 1)),
                    )
                  }
                  className="w-12 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-center font-mono text-xs text-slate-200"
                />
              </div>
              <p className="mt-2 font-mono text-xs font-semibold text-amber-300">
                {powerBadge.label}
              </p>
            </div>
          </div>
        </section>

        {/* IndexedDB & Versioned Save Migration Panel */}
        <section className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              IndexedDB Save & Migration
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Versioned schema persistence + compressed portable save strings.
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300">
            <p className="font-medium text-amber-300">{gameState.dynastyName}</p>
            <p className="mt-0.5 text-slate-400">
              Founder: {gameState.character.name} · Seed: <span className="font-mono">{gameState.seed}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleSaveSlot}
              className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              Save to IndexedDB
            </button>
            <button
              type="button"
              onClick={() => void handleLoadSlot('autosave')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700"
            >
              Load Autosave
            </button>
          </div>

          {/* Saved Slots */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Stored Slots ({slots.length})
            </p>
            {slots.length === 0 ? (
              <p className="text-xs text-slate-500">No saves persisted yet.</p>
            ) : (
              slots.map((slot) => (
                <div
                  key={slot.slotKey}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-200">{slot.slotName}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      v{slot.schemaVersion} · R{slot.realm} L{slot.subRealm}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleLoadSlot(slot.slotKey)}
                      className="rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteSaveSlot(slot.slotKey);
                        await refreshSlots();
                      }}
                      className="rounded bg-rose-950/70 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-900/70"
                    >
                      Del
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Portable Save String */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Export String
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="flex-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Import String
              </button>
            </div>
            <textarea
              value={saveString}
              onChange={(e) => setSaveString(e.target.value)}
              rows={3}
              placeholder="IDYN1:... portable compressed save string"
              className="w-full rounded-md border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-300 placeholder:text-slate-600"
            />
          </div>

          <p className="rounded-md border border-slate-800 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-400">
            {statusMessage}
          </p>
        </section>

        {/* 10 Mythic Epochs Strip */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-3">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-300">
            The 10 Mythic Epochs (Realms 1–100)
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {MYTHIC_ERAS.map((e) => {
              const active = selectedRealm >= e.realmStart && selectedRealm <= e.realmEnd;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => {
                    setSelectedRealm(e.realmStart);
                    setSelectedSubRealm(1);
                  }}
                  className={`rounded-lg border p-3 text-left transition ${
                    active
                      ? 'border-amber-400/60 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                  }`}
                >
                  <p className="text-[11px] font-semibold text-amber-400">
                    Era {e.roman} · R{e.realmStart}–{e.realmEnd}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-100">{e.name}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{e.currencyName}</p>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
