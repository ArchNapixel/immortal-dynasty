# Immortal Dynasty — 10-Phase Granular Development Roadmap

> **Repository:** https://github.com/ArchNapixel/immortal-dynasty  
> **Master Spec:** [ARCHITECTURE.md](./ARCHITECTURE.md)  
> **Rule:** Every phase is a tight, independently testable milestone committed and pushed to GitHub before starting the next.

---

## Phase 1 — Project Scaffold & Core Math Engine
**Focus:** Deterministic foundation that can scale safely across 100 realms and 1,000 stages.
- Scaffold TypeScript + Vite + React + Tailwind + Vitest project (Vercel-ready).
- `bignum.ts` — Normalized `mantissa × 10^exp` math (`1 <= m < 10`), compact string serialization, relative power badges.
- `prng.ts` — Deterministic split-stream seeded PRNG.
- `realms.ts` — Full **100 Major Realms × 10 Sub-Realms (1,000 statted stages)** + Tier 0 Martial Arts ranks.
- `state.ts` — Versioned `GameState` (`schemaVersion: 1`), IndexedDB auto-save, compressed save string export/import.
- **Gate:** Unit tests verify zero `NaN`/`Infinity` up to Realm 100, exact seed replay, and clean `npm run build`.

---

## Phase 2 — Mortal World, Lifespan & Strict Heir Rule
**Focus:** The Book 1 prologue—mortality, the Martial Arts chasm, and passing the flame.
- **Starting Life Origins:** Mortal Child, Mortal Noble Heir, Wandering Martial Prodigy, Minor Order Initiate, Immortal-Born Child, plus 6 Founder Origin Relics.
- **Tier 0 Mortal World:** Feudal wars, famines, plagues, and the unbridgeable Martial Arts chasm.
- **5 Mortal-to-Immortal Awakening Pathways** + hidden **Tier-0 Destiny Pity** meter.
- **Strict Designated-Heir Rule & Zero Plot Armor:** Live lifespan clock, permanent individual death, character transfer strictly to your designated living Heir, and Dynasty Epitaph on Game Over.
- **Gate:** Playable Mortal-to-Realm-1 prologue loop in the browser with Heir transfer tested.

---

## Phase 3 — Analytical Calendar, Storyteller & Breakthroughs
**Focus:** Variable time-skips, compounding risk, and high-stakes cultivation breakthroughs.
- `calendar.ts` — Era-adaptive Time-Skip Bar (`+1d` to `+1,000y` / `+1 Great Eon`), `O(1)` analytical macro-ticks + Poisson event sampling, Web Worker offload, compounding catastrophe risk, Unattended Drift, 1-crisis interrupt budget.
- **World-Will Storyteller** profiles (*Balanced Order, Ruthless Heavens, Chaotic Fate*).
- `will.ts` — Will-Heart (`0–100`), Inner Demons, Righteous/Dark/Unorthodox alignment, Karma/Merit ledger, Desperate Lifespan Gambits.
- **Breakthroughs:** Foundation Grades (`Cracked → Chaos`), **Active Tribulation Artifact Sacrifices**, and **Non-Lethal Scars**.
- **Gate:** Headless soak test verifies `+1,000 Year` leap runs in `<16ms` with zero drift.

---

## Phase 4 — Personal Turn-Based Combat (`duel.ts`)
**Focus:** Direct RPG combat whenever your character fights personally.
- Live combat bars (`Vitality`, `Aether`, `Posture/Guard`, `Will Stability`, `Alchemical Toxicity`) and **Telegraphed Enemy Intent**.
- **6 Core Turn Verbs:** Techniques/Martial Arts, Guard/Parry/Evade, Artifacts/Talismans, Elixirs, Bonded Spirit Beast sub-turn, Domain/Trump Card/Escape.
- Exact `BigNum` damage & Posture-break formulas + Mortal Chasm suppression.
- **Heavenly Tribulations as Multi-Wave Survival Duels.**
- **Gate:** Playable Personal Duel & Tribulation survival interface verified across mortal and cultivator matchups.

---

## Phase 5 — Citadel Economy, Legions & Grand Commander Warfare
**Focus:** Scaling from a lone founder to commanding millions of troops.
- `domain.ts` *(core)* — Stronghold tiers (`Leyline Camp → Immortal Dynasty`), Era-tiered currencies, **Direct Bestowal & Mentoring**, **Legion Doctrines & Rank Stipends**, Regent standing presets.
- `units.ts` + `adversaries.ts` *(core)* — Million-scale aggregate legions, **Log-Power Index**, World Threat Floor, Surprise Raid Director.
- `combat.ts` — **4-Phase Grand Commander Warfare** (Vanguard/Siege → Legion Counter-Triangle + Exponent-Compressed Formations → Apex Sky Duel dropping straight into Phase 4 Personal Combat when you lead → Morale Rout & Sky-to-Ground Spillover).
- **Zero Plot Armor Warfare:** Total encirclement annihilation, **Hidden Protectors**, and **Symmetric Emergency Allied Interventions**.
- **Gate:** Automated battle tests verify encirclement annihilation, formation compression, and raid scaling without disband exploits.

