# Immortal Dynasty — Master Game Design & Technical Architecture Bible (v1.0)

> **Genre:** Rule-Based Procedural High-Fantasy Ascension, Kingdom & Dynasty Builder (100% Deterministic · Zero AI/LLM)  
> **Setting Tone:** Pure **Neutral High Fantasy** (feudal kingdoms, knightly & arcane orders, ancient citadels, leyline veins, astral realms) — zero untranslated terms, unified English mythic lexicon  
> **Playstyle:** Commander-style management from afar + direct personal turn-based combat · Endless procedural realms · Variable calendar leaps · Strict Heir-Rule dynasty legacy  
> **Deployment:** Static TypeScript + Vite + React + Tailwind SPA on **Vercel** (personal website) with versioned IndexedDB saves & compressed portable save strings

---

## 1. High-Level System Architecture

The simulation engine (`src/engine/`) is 100% pure, deterministic, seeded TypeScript decoupled from the UI (`src/ui/`). Multi-century calendar leaps execute off the main thread in a Web Worker using analytical macro-ticks.

```mermaid
flowchart LR
    UI["3-Pane Web UI (Progressive Disclosure)"] -->|"Orders, Policies & Era Leap"| Clock["Analytical Calendar & Storyteller Engine"]
    Clock -->|"O(1) Macro-Ticks + 1-Crisis Interrupt"| Core["Core Simulation Engine (Web Worker)"]
    Core --> Realms["100 Realms · Will-Heart · Breakthroughs"]
    Core --> Dynasty["CK3 Clan · Branch/Sub-Clans · Living World"]
    Core --> Economy["Era Currencies · Fivefold Leylines · Trade"]
    Core --> Crafting["Alchemy · Forging · Tomes · Provenance Lore"]
    Core --> World["Planar Ascension · Secret Realms · Beasts · Relics"]
    Core --> War["Log-Power Index · Nemesis Pyramid · Dual-Scale Combat"]
    Core -->|"Chronicle Digest + Versioned IndexedDB Save"| UI
```

---

## 2. Starting Life Origins, Mortal World & Strict Heir-Rule Mortality

### Flexible Starting Points in Life (Run Setup)
At world creation, choose where your bloodline begins:
- **Mortal Child (Commoner / Frontier Orphan):** Start at age 6–12 in a humble village with zero arcane power—survive mortal life, learn martial arts, and search for a gateway onto the Immortal Path.
- **Mortal Noble Heir:** Begin inside a feudal house with guards, estates, and court intrigue—still completely mortal until you uncover an Aether Vein.
- **Wandering Martial Prodigy:** Start as a young mortal warrior mastering mundane blade and body arts amid feudal wars and rival warlords.
- **Initiate of a Minor Order:** Begin at the threshold of Realm 1 with basic ascension guidance and a modest stronghold.
- **Immortal-Born Child:** Born directly into an established high-realm bloodline with innate talent—skipping early mortal hardship, but thrust immediately into ruthless house politics, blood-feuds, and high-tier rivals.

### Tier 0: The Mortal World & The Martial Arts Chasm
Before stepping onto the 100-Realm Ascension Ladder, mortals inhabit a grounded **High-Fantasy Mortal World**:
- **Mortal Problems & Politics:** Feudal kingdoms, border wars, famines, plagues, bandit lords, succession crises, tax revolts, and trade caravans.
- **Mortal Martial Arts Ladder (`5 Mundane Ranks`):** *Novice → Footman → Knight / Duelist → Swordmaster → Peak Martial Grandmaster*.
- **The Unbridgeable Chasm:** Even the **Peak Mortal Martial Grandmaster** (the apex of mundane strength) **cannot defeat the weakest Realm 1 Layer 1 Ascendant**. Crossing from Mortal Martial Arts into True Ascension is a monumental, world-altering threshold.

### Five Pathways From Mortality to Immortality (Novel-Depth Scenarios)
A mortal character may be born with **zero Aether Root**. Because this is a text-first simulation with zero 3D graphics overhead, the engine supports five rich, novel-style pathways to cross the chasm:
1. **Generational Aether Root Inheritance (The Bloodline Gamble):** Live a full mortal life building lands, wealth, and marital alliances (especially marrying into minor arcane houses). Raise children until a designated **Heir** is born with a latent Aether Root—passing the torch so the next generation steps onto Realm 1.
2. **Fated Treasure Awakening:** Stumble upon a **Celestial Spirit Fruit**, ancient **Aether Spring**, or hidden **Root-Ignition Elixir** during an expedition, famine trek, or auction—forcibly awakening an Aether Root mid-life.
3. **Forced Channel Cleansing (Master Defying the Heavens):** Earn the favor, pity, or oath-debt of a passing High-Realm Archmaster who **forcibly defies World-Will to carve an Aether Root** into your body—often binding you to an apprenticeship, oath, or agonizing baptism.
4. **Shattering Mortal Limits Through Flesh (Body-Path Entry):** Push **Peak Mortal Martial Grandmaster** to the brink using rare Spirit Beast blood baths and alchemy until your body forcibly cracks open **Realm 1 (Body Tempering)** through pure physical tempering.
5. **Forbidden / Unorthodox Grafting:** Fuse a slain Spirit Beast core, awaken a dormant Soul Remnant relic, or swear a **Dark Pact**—instant entry onto the Immortal Path at the cost of heavy **Blood Karma**, **Inner Demons**, and a scarred Will-Heart.

