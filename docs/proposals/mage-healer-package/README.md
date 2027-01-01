# Stonebridge | Mage and healer paths

**Normal mode · Design handoff 0.3 · 1 January 2027 · Up to three heroes**

This package covers the six paths currently selected for playtesting. Stonebridge is the town. The game title remains open. Values are provisional. No game saves, live abilities or combat scripts have changed.

## Start here

Open **Stonebridge-Mage-and-Healer-Guide.pdf** and select a portrait. Page 2 covers the starter skills and the progression to level 40. Pages 3–8 show the path kits. Pages 9–10 pair the opener art with each follow-up. Page 11 shows six builds. Page 12 covers dodging, automatic play and targeting.

Open **Stonebridge-Planner.html** in a browser after extracting the ZIP. It works offline. Choose a level and path, then change the primary and three flexible skills. A selected ability swaps places if it already occupies another flexible slot. Each sample sets level 40 and picks a mastery. Changing the level or path restores defaults. Reloading clears all changes.

In Chains, the first press simulates a successful trigger. The second press spends the opportunity. The preview tests the 2.5-second window and the icon change in isolation. It assumes any required target, mark or bloom stays eligible for the test. Combat still needs to validate those conditions.

## Current choices

| Path | Main decision | First chain to try |
| --- | --- | --- |
| Hellbinder | Hold a pact for more echoes or break it for burst damage. | Foreclose → Call the Debt |
| Veilweaver · Veyra | Lay the ribbon through a pack, then change the return angle. | Draw the Veil → Backstitch |
| Storm Thief · Garran Rusk | Spread lightning or focus the visible mark. | False Name → Final Sentence |
| Briarsage | Keep blooms for Seedburst or finish the remaining healing now. | Briar Snare → Early Harvest |
| Sun Cantor | Predict the impact so damage breaks a short ward. | Mercy Verse → Toll of Dawn |
| Red Doctor · Lucan Vey | Trade future healing from a marked target for an urgent rescue. | Open Vein → Transfusion |

For a healer comparison, use the same three-hero encounter with one predictable volley, an interruptible cast and a period when the boss cannot be hit. Try pre-seeding with Briarsage, timing Mercy Verse with Sun Cantor and equipping Last Dose on Red Doctor. Record the lowest party HP, wasted healing, damage dealt and any rescue delayed by a chain prompt.

## Scope of the revision

- Keep the earlier Mender progression file intact. The three healers specialize at 15, add a primary at 18, improve their passive at 20, add flexible choices at 22 and 26, evolve the finisher at 30 and choose one mastery at 40. The shared rules and healer data retain their individual revision numbers.
- Use this Mage roster for the new prototype. Keep older experiments and saves separate. The Veilweaver uses Mist, ash and thread. The Storm Thief uses chaos lightning.
- The existing dash is a movement control. Only the appearance changes. Use embers for Hellbinder, dissolution into Mist for Veyra and a bolt of lightning for Garran. Keep all timing, distance, animation locks, collision and protection rules. Add no dash damage, mark, skill, icon, charge or reset.
- Proposed replacements for former movement spells are Slow Glass at Mage level 3, Iron Gate at Hellbinder level 22, Borrowed Time on Veyra’s third default button and Ball Lightning on Garran’s. Preserve old IDs in legacy saves. Offer a choice before replacing any saved selection.
- Keep the chain feature off in combat by default. For tests, start with one follow-up per path. Treat all six additional Mage follow-ups as alternatives. All six builds work without a second tap. A chain uses its opener’s button. No essential rescue needs a chain.

## Files for Claude

| File | Use |
| --- | --- |
| data/rules.json | Shared leveling, slots, party size, targeting and automation |
| data/mage.json and data/mender.json | Starter buttons, nine skills per path, passive ranks, two masteries, two sample builds and runtime notes |
| data/chains.json | All 12 follow-ups and their activation rules. Use this file for detailed eligibility. Each family’s chain_preview is a short summary of its first option only. |
| data/dash.json | Visual direction for the existing movement controller |
| data/icons.json | Map each action or follow-up ID to both transparent PNG exports. No UI frames, passive icons or starter icons. |
| icons/1024 and icons/256 | 54 path actions plus 12 follow-ups at each size. The 1024 px exports scale artwork cut from generated sheets. The 256 px set is for mobile review. |
| planner | Source for the standalone preview, including six reference portraits |
| checks | Node.js checks for skills, examples, timing, art IDs and healing arithmetic |

### Integration order

1. Compare the project’s Guardian schema, save loader, combat scheduler and skills tab with the proposal. Import by stable ID. Store level, family, path, ordered equipped actions and chosen mastery. Keep earlier builds recoverable. Discard temporary marks and prompts at encounter end.
2. At level 15 replace slots 1–5. At 30 run the starter finisher once and add the evolution. Count primary hits once per attack cycle. Keep required skills active and restore mastery effects when their dependencies return.
3. Test each path on auto with the previews off. Then test the first chain for each path with a manual second press. Validate the original cast and target before applying anything. Keep the original cooldown. Restore the opener icon on timeout or invalidation.
4. Import the action art as RGBA. Check circular masks on a phone, including selected and cooldown states. Retain the game’s existing borders, touch targets and timing indicators. Dash effects are art direction only. In-engine VFX still need to be made.
5. The numeric fields and text describe a prototype. Translate effects into the game’s own handlers, then test hit volumes, timing, enemy counts and balance. The planner uses a simulated trigger. Its temporary UI state must stay out of saves.

### Checks

From the extracted folder, run these commands with Node 18 or newer. No packages are required. Rebuild the planner after changing icons or data.

```sh
node planner/build.cjs
node checks/verify.cjs
node checks/mender.cjs
```

The checks exercise 240 level states, 2,556 slot permutations, 12 example builds, all 12 follow-up prompts and 132 PNG files. The interface tests use a simulated document and clock. The controls still need a device and engine test.

### Combat cases to verify in the client

| Case | Expected result |
| --- | --- |
| Hellbinder snaps two links, then three | Only three or more opens the optional follow-up. Taking it never starts a fresh pact. |
| Veyra casts Last Bloom, then Draw the Veil | A foe hit by both rose pulses and the ribbon triggers one Crumble without a second tap. The ash spray adds no count. |
| Garran faces one boss | All four bolts hit, even without pinning. Against a group, pinning locks only the remaining bolts. |
| Briarsage at level 20 and 100 AP | After two of four equal bloom ticks, Early Harvest pays the remaining 25 HP once. Dormant buds remain. |
| Sun Cantor loses a ward | Expiry or replacement produces no blast. Breaking a Mercy Verse ward with damage gives the blast and can offer the optional wave. |
| Red Doctor at level 20 and 100 AP | Removing 80 enemy HP heals 24. Removing 540 in a single burst heals 60. Barrier damage and overkill earn zero. |
| Red Doctor with a live mark | Only the third bonus heal offers Transfusion. A dead or expired mark closes the prompt even if 2.5 seconds have yet to pass. |
| All three Mage dashes | A short dash into a wall ends at the same legal position and time as the ordinary dash. No impact damage, extra invulnerability or attack credit. |

