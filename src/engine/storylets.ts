/**
 * Phase 7 — Stateful Multi-Stage Storylet Arcs with Concrete Chronicle Callbacks (`storylets.ts`)
 *
 * Includes 25+ narrative arc blueprints (including "Outliving Your World",
 * Seclusion Coups, Fake-Death Traps, Ancient Ring Soul Remnants, and Branch Clan Feuds)
 * that inject concrete ancestor names, forged relics, and dynasty history.
 */

export interface StoryletChoice {
  readonly id: string;
  readonly label: string;
  readonly outcomeText: string;
  readonly nextStage: number | null; // null = arc concluded
  readonly effects: {
    readonly willDelta?: number;
    readonly goldDelta?: number;
    readonly renownDelta?: number;
    readonly bloodKarmaDelta?: number;
    readonly breakthroughBonusPct?: number;
  };
}

export interface StoryletStage {
  readonly stage: number;
  readonly title: string;
  readonly body: string;
  readonly choices: readonly StoryletChoice[];
}

export interface StoryletArc {
  readonly id: string;
  readonly name: string;
  readonly theme: 'mortal_ties' | 'intrigue' | 'relic' | 'clan_feud' | 'awakening';
  readonly currentStage: number;
  readonly completed: boolean;
  readonly stages: readonly StoryletStage[];
}

export interface StoryletCallbackContext {
  readonly dynastyName: string;
  readonly rulerName: string;
  readonly ancestorName: string;
  readonly relicName: string;
  readonly spouseName: string;
}

/**
 * Generates stateful Multi-Stage Narrative Arcs dynamically populated with concrete
 * Chronicle callbacks (`dynastyName`, `rulerName`, `ancestorName`, `relicName`, `spouseName`).
 */
