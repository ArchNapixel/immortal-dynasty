import { describe, expect, it } from 'vitest';
import {
  AWAKENING_PATHWAYS,
  ORIGIN_RELICS,
  STARTING_ORIGINS,
  advancePrologueTime,
  attemptAwakeningPathway,
  buildRootTestingCeremony,
  designateHeir,
  handleCharacterDeath,
  launchFrontierExpedition,
  performLifeActivity,
  resolveLifeEventPopup,
  resolveMonsterHuntOutcome,
  resolveMortalCrisis,
  seekMarriageAlliance,
  setActiveFocus,
  setHeirLaw,
  sireProgeny,
  trainMortalMartialArts,
} from './mortal.ts';
import { executeCalendarLeap } from './calendar.ts';
import { createInitialGameState } from './state.ts';

describe('mortal.ts — Phase 2 Mortal World, Awakening Pathways & Strict Heir Rule', () => {
  it('defines all 5 Starting Life Origins, 6 Origin Relics, and 5 Awakening Pathways', () => {
    expect(STARTING_ORIGINS).toHaveLength(5);
    expect(ORIGIN_RELICS).toHaveLength(6);
    expect(AWAKENING_PATHWAYS).toHaveLength(5);
  });

  it('triggers true Game Over and Dynasty Epitaph when dying with no living designated Heir', () => {
    const start = createInitialGameState({
      seed: 'no-heir-seed',
      founderOrigin: 'mortal_child',
      originRelic: 'true_mortal',
      dynastyName: 'House Fallen',
      founderName: 'Alden',
    });

    const ended = advancePrologueTime(start, 90);
    expect(ended.gameOver).toBe(true);
    expect(ended.epitaph).not.toBeNull();
    expect(ended.epitaph?.dynastyName).toBe('House Fallen');
    expect(ended.ancestors).toHaveLength(1);
    expect(ended.ancestors[0]?.name).toBe('Alden');
  });

  it('enforces Hardcore Solo-Founder Game Over even when living children exist', () => {
    let state = createInitialGameState({
      seed: 'hardcore-solo-seed',
      founderOrigin: 'mortal_noble',
      hardcoreSolo: true,
    });
    state = seekMarriageAlliance(state, false);
    state = sireProgeny(state);
    expect(state.family.filter((m) => m.relation === 'child')).toHaveLength(1);

    const dead = handleCharacterDeath(state, 'Slain in ambush');
    expect(dead.gameOver).toBe(true);
    expect(dead.epitaph?.hardcoreSolo).toBe(true);
  });

  it('transfers control strictly to the designated living Heir on death and enshrines the parent', () => {
    let state = createInitialGameState({
      seed: 'heir-transfer-seed',
      founderOrigin: 'mortal_noble',
      dynastyName: 'House Sterling',
      founderName: 'Marcus Sterling',
    });

    state = seekMarriageAlliance(state, true);
    state = sireProgeny(state);
    state = sireProgeny(state);

    const children = state.family.filter((m) => m.relation === 'child' && m.alive);
    expect(children).toHaveLength(2);

    // Manually designate the second child under Chosen Heir law
    const secondChild = children[1]!;
    state = designateHeir(state, secondChild.id);
    expect(state.heirLaw).toBe('chosen');
    expect(state.character.designatedHeirId).toBe(secondChild.id);

    // Parent dies — control transfers strictly to secondChild
    const nextGen = handleCharacterDeath(state, 'Lifespan Exhausted');
    expect(nextGen.gameOver).toBe(false);
    expect(nextGen.generation).toBe(2);
    expect(nextGen.character.id).toBe(secondChild.id);
    expect(nextGen.character.name).toBe(secondChild.name);
    expect(nextGen.ancestors).toHaveLength(1);
    expect(nextGen.ancestors[0]?.name).toBe('Marcus Sterling');

    // Switching heir law works deterministically
    const updatedLaw = setHeirLaw(nextGen, 'highest_talent');
    expect(updatedLaw.heirLaw).toBe('highest_talent');
  });

  it('accumulates Tier-0 Destiny Pity (Aether Resonance) and supports Fated Treasure & Forbidden Grafting pathways', () => {
    let state = createInitialGameState({
      seed: 'awakening-seed',
      founderOrigin: 'wandering_prodigy',
      originRelic: 'emerald_dew_vial',
    });

    // Forbidden grafting works at Rank >= 2 with Blood Karma & Cracked foundation
    const grafted = attemptAwakeningPathway(state, 'forbidden_grafting');
    expect(grafted.succeeded).toBe(true);
    expect(grafted.state.character.realm).toBe(1);
    expect(grafted.state.character.foundation).toBe('cracked');
    expect(grafted.state.character.bloodKarma).toBeGreaterThanOrEqual(45);

    // Train & expedition until Destiny Pity unlocks catalyst
    for (let i = 0; i < 4; i++) {
      state = launchFrontierExpedition({
        ...state,
        mortalWorld: { ...state.mortalWorld, activeCrisis: null },
      });
    }
    expect(state.mortalWorld.aetherResonance).toBeGreaterThanOrEqual(80);

    // Guarantee Fated Treasure Awakening once catalyst & gold are met
    const readyState = {
      ...state,
      mortalWorld: {
        ...state.mortalWorld,
        gold: 250,
        aetherResonance: 100,
        catalystUnlocked: 'fated_treasure' as const,
      },
    };
    const awakened = attemptAwakeningPathway(readyState, 'fated_treasure');
    expect(awakened.succeeded).toBe(true);
    expect(awakened.state.character.realm).toBe(1);
    expect(awakened.state.character.foundation).toBe('earth');
  });

  it('trains Mortal Martial Arts up to Rank 5 and unlocks Body-Path Shattering into Realm 1', () => {
    let state = createInitialGameState({
      seed: 'body-path-seed',
      founderOrigin: 'wandering_prodigy',
      originRelic: 'rune_tablet',
    });

    for (let i = 0; i < 8 && state.character.mortalRank < 5; i++) {
      state = trainMortalMartialArts({
        ...state,
        mortalWorld: { ...state.mortalWorld, activeCrisis: null },
      });
    }
    expect(state.character.mortalRank).toBe(5);

    const funded = {
      ...state,
      mortalWorld: { ...state.mortalWorld, gold: 250 },
    };
    const shattered = attemptAwakeningPathway(funded, 'body_path_shatter');
    expect(shattered.succeeded).toBe(true);
    expect(shattered.state.character.realm).toBe(1);
    expect(shattered.state.mortalWorld.rootQuality).toBe('mutant');
  });

  it('resolves Mortal Chasm crisis cleanly when paying tribute', () => {
    const base = createInitialGameState({
      seed: 'chasm-seed',
      founderOrigin: 'mortal_noble',
    });
    const withCrisis = {
      ...base,
      mortalWorld: {
        ...base.mortalWorld,
        activeCrisis: {
          id: 'chasm-1',
          kind: 'chasm_encounter' as const,
          year: 2,
          title: 'The Unbridgeable Chasm',
          description: 'A Realm 1 Ascendant demands tribute.',
          choices: [
            { id: 'kneel', label: 'Pay Tribute', hint: 'Survive' },
            { id: 'defy', label: 'Defy', hint: 'Fatal' },
          ],
        },
      },
    };

    const survived = resolveMortalCrisis(withCrisis, 'kneel');
    expect(survived.gameOver).toBe(false);
    expect(survived.mortalWorld.activeCrisis).toBeNull();
    expect(survived.mortalWorld.aetherResonance).toBe(15);
  });

  it('requires elapsed calendar time for passive Martial Tempering and Combat Trials for Rank 2+ bottlenecks', () => {
    let state = createInitialGameState({
      seed: 'focus-trial-seed',
      founderOrigin: 'mortal_noble', // Starts at Rank 2 (Footman)
    });
    state = setActiveFocus(state, 'martial_tempering');

    // Leap 5 years -> hits 100% mastery at Rank 2 and triggers Combat Trial bottleneck (no auto-rank-up!)
    const leaped = executeCalendarLeap(state, 5, { allowInterrupt: false });
    expect(leaped.state.worldYear).toBe(6);
    expect(leaped.state.character.mortalRank).toBe(2);
    expect(leaped.state.mortalWorld.rankTrialPending).toBe(true);

    // Winning the Combat Trial breaks the bottleneck into Rank 3 (Knight / Duelist)
    const promoted = resolveMonsterHuntOutcome(leaped.state, true, 'Alpha Frontier Beast');
    expect(promoted.character.mortalRank).toBe(3);
    expect(promoted.mortalWorld.rankTrialPending).toBe(false);
    expect(promoted.mortalWorld.activitiesRemaining).toBe(1);
  });

  it('starts Mortal Child at Age 0, fires Age 10 Testing Ceremony, restricts Trash Root to Handyman/Rogue, and allows Handyman climb', () => {
    let state = createInitialGameState({
      seed: 'age0-ceremony-seed',
      founderOrigin: 'mortal_child',
    });
    expect(state.character.ageYears).toBe(0);
    expect(state.mortalWorld.rootTested).toBe(false);

    // Aging 10 years triggers the Age 10 Aether Root Testing Ceremony popup
    const atTen = executeCalendarLeap(state, 10, { allowInterrupt: false }).state;
    expect(atTen.character.ageYears).toBe(10);
    expect(atTen.mortalWorld.pendingEvent?.kind).toBe('root_ceremony');

    // Trash / Impure root must NOT offer Great House Inner Disciple
    const trashCeremony = buildRootTestingCeremony(atTen, 'impure');
    expect(trashCeremony.choices.some((c) => c.id === 'join_great_inner')).toBe(false);
    expect(trashCeremony.choices.some((c) => c.id === 'join_handyman')).toBe(true);

    // Joining as Handyman puts character on Realm 1 L1 and lets them climb to Outer Disciple via Contribution
    const withTrashPopup = {
      ...atTen,
      mortalWorld: { ...atTen.mortalWorld, pendingEvent: trashCeremony },
    };
    state = resolveLifeEventPopup(withTrashPopup, 'join_handyman');
    expect(state.character.realm).toBe(1);
    expect(state.mortalWorld.orderRank).toBe('handyman');

    const readyToPromote = {
      ...state,
      mortalWorld: { ...state.mortalWorld, orderContribution: 120 },
    };
    const climbed = performLifeActivity(readyToPromote, 'order_promotion');
    expect(climbed.state.mortalWorld.orderRank).toBe('outer_disciple');
  });
});
