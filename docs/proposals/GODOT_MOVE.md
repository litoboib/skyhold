# Moving Skyhold to Godot: how far, in what steps, and what you decide

Status: **a proposal, 26 December 2026; the owner has answered most of it (section 7).** The small jobs of
section 5 are done; the move itself is not started. No Godot trial has been run yet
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
  `docs/PORTING.md`. It is mended: a tool now writes copies without the compression (section 5, job 3).
- **No web version in Godot** (the owner, 26 December 2026): phone apps only. That leaves out a whole build
  and the crossing of saves. **Today's phone app is itself the web version**, so it stays until a Godot one
  replaces it.
- **Recommended: do not decide on the move yet.** First two small trials: the Great Square on your phone, and
  one battle by the rules alone. Until both are in, keep building today's game as now.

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
- **The rules use habits Godot's language lacks or does differently**: sorting (33 places when counted, 6 of them
  shuffles, now mended), and JavaScript shorthand such as `...` (about 210 places) and `?.` (about 210).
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

| #   | Step                                 | Replaces today                                                         | Done when                                                                                                                                                   |
| --- | ------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | The small jobs in today's code       | Section 5                                                              | **Done** (26 December 2026)                                                                                                                                 |
| 1   | Trial A: one battle, rules only      | Part of steps 4 to 6, about 5,550 lines run                            | Section 6                                                                                                                                                   |
| 2   | Trial B: the Great Square on a phone | Nothing kept; the 31 `town-*` models                                   | It opens on your phone, with one champion walking by thumb, and we have its frames per second                                                               |
| –   | **You decide: go or stop**           |                                                                        |                                                                                                                                                             |
| 3   | Project, tables, test runner         | 20 data files (loaded, not rewritten)                                  | Godot reads all 106 tables, with the same count of entries in each; one rule test runs on GitHub                                                            |
| 4   | Saves, dice, clock, signals          | 8 files, 1,003 lines                                                   | The same seed gives the same first 10,000 dice; a town saved and opened again is the same town; the cases of `death`, `recovery`, `clock` pass              |
| 5   | Champions, gear, money               | 5 files, 1,044 lines                                                   | The cases of `champions`, `gear`, `wear`, `bonds`, `money`; 10,000 summons give the same shares of class and stars                                          |
| 6   | Battles, skills, monsters' tricks    | 34 files, 6,525 lines                                                  | The cases of `battle`, `damage`, `calm`, `incombat`, `selfheal`, `tricks`, `casts`, `classskills`, `ownerrules` and the like; the goblin-town report agrees |
| 7   | The town's rules                     | 28 files, 4,315 lines (1,594 of them Stonebridge's ground and walking) | The cases of `tax`, `jobs`, `homes`, `inn`, `market`, `stonebridge`, `townlife` and the like; 120 days of self-play with nothing impossible                 |
| 8   | The Mist's rules                     | 17 files, 2,566 lines                                                  | The cases of `trip`, `finds`, `packing`, `provisions` and the like; the reports of Mist fights and whole trips agree                                        |
| 9   | Models, fonts and sounds into Godot  | 34 shrunk models, 43 pieces in `tools/greybox/`, 3 fonts               | Every model opens and is shown beside today's picture of it                                                                                                 |
| 10  | A battle you can see and play        | The fight's share of the two "showing" rows                            | You win the goblin town on your phone by touch; the text fits at 640x360 and 844x390                                                                        |
| 11  | The town you can walk                | The town's share of those rows                                         | Every door, lot and person can be reached; you compare it with today's town                                                                                 |
| 12  | The other screens                    | What is left of those rows                                             | Every screen fits both sizes with no cut text, and does what today's browser test for it asks                                                               |
| 13  | Builds and the swap                  | `site.yml`, the offline helper                                         | The Android app installs and plays with no connection; the old app says where the new one is, and closes only when you say so                               |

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

| #   | The question                     | Recommended                                                                |
| --- | -------------------------------- | -------------------------------------------------------------------------- |
| A   | Which Godot                      | 4.8, the current stable one, kept fixed during the move                    |
| B   | Which way of drawing on phones   | **Trial B decides**: Mobile if your phone runs it well, else Compatibility |
| C   | GDScript or C#                   | **GDScript**                                                               |
| D   | Rewrite the rules or keep them   | **Rewrite by hand**, a system at a time                                    |
| E   | Where the new game is played     | **Decided: no web.** Android first, then iPhone                            |
| F   | Players' towns                   | **You leaned to yes:** a new town in the store app                         |
| G   | Browser tests and picture checks | Keep them on the old game; use them as a list for the new one              |
| H   | New features during the move     | Go on until "go"; then only repairs until the battle and town are over     |

