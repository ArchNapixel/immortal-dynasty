# Immortal Dynasty — Master Game Design & Technical Architecture Bible

> **Genre:** Rule-Based Procedural High-Fantasy Cultivation, Kingdom & Dynasty Builder (100% Deterministic · Zero AI/LLM)  
> **Setting Tone:** Culturally **neutral High Fantasy** (kingdoms, knightly/arcane orders, mana/spirit veins, ancient citadels, astral realms) infused with deep 100-realm cultivation progression  
> **Playstyle:** Commander-style management from afar · Endless procedural realms · Variable calendar leaps · Mortal-to-Immortal ascent & strict Heir-Rule dynasty legacy  
> **Deployment:** Static TypeScript + Vite + React + Tailwind SPA on **Vercel** (personal website) with IndexedDB auto-save & compressed portable save strings

---

## 1. High-Level System Architecture

The simulation engine (`src/engine/`) is 100% pure, deterministic, seeded TypeScript decoupled from the UI (`src/ui/`). Heavy multi-century leaps run off the main thread in a Web Worker using analytical macro-ticks.

```mermaid
flowchart LR
    UI["3-Pane Web UI (Left / Center / Right)"] -->|"Orders, Policies & Era Leap"| Clock["Analytical Calendar & Storyteller Engine"]
    Clock -->|"O(1) Macro-Ticks + 1-Crisis Interrupt"| Core["Core Simulation Engine (Web Worker)"]
    Core --> Realms["100 Realms · Dao Heart · Breakthroughs"]
    Core --> Dynasty["CK3 Clan · Branch/Sub-Clans · Living World"]
    Core --> Economy["Era Currencies · Wu Xing Feng Shui · Trade"]
    Core --> Crafting["Alchemy · Forging · Manuals · Provenance Lore"]
    Core --> World["Plane Ascension · Secret Realms · Beasts · Treasures"]
    Core --> War["Log-Power Index · Nemesis Pyramid · 2-Layer Combat"]
    Core -->|"Chronicle Digest + IndexedDB Snapshot"| UI
```

---

## 2. Starting Life Origins, Mortal World & Strict Heir-Rule Mortality

### Flexible Starting Points in Life (Run Setup)
At world creation, choose where your bloodline begins:
- **Mortal Child (Commoner / Frontier Orphan):** Start at age 6–12 in a humble village with zero cultivation—survive mortal life, learn martial arts, and search for a rare gateway onto the Immortal Path.
- **Mortal Noble Heir:** Begin inside a feudal mortal house with guards, land, and court intrigue—still completely mortal until you uncover an Aether/Spirit Vein.
- **Wandering Martial Prodigy:** Start as a young mortal warrior already mastering mundane blade/body arts, facing mortal wars and rival warlords.
- **Initiate of a Minor Order:** Begin at the threshold of Realm 1 with basic cultivation guidance and a tiny stronghold.
- **Immortal-Born Child:** Born directly into an established high-realm bloodline with innate talent—skipping early mortal hardship, but immediately thrust into ruthless clan politics, blood-feuds, and high-tier enemies.

### Tier 0: The Mortal World & The Martial Arts Chasm
Before stepping onto the 100-Realm Cultivation Ladder, mortals inhabit a living, grounded **High-Fantasy Mortal World**:
- **Mortal Problems & Politics:** Feudal kingdoms, border wars, famines, plagues, bandit lords, succession crises, tax revolts, and caravan routes.
- **Mortal Martial Arts Ladder (`5 Mundane Ranks`):** *Novice → Footman → Knight / Duelist → Swordmaster → Peak Martial Grandmaster*.
- **The Unbridgeable Chasm:** Even the **Peak Mortal Martial Grandmaster** (the apex of mundane strength) **cannot defeat the weakest Realm 1 Layer 1 Cultivator**. Crossing from Mortal Martial Arts into True Cultivation is a momentous, world-altering threshold.

### Five Pathways From Mortality to Immortality (Novel-Depth Scenarios)
A mortal character may be born with **zero Spirit Root**. Because this is a text-first simulation with zero 3D graphics overhead, the engine supports deep, multi-scenario, novel-style pathways to cross the chasm:
1. **Generational Spirit Root Inheritance (The Bloodline Gamble):** Live a full mortal life building lands, wealth, and marital alliances (especially marrying into minor cultivator families). Raise children until a designated **Heir** is born with a latent Spirit Root—passing the torch so the next generation steps onto Realm 1.
2. **Fortuitous Treasure Awakening (*Qi-yu*):** Stumble upon a **Heavenly Spirit Fruit**, ancient **Aether Spring**, or hidden **Root-Ignition Elixir** during a mortal expedition, famine trek, or auction—forcibly awakening a Spirit Root mid-life.
3. **Forced Meridian Cleansing (Master Defying Heaven):** Win the favor, pity, or karmic debt of a passing High-Realm Elder or Eccentric Master who **forcibly defies the Heavenly Laws to carve a Spirit Root** into your body—often binding you to an oath, apprenticeship, or grueling baptism.
4. **Shattering Mortal Limits Through Flesh (Body-Path Entry):** Push **Peak Mortal Martial Grandmaster** to the brink using rare Spirit Beast blood baths and alchemy until your body forcibly cracks open **Realm 1 (Body Tempering)** through sheer physical tempering.
5. **Forbidden / Unorthodox Grafting:** Fuse a slain Spirit Beast core, awaken a dormant Soul Remnant relic, or swear a **Dark Pact**—instant entry onto the Immortal Path at the cost of heavy **Blood Karma**, **Inner Demons**, and a scarred Dao Heart.

