# Skyhold — Champion & Class System
**Game Design Proposal v1.0 | December 2026 | Status: Proposed, not implemented**

## 1. Vision and foundation

Skyhold is a phone-first fantasy auto-battler and island town management RPG. Champions should be recognizable residents who develop combat skills, friendships, professions and personal histories. The design combines deep character customization with persistent community management and permanent consequences.

The project handoff confirms existing summoning, classes, roles, elements, stars, personalities, synthesis, promotion, equipment, relationships, lodge systems, a player hero and real-time automatic combat with manual orders. Extend these rather than replace them. All additions and numerical values below are proposals requiring owner approval and validation against the source repository.

Each champion may have a class, specialization, combat role, elemental affinity, stars, level, summoning rarity, equipment, personality, innate traits, profession, relationships and origin. Class determines fundamental combat behavior; profession remains independent. Two champions of the same class should be able to develop differently.

Illustrative profile: Seraphina, five-star Light Templar (Dawnkeeper), tank/support, compassionate personality, blacksmith profession, protective bond, Sunken Kingdom origin and Unbreakable Resolve trait. This is a concept, not an existing champion.

## 2. Foundational classes and specializations

Long-term target: 12 classes, each with three advanced paths, totaling 36 specializations. Map existing classes into this structure before implementation; do not remove existing champions.

| Class | Weapons (proposed) | Specialization | Role | Specialty |
|---|---|---|---|---|
| Warrior | Swords, axes, shields | Guardian | Tank | Shields and protection |
| Warrior | Same | Berserker | DPS | Sustained melee damage |
| Warrior | Same | Warlord | Support | Party buffs |
| Templar | Maces, swords, shields | Dawnkeeper | Tank | Protective barriers |
| Templar | Same | Inquisitor | DPS | Holy damage |
| Templar | Same | Crusader | Support | Defensive auras |
| Rogue | Daggers, short swords | Assassin | DPS | Single-target burst |
| Rogue | Same | Shadowblade | Control | Evasion and disruption |
| Rogue | Same | Duelist | DPS | Counterattacks |
| Monk | Fist weapons, quarterstaffs | Iron Fist | DPS | Rapid combinations |
| Monk | Same | Windwalker | Control | Mobility and stagger |
| Monk | Same | Spirit Warden | Support | Damage mitigation |
| Ranger | Bows, crossbows | Marksman | DPS | Precision ranged damage |
| Ranger | Same | Beastmaster | Summoner | Animal companions |
| Ranger | Same | Trapper | Control | Battlefield traps |
| Druid | Staffs, totems | Grovekeeper | Healer | Nature restoration |
| Druid | Same | Wildshape | Tank | Animal transformations |
| Druid | Same | Stormcaller | DPS | Elemental area damage |
| Shaman | Totems, staffs, ritual maces | Spiritbinder | Healer | Spiritual restoration |
| Shaman | Same | Earthwarden | Support | Defensive totems |
| Shaman | Same | Tempest | DPS | Chain elemental attacks |
| Artificer | Launchers, crossbows, gauntlets | Machinist | Summoner | Mechanical constructs |
| Artificer | Same | Alchemist | Utility | Alchemical effects |
| Artificer | Same | Runeforger | Support | Equipment enchantments |
| Mage | Staffs, wands, spellbooks | Pyromancer | DPS | Burning |
| Mage | Same | Frostweaver | Control | Slowing and freezing |
| Mage | Same | Arcanist | DPS | Arcane burst |
| Cleric | Staffs, maces, holy relics | Lifeweaver | Healer | Direct and group healing |
| Cleric | Same | Oracle | Support | Protection and prediction |
| Cleric | Same | Exorcist | DPS | Radiant damage |
| Necromancer | Scythes, staffs, ritual daggers | Bonecaller | Summoner | Temporary undead servants |
| Necromancer | Same | Plaguebringer | DPS | Damage over time |
| Necromancer | Same | Soulbinder | Control | Enemy weakening |
| Warlock | Tomes, wands, ritual blades | Hexmaster | Control | Curses and debuffs |
| Warlock | Same | Voidcaller | DPS | Arcane area damage |
| Warlock | Same | Hellbinder | Summoner | Magical familiars |

