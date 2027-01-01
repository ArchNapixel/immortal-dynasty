import { useState } from 'react';
import { formatBigNum } from '../engine/bignum.ts';
import {
  AETHER_CYCLE_MODS,
  type CosmicEndgameState,
  type CouncilEdictId,
  PLANE_LABELS,
  advanceWorldAetherCycle,
  ascendPlane,
  claimCosmicThrone,
  computeAncestralBloodlineAwakening,
  createInitialCosmicState,
  enactCouncilEdict,
  harvestDevotionFaith,
  igniteInnerUniverse,
  interveneRiverOfTime,
  resolveFinalWorldWillCrisis,
} from '../engine/cosmic.ts';
import type { GameState } from '../engine/state.ts';

interface CosmicEndgameProps {
  gameState: GameState;
}

const EDICTS: readonly { id: CouncilEdictId; label: string }[] = [
  { id: 'pax_immortalis', label: 'Pax Immortalis (Council Peace)' },
  { id: 'star_sea_tithe', label: 'Star-Sea Crystal Tithe' },
  { id: 'forbidden_law_ban', label: 'Ban Forbidden Soul-Grafting' },
];

export function CosmicEndgame({ gameState }: CosmicEndgameProps) {
  const [cosmic, setCosmic] = useState<CosmicEndgameState>(() => createInitialCosmicState());
  const [simRealm, setSimRealm] = useState<number>(Math.max(20, gameState.character.realm));
  const [notice, setNotice] = useState<string>(
    'Eras III–X Cosmic Endgame: Planar Ascension, Immortal Council, Devotion, Inner-Universe & World-Will Crisis.',
  );

  const cycleMeta = AETHER_CYCLE_MODS[cosmic.aetherCycle];
  const awakeningPreview = computeAncestralBloodlineAwakening(simRealm);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold uppercase tracking-wider text-amber-400">
            Cosmic Endgame (Realms 21–100)
          </span>
          <span className="rounded border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 font-mono text-indigo-200">
            {PLANE_LABELS[cosmic.currentPlane]}
          </span>
          <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-200">
            {cycleMeta.label}
          </span>
        </div>

        <label className="flex items-center gap-2 text-slate-300">
          <span>Preview Realm: R{simRealm}</span>
          <input
            type="range"
            min={20}
            max={100}
            value={simRealm}
            onChange={(e) => setSimRealm(Number(e.target.value))}
            className="w-28 accent-amber-400"
          />
        </label>
      </div>

      <p className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs text-amber-300">
        {notice}
      </p>

      {cosmic.ending !== 'none' && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-500/10 p-6 text-center space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-amber-300">
            Realm 100 · Final World-Will Crisis Resolved
          </p>
          <h2 className="text-2xl font-bold text-slate-50">
            {cosmic.ending === 'severed_world_will'
              ? 'Limitless Omniscient Sovereign (World-Will Severed)'
              : 'Eternal Cosmic Law (Merged with World-Will)'}
          </h2>
          <p className="text-xs text-slate-300">
            Seed: <span className="font-mono">{gameState.seed}</span> · Dynasty: {gameState.dynastyName}
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3 text-xs">
        {/* Planar Ascension & World Aether Cycles */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Era III–IV · Planar Ascension
          </h3>
          <p className="text-[11px] text-slate-400">
            Lower-Plane Branches: <strong className="text-slate-100">{cosmic.lowerPlaneBranches}</strong> ·
            Ancestral Awakening Heir Inheritance: <strong className="text-emerald-300">R{awakeningPreview.inheritedRealm}</strong>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const res = ascendPlane(cosmic, 'solo', simRealm);
                setCosmic(res.cosmic);
                setNotice(res.message);
              }}
              className="flex-1 rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400"
            >
              Solo Ascension
            </button>
            <button
              type="button"
              onClick={() => {
                const res = ascendPlane(cosmic, 'immortal_ark', simRealm);
                setCosmic(res.cosmic);
                setNotice(res.message);
              }}
              className="flex-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 py-2 font-semibold text-indigo-200 hover:bg-indigo-500/25"
            >
              Immortal Ark
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = advanceWorldAetherCycle(cosmic, `${gameState.seed}:cycle:${Date.now()}`);
              setCosmic(next);
              setNotice(`World Aether Cycle shifted to ${AETHER_CYCLE_MODS[next.aetherCycle].label}.`);
            }}
            className="w-full rounded border border-slate-700 bg-slate-800 py-1.5 text-slate-200 hover:bg-slate-700"
          >
            Rotate World Aether Cycle
          </button>
        </section>

        {/* Era V-VII: Immortal Council, Faith Economy & Cosmic Thrones */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Era V–VII · Council, Faith &amp; Thrones
          </h3>
          <div className="space-y-1">
            {EDICTS.map((ed) => {
              const active = cosmic.activeEdicts.includes(ed.id);
              return (
                <button
                  key={ed.id}
                  type="button"
                  onClick={() => {
                    setCosmic((c) => enactCouncilEdict(c, ed.id));
                    setNotice(`Enacted Immortal Council Edict: ${ed.label}.`);
                  }}
                  className={`w-full rounded border px-2.5 py-1.5 text-left text-[11px] ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  {active ? '✓ ' : '+ '}
                  {ed.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-2">
            <div>
              <p className="text-[11px] text-slate-400">Devotion Faith Pool</p>
              <p className="font-mono font-bold text-amber-300">
                {formatBigNum(cosmic.devotionFaithPool)} ({cosmic.devotionShrines} Shrines)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCosmic((c) => harvestDevotionFaith(c, 100));
                setNotice('Harvested 100 years of Lower-Plane Devotion & Tithe-Faith!');
              }}
              className="rounded bg-indigo-500/25 px-2.5 py-1 text-[11px] font-semibold text-indigo-200"
            >
              Harvest Faith
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setCosmic((c) => claimCosmicThrone(c, 'Throne of Severed Fate'));
              setNotice('Claimed Cosmic Throne: Throne of Severed Fate!');
            }}
            className="w-full rounded border border-purple-500/40 bg-purple-500/15 py-1.5 text-purple-200"
          >
            Claim Cosmic Throne ({cosmic.claimedCosmicThrones.length} Held)
          </button>
        </section>

        {/* Era VIII-X: Inner-Universe, River of Time & Final World-Will Crisis */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Era VIII–X · Genesis &amp; World-Will
          </h3>
          <div className="rounded border border-slate-800 bg-slate-950/70 p-2.5 text-[11px] space-y-1">
            <p className="text-slate-300">
              Inner-Universe:{' '}
              <strong className="text-emerald-300">
                {cosmic.innerUniverseCreated
                  ? `Active (${formatBigNum(cosmic.innerUniversePopulation)} souls)`
                  : 'Unformed'}
              </strong>
            </p>
            <p className="text-slate-300">
              Law Erosion: <strong className="font-mono text-rose-300">{cosmic.lawErosionPct}%</strong> ·
              River-of-Time Interventions: <strong className="font-mono">{cosmic.riverOfTimeInterventions}</strong>
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setCosmic((c) => igniteInnerUniverse(c));
                setNotice('Ignited Soul-Core Inner-Universe — your dynasty now thrives within you!');
              }}
              className="flex-1 rounded border border-emerald-500/40 bg-emerald-500/15 py-1.5 font-semibold text-emerald-200"
            >
              Inner-Universe
            </button>
            <button
              type="button"
              onClick={() => {
                setCosmic((c) => interveneRiverOfTime(c));
                setNotice('Walked the River of Time to purge Law Erosion!');
              }}
              className="flex-1 rounded border border-sky-500/40 bg-sky-500/15 py-1.5 font-semibold text-sky-200"
            >
              River of Time
            </button>
          </div>

          <div className="border-t border-slate-800 pt-2 space-y-1.5">
            <p className="text-[11px] font-semibold text-rose-300">
              Realm 100 · Final World-Will Crisis
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = resolveFinalWorldWillCrisis(cosmic, 'sever', simRealm);
                  setCosmic(res.cosmic);
                  setNotice(res.message);
                }}
                className="flex-1 rounded-lg bg-rose-600 py-2 font-bold text-white hover:bg-rose-500"
              >
                Sever World-Will
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = resolveFinalWorldWillCrisis(cosmic, 'merge', simRealm);
                  setCosmic(res.cosmic);
                  setNotice(res.message);
                }}
                className="flex-1 rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400"
              >
                Merge World-Will
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