> **Novel-Prose Storylet Engine:** Without 3D asset bottlenecks, every pathway, mortal war, clan intrigue, and fortuitous encounter renders as rich, state-aware procedural prose—weaving character names, traits, past Chronicle memories, and relationships into a living fantasy novel.

### Strict Designated-Heir Succession Rule (Character Transfer)
- **Live Lifespan Clock:** Every character tracks `ageYears / maxLifespanYears`, bound strictly to their personal Realm (mortal characters age out around ~70–90 years).
- **Strict Heir Rule:** You must formally designate **one living child/progeny** as your **Official Heir** (subject to your House/Clan's Heir Law—e.g., *Eldest Child*, *Highest-Talent Child*, or *Designated Chosen Heir*).
- **Character Transfer on Death:** When your current character dies (from lifespan, war, plague, or tribulation), **that individual is permanently dead** (enshrined in the Hall of Ancestors) and control transfers **strictly to your designated living Heir**.
- **True Game Over:** If you die with **no living designated Heir** (e.g., you had no children, or your designated heir died before you named a successor), your dynasty falls into **Game Over** *(optional Hardcore Solo-Founder toggle also available)*.
- **Desperate Lifespan Gambits (`<10%` Lifespan Remaining):** Available once on the Cultivation Path to prevent hopeless slow-motion death spirals:
  - **Blood-Burning Breakthrough:** Emergency breakthrough surge at the cost of a permanent *Soul/Dao Scar* until purged.
  - **Stasis Coffin Hibernation:** Freezes aging for centuries while your Kingdom/Order runs on Regent autopilot (high coup/rebellion risk).
  - **Corpse-Shedding Loose Immortal:** Survive a fatal tribulation by shedding your mortal shell—grants extra millennia at the cost of recurring **1,000-Year Extinction Tribulations**.

### Founder Origin Destiny ("Golden Finger" — Pick 1 at Run Start)
1. **Emerald Dew Vial (Alchemy):** Matures Spirit Herbs 100× faster; if exposed, triggers severe Treasure Karma.
2. **Cracked Dao Mirror (Wealth):** Duplicates Spirit Stones or Artifacts at a steep Qi/lifespan cost.
3. **Withered Patriarch's Ring (Mentor):** Houses a dormant Upper-Realm Soul Remnant who teaches Peak manuals—with a hidden agenda once it recovers 50% strength.
4. **Heaven-Defying Stone Tablet (Comprehension):** Boosts Dao Comprehension & Manual Evolution, but invites harsher Heavenly Tribulations.
5. **Crimson Slaughter Banner (Demonic):** Extracts fallen enemy souls into undead legion captains; permanent Blood Karma.
6. **True Mortal Root (Hardcore):** Zero cheat item; higher Heavenly Merit and a prestigious Dynasty Epitaph mark.

### Heavenly Dao Storyteller (*RimWorld*-Inspired Pacing)
Pick a deterministic pacing profile at world creation:
- **Balanced Dao (Steady Escalation):** Classic tension-and-recovery rhythm.
- **Ruthless Heavens (Calamity):** Tighter raid intervals, harsher Tribulations, faster Nemesis evolution.
- **Chaotic Karma (High Variance):** Wildly unpredictable swings between Golden Ages, Heavenly Treasures, and sudden Catastrophes.

---

## 3. 100 Major Realms × 10 Sub-Realms (1,000 Individually Statted Stages)

Every one of the **100 Major Realms** (`R = 1..100`) contains **10 Sub-Realms** (`S = 1..10`: Layers 1–9 + Layer 10 *Great Perfection*), totaling **1,000 distinct statted stages** powered by a normalized, overflow-proof **`BigNum`** (`1 <= m < 10`, integer `e`, serialized as `"4.25e67"`).

### Per-Stage Stat Block (All 1,000 Stages)
- **Combat Stats:** `Vitality (HP)`, `Qi Pool`, `Attack (Dao Force)`, `Defense (Body/Barrier)`, `Soul Sense`, `Combat Power (BP)`.
- **Progression Stats:** `Max Lifespan`, `Qi Required`, `Base Breakthrough Chance`, `Tribulation Intensity`.
- **Realm Archetype Weights:** Each Major Realm carries a unique stat focus (e.g., *Bone Forging* weights Vitality/Defense `1.35×`; *Soul Splitting* weights Soul Sense `1.5×`).
- **10-Sub-Realm Curve:** `1.0×` (Layer 1) → `1.18× → 1.40× → 1.68× → 2.02× → 2.45× → 3.00× → 3.70× → 4.60× → 6.00×` (Layer 10), followed by a Major Realm leap (`3×–10×`).

### Breakthrough Foundation Quality (*Amazing Cultivation Simulator*-Inspired)
At Major Realm breakthroughs, choose your gamble:
- `Cracked → Mortal → Earth → Heaven → Flawless → Chaos`
- Rushing a **Cracked** breakthrough saves your lifespan *now* at the cost of a lower future ceiling; gambling extra years to gather Heaven catalysts for a **Flawless/Chaos** foundation grants massive multipliers and **cross-realm fighting power**.

### The 10 Mythic Epochs (One New Macro-Mechanic Per Era, One Retired Chore)

| Era | Realms | 10 Hand-Crafted Major Realms | Lifespan Span | Retired Chore → New Mythic Verb |
| :--- | :---: | :--- | :--- | :--- |
| **I. Mortal Foundation** | 1–10 | 1. Body Tempering · 2. Meridian Opening · 3. Blood Ignition · 4. Bone Forging · 5. Marrow Cleansing · 6. Qi Sensing · 7. Qi Condensation · 8. Spirit Sea · 9. Foundation Establishment · 10. Purple Palace | 90 → 600 yrs | *Hands-on Survival:* Founding a Spirit Vein camp, lifespan panic, first sword cultivators. |
| **II. Core & Soul** | 11–20 | 11. Golden Core · 12. Nascent Soul · 13. Soul Splitting · 14. Spirit Transformation · 15. Void Refinement · 16. Body Integration · 17. Dharma Idol · 18. Mahayana · 19. Tribulation Crossing · 20. Half-Step Immortal | 800 → 25k yrs | *Camp micro automated →* **Peak Politics, Blood-Feuds, Vassals & Nascent Soul Escape**. |
| **III. Mortal-Shedding & Saint** | 21–30 | 21. Loose Immortal · 22. Earthly Saint · 23. Heavenly Saint · 24. Saint King · 25. Great Saint · 26. Quasi-Emperor · 27. Mortal Emperor · 28. Sovereign Sage · 29. Dao-Bearing Saint · 30. World-Shedding | 30k → 500k yrs | *Provincial logistics automated →* **Plane Ascension (Spirit Realm) & Heavenly Mandate Wars**. |
| **IV. True Immortal** | 31–40 | 31. Human Immortal · 32. Earth Immortal · 33. Spirit Immortal · 34. Heaven Immortal · 35. Profound Immortal · 36. Mystic Immortal · 37. Golden Immortal · 38. Taiyi Golden Immortal · 39. Daluo Golden Immortal · 40. Immortal Venerable | 1M → 50M yrs | *Mortal farming retired →* **Starfield Outposts, Lower-Realm Projection & Creating Secret Realms**. |
| **V. Immortal Sovereign** | 41–50 | 41. Immortal Lord · 42. Immortal Monarch · 43. Immortal King · 44. Immortal Emperor · 45. Celestial Sovereign · 46. Nine-Heavens Ruler · 47. Astral Paragon · 48. Star-Sea Overlord · 49. Supreme Immortal · 50. Quasi-Divine | 100M → 10B yrs | *Local diplomacy automated →* **Immortal Dao Council (*Stellaris*), Imperial Laws & World-Ship Fleets**. |
| **VI. Divine & Godhood** | 51–60 | 51. Demigod · 52. True God · 53. Spirit God · 54. High God · 55. God King · 56. God Emperor · 57. Heavenly God · 58. Ancient God · 59. Sovereign God · 60. Divine Ancestor | 10B yrs → Kalpas | *Spirit Stones retired →* **Incense & Faith Economy** from lower-plane vassals powering Divine Kingdoms. |
| **VII. Dao Comprehension** | 61–70 | 61. Dao Seeker · 62. Dao Sprout · 63. Dao Pillar · 64. Dao Harmonizer · 65. Dao Manifest · 66. Dao Master · 67. Dao Lord · 68. Dao Monarch · 69. Dao Emperor · 70. Dao Ancestor | Eons | *Stat duels evolve →* **Great Dao Seats & Conceptual Warfare** (severing enemy Karma or Laws). |
| **VIII. Primordial Chaos** | 71–80 | 71. Chaos Embryo · 72. Chaos Walker · 73. Chaos Forger · 74. Chaos Sovereign · 75. Primordial Fiendgod · 76. World Creator · 77. Universe Warden · 78. Multiverse Paragon · 79. Hongmeng Initiate · 80. Hongmeng Sovereign | Timeless (Tribulation-bound) | *Map bounds transcended →* **Dantian Inner-Universe Creation** (your dynasty lives inside you). |
| **IX. Omniversal Genesis** | 81–90 | 81. Origin Spark · 82. Origin Weaver · 83. Origin Monarch · 84. Genesis Architect · 85. River-of-Time Walker · 86. Fate Unbound · 87. Myriad-Realms Ruler · 88. Void-Sea Sovereign · 89. Supreme Transcendent · 90. Beyond-Heaven Lord | Ageless (Dao Decay risk) | *Aging replaced by **Dao Decay** →* **River of Time Interventions** against rival Beyond-Heaven Lords. |
| **X. Absolute Eternity** | 91–100 | 91. Eternal Spark · 92. Eternal Pillar · 93. Eternal Sovereign · 94. Infinite Paragon · 95. Boundless Emperor · 96. Primordial Source · 97. Absolute Origin · 98. Grand Dao Incarnate · 99. Supreme Eternity · 100. **Limitless Omniscient Dao** | Eternal (Cosmic Erasure only) | *Final Endgame Crisis →* **Severing or Merging with the Heavenly Dao Itself**. |

---

## 4. Dao Heart, Alignment, Karma & Soul Metaphysics (`dao.ts`)

- **Dao Heart (`0–100`) & Inner Demons (*Xinmo*):** Rushing realms, heavy Pill Poison, broken oaths, or watching beloved disciples/companions die inflicts **Inner Demons**. Low Dao Heart triggers *RimWorld*-style **Mental Breaks** (Qi-deviation rampage, desertion, or desperate enlightenment) and **Heart Demon Tribulations** referencing your actual Chronicle history.
- **Three Paths & Dual Karma Ledger (`Heavenly Merit` vs. `Blood Karma`):**
  - **Righteous Path:** Earns *Heavenly Merit* (softens Tribulations, boosts Luck) but binds you to **Face** and hypocritical alliances.
  - **Demonic Path:** Refines Blood Pills and Soul Banners for explosive growth—racking up *Blood Karma* that spawns **Crimson Extinction Lightning** and Righteous Crusades.
  - **Unorthodox Path:** Ruthless pragmatism—zero ideological shackles, zero allies when catastrophe strikes.
- **Personal Dao Intent & Dynamic Title:** Starting at Golden Core, your playstyle crystallizes a **Dao Intent** (*Dao of Unyielding Mountain, Dao of Slaughter, Dao of Myriad Elixirs*), unlocking a signature Sky-Duel **Domain** and evolving Chronicle **Dao Titles**.
- **Soul Remnants & Body Possession:** From Nascent Soul onward, survive bodily ruin as a wounded Soul Remnant (refine a Puppet Body or risk massive Karma via Body Possession). Defeated Nemeses can survive inside looted "Ancient Rings"—mentoring *or* body-snatching whichever disciple receives them.

---

## 5. Sect Economy, Wu Xing Feng Shui, Peak Politics & Regional Trade

### Era-Tiered Currencies & Resource Bucketing
- **5 Era Currencies** (lossy `1,000:1` upward conversion, preventing 100-realm inflation): `Spirit Stones` (I–II) → `Immortal Crystals` (III–V) → `Divine Source` (VI) → `Chaos Essence` (VII–VIII) → `Origin Qi` (IX–X).
- **Tiered Herbs & Ores (`1–10`):** UI displays only **Active Era ±1**; obsolete lower tiers auto-fold into a single **Mortal Surplus** pool paying low-tier legion upkeep.
- **Settlement Tiers:** `Spirit Camp → Mountain Hermitage → Outer Sect → Minor Sect → Great Sect → Holy Land → Immortal Dynasty`.

### Wu Xing (Five Elements) Feng Shui & Spirit Vein Depletion (*ACS*-Inspired)
- Align your Mountain Spirit Vein, Cultivation Manuals, Alchemy Cauldrons, and Forge Flames along the **Generating Cycle** (`Wood → Fire → Earth → Metal → Water → Wood`) for compounding Qi & crafting multipliers; clashing elements cause Qi friction.
- **Spirit Vein Depletion:** Supporting million-scale legions drains a Spirit Vein over time unless nurtured or expanded—giving you an organic reason to conquer richer veins.

### Internal Peak Politics, Sect Decrees & Fake-Death Traps
- **Seven Peaks & Hall Lords:** Larger sects divide into competing Peaks (*Sword Peak, Pill Peak, Forge Peak, Beast Peak, Law Hall*), each led by an ambitious Elder.
- **4 Tunable Sect Laws:** *Recruitment Policy*, *Meritocracy vs. Bloodline Allocation*, *Mortal Levy Rate*, and *Sect Alignment*—driving **Sect Contribution** and faction loyalty.
- **Seclusion Coups & Fake-Death Traps:** Long seclusions risk Regent embezzlement or coups when rumors spread your lifespan is fading. You can **intentionally feign impending death** to bait traitors, rebellious vassals, and greedy rivals into the open—then shatter the gate and crush them.

### Regional Supply, Demand & Caravans (*Mount & Blade*-Inspired)
- Each region tracks live scarcity prices. When a war or Beast Tide strikes a neighbor, Healing Pills, Ores, and Armaments spike in value—letting your **Trade Caravans** profit (while risking bandit ambushes on the road).

---

## 6. CK3-Inspired Immortal Clan, Progeny & Living World (`dynasty.ts`, `livingWorld.ts`)

### Multi-Generational Clan Hierarchy (*Crusader Kings 3*-Inspired)
- **Main Clan → Branch Clans (Cadet Branches) → Distant Sub-Clans:** Younger children, distant cousins, or ambitious descendants who settle far-off Spirit Veins or marry into foreign sects form autonomous **Branch Clans** with their own banners and Branch Heads. Over centuries and across continents/starfields, branches splinter into **Distant Sub-Clans** (bloodline purity gradually dilutes unless reinforced).
- **Branch Head vs. Dynasty Patriarch:** Each branch inherits its own Branch Head, while the overarching **Dynasty Patriarch** is automatically held by whichever Branch Head commands the highest **Power Index + Realm Authority** across the bloodline—granting powers to **Unlock Permanent 5-Tier Clan Legacies**, **Call All Branches to War**, **End Inter-Branch Feuds**, **Disinherit Rogue Kin**, and **Recall Branch Prodigies**.
- **Ancestral Renown:** Generated yearly by living kin and independent Branch Clans ruling distant territory; spent on permanent **Clan Legacy Trees** (*Bloodline Purity, Sword Heritage, Alchemy Lineage, Grand Diplomacy, Dao Destiny*) buffing every living and future member.

### Autonomous Living NPCs, Spirit Roots & Bloodlines (`genetics.ts`)
- **Spirit Roots:** `Five-Element Impure → Dual/Triple → Single Heavenly → Mutant (Lightning/Ice/Sword/Space/Time) → Primordial Chaos`.
- **Ancient Bloodlines & Physiques:** Hereditary constitutions (*Azure Dragon Vein, Nirvana Phoenix Blood, Innate Sword Body*) tracked by **Purity (`1%–100%`)**, inheritable across progeny.
- **Direct Disciples & Dao Companions:** Form bonds that boost Qi and Dao Heart—creating unforgettable emotional weight when mortal-rooted companions age toward their lifespan ceiling while you live for millennia.
- **Autonomous Lives (Hard LOD Cap: 80–120 Active Named NPCs):** Named disciples, clan kin, and rivals carry `Luck`, `Ambition`, `Loyalty`, and relationships—independently encountering **Good Fortunes** (*Cave Inheritances, Sudden Enlightenments, Spirit Fruits*) and **Misfortunes** (*Qi Deviation, Ambushes, Betrayals*) during time-skips, folded cleanly into the Chronicle Digest. Dead/irrelevant kin archive into flat **Memorial Records** so save files stay tiny.

---

## 7. Alchemy, Artifact Forging, Cultivation Manuals & Provenance Lore

Unified **10-Tier Realm-Matched Hierarchy** across all crafting & scripture systems:
- **Alchemy (`alchemy.ts`):** 6 pill categories (*Cultivation, Breakthrough, Lifespan with diminishing returns, Recovery/Detox, Aptitude/Root, Legion War Elixirs*) × **5 Purity Grades** (`Impure` with Pill Poison → `Dao-Veined` Pill Tribulations). Gated by rare herbs, cauldrons, Alchemist Elders, and recipe mastery.
- **Artifact Forging (`forging.ts`):** 10 Equipment Tiers × **5 Craft Qualities** (`Flawed` → `Heaven-Defying`) for both **Hero Gear** and **Million-Scale Legion Armaments / Siege Cannons / Star-Sea Warships**. Gated by rare ores, Heavenly Flames, long forge times, and Artifact Tribulations.
- **Cultivation Manuals (`manuals.ts`):** 10 Tiers × 4 Grades across *Core Methods, Combat Arts, Movement Arts, and Auxiliary Tomes* housed in your Scripture Hall (gated by Spirit Root, Comprehension, and Sect Contribution).
- **Living Provenance Lore (*Dwarf Fortress*-Inspired):** Every high-tier Artifact, Manual, and Mythic Spirit Beast records a compact procedural history (*creator, year forged, slain Warlords, sects that stole it*).

---

## 8. Endless World, Plane Ascension, Spirit Beasts, Treasures & Events

- **Plane Ascension (*Feisheng*) & World Qi Cycles:** Gate major Era boundaries (`20→21`, `40→41`, `60→61`, `80→81`) behind **Plane Barriers** (Mortal → Spirit → Immortal → Chaos). Choose **Solo Ascension** (leaving a Lower-Realm Branch sending up Faith & Prodigies) or build a **Realm-Crossing Immortal Ark**. Upper-Realm Envoys descending into lower planes suffer **Planar Suppression**. Macro **World Qi Cycles** alternate between **Golden Ages** (2× Qi, prodigy boom), **Dharma-Ending Ages** (25% Qi), and **Immeasurable Kalpas**.
- **Spirit Beasts, Catching & Pet Bonding (`beasts.ts`):** 100-realm creature ecology with 4 loops: (1) **Wild Threats & Beast Tides**, (2) **Crafting Drops** (Monster Cores, Scales, Blood Essence), (3) **Catching & Pet Bonding** (capture weakened wild beasts with Soul-Binding Chains or hatch eggs; assign as **Personal Mount/Companion**, **Sect Guardian Pet**, or **Gift to a Disciple/Descendant** so it levels alongside them), and (4) **Demon Beast Domains** (diplomatic Beast-King factions).
- **Procedural Treasures & Secret Realms (`treasures.ts`, `secretRealms.ts`):** Graded treasures (`Mortal → Primordial`) spawn across the frontier; major spawns broadcast **Heavenly Omens** sparking multi-faction races and **Treasure Karma**. **Secret Realms** enforce **Realm Entry Caps** so younger prodigies stay vital in every Era.
- **Sect Tournaments & Grand Auctions (`events.ts`):** Calendar-driven martial brackets for Renown/recruits, and cross-sect auctions with rule-based rival bidding (plus high-Karma post-auction ambushes).

---

## 9. Diplomacy, Nemesis Pyramid, Log-Power Index & Two-Layer Warfare

### Sect Diplomacy, Vassals, Face & Blood-Feud Chains (`diplomacy.ts`)
- Tracks `Relation`, `Fear`, `Trust`, `Grievances`, and **Sect Face (*Mianzi*)**. Supports Trade Pacts, Alliances, **Heavenly Dao Oaths** (breaking inflicts Karmic Backlash + Dao Heart scar), **Subjugated Vassal Kingdoms** (tributes, auxiliary legions, rebellion risk), and an upper-era **Immortal Dao Council** (*Stellaris*-style realm laws & **Cosmic Endgame Crises**).
- **Blood-Feud Escalation Chain:** Slaying an arrogant Young Master triggers tracked escalation: `Young Master → Dao Protector → Clan Elder (Crimson Kill Order) → Awakened Sleeping Ancestor`.

### Nemesis Command Pyramid (*Shadow of War*-Inspired) & Log-Power Raid Director (`adversaries.ts`)
- Rival sects and Demon Domains maintain a visible **Command Pyramid** (`Captains → Elders → Sect Master → Sleeping Ancestor`). Survivors who beat your patrols or escape get promoted, gain counter-traits, and remember your tactics; you can plant spies or turncoats inside their ranks.
- **Exploit-Proof Log-Power Index:** Computed in **Effective Realm Equivalents (`log10(BP)`)** rather than raw linear sums, paired with a **World Threat Floor** (Era + Territory + Treasure Karma) so disbanding armies cannot cheese raids and liquid auction wealth routes to Thief/Rival events instead of impossible Warlords.
- **4-Layer Combinatorial Enemies:** `Role × Affinity × Tactic × Realm Tier` + **Adaptive Faction Evolution**.

### Complete Dual-Scale Combat Architecture (`duel.ts` + `combat.ts`)

Combat operates on **two seamlessly linked scales**—so you fight personally when your character is on the line, and command million-scale armies from afar when waging dynasty wars.

#### Scale A: Personal Turn-Based Combat (`duel.ts`)
- **When It Triggers:** Mortal martial duels, road ambushes, Tournament brackets, Secret Realm bosses, **Heavenly Tribulations**, and **Apex Sky Duels** whenever your character is personally present.
- **Combat State:** Tracks `Vitality (HP)`, `Aether/Qi Pool`, `Posture / Guard (0–100)`, `Will Stability`, `Alchemical Toxicity`, active `Status Effects` (*Burn, Bleed, Freeze, Poison, Armor-Break, Stagger, Domain-Locked*), and **Telegraphed Enemy Intent** (enemies telegraph lethal moves 1 turn ahead so tactical counterplay beats button-mashing).
- **Turn Order:** Driven by `SoulSense + MovementArtSpeed + rng(0.95, 1.05)`.
- **6 Core Turn Actions:**
  1. **Techniques / Martial Arts:** Execute moves from equipped Manuals (costs Aether/Stamina; applies elemental counters, bleed, or Posture damage).
  2. **Guard / Parry / Evade:** Mitigates incoming strikes, recovers Posture, or uses a **Movement Art** to dodge a telegraphed finisher and open a **Counter Window**.
  3. **Artifacts & Talismans:** Trigger equipped weapon arts, barrier relics, or formation flags (cooldown/charge-based).
  4. **Elixirs:** Drink healing, Aether-restore, detox, or burst-buff elixirs mid-fight (adds Alchemical Toxicity).
  5. **Bonded Spirit Beast:** Your personal pet acts on a companion sub-turn (*Flank*, *Intercept/Shield*, or *Bloodline Skill*).
  6. **Domain / Trump Card / Escape:** Deploy your **Personal Domain**, burn blood/lifespan for a forbidden finisher, or trigger an **Escape Art / Soul-Remnant Flee** if the fight turns fatal.
- **Exact Damage & Posture Math (`BigNum`):**
  ```text
  RawDmg       = Attack × SkillMult × ManualMult × ArtifactMult × AffinityCounter × DomainMult × rng(0.92, 1.08)
  MitigatedDmg = RawDmg / (1 + (TargetDefense / RawDmg)^0.75)
  ```
  Breaking `Posture` to `0` inflicts **Staggered** (cancels the enemy's telegraphed move and deals `1.5×` critical damage on the next hit).
- **Mortal Chasm Enforcement:** Against even a Realm 1 Layer 1 Cultivator, a Tier 0 Mortal Martial Artist faces hard **Realm Suppression** (`10×+` gap + Aether Barrier), making mundane steel bounce off unless they use a forbidden relic or flee.
- **Heavenly Tribulations as Survival Duels:** Major realm breakthroughs play out as multi-wave duels against **Tribulation Lightning** and **Heart Demon Manifestations**—survive `N` escalating waves using Barrier Artifacts, Defense Arts, Tribulation Elixirs, and Dao Heart resolve.

#### Scale B: Grand Commander Warfare (`combat.ts`)
- **When It Triggers:** Border wars, Surprise Raids, Capital Sieges, Vassal Rebellions, Spirit Beast Tides, and Star-Sea Campaigns.
- **Pre-Battle Intel & Doctrine:** Scouts reveal enemy unit mix, affinity, formation, and Apex Commanders. You set: **Formation** (*Shieldwall, Wedge, Encircling Net, Grand Sword Array*), **Target Priority** (*Break Morale, Snipe Apex, Protect Supply*), **War Elixirs**, **Reserve Trigger**, and **Retreat Threshold**.
- **4-Phase Battle Resolution:**
  1. **Phase 1 — Vanguard & Siege Barrage:** Scouts, Ambushers, and Spirit-Stone Siege Cannons soften enemy arrays and fortress walls.
  2. **Phase 2 — Legion Front Clash (Millions vs. Millions):**
     ```text
     LegionPower          = Σ(LegionCount_tier × StagePower_tier × GearMult × WarPillMult)
     EffectiveLegionPower = LegionPower × FormationMult(GeneralRealm, FormationTier) × CounterTriangle × TerrainMod × MoraleFactor
     ```
     Uses a **Tactical Counter Triangle** (*Flankers > Ranged/Casters > Heavy Brutes > Flankers*), **Terrain & Weather** (*Narrow Gorge* caps frontage; *Storm* amps Lightning/Tide), and **Exponent-Compressed Grand Battle Formations** (`effectiveGap = realmGap^0.65`) so million-scale armies can genuinely hold off higher-realm bosses.
  3. **Phase 3 — Apex Sky Duel (Seamless Link to Scale A):**
     - If **your character is personally leading the battle**, the game drops straight into **Scale A (Personal Turn-Based Combat)** so you duel the enemy Warlord/Patriarch yourself.
     - Otherwise, resolves deterministically via `ApexScore = (Attack×0.45 + Defense×0.25 + Vitality×0.15 + SoulSense×0.15) × ManualMult × ArtifactMult × DomainMult × AffinityCounter × rng(0.92, 1.08)`.
  4. **Phase 4 — Morale Rout, Sky-to-Ground Spillover & Aftermath:** Shattering enemy Morale triggers a rout; the Apex Sky Duel winner rains **Dao/Law Strikes** onto enemy ground legions (mitigated by Grand Formations & Capital Arrays). Outputs casualties, loot, Spirit Beast captures, and Nemesis Warlord escape/promotion rolls.
- **Two Play Paces:** **Fast Auto-Resolve** (routine skirmishes & time-skips, showing clear causal breakdowns) vs. **Interactive Phase Command** (pivotal sieges & Nemesis wars, letting you commit Reserves, trigger Trump Cards, or order a Feigned Retreat between phases). UI always displays **Relative Power Badges** (`1.8× Stronger`, `Realm Suppression: +2`) alongside compact `BigNum` strings.

---

## 10. Analytical Calendar, Era-Adaptive Leaps & Technical Guardrails

- **Era-Adaptive Time-Skip Bar:** The 6 leap buttons scale to your current Era (Era I: `1d / 1w / 1m / 3m / 1y / 10y`; Era IV: `10y / 100y / 1ky / 100ky / 1My`; Era VII+: `1My / 100My / 1 Kalpa`).
- **Analytical Macro-Ticks (`O(1)` Performance):** Multi-year leaps use closed-form integration for Qi/resources/aging and **Poisson sampling** (`λ = rate × dt`) for discrete NPC/world events—keeping `+1,000 Year` leaps under `16ms` (offloaded to a **Web Worker** for huge skips).
- **Compounding Risk, Unattended Drift & Interrupt Budget:** Longer skips compound crisis probability (`1 - (1 - p)^t`), add **Unattended Drift** (allowing border sparks or coups to snowball), and widen variance (both Grand Catastrophes and Heavenly Opportunities). Capped at **1 Critical Crisis Auto-Pause per leap** governed by customizable player interrupt rules and **Regent Standing Presets** (`Turtle & Cultivate`, `Aggressive Expansion`, `Alchemy Focus`).
- **Persistence & Scale Limits:** **IndexedDB** primary auto-saves + `lz-string` compressed portable save strings; **delta-only modified map nodes**; **80–120 Active Named NPC LOD cap**; **250-entry Chronicle ring buffer** with 1-line *Era Annals*.

---

## 11. Codebase Structure & 3-Phase Vertical Slice Roadmap

```text
immortal-dynasty/
├── src/
│   ├── engine/
│   │   ├── bignum.ts         # Normalized mantissa×10^exp math & relative power badges
│   │   ├── prng.ts           # Deterministic split-stream PRNG
│   │   ├── realms.ts         # 100 major realms × 10 sub-realms (1,000 stages) + Foundation Grades
│   │   ├── dao.ts            # Dao Heart, Inner Demons, Alignment, Karma/Merit, Origin Destiny, Soul Remnants
│   │   ├── calendar.ts       # Analytical macro-ticks, Era-adaptive leaps, Poisson events, Storyteller
│   │   ├── sect.ts           # Era currencies, Wu Xing Feng Shui, Peak Politics, Decrees, Fake-Death Traps
│   │   ├── genetics.ts       # Spirit Roots, Mutant affinities, Ancient Bloodlines & purity inheritance
│   │   ├── dynasty.ts        # CK3 Main Clan, Branch/Sub-Clans, Dynasty Patriarch, Renown & Clan Legacies
│   │   ├── units.ts          # Million-scale legion pools & named RPG heroes
│   │   ├── beasts.ts         # 100-realm Spirit Beasts, drops, catching/pet bonding & Demon Beast Domains
│   │   ├── livingWorld.ts    # Capped-LOD autonomous NPC lives, fortunes, misfortunes & companions
│   │   ├── treasures.ts      # Procedural treasures, Heavenly Omens, Treasure Karma & Provenance Lore
│   │   ├── alchemy.ts        # 10-tier pills (6 types), 5 purity grades, pill poison & cauldrons
│   │   ├── forging.ts        # 10-tier hero & legion artifacts, Heavenly Flames & tribulations
│   │   ├── manuals.ts        # 10-tier cultivation manuals, Scripture Hall & comprehension gates
│   │   ├── world.ts          # Delta-only endless map, Plane Ascension, World Qi Cycles & Regional Trade
│   │   ├── secretRealms.ts   # Realm-capped pocket dimensions & multi-stage delves
│   │   ├── events.ts         # Calendar Sect Tournaments & Grand Auctions
│   │   ├── diplomacy.ts      # Standing, Face, Dao Oaths, Blood-Feuds, Vassals & Immortal Dao Council
│   │   ├── adversaries.ts    # Log-Power Index, Raid Director & Shadow-of-War Nemesis Pyramid
│   │   ├── duel.ts           # Personal turn-based RPG combat (telegraphs, posture, tribulations)
│   │   ├── combat.ts         # Grand Commander 4-phase warfare (formations, morale, sky spillover)
│   │   ├── storylets.ts      # Callback-driven multi-stage narrative arcs & Mortal-to-Immortal prose
│   │   └── state.ts          # Serializable GameState, IndexedDB persistence & compressed save strings
│   └── ui/                   # (To be wireframed next — 3-pane responsive Vercel SPA)
```

### 3-Phase Build Roadmap (Verified by Headless Soak Tests)
- **Phase 1 — Core Playable Loop (Realms 1–20):** `bignum`, `prng`, `realms`, `dao` (core), `calendar`, `sect`, `units`, `combat`, `adversaries`, `alchemy` (basic), `state` + Vitest soak test (`50 seeds × 10,000 years`, asserting zero `NaN`, `<500KB` save size, `<16ms` leaps).
- **Phase 2 — Living World, Clan & Crafting Depth:** `dynasty` (CK3 Clans), `livingWorld`, `genetics`, `beasts` (catching & pet bonding), `treasures`, `forging`, `manuals`, `diplomacy` (vassals, Face, Blood-Feuds, Nemesis Pyramid), Wu Xing Feng Shui & Regional Caravans.
- **Phase 3 — Cosmic Endgame (Realms 21–100):** `secretRealms`, `events` (Tournaments & Auctions), **Plane Ascension**, **Immortal Dao Council**, **Faith/Incense Economy**, **Dantian Inner-Universe**, **River of Time**, and **Final Heavenly Dao Crisis** + Vercel deployment.
