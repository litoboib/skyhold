# Mistbound · Skills and Passives

**Implementation handoff for Claude**  
Normal PvE · Guardian family · Landscape mobile · Design draft 0.2 · 31 December 2026

## Start here

Claude, build the Skills screen in the existing Mistbound project. Inspect its character state, skill definitions, combat bar, input handling, saves and UI conventions first. Reuse those systems. Begin with a playable Vanguard example, then apply the same rules to Revenant and Gravewarden.

**First milestone** — Load a level-40 Vanguard, replace Crushing Bash with Shield Rush, choose Reprisal, close Skills, then reopen the save. The combat bar, skill descriptions, mastery highlight and character state should all agree. Keep the other party members unchanged.

This package contains a design, a working menu prototype and reference checks. It assumes no particular game engine. If the game repository is unavailable, use the included fixtures to build and test the menu state separately. Record the integration points that still need the game project.

## Open the example

Open `prototype/Vanguard.html` in a browser. The file includes its artwork and works without a server. The demo opens on **Passives** so the mastery choice is easy to find. Its selections reset on reload.

1. Select **Reprisal**. The highlight moves from Iron Fortress to the primary attack.
2. Select **Bulwark**, then **Active skills → Shield Rush → Equip → slot 5**. Bulwark becomes inactive. Go back to **Passives** and restore Iron Fortress to a flexible slot.
3. Select **Whirlwind Slash → Try chain**. Press the same highlighted combat button twice, within 2.5 seconds of each preceding press. The follow-ups use the opener’s button.

Use `prototype/src/index.html`, `skills.css` and `skills.js` for the editable version. Its numerical icon indexes are local to this demo. Persist stable skill IDs from `data/guardian.json` in the game.

## Build the screen

Keep **Active skills** and **Passives** under Skills. Keep all six combat buttons visible in both views. Show the selected party member, specialization and level.

- **Active skills** shows a labeled icon grid beside the selected skill’s effect, role, cooldown or attack interval. Number equipped icons. Show unlock levels on locked entries. A tap selects a skill without changing the build.
- **Equip** lights only legal destinations. Tap a destination to replace its skill. **Move** swaps two equipped flexible skills. **Cancel** leaves the bar intact. Support taps without dragging.
- **Passives** shows the automatic trait, rank and trigger. Show the mastery choice at level 40. Highlight the affected skill and update its description. Explain missing prerequisites, preserve the selected mastery and offer a way to restore the required skill.
- Use the dark steel, warm gold and teal of the prototype. Pair color with text or a marker. Respect phone cutouts. Keep touch targets around 44 logical pixels and check large text on a small landscape display.

## Progression and equipment

| Level | Player experience |
| --- | --- |
| 1–9 | Start with Basic Attack and Taunt. Unlock Shield Bash at 3, Sweeping Slash at 5, Shield Wall at 7 and Second Wind at 9. Keep these positions fixed. |
| 10 | Preview paths at the Guild. Preserve the real character’s equipment and progress. |
| 15 | Choose a specialization. Replace slots 1–5 with its defaults, keep Second Wind and gain the first passive rank. |
| 18 / 20 | Unlock a second primary at 18. Improve the passive automatically at 20. |
| 22 / 26 | Unlock one additional flexible skill at each milestone. |
| 30 | Evolve Second Wind into the specialization ultimate. Apply its healing once. |
| 40 | Select one of two masteries. Neither the passive nor the mastery consumes a combat slot. |

| Position | Rule after specialization |
| --- | --- |
| 1 | One unlocked primary attack. |
| 2 | The path’s required taunt. |
| 3–5 | Any three different unlocked flexible skills from the same path. Repeat roles freely. Warn if guard or interrupt is missing. |
| 6 | Second Wind until level 30, then the fixed ultimate. |

Each path has nine active skills at level 30. Two primaries and three choices from five flexible skills give **20 builds per path** before masteries. Reordering the same skills does not create another build.

## Three tank identities

| Path | Automatic passive | Level-40 alternatives |
| --- | --- | --- |
| Vanguard | **Stand Fast** rewards facing incoming blows. | **Bulwark** extends Iron Fortress to allies within 7 m and raises their protection to 25%. **Reprisal** empowers the next primary after Stand Fast. |
| Revenant | **Borrowed Time** delays part of incoming damage. Primary hits clear it. | **Long Fuse** gives more time to clear wounds. **Red Reckoning** rewards three debt-clearing hits. |
| Gravewarden | **Soul Reservoir** stores up to three bells for protection or damage. | **Shelter** shares a fully charged barrier. **Last Toll** repeats a fully charged coffin burst. |

## Implement and verify

Use `data/guardian.json` for unlocks, effects, stats and prerequisites. Read `reference/Integration.md` for save fields, legacy IDs, ability timing and art coverage. The demo is a visual example. Its level, mastery choice and example descriptions are not global defaults.

From the extracted Mistbound-Skills directory, run the following with Node.js 18 or later. No package installation is needed.

```sh
node checks/verify.mjs
```

Port the cases in `checks/cases.json` to the project’s test framework. Confirm the HUD changes immediately, a save round trip preserves choices, and swapping cannot reset a cooldown. Test on a phone before accepting the layout. Return the changed files, checks run, a landscape capture and any unresolved integration decisions.

## Scope for the first implementation

Use Normal mode. Leave Hardcore, permadeath, a larger skill pool, late-game area effects and unrelated menus untouched. Keep the chain demonstration separate until its combat rules are approved. Treat balance numbers, the level-40 mastery system and in-combat Second Wind healing as playtest proposals. Only the six Guardian skills have dedicated icon sets in this package. The advanced paths need final artwork.
