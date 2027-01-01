import { useMemo, useState } from 'react';
import { assessThreatIndex, generateRaidForce } from '../engine/adversaries.ts';
import { formatBigNum } from '../engine/bignum.ts';
import {
  type BattleDoctrine,
  type FormationId,
  type GrandBattleResult,
  type TerrainId,
  resolveGrandBattle,
} from '../engine/combat.ts';
import {
  type CitadelDomainState,
  ERA_CURRENCY_LABELS,
  ERA_CURRENCY_ORDER,
  STIPEND_PROFILES,
  type StipendTierId,
  bestowHero,
  computeLegionUpkeep,
  convertEraCurrencyUpward,
  createInitialDomainState,
  getStrongholdDef,
  upgradeStronghold,
} from '../engine/domain.ts';
import type { GameState } from '../engine/state.ts';
import { type ArmyForce, getTotalTroopCount } from '../engine/units.ts';

interface WarRoomProps {
  gameState: GameState;
}

export function WarRoom({ gameState }: WarRoomProps) {
  const [domain, setDomain] = useState<CitadelDomainState>(() => createInitialDomainState());
  const [legionCount, setLegionCount] = useState<number>(25_000);
  const [formation, setFormation] = useState<FormationId>('grand_blade_array');
  const [terrain, setTerrain] = useState<TerrainId>('open_plains');
  const [warElixirs, setWarElixirs] = useState<boolean>(true);
  const [emergencyBeacon, setEmergencyBeacon] = useState<boolean>(false);
  const [battleResult, setBattleResult] = useState<GrandBattleResult | null>(null);
  const [notice, setNotice] = useState<string>('Citadel Economy & Scale B Grand Commander Warfare Ready.');

  const stronghold = useMemo(() => getStrongholdDef(domain.strongholdTier), [domain.strongholdTier]);

  const playerForce: ArmyForce = useMemo(
    () => ({
      factionName: gameState.dynastyName,
      divisions: [
        {
          id: 'player-main',
          name: `${gameState.dynastyName} Vanguard Legion`,
          role: 'heavy',
          affinity: 'flame',
          realmTier: Math.max(1, gameState.character.realm),
          subRealm: Math.max(1, gameState.character.subRealm || 1),
          count: legionCount,
          gearMult: STIPEND_PROFILES[domain.stipend].gearMult,
          warElixirMult: warElixirs ? 1.18 : 1.0,
          morale: 80 + STIPEND_PROFILES[domain.stipend].moraleBonus,
        },
      ],
      apex: {
        id: gameState.character.id,
        name: gameState.character.name,
        realm: Math.max(1, gameState.character.realm),
        subRealm: Math.max(1, gameState.character.subRealm || 1),
        foundation: gameState.character.foundation,
        affinity: 'flame',
        tomeMult: 1.15,
        artifactMult: 1.15,
        domainMult: 1.1,
      },
      siegeCannons: 8,
      wardStrength: stronghold.wardStrength,
      hasHiddenProtector: domain.heroes.some((h) => h.role === 'shadow_protector'),
    }),
    [gameState, legionCount, domain.stipend, domain.heroes, warElixirs, stronghold.wardStrength],
  );

  const threat = useMemo(
    () =>
      assessThreatIndex({
        playerForce,
        era: Math.max(1, gameState.era),
        territoryCount: domain.territoryCount,
        treasureKarma: domain.treasureKarma,
      }),
    [playerForce, gameState.era, domain.territoryCount, domain.treasureKarma],
  );

  const upkeep = useMemo(
    () => computeLegionUpkeep(getTotalTroopCount(playerForce.divisions), domain.stipend),
    [playerForce.divisions, domain.stipend],
  );

  const runRaidBattle = () => {
    const raid = generateRaidForce({
      seed: `${gameState.seed}:raid:${gameState.worldYear}:${legionCount}`,
      playerForce,
      era: Math.max(1, gameState.era),
      territoryCount: domain.territoryCount,
      treasureKarma: domain.treasureKarma,
    });

    const doctrine: BattleDoctrine = {
      formation,
      formationTier: 3,
      targetPriority: 'break_morale',
      terrain,
      warElixirsEnabled: warElixirs,
      commitReserves: true,
      retreatThresholdPct: 25,
      emergencyBeaconArmed: emergencyBeacon,
    };

    const res = resolveGrandBattle({
      seed: `${gameState.seed}:battle:${raid.id}`,
      attacker: playerForce,
      defender: raid.enemyForce,
      doctrine,
    });

    setBattleResult(res);
    setNotice(`Resolved 4-Phase Clash vs. ${raid.name}: ${res.winner.toUpperCase()} (${res.powerBadgeLabel}).`);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Citadel Economy & Direct Bestowal */}
        <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                Citadel Economy
              </p>
              <h2 className="text-base font-bold text-slate-50">{stronghold.name}</h2>
              <p className="text-xs text-slate-400">{stronghold.description}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const res = upgradeStronghold(domain);
                setDomain(res.domain);
                setNotice(res.reason);
              }}
              className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
            >
              Upgrade
            </button>
          </div>

          {/* 5 Era Currencies + 1,000:1 Upward Conversion */}
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Era Currencies (1,000:1 Upward)</span>
              <button
                type="button"
                onClick={() => {
                  const res = convertEraCurrencyUpward(domain, 'aether_stones', 1);
                  setDomain(res.domain);
                  setNotice(res.reason);
                }}
                className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-amber-300 hover:bg-slate-700"
              >
                Convert 1,000 Stones → 1 Crystal
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ERA_CURRENCY_ORDER.slice(0, 4).map((cid) => (
                <div key={cid} className="rounded border border-slate-800 bg-slate-950/60 px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400">{ERA_CURRENCY_LABELS[cid]}</p>
                  <p className="font-mono text-xs font-semibold text-slate-100">
                    {formatBigNum(domain.treasury[cid])}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Stipend & Direct Bestowal */}
          <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Legion Stipend (Upkeep: {formatBigNum(upkeep)}/yr)</span>
              <div className="flex gap-1">
                {(['spartan', 'standard', 'lavish'] as StipendTierId[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setDomain((d) => ({ ...d, stipend: st }))}
                    className={`rounded border px-2 py-0.5 capitalize text-[11px] ${
                      domain.stipend === st
                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                        : 'border-slate-800 bg-slate-950 text-slate-400'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Direct Bestowal &amp; Named Elders
            </p>
            {domain.heroes.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2"
              >
                <div>
                  <p className="font-semibold text-slate-100">
                    {h.name} <span className="font-mono text-[11px] text-amber-300">R{h.realm} L{h.subRealm}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Role: {h.role.replace('_', ' ')} · Loyalty {h.loyalty}% · Gear {h.gearMult}×
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDomain((d) => bestowHero(d, h.id, { giftAetherStones: 200 }))
                  }
                  className="rounded bg-indigo-500/20 px-2 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/35"
                >
                  Bestow (200)
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Scale B: Grand Commander 4-Phase Warfare */}
        <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                Scale B · Grand Commander Warfare
              </p>
              <h2 className="text-base font-bold text-slate-50">
                Log-Power Index &amp; 4-Phase Battle Director
              </h2>
            </div>
            <div className="text-right font-mono text-[11px]">
              <p className="text-slate-300">
                Force Log-Power: <span className="text-amber-300">{threat.forceLogPowerIndex}</span>
              </p>
              <p className="text-slate-400">
                World Threat Floor: <span className="text-rose-300">{threat.worldThreatFloor}</span>
                {threat.disbandExploitBlocked && ' (Floor Active)'}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <label className="block">
              <span className="text-slate-400">Legion Troops: {legionCount.toLocaleString()}</span>
              <input
                type="range"
                min={0}
                max={stronghold.maxLegions}
                step={Math.max(500, Math.round(stronghold.maxLegions / 80))}
                value={Math.min(legionCount, stronghold.maxLegions)}
                onChange={(e) => setLegionCount(Number(e.target.value))}
                className="mt-1 w-full accent-amber-400"
              />
            </label>

            <label className="block">
              <span className="text-slate-400">Grand Formation</span>
              <select
                value={formation}
                onChange={(e) => setFormation(e.target.value as FormationId)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1"
              >
                <option value="shieldwall">Shieldwall</option>
                <option value="wedge">Wedge Charge</option>
                <option value="encircling_net">Encircling Net</option>
                <option value="grand_blade_array">Grand Blade Array</option>
              </select>
            </label>

            <label className="block">
              <span className="text-slate-400">Battlefield Terrain</span>
              <select
                value={terrain}
                onChange={(e) => setTerrain(e.target.value as TerrainId)}
                className="mt-1 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1"
              >
                <option value="open_plains">Open Plains</option>
                <option value="narrow_gorge">Narrow Gorge (Frontage Cap)</option>
                <option value="storm_peaks">Storm Peaks</option>
                <option value="citadel_siege">Citadel Siege</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={warElixirs}
                  onChange={(e) => setWarElixirs(e.target.checked)}
                  className="accent-amber-400"
                />
                War Elixirs (+18%)
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                <input
                  type="checkbox"
                  checked={emergencyBeacon}
                  onChange={(e) => setEmergencyBeacon(e.target.checked)}
                  className="accent-indigo-400"
                />
                Emergency Beacon Talisman
              </label>
            </div>

            <button
              type="button"
              onClick={runRaidBattle}
              className="rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950 hover:bg-amber-400"
            >
              Engage 4-Phase Raid Battle
            </button>
          </div>

          <p className="rounded border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-[11px] text-amber-300">
            {notice}
          </p>

          {battleResult && (
            <div className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-100">
                  Outcome: <span className="uppercase text-amber-300">{battleResult.winner}</span>
                </span>
                <span className="font-mono text-slate-400">{battleResult.powerBadgeLabel}</span>
              </div>
              {battleResult.phases.map((p) => (
                <div
                  key={p.phase}
                  className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-amber-300">
                    Phase {p.phase} — {p.title}
                  </p>
                  <p className="mt-0.5 text-slate-300">{p.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
