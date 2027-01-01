import { useEffect, useMemo, useState } from 'react';
import {
  formatBigNum,
  logPowerIndex,
  parseBigNum,
  relativePowerBadge,
  toNumber,
} from './engine/bignum.ts';
import {
  AWAKENING_PATHWAYS,
  type AwakeningPathwayId,
  type HeirLawId,
  ORIGIN_RELICS,
  STARTING_ORIGINS,
  advancePrologueTime,
  attemptAwakeningPathway,
  designateHeir,
  getOriginDef,
  getRelicDef,
  launchFrontierExpedition,
  resolveMortalCrisis,
  seekMarriageAlliance,
  setHeirLaw,
  sireProgeny,
  trainMortalMartialArts,
} from './engine/mortal.ts';
import {
  type FoundationGradeId,
  FOUNDATION_GRADES,
  MAJOR_REALMS,
  MORTAL_MARTIAL_RANKS,
  getMortalRankStats,
  getStageStats,
} from './engine/realms.ts';
import {
  CURRENT_SCHEMA_VERSION,
  type FounderOriginId,
  type GameState,
  type OriginRelicId,
  type SaveSlotMeta,
  type StorytellerProfile,
  createInitialGameState,
  deleteSaveSlot,
  exportSaveString,
  importSaveString,
  listSaveSlots,
  loadFromIndexedDB,
  saveToIndexedDB,
} from './engine/state.ts';