> **Tier-0 Destiny Pity:** Mortal achievements, martial mastery, and marriages accumulate hidden *Aether Resonance* so a rootless mortal starter is guaranteed a dramatic **Threshold Catalyst** by late Generation 1 or early Generation 2 rather than stalling across empty generations.
>
> **Novel-Prose Storylet Engine (`storylets.ts`):** Every pathway, mortal war, clan intrigue, and fated encounter runs through 25–40 stateful **Multi-Stage Narrative Arcs** that inject concrete Chronicle callbacks (ancestors, forged relics, sworn grudges) at milestone beats while keeping routine years as crisp 1-line Annals.

### Strict Designated-Heir Succession Rule (Character Transfer)
- **Live Lifespan Clock:** Every character tracks `ageYears / maxLifespanYears`, bound strictly to their personal Realm (mortal characters age out around ~70–90 years).
- **Strict Heir Rule:** You must formally designate **one living child/progeny** as your **Official Heir** (subject to your House's Heir Law: *Eldest Child*, *Highest-Talent Child*, or *Chosen Heir*).
- **Character Transfer on Death:** When your current character dies (from lifespan, war, plague, or tribulation), **that individual is permanently dead** (enshrined in the Hall of Ancestors) and control transfers **strictly to your designated living Heir**.
- **True Game Over:** If you die with **no living designated Heir**, your dynasty falls into **Game Over** *(optional Hardcore Solo-Founder toggle also available)*.
- **Zero Plot Armor (Family, Kingdom & Order Mortality):** No character—not your spouse, designated Heir, prodigy child, or favorite Elder—and no institution—not your founding Kingdom, Citadel, or Branch Clan—is ever plot-protected. Plagues, ambushes, wars, assassinations, failed tribulations, and sieges kill permanently. If your Kingdom or Citadel is razed while your character survives, you do not get a scripted rescue—you flee as an **Exiled Remnant** to rebuild from scratch or swear vengeance. If they die, they die.
- **Late-Era Ancestral Bloodline Awakening (Era III+):** If a high-realm Patriarch falls in battle during Era III+, the designated Heir can undergo an **Ancestral Awakening**—inheriting a high fraction of the Patriarch's Realm and Will (at the cost of a Blood-Feud or Instability scar) so late-game death is dramatic rather than an unrecoverable 30-realm wipe.
- **Desperate Lifespan Gambits (`<10%` Lifespan Remaining):** Available once on the Ascension Path:
  - **Blood-Burning Breakthrough:** Emergency breakthrough surge at the cost of a permanent *Soul Scar* until purged.
  - **Stasis Coffin Hibernation:** Freezes aging for centuries while your Citadel runs on Regent autopilot (high coup/rebellion risk).
  - **Shell-Shedding Hollow Immortal:** Survive a fatal tribulation by shedding your mortal shell—grants extra millennia at the cost of recurring **1,000-Year Extinction Tribulations**.

### Founder Origin Relic ("Fated Boon" — Pick 1 at Run Start)
1. **Emerald Dew Vial (Alchemy):** Matures Spirit Herbs 100× faster; if exposed, triggers severe Treasure Karma.
2. **Cracked Sovereign Mirror (Wealth):** Duplicates Aether Stones or Artifacts at a steep Aether/lifespan cost.
3. **Withered Archmaster's Ring (Mentor):** Houses a dormant Upper-Realm Soul Remnant who teaches Peak tomes—with a hidden agenda once it recovers 50% strength.
4. **Heaven-Defying Rune Tablet (Comprehension):** Boosts Law Comprehension & Tome Evolution, but invites harsher Heavenly Tribulations.
5. **Crimson Slaughter Banner (Dark Path):** Extracts fallen enemy souls into undead legion captains; permanent Blood Karma.
6. **True Mortal Origin (Hardcore):** Zero starting relic; higher Heavenly Merit and a prestigious Dynasty Epitaph mark.

### World-Will Storyteller (*RimWorld*-Inspired Pacing)
Pick a deterministic pacing profile at world creation:
- **Balanced Order (Steady Escalation):** Classic tension-and-recovery rhythm.
- **Ruthless Heavens (Calamity):** Tighter raid intervals, harsher Tribulations, faster Nemesis evolution.
- **Chaotic Fate (High Variance):** Wild swings between Golden Ages, Celestial Relics, and sudden Catastrophes.

---

## 3. 100 Major Realms × 10 Sub-Realms (1,000 Individually Statted Stages)

Every one of the **100 Major Realms** (`R = 1..100`) contains **10 Sub-Realms** (`S = 1..10`: Layers 1–9 + Layer 10 *Great Perfection*), totaling **1,000 distinct statted stages** powered by a normalized, overflow-proof **`BigNum`** (`1 <= m < 10`, integer `e`, serialized as `"4.25e67"`).

### Per-Stage Stat Block (All 1,000 Stages)
- **Combat Stats:** `Vitality (HP)`, `Aether Pool`, `Attack (Law Force)`, `Defense (Body/Barrier)`, `Soul Sense`, `Combat Power (BP)`.
- **Progression Stats:** `Max Lifespan`, `Aether Required`, `Base Breakthrough Chance`, `Tribulation Intensity`.
- **Realm Archetype Weights:** Each Major Realm carries a unique stat focus (e.g., *Bone Forging* weights Vitality/Defense `1.35×`; *Soul Splitting* weights Soul Sense `1.5×`).
- **10-Sub-Realm Curve:** `1.0×` (Layer 1) → `1.18× → 1.40× → 1.68× → 2.02× → 2.45× → 3.00× → 3.70× → 4.60× → 6.00×` (Layer 10), followed by a Major Realm leap (`3×–10×`).

### Breakthrough Foundation Quality, Tribulation Sacrifices & Mid-Era Rites
- **Foundation Grades (*Amazing Cultivation Simulator*-Inspired):** `Cracked → Mortal → Earth → Heaven → Flawless → Chaos`. Rushing a Cracked breakthrough saves lifespan now at the cost of a lower ceiling; gambling extra years for Heaven catalysts grants massive multipliers and cross-realm combat power.
- **Active Tribulation Sacrifices & Non-Lethal Scars:** During a Major Realm Tribulation, choose *how* to survive—body-tank the lightning, **permanently sacrifice a treasured Artifact** to absorb a wave, deploy Ward Disks, or channel a captured rival as a lightning rod. Partial failures inflict **Non-Lethal Afflictions** (*Channel Blockage*, *Bloodthirsty*, *Fractured Will*) instead of binary live/die RNG.
- **Mid-Era Qualitative Rites (Every 5 Major Realms):** Every 5th Major Realm unlocks a distinct rite (*First Weapon Bond, Domain Manifestation, Planar Avatar*) so the 100-realm climb never blurs into flat number inflation.

### The 10 Mythic Epochs (One New Macro-Mechanic Per Era, One Retired Chore)

| Era | Realms | 10 Hand-Crafted Major Realms | Lifespan Span | Retired Chore → New Mythic Verb |
| :--- | :---: | :--- | :--- | :--- |
| **I. Mortal Foundation** | 1–10 | 1. Body Tempering · 2. Channel Opening · 3. Blood Ignition · 4. Bone Forging · 5. Marrow Cleansing · 6. Aether Sensing · 7. Aether Condensation · 8. Spirit Sea · 9. Foundation Establishment · 10. Sanctum Crown | 90 → 600 yrs | *Hands-on Survival:* Claiming a Leyline camp, lifespan panic, first arcane knights. |
| **II. Core & Soul** | 11–20 | 11. Golden Core · 12. Nascent Soul · 13. Soul Splitting · 14. Spirit Transformation · 15. Void Refinement · 16. Body Integration · 17. Manifest Avatar · 18. Grand Ascendant · 19. Tribulation Crossing · 20. Half-Step Immortal | 800 → 25k yrs | *Camp micro automated →* **Spire Politics, Blood-Feuds, Vassals & Nascent Soul Escape**. |
| **III. Mortal-Shedding & Saint** | 21–30 | 21. Hollow Immortal · 22. Earthly Saint · 23. Heavenly Saint · 24. Saint King · 25. Great Saint · 26. Quasi-Emperor · 27. Mortal Emperor · 28. Sovereign Sage · 29. Law-Bearing Saint · 30. World-Shedding | 30k → 500k yrs | *Provincial logistics automated →* **Planar Ascension (Spirit Plane) & Sovereign Mandate Wars**. |
| **IV. True Immortal** | 31–40 | 31. Human Immortal · 32. Earth Immortal · 33. Spirit Immortal · 34. Heaven Immortal · 35. Profound Immortal · 36. Mystic Immortal · 37. Golden Immortal · 38. Astral Golden Immortal · 39. Eternal Golden Immortal · 40. Immortal Venerable | 1M → 50M yrs | *Mortal farming retired →* **Starfield Outposts, Lower-Plane Projection & Creating Secret Realms**. |
| **V. Immortal Sovereign** | 41–50 | 41. Immortal Lord · 42. Immortal Monarch · 43. Immortal King · 44. Immortal Emperor · 45. Celestial Sovereign · 46. Nine-Heavens Ruler · 47. Astral Paragon · 48. Star-Sea Overlord · 49. Supreme Immortal · 50. Quasi-Divine | 100M → 10B yrs | *Local diplomacy automated →* **Immortal Council (*Stellaris*), Imperial Edicts & World-Ship Fleets**. |
| **VI. Divine & Godhood** | 51–60 | 51. Demigod · 52. True God · 53. Spirit God · 54. High God · 55. God King · 56. God Emperor · 57. Heavenly God · 58. Ancient God · 59. Sovereign God · 60. Divine Ancestor | 10B yrs → Great Eons | *Aether Stones retired →* **Devotion & Tithe-Faith Economy** from lower-plane shrines powering Divine Kingdoms. |
| **VII. Law Comprehension** | 61–70 | 61. Law Seeker · 62. Law Sprout · 63. Law Pillar · 64. Law Harmonizer · 65. Law Manifest · 66. Law Master · 67. Law Lord · 68. Law Monarch · 69. Law Emperor · 70. Law Ancestor | Eons | *Stat duels evolve →* **Cosmic Thrones & Conceptual Warfare** (severing enemy Fate or Laws). |
| **VIII. Primordial Chaos** | 71–80 | 71. Chaos Embryo · 72. Chaos Walker · 73. Chaos Forger · 74. Chaos Sovereign · 75. Primordial Titan · 76. World Creator · 77. Universe Warden · 78. Multiverse Paragon · 79. Primordial Initiate · 80. Primordial Sovereign | Timeless (Tribulation-bound) | *Map bounds transcended →* **Soul-Core Inner-Universe Creation** (your dynasty lives inside you). |
| **IX. Omniversal Genesis** | 81–90 | 81. Origin Spark · 82. Origin Weaver · 83. Origin Monarch · 84. Genesis Architect · 85. River-of-Time Walker · 86. Fate Unbound · 87. Myriad-Realms Ruler · 88. Void-Sea Sovereign · 89. Supreme Transcendent · 90. Beyond-Heaven Lord | Ageless (Law Erosion risk) | *Aging replaced by **Law Erosion** →* **River of Time Interventions** against rival Beyond-Heaven Lords. |
| **X. Absolute Eternity** | 91–100 | 91. Eternal Spark · 92. Eternal Pillar · 93. Eternal Sovereign · 94. Infinite Paragon · 95. Boundless Emperor · 96. Primordial Source · 97. Absolute Origin · 98. Grand Law Incarnate · 99. Supreme Eternity · 100. **Limitless Omniscient Sovereign** | Eternal (Cosmic Erasure only) | *Final Endgame Crisis →* **Severing or Merging with the World-Will Itself**. |

---

## 4. Will-Heart, Alignment, Karma & Soul Metaphysics (`will.ts`)

- **Will-Heart (`0–100`) & Inner Demons:** Rushing realms, heavy Alchemical Toxicity, broken oaths, or watching beloved disciples/companions die inflicts **Inner Demons**. Low Will-Heart triggers *RimWorld*-style **Mental Breaks** (Aether-deviation rampage, desertion, or desperate enlightenment) and **Inner Demon Tribulations** referencing your actual Chronicle history.
- **Three Paths & Dual Karma Ledger (`Heavenly Merit` vs. `Blood Karma`):**
  - **Righteous Path:** Earns *Heavenly Merit* (softens Tribulations, boosts Luck) but binds you to **Prestige / Honor** and demanding alliances.
  - **Dark / Demonic Path:** Refines Blood Elixirs and Soul Banners for explosive growth—racking up *Blood Karma* that spawns **Crimson Extinction Lightning** and Righteous Crusades.
  - **Unorthodox Path:** Ruthless pragmatism—zero ideological shackles, zero allies when catastrophe strikes.
- **Personal Law Intent & Dynamic Title:** Starting at Golden Core, your playstyle crystallizes a **Law Intent** (*Law of the Unyielding Mountain, Law of Slaughter, Law of Myriad Elixirs*), unlocking a signature Sky-Duel **Domain** and evolving Chronicle **Sovereign Titles**.
- **Soul Remnants & Body Possession:** From Nascent Soul onward, survive bodily ruin as a wounded Soul Remnant (craft a Puppet Vessel or risk massive Karma via Body Possession). Defeated Nemeses can survive inside looted "Ancient Rings"—mentoring *or* possessing whichever disciple receives them.

---

## 5. Citadel Economy, Fivefold Leylines, Spire Politics & Resource Bestowal (`domain.ts`)

### Era-Tiered Currencies & Resource Bucketing
- **5 Era Currencies** (lossy `1,000:1` upward conversion, preventing 100-realm inflation): `Aether Stones` (I–II) → `Immortal Crystals` (III–V) → `Divine Source` (VI) → `Chaos Essence` (VII–VIII) → `Primordial Aether` (IX–X).
- **Tiered Herbs & Ores (`1–10`):** UI displays only **Active Era ±1**; obsolete lower tiers auto-fold into a single **Mortal Surplus** pool paying low-tier legion upkeep.
- **Stronghold Tiers:** `Leyline Camp → Mountain Keep → Minor Order → Great House → Grand Citadel → Holy Dominion → Immortal Dynasty`.

### Fivefold Leyline Harmony & Vein Depletion (*ACS*-Inspired)
- Align your Citadel Leyline Vein, Tomes, Alchemical Crucibles, and Forge Flames along the **Generating Cycle** (`Verdant → Flame → Stone → Iron → Tide → Verdant`) for compounding Aether & crafting multipliers; clashing elements cause Aether friction.
- **Leyline Depletion:** Supporting million-scale legions drains a Leyline Vein over time unless nurtured or expanded—giving you an organic reason to conquer richer veins.

### Internal Spire Politics, House Decrees & Fake-Death Traps
- **Seven Spires & Spire Lords:** Larger Citadels divide into competing Spires (*Blade Spire, Apothecary Spire, Forge Spire, Beastmaster Spire, Inquisition Hall*), each led by an ambitious Elder.
- **4 Tunable House Laws:** *Recruitment Policy*, *Meritocracy vs. Bloodline Allocation*, *Mortal Levy Rate*, and *Order Alignment*—driving **Order Contribution** and faction loyalty.
- **Seclusion Coups & Fake-Death Traps:** Long seclusions risk Regent embezzlement or coups when rumors spread your lifespan is fading. You can **intentionally feign impending death** to bait traitors, rebellious vassals, and greedy rivals into the open—then shatter the gate and crush them.

### Direct Bestowal & Legion Doctrines (Resource & Tome Allocation)
- **Individual Bestowal & Mentoring (Family, Heir, Direct Disciples & Named Elders):** Directly assign each named character's **Core Ascension Tome**, **Combat Art**, and **Movement Art** from your Grand Archive; gift **Elixirs, Artifacts, Aether Stones, or Bonded Spirit Beasts**; and assign roles (**Seclusion, Legion General, Regent, Spire Lord, or Branch Clan Founder**). Favoritism can spark heir rivalries; generous mentoring boosts Loyalty.
- **Legion Doctrines & Rank Stipends (Million-Scale Armies & Outer Disciples):** Assign a **Standard Ascension Path & Combat Tome** per Legion division (defining that army's elemental affinity and tactical role), set **Funding Stipends** (*Spartan / Standard / Lavish*) for automated Aether, War Elixir, and Armament distribution, and send or withhold **Branch Clan Subsidies**.

### Manual-to-Automated Mastery Graduation & Regional Trade (*Mount & Blade*-Inspired)
- Early crafting (Alchemy & Forging) lets players actively choose flames, materials, and purity risks. Once a recipe tier is **Mastered**, graduate it to **Automated Spire Production** run by assigned disciples so early mechanics never become late-game chores.
- Each region tracks live scarcity prices. When a war or Beast Tide strikes a neighbor, Healing Elixirs, Ores, and Armaments spike in value—letting your **Trade Caravans** profit (while risking bandit ambushes on the road).

---

## 6. CK3-Inspired Immortal Clan, Progeny & Living World (`dynasty.ts`, `livingWorld.ts`)

### Multi-Generational Clan Hierarchy (*Crusader Kings 3*-Inspired)
- **Main Clan → Branch Clans (Cadet Branches) → Distant Sub-Clans:** Younger children, distant cousins, or ambitious descendants who settle far-off Leyline Veins or marry into foreign houses form autonomous **Branch Clans** with their own banners and Branch Heads. Over centuries and across continents/starfields, branches splinter into **Distant Sub-Clans** (bloodline purity gradually dilutes unless reinforced).
- **Branch Head vs. Dynasty Patriarch:** Each branch inherits its own Branch Head, while the overarching **Dynasty Patriarch** is automatically held by whichever Branch Head commands the highest **Power Index + Realm Authority** across the bloodline—granting powers to **Unlock Permanent 5-Tier Clan Legacies**, **Call All Branches to War**, **End Inter-Branch Feuds**, **Disinherit Rogue Kin**, and **Recall Branch Prodigies**.
- **Ancestral Renown:** Generated yearly by living kin and independent Branch Clans ruling distant territory; spent on permanent **Clan Legacy Trees** (*Bloodline Purity, Blade Heritage, Alchemy Lineage, Grand Diplomacy, Sovereign Destiny*) buffing every living and future member.

### Autonomous Living NPCs, Aether Roots & Bloodlines (`genetics.ts`)
- **Aether Roots:** `Five-Element Impure → Dual/Triple → Single Celestial → Mutant (Lightning/Ice/Wind/Blade/Space/Time) → Primordial Chaos`.
- **Ancient Bloodlines & Physiques:** Hereditary constitutions (*Azure Dragon Vein, Phoenix Flame Blood, Innate Blade Body, Void-Devouring Physique*) tracked by **Purity (`1%–100%`)**, inheritable across progeny.
- **Direct Disciples & Bonded Companions:** Form bonds that boost Aether growth and Will-Heart—paired with active **"Outliving Your World" Dilemmas** (*burn your own Lifespan Elixir to buy a mortal spouse 80 more years, or sever Worldly Ties for +15% Breakthrough speed at the cost of a cold Will*).
- **Autonomous Lives (Hard LOD Cap: 80–120 Active Named NPCs):** Named disciples, clan kin, and rivals carry `Luck`, `Ambition`, `Loyalty`, and relationships—independently encountering **Good Fortunes** (*Ancient Vaults, Sudden Enlightenments, Spirit Fruits*) and **Misfortunes** (*Aether Deviation, Ambushes, Betrayals*) during time-skips, folded cleanly into the Chronicle Digest. Dead/irrelevant kin archive into flat **Memorial Records** so save files stay tiny.

---

## 7. Alchemy, Artifact Forging, Ascension Tomes & Provenance Lore

Unified **10-Tier Realm-Matched Hierarchy** across all crafting & archive systems:
- **Alchemy (`alchemy.ts`):** 6 elixir categories (*Ascension, Breakthrough, Lifespan with diminishing returns, Recovery/Detox, Aptitude/Root, Legion War Elixirs*) × **5 Purity Grades** (`Impure` with Alchemical Toxicity → `Law-Veined` Elixir Tribulations). Gated by rare herbs, crucibles, Alchemist Elders, and recipe mastery.
- **Artifact Forging (`forging.ts`):** 10 Equipment Tiers × **5 Craft Qualities** (`Flawed` → `Heaven-Defying`) for both **Hero Gear** and **Million-Scale Legion Armaments / Siege Cannons / Star-Sea Warships**. Gated by rare ores, Eternal Flames, long forge times, and Artifact Tribulations.
- **Ascension Tomes (`manuals.ts`):** 10 Tiers × 4 Grades across *Core Methods, Combat Arts, Movement Arts, and Auxiliary Tomes* housed in your Grand Archive (gated by Aether Root, Comprehension, and Order Contribution).
- **Living Provenance Lore (*Dwarf Fortress*-Inspired):** Every high-tier Artifact, Tome, and Mythic Spirit Beast records a compact procedural history (*creator, year forged, slain Warlords, houses that stole it*).

---

## 8. Endless World, Planar Ascension, Spirit Beasts, Relics & Events

- **Planar Ascension & World Aether Cycles:** Gate major Era boundaries (`20→21`, `40→41`, `60→61`, `80→81`) behind **Planar Barriers** (Mortal → Spirit → Immortal → Chaos). Choose **Solo Ascension** (leaving a Lower-Plane Branch sending up Devotion & Prodigies) or build a **Plane-Crossing Immortal Ark**. Upper-Plane Envoys descending into lower planes suffer **Planar Suppression**. Macro **World Aether Cycles** alternate between **Golden Ages** (2× Aether, prodigy boom), **Waning Ages** (25% Aether), and **Great Cataclysms**.
- **Spirit Beasts, Catching & Pet Bonding (`beasts.ts`):** 100-realm creature ecology with 4 loops: (1) **Wild Threats & Beast Tides**, (2) **Crafting Drops** (Monster Cores, Scales, Blood Essence), (3) **Catching & Pet Bonding** (capture weakened wild beasts with Soul-Binding Chains or hatch eggs; assign as **Personal Mount/Companion**, **Citadel Guardian Pet**, or **Gift to a Disciple/Descendant** so it levels alongside them), and (4) **Beast-King Domains** (diplomatic Beast-Sovereign factions).
- **Procedural Relics & Secret Realms (`treasures.ts`, `secretRealms.ts`):** Graded relics (`Mortal → Primordial`) spawn across the frontier; major spawns broadcast **Celestial Omens** sparking multi-faction races and **Treasure Karma**. **Secret Realms** enforce **Realm Entry Caps** so younger prodigies stay vital in every Era.
- **Grand Tournaments & Auctions (`events.ts`):** Calendar-driven martial brackets for Renown/recruits, and cross-house auctions with rule-based rival bidding (plus high-Karma post-auction ambushes).

---

## 9. Diplomacy, Nemesis Pyramid, Log-Power Index & Dual-Scale Combat

### House Diplomacy, Vassals, Prestige & Blood-Feud Chains (`diplomacy.ts`)
- Tracks `Relation`, `Fear`, `Trust`, `Grievances`, and **House Prestige**. Supports Trade Pacts, Alliances, **Binding World-Will Oaths** (breaking inflicts Karmic Backlash + Will-Heart scar), **Subjugated Vassal Kingdoms** (tributes, auxiliary legions, rebellion risk), and an upper-era **Immortal Council** (*Stellaris*-style realm edicts & **Cosmic Endgame Crises**).
- **Blood-Feud Escalation Chain:** Slaying an arrogant rival Scion triggers tracked escalation: `Arrogant Scion → Oathbound Protector → House Elder (Crimson Kill Order) → Awakened Sleeping Ancestor`.

### Nemesis Command Pyramid (*Shadow of War*-Inspired) & Log-Power Raid Director (`adversaries.ts`)
- Rival orders and Beast-King Domains maintain a visible **Command Pyramid** (`Captains → Elders → Grandmaster → Sleeping Ancestor`). Survivors who beat your patrols or escape get promoted, gain counter-traits, and remember your tactics; you can plant spies or turncoats inside their ranks.
- **Exploit-Proof Log-Power Index:** Computed in **Effective Realm Equivalents (`log10(BP)`)** rather than raw linear sums, paired with a **World Threat Floor** (Era + Territory + Treasure Karma) so disbanding armies cannot cheese raids and liquid auction wealth routes to Thief/Rival events instead of impossible Warlords.
- **4-Layer Combinatorial Enemies:** `Role × Affinity × Tactic × Realm Tier` + **Adaptive Faction Evolution**.

### Complete Dual-Scale Combat Architecture (`duel.ts` + `combat.ts`)

Combat operates on **two seamlessly linked scales**—so you fight personally when your character is on the line, and command million-scale armies from afar when waging dynasty wars.

#### Scale A: Personal Turn-Based Combat (`duel.ts`)
- **When It Triggers:** Mortal martial duels, road ambushes, Tournament brackets, Secret Realm bosses, **Heavenly Tribulations**, and **Apex Sky Duels** whenever your character is personally present.
- **Combat State:** Tracks `Vitality (HP)`, `Aether Pool`, `Posture / Guard (0–100)`, `Will Stability`, `Alchemical Toxicity`, active `Status Effects` (*Burn, Bleed, Freeze, Poison, Armor-Break, Stagger, Domain-Locked*), and **Telegraphed Enemy Intent** (enemies telegraph lethal moves 1 turn ahead so tactical counterplay beats button-mashing).
- **Turn Order:** Driven by `SoulSense + MovementArtSpeed + rng(0.95, 1.05)`.
- **6 Core Turn Actions:**
  1. **Techniques / Martial Arts:** Execute moves from equipped Tomes (costs Aether/Stamina; applies elemental counters, bleed, or Posture damage).
  2. **Guard / Parry / Evade:** Mitigates incoming strikes, recovers Posture, or uses a **Movement Art** to dodge a telegraphed finisher and open a **Counter Window**.
  3. **Artifacts & Talismans:** Trigger equipped weapon arts, barrier relics, or ward flags (cooldown/charge-based).
  4. **Elixirs:** Drink healing, Aether-restore, detox, or burst-buff elixirs mid-fight (adds Alchemical Toxicity).
  5. **Bonded Spirit Beast:** Your personal pet acts on a companion sub-turn (*Flank*, *Intercept/Shield*, or *Bloodline Skill*).
  6. **Domain / Trump Card / Escape:** Deploy your **Personal Domain**, burn blood/lifespan for a forbidden finisher, or trigger an **Escape Art / Soul-Remnant Flee** if the fight turns fatal.
- **Exact Damage & Posture Math (`BigNum`):**
  ```text
  RawDmg       = Attack × SkillMult × TomeMult × ArtifactMult × AffinityCounter × DomainMult × rng(0.92, 1.08)
  MitigatedDmg = RawDmg / (1 + (TargetDefense / RawDmg)^0.75)
  ```
  Breaking `Posture` to `0` inflicts **Staggered** (cancels the enemy's telegraphed move and deals `1.5×` critical damage on the next hit).
- **Mortal Chasm Enforcement:** Against even a Realm 1 Layer 1 Ascendant, a Tier 0 Mortal Martial Artist faces hard **Realm Suppression** (`10×+` gap + Aether Barrier), making mundane steel bounce off unless they use a forbidden relic or flee.
- **Heavenly Tribulations as Survival Duels:** Major realm breakthroughs play out as multi-wave duels against **Tribulation Lightning** and **Inner Demon Manifestations**—survive `N` escalating waves using Barrier Artifacts, Defense Arts, Tribulation Elixirs, Artifact Sacrifices, and Will-Heart resolve.

#### Scale B: Grand Commander Warfare (`combat.ts`)
- **When It Triggers:** Border wars, Surprise Raids, Capital Sieges, Vassal Rebellions, Spirit Beast Tides, and Star-Sea Campaigns.
- **Pre-Battle Intel & Doctrine:** Scouts reveal enemy unit mix, affinity, formation, and Apex Commanders. You set: **Formation** (*Shieldwall, Wedge, Encircling Net, Grand Blade Array*), **Target Priority** (*Break Morale, Snipe Apex, Protect Supply*), **War Elixirs**, **Reserve Trigger**, and **Retreat Threshold**.
- **4-Phase Battle Resolution:**
  1. **Phase 1 — Vanguard & Siege Barrage:** Scouts, Ambushers, and Aether-Stone Siege Cannons soften enemy arrays and fortress walls.
  2. **Phase 2 — Legion Front Clash (Millions vs. Millions):**
     ```text
     LegionPower          = Σ(LegionCount_tier × StagePower_tier × GearMult × WarElixirMult)
     EffectiveLegionPower = LegionPower × FormationMult(GeneralRealm, FormationTier) × CounterTriangle × TerrainMod × MoraleFactor
     ```
     Uses a **Tactical Counter Triangle** (*Flankers > Ranged/Casters > Heavy Brutes > Flankers*), **Terrain & Weather** (*Narrow Gorge* caps frontage; *Storm* amps Lightning/Tide), and **Exponent-Compressed Grand Battle Formations** (`effectiveGap = realmGap^0.65`) so million-scale armies can genuinely hold off higher-realm bosses.
  3. **Phase 3 — Apex Sky Duel (Seamless Link to Scale A):**
     - If **your character is personally leading the battle**, the game drops straight into **Scale A (Personal Turn-Based Combat)** so you duel the enemy Warlord/Patriarch yourself.
     - Otherwise, resolves deterministically via `ApexScore = (Attack×0.45 + Defense×0.25 + Vitality×0.15 + SoulSense×0.15) × TomeMult × ArtifactMult × DomainMult × AffinityCounter × rng(0.92, 1.08)`.
  4. **Phase 4 — Morale Rout, Sky-to-Ground Spillover & Aftermath:** Shattering enemy Morale triggers a rout; the Apex Sky Duel winner rains **Law Strikes** onto enemy ground legions (mitigated by Grand Formations & Citadel Wards). Outputs casualties, loot, Spirit Beast captures, and Nemesis Warlord escape/promotion rolls.
- **Two Play Paces:** **Fast Auto-Resolve** (routine skirmishes & time-skips, showing clear causal breakdowns) vs. **Interactive Phase Command** (pivotal sieges & Nemesis wars, letting you commit Reserves, trigger Trump Cards, or order a Feigned Retreat between phases). UI always displays **Relative Power Badges** (`1.8× Stronger`, `Realm Suppression: +2`) alongside compact `BigNum` strings.
- **Total Encirclement & Zero Plot Armor:** Outnumbered forces trapped in full encirclement (e.g., 1,000 vs. 100,000 of equal realm with no Apex protector) cannot magically escape—they suffer **total annihilation** unless a superior powerhouse breaks the ring.
- **Hidden Protectors & Emergency Allied Interventions (Symmetric Realism):**
  - *Enemy Interventions:* Rival Scions, key Elders, or allied factions may carry a **Hidden Protector**, a **Shatter-Seal Escape Talisman**, or a **High-Realm Ally** within travel/projection range who descends mid-battle to block your killing blow.
  - *Player Interventions:* You can secretly assign a **Shadow Protector Elder** to guard your Heir or an expedition, issue **Emergency Beacon Talismans**, or keep a **Rapid-Response Apex Defender** ready to tear through space and rescue surrounded legions before annihilation.

---

## 10. Analytical Calendar, Era-Adaptive Leaps & Technical Guardrails

- **Era-Adaptive Time-Skip Bar:** The 6 leap buttons scale to your current Era (Era I: `1d / 1w / 1m / 3m / 1y / 10y`; Era IV: `10y / 100y / 1ky / 100ky / 1My`; Era VII+: `1My / 100My / 1 Great Eon`).
- **Analytical Macro-Ticks (`O(1)` Performance):** Multi-year leaps use closed-form integration for Aether/resources/aging and **Poisson sampling** (`λ = rate × dt`) for discrete NPC/world events—keeping `+1,000 Year` leaps under `16ms` (offloaded to a **Web Worker** for huge skips).
- **Compounding Risk, Unattended Drift & Interrupt Budget:** Longer skips compound crisis probability (`1 - (1 - p)^t`), add **Unattended Drift** (allowing border sparks or coups to snowball), and widen variance (both Grand Catastrophes and Celestial Opportunities). Capped at **1 Critical Crisis Auto-Pause per leap** governed by customizable player interrupt rules and **Regent Standing Presets** (`Turtle & Ascend`, `Aggressive Expansion`, `Alchemy Focus`).
- **Persistence, Versioned Save Migrations & Scale Limits:** Every `GameState` carries a **`schemaVersion`** with an automatic forward migration pipeline so live Vercel updates never break player saves. Primary auto-saves use **IndexedDB** + `lz-string` compressed portable save strings; **delta-only modified map nodes**; **80–120 Active Named NPC LOD cap**; **250-entry Chronicle ring buffer** with 1-line *Era Annals*.
- **Progressive UI Disclosure & Anti-Wall-of-Text:** Following *Evolve Idle* / *Kittens Game*, advanced tabs (Alchemy, Forging, Council, Ascension) stay **hidden until unlocked by Era**. Dashboards favor scannable color-coded deltas (`-500 Grain · Drought`) with hover tooltips and search/filter on logs and rosters instead of dense walls of text.

---

## 11. Codebase Structure & Tightly Scoped 3-Phase Roadmap

```text
immortal-dynasty/
├── src/
│   ├── engine/
│   │   ├── bignum.ts         # Normalized mantissa×10^exp math & relative power badges
│   │   ├── prng.ts           # Deterministic split-stream PRNG
│   │   ├── realms.ts         # 100 major realms × 10 sub-realms (1,000 stages) + Foundation Grades
│   │   ├── will.ts           # Will-Heart, Inner Demons, Alignment, Karma/Merit, Origin Relic, Soul Remnants
│   │   ├── calendar.ts       # Analytical macro-ticks, Era-adaptive leaps, Poisson events, Storyteller
│   │   ├── domain.ts         # Era currencies, Fivefold Leylines, Spire Politics, Decrees, Bestowal & Stipends
│   │   ├── genetics.ts       # Aether Roots, Mutant affinities, Ancient Bloodlines & purity inheritance
│   │   ├── dynasty.ts        # CK3 Main Clan, Branch/Sub-Clans, Dynasty Patriarch, Renown & Clan Legacies
│   │   ├── units.ts          # Million-scale legion pools & named RPG heroes
│   │   ├── beasts.ts         # 100-realm Spirit Beasts, drops, catching/pet bonding & Beast-King Domains
│   │   ├── livingWorld.ts    # Capped-LOD autonomous NPC lives, fortunes, misfortunes & companions
│   │   ├── treasures.ts      # Procedural relics, Celestial Omens, Treasure Karma & Provenance Lore
│   │   ├── alchemy.ts        # 10-tier elixirs (6 types), 5 purity grades, toxicity & crucibles
│   │   ├── forging.ts        # 10-tier hero & legion artifacts, Eternal Flames & tribulations
│   │   ├── manuals.ts        # 10-tier ascension tomes, Grand Archive & comprehension gates
│   │   ├── world.ts          # Delta-only endless map, Planar Ascension, World Aether Cycles & Regional Trade
│   │   ├── secretRealms.ts   # Realm-capped pocket dimensions & multi-stage delves
│   │   ├── events.ts         # Calendar Grand Tournaments & Auctions
│   │   ├── diplomacy.ts      # Standing, Prestige, World-Will Oaths, Blood-Feuds, Vassals & Immortal Council
│   │   ├── adversaries.ts    # Log-Power Index, Raid Director & Shadow-of-War Nemesis Pyramid
│   │   ├── duel.ts           # Personal turn-based RPG combat (telegraphs, posture, tribulations)
│   │   ├── combat.ts         # Grand Commander 4-phase warfare (formations, morale, sky spillover)
│   │   ├── storylets.ts      # Callback-driven multi-stage narrative arcs & Mortal-to-Immortal prose
│   │   └── state.ts          # Versioned GameState (schemaVersion), IndexedDB & compressed save strings
│   └── ui/                   # (To be wireframed next — 3-pane responsive Vercel SPA)
```

### Tightly Scoped 3-Phase Build Roadmap (Anti-Scope-Overload)
- **Phase 1 — Tight Playable Core (Mortal Prologue + Realms 1–20):** `bignum`, `prng`, `realms`, `will` (core), `calendar`, `domain` (core + stipends), `genetics-lite` + `heir-transfer` (Tier-0 Destiny Pity + Strict Heir Rule), `units`, `duel` + `combat`, `adversaries`, `alchemy` (basic), `storylets` (core arcs), `state` (`schemaVersion` + IndexedDB) + Vitest soak test (`50 seeds × 10,000 years`, asserting zero `NaN`, `<500KB` save size, `<16ms` leaps). *Do not start Phase 2 until this 15-minute Mortal-to-Ascendant loop feels genuinely gripping.*
- **Phase 2 — Living World, CK3 Clans & Full Crafting:** Full `dynasty` (Branch/Sub-Clans, Ancestral Renown, Legacies), `livingWorld` (capped LOD), `beasts` (catching & pet bonding), `treasures` (Provenance Lore), `forging`, `manuals` (Grand Archive + Direct Bestowal), `diplomacy` (Vassals, Prestige, Blood-Feuds, Nemesis Pyramid), Fivefold Leyline Harmony & Regional Caravans.
- **Phase 3 — Cosmic Endgame (Realms 21–100) & Vercel Launch:** `secretRealms`, `events` (Tournaments & Auctions), **Planar Ascension**, **Immortal Council**, **Devotion/Faith Economy**, **Soul-Core Inner-Universe**, **River of Time**, and **Final World-Will Crisis** + public Vercel deployment.
