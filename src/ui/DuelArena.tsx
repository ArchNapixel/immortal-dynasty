import { useState } from 'react';
import { formatBigNum } from '../engine/bignum.ts';
import {
  type DuelActionPayload,
  type DuelState,
  createPersonalDuel,
  createTribulationDuel,
  executeDuelTurn,
  getAetherPct,
  getHealthPct,
} from '../engine/duel.ts';
import type { GameState } from '../engine/state.ts';

interface DuelArenaProps {
  gameState: GameState;
}

export function DuelArena({ gameState }: DuelArenaProps) {
  const [duel, setDuel] = useState<DuelState>(() =>
    createPersonalDuel(gameState, { mode: 'duel' }),
  );

  const act = (payload: DuelActionPayload) => {
    setDuel((prev) => executeDuelTurn(prev, payload));
  };

  const launchMatchup = (kind: 'equal' | 'chasm' | 'tribulation') => {
    if (kind === 'tribulation') {
      setDuel(createTribulationDuel(gameState));
    } else if (kind === 'chasm') {
      const mortalState: GameState = {
        ...gameState,
        character: { ...gameState.character, realm: 0, subRealm: 0, mortalRank: 5 },
      };
      setDuel(
        createPersonalDuel(mortalState, {
          mode: 'mortal_chasm',
          enemyName: 'Realm 1 Layer 1 Rogue Ascendant',
          enemyRealm: 1,
          enemySubRealm: 1,
        }),
      );
    } else {
      setDuel(createPersonalDuel(gameState, { mode: 'duel' }));
    }
  };

  const playerHpPct = getHealthPct(duel.player);
  const playerAetherPct = getAetherPct(duel.player);
  const enemyHpPct = getHealthPct(duel.enemy);

  return (
    <div className="space-y-4">
      {/* Matchup Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold uppercase tracking-wider text-amber-400">
            Scale A · Personal Combat
          </span>
          <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            {duel.powerBadgeLabel}
          </span>
          {duel.mode === 'tribulation' && (
            <span className="rounded border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] text-indigo-200">
              Wave {duel.wave} / {duel.totalWaves}
            </span>
          )}
          {duel.mortalChasmActive && (
            <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
              Mortal Chasm (-92% Steel)
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => launchMatchup('equal')}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
          >
            Rival Duel
          </button>
          <button
            type="button"
            onClick={() => launchMatchup('chasm')}
            className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-2.5 py-1 text-rose-200 hover:bg-rose-900/50"
          >
            Test Mortal Chasm
          </button>
          <button
            type="button"
            onClick={() => launchMatchup('tribulation')}
            className="rounded-lg border border-indigo-500/40 bg-indigo-950/60 px-2.5 py-1 text-indigo-200 hover:bg-indigo-900/60"
          >
            Tribulation Survival
          </button>
        </div>
      </div>

      {/* Combatants Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Player Card */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-50">{duel.player.name}</h3>
              <p className="text-xs text-amber-300">
                {duel.player.title} · Affinity: <span className="capitalize">{duel.player.affinity}</span>
              </p>
            </div>
            <span className="font-mono text-xs text-slate-400">Turn {duel.turn}</span>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-slate-400">Vitality</span>
                <span className="font-mono text-emerald-300">
                  {formatBigNum(duel.player.vitality)} / {formatBigNum(duel.player.maxVitality)}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${playerHpPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-400">Aether Pool</span>
                <span className="font-mono text-sky-300">
                  {formatBigNum(duel.player.aether)} / {formatBigNum(duel.player.maxAether)}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${playerAetherPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded border border-slate-800 bg-slate-950/60 p-2">
                <p className="text-[10px] text-slate-400">Posture</p>
                <p className="font-mono font-semibold text-amber-300">{duel.player.posture}/100</p>
              </div>
              <div className="rounded border border-slate-800 bg-slate-950/60 p-2">
                <p className="text-[10px] text-slate-400">Will Stability</p>
                <p className="font-mono font-semibold text-indigo-300">{duel.player.willStability}%</p>
              </div>
              <div className="rounded border border-slate-800 bg-slate-950/60 p-2">
                <p className="text-[10px] text-slate-400">Toxicity</p>
                <p className={`font-mono font-semibold ${duel.player.toxicity >= 60 ? 'text-rose-400' : 'text-slate-200'}`}>
                  {duel.player.toxicity}%
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {duel.player.counterWindow && (
              <span className="rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300">
                Counter Window (+40%)
              </span>
            )}
            {duel.player.domainActive && (
              <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-semibold text-indigo-300">
                Domain Active (+35%)
              </span>
            )}
            {duel.player.statuses.map((s) => (
              <span key={s.id} className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-300">
                {s.label} ({s.turnsRemaining}t)
              </span>
            ))}
          </div>
        </div>

        {/* Enemy Card + Telegraphed Intent */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-rose-200">{duel.enemy.name}</h3>
              <p className="text-xs text-slate-400">
                {duel.enemy.title} · Affinity: <span className="capitalize">{duel.enemy.affinity}</span>
              </p>
            </div>
            <span className="font-mono text-xs text-slate-400">
              BP {formatBigNum(duel.enemy.combatPower)}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-slate-400">Enemy Vitality</span>
                <span className="font-mono text-rose-300">
                  {formatBigNum(duel.enemy.vitality)} / {formatBigNum(duel.enemy.maxVitality)}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-rose-500 transition-all" style={{ width: `${enemyHpPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-slate-400">Enemy Posture (Break to Stagger)</span>
                <span className="font-mono text-amber-300">{duel.enemy.posture}/100</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-amber-400 transition-all" style={{ width: `${duel.enemy.posture}%` }} />
              </div>
            </div>
          </div>

          {/* Telegraphed Enemy Intent */}
          <div
            className={`rounded-lg border p-2.5 text-xs ${
              duel.enemyIntent.isLethalTelegraph
                ? 'border-rose-500/60 bg-rose-950/40'
                : 'border-slate-700 bg-slate-950/70'
            }`}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400">
              Telegraphed Intent
            </p>
            <p className="font-semibold text-slate-100">{duel.enemyIntent.label}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{duel.enemyIntent.description}</p>
          </div>
        </div>
      </div>

      {/* 6 Core Turn Actions */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-amber-400">
            6 Core Turn Verbs
          </span>
          <span className="font-mono uppercase text-slate-300">Status: {duel.outcome}</span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'technique', variant: 'light' })}
              className="flex-1 rounded-lg bg-amber-500 px-2.5 py-2 font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
              1. Strike
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'technique', variant: 'heavy' })}
              className="flex-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-2 font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
            >
              Heavy Art
            </button>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'guard_evade', variant: 'guard' })}
              className="flex-1 rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-2 font-semibold text-sky-200 hover:bg-sky-500/25 disabled:opacity-40"
            >
              2. Guard
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'guard_evade', variant: 'evade' })}
              className="flex-1 rounded-lg border border-sky-500/40 bg-sky-950/60 px-2.5 py-2 font-semibold text-sky-200 hover:bg-sky-900/60 disabled:opacity-40"
            >
              Evade
            </button>
          </div>

          <button
            type="button"
            disabled={duel.outcome !== 'ongoing' || duel.player.artifactCharges <= 0}
            onClick={() => act({ kind: 'artifact' })}
            className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-2 font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-40"
          >
            3. Artifact ({duel.player.artifactCharges} charges)
          </button>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || duel.player.elixirsRemaining <= 0}
              onClick={() => act({ kind: 'elixir', variant: 'heal' })}
              className="flex-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-2 font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
            >
              4. Heal ({duel.player.elixirsRemaining})
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || duel.player.elixirsRemaining <= 0}
              onClick={() => act({ kind: 'elixir', variant: 'detox' })}
              className="flex-1 rounded-lg border border-emerald-500/30 bg-emerald-950/50 px-2 py-2 font-semibold text-emerald-300 hover:bg-emerald-900/50 disabled:opacity-40"
            >
              Detox
            </button>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || !duel.player.beast}
              onClick={() => act({ kind: 'spirit_beast', variant: 'flank' })}
              className="flex-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-2 py-2 font-semibold text-teal-200 hover:bg-teal-500/25 disabled:opacity-40"
            >
              5. Beast Flank
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || !duel.player.beast}
              onClick={() => act({ kind: 'spirit_beast', variant: 'intercept' })}
              className="flex-1 rounded-lg border border-teal-500/30 bg-teal-950/50 px-2 py-2 font-semibold text-teal-200 hover:bg-teal-900/50 disabled:opacity-40"
            >
              Intercept
            </button>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'domain_trump', variant: 'domain' })}
              className="flex-1 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2 py-2 font-semibold text-purple-200 hover:bg-purple-500/25 disabled:opacity-40"
            >
              6. Domain
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'domain_trump', variant: 'blood_finisher' })}
              className="flex-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-2 font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-40"
            >
              Trump
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'domain_trump', variant: 'escape' })}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              Flee
            </button>
          </div>
        </div>
      </div>

      {/* Combat Log */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-1.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Turn-by-Turn Combat Log
        </h4>
        <div className="max-h-56 space-y-1 overflow-y-auto pr-1 text-xs">
          {[...duel.log].reverse().map((entry, idx) => (
            <div
              key={`${entry.turn}-${idx}`}
              className="rounded border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5"
            >
              <span className="mr-2 font-mono text-[11px] text-slate-500">T{entry.turn}</span>
              <span
                className={
                  entry.actor === 'player'
                    ? 'text-amber-200'
                    : entry.actor === 'enemy'
                      ? 'text-rose-300'
                      : 'text-indigo-300'
                }
              >
                {entry.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