type ActiveTab = 'prologue' | 'explorer';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('prologue');
  const [showSetup, setShowSetup] = useState<boolean>(true);

  // New Run Setup Form
  const [setupOrigin, setSetupOrigin] = useState<FounderOriginId>('mortal_child');
  const [setupRelic, setSetupRelic] = useState<OriginRelicId>('emerald_dew_vial');
  const [setupStoryteller, setSetupStoryteller] = useState<StorytellerProfile>('balanced');
  const [setupDynasty, setSetupDynasty] = useState<string>('House Valen');
  const [setupFounder, setSetupFounder] = useState<string>('Caelum Valen');
  const [setupSeed, setSetupSeed] = useState<string>('immortal-dynasty-01');
  const [setupHardcore, setSetupHardcore] = useState<boolean>(false);

  // Active GameState
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState({
      seed: 'immortal-dynasty-01',
      dynastyName: 'House Valen',
      founderName: 'Caelum Valen',
      founderOrigin: 'mortal_child',
      originRelic: 'emerald_dew_vial',
    }),
  );

  // Save & Status UI
  const [slots, setSlots] = useState<SaveSlotMeta[]>([]);
  const [saveString, setSaveString] = useState<string>('');
  const [toast, setToast] = useState<string>('Phase 2 Ready — Schema v' + CURRENT_SCHEMA_VERSION);

  // Phase 1 Realm Explorer state
  const [exploreRealm, setExploreRealm] = useState<number>(1);
  const [exploreSub, setExploreSub] = useState<number>(1);
  const [exploreFoundation, setExploreFoundation] = useState<FoundationGradeId>('mortal');

  const refreshSlots = async () => {
    try {
      setSlots(await listSaveSlots());
    } catch {
      // ignore in restricted environments
    }
  };

  useEffect(() => {
    void refreshSlots();
  }, []);

  const currentStage = useMemo(() => {
    const c = gameState.character;
    return c.realm === 0
      ? getMortalRankStats(Math.max(1, c.mortalRank))
      : getStageStats(c.realm, Math.max(1, c.subRealm), c.foundation);
  }, [gameState.character]);

  const lifespanMaxNum = useMemo(
    () => toNumber(parseBigNum(gameState.character.maxLifespanYears)),
    [gameState.character.maxLifespanYears],
  );
  const lifespanPct = Math.min(100, Math.max(0, (gameState.character.ageYears / Math.max(1, lifespanMaxNum)) * 100));
  const lifespanRemainingPct = 100 - lifespanPct;

  const livingSpouse = useMemo(
    () => gameState.family.find((m) => m.relation === 'spouse' && m.alive) ?? null,
    [gameState.family],
  );
  const children = useMemo(
    () => gameState.family.filter((m) => m.relation === 'child'),
    [gameState.family],
  );

  const explorerStage = useMemo(
    () =>
      exploreRealm === 0
        ? getMortalRankStats(Math.min(5, exploreSub))
        : getStageStats(exploreRealm, exploreSub, exploreFoundation),
    [exploreRealm, exploreSub, exploreFoundation],
  );

  const chasmBadge = useMemo(
    () =>
      relativePowerBadge(
        getMortalRankStats(5).combatPower,
        getStageStats(1, 1).combatPower,
        0,
        1,
      ),
    [],
  );

  const startNewRun = () => {
    const fresh = createInitialGameState({
      seed: setupSeed,
      dynastyName: setupDynasty,
      founderName: setupFounder,
      founderOrigin: setupOrigin,
      originRelic: setupRelic,
      storyteller: setupStoryteller,
      hardcoreSolo: setupHardcore,
    });
    setGameState(fresh);
    setShowSetup(false);
    setToast(`Started ${fresh.dynastyName} (${getOriginDef(setupOrigin).name}).`);
  };

  const handleAwakening = (pathway: AwakeningPathwayId) => {
    const res = attemptAwakeningPathway(gameState, pathway);
    setGameState(res.state);
    setToast(res.reason);
  };

  const handleSave = async () => {
    try {
      const meta = await saveToIndexedDB(gameState, 'autosave');
      setToast(`Saved "${meta.slotName}" to IndexedDB (v${meta.schemaVersion}, Year ${meta.worldYear}).`);
      await refreshSlots();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleLoad = async (slotKey: string) => {
    try {
      const res = await loadFromIndexedDB(slotKey);
      if (!res) {
        setToast(`No save in slot "${slotKey}".`);
        return;
      }
      setGameState(res.state);
      setShowSetup(false);
      setToast(
        res.migrated
          ? `Loaded & migrated "${slotKey}" (v${res.originalVersion} → v${res.finalVersion}).`
          : `Loaded "${slotKey}" (Year ${res.state.worldYear}).`,
      );
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Load failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-800/80 bg-slate-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-400">
                Immortal Dynasty · Phase 2
              </p>
              <h1 className="text-lg font-bold tracking-tight text-slate-50">
                {gameState.dynastyName}
                <span className="ml-2 font-mono text-xs font-normal text-slate-400">
                  Gen {gameState.generation} · Year {gameState.worldYear}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('prologue')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                activeTab === 'prologue'
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              Mortal Prologue
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('explorer')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                activeTab === 'explorer'
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              1,000-Stage Explorer
            </button>
            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 hover:bg-slate-800"
            >
              New Dynasty
            </button>
          </div>
        </div>
      </header>

      {/* Run Setup View */}
      {showSetup ? (
        <main className="mx-auto max-w-5xl px-5 py-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-50">Found a New Immortal Dynasty</h2>
                <p className="text-xs text-slate-400">
                  Choose your Starting Life Origin, Fated Origin Relic, and World-Will Storyteller.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSetup(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                Resume Current Run
              </button>
            </div>

            {/* Identity Inputs */}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs">
                <span className="mb-1 block text-slate-400">Dynasty Name</span>
                <input
                  value={setupDynasty}
                  onChange={(e) => setSetupDynasty(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block text-slate-400">Founder Name</span>
                <input
                  value={setupFounder}
                  onChange={(e) => setSetupFounder(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </label>
              <label className="block text-xs">
                <span className="mb-1 block text-slate-400">Deterministic World Seed</span>
                <input
                  value={setupSeed}
                  onChange={(e) => setSetupSeed(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                />
              </label>
            </div>

            {/* 5 Starting Origins */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                1. Starting Life Origin
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {STARTING_ORIGINS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setSetupOrigin(o.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      setupOrigin === o.id
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-100">{o.name}</span>
                      <span className="font-mono text-[11px] text-amber-300">
                        {o.startsAscendant ? `Realm ${o.startingRealm}` : `Mortal R${o.startingMortalRank}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{o.subtitle}</p>
                    <p className="mt-1.5 text-xs text-slate-300">{o.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 6 Origin Relics */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                2. Founder Origin Relic ("Fated Boon")
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {ORIGIN_RELICS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSetupRelic(r.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      setupRelic === r.id
                        ? 'border-amber-400 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-100">{r.name}</span>
                      <span className="text-[11px] text-indigo-300">{r.aspect}</span>
                    </div>
                    <p className="mt-1 text-xs text-emerald-300/90">+ {r.boon}</p>
                    <p className="mt-0.5 text-[11px] text-rose-300/80">- {r.drawback}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Storyteller & Hardcore */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-400">World-Will Storyteller:</span>
                {(['balanced', 'ruthless', 'chaotic'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSetupStoryteller(s)}
                    className={`rounded-md border px-2.5 py-1 capitalize ${
                      setupStoryteller === s
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={setupHardcore}
                  onChange={(e) => setSetupHardcore(e.target.checked)}
                  className="accent-rose-500"
                />
                Hardcore Solo-Founder (Death = Immediate Game Over)
              </label>

              <button
                type="button"
                onClick={startNewRun}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Begin Chronicle
              </button>
            </div>
          </div>
        </main>
      ) : activeTab === 'explorer' ? (
        /* Phase 1 1,000-Stage Explorer */
        <main className="mx-auto max-w-5xl px-5 py-6">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-100">{explorerStage.displayName}</h2>
                <p className="text-xs text-slate-400">
                  Mortal Chasm Check (Peak Mortal vs. Realm 1 L1):{' '}
                  <span className="font-mono text-rose-300">{chasmBadge.label}</span>
                </p>
              </div>
              <div className="text-right font-mono">
                <p className="text-xl font-bold text-amber-300">
                  BP {formatBigNum(explorerStage.combatPower)}
                </p>
                <p className="text-[11px] text-slate-400">
                  Log-Power: {logPowerIndex(explorerStage.combatPower).toFixed(2)}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-slate-300">
                Major Realm: {exploreRealm === 0 ? 'Tier 0' : `R${exploreRealm}`}
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={exploreRealm}
                  onChange={(e) => setExploreRealm(Number(e.target.value))}
                  className="mt-1 w-full accent-amber-400"
                />
              </label>
              <label className="text-xs text-slate-300">
                Sub-Realm: {exploreSub}
                <input
                  type="range"
                  min={1}
                  max={exploreRealm === 0 ? 5 : 10}
                  value={Math.min(exploreRealm === 0 ? 5 : 10, exploreSub)}
                  onChange={(e) => setExploreSub(Number(e.target.value))}
                  className="mt-1 w-full accent-amber-400"
                />
              </label>
              <label className="text-xs text-slate-300">
                Foundation
                <select
                  value={exploreFoundation}
                  onChange={(e) => setExploreFoundation(e.target.value as FoundationGradeId)}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs"
                >
                  {Object.values(FOUNDATION_GRADES).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label} ({g.statMultiplier}×)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <p className="text-slate-400">Vitality</p>
                <p className="font-mono text-sm font-semibold">{formatBigNum(explorerStage.vitality)}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <p className="text-slate-400">Aether Pool</p>
                <p className="font-mono text-sm font-semibold">{formatBigNum(explorerStage.aetherPool)}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <p className="text-slate-400">Max Lifespan</p>
                <p className="font-mono text-sm font-semibold">{formatBigNum(explorerStage.maxLifespanYears)} yrs</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                <p className="text-slate-400">Realm Count</p>
                <p className="font-mono text-sm font-semibold">{MAJOR_REALMS.length} × 10 = 1,000</p>
              </div>
            </div>
          </div>
        </main>
      ) : gameState.gameOver && gameState.epitaph ? (
        /* Dynasty Epitaph / Game Over Screen */
        <main className="mx-auto max-w-2xl px-5 py-12">
          <div className="rounded-2xl border border-rose-500/40 bg-slate-900/90 p-8 text-center space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-rose-400">
              Dynasty Epitaph · Bloodline Extinguished
            </p>
            <h2 className="text-3xl font-bold text-slate-50">{gameState.epitaph.dynastyName}</h2>
            <p className="text-sm text-slate-300">{gameState.epitaph.causeOfFall}</p>
            <p className="text-xs text-slate-400">{gameState.epitaph.epitaphSummary}</p>

            <div className="grid grid-cols-2 gap-3 text-left text-xs sm:grid-cols-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <p className="text-slate-400">Years Survived</p>
                <p className="font-mono text-base font-bold text-amber-300">{gameState.epitaph.yearsSurvived}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <p className="text-slate-400">Generations</p>
                <p className="font-mono text-base font-bold text-amber-300">{gameState.epitaph.generations}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <p className="text-slate-400">Ancestors</p>
                <p className="font-mono text-base font-bold text-slate-100">{gameState.epitaph.ancestorsCount}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <p className="text-slate-400">Relic</p>
                <p className="text-xs font-semibold text-indigo-300">{getRelicDef(gameState.epitaph.relic).name}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSetup(true)}
              className="rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              Found a New Dynasty
            </button>
          </div>
        </main>
      ) : (
        /* 3-Pane Playable Mortal Prologue */
        <main className="mx-auto grid max-w-7xl gap-5 px-5 py-5 lg:grid-cols-12">
          {/* LEFT PANE: Active Character & 5 Awakening Pathways */}
          <section className="space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-50">{gameState.character.name}</h2>
                  <p className="text-xs text-amber-300">{currentStage.displayName}</p>
                </div>
                <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200">
                  BP {formatBigNum(currentStage.combatPower)}
                </span>
              </div>

              {/* Live Lifespan Clock */}
              <div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">Lifespan Clock</span>
                  <span
                    className={`font-mono font-semibold ${
                      lifespanRemainingPct < 15 ? 'text-rose-400' : 'text-slate-200'
                    }`}
                  >
                    {gameState.character.ageYears.toFixed(1)} / {formatBigNum(currentStage.maxLifespanYears)} yrs
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all ${
                      lifespanRemainingPct < 15 ? 'bg-rose-500' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${lifespanPct}%` }}
                  />
                </div>
              </div>

              {/* Core Stats Strip */}
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                  <p className="text-[11px] text-slate-400">Gold</p>
                  <p className="font-mono font-semibold text-amber-300">{gameState.mortalWorld.gold}</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                  <p className="text-[11px] text-slate-400">Prestige</p>
                  <p className="font-mono font-semibold text-slate-100">{gameState.mortalWorld.mortalPrestige}</p>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                  <p className="text-[11px] text-slate-400">Will-Heart</p>
                  <p className="font-mono font-semibold text-indigo-300">{gameState.character.willHeart}/100</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="rounded border border-slate-800 bg-slate-950 px-2 py-0.5 text-slate-300">
                  Root: <strong className="text-amber-300">{gameState.mortalWorld.rootQuality}</strong>
                </span>
                <span className="rounded border border-slate-800 bg-slate-950 px-2 py-0.5 text-emerald-300">
                  Merit: {gameState.character.heavenlyMerit}
                </span>
                <span className="rounded border border-slate-800 bg-slate-950 px-2 py-0.5 text-rose-300">
                  Blood Karma: {gameState.character.bloodKarma}
                </span>
              </div>

              {/* Tier-0 Martial Progress & Destiny Pity */}
              {gameState.character.realm === 0 && (
                <div className="space-y-2 border-t border-slate-800 pt-3">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>
                        Martial Mastery ({MORTAL_MARTIAL_RANKS[gameState.character.mortalRank - 1]?.name})
                      </span>
                      <span className="font-mono">{gameState.mortalWorld.martialProgress}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-sky-400"
                        style={{ width: `${gameState.mortalWorld.martialProgress}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-400">
                      <span>Aether Resonance (Destiny Pity)</span>
                      <span className="font-mono text-amber-300">
                        {gameState.mortalWorld.aetherResonance}%
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${gameState.mortalWorld.aetherResonance}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 5 Mortal-to-Immortal Awakening Pathways */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  5 Pathways Across the Chasm
                </h3>
                {gameState.character.realm > 0 && (
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                    Ascendant!
                  </span>
                )}
              </div>

              {AWAKENING_PATHWAYS.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-100">{p.shortLabel}</span>
                    <button
                      type="button"
                      disabled={gameState.character.realm > 0}
                      onClick={() => handleAwakening(p.id)}
                      className="rounded bg-amber-500/90 px-2 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-35"
                    >
                      Attempt
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{p.requirementsText}</p>
                </div>
              ))}
            </div>
          </section>

          {/* CENTER PANE: Time Controls, Mortal Actions, Active Crisis & Chronicle */}
          <section className="space-y-4 lg:col-span-5">
            {/* Time & Actions */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Prologue Clock
                </span>
                <div className="flex gap-1.5">
                  {[
                    ['+3m', 0.25],
                    ['+1y', 1],
                    ['+5y', 5],
                  ].map(([label, yrs]) => (
                    <button
                      key={label as string}
                      type="button"
                      disabled={Boolean(gameState.mortalWorld.activeCrisis)}
                      onClick={() => setGameState((s) => advancePrologueTime(s, yrs as number))}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300 hover:bg-slate-700 disabled:opacity-40"
                    >
                      {label as string}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  disabled={gameState.character.realm > 0 || Boolean(gameState.mortalWorld.activeCrisis)}
                  onClick={() => setGameState((s) => trainMortalMartialArts(s))}
                  className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 font-semibold text-sky-200 hover:bg-sky-500/20 disabled:opacity-40"
                >
                  Train Martial Arts (+6m)
                </button>
                <button
                  type="button"
                  disabled={Boolean(gameState.mortalWorld.activeCrisis)}
                  onClick={() => setGameState((s) => launchFrontierExpedition(s))}
                  className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
                >
                  Frontier Expedition (+1y)
                </button>
                <button
                  type="button"
                  disabled={Boolean(livingSpouse) || gameState.mortalWorld.gold < 25}
                  onClick={() => setGameState((s) => seekMarriageAlliance(s, false))}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  Mortal Marriage (25g)
                </button>
                <button
                  type="button"
                  disabled={Boolean(livingSpouse) || gameState.mortalWorld.gold < 120}
                  onClick={() => setGameState((s) => seekMarriageAlliance(s, true))}
                  className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 font-medium text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-40"
                >
                  Arcane House Match (120g)
                </button>
              </div>

              {livingSpouse && (
                <button
                  type="button"
                  onClick={() => setGameState((s) => sireProgeny(s))}
                  className="w-full rounded-lg bg-emerald-500/90 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  Raise Progeny with {livingSpouse.name}
                </button>
              )}
            </div>

            {/* Active Mortal Crisis */}
            {gameState.mortalWorld.activeCrisis && (
              <div className="rounded-xl border border-rose-500/50 bg-rose-950/30 p-4 space-y-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-400">
                    Mortal World Crisis · Year {gameState.mortalWorld.activeCrisis.year}
                  </p>
                  <h3 className="text-base font-bold text-slate-50">
                    {gameState.mortalWorld.activeCrisis.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {gameState.mortalWorld.activeCrisis.description}
                  </p>
                </div>
                <div className="grid gap-2">
                  {gameState.mortalWorld.activeCrisis.choices.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setGameState((s) => resolveMortalCrisis(s, ch.id))}
                      className="rounded-lg border border-rose-500/40 bg-slate-950/80 px-3 py-2 text-left text-xs hover:bg-rose-950/50"
                    >
                      <p className="font-semibold text-slate-100">{ch.label}</p>
                      <p className="text-[11px] text-slate-400">{ch.hint}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chronicle Feed */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Dynasty Chronicle ({gameState.chronicle.length})
                </h3>
                <span className="text-[11px] text-amber-300">{toast}</span>
              </div>
              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {[...gameState.chronicle].reverse().map((entry, idx) => (
                  <div
                    key={`${entry.year}-${idx}`}
                    className="rounded-md border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5"
                  >
                    <span className="mr-2 font-mono text-[11px] text-slate-500">Y{entry.year}</span>
                    <span
                      className={
                        entry.category === 'breakthrough'
                          ? 'text-amber-300'
                          : entry.category === 'dynasty'
                            ? 'text-emerald-300'
                            : entry.category === 'war'
                              ? 'text-rose-300'
                              : 'text-slate-300'
                      }
                    >
                      {entry.text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* RIGHT PANE: Strict Heir Succession, Ancestors & IndexedDB */}
          <section className="space-y-4 lg:col-span-3">
            {/* Strict Heir Rule */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Strict Heir Succession
                </h3>
                <select
                  value={gameState.heirLaw}
                  onChange={(e) => setGameState((s) => setHeirLaw(s, e.target.value as HeirLawId))}
                  className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] text-slate-200"
                >
                  <option value="eldest">Eldest Child</option>
                  <option value="highest_talent">Highest Talent</option>
                  <option value="chosen">Chosen Heir</option>
                </select>
              </div>

              {livingSpouse && (
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-xs">
                  <p className="text-[11px] text-slate-400">Spouse</p>
                  <p className="font-semibold text-slate-100">{livingSpouse.name}</p>
                  <p className="text-[11px] text-slate-400">
                    Age {Math.floor(livingSpouse.ageYears)} · Root: {livingSpouse.rootQuality}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] text-slate-400">Progeny ({children.length})</p>
                {children.length === 0 ? (
                  <p className="text-xs text-rose-300/80">
                    No living Heir! If you perish now, the dynasty falls into Game Over.
                  </p>
                ) : (
                  children.map((c) => {
                    const isHeir = gameState.character.designatedHeirId === c.id;
                    return (
                      <div
                        key={c.id}
                        className={`rounded-lg border px-2.5 py-2 text-xs ${
                          !c.alive
                            ? 'border-slate-800/50 bg-slate-950/30 opacity-50'
                            : isHeir
                              ? 'border-amber-400/60 bg-amber-500/10'
                              : 'border-slate-800 bg-slate-950/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-slate-100">{c.name}</span>
                          {c.alive && !isHeir && (
                            <button
                              type="button"
                              onClick={() => setGameState((s) => designateHeir(s, c.id))}
                              className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-slate-700"
                            >
                              Set Heir
                            </button>
                          )}
                          {isHeir && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              HEIR
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          {c.alive
                            ? `Age ${Math.floor(c.ageYears)} · Talent ${c.talentScore} · Root: ${c.rootQuality}`
                            : `Deceased (${c.causeOfDeath})`}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Hall of Ancestors */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Hall of Ancestors ({gameState.ancestors.length})
              </h3>
              {gameState.ancestors.length === 0 ? (
                <p className="text-xs text-slate-500">No fallen rulers enshrined yet.</p>
              ) : (
                gameState.ancestors.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                  >
                    <p className="font-semibold text-slate-200">
                      Gen {a.generation} · {a.name}
                    </p>
                    <p className="text-slate-400">{a.title}</p>
                    <p className="text-slate-500">{a.causeOfDeath}</p>
                  </div>
                ))
              )}
            </div>

            {/* IndexedDB Save Controls */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                IndexedDB Save (v{CURRENT_SCHEMA_VERSION})
              </h3>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="rounded-lg bg-amber-500 px-2.5 py-1.5 font-semibold text-slate-950 hover:bg-amber-400"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => void handleLoad('autosave')}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-semibold text-slate-100 hover:bg-slate-700"
                >
                  Load
                </button>
              </div>
              {slots.length > 0 && (
                <div className="space-y-1 text-[11px]">
                  {slots.map((slot) => (
                    <div
                      key={slot.slotKey}
                      className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/60 px-2 py-1"
                    >
                      <span className="truncate text-slate-300">
                        {slot.dynastyName} (Y{slot.worldYear})
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteSaveSlot(slot.slotKey);
                          await refreshSlots();
                        }}
                        className="text-rose-400 hover:underline"
                      >
                        Del
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSaveString(exportSaveString(gameState))}
                  className="flex-1 rounded border border-slate-700 bg-slate-800 py-1 text-slate-200"
                >
                  Export
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const res = importSaveString(saveString);
                      setGameState(res.state);
                      setToast(`Imported ${res.state.dynastyName} (v${res.finalVersion}).`);
                    } catch (err) {
                      setToast(err instanceof Error ? err.message : 'Import failed');
                    }
                  }}
                  className="flex-1 rounded border border-slate-700 bg-slate-800 py-1 text-slate-200"
                >
                  Import
                </button>
              </div>
              <textarea
                value={saveString}
                onChange={(e) => setSaveString(e.target.value)}
                rows={2}
                placeholder="IDYN1:..."
                className="w-full rounded border border-slate-800 bg-slate-950 p-1.5 font-mono text-[10px] text-slate-300"
              />
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
