import { useMemo, useState } from 'react';
import {
  type CraftedElixir,
  ELIXIR_CATEGORIES,
  type ElixirCategoryId,
  brewElixirManual,
  getRecipeKey,
  graduateRecipeToSpire,
} from '../engine/alchemy.ts';
import {
  type ForgeTargetKind,
  forgeArtifact,
} from '../engine/forging.ts';
import { canStudyTome } from '../engine/manuals.ts';
import type { GameState } from '../engine/state.ts';
import {
  type LeylineElement,
  computeLeylineHarmony,
  nurtureLeylineVein,
  spawnProceduralRelic,
} from '../engine/treasures.ts';

interface CraftingHallProps {
  gameState: GameState;
  onUpdateState: (next: GameState) => void;
}

const ELEMENTS: readonly LeylineElement[] = ['verdant', 'flame', 'stone', 'iron', 'tide'];

export function CraftingHall({ gameState, onUpdateState }: CraftingHallProps) {
  const [elixirCat, setElixirCat] = useState<ElixirCategoryId>('ascension');
  const [elixirTier, setElixirTier] = useState<number>(1);
  const [lastElixir, setLastElixir] = useState<CraftedElixir | null>(null);

  const [forgeKind, setForgeKind] = useState<ForgeTargetKind>('hero_weapon');
  const [forgeTier, setForgeTier] = useState<number>(1);
  const [notice, setNotice] = useState<string>(
    'Fivefold Leyline Generating Cycle: Verdant → Flame → Stone → Iron → Tide → Verdant',
  );

  const crafting = gameState.crafting;
  const harmony = useMemo(() => computeLeylineHarmony(crafting.leyline), [crafting.leyline]);

  const recipeKey = getRecipeKey(elixirCat, elixirTier);
  const masteryRec = crafting.recipeMastery.find((r) => r.recipeKey === recipeKey) ?? {
    recipeKey,
    mastery: 0,
    automated: false,
    assignedElder: null,
  };

  const setElement = (slot: 'veinElement' | 'crucibleElement' | 'forgeElement', el: LeylineElement) => {
    onUpdateState({
      ...gameState,
      crafting: {
        ...crafting,
        leyline: { ...crafting.leyline, [slot]: el },
      },
    });
  };

  const handleBrew = () => {
    const res = brewElixirManual({
      seed: `${gameState.seed}:brew:${recipeKey}:${masteryRec.mastery}:${Date.now()}`,
      category: elixirCat,
      tier: elixirTier,
      crucibleTier: Math.max(1, gameState.era + 1),
      leylineHarmonyMult: harmony.multiplier,
      currentMastery: masteryRec.mastery,
    });

    const nextMasteryList = crafting.recipeMastery.some((r) => r.recipeKey === recipeKey)
      ? crafting.recipeMastery.map((r) =>
          r.recipeKey === recipeKey ? { ...r, mastery: res.nextMastery } : r,
        )
      : [
          ...crafting.recipeMastery,
          { recipeKey, mastery: res.nextMastery, automated: false, assignedElder: null },
        ];

    setLastElixir(res.elixir);
    onUpdateState({
      ...gameState,
      crafting: { ...crafting, recipeMastery: nextMasteryList },
    });
    setNotice(
      `Brewed ${res.elixir.name} (Potency ${res.elixir.potency}, Toxicity +${res.elixir.toxicity}) · Mastery ${res.nextMastery}%`,
    );
  };

  const handleGraduate = () => {
    const res = graduateRecipeToSpire(masteryRec, 'Apothecary Elder Solon');
    setNotice(res.reason);
    if (!res.graduated) return;
    onUpdateState({
      ...gameState,
      crafting: {
        ...crafting,
        recipeMastery: crafting.recipeMastery.map((r) =>
          r.recipeKey === recipeKey ? res.record : r,
        ),
      },
    });
  };

  const handleForge = () => {
    const forged = forgeArtifact({
      seed: `${gameState.seed}:forge:${forgeKind}:${forgeTier}:${crafting.forgedArtifacts.length}`,
      kind: forgeKind,
      tier: forgeTier,
      eternalFlameTier: Math.max(1, gameState.era + 1),
      leylineHarmonyMult: harmony.multiplier,
      forgerName: gameState.character.name,
      dynastyName: gameState.dynastyName,
      worldYear: gameState.worldYear,
    });

    onUpdateState({
      ...gameState,
      crafting: {
        ...crafting,
        forgedArtifacts: [forged, ...crafting.forgedArtifacts].slice(0, 12),
      },
    });
    setNotice(`Forged ${forged.name} (${forged.powerMult}× Power) — Provenance recorded!`);
  };

  const handleSurveyRelic = () => {
    const relic = spawnProceduralRelic({
      seed: `${gameState.seed}:relic:${gameState.worldYear}:${crafting.relics.length}`,
      era: Math.max(1, gameState.era),
      worldYear: gameState.worldYear,
      discovererHouse: gameState.dynastyName,
    });
    onUpdateState({
      ...gameState,
      crafting: {
        ...crafting,
        relics: [relic, ...crafting.relics].slice(0, 10),
      },
    });
    setNotice(
      relic.celestialOmenBroadcast
        ? `CELESTIAL OMEN: Unearthed ${relic.name} (+${relic.treasureKarma} Treasure Karma)!`
        : `Recovered ${relic.name}.`,
    );
  };

  return (
    <div className="space-y-4">
      {/* Fivefold Leyline Harmony */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Fivefold Leyline Harmony
            </p>
            <p className="text-xs text-slate-300">{harmony.summary}</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`rounded px-2 py-0.5 font-mono font-semibold ${
                harmony.status === 'harmonious'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : harmony.status === 'friction'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-slate-800 text-slate-300'
              }`}
            >
              {harmony.multiplier}× ({harmony.status})
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateState({
                  ...gameState,
                  crafting: { ...crafting, leyline: nurtureLeylineVein(crafting.leyline) },
                })
              }
              className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/25"
            >
              Nurture Vein ({crafting.leyline.reservePct}%)
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          {(
            [
              ['veinElement', 'Citadel Leyline Vein'],
              ['crucibleElement', 'Alchemical Crucible'],
              ['forgeElement', 'Eternal Forge Flame'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block">
              <span className="text-slate-400">{label}</span>
              <select
                value={crafting.leyline[key]}
                onChange={(e) => setElement(key, e.target.value as LeylineElement)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 capitalize"
              >
                {ELEMENTS.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <p className="rounded border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-[11px] text-amber-300">
          {notice}
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Alchemy Crucible + Mastery Graduation */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            10-Tier Alchemy Crucible
          </h3>
          <select
            value={elixirCat}
            onChange={(e) => setElixirCat(e.target.value as ElixirCategoryId)}
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
          >
            {ELIXIR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="block">
            <span className="text-slate-400">Elixir Tier: {elixirTier}</span>
            <input
              type="range"
              min={1}
              max={10}
              value={elixirTier}
              onChange={(e) => setElixirTier(Number(e.target.value))}
              className="mt-1 w-full accent-amber-400"
            />
          </label>

          <div>
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Recipe Mastery ({recipeKey})</span>
              <span className="font-mono text-amber-300">
                {masteryRec.automated ? 'AUTOMATED' : `${masteryRec.mastery}%`}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-amber-400" style={{ width: `${masteryRec.mastery}%` }} />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleBrew}
              className="flex-1 rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400"
            >
              Brew Manually
            </button>
            <button
              type="button"
              disabled={masteryRec.mastery < 100 || masteryRec.automated}
              onClick={handleGraduate}
              className="flex-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-2 font-semibold text-emerald-200 disabled:opacity-40"
            >
              {masteryRec.automated ? 'Spire Automated' : 'Graduate Spire'}
            </button>
          </div>

          {lastElixir && (
            <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 text-[11px]">
              <p className="font-semibold text-amber-200">{lastElixir.name}</p>
              <p className="text-slate-400">
                Potency {lastElixir.potency} · Toxicity +{lastElixir.toxicity}
                {lastElixir.triggeredTribulation ? ' · ELIXIR TRIBULATION!' : ''}
              </p>
            </div>
          )}
        </section>

        {/* Artifact Forge + Provenance Lore */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            10-Tier Artifact &amp; Warship Forge
          </h3>
          <select
            value={forgeKind}
            onChange={(e) => setForgeKind(e.target.value as ForgeTargetKind)}
            className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5"
          >
            <option value="hero_weapon">Hero Weapon (Blade)</option>
            <option value="hero_armor">Hero Armor (Warplate)</option>
            <option value="hero_ward">Hero Ward Sigil</option>
            <option value="legion_armaments">Million-Scale Legion Armaments</option>
            <option value="siege_cannon">Aether-Stone Siege Cannon</option>
            <option value="star_sea_warship">Star-Sea Warship</option>
          </select>
          <label className="block">
            <span className="text-slate-400">Forge Tier: {forgeTier}</span>
            <input
              type="range"
              min={1}
              max={10}
              value={forgeTier}
              onChange={(e) => setForgeTier(Number(e.target.value))}
              className="mt-1 w-full accent-amber-400"
            />
          </label>
          <button
            type="button"
            onClick={handleForge}
            className="w-full rounded-lg bg-indigo-500 py-2 font-bold text-white hover:bg-indigo-400"
          >
            Forge Artifact
          </button>

          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {crafting.forgedArtifacts.map((art) => (
              <div key={art.id} className="rounded border border-slate-800 bg-slate-950/60 p-2 text-[11px]">
                <p className="font-semibold text-indigo-200">
                  {art.name} ({art.powerMult}×)
                </p>
                <p className="text-slate-400">{art.provenance[0]?.event}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Grand Archive Tomes & Procedural Relics */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold uppercase tracking-wider text-amber-400">
              Grand Archive &amp; Relics
            </h3>
            <button
              type="button"
              onClick={handleSurveyRelic}
              className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-200"
            >
              Survey Relic
            </button>
          </div>

          <div className="space-y-1.5">
            {crafting.archiveTomes.map((tome) => {
              const gate = canStudyTome({
                tome,
                rootQuality: gameState.mortalWorld.rootQuality,
                comprehension: 40,
                orderContribution: crafting.orderContribution,
              });
              return (
                <div key={tome.id} className="rounded border border-slate-800 bg-slate-950/60 p-2 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-slate-100">{tome.name}</span>
                    <span className={gate.allowed ? 'text-emerald-300' : 'text-rose-300'}>
                      {gate.allowed ? 'Unlocked' : 'Gated'}
                    </span>
                  </div>
                  <p className="text-slate-400">
                    T{tome.tier} {tome.grade} · {gate.reason}
                  </p>
                </div>
              );
            })}
          </div>

          {crafting.relics.length > 0 && (
            <div className="space-y-1 border-t border-slate-800 pt-2">
              <p className="text-[11px] font-semibold text-slate-400">Unearthed Relics &amp; Provenance</p>
              {crafting.relics.slice(0, 3).map((r) => (
                <div key={r.id} className="rounded border border-amber-500/30 bg-amber-950/20 p-2 text-[11px]">
                  <p className="font-semibold text-amber-200">{r.name}</p>
                  <p className="text-slate-400">{r.provenance[0]?.event}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
