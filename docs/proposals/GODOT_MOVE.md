# Moving Skyhold to Godot: how far, in what steps, and what you decide

Status: **a proposal, 26 December 2026.** Nothing here is started. No Godot trial has been run yet
(section 6 says why, and what to run first). `docs/PORTING.md` is the technical note this grows out of.

**How to read it.** Numbers about our game were counted in the code on 26 December 2026. Facts about
Godot come from its documentation, read through a web search (its site cannot be opened from here), and
the sources are at the end. What I could not check says **not verified**.

## The short version

- **The preparation is well along; the move itself has not begun.** The rules are cut free of the browser
  and can be tested without one. But every line of rules, every screen and every 3D view would still have
  to be written again: about 51,000 lines, of which Godot replaces some by itself.
- **About a third of that is rules, two thirds is what you see and touch.** The rules can be checked
  against numbers. The screens and the 3D can only be checked by looking, and by your phone.
- **Our shrunk 3D models probably do not open in Godot as they are.** This is new, and corrects
  `docs/PORTING.md`. It can be mended (section 5, job 3).
- **Recommended: do not decide on the move yet.** Do the small jobs of section 5, which are good for the
  game anyway, then two small trials: one battle by the rules alone, and the Great Square on your phone.
  Until both are in, keep building the browser game as now.

---

## 1. Where the game stands today

### The code, by layer

Whole lines of `js/`, comments and blank lines included. The layers are those of `scripts/layers.js`.

| Part                                  | Files |  Lines | What happens to it in a move                         |
| ------------------------------------- | ----: | -----: | ---------------------------------------------------- |
| Data tables (numbers, names, wording) |    20 |  8,045 | Carried over as files, by a command we already have  |
| Rules (save, battles, town, Mist)     |    91 | 15,355 | Written again, line by line, checked against numbers |
| The one file that touches the device  |     1 |     98 | Written again, small                                 |
| 3D views                              |    64 | 14,832 | Built again with Godot's own tools                   |
| Screens, 2D drawing, sound, touch     |   117 | 20,930 | Built again with Godot's own tools                   |
| Style sheets (`css/`)                 |    31 |  8,984 | Thrown away; the look is made again as a Godot theme |
| Packed 3D art (`js/assets3d.js`)      |     1 |      2 | Thrown away; made again from the models in `art/`    |

("3D views" are the files with `3d` in their name or that use the 3D library; a few, like `audio.js`, are
borderline, so read the two "showing" rows as one of about 35,800 lines.)

### What is ready

- **The layers hold.** `npm run lint` stops a rule that touches the screen, and its list of exceptions is
  empty. All 92 rules files load with no browser.
- **The rules have their own tests.** 713 cases in 100 files, all passing today in plain Node (82 seconds
  here). 674 of them are in files that open a game and play rules; the rest mostly check the code itself.
- **The tables export.** `npm run export-data` writes 106 tables from 20 files, about 310 KB, and fails if
  a table holds something another engine could not read. The game's 1,971 wordings are among them.
- **The save is plain text (JSON)** and its shape is written down (`types/save.d.ts`).
- **We have numbers to compare with.** Three saved reports: the goblin town (`scripts/balance.json`, 180
  battles a row), fights in the Mist (`balancemist.json`) and whole trips (`trips.json`).

### What is not ready

- **The screens, 3D and touch have no copy to move.** 595 more test cases in 94 files need a browser.
  They describe what must work, but cannot run on a Godot game.
- **The battle is not a separate piece.** Following every import from the fight's two main files reaches
  77 of the 91 rules files. In practice much less runs: in 60 goblin-town battles, starting a game and
  fighting ran about 5,550 lines of rules, 2,900 of them only because of the battle.
- **The rules use habits Godot's language lacks or does differently**: sorting (33 places, 6 of them
  shuffles), and JavaScript shorthand such as `...` (about 210 places) and `?.` (about 210).
- **The rules still write sentences**: 401 places in 47 rules files take a wording from `text.js`.
- **The models.** All 34 shrunk models in `assets/packs/` use two kinds of compression (named
  `EXT_meshopt_compression` and `KHR_mesh_quantization`). Other projects report that Godot 4.7.2
  refuses to open files with them; for 4.8 this is **not verified**. The older Kenney pieces in
  `art/kenney-fantasy` use neither. The untouched originals of our own models (`art/custom/*.glb`) are
  deliberately kept out of the repository, so **please make sure you still have them**.

