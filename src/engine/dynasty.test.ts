import { describe, expect, it } from 'vitest';
import {
  accumulateAncestralRenown,
  createInitialClanState,
  executePatriarchDecree,
  foundBranchClan,
  unlockClanLegacy,
} from './dynasty.ts';
import { inheritGenetics } from './genetics.ts';
import {
  ACTIVE_NPC_LOD_CAP,
  createInitialLivingWorld,
  simulateLivingWorldYears,
} from './livingWorld.ts';
import { advanceStoryletArc, buildStoryletArcs } from './storylets.ts';

describe('Phase 7 — CK3 Clans, Genetics, Capped-LOD Living World & Storylets', () => {
  it('inherits Ancient Bloodlines & Aether Roots with sub-clan dilution and legacy purity bonus', () => {
    const childMain = inheritGenetics({
      seed: 'gen-main-1',
      parentA: {
        aetherRoot: 'single_celestial',
        bloodline: 'azure_dragon_vein',
        bloodlinePurity: 85,
        cultivationSpeedMult: 2.5,
      },
      parentB: {
        aetherRoot: 'dual_triple',
        bloodline: 'azure_dragon_vein',
        bloodlinePurity: 70,
        cultivationSpeedMult: 1.8,
      },
      bloodlineLegacyTier: 3,
      isDistantSubClan: false,
    });

    const childSub = inheritGenetics({
      seed: 'gen-main-1',
      parentA: {
        aetherRoot: 'single_celestial',
        bloodline: 'azure_dragon_vein',
        bloodlinePurity: 85,
        cultivationSpeedMult: 2.5,
      },
      parentB: {
        aetherRoot: 'dual_triple',
        bloodline: 'azure_dragon_vein',
        bloodlinePurity: 70,
        cultivationSpeedMult: 1.8,
      },
      bloodlineLegacyTier: 0,
      isDistantSubClan: true,
    });

    expect(childMain.bloodline).toBe('azure_dragon_vein');
    expect(childMain.bloodlinePurity).toBeGreaterThan(childSub.bloodlinePurity);
  });

  it('tracks Main -> Branch -> Sub-Clans, automatic Dynasty Patriarch authority & 5-Tier Legacies', () => {
    let clan = createInitialClanState('House Valen', 'Caelum Valen', 5);
    clan = foundBranchClan({
      clan,
      seed: 'branch-1',
      parentBranchId: clan.branches[0]!.id,
      founderName: 'Elder Lyra',
      regionName: 'Silverbrook Vein',
      worldYear: 60,
      headRealm: 12, // Stronger than main clan -> automatically claims Dynasty Patriarch!
    });
    expect(clan.branches).toHaveLength(2);
    expect(clan.branches[1]?.tier).toBe('branch_clan');
    expect(clan.patriarchBranchId).toBe(clan.branches[1]?.id);

    // Splinter into Distant Sub-Clan
    clan = foundBranchClan({
      clan,
      seed: 'sub-1',
      parentBranchId: clan.branches[1]!.id,
      founderName: 'Cousin Dorian',
      regionName: 'Frostveil Plateau',
      worldYear: 180,
      headRealm: 6,
    });
    expect(clan.branches[2]?.tier).toBe('distant_sub_clan');

    clan = accumulateAncestralRenown(clan, 25);
    const unlocked = unlockClanLegacy(clan, 'bloodline_purity');
    expect(unlocked.unlocked).toBe(true);
    expect(unlocked.clan.legacies.bloodline_purity).toBe(1);

    const war = executePatriarchDecree(unlocked.clan, 'call_all_to_war');
    expect(war.clan.warCallActive).toBe(true);
  });

  it('advances multi-stage Storylet Arcs with concrete Chronicle callbacks', () => {
    const arcs = buildStoryletArcs({
      dynastyName: 'House Valen',
      rulerName: 'Caelum',
      ancestorName: 'Founder Aldric',
      relicName: 'Emerald Dew Vial',
      spouseName: 'Lady Isolde',
    });

    const fakeDeath = arcs.find((a) => a.id === 'arc-fake-death-trap')!;
    expect(fakeDeath.stages[0]?.body).toContain('Emerald Dew Vial');

    const step1 = advanceStoryletArc(fakeDeath, 'feign_death');
    expect(step1.arc.currentStage).toBe(2);
    expect(step1.arc.completed).toBe(false);

    const step2 = advanceStoryletArc(step1.arc, 'crush_traitors');
    expect(step2.arc.completed).toBe(true);
    expect(step2.choice?.effects.goldDelta).toBe(320);
  });

  it('GATE: multi-century soak test with active Branch Clans stays strictly <500KB serialized and <= LOD cap', () => {
    let clan = createInitialClanState('House Soak', 'Founder', 10);
    let world = createInitialLivingWorld('soak-phase-7');

    for (let century = 1; century <= 6; century++) {
      const year = century * 100;
      clan = foundBranchClan({
        clan,
        seed: `soak-branch-${century}`,
        parentBranchId: clan.branches[0]!.id,
        founderName: `Branch Head ${century}`,
        regionName: `Frontier Sector ${century}`,
        worldYear: year,
        headRealm: 10 + century,
      });
      clan = accumulateAncestralRenown(clan, 100);

      const res = simulateLivingWorldYears({
        world,
        years: 100,
        currentWorldYear: year,
        era: Math.min(10, Math.ceil(century / 2)),
        seed: 'soak-phase-7',
      });
      world = res.world;
      expect(world.activeNpcs.length).toBeLessThanOrEqual(ACTIVE_NPC_LOD_CAP);
    }

    const serializedBytes = new TextEncoder().encode(JSON.stringify({ clan, world })).length;
    expect(serializedBytes).toBeLessThan(500 * 1024);
    expect(world.totalArchivedCount).toBeGreaterThan(0);
  });
});
