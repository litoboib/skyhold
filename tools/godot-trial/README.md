# TRIAL: Skyhold in Godot (not part of the game)

Two small experiments of 26 December 2026 for `docs/proposals/GODOT_MOVE.md` (section 6). Nothing here is used
by the game, built into it or kept up with it: when a rule in `js/` changes, this does not. Delete the
folder when the decision is made. **Godot itself is never committed**, nor its export templates, nor anything it writes
(all of that goes to `dist/`).

## Trial A: one battle by the rules

`battle.gd` is the goblin town (dungeon level 1) as the computer plays it, with a 1★ tank, healer and
Assassin, translated by hand from `js/`. No picture, no sound.

    npm run export-data && npm run answers
    node tools/godot-trial/starts.js 200 matched        # today's game deals the battles and plays them
    node tools/godot-trial/run.js <godot> matched       # Godot plays the same ones; both side by side
    node tools/godot-trial/starts.js 400                # the same without cutting the sines
    node tools/godot-trial/run.js <godot>

`<godot>` is the path of Godot 4.8 for Linux (downloads.godotengine.org), kept outside the repository.

**What came out** (Godot 4.8, four battles at once on the helpers' machine; +/- is luck, two standard deviations):

| Battles         | Played by    | Won                 | Deaths a battle | Length       | Cleared       |
| --------------- | ------------ | ------------------- | --------------- | ------------ | ------------- |
| 200 matched     | Today's game | 160 (80.0%)         | 0.66            | 433 s        | 96.7%         |
| the same 200    | Godot        | 160 (80.0%)         | 0.66            | 433 s        | 96.7%         |
| 400 as they are | Today's game | 306 (76.5%)         | 0.74            | 427 s        | 96%           |
| the same 400    | Godot        | 315 (78.8% +/- 4.1) | 0.66 +/- 0.12   | 426 s +/- 30 | 96.3% +/- 0.9 |

- **All 200 matched battles are the same at every step**, the 40 lost ones too: each champion's and monster's
  place and health, compared 20 times a second of play as one sum, to a millionth.
- _Matched_ means: sines cut to ten digits, square roots worked out plainly, and the battle begun on short
  numbers, on both sides. Without that the two part by a billionth after 35 to 200 seconds, and that grows until
  another monster falls first. Then only averages can be compared.
- The 338 small questions about pieces that are here (dice, sorting, paths, walls, blows) are all answered alike.
- **Speed:** about 2 seconds of one core for a battle of 7 minutes, against 0.9 for today's rules (which also keep
  up the fog and the effects). One step takes 0.25 ms here. A phone is slower: not measured.

**What was translated:** walking and finding a way, standing in a fight, threat and taunts, blows, crits, linked blows,
healing, all skills a 1★ tank, healer and Assassin can know, red circles and lines, and the goblins' tricks (shield,
snare, aimed shot, chant, powder keg).

**What was left out:** how a battle is set up (the map, the monsters and the party come ready from today's game);
everything a player steers (stick, orders, dash, Gather, resting); the other classes, enhancers and sabotagers; higher stars'
gear, runes and potions; close friends saving each other; doors, fog and what is in chests (their dice are thrown); the
Mist and the town's defense; every picture, sound and wording. `starts.js` stops if a battle needs one it can see
coming. Branches that none of the battles reached are not proven by them.

## Trial B: the Great Square on a phone

`square/` draws Stonebridge around the Great Square with the game's own models, places, heights and walls, today's
camera, and one champion who walks by thumb. The corner shows pictures a second; two buttons turn off shadows
and sharpness.

    node scripts/plainmodels.mjs                        # the models without compression (its own note says what it needs)
    node tools/godot-trial/square/build.js <godot> <web_nothreads_release.zip>

The second file is from Godot's export templates. The page lands in `dist/godot-square/web` (64 MB), and needs a web
address to open: a file opened from disk will not start.

**Left out:** the people, the portal, the lots, night, smoke, water, signs, the paving's pattern, going round small things.
The light is a first guess. It is drawn the _Compatibility_ way, the only one a browser has.

**Not known yet:** how it runs on a phone. The helpers' machine has no graphics chip, so its number of pictures a second
says nothing.