## 2. The move, in ordered steps

"Lines" is today's size of what the step replaces, not a promise about the new size. Each step ends with
something that can be checked, and the browser game keeps working throughout.

**Why we do not compare one battle blow by blow.** Two engines work out sines and powers with a different
last digit. Over a whole battle that changes who hits whom. So small pieces are compared exactly (the same
question must give the same answer, to a tiny margin), and whole battles are compared as averages over
hundreds.

| #   | Step                                  | Replaces today                                                         | Done when                                                                                                                                                            |
| --- | ------------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | The small jobs in today's code        | Section 5                                                              | All of today's tests pass; the reports are saved again where section 5 says so                                                                                       |
| 1   | Trial A: one battle, rules only       | Part of steps 4 to 6, about 5,550 lines run                            | Section 6                                                                                                                                                            |
| 2   | Trial B: the Great Square on a phone  | Nothing kept; the 31 `town-*` models                                   | It opens on your phone, with one champion walking by thumb, and we have its frames per second                                                                        |
| –   | **You decide: go or stop**            |                                                                        |                                                                                                                                                                      |
| 3   | Project, tables, test runner          | 20 data files (loaded, not rewritten)                                  | Godot reads all 106 tables, with the same count of entries in each; one rule test runs on GitHub                                                                     |
| 4   | Saves, dice, clock, signals           | 8 files, 1,003 lines                                                   | The same seed gives the same first 10,000 dice; all 22 old saves in `tests/saves/` open with nobody and nothing lost; the cases of `death`, `recovery`, `clock` pass |
| 5   | Champions, gear, money                | 5 files, 1,044 lines                                                   | The cases of `champions`, `gear`, `wear`, `bonds`, `money`; 10,000 summons give the same shares of class and stars                                                   |
| 6   | Battles, skills, monsters' tricks     | 34 files, 6,525 lines                                                  | The cases of `battle`, `damage`, `calm`, `incombat`, `selfheal`, `tricks`, `casts`, `classskills`, `ownerrules` and the like; the goblin-town report agrees          |
| 7   | The town's rules                      | 28 files, 4,315 lines (1,594 of them Stonebridge's ground and walking) | The cases of `tax`, `jobs`, `homes`, `inn`, `market`, `stonebridge`, `townlife` and the like; 120 days of self-play with nothing impossible                          |
| 8   | The Mist's rules                      | 17 files, 2,566 lines                                                  | The cases of `trip`, `finds`, `packing`, `provisions` and the like; the reports of Mist fights and whole trips agree                                                 |
| 9   | Models, fonts and sounds into Godot   | 34 shrunk models, 43 pieces in `tools/greybox/`, 3 fonts               | Every model opens and is shown beside today's picture of it                                                                                                          |
| 10  | A battle you can see and play         | The fight's share of the two "showing" rows                            | You win the goblin town on your phone by touch; the text fits at 640x360 and 844x390                                                                                 |
| 11  | The town you can walk                 | The town's share of those rows                                         | Every door, lot and person can be reached; you compare it with today's town                                                                                          |
| 12  | The other screens                     | What is left of those rows                                             | Every screen fits both sizes with no cut text, and does what today's browser test for it asks                                                                        |
| 13  | Builds, the save's crossing, the swap | `site.yml`, the offline helper                                         | A copy of a real town opens in the new version, and the old one can no longer play it                                                                                |

**What "the report agrees" means** (step 6): the same kind of party, 400 battles in each version. A row that
wins about 82% in one version may differ by up to 8 points in the other through luck (three times the usual
luck between two such samples); more than that is a fault to find. Deaths, length and share cleared are
held to the same measure. All on **dungeon level 1 only**, as you decided.

### What can run side by side

- Steps 1 and 2 (two helpers), and step 0 beside either.
- After step 5: battles (6) and the town (7), one helper each. The Mist (8) needs battles first.
- Step 9 any time after "go". Step 10 can start with fake numbers but finishes only after 6.
- Screens (12) split well, one helper a page. The look (colours, frames, buttons) must be one
  helper's work first, or every page will look different.
- **Not side by side:** steps 3 and 4. Everything stands on them.

## 3. What you decide

