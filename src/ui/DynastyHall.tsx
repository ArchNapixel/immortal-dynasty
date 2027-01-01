import { useMemo, useState } from 'react';
import {
  CLAN_LEGACY_TREES,
  type ClanLegacyTreeId,
  type DynastyClanState,
  accumulateAncestralRenown,
  createInitialClanState,
  executePatriarchDecree,
  foundBranchClan,
  unlockClanLegacy,
} from '../engine/dynasty.ts';
import {
  ACTIVE_NPC_LOD_CAP,
  type LivingWorldState,
  createInitialLivingWorld,
  simulateLivingWorldYears,
} from '../engine/livingWorld.ts';
import type { GameState } from '../engine/state.ts';
import {
  type StoryletArc,
  advanceStoryletArc,
  buildStoryletArcs,
} from '../engine/storylets.ts';

interface DynastyHallProps {
  gameState: GameState;
}

const REGIONS = [
  'Silverbrook Vein',
  'Obsidian Foothills',
  'Dawnspire Coast',
  'Ashen Marches',
  'Frostveil Plateau',
] as const;

export function DynastyHall({ gameState }: DynastyHallProps) {
  const [clan, setClan] = useState<DynastyClanState>(() =>
    createInitialClanState(
      gameState.dynastyName,
      gameState.character.name,
      Math.max(1, gameState.character.realm),
    ),
  );
  const [livingWorld, setLivingWorld] = useState<LivingWorldState>(() =>
    createInitialLivingWorld(gameState.seed),
  );
  const [arcs, setArcs] = useState<readonly StoryletArc[]>(() =>
    buildStoryletArcs({
      dynastyName: gameState.dynastyName,
      rulerName: gameState.character.name,
      ancestorName: gameState.ancestors[0]?.name ?? 'the First Founder',
      relicName: gameState.artifacts[0]?.name ?? 'the Ancestral Sigil',
      spouseName:
        gameState.family.find((m) => m.relation === 'spouse')?.name ?? 'Lady Seraphina',
    }),
  );
  const [simYear, setSimYear] = useState<number>(gameState.worldYear);
  const [digest, setDigest] = useState<readonly string[]>([]);
  const [notice, setNotice] = useState<string>(
    'CK3 Immortal Clan, Capped-LOD Living World & Storylet Arcs Ready.',
  );

  const serializedKb = useMemo(() => {
    const bytes = new TextEncoder().encode(JSON.stringify({ clan, livingWorld })).length;
    return (bytes / 1024).toFixed(1);
  }, [clan, livingWorld]);

  const handleFoundBranch = () => {
    const parent = clan.branches[clan.branches.length - 1] ?? clan.branches[0]!;
    const region = REGIONS[clan.branches.length % REGIONS.length]!;
    const next = foundBranchClan({
      clan,
      seed: `${gameState.seed}:branch:${clan.branches.length}`,
      parentBranchId: parent.id,
      founderName: `Branch Elder #${clan.branches.length + 1}`,
      regionName: region,
      worldYear: simYear,
      headRealm: Math.max(1, gameState.character.realm + (clan.branches.length % 3)),
    });
    setClan(next);
    setNotice(`Founded ${next.branches[next.branches.length - 1]?.name}!`);
  };

  const handleSimCentury = (years: number) => {
    const nextYear = simYear + years;
    setSimYear(nextYear);
    setClan((c) => accumulateAncestralRenown(c, years));
    const lwRes = simulateLivingWorldYears({
      world: livingWorld,
      years,
      currentWorldYear: nextYear,
      era: Math.max(1, gameState.era),
      seed: gameState.seed,
    });
    setLivingWorld(lwRes.world);
    setDigest(lwRes.digest);
    setNotice(`Simulated +${years} years: ${lwRes.world.activeNpcs.length}/${ACTIVE_NPC_LOD_CAP} active NPCs, ${lwRes.world.totalArchivedCount} archived.`);
  };

  const handleStoryChoice = (arcId: string, choiceId: string) => {
    let outcomeMsg = '';
    setArcs((prev) =>
      prev.map((a) => {
        if (a.id !== arcId) return a;
        const res = advanceStoryletArc(a, choiceId);
        if (res.choice) {
          outcomeMsg = res.choice.outcomeText;
          if (res.choice.effects.renownDelta) {
            setClan((c) => ({
              ...c,
              ancestralRenown: c.ancestralRenown + (res.choice?.effects.renownDelta ?? 0),
            }));
          }
        }
        return res.arc;
      }),
    );
    if (outcomeMsg) setNotice(outcomeMsg);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold uppercase tracking-wider text-amber-400">
            CK3 Clan &amp; Living World
          </span>
          <span className="font-mono text-emerald-300">
            Renown: {clan.ancestralRenown.toLocaleString()}
          </span>
          <span className="font-mono text-slate-300">
            LOD: {livingWorld.activeNpcs.length}/{ACTIVE_NPC_LOD_CAP} NPCs · {serializedKb} KB
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleFoundBranch}
            className="rounded-lg bg-amber-500 px-2.5 py-1 font-semibold text-slate-950 hover:bg-amber-400"
          >
            + Found Branch Clan
          </button>
          <button
            type="button"
            onClick={() => handleSimCentury(50)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:bg-slate-700"
          >
            Sim +50y World
          </button>
        </div>
      </div>

      <p className="rounded border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-[11px] text-amber-300">
        {notice}
      </p>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Clan Branches & Patriarch Powers */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold uppercase tracking-wider text-amber-400">
              Clan Hierarchy ({clan.branches.length})
            </h3>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  const res = executePatriarchDecree(clan, 'call_all_to_war');
                  setClan(res.clan);
                  setNotice(res.message);
                }}
                className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-200"
              >
                Call to War
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = executePatriarchDecree(clan, 'end_feuds');
                  setClan(res.clan);
                  setNotice(res.message);
                }}
                className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-200"
              >
                End Feuds
              </button>
            </div>
          </div>

          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {clan.branches.map((b) => {
              const isPatriarch = b.id === clan.patriarchBranchId;
              return (
                <div
                  key={b.id}
                  className={`rounded-lg border p-2.5 ${
                    isPatriarch
                      ? 'border-amber-400/60 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-slate-100">{b.name}</span>
                    {isPatriarch && (
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        PATRIARCH
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {b.tier.replace(/_/g, ' ')} · Head: {b.branchHeadName} (R{b.branchHeadRealm}) · Purity {b.bloodlinePurityAvg}%
                  </p>
                </div>
              );
            })}
          </div>

          {/* 5-Tier Clan Legacy Trees */}
          <div className="space-y-1.5 border-t border-slate-800 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              5-Tier Clan Legacy Trees
            </p>
            {CLAN_LEGACY_TREES.map((t) => {
              const tier = clan.legacies[t.id];
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
                >
                  <div>
                    <p className="font-semibold text-slate-200">
                      {t.name} <span className="font-mono text-amber-300">T{tier}/5</span>
                    </p>
                    <p className="text-[10px] text-slate-400">{t.perTierBonus}</p>
                  </div>
                  <button
                    type="button"
                    disabled={tier >= 5}
                    onClick={() => {
                      const res = unlockClanLegacy(clan, t.id as ClanLegacyTreeId);
                      setClan(res.clan);
                      setNotice(res.reason);
                    }}
                    className="rounded bg-indigo-500/25 px-2 py-1 text-[10px] font-semibold text-indigo-200 disabled:opacity-40"
                  >
                    Unlock
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Stateful Multi-Stage Storylet Arcs */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Multi-Stage Storylet Arcs
          </h3>
          {arcs.map((arc) => {
            const stage = arc.stages.find((s) => s.stage === arc.currentStage);
            return (
              <div
                key={arc.id}
                className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-200">{arc.name}</span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {arc.completed ? 'CONCLUDED' : `Stage ${arc.currentStage}/${arc.stages.length}`}
                  </span>
                </div>
                {!arc.completed && stage && (
                  <>
                    <p className="font-medium text-slate-200">{stage.title}</p>
                    <p className="text-[11px] text-slate-400">{stage.body}</p>
                    <div className="space-y-1">
                      {stage.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => handleStoryChoice(arc.id, ch.id)}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-left text-[11px] text-slate-200 hover:border-amber-400/60"
                        >
                          {ch.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </section>

        {/* Autonomous Living World NPCs & Memorials */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Living World NPCs ({livingWorld.activeNpcs.length} Active · {livingWorld.totalArchivedCount} Archived)
          </h3>

          {digest.length > 0 && (
            <div className="rounded border border-indigo-500/30 bg-indigo-950/30 p-2 text-[11px] space-y-0.5">
              <p className="font-semibold text-indigo-200">Century Digest</p>
              {digest.map((line, i) => (
                <p key={i} className="text-slate-300">
                  • {line}
                </p>
              ))}
            </div>
          )}

          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {livingWorld.activeNpcs.slice(0, 15).map((npc) => (
              <div
                key={npc.id}
                className="rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1.5 text-[11px]"
              >
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-100">{npc.name}</span>
                  <span className="font-mono text-amber-300">R{npc.realm}</span>
                </div>
                <p className="text-slate-400">
                  {npc.role} · Age {npc.ageYears} · Luck {npc.luck} · {npc.lastEvent}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