**A. Which Godot.** 4.8 came out on 10 December 2026. Godot is free. Changing version halfway adds work with
nothing to show for it, so we take small repair releases only.

**B. Mobile or Compatibility.** _Mobile_ is the newer way of drawing, for newer phones, with more effects.
_Compatibility_ runs on the most phones, old ones too, and is the only one that works in a browser. With no
web version that last point no longer binds us, and you hope for better looks, so Mobile is worth trying first.
Marks painted onto the ground (our red warning circles) work in both in 4.8, at most 8 on one surface; up to 4.7
they did not in Compatibility, one more reason for 4.8. Trial B shows the Square both ways on your phone.

**C. GDScript or C#.** Godot's documentation says C# games cannot be exported to the web, which no longer
matters, and calls C# on iPhone experimental, which does. GDScript has no such limit and reads much like our
code. C# is generally faster at heavy sums, but our fight is small (three champions and a goblin town); trial A
measures whether GDScript is fast enough.

**D. Rewrite or keep the rules in JavaScript.** Keeping them sounds cheaper: 15,000 lines saved. But Godot does
not run JavaScript by itself. An outside project, GodotJS, adds it; most of its phone and web versions
are marked untested by its own makers. The whole game would then rest on it. A machine translation is a
third way: fine as a first draft of a file, but each file still has to pass its tests and be read.

**E. The builds, and what each costs.**

| Build   | How it is made                                                                          | Money                                                                    | Watch out for                                                                                                                  |
| ------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Android | Exported by Godot; the Play Store wants its own file format and a signing key kept safe | Google: $25, once                                                        | A new personal account must first run a test with 12 people for 14 days on end. Losing the signing key is serious: keep a copy |
| iPhone  | Exported by Godot, then finished on **a Mac with Apple's Xcode**                        | Apple: $99 a year, plus the use of a Mac (rented Macs: **not verified**) | It cannot be finished on the machines the helpers use now                                                                      |

**F. Players' towns and today's app.** The game on your phone's home screen today **is the web version**: a web
page saved as an app. It cannot be taken away before a Godot app replaces it, or there would be no game to play.

- _Your town does not move._ A store app cannot see what the browser keeps. Moving a town would need a file or
  code the player carries, which is just the save export your permadeath rule forbids, or an online account,
  a project of its own. So every town, yours too, begins again in the Godot app.
- _At the swap_ today's app shows where the new one is. When it closes for good is yours to say.
- _What goes then:_ the website, the offline helper and the single file that opens from disk.

**G. The tests.** The 713 rule cases are written again beside the rule they check. The 595 browser cases and 8
baseline pictures cannot judge a Godot game: they stay with the old game and serve as the list of what
each new screen must do. New pictures are taken once you like the new look.

**H. New features.** Everything added to the browser game after its part has moved must be made twice. Before
"go", carry on freely: rules, tables and wording are not wasted. New 3D views and new screens are, so if
you lean towards moving, let those wait. After "go", only repairs, until steps 6, 7 and 10 are done.

## 4. The risks, and what nobody can know before trying

- **Speed on a real phone.** The 31 town models hold about 178,000 triangles, before anything stands twice.
  Today's game runs them; how Godot does with them on your phone is unknown.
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

## 5. Small jobs in today's code: what was done (26 December 2026)

1. **A plain shuffle: done, with today's odds.** Six places shuffled by sorting with the dice, which every
   engine does its own way (Chrome even changes its way after some thousands of sorts). All use one
   `shuffle(list)` in `js/core.js` now. It mixes as Chrome's did, roll for roll, so nothing about the game
   changed: the same seeded battles come out the same.
   - **What this turned up: the mix was never even.** The first skills in a list come out more often. A new 1★
     healer knows Mend 31 times in 100 and Cleanse 12; with an even mix each would be 22. I had called
     the difference tiny, and it is not.
   - **Making it even would make the game harder.** Measured over 1,380 goblin towns each way with the computer's
     1★ party: 81% won as it is, 75% with an even mix, and a quarter more deaths. So it was not done. It is
     yours to decide (section 7).
