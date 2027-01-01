import { useState } from 'react';
import {
  type NemesisOfficer,
  createInitialNemesisPyramid,
  plantSpyInPyramid,
  promoteNemesisSurvivor,
} from '../engine/adversaries.ts';
import {
  BLOOD_FEUD_STAGE_LABELS,
  type RivalHouse,
  breakWorldWillOath,
  createInitialRivalHouses,
  createInitialSpires,
  escalateBloodFeud,
  evaluateVassalRebellion,
  swearWorldWillOath,
} from '../engine/diplomacy.ts';
import {
  type AuctionLot,
  createAuctionLot,
  resolveCrossHouseAuction,
  runGrandTournament,
} from '../engine/events.ts';
import type { GameState } from '../engine/state.ts';

interface DiplomacyCourtProps {
  gameState: GameState;
}

export function DiplomacyCourt({ gameState }: DiplomacyCourtProps) {
  const [houses, setHouses] = useState<readonly RivalHouse[]>(() =>
    createInitialRivalHouses(Math.max(1, gameState.era)),
  );
  const [spires] = useState(() => createInitialSpires());
  const [pyramid, setPyramid] = useState<readonly NemesisOfficer[]>(() =>
    createInitialNemesisPyramid('Crimson-Vein Dominion', Math.max(1, gameState.character.realm)),
  );
  const [lot, setLot] = useState<AuctionLot>(() =>
    createAuctionLot(`${gameState.seed}:auction:1`, Math.max(1, gameState.era)),
  );
  const [bidAmount, setBidAmount] = useState<number>(lot.startingBid + 100);
  const [notice, setNotice] = useState<string>(
    'Grand Diplomacy, Vassals, Blood-Feuds, Nemesis Pyramid & World Events Ready.',
  );

  const updateHouse = (id: string, next: RivalHouse) => {
    setHouses((prev) => prev.map((h) => (h.id === id ? next : h)));
  };

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-amber-300">
        {notice}
      </p>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Rival Houses, Vassals, World-Will Oaths & Blood-Feuds */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs lg:col-span-5">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Houses, Vassals &amp; Blood-Feuds
          </h3>

          {houses.map((h) => (
            <div key={h.id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-100">{h.name}</span>
                <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] uppercase text-amber-300">
                  {h.pact.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Rel {h.relation} · Fear {h.fear} · Trust {h.trust} · Blood-Feud:{' '}
                <span className="text-rose-300">{BLOOD_FEUD_STAGE_LABELS[h.bloodFeudStage]}</span>
              </p>

              <div className="flex flex-wrap gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    updateHouse(h.id, swearWorldWillOath(h));
                    setNotice(`Swore Binding World-Will Oath with ${h.name}.`);
                  }}
                  className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-emerald-200"
                >
                  World-Will Oath
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = breakWorldWillOath(h);
                    updateHouse(h.id, res.house);
                    setNotice(res.message);
                  }}
                  className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-rose-200"
                >
                  Break Pact
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = escalateBloodFeud(h);
                    updateHouse(h.id, res.house);
                    setNotice(`Blood-Feud vs. ${h.name} escalated: ${res.stageLabel} (+${res.threatRealmBoost} Realm threat)!`);
                  }}
                  className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-1 text-amber-200"
                >
                  Escalate Feud
                </button>
                {h.pact === 'vassal' && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = evaluateVassalRebellion({
                        house: h,
                        seed: `${gameState.seed}:vassal:${h.id}:${Date.now()}`,
                        squeezeExtraTribute: true,
                      });
                      updateHouse(h.id, res.house);
                      setNotice(res.message);
                    }}
                    className="rounded border border-indigo-500/40 bg-indigo-500/15 px-2 py-1 text-indigo-200"
                  >
                    Squeeze Tribute ({h.vassalRebellionRisk}% Risk)
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Seven Spires Internal Politics */}
          <div className="space-y-1 border-t border-slate-800 pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Seven Spires Internal Politics
            </p>
            {spires.map((s) => (
              <div key={s.id} className="flex justify-between rounded border border-slate-800 bg-slate-950/50 px-2 py-1 text-[11px]">
                <span className="text-slate-200">
                  {s.name} ({s.lordName})
                </span>
                <span className="font-mono text-slate-400">
                  Loy {s.loyalty}% · Amb {s.ambition}%
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Shadow-of-War Nemesis Command Pyramid */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs lg:col-span-4">
          <h3 className="font-semibold uppercase tracking-wider text-rose-400">
            Nemesis Command Pyramid
          </h3>
          {pyramid.map((o) => (
            <div
              key={o.id}
              className={`rounded-lg border p-2.5 space-y-1.5 ${
                o.isSpyTurncoat
                  ? 'border-indigo-400/60 bg-indigo-950/30'
                  : 'border-slate-800 bg-slate-950/70'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-100">{o.name}</span>
                <span className="font-mono text-[10px] uppercase text-rose-300">
                  {o.rank.replace('_', ' ')} · R{o.realm}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{o.grudgeMemory}</p>
              {o.counterTraits.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {o.counterTraits.map((t) => (
                    <span key={t} className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">
                      {t}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    setPyramid((prev) =>
                      promoteNemesisSurvivor(
                        prev,
                        o.id,
                        `${gameState.seed}:prom:${o.id}:${Date.now()}`,
                        `Escaped clash with ${gameState.character.name} and adapted tactics.`,
                      ),
                    );
                    setNotice(`${o.name} survived and was promoted with a new Counter-Trait!`);
                  }}
                  className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-amber-200"
                >
                  Simulate Escape &amp; Promote
                </button>
                <button
                  type="button"
                  disabled={o.isSpyTurncoat}
                  onClick={() => {
                    setPyramid((prev) => plantSpyInPyramid(prev, o.id));
                    setNotice(`Planted a Spy / Turncoat under ${o.name}!`);
                  }}
                  className="rounded border border-indigo-500/40 bg-indigo-500/15 px-2 py-0.5 text-indigo-200 disabled:opacity-40"
                >
                  {o.isSpyTurncoat ? 'Turncoat Planted' : 'Plant Spy'}
                </button>
              </div>
            </div>
          ))}
        </section>

        {/* Grand Tournaments & Cross-House Auctions */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4 text-xs lg:col-span-3">
          <div className="space-y-2">
            <h3 className="font-semibold uppercase tracking-wider text-amber-400">
              Grand Martial Tournament
            </h3>
            <p className="text-[11px] text-slate-400">
              3-round bracket for Ancestral Renown, Prestige &amp; Prodigy recruits.
            </p>
            <button
              type="button"
              onClick={() => {
                const res = runGrandTournament({
                  seed: `${gameState.seed}:tourn:${Date.now()}`,
                  entrantName: gameState.character.name,
                  entrantRealm: Math.max(1, gameState.character.realm),
                  tournamentTierRealm: Math.max(1, gameState.character.realm),
                });
                setNotice(
                  `Tournament (${res.roundsWon}/3 wins): +${res.renownEarned} Renown, +${res.prestigeEarned} Prestige${res.prodigyRecruited ? ` · Recruited ${res.prodigyRecruited}!` : ''}`,
                );
              }}
              className="w-full rounded-lg bg-amber-500 py-2 font-bold text-slate-950 hover:bg-amber-400"
            >
              Enter Grand Tournament
            </button>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <h3 className="font-semibold uppercase tracking-wider text-amber-400">
              Cross-House Auction
            </h3>
            <div className="rounded border border-slate-800 bg-slate-950/70 p-2.5 space-y-1">
              <p className="font-semibold text-indigo-200">{lot.itemName}</p>
              <p className="text-[11px] text-slate-400">
                Starting Bid: {lot.startingBid}g · Karma +{lot.treasureKarmaGain}
              </p>
            </div>
            <label className="block">
              <span className="text-slate-400">Max Bid (Gold)</span>
              <input
                type="number"
                value={bidAmount}
                onChange={(e) => setBidAmount(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const res = resolveCrossHouseAuction({
                  seed: `${gameState.seed}:bid:${lot.id}:${bidAmount}`,
                  lot,
                  playerMaxBid: bidAmount,
                  currentTreasureKarma: 40,
                });
                setNotice(res.summary);
                const nextLot = createAuctionLot(`${gameState.seed}:lot:${Date.now()}`, Math.max(1, gameState.era));
                setLot(nextLot);
                setBidAmount(nextLot.startingBid + 100);
              }}
              className="w-full rounded-lg bg-indigo-500 py-2 font-bold text-white hover:bg-indigo-400"
            >
              Place Bid
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