---

## Phase 6 — Crafting, Tomes, Leylines & Provenance Lore
**Focus:** Deep 10-tier progression economy without late-game busywork.
- `alchemy.ts` — 6 elixir categories × 10 tiers × 5 purity grades, Alchemical Toxicity, crucibles.
- `forging.ts` — 10-tier Hero & Legion armaments/warships, Eternal Flames, Artifact Tribulations.
- `manuals.ts` — 10-tier Ascension Tomes, Grand Archive, comprehension & contribution gates.
- **Manual-to-Automated Mastery Graduation** (automate mastered recipe tiers via assigned disciples).
- **Fivefold Leyline Harmony** (`Verdant → Flame → Stone → Iron → Tide`) + Vein Depletion.
- `treasures.ts` — Procedural relic spawning, Celestial Omens, Treasure Karma, and *Dwarf Fortress*-style **Provenance Lore**.
- **Gate:** Crafting, bestowal, and automation pipelines verified with `schemaVersion` save migration (`v1 → v2`).

---

## Phase 7 — CK3 Immortal Clan, Living World & Storylet Arcs
**Focus:** A living, multi-generational world that breathes during every time-skip.
- `dynasty.ts` — CK3 **Main Clan → Branch Clans → Distant Sub-Clans**, Branch Head vs. Dynasty Patriarch powers, Ancestral Renown, 5-tier Clan Legacy Trees.
- `genetics.ts` — Aether Roots, Mutant affinities, hereditary Ancient Bloodlines (`1%–100%` purity).
- `livingWorld.ts` — Capped-LOD (`80–120` active named NPCs) autonomous lives, good fortunes, misfortunes, relationships, Memorial archival.
- `storylets.ts` — 25–40 stateful **Multi-Stage Narrative Arcs** with Chronicle callbacks (including *"Outliving Your World"* mortal-tie dilemmas, Seclusion Coups, and Fake-Death Traps).
- **Gate:** Multi-century soak test with active Branch Clans stays `<500KB` serialized.

---

## Phase 8 — Spirit Beasts, Endless Map, Secret Realms & Trade
**Focus:** Exploration, world ecology, pet bonding, and living regional markets.
- `beasts.ts` — 100-realm Spirit Beast ecology, Beast Tides, crafting drops, **Catching & Pet Bonding** (Personal Mount, Citadel Guardian, Gifted to Heirs/Disciples), Beast-King Domains.
- `world.ts` — Delta-only endless seeded map with Threat Rings and zoom tiers.
- `secretRealms.ts` — **Realm-Capped Pocket Dimensions** & multi-stage expedition delves.
- **Regional Supply, Demand & Trade Caravans** (*Mount & Blade*-inspired dynamic war pricing).
- **Gate:** Exploration, beast capture/gifting, and delta-only map persistence verified.

---

## Phase 9 — Grand Diplomacy, Nemesis Pyramid & World Events
**Focus:** Political depth, blood-feuds, and calendar-driven spectacles.
- `diplomacy.ts` — Relation/Fear/Trust/Prestige matrix, Trade Pacts, Alliances, **Binding World-Will Oaths**, **Subjugated Vassal Kingdoms** (tributes, auxiliary legions, rebellion risk).
- **Blood-Feud Escalation Chains** (`Arrogant Scion → Protector → Elder → Awakened Ancestor`) & Seven Spires internal politics.
- `adversaries.ts` *(full)* — *Shadow of War* **Nemesis Command Pyramid** (promotions, counter-traits, spies & turncoats).
- `events.ts` — Calendar **Grand Tournaments** & **Cross-House Auctions** with rival bidding and post-auction karma.
- **Gate:** Diplomacy, vassal rebellions, and Nemesis promotion chains verified in multi-era runs.

---

## Phase 10 — Cosmic Endgame (Realms 21–100), Polish & Vercel Launch
**Focus:** Making Eras III–X feel like distinct mythic epochs and shipping live to Vercel.
- **Planar Ascension** (Solo vs. Immortal Ark, Lower-Plane Branches, Upper-Plane Suppression) & **World Aether Cycles** (Golden / Waning / Cataclysm).
- **Mid-Era 5-Realm Rites** & **Late-Era Ancestral Bloodline Awakening**.
- **Upper-Era Macro-Systems:** Immortal Council & Edicts (Era V), Devotion & Tithe-Faith Economy (Era VI), Cosmic Thrones & Conceptual Warfare (Era VII), Soul-Core Inner-Universe (Era VIII), River-of-Time Interventions & Law Erosion (Era IX), Final World-Will Crisis (Era X).
- **UI/UX Polish:** Progressive disclosure verification, color-coded deltas, search/filters, mobile responsiveness, keyboard shortcuts, shareable Seed & Epitaph cards.
- **Final Gate & Launch:** Full `50 seeds × 10,000 years` Realm 1→100 soak test + production **Vercel** deploy connected to `ArchNapixel/immortal-dynasty` *(optional Neon Postgres cloud sync ready for post-launch if desired)*.