| #   | The question                     | Recommended                                                            |
| --- | -------------------------------- | ---------------------------------------------------------------------- |
| A   | Which Godot                      | 4.8, the current stable one, kept fixed during the move                |
| B   | Which way of drawing on phones   | **Compatibility**, unless trial B says otherwise                       |
| C   | GDScript or C#                   | **GDScript**                                                           |
| D   | Rewrite the rules or keep them   | **Rewrite by hand**, a system at a time                                |
| E   | Where the new game is played     | Web first, at the same address; then Android; then iPhone              |
| F   | Players' towns                   | They cross over on the web; a store app starts a new town              |
| G   | Browser tests and picture checks | Keep them on the old game; use them as a list for the new one          |
| H   | New features during the move     | Go on until "go"; then only repairs until the battle and town are over |

**A. Which Godot.** 4.8 came out on 10 December 2026. Godot is free. Changing version halfway adds work with
nothing to show for it, so we take small repair releases only.

**B. Mobile or Compatibility.** _Mobile_ is the newer way of drawing, for newer phones. _Compatibility_ runs on
the most phones, old ones too, and is **the only one that works in a browser**. If the web version stays,
Compatibility must work anyway, and one look to maintain is better than two. The price is fewer
effects: Godot 4.8's new trick of loading only as much texture detail as is needed, for example, works in
Mobile and not in Compatibility. Marks painted onto the ground (our red warning circles) do work in both in 4.8, at most
8 on one surface; up to 4.7 they did not in Compatibility, one more reason for 4.8. Trial B should show the Square both ways on your phone.

**C. GDScript or C#.** Godot's documentation says C# games **cannot be exported to the web**, and calls C# on
iPhone experimental. GDScript has neither limit and reads much like our code. C# is generally faster at
heavy sums, but our fight is small (three champions and a goblin town); trial A measures whether GDScript is fast enough.

**D. Rewrite or keep the rules in JavaScript.** Keeping them sounds cheaper: 15,000 lines saved. But Godot does
not run JavaScript by itself. An outside project, GodotJS, adds it; most of its phone and web versions
are marked untested by its own makers. The whole game would then rest on it. A machine translation is a
third way: fine as a first draft of a file, but each file still has to pass its tests and be read.

**E. The builds, and what each costs.**

| Build   | How it is made                                                                          | Money                                                                    | Watch out for                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web     | Exported by Godot, put on GitHub Pages as today                                         | Nothing new                                                              | The player downloads the engine as well as the game. Whether it opens quickly and runs well on your phone is unknown. The single file that opens from disk would go |
| Android | Exported by Godot; the Play Store wants its own file format and a signing key kept safe | Google: $25, once                                                        | A new personal account must first run a test with 12 people for 14 days on end. Losing the signing key is serious: keep a copy                                      |
| iPhone  | Exported by Godot, then finished on **a Mac with Apple's Xcode**                        | Apple: $99 a year, plus the use of a Mac (rented Macs: **not verified**) | It cannot be finished on the machines the helpers use now                                                                                                           |

**F. Players' towns and the installed app.** A town lives in the browser, tied to the web address.

- _Web version at the same address:_ the new game can ask the browser for the old town and carry it over.
  The browser allows this by address and Godot can put the question; it must be tried on a real phone.
- _Store app:_ it **cannot see the browser's towns**. Moving one would need a file or code the player
  carries, which is just the save export your permadeath rule forbids, or an online account. So a
  store app starts a new town, unless you choose accounts, a project of its own.
- _Never two living copies:_ as a town crosses over, the old one must be marked as moved and refuse to
  open. Otherwise a player could go back to it after a death. The death notes must cross too.
- _The installed web app_ updates itself, so the swap would reach every player by itself. It must be
  the last thing done, after you have tried the new one at a separate address.

**G. The tests.** The 713 rule cases are written again beside the rule they check. The 595 browser cases and 8
baseline pictures cannot judge a Godot game: they stay with the old game and serve as the list of what
each new screen must do. New pictures are taken once you like the new look.

**H. New features.** Everything added to the browser game after its part has moved must be made twice. Before
"go", carry on freely: rules, tables and wording are not wasted. New 3D views and new screens are, so if
you lean towards moving, let those wait. After "go", only repairs, until steps 6, 7 and 10 are done.

## 4. The risks, and what nobody can know before trying

