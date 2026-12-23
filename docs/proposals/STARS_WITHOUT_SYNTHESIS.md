# Earning stars after synthesis

**Suggestion for owner review only.** Every proposed rule, example threshold, interface choice and migration step below is a suggestion. None is approved for implementation.

## Why a replacement needs a new measure

[Design direction, sections 8, 10, 18, 20 and 22](https://github.com/litoboib/skyhold/blob/60ec5a2416b82124cdd9f7c86c2ecc1c9960537e/docs/proposals/DESIGN_DIRECTION.md) removes synthesis and leaves its replacement open. Mana crystals are the only currency. No death, dismissal, imprisonment or loss of a companion should be a route to progression. Nothing here depends on the old story's last door or requires a champion to die.

On main at `281e988`, the first attempt requires a personal clear of floor 20, 150 star essence and 1,000 town crystals. It has an 82% chance of success, a 15% chance of failure and a 3% chance of death. The five floor gates are 20, 35, 50, 60 and 80. Even the first lies beyond the envisioned roughly ten-level dungeon. A one-star reserve at tier zero with no floors cleared gives 20 essence today. Dissolving eight such companions supplies 160. Removing synthesis cuts off that source.

**Shared suggestion.** Replace the floor and essence requirements with one of the achievements below. For comparison, assume eligibility alone earns the promotion. Removing the existing crystal charge and risky rite would each need owner approval. If the charge stays, the first example also needs 1,000 spendable town crystals. The champion’s personal purse cannot cover that requirement under the current rules.

## Suggestion A — a record of safe returns (recommended)

Count one qualifying return when a champion completes an assigned field objective and personally crosses a return portal alive. Give everyone who took part equal credit, including healers, guards and scouts. A personal record cannot be transferred, bought, spent or inherited. Keep the objective visible before departure. Award at most once per champion per expedition, regardless of windows missed, reports opened or reloads.

Suggested thresholds count new qualifying returns since the previous promotion. Require a fresh objective after gaining a star so one result cannot trigger several promotions.

| Promotion | Additional returns | Total from one star | Earliest elapsed days from first departure |
|---|---:|---:|---:|
| 1 to 2 | 1 | 1 | 7 |
| 2 to 3 | 2 | 3 | 81 |
| 3 to 4 | 3 | 6 | 192 |
| 4 to 5 | 4 | 10 | 340 |
| 5 to 6 | 5 | 15 | 525 |

These are illustrative times in game days with no accelerated sleep. For return number N, use 7N + 30(N − 1), assuming every opening is reached at its first instant, no additional delays and immediate departure when rest ends. A later opening adds seven days. The example uses no deeper-level requirement. A naturally summoned three-star champion would start at zero of three toward four stars.

**Pacing risk.** Fifteen expeditions could mean roughly 525 active hours at normal speed. The owner should judge this before adopting the table. Suggest a shorter trial of one additional return per star, reaching six stars at day 155. Compare the two curves in a paper simulation before spending playtest time. Neither requires changing the 30-day cooldown.

**Suggested experience.** A healer who brings a survey party home earns the same progress as the fighter. The champion sheet might say “2 of 3 expeditions complete. Return from one more Guild assignment.” On eligibility, offer a voluntary promotion in town. I suggest a guaranteed result after earning it, subject to separate approval for replacing the current failure and death rolls. Never silently trigger a risky rite.

## Suggestion B — demonstrate different skills

For each star, suggest a short list of accomplishments with several ways to qualify. For the first promotion, complete two different objectives from surveying a landmark, delivering requested materials or finishing a protected escort. Require a living return. Repeating the same objective twice counts once. If the party completes both on one outing, the first promotion could be available on day 7. With one per outing it could be day 44.

Suggest a choice of three objectives for later ranks, with at least one combat-free route available to every role. Award progress for the actual task, never for the number injured or killed. This encourages variety but needs more content, accessible objectives and careful handling of shared contributions. A single unavailable region must never block a champion indefinitely.

## Suggestion C — practice in town and prove it in the field

Suggest ten distinct practice days and one successful return per star. Give credit for one suitable activity a day, such as supervised drills, navigation practice or first-aid study. A champion returning on day 7 who trains on days 8 through 17 could be promoted on day 17 and still could not leave again before day 37. This assumes voluntary light practice during rest is allowed. If rest excludes training, the example moves to days 38 through 47.

This gives reserve champions something useful to do, but could turn rest into a daily chore. Suggest recording normal activities automatically and never penalizing a champion for declining. It also needs an owner decision about the meaning of rest.

## Suggested safeguards and dependency review

1. **Preserve identity.** In `js/champions.js` and `js/units.js`, separate earned eligibility from `PROMOTE`, `promoInfo`, `tryPromote`, `essOf` and `synth`. Suggest keeping current stars, original birth stars, legend exclusions, six-star cap and `PROMO_SHARE` until separately reviewed. With the current multipliers, a champion born at one star and promoted to two has a base multiplier of 1 + 0.5 × (1.6 − 1) = 1.3. A natural two-star has 1.6. Changing that gap is a separate balance decision. Check the skill lists too. The existing `HEAL_LEARN`, `DPS_LEARN` and `MAGE_HEADSTART` calculations use the champion’s stars. A faster promotion route could unlock more abilities even when the stat formula stays unchanged.
2. **Preserve individual credit.** Suggest recording objectives by stable champion and expedition identifiers when that champion returns. A second visit to the report must award nothing. Someone still outside keeps their pending achievement. Nobody inherits another's progress. Require separate save approval before recording any new data. Suggest leaving legacy essence untouched and unavailable for spending until the owner decides its treatment.
3. **Check every entry point.** Review the star essence label in `js/life.js` and the routes in `js/unitsview.js`, `js/ui.js`, `js/map.js`, `js/townwalk.js`, `js/stonebridge.js` and `js/text.js`. The old synthesis location maps to the enchanter. Avoid removing that building or routing players to a dead screen. Preserve inventory, equipment and relationships. Keep the Wraith essence relic in `S.relics.essence` separate from star essence in `S.res.essence`.
4. **Coordinate with Claude.** On main, `SUMMON_ODDS` in `js/champions.js` unlocks natural four-, five- and six-star recruits at floors 45, 70 and 90. Flag those gates separately. Leave summoning unchanged. The parallel tax draft at `743fb9a` still describes synthesis after confinement in `js/tax.js`. That conflicts with section 10 of the design direction. Neither tax nor jail should award promotion credit.
5. **Suggested tests.** Use level 1 fixtures for a mixed-role return, a late straggler, missed windows, a reload during settlement, repeated report reads, an absent or fallen champion, reserve transfer, a natural high-star recruit and a legacy promoted champion and a repeated promotion tap. Verify the town balance and personal purses before and after a promotion. Review `tests/units.test.js`, `tests/recovery.test.js`, `tests/rules/death.test.js` and `tests/soak.test.js` before any transition. Retain protection against duplicate awards and accidental losses.

**Recommendation.** Start with A and compare its two pacing examples. It needs the fewest new systems, rewards safe returns and can work entirely in the first region. Ask the owner to settle eligible objectives, pace, the fate of the risky rite and legacy essence separately.
