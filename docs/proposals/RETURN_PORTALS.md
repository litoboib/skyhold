# Return portals and the cost of missing one

**Suggestion for owner review only.** No implementation is authorized here. All options, numbers used for illustration, interface wording and implementation steps below are suggestions unless identified as existing rules.

## What the owner has settled

[Design direction, sections 7, 8 and 20](https://github.com/litoboib/skyhold/blob/60ec5a2416b82124cdd9f7c86c2ecc1c9960537e/docs/proposals/DESIGN_DIRECTION.md) takes precedence over the older Mist and story drafts. Up to three champions leave through the Explorers’ Guild. After seven game days a portal opens at the entrance of each level for 24 game hours. Openings repeat every seven days. Each champion must reach the portal physically. Anyone who misses it stays in the Mist. There is no food there. The 30-day expedition cooldown remains. Time advances only during play.

The historical party of thirty was exceptional. The earlier story's permanent door keeper is no longer established lore. No option requires a sacrifice, a particular ending or a death to open a gate.

## Recommendation — let each champion cross on arrival

**Suggestion A.** Use one expedition clock shared by the party. Measure it from departure, even when the party changes region. Open for hours 168 through just before 192, then 336 through just before 360. The gap from closing to reopening is 144 hours. Use the same window at every entrance. Mark the level entrance on the map from the start. Today the landing is random, so choose a fixed, reachable entrance for the level 1 trial and verify a path from every landing. Do not restart it when a champion changes level or rejoins the field view.

Suggest a simple Guild packing message for a party of three.

> First opening in 7 days. Pack 24 meals to cover the window, or 45 to cover the next one too.

Give each champion a visible ration allocation. Suggest eight meals each by default, with a warning and the option to change it. Let nearby companions hand over supplies before crossing. Each crosser takes only what they carry, including unused rations. A straggler keeps their own supplies, location and injuries. Start each returner's 30 days of rest at their actual crossing. Display who is still out and their next opening. If someone is already at the gate when it opens, offer a visible crossing choice. In unattended play, suggest crossing on arrival or when the gate opens, whichever is later. This keeps waiting and sharing a choice and makes a distant champion’s fate independent of a teammate’s button press.

**Worked example.** Count hours from departure. Both worked examples assume no accelerated sleep, so expedition and town clocks run at the same speed. A returns at hour 170 and B at 181. Their rest ends at hours 890 and 901. C arrives at 192 exactly, misses the first window and returns at 336 if still alive. C rests until 1056. A and B cannot collect C’s pack. With today's meal times, A eats seven meals, B eight and C fourteen. An initial split of 8, 8 and 15 covers that route with two meals unused. Eight each would strand C without food. Choosing 15 each protects against any of the three being left behind.

**Tradeoff.** This needs personal ownership of the currently shared cargo and settlement of a partial return. The player can read the consequences before stepping through. A closed party report must never mean that everyone made it.

## Alternative — wait at the gate for a group crossing

**Suggestion B.** Keep the same seven-day clock and 24-hour windows. Keep a shared pack while the group is together. Champions reaching the gate wait there, exposed to ordinary dangers. Suggest offering “Leave together” once everyone arrives, or “Leave those still away” to send only those present. For unattended play, suggest releasing those present one hour before close, then crossing later arrivals immediately while open. Show the policy before departure. Nobody crosses from elsewhere.

When companions separate, assign each a share of what remains before they part. From then on, only people standing together can share. A distant champion cannot inherit supplies from the gate. Keep rest at 30 days from each actual crossing. People who cross together become eligible together.

**Worked example.** With the same arrivals, A and B wait until hour 191 and return together. Both eat at hour 180, bringing their total to 16 meals. They can set out again at hour 911. C still needs 14 meals to reach hour 336. If all three stick together and reach the gate at 191, 24 meals cover the group. Waiting costs A an extra meal and 21 hours of exposure compared with A crossing at 170. This option suits players who prefer one group decision but makes waiting a real hazard. I suggest A because it requires fewer automatic decisions at the deadline.

## Suggested food and travel checks

On main at `281e988`, each champion needs one meal at hour 12 and every 24 hours thereafter. Seven meals cover hours 12–156, the eighth comes due at 180, the fifteenth at 348. Current hunger drains three points per game hour after a missed meal. Starting at 100, missing the eighth meal and every meal thereafter gives about 33 hours 20 minutes before starvation, nowhere near hour 336. The suggestion is to show that risk without changing hunger or granting healing.

With three champions the existing unframed capacity is 86 weight. Assuming equipment and supplies besides food weigh 36, carrying 24 meals leaves 26 for loot. Carrying 45 leaves 5. That second load weighs 81, above the heavy threshold of 64.5. It fits, but the extra fatigue may slow the journey. Retain the current weight calculation and display a warning if the proposed load exceeds capacity. Suggest a packing control that can go beyond the current seven-day cap.

At hour 160, a route taking 18 game hours plus a suggested six-hour safety margin projects arrival at 184. An eight-hour detour consumes the remaining margin to closing and risks a miss at 192. Suggest using walkable distance and the slowest traveller, recalculating after delays. Warn before a sleep or detour would consume the remaining time. Route home through normal movement. No teleport if the route is blocked.

## Two details to resolve before a trial

**Suggested clock rule.** Use expedition time for openings and food, and town time for rest. Today an uninterrupted eight-hour camp passes in two town hours at four times speed. With one such camp and no other acceleration, a crossing at expedition hour 170 happens at town hour 164. Rest ends at town hour 884. Show the next opening on the expedition clock and the next eligible departure on the town calendar.

**Suggested handling of crystals.** Keep the existing split. Record what physically comes back at each crossing, then settle the recovered crystals and contract once when the last traveller is accounted for. For example, if A brings 600 crystals, B brings 300 and C eventually returns empty-handed, the existing `tripPay` gives each 100. Of the 600 remaining, 300 go to the town and 300 to the summoning portal. Paying A and B first would give them 150 each and leave C with nothing. Waiting preserves equal shares, but delays spendable income. Ask the owner how to handle a returner who dies in town before settlement. Keep the summoning portal separate from the entrances in the Mist.

## Suggested implementation map for a later approved change

| Area on main | Suggested change and verification |
|---|---|
| `js/dungeons.js`, `js/mist.js`, `js/map.js`, `js/pack.js` | Separate window cadence, opening length and packed days. Replace the seven-day ceiling and automatic-return text. Show load, expected meals and a second-window warning at Guild departure. |
| `js/raidfight.js`, `js/raid.js`, `js/delve.js` | Replace the duration win at raidfight.js line 921 with an entrance overlap check per living champion. Remove returners from targeting, meals and field movement. Keep the expedition active while anyone is out. Verify existing defeat logic cannot end a surviving straggler's journey. |
| `js/tripmind.js`, `js/camping.js`, `js/trip.js`, `js/clock.js` | Use the same expedition time as hunger, including accelerated sleep. Split steps at opening, crossing, meals and closing. Direct unattended champions to walk back in time. Check both camping cutoffs and the watchtower warning after day seven. Keep field and background simulation aligned. Pause freezes progress. A reload or clock jump cannot create an extra crossing. |
| `js/trip.js`, `js/contracts.js`, `js/tripview.js`, `js/wear.js` | Separate personal return from final group settlement. Apply wear only while away, including after day seven. Deposit each pack once. Call `tripPay` in `js/money.js` once. Count one successful expedition in `S.tripsHome` even if crossings span several windows. Keep actual elapsed days beyond day seven and display individual rest deadlines. |
| `js/mistrecovery.js`, `js/savecheck.js`, `types/save.d.ts` | Subject to separate save approval, persist each traveller's state, cargo, clock and settlement together. Suggest letting old trips finish under their original rules so a seven-day pack is never silently converted. |
| `js/text.js`, `tests/trip.test.js`, `tests/mist.test.js`, `tests/pack.test.js` | Replace countdown-to-home wording with opening and closing times. Use level 1 fixtures for exact boundaries, an unreachable gate, a split crossing, reload before and after crystal payout, a late contract reward, partial starvation, sleep, pause and both landscape sizes. |

**Suggested decisions to request before coding.** Confirm the expedition clock versus the town clock during accelerated sleep, the split of shared cargo, the order when a meal and a crossing coincide, and whether an unresolved trip occupies the only expedition slot. Suggest crossing first for a living champion already in range at opening, closing first at the end boundary, and reserving the slot until the last traveller is accounted for. No change to cooldown duration, mortality or save behavior is proposed for immediate use.
