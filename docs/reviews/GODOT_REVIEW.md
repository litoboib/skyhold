# Skyhold Godot review

Compared the browser game and Godot on `claude/godot-ui` at `dd77576f64164baa15847df9d3f3ce937aed9047`. Godot 4.8 stable, official Linux build 6b1d9928d, Node 24.22.3. Dungeon level 1 only.

No resurrection or town loss was reproduced. The largest difference was in battle rewards. The normal comparison rounds some math on both sides, which matters in a long fight.

## 1. The same level 1 victory gives different chest rewards

**Changes money or a battle · Seen running in both engines**

On seed 6 the browser gave a Stoneskin draught from the last two chests, while Godot gave a regular and a minor mana potion. Both parties won and both received 60 crystals. Godot finished at 321.50 seconds and the browser at 322.20.

**Where** — Battle steps in `godot/rules/battle/raidfight.gd:300–309` and `js/raidfight.js:252–261`. See the normal math in `godot/rules/core/num.gd:7–32` and the comparison switches in `tools/godot-check/battle/play.gd:309` and `tools/godot-check/battle/battles.js:41`.

**Reproduce** — In an isolated copy of the comparison harness, leave JS Math untouched by omitting the call to cutMath at line 41 and leave Num.matched false at line 309. Run `ONE=1 NEAR=1e-9 node tools/godot-check/battle/battles.js town 12 first=0`. Compare the JS and Godot end.result chest lists and end.after.res for seed 6. The browser supplies 456 orders, with a 0.05 second step. The first reported difference for this seed was step 2431. Godot finished 14 steps earlier. The stock comparison matches with its ten-digit rounding enabled.

This demonstrates a difference in the outcome of a replay. It does not isolate a particular math function or establish that the loot table is wrong.

## 2. A jailed champion can remain the active person inside a building

**Small · Seen running in Godot, browser behavior checked in source**

The player can stay in the room as a champion who has just been sent to jail. The browser closes the room on its next one-second check.

**Where** — `godot/ui/real/rooms.gd:316–324` tests roster membership. Jail moves the champion to the bench in `godot/rules/town/jail.gd:71–76`, which still counts in `godot/rules/core/state.gd:35–36`. The browser also checks jail status in `js/taxview.js:114–116,193`.

**Reproduce** — Use a test town with another free champion. Control the debtor in the guard house. Acknowledge the final tax warning and keep the debtor unemployed with 970 crystals against a 1,000 bill. Stay inside for all 24 unpaid hourly ticks, then run the room refresh. The Godot controller reported jailed=true, room active=true and the debtor still selected as you. This was a room-state test. I did not verify a subsequent purchase or meal.

## 3. “Find them work” starts the deadline but leaves the job page hidden

**Small · Seen running in Godot, browser routing checked in source**

A player answering the tax warning inside a room has to leave manually to see the offered work.

**Where** — `godot/ui/real/taps.gd:608–616,620–639` sets the work tab. `godot/ui/real/game.gd:237–240` still shows the room first. `js/taxview.js:122–135,149–154` closes the interior before showing work.

**Reproduce** — Give a healthy unemployed resident 970 crystals, a bill due in 23 game hours and an intact level 1 farm with an empty post. In the guard house, tap “Find them work” on the first warning. In the controller test the tab changed to work and the bill showed 24 hours remaining, but the visible page was still room.

## 4. Applying a new look closes the editor even when saving fails

**Small · Seen running in Godot, browser behavior checked in source**

A player can see a new appearance that disappears after restarting, with no draft left open to retry.

**Where** — `godot/ui/real/start.gd:307–317` applies the draft and clears it. `godot/ui/real/taps.gd:60–64,403` ignores the save result. `js/atelier.js:268–279` restores the old look and keeps the editor open with an error.

**Reproduce** — In an isolated test town, open an existing champion with no custom look, choose hair color index 2, set Device.refuse=true after loading and tap Apply. The Godot handler left hair=2 in memory, an empty draft and a failed save. A general save warning can still appear.

## 5. Turning off 3D does not switch Walk to the map

**Small · Read, not run**

The player can turn off 3D and still get the 3D streets, with Graphics quality still selectable.

**Where** — `godot/ui/pages/settings.gd:14–24`, `godot/ui/real/prefs.gd:28–37`, `godot/ui/real/game.tscn:7` and `godot/ui/real/game.gd:117–128,273–279`. The scene enables the streets and Walk selects them without consulting t3d. Compare `js/settingsview.js:40,117–122`, `js/town3d.js:20–26` and `js/townwalk.js:45–46`.

**Reproduce** — Start with a free champion and Walk selected on a 3D-capable device. Open Settings from the lobby, turn off 3D, check Graphics quality and return to Town. The browser disables quality and selects the map.

## 6. A damaged journal date passes Godot's save check

**Small · Seen running in both validators**

Godot accepts a town with an out-of-range news date that the browser rejects before using it as a good copy.

**Where** — `godot/rules/town/savecheck.gd:112–118` checks only for a whole day. `js/savecheck.js:96–97` also requires an absolute value below 100,000,000.

**Reproduce** — In each engine's fresh valid town, set journal to `{"rep":1,"news":[{"day":99999999,"line":"x"}],"decor":[],"honors":[]}`. Run validIsland and valid_town, then repeat with day 100000000. Both accepted the first. Only Godot accepted the second, including through unpack(pack(s)). This is a semantic validation gap. I did not reproduce a crash or loss of a town.

## Checked and found right

Commands below run from the repository root with GODOT pointing to the official binary.

- `node tools/godot-check/town/save.js` passed 93 checks. The separate first-death and kill-at-death cases also passed. The fallen champion stayed dead.
- `node tools/godot-check/town/play.js 8 14` matched all eight continuing saves and 6,662 individual steps across 198 operations, including seven trips and three cut short.
- `node tools/godot-check/battle/core.js` matched 10,000 dice and 400 small towns.
- Stock `node tools/godot-check/battle/battles.js town 20` matched 105,205 steps. The same command with `mist 5` matched 65,827 steps. Two Mist fights were still in progress at the comparison limit.
- `node tools/godot-check/ui/run.js check` reported “Every screen fits” under Xvfb at 640×360, 844×390 and 840×640 at both text sizes. The first launch lacked xvfb-run. The successful layout run logged CanvasItem and GL texture leaks on exit.

## What I did not get to

- A physical Android power cut, a real full filesystem, and every combination of phone clock changes, time zones and month boundaries.
- Exhaustive extreme balances, every class and targeting tie, and every possible offline Mist interruption.
- Every button and refusal in a fully rendered game. The extra UI killed and audit runs failed to launch before Xvfb was available. The separate save kill test did run.
