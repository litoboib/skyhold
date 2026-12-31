# Implementation notes

## Which file answers which question?

| File | Use |
| --- | --- |
| `data/guardian.json` | Primary design reference for Normal PvE, including six Guardian actions, three paths with nine actions each, stat scaling, passives, masteries, example builds and arithmetic benchmarks. |
| `data/art.json` | Paths relative to the package root. Replace `{size}` with one of the six exported sizes. Each specialized action has a temporary role-based fallback. |
| `reference/loadout.mjs` | Pure JavaScript example of eligibility, validation, swaps, cooldown carryover and build enumeration. It does not read or write game saves. |
| `checks/cases.json` | Inputs and expected results, including valid, advisory and invalid states. |
| `reference/chain-preview.json` | One opt-in UI experiment. Disabled in combat. |
| `reference/ideas-only.json` | Late-game brainstorming from the original design. Exclude these entries from the skill list and combat calculations. |

The source draft used the working name Skyhold. This package uses **Mistbound**, preserves the original skill values and adds path, passive and mastery IDs. Two skill IDs originally contained typographic apostrophes. The `legacy_skill_ids` map records those exact strings. Resolve legacy IDs in saved slots and cooldown keys before validation. If two keys collapse to one, retain the longer remaining timer. Keep apostrophes in display names.

## State boundary

Use the game’s current save conventions. The fixture schema describes one character. Store it under that character’s own ID in a party save.

| Field | Meaning |
| --- | --- |
| `schema_version` | Example shape version 1. Map it to the existing game versioning scheme. |
| `mode` | Normal. Keep mode-specific saves separate. |
| `level` | Character level supplied by progression. The draft covers levels 1–40. |
| `path_id` | Null during Guardian training, then `vanguard`, `revenant` or `gravewarden`. |
| `skill_ids` | Ordered array of six skill IDs. Positions in the UI are 1–6. Null indicates a locked Guardian position. |
| `mastery_id` | Null while unavailable or awaiting a choice. Persist a selected mastery even while its effect is inactive. |

For the level-40 sample, load the “Preview default” case. The reference validator expects a chosen path once specialization is complete. Handle any pending class-choice screen separately. A temporary Guild trial must not overwrite the character’s real state.

Derive unlocks, passive rank, legal slots, mastery activity and warnings from the current state. Keep temporary selection, chain windows, preview timers and highlighted controls out of the build save. Apply accepted changes atomically, then refresh the menu, HUD and runtime abilities from the same state. Follow the project’s combat restrictions. The draft places retraining in Stonebridge outside combat.

### Invalid selections and advisories

- Reject another path’s action, locked actions, duplicate skills, illegal slots and a mastery learned too early. Leave the previous valid state intact.
- `no_guard` and `no_interrupt` are advisories. Two interrupts or two area attacks are legal.
- `inactive_mastery` suppresses the bonus while a prerequisite is missing. Bulwark requires Iron Fortress, Shelter requires Burial Shroud and Last Toll requires Open the Coffin. Recheck by ID after every edit. Moving a skill preserves its effect.
- `choose_mastery` means the level-40 choice is pending. Let the player choose. The demo starts with Bulwark solely to show the interaction.
- Keep cooldowns attached to skill IDs when moving buttons. On a replacement, carry the greater of the displaced skill’s remaining time and the incoming skill’s remaining time. Preserve the old skill’s timer if it leaves the bar. Keep the clock in the engine.

## Combat and progression boundaries

Use the project’s authoritative combat system. The JSON provides coefficients and descriptions, plus design rules in `rules`, `defaults` and `tuning`. Some effects exist only as prose. Encode handlers explicitly and localize displayed text. Never parse translated descriptions to apply damage. The benchmark fields are sample arithmetic, not measured results.

- AP means attack power. A coefficient of 1.6 represents 160% AP per target before defenses. Fractional reductions and heals use 0–1 units. Distances are metres and time is in seconds. A zero primary cooldown uses `attack_interval_s`.
- The slot-2 action carries the common taunt rules plus its own effect. Bosses retain scripted attacks. Interrupt-tagged skills still stop interruptible casts when crowd control is resisted.
- At 30, replace the ability in position 6. If the draft heal is enabled, trigger six ticks of 2% maximum health, once per second. Do not apply it a second time through the old button. Excess healing is lost.
- Use the path’s own passive and rank values. For Vanguard, the hit after three qualifying frontal hits is the protected hit. For Revenant, settle delayed damage before retraining. Gravewarden charges persist until spent under the draft rules.
- Keep optional chains separate from permanent skills. In the example, the opener’s live button is the only input. Do not infer a new ability slot, automatic hit, damage coefficient, extra resource gain or cooldown reset from the timed visual demonstration.

## Art and verification

The 36 transparent PNG files cover Basic Attack, Taunt, Shield Bash, Sweeping Slash, Shield Wall and Second Wind. `assets/guardian-icons.png` shows them in that order at four sizes. The prototype also uses a temporary sword, a cropped shield and a battle illustration. The generic fallback map favors role recognition over exact duplication of those three temporary graphics. Label or replace repeated symbols before release. Source notes are in `assets/Notes.md`.

Review the real menu at 844 × 390 and 960 × 540 logical pixels, then with enlarged UI text, a display cutout and a three-member party. Confirm the active character name, legal targets, skill timing, warnings and bar remain legible. Try a canceled move, a missing mastery requirement and a save reload. Confirm no changes leak to the other characters. The available automated checks cover rules and prototype logic. Final device rendering and game integration remain unverified.
