# Skyhold · Phase 2 handoff for Claude

This is the complete updated source project. It contains all the files from the original Skyhold archive, including the art packs. Generated builds and installed packages are excluded. The current work is local. No GitHub connection or publishing is needed.

## Current scope

The owner wants dungeon testing limited to **Goblin Town, Level 1** until they say otherwise. This limit applies to testing. Normal game progression stays intact. Keep permadeath and automatic recovery only. Since merging into the main branch, the general test, balance and soak commands also stay on Level 1, so either set of commands is safe.

## Player changes

Open **Lobby → Party** before entering a dungeon.

- **Ranks** puts two champions up front in a full party. **Wedge** places one at the point. **Arc** spreads the group wider. Card badges show who walks in each row. The formation follows the player and closes gaps after a loss.
- **Assist** favors enemies attacking the tank. **Finish** favors nearby enemies with the least health. **Guard** protects healers, then ranged allies. Melee and ranged damage dealers use this priority for automatic basic attacks. Direct orders still take precedence.
- Tanks weigh how soon an ally could get hit and favor injured allies and healers. Wounded melee champions look for the nearest living healer. A monster killed during a simulation step no longer wastes a teammate's next attack or attacks after fatal bleeding.

The party screen and battle share role and position rules in `js/tactics.js`. See `js/lobbymenu.js`, `js/unitsview.js` and `css/champs.css` for controls. `js/raid.js` takes a snapshot of the plan at entry. `js/delve.js` handles marching. Combat logic lives in `js/raidfight.js`, `js/raidorders.js` and `js/raidskills.js`. The optional save fields `formation` and `priority` default to Ranks and Assist. Town defense keeps its own positioning and targeting.

Earlier work in this archive includes automatic save validation and recovery, stale-tab and failed-write warnings, reset confirmation, stash paging, offline caching fixes and pausing hidden views. See the automatic recovery section of `README.md`. A save still lives on the player's device. The ZIP contains no player's browser save.

## Checks and balance

Use a recent Node.js version. Install locked packages with `npm ci --ignore-scripts`. For browser checks, install Playwright with `npm install --no-save --package-lock=false --ignore-scripts playwright` and `npx playwright install chromium`. Start locally with `npm start`. Build a standalone HTML file with `npm run build`.

| Command | Scope |
| --- | --- |
| `npm run lint`, `npm run types`, `npm run format:check` | Static checks |
| `npm run test:level1` | A seeded Goblin Town victory |
| `npm run test:tactics` | Six checks for controls, formation, targeting, orders and deaths |
| `npm run balance:level1` | 20 seeded Level 1 runs per star rating |
| `TEST_DIST=1 node tests/run.js tactics.test.js recovery.test.js idle.test.js` | 18 checks on the built game in a POSIX shell |
| `TEST_DIST=1 npm run test:level1` | Goblin Town on the built game |

The build and focused checks passed. All nine formation and priority combinations resolved in a separate Level 1 smoke test with different summoned parties. Eight won and one lost. Those runs do not establish which plan is best.

Default plan comparison with the same seeded benchmark and standard party composition, before and after the Phase 2 work. Times are simulated seconds per attempt, including defeats.

| Team | Wins | Mean deaths per run, rounded | Mean time |
| --- | --- | --- | --- |
| One star | 15/20 → 17/20 | 0.9 → 0.7 | 216s → 242s |
| Two stars | 20/20 → 20/20 | 0.1 → 0.0 | 158s → 149s |

The one-star sample had fewer losses and longer attempts. Further Level 1 comparisons should separate victory times from early defeats and reuse identical parties across plans. No enemy stats were changed. Later dungeons and the broad balance baseline remain unverified for this phase.