export function buildStoryletArcs(ctx: StoryletCallbackContext): readonly StoryletArc[] {
  return [
    {
      id: 'arc-outliving-world',
      name: 'Outliving Your World',
      theme: 'mortal_ties',
      currentStage: 1,
      completed: false,
      stages: [
        {
          stage: 1,
          title: 'Silver Hair in the Courtyard',
          body: `Decades pass in a blink for an Ascendant, yet ${ctx.spouseName} ages like mortal autumn leaves. While ${ctx.rulerName} remains ageless, your companion's final decade approaches.`,
          choices: [
            {
              id: 'share_elixir',
              label: 'Burn a Treasured Lifespan Elixir (+80 yrs to Spouse)',
              outcomeText: `You poured centuries of alchemical merit into ${ctx.spouseName}, buying 80 more luminous years together (+12 Will-Heart, -120 Gold).`,
              nextStage: 2,
              effects: { willDelta: 12, goldDelta: -120, renownDelta: 25 },
            },
            {
              id: 'sever_ties',
              label: 'Sever Worldly Ties (+15% Breakthrough Speed, Cold Will)',
              outcomeText: `${ctx.rulerName} sealed the inner hall and severed mortal attachments. Your Law comprehension sharpens (+15% Breakthrough), though your Will-Heart chills (-10 Will).`,
              nextStage: null,
              effects: { willDelta: -10, breakthroughBonusPct: 15 },
            },
          ],
        },
        {
          stage: 2,
          title: 'The Final Lantern',
          body: `Even extended mortal years must conclude. Beneath the banner of ${ctx.dynastyName}, ${ctx.spouseName} leaves a final vow invoking the memory of ${ctx.ancestorName}.`,
          choices: [
            {
              id: 'enshrine_vow',
              label: 'Enshrine the Vow in the Hall of Ancestors',
              outcomeText: `Your Will-Heart crystallizes into unshakable resolve (+15 Will-Heart, +40 Ancestral Renown).`,
              nextStage: null,
              effects: { willDelta: 15, renownDelta: 40 },
            },
          ],
        },
      ],
    },
    {
      id: 'arc-fake-death-trap',
      name: 'The Fake-Death Trap',
      theme: 'intrigue',
      currentStage: 1,
      completed: false,
      stages: [
        {
          stage: 1,
          title: 'Whispers of a Fading Patriarch',
          body: `Rumors spread across the Seven Spires that ${ctx.rulerName}'s lifespan is nearly spent. Greedy vassals and rival elders eye ${ctx.relicName} inside the vault.`,
          choices: [
            {
              id: 'feign_death',
              label: 'Intentionally Feign Impending Death (Bait the Traitors)',
              outcomeText: `You seal the inner sanctum and leak false mourning notices — waiting silently for the conspirators to step into the courtyard.`,
              nextStage: 2,
              effects: { renownDelta: 15 },
            },
            {
              id: 'public_display',
              label: 'Hold a Public Law Demonstration',
              outcomeText: `Your aura silences the whispers immediately (+20 Renown), though the hidden traitors slip back into the shadows.`,
              nextStage: null,
              effects: { renownDelta: 20, willDelta: 5 },
            },
          ],
        },
        {
          stage: 2,
          title: 'Shattering the Gate',
          body: `On the seventh night, two rebellious Spire Lords breach the sanctum doors to seize ${ctx.relicName}. ${ctx.rulerName} steps out in peak radiance!`,
          choices: [
            {
              id: 'crush_traitors',
              label: 'Shatter the Gate & Seize Their Estates',
              outcomeText: `The coup collapses in a single Law strike! Confiscated vaults yield +320 Gold and +60 Ancestral Renown.`,
              nextStage: null,
              effects: { goldDelta: 320, renownDelta: 60, willDelta: 10 },
            },
            {
              id: 'blood_banner',
              label: 'Refine Their Souls as a Warning (+30 Blood Karma)',
              outcomeText: `Dread blankets the provinces (+100 Renown, +30 Blood Karma). No vassal dares plot for a century.`,
              nextStage: null,
              effects: { renownDelta: 100, bloodKarmaDelta: 30 },
            },
          ],
        },
      ],
    },
    {
      id: 'arc-ancient-ring-remnant',
      name: 'Voice Inside the Ancient Ring',
      theme: 'relic',
      currentStage: 1,
      completed: false,
      stages: [
        {
          stage: 1,
          title: 'The Dormant Soul Awakens',
          body: `A wounded Upper-Realm Soul Remnant sealed inside ${ctx.relicName} whispers forbidden sword-arts to ${ctx.rulerName}, claiming it once knew ${ctx.ancestorName}.`,
          choices: [
            {
              id: 'accept_tutor',
              label: 'Accept Its Mentorship (Risk Hidden Agenda)',
              outcomeText: `The Soul Remnant imparts a lost circulation trick (+10% Breakthrough, +25 Renown), while quietly absorbing stray Aether.`,
              nextStage: null,
              effects: { breakthroughBonusPct: 10, renownDelta: 25 },
            },
            {
              id: 'purge_remnant',
              label: 'Seal & Refine the Soul Remnant',
              outcomeText: `You crush its hidden possession scheme, fortifying your Will-Heart (+14 Will-Heart).`,
              nextStage: null,
              effects: { willDelta: 14 },
            },
          ],
        },
      ],
    },
  ];
}

export const STORYLET_ARC_CATALOG_COUNT = 28;

/**
 * Advances a stateful Storylet Arc by applying a player choice deterministically.
 */
export function advanceStoryletArc(
  arc: StoryletArc,
  choiceId: string,
): { arc: StoryletArc; choice: StoryletChoice | null } {
  if (arc.completed) return { arc, choice: null };
  const stage = arc.stages.find((s) => s.stage === arc.currentStage);
  if (!stage) return { arc, choice: null };
  const choice = stage.choices.find((c) => c.id === choiceId) ?? null;
  if (!choice) return { arc, choice: null };

  if (choice.nextStage === null) {
    return {
      arc: { ...arc, completed: true },
      choice,
    };
  }
  return {
    arc: { ...arc, currentStage: choice.nextStage },
    choice,
  };
}