2. **Rules that give facts, not sentences: left out, on purpose.** Its reason was that sentences sit in the saves
   and that another engine words things its own way. With no web version in Godot no save crosses over, and
   Godot can read the same table of wordings. What is left is a change to the layout of players' saves with
   nothing to gain, in a game where a lost save is a lost town. Worth another look only if the game is ever
   to be played in a second language.
3. **Models Godot can open: done.** `scripts/plainmodels.mjs` writes copies without the compression. Tried on all 34
   models of the game and the 43 of the grey box: the same triangles, and the 34 the same size to the last hair.
   They take 57 MB in place of under 8, so they are for building from, not for downloading as they are.
   Whether Godot opens them is for the trial to show.
4. **Sorts that do not depend on luck: nothing to change.** JavaScript promises that equal things keep their order;
   Godot's sort does not. One sort written once in Godot that keeps the promise covers all 27 places, and
   `npm run answers` asks about it.
5. **Questions and answers on file: done.** `npm run answers` writes 444 small questions about 16 rules with
   their exact answers: 10,000 dice, champions' numbers, prices, the goblin town's ground and paths, a blow.
6. **A battle report without a browser: done.** `npm run balance -- rules=1`. 60 battles take about 20 seconds.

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
4. Check small pieces first: the first 10,000 dice exactly, then the other questions of `npm run answers`.
5. Play 400 goblin towns with the computer's 1★ party (tank, healer, Assassin), in steps of 0.05 seconds as
   today's report does, and compare with `npm run balance -- 400 rules=1 1:1`.

What to compare with. The computer's rows of the goblin town:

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
Compatibility), as an Android app. It needs your phone, and the models of job 3. It answers the
questions of section 4 that matter most, so if only one trial can be done, **do this one**.

## 7. What you answered, and what is still open

| Asked                      | Your answer (26 December 2026)       | What follows                                                                      |
| -------------------------- | ------------------------------------ | --------------------------------------------------------------------------------- |
| May we do the small jobs?  | Sure                                 | Done, or left out with a reason (section 5)                                       |
| Which trials?              | Not sure                             | Recommended: **B first** (your phone), then A. B tells you what you would gain    |
| What should Godot bring?   | All: looks, speed, the app stores    | Trial B is the one that shows looks and speed                                     |
| Must the web version stay? | Never used it; drop it if not needed | None in Godot. Today's phone app is the web version, so it stays until the swap   |
| A new town in a store app? | "Yes?"                               | Taken as yes for the plan. To be asked again, plainly, before "go": yours too     |
| The original models?       | Fine as it is; you will add more     | New ones go in as now. Please keep the originals of those: Godot is best fed them |

**Still open:**

- **Should new champions' skills be an even draw?** Recommended: leave it. Even is more varied (more healers with
  Cleanse, fewer with Mend), but it costs a 1★ party about 5 wins in 100, and dead champions stay dead.
- Godot 4.8 for Linux within the helpers' reach, for both trials.
- For trial B: is your phone an Android one? (An iPhone needs a Mac to put a trial on it.)

## Sources

Read through a web search on 26 December 2026.

- Godot 4.8, 10 December 2026: <https://godotengine.org/releases/4.8/>
- Ways of drawing (renderers): <https://docs.godotengine.org/en/stable/tutorials/rendering/renderers.html>
- Ground marks (decals) in 4.8: <https://docs.godotengine.org/en/4.8/about/list_of_features.html>
- Web builds, and no C# there: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html>
- iPhone builds, Mac and Xcode, C# experimental: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_ios.html>
- Android builds: <https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html>
- Sorting does not keep equal things in order: <https://docs.godotengine.org/en/stable/classes/class_array.html>
- How exact numbers are: <https://docs.godotengine.org/en/stable/classes/class_float.html>
- Running without a window: <https://docs.godotengine.org/en/latest/tutorials/editor/command_line_tutorial.html>
- GodotJS: <https://github.com/godotjs/GodotJS>
- Godot 4.7.2 refusing compressed models (another project's report, not Godot's own word):
  <https://github.com/NoizceEra/BellrootHD2D/pull/120>
- Google's $25: <https://support.google.com/googleplay/android-developer/answer/6112435>; the 12 testers:
  <https://support.google.com/googleplay/android-developer/answer/14151465>
- Apple's $99 a year: <https://developer.apple.com/programs/enroll/>
