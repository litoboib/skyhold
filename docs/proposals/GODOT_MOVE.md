# Moving Skyhold to Godot: how far, in what steps, and what you decide

Status: **the move started on 26 December 2026, on the owner's word (section 7 says who does what).** The small jobs of
section 5 are done, trial A has been run and trial B's numbers from your phone are still to come (section 6). `docs/PORTING.md` is the technical note this grows out of.

**How to read it.** Numbers about our game were counted in the code on 26 December 2026. Facts about
Godot marked "tried" were tried in Godot 4.8 itself. The others come from its documentation, read through a
web search (its site turns automatic readers away), and the sources are at the end. What I could not check
says **not verified**.

## The short version

- **The preparation is well along; the move itself began on 26 December 2026.** The rules are cut free of the browser
  and can be tested without one. But every line of rules, every screen and every 3D view would still have
  to be written again: about 51,000 lines, of which Godot replaces some by itself.
- **About a third of that is rules, two thirds is what you see and touch.** The rules can be checked
  against numbers. The screens and the 3D can only be checked by looking, and by your phone.
- **The rules come across exactly.** Trial A: 200 goblin towns played in Godot came out the same as today's, step
  for step (section 6).
- **Our shrunk 3D models do not open in Godot, and copies without the compression do** (tried). A tool writes those
  copies (section 5, job 3).
- **No web version in Godot** (the owner, 26 December 2026): phone apps only. That leaves out a whole build
  and the crossing of saves. **Today's phone app is itself the web version**, so it stays until a Godot one
  replaces it.
- **The advice here was to wait for your phone's numbers first; you chose to start now.** The rules were the smaller worry. What is left to learn is how
  the Great Square looks and runs on your phone. Those numbers are still worth sending.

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
  `EXT_meshopt_compression` and `KHR_mesh_quantization`). Godot 4.8 refuses to open files with them (tried
  with three, by both of its ways of opening a model). The older Kenney pieces in
  `art/kenney-fantasy` use neither. The untouched originals of our own models (`art/custom/*.glb`) are
  deliberately kept out of the repository, so **please make sure you still have them**.

## 2. The move, in ordered steps

"Lines" is today's size of what the step replaces, not a promise about the new size. Each step ends with
something that can be checked, and the browser game keeps working throughout.

**How battles are compared.** Two engines work out sines with a different last digit. Over a whole battle that
changes who hits whom. Trial A found the way round it: cut those digits on both sides, for the check only, and
the same battle comes out the same to the end. So a rewritten rule can be held to today's step by step, and the
step where two part shows where the fault is. Averages over hundreds of battles are the second check.

| #   | Step                                 | Replaces today                                                         | Done when                                                                                                                                                   |
| --- | ------------------------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | The small jobs in today's code       | Section 5                                                              | **Done** (26 December 2026)                                                                                                                                 |
| 1   | Trial A: one battle, rules only      | Part of steps 4 to 6, about 5,550 lines run                            | **Done** (26 December 2026): section 6                                                                                                                      |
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
Marks painted onto the ground (our red warning circles) work in Compatibility in 4.8 (tried), at most 8 on one surface; up to 4.7
they did not in Compatibility, one more reason for 4.8. Trial B, as a web page, shows Compatibility; Mobile needs an
Android app, which is the next thing to try if the page is promising.

**C. GDScript or C#.** Godot's documentation says C# games cannot be exported to the web, which no longer
matters, and calls C# on iPhone experimental, which does. GDScript has no such limit and reads much like our
code. C# is generally faster at heavy sums, but our fight is small (three champions and a goblin town); trial A
found GDScript about half as fast as today's rules and still quick: a quarter of a thousandth of a second a step, on
the helpers' machine.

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
- **Quiet differences in the rules.** Four known traps, all tried:
  - Godot's sort does not keep equal things in order; JavaScript's does. "The nearest monster" may differ.
  - Godot's ready-made positions (`Vector2`) are less exact than its plain numbers. Rules should use plain numbers.
  - The dice rely on 32-bit sums, while Godot counts in 64 bits. They need care, and an exact test.
  - Godot misreads the last digit of about one long number in nine when it reads a JSON file. Short numbers, as in our
    tables, came through right. Saves will hold long ones.
