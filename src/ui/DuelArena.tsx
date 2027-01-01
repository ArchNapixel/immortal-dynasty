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
  initialHuntEnemy?: string | null;
  onHuntResolved?: (won: boolean, enemyLabel: string) => void;
}

export function DuelArena({ gameState, initialHuntEnemy, onHuntResolved }: DuelArenaProps) {
  const [duel, setDuel] = useState<DuelState>(() =>
    createPersonalDuel(gameState, {
      mode: 'duel',
      enemyName: initialHuntEnemy ?? undefined,
    }),
  );
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [reported, setReported] = useState<boolean>(false);

  const act = (payload: DuelActionPayload) => {
    setDuel((prev) => {
      const next = executeDuelTurn(prev, payload);
      if (
        !reported &&
        onHuntResolved &&
        initialHuntEnemy &&
        (next.outcome === 'victory' || next.outcome === 'defeat')
      ) {
        setReported(true);
        setTimeout(() => onHuntResolved(next.outcome === 'victory', initialHuntEnemy), 0);
      }
      return next;
    });
    setShakeKey((k) => k + 1);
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
    <div className="space-y-4 animate-enter">
      {/* Arena Header */}
      <div className="game-panel flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-display font-bold uppercase tracking-[0.18em] text-amber-300">
            ⚔ Personal Combat Arena
          </span>
          <span className="game-inset rounded px-2.5 py-0.5 font-mono-game text-[11px] text-amber-200">
            {duel.powerBadgeLabel}
          </span>
          {duel.mode === 'tribulation' && (
            <span className="rounded border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 font-display text-[11px] text-indigo-200">
              Wave {duel.wave} / {duel.totalWaves}
            </span>
          )}
          {duel.mortalChasmActive && (
            <span className="rounded border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 font-display text-[11px] font-bold text-rose-200">
              Mortal Chasm (-92% Steel)
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => launchMatchup('equal')}
            className="btn-stone rounded-lg px-3 py-1 font-display text-[11px]"
          >
            Rival Duel
          </button>
          <button
            type="button"
            onClick={() => launchMatchup('chasm')}
            className="rounded-lg border border-rose-500/45 bg-rose-950/50 px-3 py-1 font-display text-[11px] text-rose-200 hover:bg-rose-900/50"
          >
            Mortal Chasm
          </button>
          <button
            type="button"
            onClick={() => launchMatchup('tribulation')}
            className="rounded-lg border border-indigo-400/45 bg-indigo-950/60 px-3 py-1 font-display text-[11px] text-indigo-200 hover:bg-indigo-900/60"
          >
            Heavenly Tribulation
          </button>
        </div>
      </div>

      {/* VS Combatants Split */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Player Combatant */}
        <div className="game-panel rounded-2xl p-5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/60 bg-amber-500/15 font-display text-lg font-bold text-amber-200">
                {duel.player.name.charAt(0)}
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-amber-50">{duel.player.name}</h3>
                <p className="text-xs text-amber-300/90">
                  {duel.player.title} · <span className="capitalize">{duel.player.affinity}</span>
                </p>
              </div>
            </div>
            <span className="font-mono-game text-xs text-[#9b917f]">Turn {duel.turn}</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-[#b5ab98]">Vitality</span>
                <span className="font-mono-game text-emerald-300">
                  {formatBigNum(duel.player.vitality)} / {formatBigNum(duel.player.maxVitality)}
                </span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-black/60 border border-amber-500/20">
                <div
                  className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-all duration-300"
                  style={{ width: `${playerHpPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-[#b5ab98]">Aether Pool</span>
                <span className="font-mono-game text-sky-300">
                  {formatBigNum(duel.player.aether)} / {formatBigNum(duel.player.maxAether)}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/60 border border-amber-500/20">
                <div
                  className="h-full bg-gradient-to-r from-sky-600 to-cyan-300 transition-all duration-300"
                  style={{ width: `${playerAetherPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="game-inset rounded-lg p-2">
                <p className="text-[10px] text-[#9b917f]">Posture</p>
                <p className="font-mono-game font-semibold text-amber-300">{duel.player.posture}/100</p>
              </div>
              <div className="game-inset rounded-lg p-2">
                <p className="text-[10px] text-[#9b917f]">Will Stability</p>
                <p className="font-mono-game font-semibold text-indigo-300">{duel.player.willStability}%</p>
              </div>
              <div className="game-inset rounded-lg p-2">
                <p className="text-[10px] text-[#9b917f]">Toxicity</p>
                <p className={`font-mono-game font-semibold ${duel.player.toxicity >= 60 ? 'text-rose-400' : 'text-amber-100'}`}>
                  {duel.player.toxicity}%
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {duel.player.counterWindow && (
              <span className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-display font-bold text-amber-200">
                Counter Window (+40%)
              </span>
            )}
            {duel.player.domainActive && (
              <span className="rounded border border-indigo-400/50 bg-indigo-500/20 px-2 py-0.5 font-display font-bold text-indigo-200">
                Domain Active (+35%)
              </span>
            )}
            {duel.player.statuses.map((s) => (
              <span key={s.id} className="rounded bg-rose-500/20 px-2 py-0.5 text-rose-200">
                {s.label} ({s.turnsRemaining}t)
              </span>
            ))}
          </div>
        </div>

        {/* Enemy Combatant (Shakes on hit) */}
        <div
          key={shakeKey}
          className={`game-panel rounded-2xl p-5 space-y-3.5 ${shakeKey > 0 ? 'animate-hit-shake' : ''}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/60 bg-rose-950/60 font-display text-lg font-bold text-rose-200">
                ☠
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-rose-200">{duel.enemy.name}</h3>
                <p className="text-xs text-[#b5ab98]">
                  {duel.enemy.title} · <span className="capitalize">{duel.enemy.affinity}</span>
                </p>
              </div>
            </div>
            <span className="font-mono-game text-xs text-[#9b917f]">
              BP {formatBigNum(duel.enemy.combatPower)}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-[#b5ab98]">Enemy Vitality</span>
                <span className="font-mono-game text-rose-300">
                  {formatBigNum(duel.enemy.vitality)} / {formatBigNum(duel.enemy.maxVitality)}
                </span>
              </div>
              <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-black/60 border border-rose-500/25">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 to-rose-400 transition-all duration-300"
                  style={{ width: `${enemyHpPct}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between">
                <span className="text-[#b5ab98]">Enemy Posture (Break to Stagger)</span>
                <span className="font-mono-game text-amber-300">{duel.enemy.posture}/100</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/60 border border-amber-500/20">
                <div
                  className="h-full bg-gradient-to-r from-amber-600 to-amber-300 transition-all duration-300"
                  style={{ width: `${duel.enemy.posture}%` }}
                />
              </div>
            </div>
          </div>

          {/* Pulsing Telegraphed Enemy Intent */}
          <div
            className={`rounded-xl border p-3 text-xs ${
              duel.enemyIntent.isLethalTelegraph
                ? 'game-panel-crimson animate-crimson-pulse'
                : 'game-inset'
            }`}
          >
            <p className="font-display text-[10px] font-bold uppercase tracking-[0.2em] text-rose-400">
              {duel.enemyIntent.isLethalTelegraph ? '⚠ LETHAL TELEGRAPHED INTENT' : 'Telegraphed Intent'}
            </p>
            <p className="mt-0.5 font-display text-sm font-bold text-amber-50">
              {duel.enemyIntent.label}
            </p>
            <p className="mt-0.5 font-prose text-sm text-[#c8bea8]">{duel.enemyIntent.description}</p>
          </div>
        </div>
      </div>

      {/* 6 Core Turn Verbs Command Deck */}
      <div className="game-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-display font-bold uppercase tracking-[0.18em] text-amber-300">
            Combat Command Deck
          </span>
          <span className="font-display text-xs uppercase tracking-widest text-amber-200">
            {duel.outcome === 'ongoing' ? 'Your Move' : `Outcome: ${duel.outcome}`}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'technique', variant: 'light' })}
              className="btn-gilded flex-1 rounded-xl px-2.5 py-2.5 font-display font-bold uppercase tracking-wider disabled:opacity-35"
            >
              ⚔ Strike
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'technique', variant: 'heavy' })}
              className="btn-stone flex-1 rounded-xl px-2.5 py-2.5 font-display font-semibold text-amber-200 disabled:opacity-35"
            >
              Heavy Art
            </button>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'guard_evade', variant: 'guard' })}
              className="btn-stone flex-1 rounded-xl px-2.5 py-2.5 font-display text-sky-200 disabled:opacity-35"
            >
              🛡 Guard
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'guard_evade', variant: 'evade' })}
              className="btn-stone flex-1 rounded-xl px-2.5 py-2.5 font-display text-sky-200 disabled:opacity-35"
            >
              Evade
            </button>
          </div>

          <button
            type="button"
            disabled={duel.outcome !== 'ongoing' || duel.player.artifactCharges <= 0}
            onClick={() => act({ kind: 'artifact' })}
            className="btn-stone rounded-xl px-3 py-2.5 font-display text-indigo-200 disabled:opacity-35"
          >
            ✦ Invoke Artifact ({duel.player.artifactCharges})
          </button>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || duel.player.elixirsRemaining <= 0}
              onClick={() => act({ kind: 'elixir', variant: 'heal' })}
              className="btn-stone flex-1 rounded-xl px-2 py-2.5 font-display text-emerald-200 disabled:opacity-35"
            >
              🧪 Heal ({duel.player.elixirsRemaining})
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || duel.player.elixirsRemaining <= 0}
              onClick={() => act({ kind: 'elixir', variant: 'detox' })}
              className="btn-stone flex-1 rounded-xl px-2 py-2.5 font-display text-emerald-300 disabled:opacity-35"
            >
              Detox
            </button>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || !duel.player.beast}
              onClick={() => act({ kind: 'spirit_beast', variant: 'flank' })}
              className="btn-stone flex-1 rounded-xl px-2 py-2.5 font-display text-teal-200 disabled:opacity-35"
            >
              🐺 Beast Flank
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing' || !duel.player.beast}
              onClick={() => act({ kind: 'spirit_beast', variant: 'intercept' })}
              className="btn-stone flex-1 rounded-xl px-2 py-2.5 font-display text-teal-200 disabled:opacity-35"
            >
              Intercept
            </button>
          </div>

          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'domain_trump', variant: 'domain' })}
              className="btn-stone flex-1 rounded-xl px-2 py-2.5 font-display text-purple-200 disabled:opacity-35"
            >
              Domain
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'domain_trump', variant: 'blood_finisher' })}
              className="rounded-xl border border-rose-500/50 bg-rose-950/60 flex-1 px-2 py-2.5 font-display font-bold text-rose-200 hover:bg-rose-900/60 disabled:opacity-35"
            >
              Trump
            </button>
            <button
              type="button"
              disabled={duel.outcome !== 'ongoing'}
              onClick={() => act({ kind: 'domain_trump', variant: 'escape' })}
              className="btn-stone rounded-xl px-2.5 py-2.5 font-display text-[#b5ab98] disabled:opacity-35"
            >
              Flee
            </button>
          </div>
        </div>
      </div>

      {/* Combat Chronicle */}
      <div className="game-panel rounded-2xl p-4 space-y-2">
        <h4 className="font-display text-xs font-bold uppercase tracking-[0.18em] text-amber-300">
          Battle Chronicle
        </h4>
        <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {[...duel.log].reverse().map((entry, idx) => (
            <div key={`${entry.turn}-${idx}`} className="game-inset flex items-baseline gap-2.5 rounded-lg px-3 py-1.5">
              <span className="font-mono-game text-[11px] text-amber-400/70">T{entry.turn}</span>
              <span
                className={`font-prose text-sm ${
                  entry.actor === 'player'
                    ? 'text-amber-200'
                    : entry.actor === 'enemy'
                      ? 'text-rose-200'
                      : 'text-indigo-200'
                }`}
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
