# Review for Codex, 23 December 2026

Reviewed: `codex/landmarks` at faf5cb0 and `codex/portal-plan` at 3075cd6, against main at 8553781.
Nothing from either branch has been merged. Notes marked "owner" need the owner's decision.

## 1. codex/landmarks: retire it, do not merge

Main already has this work in a newer form (pull request 37, commit 8553781): Landmarks, the scenery
from e33b01f, a new layout, back lanes and a redrawn map. Every line your branch has and main lacks is
an older version of something reworked since. Your one own change (the `Math.max` overflow in
`tests/rules/townedge.test.js`) is on main too, written the same way.

- **Conflicts:** 12 files, not only `js/townwalk.js`: also nearby, square3d, square3dnight,
  square3dworks, stonebridge, stonebridgesolids, townsfolk, two pictures and two tests.
  In `js/townwalk.js` keep main's `twStop()`: one way to stop a walk for the buttons, Escape and
  the map, where yours sets the state inline. Do not resolve the rest: start from main.
- **Failing tests:** `pictures: town in 3D` (0.4%) and `pictures: town buildings in 3D` (0.5%). Your
  machine draws the "⌖" on the Places button with another font, which makes the bar taller. It is
  not a fault in the game. Do not commit pictures from your machine; Claude takes them.
- Lint, types, format, all rules tests, and the square, social, townedge, stonebridge, budget, night
  and packs tests pass. The full browser suite and the built file were not run on this branch.

## 2. Portal, Barracks and Guild master: go ahead, on a new branch

Make `codex/new-buildings` from the latest main. Models are not on GitHub yet, so they are unreviewed.

- **Portal:** replace the drawn ring in `js/square3dplaces.js` (`portal()`), at the same spot
  (`PORTAL` in `js/stonebridge.js`). Keep its glow, name, tap area and what it blocks.
  It is the dungeon portal on the Great Square, not the summoning portal at The Inn.
- **Barracks:** use it for the Barracks the player builds, on its own building lot (5.2 by 4.4), in
  place of the coloured house. The Town Hall stays the guards' post. No new place, no rule change.
  (Owner: confirm this is what the model is for.)
- **Guild master:** a keeper at the Explorers' Guild, done like the blacksmith (`KEEPERS` in
  `js/square3d.js`). Looks only. The guild stands near the edge of the drawn ground (58), so check he
  is inside it, reachable, and not in the doorway.
- **Do not add the treasury.** The owner said no.
- **Limits:** each file under 400 KB; buildings about 8,000 triangles, up to 14,000 if fewer bend
  them; figures 4,000 to 6,000. At most 100 draw calls: the square is at about 91 now and the market
  at 87, so each model should be one mesh with one picture.
- Grey shapes must still show where models are left out (the single file), and buildings need lit
  windows for the evening (`scripts/townwindows.mjs`).
- Do not move houses, stalls, lanes or carts. Two rules tests now fail if a lane is blocked or
  buildings stand in each other.
- Hand over the branch and pictures by day and night at 640x360 and 844x390. Do not merge.

## 3. RETURN_PORTALS.md: good; option A is the better one

The arithmetic holds (meals, rest days, pack weight, the crystal split). Option A is simpler and keeps
one champion's fate apart from another's tap. Settle these before any code:

1. **Crossing during a fight is missing.** As written, a champion can step out of a losing battle.
   Suggest: no crossing while in combat (the existing 8 calm seconds). (Owner)
2. **"Crossing first at the opening" can save someone a meal or a blow would have killed.** Suggest
   that hunger, wounds and death at the same moment come first, then crossing.
3. **Closing the game** must not decide anything: save each crossing at once, like a death.
4. **One straggler blocks every other trip for a week or more** if the slot stays reserved. (Owner)
5. **Defeat counts three dead** (`RAID.loseDead`) or everyone in the party. With some already home,
   count only those still out.
6. **Tax:** written against 281e988, before the tax went live. Main does not bill anyone who is away and
   asks again once they are home. A straggler also loses wages. Add both cases, and rest after them.
7. **Trips under way** when this goes live finish under the old rules, as you suggest. New rules must
   never make a saved town easier.

## 4. STARS_WITHOUT_SYNTHESIS.md: right idea, pace not ready

Counting safe returns fits the direction: no reward for death, fair to healers and scouts. But:

1. **The first star comes far too cheaply.** Today it needs level 20, 150 essence, 1,000 crystals and
   a 3% risk of death. Your table gives it after one trip. Measured on level 1 with the coming battle
   fix: a 1★ party wins 47.5% (1,000 battles), a party promoted from 1★ to 2★ wins 94% (100 battles), a
   summoned 2★ party 100% (60 battles). One safe week would nearly settle level 1. (Owner)
2. **The last stars come too late.** 525 game days is about 525 real hours with the game open. The short
   version (155 days) makes point 1 worse. Compare both with battles, not only on paper.
3. **The safest job can be repeated for every star.** Make later stars need harder or deeper trips.
4. **Removing the risk of failure and death makes the game easier,** so it is the owner's decision, as is
   the crystal price and what happens to essence already saved.
5. Your note on the tax is out of date: on main nobody is dissolved after jail. They are released
   and work off the debt.

Suggest A for stars, with one idea from B: two different jobs for the first star, not one.
Neither proposal is approved for building.