- **Two games at once.** Until the swap there are two to look after. A move that stops halfway leaves nothing
  a player can use. That is why the two trials come before "go", and why this plan can stop there cheaply.
- **It may not be worth it.** What Godot should bring (a better look, steadier speed, store apps) is a hope until
  trial B. If store apps are the main wish, ask first whether today's game can be wrapped as an app;
  that is **not looked into here**.

I give no date. Trial A shows that rules move well with a check beside them; nothing yet tells how a screen moves.

## 5. Small jobs in today's code: what was done (26 December 2026)

1. **A plain shuffle: done, with today's odds.** Six places shuffled by sorting with the dice, which every
   engine does its own way. All use one
   `shuffle(list)` in `js/core.js` now. In Chrome the game plays as before,
   but for one rare case, below.
   - **How that was checked.** On the game's own page in Chrome 159, lists of 2 to 9 things with 500 seeds each:
     all 4,000 came out in the same order as the old sort, with the same next roll of the dice. Chrome itself
     changes its way after about 570 such sorts on one page, more than a visit to the game is likely to make.
   - **The rare case: lists of 16 or more.** Chrome sorts those another way. The rules' lists of skills hold 9 at
     most, but the worn and carried gear of a champion who fell far away can pass 16. Whether any of it is found,
     and how many pieces, has the same odds as before; which pieces can differ.
   - **Other engines mixed in their own way, and now mix as Chrome does.** Node 22's own sort differs in 3,372 of the
     same 4,000. The rules' tests did not notice, because they put a copy of Chrome's way in place of Node's sort
     (`tests/rules/sort.js`, no longer needed), before the change as after it. So the 99 seeded fights that came out
     the same show that the rules kept to Chrome's way, not that every engine always did. On an iPhone (Safari) new
     champions' skills may come up in somewhat other shares than before: not measured.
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
   Godot opens them (tried with three): the same triangles, animations and pictures. With them the Great
   Square's models take 31 MB once Godot has packed them.
4. **Sorts that do not depend on luck: nothing to change.** JavaScript promises that equal things keep their order;
   Godot's sort does not. One sort written once in Godot that keeps the promise covers all 27 places, and
   `npm run answers` asks about it.
5. **Questions and answers on file: done.** `npm run answers` writes 444 small questions about 16 rules with
   their exact answers: 10,000 dice, champions' numbers, prices, the goblin town's ground and paths, a blow.
6. **A battle report without a browser: done.** `npm run balance -- rules=1`. 60 battles take about 20 seconds.

## 6. The first trial

### Trial A: one battle, rules only (run on 26 December 2026)

A 1★ tank, healer and Assassin take the goblin town by themselves, in Godot 4.8, by rules translated by hand
(`tools/godot-trial/`, 1,900 lines; its README says what was left out). Today's game dealt each battle, and both played it.

| Battles         | Played by    |   Won | Deaths a battle | Length | Cleared |
| --------------- | ------------ | ----: | --------------: | -----: | ------: |
| 200 matched     | Today's game |   80% |            0.66 |  433 s |     97% |
| the same 200    | Godot        |   80% |            0.66 |  433 s |     97% |
| 400 as they are | Today's game | 76.5% |            0.74 |  427 s |     96% |
| the same 400    | Godot        | 78.8% |            0.66 |  426 s |     96% |

- **All 200 matched battles were identical at every step**, 40 lost ones among them. (Matched: the last digits of sines
  cut on both sides, as section 2 says.)
- The other 400 differ by 2 points, where luck alone allows 6. Earlier runs of today's game, 1,380 other battles, won 81%.
- **Speed:** about 2 seconds for a battle of 7 minutes; today's rules take 0.9.
- **What it does not show:** a player at the controls, the other classes, higher stars, the Mist and the town are not
  translated. It says nothing about looks, touch or phones.