Specializations unlock through progression rather than being permanently assigned at summoning. Summoned companions are temporary combat entities, not extra permanent party members. Necromancers cannot resurrect deceased champions.

## 3. Star progression

Separate summoning rarity, champion level and stars. Proposed maximum: six stars and level 60, subject to compatibility and balance review.

| Stars | Title | Level cap | Unlock |
|---|---|---:|---|
| 1 | Recruit | 10 | Basic attack and starting skill |
| 2 | Adventurer | 20 | Secondary skill |
| 3 | Veteran | 30 | Specialization |
| 4 | Elite | 40 | Specialization passive |
| 5 | Master | 50 | Signature ultimate |
| 6 | Ascendant | 60 | Ascendant talent and prestigious appearance |

Promotion may require experience, resources and achievements. Preserve existing synthesis mechanics until reviewed. Promotion must preserve identity, history, traits and relationships. Visual progression could evolve from simple clothing to ornate enchanted armor, subject to asset budgets.

## 4. Summoning and rarity

| Rarity | Proposed probability | Starting characteristics |
|---|---:|---|
| Common | 45% | Standard innate trait |
| Uncommon | 30% | Improved starting characteristics |
| Rare | 15% | Additional trait potential |
| Epic | 7% | Rare innate trait |
| Legendary | 2.5% | Unique trait or background |
| Mythic | 0.5% | Exceptionally rare identity |

All rarities can reach the maximum progression tier. Consider a transparent pity system after economic balancing; no threshold is approved yet. Use seeded gameplay randomness, not Math.random, for game outcomes.

## 5. Elemental affinities

| Element | Identity |
|---|---|
| Fire | Burning and sustained damage |
| Water | Restoration and cleansing |
| Earth | Defense and stagger |
| Wind | Speed and mobility |
| Lightning | Burst and chain damage |
| Ice | Slowing and freezing |
| Light | Protection and radiant magic |
| Dark | Curses and weakening |

Proposed advantage cycle: Fire > Wind > Earth > Lightning > Water > Ice > Fire. Light and Dark counter one another. A provisional 15% damage advantage keeps matchups meaningful without making unfavorable encounters automatically fatal. Elemental restoration must not bypass healer-only combat healing.

## 6. Attributes

| Primary attribute | Purpose |
|---|---|
| Strength | Physical power |
| Dexterity | Precision and physical agility |
| Intelligence | Magical damage |
| Vitality | Maximum health |
| Wisdom | Healing and mana capacity |
| Resolve | Resistance to control |

Secondary attributes: health, mana, physical attack, magic attack, armor, magic resistance, critical chance, critical damage, attack speed, movement speed, accuracy, evasion, block chance, cooldown reduction, healing power and tenacity. Establish bounded scaling and caps for mitigation, evasion, critical chance and cooldown reduction. Reuse existing attributes wherever possible.

## 7. Skills and abilities

Example Warrior / Guardian loadout (all numbers provisional):

| Ability | Cost / cooldown | Effect |
|---|---|---|
| Heavy Strike | Free / basic attack | 100% physical attack damage |
| Sweeping Slash | 15 mana / 8 s | 140% physical attack damage in area; threat |
| Shield Wall | 25 mana / 18 s | 30% damage reduction for 5 s |
| Last Bastion | 40 mana / 45 s | Temporary protective barrier for nearby allies |
| Unyielding | Passive | +10% armor below 35% HP |

Sweeping Slash and Shield Bubble are mentioned in the handoff; their actual implementations must be preserved or deliberately reconciled.

