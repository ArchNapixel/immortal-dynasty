import { useEffect, useMemo, useState } from 'react';
import {
  formatBigNum,
  logPowerIndex,
  parseBigNum,
  progressRatio,
  relativePowerBadge,
  toNumber,
} from './engine/bignum.ts';
import {
  REGENT_PRESETS,
  type RegentPresetId,
  executeCalendarLeap,
  getEraLeapButtons,
  setRegentPreset,
} from './engine/calendar.ts';
import {
  AWAKENING_PATHWAYS,
  type ActiveFocusId,
  type AwakeningPathwayId,
  type HeirLawId,
  ORIGIN_RELICS,
  STARTING_ORIGINS,
  attemptAwakeningPathway,
  designateHeir,
  getOriginDef,
  getRelicDef,
  launchFrontierExpedition,
  performLifeActivity,
  resolveLifeEventPopup,
  resolveMonsterHuntOutcome,
  resolveMortalCrisis,
  seekMarriageAlliance,
  setActiveFocus,
  setHeirLaw,
  sireProgeny,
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
import {
  type LifespanGambitId,
  type TribulationTacticId,
  attemptBreakthrough,
  isLifespanCritical,
  meditateWillHeart,
  purgeAffliction,
  triggerLifespanGambit,
} from './engine/will.ts';
import { CosmicEndgame } from './ui/CosmicEndgame.tsx';
import { CraftingHall } from './ui/CraftingHall.tsx';
import { DiplomacyCourt } from './ui/DiplomacyCourt.tsx';
import { DuelArena } from './ui/DuelArena.tsx';
import { DynastyHall } from './ui/DynastyHall.tsx';
import { WarRoom } from './ui/WarRoom.tsx';
import { WorldExplorer } from './ui/WorldExplorer.tsx';

type ActiveTab =
  | 'chronicle'
  | 'duel'
  | 'war'
  | 'crafting'
  | 'dynasty'
  | 'world'
  | 'diplomacy'
  | 'cosmic'
  | 'codex';

interface NavTabSpec {
  readonly id: ActiveTab;
  readonly label: string;
  readonly icon: string;
  readonly minEra: number;
  readonly unlockHint: string;
}

const NAV_TABS: readonly NavTabSpec[] = [
  { id: 'chronicle', label: 'Chronicle', icon: '📜', minEra: 0, unlockHint: 'Always available' },
  { id: 'duel', label: 'Duel Arena', icon: '⚔️', minEra: 0, unlockHint: 'Always available' },
  { id: 'world', label: 'World Map', icon: '🧭', minEra: 0, unlockHint: 'Always available' },
  { id: 'war', label: 'Citadel & War', icon: '🏰', minEra: 1, unlockHint: 'Unlocks at Realm 1 (Era I)' },
  { id: 'crafting', label: 'Alchemy & Forge', icon: '⚗️', minEra: 1, unlockHint: 'Unlocks at Realm 1 (Era I)' },
  { id: 'dynasty', label: 'Clan & Lineage', icon: '👑', minEra: 2, unlockHint: 'Unlocks at Realm 11 (Era II)' },
  { id: 'diplomacy', label: 'Diplomacy', icon: '⚖️', minEra: 2, unlockHint: 'Unlocks at Realm 11 (Era II)' },
  { id: 'cosmic', label: 'Cosmic Ascension', icon: '✦', minEra: 3, unlockHint: 'Unlocks at Realm 21 (Era III)' },
  { id: 'codex', label: 'Realm Codex', icon: '📖', minEra: 0, unlockHint: 'Reference Codex' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('chronicle');
  const [showTitle, setShowTitle] = useState<boolean>(true);
  const [setupStep, setSetupStep] = useState<1 | 2 | 3>(1);
  const [mobileChroniclePane, setMobileChroniclePane] = useState<'actions' | 'chronicle' | 'ascend' | 'lineage'>('actions');
  const [showSaveModal, setShowSaveModal] = useState<boolean>(false);
  const [showMobileDrawer, setShowMobileDrawer] = useState<boolean>(false);
  const [sandboxAllTabs, setSandboxAllTabs] = useState<boolean>(false);
  const [activeHuntEnemy, setActiveHuntEnemy] = useState<string | null>(null);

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

  // Phase 3 Breakthrough options
  const [targetFoundation, setTargetFoundation] = useState<FoundationGradeId>('earth');
  const [tribulationTactic, setTribulationTactic] = useState<TribulationTacticId>('body_tank');

  // Save & Status UI
  const [slots, setSlots] = useState<SaveSlotMeta[]>([]);
  const [saveString, setSaveString] = useState<string>('');
  const [toast, setToast] = useState<string>('');

  // Realm Codex state
  const [exploreRealm, setExploreRealm] = useState<number>(1);
  const [exploreSub, setExploreSub] = useState<number>(1);
  const [exploreFoundation, setExploreFoundation] = useState<FoundationGradeId>('mortal');

  const refreshSlots = async () => {
    try {
      setSlots(await listSaveSlots());
    } catch {
      // ignore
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
  const lifespanPct = Math.min(
    100,
    Math.max(0, (gameState.character.ageYears / Math.max(1, lifespanMaxNum)) * 100),
  );
  const lifespanCritical = useMemo(() => isLifespanCritical(gameState), [gameState]);

  const aetherProgress = useMemo(
    () =>
      gameState.character.realm > 0
        ? progressRatio(parseBigNum(gameState.character.currentAether), currentStage.aetherRequired)
        : 0,
    [gameState.character.realm, gameState.character.currentAether, currentStage.aetherRequired],
  );

  const isChild = gameState.character.realm === 0 && Math.floor(gameState.character.ageYears) < 13;
  const eraLeapButtons = useMemo(() => {
    if (isChild) {
      return [{ id: '1y', label: '+1 Year (Age Up)', years: 1 }];
    }
    return getEraLeapButtons(gameState.era);
  }, [gameState.era, isChild]);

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
    setActiveTab('chronicle');
    setShowTitle(false);
    setToast(`The chronicle of ${fresh.dynastyName} begins.`);
  };

  const handleCalendarLeap = (years: number) => {
    const res = executeCalendarLeap(gameState, years);
    setGameState(res.state);
    setToast(
      res.interruptedByCrisis
        ? `Crisis halted your leap after +${res.appliedYears.toFixed(1)} years.`
        : `Advanced +${res.appliedYears >= 1 ? res.appliedYears.toFixed(0) + ' years' : Math.round(res.appliedYears * 365) + ' days'}.`,
    );
  };

  const handleAwakening = (pathway: AwakeningPathwayId) => {
    const res = attemptAwakeningPathway(gameState, pathway);
    setGameState(res.state);
    setToast(res.reason);
  };

  const handleBreakthrough = () => {
    const res = attemptBreakthrough(gameState, {
      targetFoundation,
      tactic: tribulationTactic,
    });
    setGameState(res.state);
    setToast(`${res.message} (${Math.round(res.chanceUsed * 100)}% odds)`);
  };

  const handleGambit = (gambit: LifespanGambitId) => {
    const res = triggerLifespanGambit(gameState, gambit);
    setGameState(res.state);
    setToast(res.message);
  };

  const handleSave = async () => {
    try {
      const meta = await saveToIndexedDB(gameState, 'autosave');
      setToast(`Chronicle sealed in vault (Year ${meta.worldYear}).`);
      await refreshSlots();
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Save failed');
    }
  };

  const handleLoad = async (slotKey: string) => {
    try {
      const res = await loadFromIndexedDB(slotKey);
      if (!res) {
        setToast(`No saved chronicle in "${slotKey}".`);
        return;
      }
      setGameState(res.state);
      setShowTitle(false);
      setShowSaveModal(false);
      setToast(`Restored ${res.state.dynastyName} (Year ${res.state.worldYear}).`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Load failed');
    }
  };

  // =========================================================================
  // 1. ILLUSTRATED TITLE & BLOODLINE CREATION SCREEN (NO DEV CHROME!)
  // =========================================================================
  if (showTitle) {
    return (
      <div className="min-h-screen bg-[#09080c] text-[#ece4d4]">
        {/* Sweeping Hero Illustration */}
        <div className="relative h-56 sm:h-80 w-full overflow-hidden border-b border-amber-500/25">
          <img
            src="/art/title-banner.jpg"
            alt="Immortal Dynasty Citadel"
            className="h-full w-full object-cover object-center animate-scene-pan"
          />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {[12, 26, 41, 58, 73, 86].map((leftPct, i) => (
              <span
                key={leftPct}
                className="animate-ember absolute bottom-2 h-1.5 w-1.5 rounded-full bg-amber-300/80 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                style={{ left: `${leftPct}%`, animationDelay: `${i * 0.85}s`, animationDuration: `${4.8 + (i % 3)}s` }}
              />
            ))}
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#09080c] via-[#09080c]/55 to-[#09080c]/20" />
          <div className="absolute inset-0 flex flex-col items-center justify-end pb-7 px-5 text-center">
            <p className="font-display text-xs tracking-[0.38em] uppercase text-amber-400/90 drop-shadow">
              Chronicle of Bloodlines · 100 Realms · Zero Plot Armor
            </p>
            <h1 className="mt-1.5 font-display text-4xl sm:text-5xl font-bold tracking-[0.1em] text-amber-100 drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)]">
              IMMORTAL DYNASTY
            </h1>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              {slots.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleLoad(slots[0]!.slotKey)}
                  className="btn-gilded rounded-lg px-5 py-2 font-display text-xs font-bold tracking-wider uppercase"
                >
                  Continue {slots[0]!.dynastyName} (Year {slots[0]!.worldYear})
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowTitle(false)}
                className="btn-stone rounded-lg px-4 py-2 font-display text-xs tracking-wider uppercase"
              >
                Enter Current Chronicle
              </button>
            </div>
          </div>
        </div>

        {/* Bloodline Creation 3-Step Wizard (Zero-Scroll Mobile Friendly) */}
        <main className="mx-auto max-w-4xl px-3.5 sm:px-5 py-4 sm:py-6">
          <div className="game-panel animate-enter rounded-2xl p-4 sm:p-6 space-y-4">
            {/* Stepper Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 pb-3">
              <div>
                <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-amber-100">
                  {setupStep === 1
                    ? 'I. Choose Starting Origin'
                    : setupStep === 2
                      ? 'II. Choose Fated Relic'
                      : 'III. Name & World-Will'}
                </h2>
                <p className="text-[11px] text-[#a99f8c]">Step {setupStep} of 3</p>
              </div>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3] as const).map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setSetupStep(step)}
                    className={`h-7 w-7 rounded-full font-display text-xs font-bold transition ${
                      setupStep === step
                        ? 'btn-gilded'
                        : 'btn-stone text-[#a99f8c]'
                    }`}
                  >
                    {step}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 1: Starting Life Origins */}
            {setupStep === 1 && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 animate-enter">
                {STARTING_ORIGINS.map((o) => {
                  const active = setupOrigin === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setSetupOrigin(o.id)}
                      className={`rounded-xl p-3 text-left transition ${
                        active
                          ? 'border border-amber-400/80 bg-amber-500/12 shadow-[0_0_20px_rgba(212,170,92,0.16)]'
                          : 'game-inset hover:border-amber-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs sm:text-sm font-bold text-amber-100">
                          {o.name}
                        </span>
                        <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono-game text-[10px] text-amber-300">
                          {o.startsAscendant ? `R${o.startingRealm}` : `Mortal R${o.startingMortalRank}`}
                        </span>
                      </div>
                      <p className="mt-1 font-prose text-xs sm:text-sm leading-snug text-[#cbc1af] line-clamp-2">
                        {o.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 2: Founder Origin Relics */}
            {setupStep === 2 && (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 animate-enter">
                {ORIGIN_RELICS.map((r) => {
                  const active = setupRelic === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSetupRelic(r.id)}
                      className={`rounded-xl p-3 text-left transition ${
                        active
                          ? 'border border-amber-400/80 bg-amber-500/12 shadow-[0_0_20px_rgba(212,170,92,0.16)]'
                          : 'game-inset hover:border-amber-500/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs sm:text-sm font-bold text-amber-100">
                          {r.name}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-indigo-300">
                          {r.aspect}
                        </span>
                      </div>
                      <p className="mt-1 font-prose text-xs sm:text-sm text-emerald-300/90">+ {r.boon}</p>
                      <p className="mt-0.5 font-prose text-[11px] text-rose-300/80">− {r.drawback}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Step 3: Name, Seed & World-Will */}
            {setupStep === 3 && (
              <div className="space-y-4 animate-enter">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="font-display text-[10px] uppercase tracking-widest text-amber-400/90">
                      House Name
                    </span>
                    <input
                      value={setupDynasty}
                      onChange={(e) => setSetupDynasty(e.target.value)}
                      className="game-inset mt-1 w-full rounded-lg px-3 py-2 font-prose text-base text-amber-50 focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-display text-[10px] uppercase tracking-widest text-amber-400/90">
                      Founder Name
                    </span>
                    <input
                      value={setupFounder}
                      onChange={(e) => setSetupFounder(e.target.value)}
                      className="game-inset mt-1 w-full rounded-lg px-3 py-2 font-prose text-base text-amber-50 focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-display text-[10px] uppercase tracking-widest text-amber-400/90">
                      World Seed
                    </span>
                    <input
                      value={setupSeed}
                      onChange={(e) => setSetupSeed(e.target.value)}
                      className="game-inset mt-1 w-full rounded-lg px-3 py-2 font-mono-game text-xs text-amber-100 focus:border-amber-400/60 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-display uppercase tracking-wider text-amber-400/80">
                      World-Will:
                    </span>
                    {(['balanced', 'ruthless', 'chaotic'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSetupStoryteller(s)}
                        className={`rounded-md px-3 py-1.5 font-display text-[11px] uppercase tracking-wider transition ${
                          setupStoryteller === s
                            ? 'btn-gilded font-bold'
                            : 'btn-stone text-[#c7bda9]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-2 font-prose text-sm text-[#cfc5b4] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={setupHardcore}
                      onChange={(e) => setSetupHardcore(e.target.checked)}
                      className="accent-rose-500"
                    />
                    Hardcore Solo-Founder
                  </label>
                </div>
              </div>
            )}

            {/* Wizard Footer Navigation */}
            <div className="flex items-center justify-between gap-3 border-t border-amber-500/20 pt-3">
              <button
                type="button"
                disabled={setupStep === 1}
                onClick={() => setSetupStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
                className="btn-stone min-h-[42px] rounded-lg px-4 font-display text-xs uppercase tracking-wider disabled:opacity-35"
              >
                ← Back
              </button>
              <span className="hidden sm:inline text-xs text-[#a99f8c]">
                {getOriginDef(setupOrigin).name} · {getRelicDef(setupRelic).name}
              </span>
              {setupStep < 3 ? (
                <button
                  type="button"
                  onClick={() => setSetupStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : 3))}
                  className="btn-gilded min-h-[42px] rounded-lg px-5 font-display text-xs font-bold uppercase tracking-wider"
                >
                  Next →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startNewRun}
                  className="btn-gilded min-h-[42px] rounded-lg px-6 font-display text-xs font-bold uppercase tracking-wider"
                >
                  Begin Chronicle ✦
                </button>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // 2. DYNASTY EPITAPH / GAME OVER SCREEN
  // =========================================================================
  if (gameState.gameOver && gameState.epitaph) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09080c] p-6">
        <div className="game-panel-crimson max-w-2xl w-full rounded-2xl p-8 text-center space-y-6">
          <p className="font-display text-xs uppercase tracking-[0.35em] text-rose-400">
            Dynasty Epitaph · The Flame Has Fallen
          </p>
          <h2 className="font-display text-4xl font-bold text-amber-100">
            {gameState.epitaph.dynastyName}
          </h2>
          <div className="gold-divider" />
          <p className="font-prose text-lg text-rose-200">{gameState.epitaph.causeOfFall}</p>
          <p className="font-prose text-base text-[#bfb5a3]">{gameState.epitaph.epitaphSummary}</p>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-left">
            <div className="game-inset rounded-lg p-3">
              <p className="text-[10px] uppercase tracking-wider text-amber-400/70">Years</p>
              <p className="font-mono-game text-lg font-bold text-amber-200">
                {gameState.epitaph.yearsSurvived}
              </p>
            </div>
            <div className="game-inset rounded-lg p-3">
              <p className="text-[10px] uppercase tracking-wider text-amber-400/70">Generations</p>
              <p className="font-mono-game text-lg font-bold text-amber-200">
                {gameState.epitaph.generations}
              </p>
            </div>
            <div className="game-inset rounded-lg p-3">
              <p className="text-[10px] uppercase tracking-wider text-amber-400/70">Ancestors</p>
              <p className="font-mono-game text-lg font-bold text-amber-100">
                {gameState.epitaph.ancestorsCount}
              </p>
            </div>
            <div className="game-inset rounded-lg p-3">
              <p className="text-[10px] uppercase tracking-wider text-amber-400/70">Origin Relic</p>
              <p className="font-display text-xs font-semibold text-indigo-300">
                {getRelicDef(gameState.epitaph.relic).name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTitle(true)}
            className="btn-gilded rounded-xl px-7 py-3 font-display text-sm font-bold uppercase tracking-wider"
          >
            Forge a New Bloodline
          </button>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 3. LIVE IN-GAME HUD (CK3 / STELLARIS STYLE COMMAND BAR + SIDEBAR)
  // =========================================================================
  const sceneArtwork =
    gameState.character.realm === 0 ? '/art/mortal-village.jpg' : '/art/ascendant-sanctum.jpg';

  return (
    <div className="min-h-screen flex flex-col bg-[#09080c] text-[#ece4d4]">
      {/* Top Grand Strategy Resource & Clock Bar */}
      <header className="sticky top-0 z-30 border-b border-amber-500/25 bg-[#100e16]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2">
          {/* Dynasty Crest & Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-amber-400/50 bg-gradient-to-b from-amber-500/25 to-amber-950/40 font-display text-base sm:text-lg font-bold text-amber-300 shadow-inner">
              {gameState.dynastyName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-sm sm:text-base font-bold tracking-wide text-amber-100 leading-tight">
                {gameState.dynastyName}
                <span className="ml-2 rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono-game text-[10px] font-semibold text-amber-300">
                  Age {Math.floor(gameState.character.ageYears)}
                </span>
              </h1>
              <p className="truncate text-[11px] text-[#afa592]">
                {gameState.character.name} · <span className="text-amber-300">{currentStage.displayName}</span>
                {gameState.mortalWorld.orderRank !== 'none' && (
                  <span className="ml-1.5 text-indigo-300 capitalize">
                    · {gameState.mortalWorld.orderRank.replace('_', ' ')}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Desktop Resource Ribbon */}
          <div className="hidden lg:flex items-center gap-2 text-xs">
            <div className="game-inset flex items-center gap-1.5 rounded-md px-2.5 py-1">
              <span className="text-amber-400">🪙</span>
              <span className="font-mono-game font-semibold text-amber-200">
                {gameState.mortalWorld.gold.toLocaleString()}
              </span>
              <span className="text-[10px] text-[#948a78]">Gold</span>
            </div>
            <div className="game-inset flex items-center gap-1.5 rounded-md px-2.5 py-1">
              <span className="text-indigo-400">✦</span>
              <span className="font-mono-game font-semibold text-indigo-200">
                {gameState.character.willHeart}
              </span>
              <span className="text-[10px] text-[#948a78]">Will</span>
            </div>
            <div className="game-inset flex items-center gap-1.5 rounded-md px-2.5 py-1">
              <span className="text-emerald-400">⚔</span>
              <span className="font-mono-game font-semibold text-emerald-200">
                {formatBigNum(currentStage.combatPower)}
              </span>
              <span className="text-[10px] text-[#948a78]">BP</span>
            </div>
            <div className="game-inset flex items-center gap-1.5 rounded-md px-2.5 py-1">
              <span className="text-amber-300">⏳</span>
              <span className="font-mono-game font-semibold text-amber-100">
                {Math.floor(gameState.character.ageYears)}/{formatBigNum(currentStage.maxLifespanYears)}y
              </span>
            </div>
          </div>

          {/* Right: Year + Desktop Time Controls + Vault */}
          <div className="flex items-center gap-1.5">
            <div className="game-inset flex items-center gap-1 rounded-lg px-2 py-1">
              <span className="font-display text-[11px] uppercase tracking-wider text-amber-400">
                Y{gameState.worldYear}
              </span>
              <span className="text-[10px] text-[#8a8070]">· G{gameState.generation}</span>
            </div>
            <div className="hidden md:flex items-center gap-1">
              {eraLeapButtons.slice(0, 4).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  disabled={Boolean(gameState.mortalWorld.activeCrisis)}
                  onClick={() => handleCalendarLeap(btn.years)}
                  className="btn-stone rounded-md px-2.5 py-1.5 font-mono-game text-xs font-semibold text-amber-300 disabled:opacity-40"
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowSaveModal(true)}
              className="btn-stone min-h-[36px] rounded-md px-2.5 py-1 text-xs text-[#d6ccb8]"
              title="Vault & Chronicle Settings"
            >
              ⚙
            </button>
          </div>
        </div>

        {/* Mobile Vitals Strip (< lg) — Time controls live in the pinned bottom thumb dock */}
        <div className="lg:hidden border-t border-amber-500/15 bg-[#0b0a10]/95 px-3 py-1.5">
          <div className="grid grid-cols-4 gap-1.5 text-[11px]">
            <div className="game-inset flex items-center justify-center gap-1 rounded px-1.5 py-1">
              <span>🪙</span>
              <span className="font-mono-game font-semibold text-amber-200 truncate">
                {gameState.mortalWorld.gold}
              </span>
            </div>
            <div className="game-inset flex items-center justify-center gap-1 rounded px-1.5 py-1">
              <span className="text-indigo-400">✦</span>
              <span className="font-mono-game font-semibold text-indigo-200">
                {gameState.character.willHeart}
              </span>
            </div>
            <div className="game-inset flex items-center justify-center gap-1 rounded px-1.5 py-1">
              <span className="text-emerald-400">⚔</span>
              <span className="font-mono-game font-semibold text-emerald-200 truncate">
                {formatBigNum(currentStage.combatPower)}
              </span>
            </div>
            <div className="game-inset flex items-center justify-center gap-1 rounded px-1.5 py-1">
              <span>⏳</span>
              <span className="font-mono-game font-semibold text-amber-100 truncate">
                {Math.floor(gameState.character.ageYears)}/{formatBigNum(currentStage.maxLifespanYears)}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Shell: Desktop Left Sidebar + Active Game Viewport */}
      <div className="mx-auto flex w-full max-w-[1500px] flex-1 flex-col lg:flex-row">
        {/* Desktop Left Navigation Rail (Hidden on mobile — mobile uses Fixed Bottom Nav) */}
        <aside className="hidden lg:flex lg:w-52 shrink-0 flex-col justify-between gap-2 border-r border-amber-500/20 bg-[#0d0c12]/90 p-3">
          <nav className="flex lg:flex-col gap-1.5">
            {NAV_TABS.map((tab) => {
              const unlocked = sandboxAllTabs || gameState.era >= tab.minEra;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={!unlocked}
                  title={unlocked ? tab.label : tab.unlockHint}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs transition ${
                    active
                      ? 'border border-amber-400/70 bg-gradient-to-r from-amber-500/20 to-amber-500/5 font-display font-bold text-amber-200 shadow-[inset_2px_0_0_#f59e0b]'
                      : unlocked
                        ? 'border border-transparent text-[#c8bea8] hover:border-amber-500/25 hover:bg-amber-500/5'
                        : 'border border-transparent text-[#5a5347] opacity-55 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                  </span>
                  {!unlocked && <span className="text-[10px]">🔒</span>}
                </button>
              );
            })}
          </nav>

          {/* Bottom Sidebar Utility */}
          <div className="hidden lg:block space-y-2 border-t border-amber-500/15 pt-3 text-[11px]">
            <label className="flex items-center justify-between gap-2 text-[#9c9280] cursor-pointer">
              <span>Unlock All Eras</span>
              <input
                type="checkbox"
                checked={sandboxAllTabs}
                onChange={(e) => setSandboxAllTabs(e.target.checked)}
                className="accent-amber-400"
              />
            </label>
            <button
              type="button"
              onClick={() => setShowTitle(true)}
              className="btn-stone w-full rounded-md py-1.5 font-display text-[10px] uppercase tracking-wider text-amber-300/90"
            >
              Title Screen
            </button>
          </div>
        </aside>

        {/* Active Game Content (extra bottom padding on mobile for pinned Time + Nav dock) */}
        <main className="flex-1 p-3.5 sm:p-5 pb-36 lg:pb-6">
          {toast && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
              <span className="font-prose text-sm">{toast}</span>
              <button
                type="button"
                onClick={() => setToast('')}
                className="text-[11px] text-amber-400/70 hover:text-amber-200"
              >
                ✕
              </button>
            </div>
          )}

          {activeTab === 'duel' ? (
            <DuelArena
              key={activeHuntEnemy ?? 'standard-duel'}
              gameState={gameState}
              initialHuntEnemy={activeHuntEnemy}
              onHuntResolved={(won, enemyLabel) => {
                setGameState((s) => resolveMonsterHuntOutcome(s, won, enemyLabel));
                setActiveHuntEnemy(null);
                setToast(
                  won
                    ? `Victory over ${enemyLabel}! Combat Insight & Breakthrough progress awarded.`
                    : `Forced back by ${enemyLabel}. Recover and train before retrying.`,
                );
              }}
            />
          ) : activeTab === 'war' ? (
            <WarRoom gameState={gameState} />
          ) : activeTab === 'crafting' ? (
            <CraftingHall gameState={gameState} onUpdateState={setGameState} />
          ) : activeTab === 'dynasty' ? (
            <DynastyHall gameState={gameState} />
          ) : activeTab === 'world' ? (
            <WorldExplorer gameState={gameState} />
          ) : activeTab === 'diplomacy' ? (
            <DiplomacyCourt gameState={gameState} />
          ) : activeTab === 'cosmic' ? (
            <CosmicEndgame gameState={gameState} />
          ) : activeTab === 'codex' ? (
            /* Ancient Realm Codex */
            <div className="game-panel rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-500/20 pb-4">
                <div>
                  <p className="font-display text-[11px] uppercase tracking-[0.25em] text-amber-400">
                    The Celestial Compendium · 1,000 Stages
                  </p>
                  <h2 className="font-display text-2xl font-bold text-amber-100">
                    {explorerStage.displayName}
                  </h2>
                  <p className="font-prose text-sm text-[#b3a996]">
                    Mortal Chasm Gap (Peak Grandmaster vs. Realm 1 L1):{' '}
                    <span className="font-mono-game text-rose-300">{chasmBadge.label}</span>
                  </p>
                </div>
                <div className="text-right font-mono-game">
                  <p className="text-2xl font-bold text-amber-300">
                    BP {formatBigNum(explorerStage.combatPower)}
                  </p>
                  <p className="text-xs text-[#9c9280]">
                    Log-Power Index: {logPowerIndex(explorerStage.combatPower).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 text-xs">
                <label className="text-[#c7bda9]">
                  Major Realm: <strong className="text-amber-300">{exploreRealm === 0 ? 'Tier 0 Mortal' : `Realm ${exploreRealm}`}</strong>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={exploreRealm}
                    onChange={(e) => setExploreRealm(Number(e.target.value))}
                    className="mt-1.5 w-full accent-amber-400"
                  />
                </label>
                <label className="text-[#c7bda9]">
                  Sub-Realm Layer: <strong className="text-amber-300">{exploreSub}</strong>
                  <input
                    type="range"
                    min={1}
                    max={exploreRealm === 0 ? 5 : 10}
                    value={Math.min(exploreRealm === 0 ? 5 : 10, exploreSub)}
                    onChange={(e) => setExploreSub(Number(e.target.value))}
                    className="mt-1.5 w-full accent-amber-400"
                  />
                </label>
                <label className="text-[#c7bda9]">
                  Foundation Grade
                  <select
                    value={exploreFoundation}
                    onChange={(e) => setExploreFoundation(e.target.value as FoundationGradeId)}
                    className="game-inset mt-1.5 w-full rounded-md px-2.5 py-1.5 text-xs text-amber-100"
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
                {[
                  ['Vitality (HP)', formatBigNum(explorerStage.vitality)],
                  ['Aether Pool (Qi)', formatBigNum(explorerStage.aetherPool)],
                  ['Max Lifespan', `${formatBigNum(explorerStage.maxLifespanYears)} yrs`],
                  ['Recorded Realms', `${MAJOR_REALMS.length} × 10 = 1,000`],
                ].map(([k, v]) => (
                  <div key={k} className="game-inset rounded-xl p-3.5">
                    <p className="text-[11px] text-[#9b917f]">{k}</p>
                    <p className="mt-1 font-mono-game text-base font-bold text-amber-100">{v}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* MAIN PLAYABLE CHRONICLE SCREEN (Segmented on Mobile for Minimal Scrolling) */
            <div className="space-y-3.5 xl:space-y-0 xl:grid xl:gap-5 xl:grid-cols-12">
              {/* Mobile Compact Sub-View Switcher (< xl) */}
              <div className="xl:hidden grid grid-cols-4 gap-1.5 rounded-xl border border-amber-500/20 bg-[#0e0c14] p-1">
                {(
                  [
                    ['actions', '⚔ Play'],
                    ['chronicle', '📜 Log'],
                    ['ascend', '✦ Ascend'],
                    ['lineage', '👑 Heir'],
                  ] as const
                ).map(([paneId, label]) => (
                  <button
                    key={paneId}
                    type="button"
                    onClick={() => setMobileChroniclePane(paneId)}
                    className={`min-h-[36px] rounded-lg font-display text-[11px] font-semibold transition ${
                      mobileChroniclePane === paneId
                        ? 'btn-gilded text-[#120d05]'
                        : 'text-[#afa592]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* CENTER-LEFT: Illustrated Scene Viewport, Action Deck, Crisis & Illuminated Chronicle */}
              <div className="space-y-4 xl:col-span-8">
                {/* Painted Atmospheric Scene Viewport (visible on Actions pane or Desktop) */}
                <section
                  className={`game-panel relative overflow-hidden rounded-2xl ${
                    mobileChroniclePane === 'actions' ? 'block' : 'hidden xl:block'
                  }`}
                >
                  <div className="relative h-44 sm:h-60 w-full">
                    <img
                      src={sceneArtwork}
                      alt={gameState.character.realm === 0 ? 'Mortal Frontier Keep' : 'Ascendant Sanctum'}
                      className="h-full w-full object-cover object-center animate-scene-pan"
                    />
                    <div className="pointer-events-none absolute inset-0 overflow-hidden">
                      {[15, 34, 52, 68, 84].map((leftPct, i) => (
                        <span
                          key={leftPct}
                          className={`animate-ember absolute bottom-3 h-1.5 w-1.5 rounded-full ${
                            gameState.character.realm === 0
                              ? 'bg-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.9)]'
                              : 'bg-emerald-300/80 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                          }`}
                          style={{ left: `${leftPct}%`, animationDelay: `${i * 1.1}s`, animationDuration: `${5.2 + (i % 2)}s` }}
                        />
                      ))}
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0d0c12] via-[#0d0c12]/45 to-transparent" />

                    {/* Top-Left Origin & Relic Crest */}
                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-md border border-amber-400/40 bg-[#0c0a10]/80 px-2.5 py-1 font-display text-amber-200 backdrop-blur-sm">
                        {getOriginDef(gameState.founderOrigin).name}
                      </span>
                      <span className="rounded-md border border-indigo-400/35 bg-[#0c0a10]/80 px-2.5 py-1 text-indigo-200 backdrop-blur-sm">
                        ✦ {getRelicDef(gameState.originRelic).name}
                      </span>
                    </div>

                    {/* Top-Right Alignment & Drift */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 text-[11px]">
                      <span className="rounded-md border border-amber-500/30 bg-[#0c0a10]/80 px-2.5 py-1 capitalize text-[#dcd2be] backdrop-blur-sm">
                        {gameState.alignment} Path
                      </span>
                      <span className="rounded-md border border-slate-600/40 bg-[#0c0a10]/80 px-2.5 py-1 font-mono-game text-[#c2b8a3] backdrop-blur-sm">
                        Drift {gameState.unattendedDrift}%
                      </span>
                    </div>

                    {/* Bottom Overlay: Character Vitals & Progress Meters */}
                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className="font-display text-xs uppercase tracking-[0.22em] text-amber-400">
                            {gameState.character.realm === 0
                              ? 'Tier 0 · The Mortal World'
                              : `Era ${gameState.era} · The Immortal Path`}
                          </p>
                          <h2 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 drop-shadow">
                            {gameState.character.name}
                          </h2>
                          <p className="font-prose text-base text-amber-200/90">
                            {currentStage.displayName} · Aether Root:{' '}
                            <span className="capitalize font-semibold">{gameState.mortalWorld.rootQuality}</span>
                          </p>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setGameState((s) => meditateWillHeart(s))}
                            className="btn-stone rounded-lg px-3 py-1.5 text-xs font-medium text-indigo-200"
                          >
                            ✦ Meditate (+Will)
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTab('duel')}
                            className="btn-stone rounded-lg px-3 py-1.5 text-xs font-medium text-amber-200"
                          >
                            ⚔ Duel
                          </button>
                        </div>
                      </div>

                      {/* Dual Game Meters: Lifespan & Cultivation / Martial Mastery */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-[#cfc5b2]">
                              Lifespan Hourglass {gameState.stasisActive ? '(STASIS)' : ''}
                            </span>
                            <span className={`font-mono-game ${lifespanCritical ? 'text-rose-400 font-bold' : 'text-amber-100'}`}>
                              {gameState.character.ageYears.toFixed(1)} / {formatBigNum(currentStage.maxLifespanYears)} yrs
                            </span>
                          </div>
                          <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/60 border border-amber-500/20">
                            <div
                              className={`h-full transition-all ${lifespanCritical ? 'bg-rose-500' : 'bg-gradient-to-r from-emerald-500 to-amber-400'}`}
                              style={{ width: `${lifespanPct}%` }}
                            />
                          </div>
                        </div>

                        {gameState.character.realm === 0 ? (
                          <div>
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[#cfc5b2]">
                                Martial Mastery ({MORTAL_MARTIAL_RANKS[gameState.character.mortalRank - 1]?.name}) · Resonance {gameState.mortalWorld.aetherResonance}%
                              </span>
                              <span className="font-mono-game text-amber-300">
                                {gameState.mortalWorld.martialProgress}%
                              </span>
                            </div>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/60 border border-amber-500/20">
                              <div
                                className="h-full bg-gradient-to-r from-sky-500 to-amber-400 transition-all"
                                style={{ width: `${gameState.mortalWorld.martialProgress}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex justify-between text-[11px]">
                              <span className="text-[#cfc5b2]">
                                Aether Pool ({formatBigNum(parseBigNum(gameState.character.currentAether))} / {formatBigNum(currentStage.aetherRequired)})
                              </span>
                              <span className="font-mono-game text-amber-300">
                                {Math.round(aetherProgress * 100)}%
                              </span>
                            </div>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/60 border border-amber-500/20">
                              <div
                                className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 animate-aether transition-all"
                                style={{ width: `${Math.round(aetherProgress * 100)}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tactical Action Deck Directly Under Scene */}
                  <div className="border-t border-amber-500/20 bg-[#0d0c13]/95 p-3.5 sm:p-4 space-y-3">
                    {/* Passive Activity Focus Selector — Tailored to Order/Sect Membership OR Age */}
                    {(gameState.mortalWorld.orderRank !== 'none' || Math.floor(gameState.character.ageYears) >= 6) && (() => {
                      const inOrder =
                        gameState.mortalWorld.orderRank !== 'none' &&
                        gameState.mortalWorld.orderRank !== 'rogue_cultivator';
                      const isMortalChildStage = !inOrder && gameState.character.realm === 0 && Math.floor(gameState.character.ageYears) < 13;
                      const focusOptions: [ActiveFocusId, string][] = inOrder
                        ? [
                            ['martial_tempering', '✦ Cultivate Aether'],
                            ['estate_stewardship', '🌿 Order Chores'],
                            ['quiet_contemplation', '📖 Study Tomes'],
                          ]
                        : isMortalChildStage
                          ? [
                              ['play_explore', '🏃 Play & Explore'],
                              ['study_letters', '📖 Study Scrolls'],
                              ['help_family', '🌾 Help Family'],
                            ]
                          : [
                              ['martial_tempering', gameState.character.realm > 0 ? '✦ Cultivate' : '⚔ Martial'],
                              ['estate_stewardship', '🪙 Estate'],
                              ['quiet_contemplation', '✦ Meditate'],
                            ];
                      return (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-display uppercase tracking-wider text-amber-400/90">
                              {inOrder
                                ? `${gameState.mortalWorld.orderName ?? 'Order'} Focus (Advances on Time-Skip)`
                                : isMortalChildStage
                                  ? 'Childhood Focus (Advances on Time-Skip)'
                                  : 'Active Focus (Advances on Time-Skip)'}
                            </span>
                            <span className="font-mono-game text-[#a99f8c]">
                              Activities: {gameState.mortalWorld.activitiesRemaining ?? 2}/2
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            {focusOptions.map(([fid, label]) => {
                              const active = (gameState.mortalWorld.activeFocus ?? focusOptions[0]![0]) === fid;
                              return (
                                <button
                                  key={fid}
                                  type="button"
                                  onClick={() => setGameState((s) => setActiveFocus(s, fid))}
                                  className={`min-h-[38px] rounded-lg font-display font-semibold transition ${
                                    active
                                      ? 'btn-gilded text-[#120d05]'
                                      : 'btn-stone text-[#c7bda9]'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Major Activities — Order/Sect Deck takes priority once you join a Sect! */}
                    {gameState.mortalWorld.orderRank !== 'none' &&
                    gameState.mortalWorld.orderRank !== 'rogue_cultivator' ? (
                      <div className="grid gap-2 grid-cols-2 text-xs">
                        <button
                          type="button"
                          disabled={(gameState.mortalWorld.activitiesRemaining ?? 2) <= 0}
                          onClick={() => {
                            const res = performLifeActivity(gameState, 'order_duties');
                            setGameState(res.state);
                            setToast(res.message);
                          }}
                          className="btn-gilded rounded-xl p-3 text-left disabled:opacity-35"
                        >
                          <p className="font-display text-xs font-bold">
                            🌿 {gameState.mortalWorld.orderRank === 'handyman' ? 'Handyman Herb Duties' : 'Order Missions'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#2a1d08]">
                            1 Charge · +Contrib ({gameState.mortalWorld.orderContribution ?? 0}) &amp; +25g
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={(gameState.mortalWorld.activitiesRemaining ?? 2) <= 0}
                          onClick={() => {
                            const res = performLifeActivity(gameState, 'scripture_hall');
                            setGameState(res.state);
                            setToast(res.message);
                          }}
                          className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                        >
                          <p className="font-display text-xs font-bold text-indigo-200">📖 Scripture Hall</p>
                          <p className="mt-0.5 text-[11px] text-[#a99f8c]">1 Charge · +Aether &amp; +Will</p>
                        </button>

                        <button
                          type="button"
                          disabled={(gameState.mortalWorld.activitiesRemaining ?? 2) <= 0}
                          onClick={() => {
                            setActiveHuntEnemy(`${gameState.mortalWorld.orderName ?? 'Order'} Fellow Disciple`);
                            setActiveTab('duel');
                          }}
                          className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                        >
                          <p className="font-display text-xs font-bold text-amber-200">⚔ Spar Fellow Disciple</p>
                          <p className="mt-0.5 text-[11px] text-[#a99f8c]">1 Charge · Duel Arena Bout</p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const res = performLifeActivity(gameState, 'order_promotion');
                            setGameState(res.state);
                            setToast(res.message);
                          }}
                          className="btn-stone rounded-xl p-3 text-left"
                        >
                          <p className="font-display text-xs font-bold text-emerald-200">
                            ⬆ Rank Promotion Trial
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#a99f8c]">
                            Current: {gameState.mortalWorld.orderRank.replace('_', ' ')} ({gameState.mortalWorld.orderContribution ?? 0} Contrib)
                          </p>
                        </button>
                      </div>
                    ) : Math.floor(gameState.character.ageYears) < 6 ? (
                      <div className="game-inset rounded-xl p-3 text-center space-y-1">
                        <p className="font-display text-xs font-bold text-amber-200">
                          🌱 Early Childhood (Age {Math.floor(gameState.character.ageYears)} / 6)
                        </p>
                        <p className="font-prose text-sm text-[#b5ab98]">
                          Tap <strong className="text-amber-300">+1y</strong> below to grow up. Childhood activities unlock at Age 6, and the <strong className="text-amber-200">Aether Root Testing Ceremony</strong> arrives at Age 10!
                        </p>
                      </div>
                    ) : Math.floor(gameState.character.ageYears) < 13 ? (
                      <div className="grid gap-2 grid-cols-2 text-xs">
                        <button
                          type="button"
                          disabled={(gameState.mortalWorld.activitiesRemaining ?? 2) <= 0}
                          onClick={() => {
                            const res = performLifeActivity(gameState, 'study_scrolls');
                            setGameState(res.state);
                            setToast(res.message);
                          }}
                          className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                        >
                          <p className="font-display text-xs font-bold text-indigo-200">📜 Study Scrolls</p>
                          <p className="mt-0.5 text-[11px] text-[#a99f8c]">1 Charge · +Will &amp; Resonance</p>
                        </button>
                        <button
                          type="button"
                          disabled={(gameState.mortalWorld.activitiesRemaining ?? 2) <= 0}
                          onClick={() => {
                            const res = performLifeActivity(gameState, 'village_chores');
                            setGameState(res.state);
                            setToast(res.message);
                          }}
                          className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                        >
                          <p className="font-display text-xs font-bold text-amber-200">⚒ Village Chores</p>
                          <p className="mt-0.5 text-[11px] text-[#a99f8c]">1 Charge · +35 Gold</p>
                        </button>
                        {gameState.mortalWorld.orderRank !== 'none' &&
                          gameState.mortalWorld.orderRank !== 'rogue_cultivator' && (
                            <button
                              type="button"
                              disabled={(gameState.mortalWorld.activitiesRemaining ?? 2) <= 0}
                              onClick={() => {
                                const res = performLifeActivity(gameState, 'order_duties');
                                setGameState(res.state);
                                setToast(res.message);
                              }}
                              className="btn-gilded col-span-2 rounded-xl p-3 text-left disabled:opacity-35"
                            >
                              <p className="font-display text-xs font-bold">
                                🏛 {gameState.mortalWorld.orderRank === 'handyman' ? 'Handyman Herb Duties' : 'Order Duties'} (Contrib: {gameState.mortalWorld.orderContribution ?? 0})
                              </p>
                              <p className="mt-0.5 text-[11px] text-[#2a1d08]">
                                1 Charge · Earn Order Contribution to climb ranks!
                              </p>
                            </button>
                          )}
                      </div>
                    ) : (
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                      <button
                        type="button"
                        disabled={
                          (gameState.mortalWorld.activitiesRemaining ?? 2) <= 0 ||
                          Boolean(gameState.mortalWorld.activeCrisis)
                        }
                        onClick={() => {
                          const isTrial = Boolean(gameState.mortalWorld.rankTrialPending);
                          const enemyName = isTrial
                            ? `Rank ${gameState.character.mortalRank + 1} Trial: Alpha Frontier Beast`
                            : 'Frontier Direwolf Pack';
                          setActiveHuntEnemy(enemyName);
                          setActiveTab('duel');
                        }}
                        className={`rounded-xl p-3 text-left disabled:opacity-35 ${
                          gameState.mortalWorld.rankTrialPending
                            ? 'btn-gilded animate-aether'
                            : 'btn-stone'
                        }`}
                      >
                        <p className="font-display text-xs font-bold">
                          {gameState.mortalWorld.rankTrialPending
                            ? '⚔ Combat Breakthrough Trial!'
                            : '🐺 Hunt Frontier Monster'}
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          {gameState.mortalWorld.rankTrialPending
                            ? 'Slay foe in Duel Arena to rank up'
                            : '1 Charge · Combat Insight & Loot'}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={
                          (gameState.mortalWorld.activitiesRemaining ?? 2) <= 0 ||
                          Boolean(gameState.mortalWorld.activeCrisis)
                        }
                        onClick={() => setGameState((s) => launchFrontierExpedition(s))}
                        className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                      >
                        <p className="font-display text-xs font-bold text-amber-200">🧭 Frontier Expedition</p>
                        <p className="mt-0.5 text-[11px] text-[#a99f8c]">1 Charge · Gold &amp; Catalysts</p>
                      </button>

                      {Math.floor(gameState.character.ageYears) >= 18 && !livingSpouse ? (
                        <>
                          <button
                            type="button"
                            disabled={gameState.mortalWorld.gold < 25}
                            onClick={() => setGameState((s) => seekMarriageAlliance(s, false))}
                            className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                          >
                            <p className="font-display text-xs font-bold text-emerald-200">💍 Mortal Match</p>
                            <p className="mt-0.5 text-[11px] text-[#a99f8c]">25 Gold · Secure an Heir</p>
                          </button>
                          <button
                            type="button"
                            disabled={gameState.mortalWorld.gold < 120}
                            onClick={() => setGameState((s) => seekMarriageAlliance(s, true))}
                            className="btn-stone rounded-xl p-3 text-left disabled:opacity-35"
                          >
                            <p className="font-display text-xs font-bold text-indigo-200">✦ Arcane Alliance</p>
                            <p className="mt-0.5 text-[11px] text-[#a99f8c]">120 Gold · Aether Root Line</p>
                          </button>
                        </>
                      ) : livingSpouse ? (
                        <button
                          type="button"
                          onClick={() => setGameState((s) => sireProgeny(s))}
                          className="btn-gilded sm:col-span-2 rounded-xl p-3 text-left"
                        >
                          <p className="font-display text-xs font-bold">👶 Raise Progeny with {livingSpouse.name}</p>
                          <p className="mt-0.5 text-[11px] text-[#2a1d08]">
                            Continue the bloodline &amp; roll for a latent Aether Root Heir
                          </p>
                        </button>
                      ) : (
                        <div className="game-inset sm:col-span-2 rounded-xl p-3 flex items-center text-[11px] text-[#9c9280]">
                          Marriage &amp; Lineage actions unlock at Age 18 (currently Age {Math.floor(gameState.character.ageYears)}).
                        </div>
                      )}
                    </div>
                    )}

                    {/* Regent Preset (Only when leading your own Citadel/House — hidden for Handyman/Outer Disciples) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-500/15 pt-2.5 text-[11px]">
                      {gameState.character.realm > 0 &&
                      gameState.mortalWorld.orderRank !== 'handyman' &&
                      gameState.mortalWorld.orderRank !== 'outer_disciple' ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[#8e8473] uppercase tracking-wider font-display">Regent:</span>
                          {Object.values(REGENT_PRESETS).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              title={p.description}
                              onClick={() => setGameState((s) => setRegentPreset(s, p.id as RegentPresetId))}
                              className={`rounded px-2 py-0.5 transition ${
                                gameState.regentPreset === p.id
                                  ? 'border border-amber-400/70 bg-amber-500/15 text-amber-200'
                                  : 'text-[#9b917f] hover:text-amber-100'
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#8e8473] italic">
                          {gameState.mortalWorld.orderRank === 'handyman' ||
                          gameState.mortalWorld.orderRank === 'outer_disciple'
                            ? `${gameState.mortalWorld.orderName ?? 'Order'} · ${gameState.mortalWorld.orderRank.replace('_', ' ')} (Contrib: ${gameState.mortalWorld.orderContribution ?? 0})`
                            : 'Regent automation unlocks when leading a Citadel'}
                        </span>
                      )}

                      <div
                        className="flex items-center gap-1.5"
                        title="Automatically tagged by your deeds, techniques, Heavenly Merit, and Blood Karma"
                      >
                        <span className="text-[#8e8473] uppercase tracking-wider font-display">Path:</span>
                        <span
                          className={`rounded border px-2 py-0.5 capitalize font-semibold ${
                            gameState.alignment === 'dark'
                              ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                              : gameState.alignment === 'righteous'
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {gameState.alignment}
                        </span>
                        <span className="font-mono-game text-[10px] text-[#8e8473]">
                          (Merit {gameState.character.heavenlyMerit} / Karma {gameState.character.bloodKarma})
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Illuminated Dynasty Chronicle (visible on Chronicle pane or Desktop) */}
                <section
                  className={`game-panel rounded-2xl p-4 sm:p-5 space-y-3 ${
                    mobileChroniclePane === 'chronicle' ? 'block animate-enter' : 'hidden xl:block'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-amber-500/20 pb-2.5">
                    <h3 className="font-display text-sm font-bold uppercase tracking-[0.18em] text-amber-300">
                      📜 Illuminated Chronicle of {gameState.dynastyName}
                    </h3>
                    <span className="font-mono-game text-[11px] text-[#8d8372]">
                      {gameState.chronicle.length} Annals
                    </span>
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                    {[...gameState.chronicle].reverse().map((entry, idx) => (
                      <div
                        key={`${entry.year}-${idx}`}
                        className="game-inset flex items-baseline gap-3 rounded-lg px-3.5 py-2"
                      >
                        <span className="shrink-0 font-display text-[11px] font-semibold text-amber-400/80">
                          Year {entry.year}
                        </span>
                        <p
                          className={`font-prose text-base leading-snug ${
                            entry.category === 'breakthrough'
                              ? 'text-amber-200'
                              : entry.category === 'dynasty'
                                ? 'text-emerald-200'
                                : entry.category === 'war'
                                  ? 'text-rose-200'
                                  : 'text-[#ddd3c0]'
                          }`}
                        >
                          {entry.text}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* RIGHT COLUMN: Pathways / Breakthroughs, Scars, Lifespan Gambits & Strict Heir Succession */}
              <div className="space-y-5 xl:col-span-4">
                {/* Desperate Lifespan Gambits (<10%) */}
                {lifespanCritical && (
                  <section className="game-panel-crimson rounded-2xl p-4 space-y-2.5">
                    <h3 className="font-display text-xs font-bold uppercase tracking-widest text-rose-300">
                      ⏳ Desperate Lifespan Gambits (&lt;10%)
                    </h3>
                    <div className="grid grid-cols-3 gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => handleGambit('blood_burning')}
                        className="rounded-lg bg-rose-700/80 py-2 font-display text-[10px] font-bold uppercase text-white hover:bg-rose-600"
                      >
                        Blood-Burn
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGambit('stasis_coffin')}
                        className="rounded-lg bg-indigo-700/80 py-2 font-display text-[10px] font-bold uppercase text-white hover:bg-indigo-600"
                      >
                        Stasis
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGambit('shell_shedding')}
                        className="rounded-lg bg-amber-700/80 py-2 font-display text-[10px] font-bold uppercase text-white hover:bg-amber-600"
                      >
                        Shell-Shed
                      </button>
                    </div>
                  </section>
                )}

                {/* Non-Lethal Scars */}
                {gameState.afflictions.length > 0 && (
                  <section className="game-panel-crimson rounded-2xl p-4 space-y-2">
                    <h3 className="font-display text-xs font-bold uppercase tracking-widest text-rose-300">
                      Non-Lethal Scars
                    </h3>
                    {gameState.afflictions.map((af) => (
                      <div key={af.id} className="flex items-center justify-between rounded-lg bg-black/40 px-3 py-2 text-xs">
                        <span className="text-rose-200">{af.name} (T{af.severity})</span>
                        <button
                          type="button"
                          onClick={() => setGameState((s) => purgeAffliction(s, af.id))}
                          className="rounded bg-rose-500/25 px-2 py-0.5 text-[11px] text-rose-100 hover:bg-rose-500/40"
                        >
                          Purge ({af.purgeCostGold * af.severity}g)
                        </button>
                      </div>
                    ))}
                  </section>
                )}

                {/* 5 Pathways Across the Chasm (Mortal) OR Breakthrough Rites (Ascendant) */}
                <div className={mobileChroniclePane === 'ascend' ? 'block animate-enter' : 'hidden xl:block'}>
                {gameState.character.realm === 0 ? (
                  <section className="game-panel rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
                      <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
                        ✦ Gateways to Immortality
                      </h3>
                      <span className="font-mono-game text-[11px] text-amber-400">
                        Resonance {gameState.mortalWorld.aetherResonance}%
                      </span>
                    </div>
                    <div className="space-y-2">
                      {AWAKENING_PATHWAYS.map((p) => (
                        <div key={p.id} className="game-inset rounded-xl p-3 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xs font-bold text-amber-100">
                              {p.shortLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAwakening(p.id)}
                              className="btn-gilded rounded-md px-2.5 py-1 font-display text-[10px] font-bold uppercase tracking-wider"
                            >
                              Attempt
                            </button>
                          </div>
                          <p className="font-prose text-xs leading-snug text-[#b0a694]">
                            {p.requirementsText}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : (
                  <section className="game-panel rounded-2xl p-4 space-y-3">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-amber-300 border-b border-amber-500/20 pb-2">
                      ✦ Breakthrough &amp; Tribulation Rites
                    </h3>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="block">
                        <span className="text-[11px] text-[#9b917f]">Foundation Grade</span>
                        <select
                          value={targetFoundation}
                          onChange={(e) => setTargetFoundation(e.target.value as FoundationGradeId)}
                          className="game-inset mt-1 w-full rounded-md px-2 py-1.5 text-xs text-amber-100"
                        >
                          {Object.values(FOUNDATION_GRADES).map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label} ({g.statMultiplier}×)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-[#9b917f]">Tribulation Tactic</span>
                        <select
                          value={tribulationTactic}
                          onChange={(e) => setTribulationTactic(e.target.value as TribulationTacticId)}
                          className="game-inset mt-1 w-full rounded-md px-2 py-1.5 text-xs text-amber-100"
                        >
                          <option value="body_tank">Body-Tank Lightning</option>
                          <option value="artifact_sacrifice">
                            Sacrifice Artifact ({gameState.artifacts.length})
                          </option>
                          <option value="ward_disks">Ward Disks (150g)</option>
                          <option value="rival_lightning_rod">Rival Rod (+Karma)</option>
                        </select>
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={handleBreakthrough}
                      className="btn-gilded w-full rounded-xl py-2.5 font-display text-xs font-bold uppercase tracking-wider"
                    >
                      Attempt Breakthrough ({Math.round(currentStage.baseBreakthroughChance * 100)}% Base)
                    </button>
                  </section>
                )}
                </div>

                {/* Strict Heir Succession & Hall of Ancestors */}
                <section
                  className={`game-panel rounded-2xl p-4 space-y-3 ${
                    mobileChroniclePane === 'lineage' ? 'block animate-enter' : 'hidden xl:block'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
                      👑 Bloodline &amp; Heir Law
                    </h3>
                    <select
                      value={gameState.heirLaw}
                      onChange={(e) => setGameState((s) => setHeirLaw(s, e.target.value as HeirLawId))}
                      className="game-inset rounded-md px-2 py-1 text-[11px] text-amber-100"
                    >
                      <option value="eldest">Eldest Child</option>
                      <option value="highest_talent">Highest Talent</option>
                      <option value="chosen">Chosen Heir</option>
                    </select>
                  </div>

                  {livingSpouse && (
                    <div className="game-inset rounded-xl px-3 py-2 text-xs">
                      <p className="text-[10px] uppercase tracking-wider text-amber-400/70">Spouse</p>
                      <p className="font-display text-sm font-semibold text-amber-100">{livingSpouse.name}</p>
                      <p className="text-[11px] text-[#a99f8c]">
                        Age {Math.floor(livingSpouse.ageYears)} · Root: {livingSpouse.rootQuality}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    {children.length === 0 ? (
                      <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 p-3 font-prose text-sm text-rose-200/90">
                        No living Heir! Under the Strict Heir Rule, dying now extinguishes {gameState.dynastyName}.
                      </div>
                    ) : (
                      children.map((c) => {
                        const isHeir = gameState.character.designatedHeirId === c.id;
                        return (
                          <div
                            key={c.id}
                            className={`rounded-xl border px-3 py-2 text-xs ${
                              !c.alive
                                ? 'border-slate-800/60 bg-black/30 opacity-50'
                                : isHeir
                                  ? 'border-amber-400/70 bg-amber-500/12'
                                  : 'game-inset'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-semibold text-amber-100">
                                {isHeir ? '👑 ' : ''}
                                {c.name}
                              </span>
                              {c.alive && !isHeir && (
                                <button
                                  type="button"
                                  onClick={() => setGameState((s) => designateHeir(s, c.id))}
                                  className="btn-stone rounded px-2 py-0.5 text-[10px] text-amber-300"
                                >
                                  Name Heir
                                </button>
                              )}
                              {isHeir && (
                                <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-display text-[10px] font-bold text-amber-300">
                                  HEIR
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#a99f8c]">
                              {c.alive
                                ? `Age ${Math.floor(c.ageYears)} · Talent ${c.talentScore} · Root: ${c.rootQuality}`
                                : `Fallen (${c.causeOfDeath})`}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {gameState.ancestors.length > 0 && (
                    <div className="border-t border-amber-500/15 pt-2.5 space-y-1.5">
                      <p className="font-display text-[10px] uppercase tracking-widest text-[#948a78]">
                        Hall of Ancestors ({gameState.ancestors.length})
                      </p>
                      {gameState.ancestors.slice(-3).map((a) => (
                        <div key={a.id} className="game-inset rounded-lg px-2.5 py-1.5 text-[11px]">
                          <span className="font-display text-amber-200">Gen {a.generation} · {a.name}</span>
                          <span className="ml-1.5 text-[#9b917f]">({a.title})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Dock: Always-Accessible Time-Skip Movement (+1m/+3m/+6m/+1y on far right) + Nav */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-amber-500/35 bg-[#0e0c14]/98 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_rgba(0,0,0,0.65)]">
        {/* Primary Movement Row: Single +1y Age Up button for Childhood, 4-button dock (+1y far right) for Youth/Adult+ */}
        <div
          className={`grid gap-1.5 px-2.5 pt-2 pb-1.5 border-b border-amber-500/15 ${
            isChild ? 'grid-cols-1' : 'grid-cols-4'
          }`}
        >
          {eraLeapButtons.slice(0, 4).map((btn, idx) => {
            const isPrimaryGold = isChild || idx === eraLeapButtons.slice(0, 4).length - 1;
            return (
              <button
                key={btn.id}
                type="button"
                disabled={Boolean(gameState.mortalWorld.activeCrisis)}
                onClick={() => handleCalendarLeap(btn.years)}
                className={`min-h-[44px] rounded-xl font-mono-game text-xs font-bold tracking-wide disabled:opacity-35 ${
                  isPrimaryGold
                    ? 'btn-gilded text-[#120d05]'
                    : 'btn-stone text-amber-200'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* Secondary Row: Compact Game View Navigation */}
        <nav className="grid grid-cols-4 gap-1 px-2 py-1">
          {[
            { id: 'chronicle' as const, icon: '📜', label: 'Chronicle' },
            { id: 'duel' as const, icon: '⚔️', label: 'Duel' },
            { id: 'world' as const, icon: '🧭', label: 'World' },
          ].map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setShowMobileDrawer(false);
                }}
                className={`flex min-h-[42px] flex-col items-center justify-center rounded-lg text-[10px] transition ${
                  active
                    ? 'bg-amber-500/20 text-amber-200 font-display font-bold border border-amber-400/50'
                    : 'text-[#afa592]'
                }`}
              >
                <span className="text-sm leading-none">{item.icon}</span>
                <span className="mt-0.5 leading-none">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowMobileDrawer((v) => !v)}
            className={`flex min-h-[42px] flex-col items-center justify-center rounded-lg text-[10px] transition ${
              showMobileDrawer
                ? 'bg-amber-500/20 text-amber-200 font-display font-bold border border-amber-400/50'
                : 'text-[#afa592]'
            }`}
          >
            <span className="text-sm leading-none">👑</span>
            <span className="mt-0.5 leading-none">Realms</span>
          </button>
        </nav>
      </div>

      {/* Mobile "Realms & Systems" Bottom Sheet Drawer */}
      {showMobileDrawer && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm"
          onClick={() => setShowMobileDrawer(false)}
        >
          <div
            className="game-panel animate-enter w-full rounded-t-2xl p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-2.5">
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-amber-200">
                Dynasty Systems &amp; Eras
              </h3>
              <button
                type="button"
                onClick={() => setShowMobileDrawer(false)}
                className="btn-stone rounded-md px-2.5 py-1 text-xs"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {NAV_TABS.map((tab) => {
                const unlocked = sandboxAllTabs || gameState.era >= tab.minEra;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setShowMobileDrawer(false);
                    }}
                    className={`flex min-h-[46px] items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                      active
                        ? 'border border-amber-400 bg-amber-500/20 font-display font-bold text-amber-200'
                        : unlocked
                          ? 'btn-stone text-[#ddd3c0]'
                          : 'game-inset opacity-50 text-[#6e6658]'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span>{tab.icon}</span>
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {!unlocked && <span className="text-[10px]">🔒</span>}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-amber-500/15 pt-3 text-xs">
              <label className="flex items-center gap-2 text-[#b8ae9c]">
                <input
                  type="checkbox"
                  checked={sandboxAllTabs}
                  onChange={(e) => setSandboxAllTabs(e.target.checked)}
                  className="accent-amber-400"
                />
                Unlock All Eras (Sandbox)
              </label>
              <button
                type="button"
                onClick={() => {
                  setShowMobileDrawer(false);
                  setShowTitle(true);
                }}
                className="btn-stone rounded-lg px-3 py-1.5 font-display text-[11px] text-amber-300"
              >
                Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Crimson Crisis Modal Popup (Always centered & scrollable, never clipped by bottom dock) */}
      {gameState.mortalWorld.activeCrisis && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="game-panel-crimson animate-crimson-pulse animate-enter w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-rose-500/30 pb-3">
              <div>
                <p className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-rose-400">
                  Crimson Seal · Critical Crisis · Year {gameState.mortalWorld.activeCrisis.year}
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-rose-100">
                  {gameState.mortalWorld.activeCrisis.title}
                </h3>
              </div>
              <span className="text-2xl">🔥</span>
            </div>

            <p className="font-prose text-base leading-relaxed text-rose-100/90">
              {gameState.mortalWorld.activeCrisis.description}
            </p>

            <div className="space-y-2.5">
              {gameState.mortalWorld.activeCrisis.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setGameState((s) => resolveMortalCrisis(s, ch.id))}
                  className="w-full min-h-[48px] rounded-xl border border-rose-400/50 bg-black/55 p-3 text-left transition hover:border-rose-300 hover:bg-rose-950/70"
                >
                  <p className="font-display text-xs font-bold text-rose-100">{ch.label}</p>
                  <p className="mt-0.5 font-prose text-sm text-rose-200/80">{ch.hint}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* BitLife-Style Popup Decision Modal (Age 10 Root Testing Ceremony & Yearly Life Events) */}
      {!gameState.mortalWorld.activeCrisis && gameState.mortalWorld.pendingEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="game-panel animate-enter w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl p-5 space-y-4 border-amber-400/60">
            <div className="border-b border-amber-500/25 pb-3">
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">
                {gameState.mortalWorld.pendingEvent.kind === 'root_ceremony'
                  ? '✦ Aether Root Testing Ceremony'
                  : `Age ${gameState.mortalWorld.pendingEvent.age} · Life Crossroads`}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold text-amber-50">
                {gameState.mortalWorld.pendingEvent.title}
              </h3>
            </div>

            <p className="font-prose text-base leading-relaxed text-[#dbd1be]">
              {gameState.mortalWorld.pendingEvent.body}
            </p>

            <div className="space-y-2">
              {gameState.mortalWorld.pendingEvent.choices.map((ch, idx) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setGameState((s) => resolveLifeEventPopup(s, ch.id));
                    setToast(`Chosen: ${ch.label}`);
                  }}
                  className={`w-full rounded-xl p-3 text-left transition ${
                    idx === 0 ? 'btn-gilded' : 'btn-stone'
                  }`}
                >
                  <p className="font-display text-xs font-bold">{ch.label}</p>
                  <p className={`mt-0.5 font-prose text-xs ${idx === 0 ? 'text-[#2a1d08]' : 'text-[#b5ab98]'}`}>
                    {ch.hint}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Vault / IndexedDB Save Modal (Hidden off main screen until clicked) */}
      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="game-panel w-full max-w-md rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-amber-100">
                  Chronicle Vault (Schema v{CURRENT_SCHEMA_VERSION})
                </h3>
                <p className="text-xs text-[#9c9280]">IndexedDB saves &amp; compressed portable strings</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="btn-stone rounded-md px-2.5 py-1 text-xs"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => void handleSave()}
                className="btn-gilded rounded-lg py-2 font-display font-bold uppercase tracking-wider"
              >
                Save Chronicle
              </button>
              <button
                type="button"
                onClick={() => void handleLoad('autosave')}
                className="btn-stone rounded-lg py-2 font-display uppercase tracking-wider"
              >
                Load Autosave
              </button>
            </div>

            {slots.length > 0 && (
              <div className="space-y-1.5 text-xs">
                {slots.map((slot) => (
                  <div key={slot.slotKey} className="game-inset flex items-center justify-between rounded-lg px-3 py-2">
                    <div>
                      <p className="font-display text-amber-100">{slot.dynastyName}</p>
                      <p className="font-mono-game text-[10px] text-[#948a78]">
                        Year {slot.worldYear} · v{slot.schemaVersion} · R{slot.realm}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleLoad(slot.slotKey)}
                        className="btn-stone rounded px-2 py-1 text-[11px]"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteSaveSlot(slot.slotKey);
                          await refreshSlots();
                        }}
                        className="rounded border border-rose-500/40 bg-rose-950/50 px-2 py-1 text-[11px] text-rose-300"
                      >
                        Del
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 border-t border-amber-500/15 pt-3 text-xs">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSaveString(exportSaveString(gameState))}
                  className="btn-stone flex-1 rounded-lg py-1.5"
                >
                  Export Save String
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const res = importSaveString(saveString);
                      setGameState(res.state);
                      setShowSaveModal(false);
                      setToast(`Imported ${res.state.dynastyName} (v${res.finalVersion}).`);
                    } catch (err) {
                      setToast(err instanceof Error ? err.message : 'Import failed');
                    }
                  }}
                  className="btn-stone flex-1 rounded-lg py-1.5"
                >
                  Import Save String
                </button>
              </div>
              <textarea
                value={saveString}
                onChange={(e) => setSaveString(e.target.value)}
                rows={3}
                placeholder="IDYN1:... portable save string"
                className="game-inset w-full rounded-lg p-2 font-mono-game text-[11px] text-amber-100"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