- **Speed on a real phone.** The 31 town models hold about 178,000 triangles, before anything stands twice.
  Today's game runs them; how Godot does with them on your phone, in an app and in a browser, is unknown.
- **Touch.** The stick, long press, two fingers and the skill wheel were tuned by many small repairs. They
  must be tuned again by hand, on a phone.
- **Text.** Nothing here breaks lines or fits a box the way the browser does. 1,971 wordings have to
  fit 640x360 again. This may well be the largest hidden cost, and no rule test sees it.
- **Fonts and pictures.** Three font files carry over in kind, but how sharp small text looks is unknown.
  Our drawn icons are made by browser drawing code and must be turned into pictures or drawn again.
- **Sound.** Phones and browsers hold sound back until the first tap. Our sounds are partly made in code
  (`js/audio.js`), which must be made again or recorded.
- **Quiet differences in the rules.** Three known traps:
  - Godot's sort does not keep equal things in order; JavaScript's does. "The nearest monster" may differ.
  - Godot's ready-made positions (`Vector2`) are less exact than its plain numbers. Rules should use plain numbers.
  - The dice rely on 32-bit sums, while Godot counts in 64 bits. They need care, and an exact test.
- **Two games at once.** Until the swap there are two to look after. A move that stops halfway leaves nothing
  a player can use. That is why the two trials come before "go", and why this plan can stop there cheaply.
- **It may not be worth it.** What Godot should bring (a better look, steadier speed, store apps) is a hope until
  trial B. If store apps are the main wish, ask first whether today's game can be wrapped as an app;
  that is **not looked into here**.

I give no date: nothing yet tells how quickly a line of rules or a screen moves. Trial A will, for rules.

## 5. Small jobs in today's code, before any move

Each is worth doing even if we never move, except where it says so.

1. **A plain shuffle.** Six places shuffle with `sort(() => rand() - 0.5)`: `js/burial.js:87`, `js/lodge.js:275`,
   `js/units.js:85`, `:133`, `:176` and `:199`. Add one `shuffle(list)` to `js/core.js` that walks the list
   once and rolls one die a step, and use it in all six. Then `tests/rules/sort.js` can go. Seeded games change,
   so run `npm run balance -- --save` and the Mist and trips reports the same way, and look that nothing moved
   beyond luck. (Odds become exactly even, where today they are slightly uneven: **a tiny change of
   chance, so it needs your yes**.) Size: 4 files, 6 lines, one new function.
2. **Rules that give facts, not sentences.** 401 places in 47 files. Not all at once:
   - _First, what goes into the save as a finished sentence_: a champion's goal (`js/hold.js`, around lines
     74 to 122) and the starter weapon's name (`js/inventory.js:208`). Keep `{ kind, who }` and let the screen
     word it. This reshapes saves: it needs a SAVE_STEPS step and an old save to test.
   - _Then the news of the town_: `reportTown(t(...))`, most of it in `js/hold.js` (74 wordings, the most of any
     file), then `js/finds.js` (39), `js/findmore.js` (25), `js/raidorders.js` (23) and `js/townplaces.js` (22).
     Those five are 183 of the 401.
   - The rest can stay: Godot can have its own `t()` reading the same table. The players' wording does
     not change anywhere.
3. **Models Godot can open.** Give `scripts/packs.mjs` and `scripts/townpacks.mjs` a switch that also writes each
   model without the two compressions, to a folder that is not committed. (Only useful for a move.) The
   27 shrunk models in `tools/greybox/` need the same. Correct "loads directly" in `docs/PORTING.md`.
4. **Sorts that do not depend on luck.** Look at the 27 other sorts in the rules; where two things can be equal,
   say which comes first (by name or number). Proof: `scripts/balanceprint.js` prints the same 99 fights.
5. **Questions and answers on file.** A script that writes, from today's rules, a few hundred small questions
   with their exact answers (damage after armour, the price of a building, a path through the goblin
   town), as JSON. The new rules are held to them long before a whole battle can run.
6. **A battle report without a browser.** `npm run balance` opens Chromium. A small twin in plain Node, playing the
   computer's rows, is what trial A compares with. A throwaway one took half a minute for 60 battles here.

## 6. The first trial

### Why it has not been run