| Class | Signature skill | Effect |
|---|---|---|
| Warrior | Sweeping Slash | Area damage and threat |
| Templar | Sacred Bastion | Barrier |
| Rogue | Phantom Strike | Single-target burst |
| Monk | Spirit Palm | Stagger and disruption |
| Ranger | Arrow Storm | Ranged area damage |
| Druid | Nature's Embrace | Group restoration for healer specialization only |
| Shaman | Ancestral Totem | Temporary support |
| Artificer | Arcane Construct | Temporary companion |
| Mage | Meteor | Delayed area damage |
| Cleric | Shield Bubble | Ally protection |
| Necromancer | Bone Legion | Temporary servants |
| Warlock | Eternal Hex | Persistent debuff |

Combat healing is limited to designated healer spells and potions. Non-healers use mitigation, barriers or avoidance rather than self-healing or lifesteal. Preserve full health and mana at battle start.

## 8. Talent trees

Select one primary specialization with limited access to foundational talents. Example Warrior branches:

- Guardian: Iron Skin → Shield Mastery → Last Bastion.
- Berserker: Battle Fury → Relentless → Bloodstorm.
- Warlord: Rally → War Banner → Command.

Illustrative allocation: 15 total points, maximum 10 per branch; Guardian +2% armor per point, Berserker +2% damage, Warlord +1.5% support. These are demonstration values, not approved balance. Consider Magic Tower respecialization for a resource cost outside combat only.

## 9. Party composition and formation

Keep the existing five-champion party limit. A balanced party uses Warrior (frontline tank), Rogue and Shaman (midline damage/support), Mage and Cleric (backline damage/healer).

| Archetype | Composition | Strength | Weakness |
|---|---|---|---|
| Balanced | Warrior, Rogue, Mage, Cleric, Shaman | Versatility | No extreme specialty |
| Fortress | Warrior, Templar, Druid, Cleric, Mage | Survivability | Lower damage |
| Elemental | Warrior, Mage, Shaman, Druid, Warlock | Area damage | Mana dependence |
| Summoner | Templar, Necromancer, Ranger, Artificer, Cleric | Companions | Complex positioning |
| Boss Hunter | Warrior, Rogue, Ranger, Cleric, Warlock | Single-target damage | Limited area control |
| Expedition | Templar, Ranger, Druid, Shaman, Artificer | Utility | Lower burst |

Provide advisory warnings for missing tanks, healers or damage dealers, not hard composition restrictions. Specialization may change a class's default role.

## 10. Combat AI and tactics

Configure champions before entering a dungeon:

- Stance: aggressive, balanced or defensive.
- Target priority: nearest enemy, lowest health, highest threat, bosses/elites or protection of vulnerable allies.
- Ultimate usage: whenever available, bosses/elites, emergency only or manual.
- Healer spell threshold: illustrative 20–80% HP, default 50%.
- Optional defensive repositioning when critically injured.

Complement the existing skill wheel, aiming, manual orders and auto mode. Manual instructions take precedence. Personality must not make champions unpredictably disobey commands.

## 11. Personalities and innate traits

| Personality | Strength / preference | Potential drawback |
|---|---|---|
| Brave | Danger and morale | Dislikes inactivity |
| Cautious | Survival | Dislikes dangerous expeditions |
| Compassionate | Friendships | Affected by deaths |
| Ambitious | Promotion | Dislikes limited opportunity |
| Stoic | Stable morale | Slow bond formation |
| Sociable | Community interactions | Dislikes isolation |
| Scholarly | Research and magic | Prefers intellectual jobs |
| Industrious | Production | Dislikes inactivity |
| Adventurous | Exploration | Dislikes repetition |
| Loyal | Strong bonds | Affected by separation |
| Competitive | Training and achievement | Rivalries |
| Solitary | Independent work | Slow social bonds |

