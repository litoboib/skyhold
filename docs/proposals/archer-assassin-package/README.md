# Archer and Assassin paths

**Design handoff for Claude Code** · Six specialisations · 54 actions · No game changes

One of each class’s three paths can be chosen at champion level 15. All six fit the existing six-button layout. The numbers below are starting values for a level-one dungeon trial. They have been checked by arithmetic, not by running simulated battles.

| Class    | Path                        | Best moment                           | What to watch on a phone                  |
| -------- | --------------------------- | ------------------------------------- | ----------------------------------------- |
| Archer   | [Stillstring](#stillstring) | A long, clear shot at the warchief    | The eye closing on the attack button      |
| Archer   | [Rainwright](#rainwright)   | A pack entering a narrow gate         | The ring shrinking before the second fall |
| Archer   | [Gatekite](#gatekite)       | A goblin reaching the healer          | The gap between hunter and quarry         |
| Assassin | [Stitchknife](#stitchknife) | A tough target with time to bleed     | How many stitches have tightened          |
| Assassin | [Gloamstep](#gloamstep)     | A monster turning towards a companion | A rear opening before concealment ends    |
| Assassin | [Hushsteel](#hushsteel)     | A shaman drawing breath in a crowd    | The latch on a vulnerable monster         |

**Read with** `archer.json` and `assassin.json`. Each is a list of three path records. Action effects and auto decisions are human-readable specifications. Levels, waits, default button numbers and references are structured. Apply the shared rules below to both lists. A null default button means a choice learned later. Use the explicit IDs as supplied. The rules and worked examples assume the recommended answers below.

## What needs an owner decision

1. **Should monsters also have the 40% armour floor?** The brief says yes for ordinary hits. The no-mana web branch at `3256227` gives that protection to champions. For example, an ordinary 100 hit against 90 monster armour deals **10 in the game** or **40 under the brief**. I recommend retaining the live rule until you approve a change across all classes. No path relies on changing it. Both calculations appear below.
2. **Should an Archer’s weapon multiply a primary or every action?** I recommend primaries only, as today. A double crossbow can land three bolts, but a skill like Rivet Shot remains one attack. Giving every skill three hits would change damage, armour and trigger frequency.
3. **How should paths treat foundation skills already learned?** I recommend preserving them on the champion, replacing their combat buttons and automatic use while specialised. A path should never run a second copy of Bleed, Vanish or Blood Thirst underneath its bar.
4. **How should a solo Gloamstep hide?** I recommend retaining the encounter and its targets’ existing combat state. Suppress target selection briefly, never erase threat or start a reset. If this cannot be guaranteed, hold Lantern Out for review in solo play. No encounter may be escaped by hiding.

## Shared contract

### Choices and timing

| Level  | Change                                                                                                                      |
| ------ | --------------------------------------------------------------------------------------------------------------------------- |
| 1–14   | Existing class and equipment rules, no path changes. A champion who declines a path keeps the foundation kit.               |
| 15     | Choose a path. Gain rank I, primary in button 1, signature in 2 and the three starting flex choices in 3–5, in table order. |
| 18     | Either primary fits button 1. The two share one attack timer.                                                               |
| 20     | Rank II replaces rank I. Never add the ranks together.                                                                      |
| 22, 26 | Add one new choice at each level to the pool for buttons 3–5. Choose three distinct flex actions.                           |
| 30     | Button 6 opens for the path ultimate. It stays empty before 30.                                                             |
| 40     | Choose one mastery. It works only while its named action is equipped. Replacing that action suspends the mastery.           |

Use actual champion levels, with no star credit. Equip and change paths at home under existing restrictions. Preserve the longer outstanding wait on a swap. Keep class stats, attack speed modifiers, weapon permissions and baseline threat as they are. Leave the ordinary, non-path roster unchanged. The foundation analogues here are design lineage, not extra unlock requirements.

- **Wait** means game seconds between successful starts. For a primary this is the base attack interval. Use normal game speed and existing cooldown rules. Special actions resolve immediately unless specified. A delayed hit does not lock movement or stop other attacks. An invalid selection costs nothing. Once a legal shot is launched its wait is spent even if it misses. A timed effect applies from its start up to, but excluding, its expiry. Resolve due pulses, including a final tick, before expiry cleanup and new orders at the same instant. Evaluate HP thresholds just before the hit. “Below” is strict.
- **State** belongs to the individual champion and, where applicable, the specific foe. Use battle time, stable actor references and saved remaining times. Save pending impacts, hit lists, spent guarantees, rear permissions and passive waits with the existing battle. Never repeat a paid hit on resume. Clear target-bound state on target loss. Cancel outstanding effects on the owner’s death or area exit. Carry the ordinary action waits as the current road rules do. Copies and clones neither trigger nor inherit path effects.
- **Safety** stays with the existing game. Cooldowns and stated conditions are the only costs. No extra resource, party healing, ally shield, revival, retreat or death prevention. The only new heal is Waxed Cord on its user. Keep the existing dash identical. No cast here starts, consumes or refreshes a dash. No skill cancels combat, restores a dead actor or changes a town rule.

### Targets and control

- Measure on the ground at **20 game units per metre**. Default Archer reach is **11.5 m** to a foe or ground point. Default Assassin reach is **1.2 m** for a primary and **1.7 m** for a targeted skill. Retain the existing extra body allowance for melee against large models. Explicit ranges replace defaults. Circles give radii. Cones give total angles and extend from the caster. Include edges. Area checks use centres. All targeted actions need sight and must respect walls. A line from the impact centre to each victim must also be clear.
- Choose living, present, targetable enemies under normal battle rules. Auto considers only awake foes in combat. Taps use the auto aim ranking, ignoring tactical reasons to hold a ready skill. A deliberate aim or target order wins if legal. Mobile means able to walk now. Moving means displacement in the last battle step. A neighbour is a distinct living enemy. An empty ground point can be chosen by hand. Area attacks hit once per foe per listed impact with no repeated contacts from a single projectile. Self and ally-centred circles take their centre at cast time. Delayed ground attacks stay where placed. Delayed target hits follow that same living foe and require the original reach and sight again. Already applied wounds tick regardless of distance.
- **Pin** stops walking only. **Slow** cuts walking speed by the named fraction. Neither stops an attack or cast. Apply the strongest current slow, with separate expiries. Pins override slow while active. Respect existing immunities. Treat bodies flagged as bosses as immune to pins, slows and pushes. Keep damage and only explicitly granted bonuses. A break stops a live interruptible cast, including one by a boss if eligible, without cancelling ordinary blows, fuses or heavy wind-ups.
- Respect existing hit mitigation. A self guard affects only direct incoming hits after normal mitigation, before HP loss. It never applies to damage over time. No path gives armour reduction to the party. All armour exceptions are local to the named blow.

### Damage and equipment

**Reference case** — Level 30, 100 attack, 1,000 max HP, up to six monsters and three champions within 12 m. AP is the champion’s current attack power. 125% AP is 125 damage at 100 attack before defences. Checks assume all shots land, zero armour, neutral modifiers and no criticals unless specified. Use rank II except where stated. Mastery examples use level 40 with the same reference stats. Keep fractions internally.

For one landed hit let **D** be raw damage after attack, critical and applicable multipliers. **A** is current armour after existing effects, multiplied by the remaining fraction after this hit’s stated penetration. At 50% penetration, 60 armour becomes 30 for one hit. No negative armour. The reference branch uses **max(1, D − A)** against monsters. If the owner approves the brief’s floor, use **max(1, 0.4 × D, D − A)** for each ordinary projectile or melee primary. Keep skill hits on the current rule. A miss deals zero. Each separate skill hit or tick applies armour separately. Damage additions in one hit use one armour subtraction. No new armour bypass on wounds.

| Archer weapon   | Per primary, after adding any path bonuses to the listed AP                    | Example at 100% AP, no critical, no armour |
| --------------- | ------------------------------------------------------------------------------ | ------------------------------------------ |
| Bow             | Two arrows, each ×0.60                                                         | 60 + 60                                    |
| Longbow         | Two arrows, each ×0.60 and +10 percentage points to the shared critical chance | 60 + 60                                    |
| Heavy crossbow  | One bolt ×1.20, ignores all armour for that bolt                               | 120                                        |
| Double crossbow | Three bolts, each ×0.50                                                        | 50 + 50 + 50                               |

Roll the existing primary critical once per attack, then existing accuracy separately per projectile. Ordinary Archer base critical chance is 10%, multiplier ×1.5. A longbow therefore starts at 20%. A landed primary means at least one hit. Run secondary effects once after the volley. Weapon multipliers apply only to the primary. With no ranged weapon, retain the game’s unarmed fallback with one ×1 shot. Path code must reach the weapon-specific primary branch too.

An Assassin’s ordinary critical chance starts at **35%** and deals **×2.2**. Apply flat AP additions before the multiplier. A guaranteed critical replaces the roll once. Two guarantees never multiply each other. A second blade gives no free second action. Preserve the game’s existing equipment bonuses. Non-primary hits use the normal skill damage route, with no extra critical or accuracy roll. No secondary hit starts another passive.

### Automatic play and presentation

Each Auto cell tells an unsteered champion when and how to use that action. Respect manual mode and steering. Check ready actions against live targets each turn. In order, handle an eligible interrupt, imminent personal danger, the path’s priority list, then the primary when ready. One special action per decision. If a skill can also hit outside the interrupt window, never use that fallback on an as-yet unrecognised cast to bypass the reaction delay. Preserve normal primary cadence. A hold instruction in a path’s Auto notes takes precedence over the list. Skip unequipped actions. Unmet conditions mean hold that skill. “Prefer” ranks choices without forbidding an ordinary fallback. For primaries fall back to current legal target, then nearest. Stay in normal formation and reach rules unless a skill explicitly moves the champion.

Auto recognises a cast after the game’s **1 s** reaction delay. Choose the least time remaining, then nearest. If another champion already broke it, re-evaluate. Do not spend a held interrupt on an absent cast. For area aim test each legal foe centre or bearing, or each living champion for a friendly centre. Pick the most qualifying targets, then listed tie preferences, then nearest centre and stable battle order. If multiple interrupt actions are ready against the same priority target, use their path order. For other ties use nearest then stable battle order. A caster-capable foe is one whose current monster kit includes a breakable cast. Prefer lowest absolute HP for “lowest HP”. Fractions always refer to the target’s own maximum.

Use one bold shape per dark round button as suggested in the last column. A small indicator may reuse a button. Do not add a seventh action, a meter or a new movement control. Any flash or shake stays on the enemy struck. Reuse current models, animations, decals and projectile trails.

## Archer

Stillstring develops Long Shot’s precision. Rainwright turns Volley and Barrage into timed fields. Gatekite builds on Pinning Arrow. All four ranged weapons remain legal on all three paths. The gear lines give preferences only.

### Stillstring

**Trade a clear patch of ground for sustained damage against one large target.**

_Can I finish one more shot before I have to move?_

The watch on Stonebridge’s south tower learns to shoot between gusts. A Stillstring carries that patience down to the road, planting both heels before picking out a seam in a breastplate.

**Gear** — Longbow for critical shots. Heavy crossbow against plate. Light or medium armour.

**Weakness** — A pursuer inside 6 m or a forced step costs the next settled shot.

**Passive · Set Heels**

- **Level 15** — After 1.2 s continuously stationary in combat, add 8% AP to the primary coefficient against a target at least 6 m away.
- **Level 20** — Replace 8% AP with 14% AP. The same distance and time apply.

Any actual movement resets the stationary timer, including a push. Turning and firing in place do not. The feather belongs to its shooter. Only one target can wear it per shooter. Its first qualifying hit spends it even if the foe dies. Show a closed eye when both time and distance qualify. In this path a pursuer is a foe targeting the shooter.

**Actions**

| ID                            | Name            | Slot           | Level | Wait (s) | Effect                                                                                                                                                                              | Auto                                                                                                                                                                              | Button idea             |
| ----------------------------- | --------------- | -------------- | ----: | -------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `stillstring_quiet_draw`      | Quiet Draw      | primary 1      |    15 |      1.2 | 110% AP to one foe.                                                                                                                                                                 | Shoot the boss first, otherwise the foe with most current HP.                                                                                                                     | A taut string           |
| `stillstring_walking_nock`    | Walking Nock    | primary choice |    18 |        1 | 90% AP to one foe, or 103% AP if the shooter moved in the last 1 s. Never combine the movement bonus with Set Heels. Use whichever yields the higher coefficient.                   | Shoot the closest pursuer within 6 m, otherwise the feathered foe.                                                                                                                | A boot beside a nock    |
| `stillstring_red_fletching`   | Red Fletching   | signature 2    |    15 |       10 | 80% AP to one foe. Feather it for 6 s. The next damaging flex or ultimate hit by this Archer on it gains 40% AP in that hit.                                                        | If settled with the ultimate ready, feather a boss or, in its absence, a captain above half HP. Otherwise use on a boss or highest-HP foe if a damaging flex is ready within 2 s. | One crimson feather     |
| `stillstring_rivet_shot`      | Rivet Shot      | flex 3         |    15 |        9 | 155% AP to one foe. Ignore 50% of its current armour for this hit only.                                                                                                             | Shoot the feathered foe, otherwise the foe with most armour.                                                                                                                      | A split rivet           |
| `stillstring_hock_cord`       | Hock Cord       | flex 4         |    15 |       12 | 80% AP to one foe. Pin for 1.8 s.                                                                                                                                                   | Pin the nearest mobile non-boss pursuing the shooter within 5 m.                                                                                                                  | A knotted cord          |
| `stillstring_narrow_gap`      | Narrow Gap      | flex 5         |    15 |        8 | 115% AP to one foe. Break its cast.                                                                                                                                                 | Fire at the first eligible caster.                                                                                                                                                | An arrow through a slit |
| `stillstring_last_notch`      | Last Notch      | flex choice    |    22 |       12 | 110% AP to one foe, replaced by 205% AP below 30% HP.                                                                                                                               | Shoot the lowest-HP foe below 30% HP.                                                                                                                                             | A notched arrowhead     |
| `stillstring_range_stake`     | Range Stake     | flex choice    |    26 |       16 | For 5 s, reduce the Set Heels distance requirement from 6 m to 3 m. The stationary time still applies.                                                                              | Use after 1.2 s stationary when the current foe is at least 3 m but under 6 m away.                                                                                               | A striped range post    |
| `stillstring_through_the_eye` | Through the Eye | ultimate 6     |    30 |       80 | Lock one foe. In 1 s hit it for 300% AP, or 410% AP if stationary throughout that second and at least 6 m away at impact. Recheck range and sight. Movement only removes the bonus. | Lock a feathered boss when settled. Without a boss, lock a feathered captain above half HP when settled.                                                                          | A brass sight aperture  |

**Auto priority** — Narrow Gap → Hock Cord → Through the Eye → Red Fletching → Range Stake → Last Notch → Rivet Shot → primary. Narrow Gap breaks casts. Hock Cord answers danger. Hold other feather spenders during the 1 s flight of Through the Eye unless an interrupt or emergency is needed. For auto, settled means the passive is active against the chosen foe. When the ultimate is ready against a boss or captain above half HP at 6 m or more, hold Red Fletching until settled. If a feather is already on a settled target, try the ultimate before other non-emergency attacks.

**Level 40 · choose one mastery**

- **Split Rivet** requires **Rivet Shot**. Rivet Shot ignores 100% of armour on a feathered foe for that hit. Check the feather before spending it.
- **Field Measure** requires **Range Stake**. Range Stake also cuts the stationary requirement to 0.4 s while active. Credit actual time already stationary. Auto may activate it after 0.4 s at any legal range of at least 3 m if not already settled.

**Sample builds**

| Build       | 1            | 2             | 3          | 4           | 5          | 6               | At 40         |
| ----------- | ------------ | ------------- | ---------- | ----------- | ---------- | --------------- | ------------- |
| Tower watch | Quiet Draw   | Red Fletching | Rivet Shot | Narrow Gap  | Last Notch | Through the Eye | Split Rivet   |
| Road patrol | Walking Nock | Red Fletching | Hock Cord  | Range Stake | Narrow Gap | Through the Eye | Field Measure |

**In play** — Do I step away from a telegraphed blow, losing Set Heels? Evade first. Walking Nock rewards the next moving shot.

**Cases to verify**

1. At 6 m after 1.2 s, Quiet Draw has coefficient 124% AP at rank II. A bow with two ordinary hits deals 74.4 + 74.4. At 5.99 m it deals 66 + 66.
2. At rank I under the same conditions a heavy crossbow deals 118 × 1.2 = 141.6 through 90 armour. One step drops this to 132 until settled again.
3. On 60 armour, a feathered Rivet Shot deals 155 + 40 − 30 = 165. Split Rivet makes it 195. The feather is gone either way.
4. Move at 0.7 s of Through the Eye and stay in sight at 8 m. The hit is 300. Stay still instead for 410. Breaking sight at impact gives 0 and spends the wait.

### Rainwright

**Time a second fall of arrows for the ground the pack will occupy.**

_Will the pack still be here when the second flight lands?_

Orchard guards used to listen for the pause between hailstones and the crash of breaking branches. A Rainwright teaches goblins to fear that pause. The first flight stakes out a patch of earth and the second punishes anyone still there.

**Gear** — Bow for pairs of quick arrows or double crossbow for light bolts. Light or medium armour.

**Weakness** — A moving pack can leave the second impact empty.

**Passive · Afterfall**

- **Level 15** — The second beat of each two-beat action gains 15% AP against each foe hit by its first beat.
- **Level 20** — Replace 15% AP with 25% AP per returning foe.

A beat is a single area hit. Record the first beat’s victims separately for each cast. A foe can leave and re-enter. The second beat also hits newcomers at base power. Rain centres stay fixed. Side Nock’s secondary arrow is a separate skill hit that cannot trigger another secondary arrow. Mark the next impact with a thinning circle on the ground.

**Actions**

| ID                         | Name          | Slot           | Level | Wait (s) | Effect                                                                                                        | Auto                                                                                   | Button idea                        |
| -------------------------- | ------------- | -------------- | ----: | -------: | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------- |
| `rainwright_side_nock`     | Side Nock     | primary 1      |    15 |      1.2 | 95% AP to one foe. If any projectile lands, deal 30% AP once to its nearest other foe within 2 m.             | Shoot a foe with a neighbour within 2 m, preferring the most neighbours.               | Two splayed arrowheads             |
| `rainwright_drum_nock`     | Drum Nock     | primary choice |    18 |      1.1 | 100% AP to one foe, or 112% AP if inside a pending friendly rain from this Archer.                            | Shoot a foe in the next pending rain, preferring the earliest impact.                  | A taut drumskin                    |
| `rainwright_orchard_rain`  | Orchard Rain  | signature 2    |    15 |       12 | Two beats at a ground point, radius 2.5 m. Deal 55% AP now and 65% AP after 1.5 s.                            | Centre on at least two foes or one boss. Prefer pinned foes on ties.                   | A falling pear pierced by an arrow |
| `rainwright_mud_scatter`   | Mud Scatter   | flex 3         |    15 |       10 | 80% AP in a 2.5 m ground circle. Slow by 35% for 2 s.                                                         | Hit at least two mobile non-bosses. Prefer a group inside a pending rain.              | A splash of mud                    |
| `rainwright_low_ceiling`   | Low Ceiling   | flex 4         |    15 |        8 | 100% AP to one foe. Break its cast. Deal 45% AP once to each other foe within 1.5 m of it.                    | Prioritise a caster. Otherwise hit a foe with two neighbours inside 1.5 m.             | A broken roof tile                 |
| `rainwright_threshing_fan` | Threshing Fan | flex 5         |    15 |        9 | 100% AP in a 70° cone of length 6 m.                                                                          | Turn to cover at least two foes or a single foe within 3 m.                            | A fan of shafts                    |
| `rainwright_roof_nails`    | Roof Nails    | flex choice    |    22 |       14 | Two beats in a 1.5 m ground circle. Deal 70% AP now and 100% AP after 1 s.                                    | Choose a boss, a pinned target or at least two foes in the circle.                     | A square iron nail                 |
| `rainwright_late_harvest`  | Late Harvest  | flex choice    |    26 |       16 | One ground impact after 1 s, radius 3 m. Deal 90% AP, replaced by 150% AP to each foe below 40% HP at impact. | Choose at least two foes with one below 40% HP, or a boss below 40% HP.                | A bent ear of wheat                |
| `rainwright_black_orchard` | Black Orchard | ultimate 6     |    30 |       80 | Two beats in a 3.5 m ground circle. Deal 110% AP now and 155% AP after 2 s.                                   | Cover at least four foes or a boss with one neighbour. Prefer clusters already slowed. | A black tree crowned with arrows   |

**Auto priority** — Low Ceiling → Mud Scatter → Black Orchard → Orchard Rain → Roof Nails → Late Harvest → Threshing Fan → primary. Low Ceiling takes the interrupt first. With no cast to break, spend Low Ceiling only on its stated cluster. Use Mud Scatter before delayed shots. A pending rain is any of your ground circles with an impact still due, including Late Harvest. Use only these circles for Drum Nock.

**Level 40 · choose one mastery**

- **Low Branches** requires **Orchard Rain**. Orchard Rain’s first beat also slows for 30% for 1.5 s. Bosses keep their speed.
- **Roofing Crew** requires **Roof Nails**. Increase only the second radius of Roof Nails from 1.5 m to 2.5 m. Newcomers never receive Afterfall.

**Sample builds**

| Build        | 1         | 2            | 3           | 4            | 5             | 6             | At 40        |
| ------------ | --------- | ------------ | ----------- | ------------ | ------------- | ------------- | ------------ |
| Orchard gate | Side Nock | Orchard Rain | Mud Scatter | Low Ceiling  | Threshing Fan | Black Orchard | Low Branches |
| Town roofs   | Drum Nock | Orchard Rain | Roof Nails  | Late Harvest | Low Ceiling   | Black Orchard | Roofing Crew |

**In play** — Open with Mud Scatter at a gate, then put Orchard Rain over it. If the pack crosses the gate before the second fall, use the close fan instead.

**Cases to verify**

1. Two foes stay for both beats of Orchard Rain. At rank II each takes 55 + 65 + 25 = 145. Together they take 290.
2. A foe leaving before beat two takes 55. A newcomer takes 65. At rank I a foe that leaves then re-enters takes 135.
3. Three ordinary double-crossbow bolts from Side Nock deal 3 × 47.5 = 142.5 to the target. One neighbour takes 30 total. Three misses produce 0 on both.
4. With Roofing Crew a stationary foe 2 m from Roof Nails takes 100. The foe at its centre takes 70 + 100 + 25 = 195 at rank II.

### Gatekite

**Keep one pursuer at a time off the party’s heels.**

_Which gap will close first, mine or my companion’s?_

A Gatekite walks beside the last cart in a caravan. When a goblin slips past the front rank, the archer spools a cord around its ankles and lets the cart pull away.

**Gear** — Bow or double crossbow for reliable contact. Heavy crossbow for armoured hunters. Light or medium armour.

**Weakness** — A lone boss that ignores movement control leaves little work for the cords.

**Passive · Tight Line**

- **Level 15** — A primary that lands on a pursuer within 2.5 m of its quarry adds one 30% AP skill hit and slows it by 25% for 1.5 s. Once per foe per Archer every 5 s.
- **Level 20** — Replace 30% AP with 45% AP and 25% slow with 35%. Keep the duration and wait.

A pursuer is a foe targeting a living party champion, including the shooter. Its quarry is that champion. Check the distance from foe to quarry at the start of the shot. A boss still takes bonus damage. Shortest gap means the smallest such distance. Push directly away from the quarry and stop at the first impassable point.

**Actions**

| ID                      | Name         | Slot           | Level | Wait (s) | Effect                                                                                                                                            | Auto                                                                                         | Button idea                   |
| ----------------------- | ------------ | -------------- | ----: | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------- |
| `gatekite_escort_shot`  | Escort Shot  | primary 1      |    15 |      1.1 | 100% AP to one foe.                                                                                                                               | Shoot the pursuer with the shortest gap.                                                     | A fletched arrow over a wheel |
| `gatekite_close_string` | Close String | primary choice |    18 |     0.95 | 90% AP to one foe, or 100% AP within 4 m of the shooter.                                                                                          | Shoot the closest foe within 4 m, otherwise the shortest-gap pursuer.                        | A short curved bow            |
| `gatekite_towline`      | Towline      | signature 2    |    15 |       10 | 100% AP to one pursuer. Push it 2 m away from its quarry. When used on a boss, deal 145% AP instead, with no push.                                | Target the shortest gap up to 2.5 m. If none qualifies, hit a pursuing boss.                 | A taut rope loop              |
| `gatekite_wheel_pin`    | Wheel Pin    | flex 3         |    15 |        9 | 85% AP to one foe and pin for 2.5 s.                                                                                                              | Pin a moving unpinned non-boss pursuer at a gap of 2.5–5 m.                                  | A pinned wheel                |
| `gatekite_cut_the_cry`  | Cut the Cry  | flex 4         |    15 |        8 | 115% AP to one foe and break its cast.                                                                                                            | Shoot the earliest eligible caster.                                                          | A severed horn strap          |
| `gatekite_gravel_wake`  | Gravel Wake  | flex 5         |    15 |       14 | Deal 80% AP and slow by 40% for 3 s in a 2 m circle centred on one living party champion within 10 m, including self.                             | Choose the champion with the most foes in the circle, at least one mobile non-boss required. | A spray of gravel             |
| `gatekite_running_knot` | Running Knot | flex choice    |    22 |       12 | Deal 100% AP to one foe. After 1.5 s deal another 75% AP if it has moved at least 1.5 m from its original point, including pushes.                | Select a moving pursuer at a gap of at least 3 m.                                            | A loose slipknot              |
| `gatekite_gate_bolt`    | Gate Bolt    | flex choice    |    26 |       11 | 150% AP to one foe, replaced by 200% AP if pinned or slowed by anyone at impact.                                                                  | Shoot a pinned or slowed foe, otherwise a boss.                                              | A sliding iron bolt           |
| `gatekite_bar_the_road` | Bar the Road | ultimate 6     |    30 |       80 | 210% AP and a 2 s pin in a 4 m circle around a living party champion within 10 m, including self. Bosses take 290% AP instead and resist the pin. | Choose the champion with the most nearby foes, at least three or a boss required.            | A dropped portcullis          |

**Auto priority** — Cut the Cry → Bar the Road → Towline → Running Knot → Wheel Pin → Gravel Wake → Gate Bolt → primary. Cut the Cry breaks casts. Towline takes precedence over a mass pin if a pursuer is within 1 m of a champion. Running Knot compares start and finish positions, not distance travelled. Use the quarry’s facing to push in the rare case of coincident centres.

**Level 40 · choose one mastery**

- **Long Rope** requires **Towline**. Towline pushes 3 m instead of 2 m. If terrain stops it short of 3 m, deal a separate 40% AP hit. Never trigger this on a boss.
- **Iron Ferrule** requires **Gate Bolt**. Gate Bolt on a pinned foe deals 225% AP instead of 200% AP and ends this Archer’s pins on it after damage. Other sources’ pins stay.

**Sample builds**

| Build         | 1            | 2       | 3         | 4            | 5           | 6            | At 40        |
| ------------- | ------------ | ------- | --------- | ------------ | ----------- | ------------ | ------------ |
| Caravan guard | Escort Shot  | Towline | Wheel Pin | Cut the Cry  | Gravel Wake | Bar the Road | Long Rope    |
| Hunter trap   | Close String | Towline | Wheel Pin | Running Knot | Gate Bolt   | Bar the Road | Iron Ferrule |

**In play** — Use Wheel Pin on the approach, then shoot the pinned hunter with Gate Bolt. Save Towline for the one that gets through.

**Cases to verify**

1. At a 2.5 m gap, Escort Shot with a bow at rank II deals 60 + 60 + 45 = 165. At 2.51 m it deals 120. If only one arrow lands at 2.5 m it deals 105.
2. Trigger Tight Line at 0 s. A qualifying hit at 4.99 s adds 0. At 5 s it adds 45 once, even with three bolts.
3. A wall 0.8 m behind the pursuer stops Long Rope there. It takes 100 + 40 = 140. A boss takes 145 and moves 0 m.
4. Bar the Road catches two goblins and one boss. Total damage is 210 + 210 + 290 = 710. Only the goblins stop for 2 s.

## Assassin

Stitchknife develops Bleed, Finish and a small self-only part of Blood Thirst. Gloamstep develops Vanish and Shadow Step. Hushsteel concentrates on the interrupt and finishing strike. None of these adds a second summon or changes the behaviour of an existing clone.

### Stitchknife

**Open a wound and judge whether its victim will live long enough for the last tick.**

_Do I cut the thread now or leave it in for the last pull?_

Sailmakers at the quay finish their seams with a knot that tightens under strain. The Stitchknife puts that same knot in a monster’s hide. Pull early for a quick kill or let a big foe fight against it.

**Gear** — Light armour. Sword and dagger, paired daggers or any legal Assassin blades.

**Weakness** — A dead target takes the remaining ticks and the final pull with it.

**Passive · Last Pull**

- **Level 15** — When your Seam deals its sixth tick, add 55% AP to that tick. Closing or replacing it early pays nothing extra.
- **Level 20** — Replace 55% AP with 85% AP.

One Seam per Assassin. A new one replaces the old one. Each is six separate 25% AP hits at +1 through +6 s. The first primary to land on your still-open Seam is a guaranteed critical and uses that privilege once. It does not close the wound. Skills, other Assassins and ticks cannot take that critical. Only Cut Thread closes early. Count ticks already dealt on the signature button. Resolve the sixth tick and close the Seam immediately before processing orders at 6 s. Ticks and Cut Thread cannot pay the same stitch twice.

**Actions**

| ID                           | Name           | Slot           | Level | Wait (s) | Effect                                                                                                                                    | Auto                                                                                                        | Button idea           |
| ---------------------------- | -------------- | -------------- | ----: | -------: | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------- |
| `stitchknife_seam_pick`      | Seam Pick      | primary 1      |    15 |      0.9 | 95% AP to one foe, or 101% AP if it bears your Seam.                                                                                      | Prefer your sewn foe.                                                                                       | A curved sail needle  |
| `stitchknife_hook_knife`     | Hook Knife     | primary choice |    18 |      1.1 | 112% AP to one foe. Ignore 25% armour for this hit if it bears your Seam.                                                                 | Prefer your sewn foe, otherwise the most armoured foe.                                                      | A hooked blade        |
| `stitchknife_running_stitch` | Running Stitch | signature 2    |    15 |        9 | 80% AP to one foe. Apply Seam for 6 s with a new guaranteed critical opportunity.                                                         | Sew the highest-HP foe only when no Seam is open.                                                           | A loop of red thread  |
| `stitchknife_cut_thread`     | Cut Thread     | flex 3         |    15 |        8 | Requires your Seam. Close it and hit once for 90% AP plus 25% AP for each unpaid tick. Lose Last Pull and any unused guaranteed critical. | After spending the guaranteed critical, close the Seam if the hit would kill or the target is below 15% HP. | Open shears           |
| `stitchknife_baste`          | Baste          | flex 4         |    15 |       10 | 130% AP to one foe, replaced by 180% AP after at least three ticks of your current Seam on it. Leaves it open.                            | Use on your sewn target after tick three. With no Seam, use on a foe below 30% HP.                          | Three long stitches   |
| `stitchknife_needle_check`   | Needle Check   | flex 5         |    15 |        8 | 110% AP to one foe. Break its cast.                                                                                                       | Strike the first eligible caster in reach.                                                                  | A bent needle         |
| `stitchknife_waxed_cord`     | Waxed Cord     | flex choice    |    22 |       16 | 95% AP to one foe. If it bears your Seam and this hit removes HP while you are below 50% HP, restore 3% of your own maximum HP once.      | Use on your sewn foe below 50% personal HP.                                                                 | A spool of waxed cord |
| `stitchknife_hem_cut`        | Hem Cut        | flex choice    |    26 |       12 | 105% AP to each foe in a 120° cone of length 2 m. Any foe bearing your Seam takes 155% AP instead.                                        | Cover two or more foes, preferring the sewn foe on ties.                                                    | A torn hem            |
| `stitchknife_the_last_knot`  | The Last Knot  | ultimate 6     |    30 |       80 | 230% AP to one foe plus 30% AP for each tick already dealt by your current Seam on it, up to five. Neither spends nor refreshes Seam.     | Use after the fifth tick, or from tick two if the sewn foe is below 20% HP.                                 | A tight red knot      |

**Auto priority** — Needle Check → Waxed Cord → Running Stitch → The Last Knot → Baste → Cut Thread → Hem Cut → primary. Needle Check interrupts first. Waxed Cord takes the emergency slot. Compute Cut Thread’s prediction with current armour and deterministic modifiers only. If the guaranteed critical is unused, hold Cut Thread. Auto uses The Last Knot before closing an eligible wound.

**Level 40 · choose one mastery**

- **Double Back** requires **Baste**. Baste reaches 180% AP after two ticks. On a sewn foe with at least four ticks dealt it instead reaches 215% AP. Auto may begin at tick two.
- **Short Ends** requires **Cut Thread**. Cut Thread’s base becomes 125% AP after four or five ticks. The value of each unpaid tick stays 25% AP.

**Sample builds**

| Build        | 1          | 2              | 3          | 4            | 5            | 6             | At 40       |
| ------------ | ---------- | -------------- | ---------- | ------------ | ------------ | ------------- | ----------- |
| Deep seam    | Seam Pick  | Running Stitch | Baste      | Needle Check | Hem Cut      | The Last Knot | Double Back |
| Quick unpick | Hook Knife | Running Stitch | Cut Thread | Waxed Cord   | Needle Check | The Last Knot | Short Ends  |

**In play** — Use Running Stitch, take the guaranteed critical, and check remaining HP. At two ticks, close now to finish a 185 HP foe on zero armour. At high HP, wait for Last Pull.

**Cases to verify**

1. At rank II a full Running Stitch alone deals 80 + 6 × 25 + 85 = 315. Rank I deals 285.
2. After tick two, Cut Thread hits for 90 + 4 × 25 = 190. With the opener and two ticks that totals 320. There is no tick three.
3. The first Seam Pick on the wound deals 101 × 2.2 = 222.2. A second with a failed natural critical roll deals 101. An ally cannot consume the first hit.
4. At 499 of 1,000 HP Waxed Cord restores 30 after damaging the sewn target. At 500 it restores 0. At five ticks The Last Knot deals 380 and the final tick still deals 110 at rank II.

### Gloamstep

**Steal a rear angle while the enemy watches someone else.**

_Should I strike unseen now or spend the last second getting behind?_

The lamplighters in the river district leave a pool of darkness between every two lamps. A Gloamstep crosses it on foot. The knife comes out when a goblin turns to follow a louder pair of boots.

**Gear** — Light armour and paired blades. A single dagger or sword also works.

**Weakness** — When cornered alone, the Assassin has very few opportunities to reach a monster’s back.

**Passive · Blind Shoulder**

- **Level 15** — A primary from the rear adds 18% AP to its coefficient. Once every 2 s per Assassin.
- **Level 20** — Replace 18% AP with 28% AP. Keep the 2 s wait.

Rear means within 60° either side of the direction opposite the foe’s current facing, sampled before the hit. At coincident centres or without facing, count front. Veil uses existing Vanish concealment and loss of target only. Walking is allowed. It grants no immunity or doubled blow. Enemies keep their threat records. Damage already aimed can still land. The first damaging action breaks Veil on use. A primary gains the opener bonus only if it breaks Veil. The rear icon lights when both angle and passive are ready. For Quay Crossing, use the existing legal rear landing and line checks. Do not teleport if blocked or movement-locked. Use no fallback target. Concealment follows owner question 4.

**Actions**

| ID                           | Name             | Slot           | Level | Wait (s) | Effect                                                                                                                                                              | Auto                                                                                                                | Button idea                  |
| ---------------------------- | ---------------- | -------------- | ----: | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `gloamstep_underarm_cut`     | Underarm Cut     | primary 1      |    15 |      0.9 | 95% AP to one foe.                                                                                                                                                  | Prefer a reachable rear angle, then the current foe.                                                                | An upturned knife            |
| `gloamstep_back_seam`        | Back Seam        | primary choice |    18 |      1.1 | 110% AP to one foe. From the rear ignore 40% of armour for this hit only.                                                                                           | Prefer a rear angle on the most armoured foe.                                                                       | A split backplate            |
| `gloamstep_lantern_out`      | Lantern Out      | signature 2    |    15 |       14 | Veil self for 3 s. A primary breaking Veil adds 45% AP, or 70% AP from the rear, before the critical multiplier.                                                    | Hide while targeted below 45% HP or already in primary reach behind a foe. Seek the rear for at most 1.5 s.         | A snuffed lantern            |
| `gloamstep_quay_crossing`    | Quay Crossing    | flex 3         |    15 |       10 | Use the existing Shadow Step landing behind a foe targeting another champion within 6 m of you. Hit for 120% AP and break its cast. No valid landing means no cast. | Break an eligible cast on a pursuer of an ally. Otherwise cross if lacking a rear angle and Lantern Out is ready.   | A bootprint behind a heel    |
| `gloamstep_lantern_hook`     | Lantern Hook     | flex 4         |    15 |        8 | 125% AP to one foe. From the rear deal 165% AP instead.                                                                                                             | Strike from behind, or strike a foe below 25% HP.                                                                   | A hook catching a wick       |
| `gloamstep_dark_sleeve`      | Dark Sleeve      | flex 5         |    15 |       16 | For 3 s take 25% less incoming direct hit damage yourself. Keeps Veil. No effect on damage over time.                                                               | Use when targeted below 55% HP.                                                                                     | A folded black cuff          |
| `gloamstep_quick_wick`       | Quick Wick       | flex choice    |    22 |        9 | 105% AP to one foe. Break its cast. If this breaks Veil, deal 160% AP instead.                                                                                      | Interrupt an eligible caster in reach, even during Veil.                                                            | A wick clipped in two        |
| `gloamstep_lamp_sweep`       | Lamp Sweep       | flex choice    |    26 |       12 | 110% AP to each foe in a 140° cone of length 2 m. Deal 145% AP instead to each foe struck from its rear.                                                            | Cover two or more foes. Prefer more rear hits on ties.                                                              | A crescent of lamplight      |
| `gloamstep_behind_the_flame` | Behind the Flame | ultimate 6     |    30 |       80 | 260% AP to one foe, or 390% AP from the rear. If this breaks Veil add 40% AP to either result. No primary opener bonus.                                             | Use from behind on a boss or captain, otherwise from behind against a foe above half HP in a pack of three or more. | A knife silhouetted in flame |

**Auto priority** — Quick Wick → Quay Crossing → Dark Sleeve → Lantern Out → Behind the Flame → Lantern Hook → Lamp Sweep → primary. Quick Wick then Quay Crossing handle casts. Dark Sleeve then Lantern Out answer danger. While veiled, interrupt first and allow Dark Sleeve, then use Behind the Flame from the rear if eligible. Otherwise reserve the opener for a primary. Walk towards a legal spot at primary reach directly behind the foe for at most 1.5 s without crossing walls or overriding steering. Stop waiting once a rear strike is possible. Dark Crossing may use a legal crossing during this search.

**Level 40 · choose one mastery**

- **Dark Crossing** requires **Quay Crossing**. Quay Crossing keeps an existing Veil through its hit, without refreshing it. It grants no opener bonus itself. Auto may use it while veiled to obtain the rear.
- **Crooked Hook** requires **Lantern Hook**. A rear Lantern Hook also makes your next primary on that foe within 2 s count as rear even if it turns. The passive wait still applies. Consume once on a landed primary.

**Sample builds**

| Build       | 1            | 2           | 3             | 4            | 5           | 6                | At 40         |
| ----------- | ------------ | ----------- | ------------- | ------------ | ----------- | ---------------- | ------------- |
| Lamplighter | Underarm Cut | Lantern Out | Quay Crossing | Lantern Hook | Dark Sleeve | Behind the Flame | Dark Crossing |
| Back alley  | Back Seam    | Lantern Out | Lantern Hook  | Quick Wick   | Lamp Sweep  | Behind the Flame | Crooked Hook  |

**In play** — Cross behind a goblin pursuing the healer. Snuff the lantern there, then take a primary before the goblin turns. At low health, use concealment to wait out a dangerous swing instead.

**Cases to verify**

1. A rank II rear Underarm Cut out of Veil deals 95 + 28 + 70 = 193. A natural critical makes that 424.6. A frontal non-critical from Veil deals 140.
2. After a rear hit at 0 s, another at 1.8 s deals 95. At 2.7 s it deals 123. A hit at exactly 60° from directly behind qualifies, one at 60.1° does not.
3. Behind the Flame from the rear during Veil deals 430, with no additional 70 or 28. At exactly 3 s after Lantern Out it deals 390 from the rear.
4. An invalid landing spends 0 s of cooldown. With Dark Crossing a legal 120 hit at 2 s of Veil leaves 1 s for the opener.

### Hushsteel

**Interrupt a caster or punish the brief recovery after an ordinary attack.**

_Do I spend my interrupt on this opening or hold it for the shaman?_

The old lock tenders of Stonebridge hear the click before a gate swings open. A Hushsteel listens for a breath before a chant or the clack of a weapon after a blow. For an instant the attacker is defenceless.

**Gear** — Light armour with a sword and dagger, two daggers or a single legal Assassin blade.

**Weakness** — At long range the Assassin can interrupt once but cannot follow up without closing the distance.

**Passive · Missed Beat**

- **Level 15** — Your first primary during an Opening adds 20% AP before criticals and consumes your Opening on that foe.
- **Level 20** — Replace 20% AP with 30% AP. The window is unchanged.

A foe opens for 1.5 s immediately after releasing an ordinary attack against a champion, hit or miss, or for 3 s when this Assassin actually interrupts its cast. Track per Assassin and foe. Keep the later expiry and one use. Skills can test an Opening without spending it unless specified. Casting, a heavy wind-up, a periodic tick and an already interrupted cast do not count as ordinary releases. Only a live breakable cast can award interruption benefits. Show a cracked latch on the selected foe. A primed Opening carries Silent Hinge’s guaranteed critical. Merging windows keeps any unused guarantee. Resolve all qualifying breaks in stable battle order before damage. A currently casting foe with no breakable cast gives no bonus. A casting foe’s heavy wind-up alone does not qualify.

**Actions**

| ID                         | Name           | Slot           | Level | Wait (s) | Effect                                                                                                                                                    | Auto                                                                                                     | Button idea                   |
| -------------------------- | -------------- | -------------- | ----: | -------: | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `hushsteel_latch_tap`      | Latch Tap      | primary 1      |    15 |      0.9 | 94% AP to one foe.                                                                                                                                        | Take the Opening expiring soonest in reach.                                                              | A lifted latch                |
| `hushsteel_lock_pick`      | Lock Pick      | primary choice |    18 |     1.05 | 105% AP to one foe. When consuming an Opening, ignore 50% armour for that hit only.                                                                       | Prefer an open foe with the most armour.                                                                 | A long lock pick              |
| `hushsteel_cut_the_word`   | Cut the Word   | signature 2    |    15 |        9 | Throw a knife up to 5 m for 100% AP. Break its cast. If it was not casting but had an Opening, deal 160% AP instead and consume the Opening.              | Break a cast. With no awake foe capable of casting, spend a non-guaranteed Opening beyond primary reach. | A knife through a speech curl |
| `hushsteel_crossguard`     | Crossguard     | flex 3         |    15 |       12 | For 2 s reduce the next direct hit you take by 35%. If reduced, open the attacker for 2 s. One hit consumes the guard.                                    | Brace when the target of an incoming heavy blow due within 1 s, or targeted in melee below 50% HP.       | Two crossed blades            |
| `hushsteel_knuckle_rap`    | Knuckle Rap    | flex 4         |    15 |        8 | 100% AP to one foe. If open, deal 155% AP instead and slow it by 30% for 2 s.                                                                             | Strike an open foe in reach before spending its Opening on a primary.                                    | A studded glove               |
| `hushsteel_closing_time`   | Closing Time   | flex 5         |    15 |       10 | 120% AP to one foe, replaced by 205% AP below 30% HP.                                                                                                     | Finish the lowest-HP foe below 30% HP.                                                                   | A closing padlock             |
| `hushsteel_silent_hinge`   | Silent Hinge   | flex choice    |    22 |       15 | 115% AP to one foe. Break its cast. On a successful interrupt the next primary consuming this Opening is a guaranteed critical.                           | Interrupt an eligible caster within melee reach before using Cut the Word.                               | A bent hinge                  |
| `hushsteel_loose_teeth`    | Loose Teeth    | flex choice    |    26 |       12 | 95% AP to each foe in a 2 m circle around self. Each open foe takes 145% AP instead.                                                                      | Use with two or more foes in the circle, including one open foe.                                         | A chipped cog                 |
| `hushsteel_still_the_hall` | Still the Hall | ultimate 6     |    30 |       80 | 200% AP in a 3 m circle around self. Break every cast hit. Foes interrupted by this action take 320% AP instead. Surviving interrupted foes open for 3 s. | Use for two eligible casters, one eligible casting boss or three foes including an eligible caster.      | A hand stilling a clapper     |

**Auto priority** — Still the Hall → Silent Hinge → Cut the Word → Crossguard → Loose Teeth → Knuckle Rap → Closing Time → primary. Check Still the Hall’s stated group or boss condition first for interrupts, then Silent Hinge, then Cut the Word. Crossguard answers personal danger. Reserve a primed Silent Hinge Opening for a primary except to interrupt. Extending the same Opening keeps the guarantee. Consumption or expiry clears it.

**Level 40 · choose one mastery**

- **Far Catch** requires **Cut the Word**. Cut the Word reaches 7 m instead of 5 m. A successful interrupt with it opens the foe for 4 s instead of 3 s.
- **Deadbolt** requires **Knuckle Rap**. An open foe takes 180% AP from Knuckle Rap instead of 155% AP. Extend the existing Opening by 0.5 s once on impact.

**Sample builds**

| Build        | 1         | 2            | 3          | 4            | 5            | 6              | At 40     |
| ------------ | --------- | ------------ | ---------- | ------------ | ------------ | -------------- | --------- |
| Chant hunter | Lock Pick | Cut the Word | Crossguard | Closing Time | Silent Hinge | Still the Hall | Far Catch |
| Lock tender  | Latch Tap | Cut the Word | Crossguard | Knuckle Rap  | Loose Teeth  | Still the Hall | Deadbolt  |

**In play** — When the shaman is out of reach, hold Cut the Word instead of spending it on a distant open foe. Once close, interrupt with Silent Hinge and spend that Opening with your primary.

**Cases to verify**

1. One goblin releases an ordinary attack at 0 s. Latch Tap at 1.49 s deals 124 at rank II. The next one deals 94 without another release. A first tap at 1.5 s would deal 94.
2. Silent Hinge stops a cast for 115. The next Latch Tap at rank II inside 3 s deals (94 + 30) × 2.2 = 272.8. A second Assassin gains no guarantee.
3. Still the Hall hits two casting foes and one idle foe for 320 + 320 + 200 = 840. Two casts break. The idle foe gains no Opening.
4. Crossguard turns the first 200 incoming direct damage into 130. A second 200 still deals 200. A 20 damage periodic tick neither consumes the guard nor opens its source.

## Integration and trial plan

The proposal assumes the cooldown-only rules on [the web branch at 3256227](https://github.com/litoboib/skyhold/tree/3256227dc6bceffda6a4e84ba83771c1c987adc5). Check the target branch before implementation. In particular, the Godot UI snapshot at `ef8ad6a` still checks spell costs. Do not port those costs into this design.

| Check before building                                 | Why it matters                                                                                                                                                                                                                                           |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `js/pathtables.js` and `js/guardpath.js`              | Use the existing role **damage** with class **Archer** or **Assassin**. Keep the start slots, effective level, ownership checks and mastery dependencies. Each path ID contains one word so the existing prefix lookup can separate it from its actions. |
| `js/gear.js` and `js/raidhits.js`                     | A ranged weapon has a separate attack branch. Apply the primary coefficient there before individual armour checks. Fire the landed-primary event once, even if only the last projectile lands.                                                           |
| `js/dungeons.js`, `js/combat.js` and `js/fightkit.js` | Confirm armour question 1 before accepting high-armour fixtures. Match damage numbers, not the colour used to print a skill hit.                                                                                                                         |
| `js/raidcasts.js` and `js/classskills.js`             | Reuse break eligibility, pins and safe landing logic. Track each Assassin’s own wound. A single global wound owner on a monster cannot represent two Stitchknives.                                                                                       |
| Existing saves and battle checks                      | Use the same relative timers and preserved actor links for both engines. Never reroll an attack that was already resolved before a save.                                                                                                                 |

### First trials on dungeon level 1

1. **Compare like with like.** Use a test-only champion level override for 15, 18, 20, 22, 26, 30 and 40. Stay in the goblin town. At every threshold, compare buttons and masteries with the level just below. Inspect all five flex options in each legal slot and test a mastery with its requirement removed.
2. **Check the bar on a phone.** At 640×360, 844×390 and 840×640, use each sample build by hand and under Auto. Verify all actions without small aim targets, the six-button limit, steering during ordinary attacks, and unchanged dash behaviour. Check that no screen-wide flash or shake occurs.
3. **Repeat with the same dice.** Try seeds 5101–5130 on the same equipment and route for each build and its unspecialised baseline. Compare solo runs, pairs with a Guardian, and trios with a Guardian and healer. Record wins, deaths, time to warchief, damage by source, missed interrupts and healing. Keep the level, gear, learned foundation skills and party members identical within each pair. Report medians separately for wins and losses. Do not infer balance from one fight.
4. **Interrupt and reopen twice.** Stop between rain beats, after tick five of a Seam, with an armed Hushsteel critical, and immediately after a death. Check identities, remaining waits, marks, one-time effects and enemy HP. With two Stitchknives, spending one guarantee must leave the other intact. Verify the town’s chosen death rules remain unchanged.

### Arithmetic checks before playtesting

These are isolated examples of primary output per second at 100 AP, all projectiles landing, against one unarmoured foe. Exclude all criticals, active skills and secondary hits. They are **not** a prediction of full party damage.

| Setup                                       | Calculation     | Damage per second |
| ------------------------------------------- | --------------- | ----------------: |
| Foundation bow                              | 100 × 1.2 ÷ 1.2 |            100.00 |
| Stillstring, Quiet Draw, unsettled          | 110 × 1.2 ÷ 1.2 |            110.00 |
| Stillstring, Quiet Draw, settled at rank II | 124 × 1.2 ÷ 1.2 |            124.00 |
| Rainwright, Side Nock, no neighbour         | 95 × 1.2 ÷ 1.2  |             95.00 |
| Gatekite, Escort Shot, no pursuit           | 100 × 1.2 ÷ 1.1 |            109.09 |
| Foundation Assassin                         | 100 ÷ 0.9       |            111.11 |
| Stitchknife, Seam Pick on a Seam            | 101 ÷ 0.9       |            112.22 |
| Gloamstep, Underarm Cut from the front      | 95 ÷ 0.9        |            105.56 |
| Hushsteel, Latch Tap without Opening        | 94 ÷ 0.9        |            104.44 |

**Balance watch.** Compare the heavy crossbow against armoured targets and the double crossbow against unarmoured targets. Check whether a short fight ever rewards waiting for Last Pull, and whether solo concealment leaves the encounter running. Waxed Cord can restore at most 30 HP per 16 s at the reference health, before any existing gear effects. Check the value of taking a healer separately. No combat balance, save or device test has been run for these proposed paths.