It needs Godot's Linux program, from Godot's page on github.com. **That download was refused here**: this
session may only reach our own repository there, and Godot's own website is closed to it as well. I did not
look for a way around that. No Godot project was written either: code that has never run would look like a
result and not be one.

**What it needs:** someone puts Godot 4.8 for Linux within the helpers' reach (by allowing the download in the
environment's settings), or runs the trial on a computer that has it.

### Trial A: one battle, rules only

1. Make `tools/godot-trial/`, marked as a trial, with a short README. Never commit Godot itself.
2. Run `npm run export-data` and load the tables it needs in Godot, without a window (`--headless --script`).
3. Translate only what the battle uses: at most the 5,550 lines counted above, and far fewer with a ready-made
   party of three and a ready-made level read from a file. Leave out everything about showing.
4. Check small pieces first: the first 10,000 dice exactly, then damage, armour and paths against job 5.
5. Play 400 goblin towns with the computer's 1★ party (tank, healer, Assassin), in steps of 0.05 seconds as
   today's report does, and compare.

What to compare with. The computer's rows of the goblin town, today:

| Party        | Where it was played                             | Battles | Wins | Deaths a battle | Length | Cleared |
| ------------ | ----------------------------------------------- | ------: | ---: | --------------: | -----: | ------: |
| 1★, computer | Saved report (`balance.json`)                   |     180 |  82% |            0.56 |  425 s |     98% |
| 1★, computer | `npm run balance`, today, in Chromium           |      60 |  82% |            0.52 |  460 s |     98% |
| 1★, computer | The same rules in plain Node, today, other dice |      60 |  88% |            0.42 |  420 s |       – |
| 2★, computer | Saved report                                    |     180 |  99% |            0.02 |  210 s |    100% |
| 2★, computer | `npm run balance`, today, in Chromium           |      60 | 100% |               0 |  212 s |    100% |

The first three rows are the same game: the gap between them is luck, and shows why a Godot run of 60
battles would prove little.

**It would teach us:** whether the rules come across faithfully, how many battles a second GDScript plays, and
how much work a thousand lines of rules are. **It would not teach us** anything about looks, touch or phones.

### Trial B: the Great Square on your phone

The town's models with a champion walking by thumb, the camera as now, drawn both ways (Mobile and
Compatibility), as an Android app and as a web page. It needs job 3 and your phone. It answers the
questions of section 4 that matter most, so if only one trial can be done, **do this one**.

## 7. What is needed from you

1. **May we do jobs 1 to 6 of section 5?** Job 1 changes chances by a hair.
2. **Trials: A, B, both or neither?** Recommended: both. Someone must allow the Godot download.
3. **What do you hope Godot will bring?** Looks, speed, or being in the app stores. The answer decides which trial matters.
4. **Must the web version stay?** If yes, B and C of section 3 are as good as settled.
5. **Is a new town in a store app acceptable** (section 3, F), or should we look into accounts?
6. **Do you still have the original models** (`art/custom/*.glb`)? They are not in the repository.

## Sources

Read through a web search on 26 December 2026.

- Godot 4.8, 10 December 2026: <https://godotengine.org/releases/4.8/>
- Ways of drawing (renderers): <https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html>
- Ground marks (decals) in 4.8: <https://docs.godotengine.org/en/4.8/about/list_of_features.html>
- Web builds, and no C# there: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html>
- iPhone builds, Mac and Xcode, C# experimental: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_ios.html>
- Android builds: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html>
- Asking the browser from Godot: <https://docs.godotengine.org/en/stable/classes/class_javascriptbridge.html>
- Sorting does not keep equal things in order: <https://docs.godotengine.org/en/stable/classes/class_array.html>
- How exact numbers are: <https://docs.godotengine.org/en/stable/classes/class_float.html>
- Running without a window: <https://docs.godotengine.org/en/latest/tutorials/editor/command_line_tutorial.html>
- GodotJS: <https://github.com/godotjs/GodotJS>
- Godot 4.7.2 refusing compressed models (another project's report, not Godot's own word):
  <https://github.com/NoizceEra/BellrootHD2D/pull/120>
- Google's $25: <https://support.google.com/googleplay/android-developer/answer/6112435>; the 12 testers:
  <https://support.google.com/googleplay/android-developer/answer/14151465>
- Apple's $99 a year: <https://developer.apple.com/programs/enroll/>