Proposed traits: Iron Constitution (+5% HP), Quick Reflexes (+3% evasion), Arcane Gift (+5% magic attack), Keen Eye (+3% accuracy), Natural Leader (small morale benefit), Master Artisan (crafting efficiency), Green Thumb (agriculture), Explorer (expedition utility), Night Owl (night preference), Fragile (reduced HP), Hotheaded (social disagreements), Slow Learner (reduced XP).

Consider one or two innate traits and earned traits through achievements. Keep bonuses modest to discourage discarding imperfect recruits.

## 12. Relationships

Extend existing lodge, happiness, wishes and bond systems.

| Score | Status | Proposed benefit |
|---|---|---|
| 0–19 | Acquaintance | None |
| 20–39 | Familiar | Social interactions |
| 40–59 | Friend | Small happiness benefit |
| 60–79 | Trusted | Cooperation |
| 80–99 | Devoted | Minor party synergy |
| 100 | Unbreakable Bond | Unique relationship event |

Shared dungeon clears, jobs, meals, wishes, lodge activities and difficult encounters develop bonds. Future mentorship, rivalry, friendship and romance may create emergent stories. Keep combat bonuses bounded.

## 13. Professions and island management

| Profession | Purpose |
|---|---|
| Blacksmith | Equipment production |
| Alchemist | Potions and consumables |
| Farmer | Food production |
| Herbalist | Ingredient gathering |
| Enchanter | Runes and enchantments |
| Carpenter | Construction and furniture |
| Cook | Meals and lodge happiness |
| Scholar | Research and training |
| Miner | Ore and stone |
| Hunter | Wilderness resources |
| Guard | Island defense |
| Merchant | Trading |

Class and profession remain independent; modest affinities are optional. Integrate reserves, town jobs, lodge, Wildgate and Magic Tower. Cooking, furniture crafting and other deferred systems remain inactive until owner approval.

## 14. Equipment

Extend the existing paper-doll inventory rather than replacing it. Proposed slots: helmet, chest, gloves, boots, weapon, offhand, belt, amulet and two rings. Verify actual slot definitions first. Customization may include type, grade, quality, affixes, sockets, runes and sets.

| Set | Role | Two-piece bonus | Four-piece bonus |
|---|---|---|---|
| Iron Sentinel | Tank | +8% armor | Better barriers |
| Ashen Fury | Melee DPS | +5% physical attack | Improved critical damage |
| Moonweaver | Healer | +5% healing power | Healer spell efficiency |
| Stormcaller | Mage | +5% magic attack | Elemental damage |
| Silent Fang | Rogue | +3% critical chance | Damage against weakened enemies |
| Wildheart | Ranger/Druid | +5% vitality | Companion or nature abilities |

All newly summoned champions start with one weapon and STARTER_CLOTHES.

## 15. Permadeath and legacy

Propose a Hall of the Fallen memorial that preserves names, portraits, classes, highest stars, dungeon achievements, time in Skyhold, bonds and accomplishments. Surviving champions may visit. Rewards should be historical or cosmetic; death must never become a resource farming strategy.

Possible titles: Goblinsbane (major goblin boss), The Unbroken (survived difficult battles), Defender of Skyhold (town defenses), Master Artisan (profession mastery), Trailblazer (expeditions), The Beloved (strong friendships), Elder of Skyhold (long residency), The Ascendant (maximum promotion).

No resurrection, save import/export or restoration feature that bypasses permadeath.

## 16. Player hero

Offer player-selected class, customizable appearance, player-directed personality, equipment, profession, specialization and expanded leadership talents. Potential leadership benefits: expedition coordination, administration, training efficiency and party support. Do not make the hero automatically stronger than everyone else. Verify existing hero-death behavior before proposing any exemptions.

## 17. Champion lifecycle and variety

Summon → recruit and equip → develop through combat, training, jobs and bonds → promote and specialize → master and earn titles. Permanent death at any applicable stage leads to the memorial, not resurrection.

