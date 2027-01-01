import { useMemo, useState } from 'react';
import {
  type BeastAssignmentId,
  type BondedSpiritBeast,
  type WildSpiritBeast,
  assignBondedBeast,
  attemptBeastCapture,
  createInitialBeastKingDomains,
  harvestBeastDrops,
  spawnWildSpiritBeast,
} from '../engine/beasts.ts';
import {
  type DelveResult,
  SECRET_REALMS,
  runSecretRealmDelve,
} from '../engine/secretRealms.ts';
import type { GameState } from '../engine/state.ts';
import {
  type MapNodeDelta,
  type TradeCommodityId,
  applyMapNodeDelta,
  computeRegionalPrices,
  dispatchTradeCaravan,
  getWorldNode,
} from '../engine/world.ts';

interface WorldExplorerProps {
  gameState: GameState;
}

export function WorldExplorer({ gameState }: WorldExplorerProps) {
  const [deltas, setDeltas] = useState<Readonly<Record<string, MapNodeDelta>>>({});
  const [selectedCoord, setSelectedCoord] = useState<[number, number]>([0, 0]);
  const [wildBeast, setWildBeast] = useState<WildSpiritBeast>(() =>
    spawnWildSpiritBeast(`${gameState.seed}:beast:1`, 1, Math.max(1, gameState.era)),
  );
  const [bondedPets, setBondedPets] = useState<readonly BondedSpiritBeast[]>([]);
  const [delveResult, setDelveResult] = useState<DelveResult | null>(null);
  const [commodity, setCommodity] = useState<TradeCommodityId>('healing_elixirs');
  const [notice, setNotice] = useState<string>(
    'Delta-Only Endless Map, Spirit Beast Bonding, Realm-Capped Secret Realms & Caravans Ready.',
  );

  const beastKings = useMemo(
    () => createInitialBeastKingDomains(Math.max(1, gameState.era)),
    [gameState.era],
  );

  // 5x5 view window centered on (0,0)
  const gridNodes = useMemo(() => {
    const nodes = [];
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 2; x++) {
        nodes.push(getWorldNode(gameState.seed, x, y, deltas));
      }
    }
    return nodes;
  }, [gameState.seed, deltas]);

  const selectedNode = useMemo(
    () => getWorldNode(gameState.seed, selectedCoord[0], selectedCoord[1], deltas),
    [gameState.seed, selectedCoord, deltas],
  );

  const market = useMemo(() => computeRegionalPrices(selectedNode), [selectedNode]);

  const handleClaimNode = () => {
    setDeltas((prev) =>
      applyMapNodeDelta(prev, selectedNode.x, selectedNode.y, {
        ownerHouse: gameState.dynastyName,
        cleared: true,
      }),
    );
    setNotice(`Claimed ${selectedNode.name} (${selectedNode.key}) — Delta-only persisted!`);
  };

  const handleCapture = () => {
    const res = attemptBeastCapture({
      seed: `${gameState.seed}:cap:${wildBeast.id}:${bondedPets.length}`,
      beast: wildBeast,
      captorRealm: Math.max(1, gameState.character.realm),
      captorName: gameState.character.name,
      worldYear: gameState.worldYear,
    });
    setNotice(`${res.reason} (${Math.round(res.chance * 100)}% odds)`);
    if (res.captured && res.bonded) {
      setBondedPets((prev) => [res.bonded!, ...prev]);
    }
    setWildBeast(
      spawnWildSpiritBeast(
        `${gameState.seed}:beast:${Date.now()}`,
        Math.max(1, selectedNode.threatRing),
        Math.max(1, gameState.era),
      ),
    );
  };

  const handleHarvest = () => {
    const drops = harvestBeastDrops(wildBeast);
    setNotice(
      `Harvested ${wildBeast.species}: +${drops.monsterCores} Cores, +${drops.scales} Scales, +${drops.bloodEssence} Blood Essence.`,
    );
    setWildBeast(
      spawnWildSpiritBeast(
        `${gameState.seed}:beast:${Date.now()}`,
        Math.max(1, selectedNode.threatRing),
        Math.max(1, gameState.era),
      ),
    );
  };

  const handleReassignPet = (petId: string, assignment: BeastAssignmentId) => {
    const targetName =
      assignment === 'personal_mount'
        ? gameState.character.name
        : assignment === 'citadel_guardian'
          ? `${gameState.dynastyName} Citadel`
          : 'Designated Heir';
    setBondedPets((prev) =>
      prev.map((p) => (p.id === petId ? assignBondedBeast(p, assignment, targetName) : p)),
    );
    setNotice(`Assigned Spirit Beast to ${targetName} (${assignment.replace('_', ' ')}).`);
  };

  const handleCaravan = () => {
    const res = dispatchTradeCaravan({
      seed: `${gameState.seed}:caravan:${selectedNode.key}:${commodity}:${Date.now()}`,
      destination: selectedNode,
      commodity,
      units: 10,
      escortGuards: Math.max(5, gameState.mortalWorld.guards),
    });
    setNotice(res.summary);
  };

  const handleDelve = (specIndex: number) => {
    const spec = SECRET_REALMS[specIndex]!;
    const res = runSecretRealmDelve({
      seed: `${gameState.seed}:delve:${spec.id}:${Date.now()}`,
      realmSpec: spec,
      delverName: gameState.character.name,
      delverRealm: Math.max(1, gameState.character.realm),
      pushToInnerVault: true,
    });
    setDelveResult(res);
    setNotice(res.log[res.log.length - 1] ?? 'Delve complete.');
  };

  return (
    <div className="space-y-4">
      <p className="rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs text-amber-300">
        {notice}
      </p>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Delta-Only Endless Map */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-amber-400">
              Delta-Only Endless Map
            </h3>
            <span className="font-mono text-slate-400">
              Deltas Stored: {Object.keys(deltas).length}
            </span>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {gridNodes.map((n) => {
              const selected = n.x === selectedCoord[0] && n.y === selectedCoord[1];
              return (
                <button
                  key={n.key}
                  type="button"
                  onClick={() => setSelectedCoord([n.x, n.y])}
                  className={`rounded-lg border p-2 text-left text-[10px] transition ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15'
                      : n.ownerHouse
                        ? 'border-emerald-500/40 bg-emerald-950/30'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <p className="font-mono text-slate-400">
                    ({n.x},{n.y}) R{n.threatRing}
                  </p>
                  <p className="truncate font-semibold text-slate-200">{n.biome.split('_')[0]}</p>
                  {n.warActive && <span className="text-[9px] text-rose-400">WAR</span>}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-100">{selectedNode.name}</p>
                <p className="text-[11px] text-slate-400">
                  Threat Ring {selectedNode.threatRing} · {selectedNode.biome.replace('_', ' ')} · Owner:{' '}
                  {selectedNode.ownerHouse ?? 'Unclaimed'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClaimNode}
                className="rounded bg-emerald-500/90 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
              >
                Claim Node
              </button>
            </div>

            {/* Regional Market & Caravan */}
            <div className="border-t border-slate-800 pt-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Regional Market {market.warSurge ? '(WAR SCARCITY 2×!)' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleCaravan}
                  className="rounded bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950"
                >
                  Send Caravan
                </button>
              </div>
              <select
                value={commodity}
                onChange={(e) => setCommodity(e.target.value as TradeCommodityId)}
                className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px]"
              >
                <option value="healing_elixirs">Healing Elixirs ({market.prices.healing_elixirs}g)</option>
                <option value="legion_armaments">Legion Armaments ({market.prices.legion_armaments}g)</option>
                <option value="spirit_ores">Spirit Ores ({market.prices.spirit_ores}g)</option>
                <option value="spirit_herbs">Spirit Herbs ({market.prices.spirit_herbs}g)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Spirit Beasts & Pet Bonding */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs lg:col-span-4">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Spirit Beasts &amp; Pet Bonding
          </h3>

          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-100">{wildBeast.species}</span>
              <span className="font-mono text-amber-300">R{wildBeast.realm}</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Affinity: {wildBeast.affinity} · Weakened HP: {wildBeast.hpPct}%
              {wildBeast.isAlpha ? ' · ALPHA' : ''}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCapture}
                className="flex-1 rounded bg-indigo-500 py-1.5 font-semibold text-white hover:bg-indigo-400"
              >
                Soul-Bind Capture
              </button>
              <button
                type="button"
                onClick={handleHarvest}
                className="flex-1 rounded border border-slate-700 bg-slate-800 py-1.5 text-slate-200 hover:bg-slate-700"
              >
                Harvest Drops
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-slate-400">
              Bonded Pets ({bondedPets.length})
            </p>
            {bondedPets.length === 0 ? (
              <p className="text-[11px] text-slate-500">Capture a Spirit Beast to bond or gift to your Heir.</p>
            ) : (
              bondedPets.map((pet) => (
                <div key={pet.id} className="rounded border border-slate-800 bg-slate-950/60 p-2 text-[11px] space-y-1">
                  <p className="font-semibold text-emerald-300">
                    {pet.name} (Bond {pet.bondLevel})
                  </p>
                  <p className="text-slate-400">Assigned: {pet.assignedToName}</p>
                  <div className="flex gap-1">
                    {(['personal_mount', 'citadel_guardian', 'gifted_heir'] as BeastAssignmentId[]).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => handleReassignPet(pet.id, a)}
                        className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-amber-400"
                      >
                        {a.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-1 border-t border-slate-800 pt-2">
            <p className="text-[11px] font-semibold text-slate-400">Beast-King Domains</p>
            {beastKings.map((bk) => (
              <div key={bk.id} className="flex justify-between rounded border border-slate-800 bg-slate-950/60 px-2 py-1 text-[11px]">
                <span className="text-slate-200">{bk.name}</span>
                <span className="font-mono text-amber-300">R{bk.sovereignRealm} ({bk.pact})</span>
              </div>
            ))}
          </div>
        </section>

        {/* Realm-Capped Secret Realms */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs lg:col-span-3">
          <h3 className="font-semibold uppercase tracking-wider text-amber-400">
            Realm-Capped Secret Realms
          </h3>
          {SECRET_REALMS.map((sr, idx) => (
            <div key={sr.id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-slate-100">{sr.name}</span>
                <span className="font-mono text-[10px] text-amber-300">
                  R{sr.minEntryRealm}–{sr.maxEntryRealm}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{sr.rewardSummary}</p>
              <button
                type="button"
                onClick={() => handleDelve(idx)}
                className="w-full rounded bg-amber-500/90 py-1 font-semibold text-slate-950 hover:bg-amber-400"
              >
                Delve Pocket Dimension
              </button>
            </div>
          ))}

          {delveResult && (
            <div className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 p-2.5 text-[11px] space-y-1">
              <p className="font-semibold text-indigo-200">
                Delve Log ({delveResult.stagesCleared}/3 Stages)
              </p>
              {delveResult.log.map((l, i) => (
                <p key={i} className="text-slate-300">
                  • {l}
                </p>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