### Trial B: the Great Square on your phone (ready, waiting for you)

The town's own models around the fountain, today's camera, and one champion walking by thumb, drawn by Godot as a web
page. It starts, draws and walks in a phone-sized browser here; **whether it runs well is for your phone to say**.

1. Open the private page the helper gives you, on your phone, signed in to Claude. It loads about 64 MB: use Wi-Fi.
2. Hold the phone sideways. Drag a thumb anywhere to walk; go round the fountain and up the stairs in the north.
3. After half a minute read the top left corner: **pictures a second** (60 is smooth, under 30 is not) and the slowest.
4. Press _Shadows_, then _Sharpness_, and read it again. Tell us the numbers, the phone, and whether it felt right.

The people, night, water and the paving's pattern are missing and the light is a first guess, so **judge the speed and the feel, not the
looks**. The page is a trial only: a Godot game would still be a phone app, not a web page, and an app is
usually faster (**not verified** for ours).

## 7. What you answered, and what is still open

| Asked                      | Your answer (26 December 2026)       | What follows                                                                      |
| -------------------------- | ------------------------------------ | --------------------------------------------------------------------------------- |
| May we do the small jobs?  | Sure                                 | Done, or left out with a reason (section 5)                                       |
| Which trials?              | Not sure                             | A is done; B is ready for your phone (section 6). B tells you what you would gain |
| What should Godot bring?   | All: looks, speed, the app stores    | Trial B is the one that shows looks and speed                                     |
| Must the web version stay? | Never used it; drop it if not needed | None in Godot. Today's phone app is the web version, so it stays until the swap   |
| A new town in a store app? | "Yes?"                               | Taken as yes for the plan. To be asked again, plainly, before "go": yours too     |
| The original models?       | Fine as it is; you will add more     | New ones go in as now. Please keep the originals of those: Godot is best fed them |

**The move started on 26 December 2026.** Asked to "start the Godot move and add the four helpers", four helpers work side
by side, each in folders and on a branch of their own, from the main version that holds this plan and the trials:

| Helper                             | Branch                    | Their folders                                         |
| ---------------------------------- | ------------------------- | ----------------------------------------------------- |
| Rules of battles and the Mist      | `claude/godot-battle`     | `godot/rules/core`, `godot/rules/battle`              |
| Rules of town, money and the month | `claude/godot-town-rules` | `godot/rules/town`                                    |
| The 3D places                      | `claude/godot-scenes`     | `godot/project.godot`, `godot/scenes`, `godot/assets` |
| Menus and touch                    | `claude/godot-ui`         | `godot/ui`                                            |

Today's game stays the one you play until the swap.

**Still open:**

- **A new town in the Godot app?** The move means starting afresh there: a town cannot be carried over (section 3, F). Your
  "yes?" still needs a plain yes or no from you, before anyone swaps.
- **Should new champions' skills be an even draw?** Recommended: leave it. Even is more varied (more healers with
  Cleanse, fewer with Mend), but it costs a 1★ party about 5 wins in 100, and dead champions stay dead.
- Trial B's numbers from your phone, folded and unfolded. (It is a Samsung Fold, an Android phone: an app can be put on it
  without a Mac. Today's game stays at Medium graphics on it with the new healer model.)
- The plan your Meshy models were made on. (Tripo's was a paid one.)

## Sources

Tried in Godot 4.8 (the official Linux program) on 26 December 2026: compressed models, ground marks in
Compatibility, sorting, `Vector2`, reading JSON, a web page without threads. The program's published checksum could not
be fetched, so it was not checked against it. The rest was read through a web search.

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
- Google's $25: <https://support.google.com/googleplay/android-developer/answer/6112435>; the 12 testers:
  <https://support.google.com/googleplay/android-developer/answer/14151465>
- Apple's $99 a year: <https://developer.apple.com/programs/enroll/>