The theoretical variety is 12 classes × 3 specializations × 8 elements × 12 personalities × 12 professions = 41,472 parameter combinations, assuming all are allowed. This is not a count of individually authored champions and excludes rarity, traits, equipment, names and appearances.

## 18. Implementation roadmap

| Phase | Scope | Acceptance criteria |
|---|---|---|
| 1 | Champion foundation and audit | Existing architecture mapped; compatibility and migration plan approved |
| 2 | Class expansion | Distinct core roles; existing champions preserved; seeded tests pass |
| 3 | Specializations | Unlocks and role changes validated; no save regressions |
| 4 | Combat tactics | Auto behavior and manual override work on mobile |
| 5 | Talents and progression | Bounded bonuses; promotion preserves identity; balance reviewed |
| 6 | Individuality | Traits, jobs and bonds integrate with active systems |
| 7 | Legacy and endgame | Memorial cannot restore or exploit deceased champions |
| 8 | Visual expansion | Models, portraits, effects meet approved asset and mobile budgets |

Suggested initial roster: Warrior, Rogue, Ranger, Mage, Cleric and Templar. Preserve any other existing classes. Introduce complex summons, transformations and constructs later. Do not implement the full system in a single change.

## 19. Instructions for Claude Code and Codex — Phase 1

### Objective
Prepare a maintainable, data-driven expansion toward the proposed system. This initial assignment is a read-only technical review, not authorization to implement gameplay changes.

### Required reading
- CLAUDE.md, README.md, docs/PORTING.md, scripts/layers.js
- js/champions.js, js/skills.js, js/units.js, js/unitsview.js, js/hero.js
- js/gear.js, js/inventory.js, js/raid.js, js/raidfight.js, js/raidskills.js, js/raidorders.js
- js/relationships.js, js/lodge.js, js/life.js, js/core.js, types/save.d.ts
- Relevant tests and existing balance baselines

### Deliverables
1. Document current classes, roles, skills, attributes, elements and progression.
2. Compare existing systems with this proposal; identify reusable systems and conflicts.
3. Propose data-driven class and specialization architecture, stable identifiers and save migration requirements.
4. Identify automated tests, performance impacts, asset-size implications and dependencies.
5. Provide phased implementation steps and acceptance criteria in plain language.
6. Flag unsupported assumptions and decisions needing owner approval.

### Mandatory constraints
- Preserve existing champions, saves, party limit of five and permadeath.
- No save import/export; no resurrection or death bypass.
- Combat healing only via designated healer spells and potions.
- New champions start with one weapon and STARTER_CLOTHES; full health and mana at battle start.
- Preserve seeded randomness via rand(); rerun balance checks for combat changes.
- Respect data/rules/platform/view boundaries; rules must not touch DOM, UI, sound or 3D directly.
- Use js/text.js and existing localization conventions for visible wording.
- Preserve touch usability at 360×640.
- Save changes require SAVE_STEPS, types/save.d.ts updates and old-save tests; upgrades must not make the game easier.
- Do not raise build or asset budgets or activate deferred features without owner approval.
- Coordinate with the other coding agent; do not modify the same branch concurrently.
- During preliminary review, do not modify files, commit, open PRs or merge. Merging is the owner's decision.

### Validation after separately approved implementation
Run lint, types, format checks and relevant tests during development. Before commit run full npm test; before PR also run npm run test:dist. Run npm run balance for combat changes and compare with scripts/balance.json. Update picture baselines only for intended visual changes. Use isolated tests and existing helpers rather than fixed pauses.

## 20. Status and limitations

This Markdown file is a portable version of the champion design proposal. Interactive chat prototypes and illustrative reference imagery are represented by tables and written specifications rather than embedded widgets. The source repository has not been inspected, and no code, saves or GitHub files have been changed. Existing functionality is based on PROJECT_HANDOFF.md (December 2026); all proposed classes, numbers, progression and additional mechanics require owner approval, technical verification and balance testing. The handoff's owner rules take precedence over this proposal.
