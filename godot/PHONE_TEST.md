# The first try on a real phone

What to look at, in this order, the first hour an Android build can be made. **Nothing here has been measured on a
phone yet.** Every check so far ran on a computer without a graphics chip, or in a phone-sized browser.

Phone: the owner's Fold, held sideways; first open, then folded. Charged, not plugged in, power saving off.

## Before the phone is in hand

- Make a **debug** build (`export_presets.cfg`, preset "Android"): only that lets a computer read the game's messages
  (`adb logcat -s godot`) and its files (`adb shell run-as com.skyhold.trial`).
- The numbers marked **needs a line** are not told by the game yet. Add them behind a debug build
  (`OS.is_debug_build()`), as one line of text each, and take them out afterwards.

## In this order

The first four can lose a town or stop the whole test; the rest is comfort.

| #   | What                         | How                                                                                                                                    | Good                                                                                  | If not                                                                      |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1   | It opens, and fits           | Install, open, begin a new town. Turn the phone upright and back; fold and unfold it with a page open                                  | Nothing under the camera hole or the round corners; upright asks to turn              | `ui/screen.gd` (edges, size)                                                |
| 2   | A save is truly on the phone | `Device.sure` after a save (**needs a line**)                                                                                          | `true` every time. `false`: Android would not say, and a flat battery may lose a town | `rules/town/device.gd` (`to_disk`)                                          |
| 3   | Put away, it saves           | Press Home; swipe the game off the list of apps; open it again. Then with a phone call. Then with a party in the Mist and in a defense | The town, the hour and the fight are as they were left; a fallen champion stays dead  | `put_away()` in `ui/real/game.gd`                                           |
| 4   | The back button              | In town, in a page, in a dialog, in a battle                                                                                           | It closes what is open; it never shuts the game by itself                             | `phone_back` in `ui/real/taps.gd`                                           |
| 5   | Speed                        | Frames per second and the longest frame over a minute (**needs a line**): the square, a room, the goblin town with a pack, the Mist    | 60, never under 30; no stutter over 50 ms                                             | The graphics setting one step lower, then helper 3's views                  |
| 6   | How long a save takes        | Time round `St.save()` on a new town and on one of 30 days (**needs a line**)                                                          | Under 16 ms: no frame is missed                                                       | Tell helper 1: a save in a thread, or less often                            |
| 7   | Sound comes with the touch   | Film the screen in slow motion while tapping a button and striking a blow; count the frames to the sound                               | Under 100 ms, and it does not feel late                                               | `audio/driver/output_latency` in the project settings (helper 3)            |
| 8   | Catching up after time away  | Send a party into the Mist, put the phone away for an hour, open it                                                                    | The sign shows, the phone stays quick to the touch, and it is over in about 10 s      | `CATCH` (8 ms a frame) in `ui/real/game.gd`: more is sooner but less smooth |
| 9   | Thumbs                       | Walk, strike, aim a skill and dash with two thumbs at once; tap fast                                                                   | The stick never sticks; no tap counts twice or is lost                                | `ui/touch/`, and `SOON` in `ui/real/game.gd`                                |
| 10  | Heat and battery             | Twenty minutes of play, then numbers 5 again                                                                                           | Warm, not hot; as fast as at the start                                                | A limit of 30 frames a second in town                                       |

## What to ask the owner while they hold it

1. Is the walking stick where the thumb wants it, open and folded?
2. Are the people in town the right size?
3. Can every text be read at arm's length? If not: is the larger text size in the settings enough?
4. Does anything feel later or heavier than in today's game?

## Write down

The phone and its Android version, open or folded, the graphics setting, the commit, and each number as it was
read, also the bad ones.
