# Skyhold | Living Hold handoff

This is a local continuation of the Memories build. The historical deployment and branch notes in PROJECT_HANDOFF.md describe an earlier version. This update has not been pushed or deployed. Keep all dungeon playtests and simulations on Goblin Town, Level 1. Preserve permanent deaths and automatic save recovery only.

## Where to play

Open the built Skyhold-Living-Hold.html in a browser. The Journal replaces the lobby badge after summoning. The notice board, well and stalls also lead there in walk mode. A new file path, browser profile or web origin can have a different save. Keep the previous game and use the same browser and hosting origin for continuity.

The app archive contains a website. Serve its extracted contents at the same HTTPS origin as the previous app for an update. It includes the separate Meshy tank. The single HTML uses a standard rig for tanks. No network service is needed to play the standalone build.

## Changes

- The Gazette records the latest 50 reports and features a rotating visitor. Choose a champion in Quests, accept a promise and return for the reward. Grief, time on the bench and rescues can change a request. Trust and reputation affect the Journal and conversation. Each resident currently has one personal promise.
- Bonds adds courtship, marriage, jealousy, tournaments (on hold: `TOURNAMENT` in js/economy.js) and reconciliation. Hourly activity uses the existing town clock. Workers earn 30 crystals at noon and 30 at 5 pm, spend them on a bed at the Budget Inn (meals included) and buy furniture. New furniture enters shared storage for placement in Build mode. Housing still uses the inn and existing rooms.
- Market sells any amount of food, wood, stone and herbs at a price that falls with each sale and comes back over days (js/market.js). Square projects add visible details near the well. A festival costs six food. Heroes shows funerals, remembered deeds and recovered heirlooms. Holding a service leaves candles in the square for ten minutes. Gear recovery still uses the original chance.
- Captains and bosses lock their strike area for 1.25 seconds. Select a champion and tap Dodge, or leave selection empty for an endangered champion. The dodge needs a clear path and has a four-second cooldown. Archers back away and melee groups approach from different angles.
- Two champions hitting the same target within 0.8 seconds can link if one is a tank or their bond is at least 30. The second hit gains 25% damage with a five-second cooldown per enemy. Surviving below 20% health leaves a ten-minute movement penalty. Quests includes treatment for two herbs. A weapon gains a title after five victories or its first victory at legendary grade. Its history records victories and bearers.
- Existing rigs now carry class fittings, armor and weapons. Attack styles layer motion over the existing clips. Tap a chair, bed, table or workstation in a 3D room to try a pose. Walk away to resume movement. Eating and working at furniture are visual actions. Shared meals and production still use their own gameplay rules.
- Weather, lighting and window glow build on the existing cycle. The square has wet or snowy ground effects, garden foliage, water, festival flags and memorial candles. Steps vary by ground and weather. Birds, crickets and chatter use synthesized sound effects controlled by the existing sound settings.
- Art compression in scripts/build.js checks a lossless dictionary expansion. Keep js/assets3d.js as generated. The browser uses no external decoder.

## Code and checks

Town rules live in js/hold.js, the modal in js/journal.js and gear meshes in js/regalia.js. Save fields are optional in types/save.d.ts and checked in js/savecheck.js. The output is generated from source with Node, npm ci and npm run build. Install the matching Playwright Chromium for browser checks.

    npm run types
    npm run lint
    npm run format:check
    npm run build
    TEST_DIST=1 TEST_JOBS=2 node tests/run.js hold.test.js memories.test.js social.test.js tactics.test.js district.test.js recovery.test.js modules.test.js
    TEST_DIST=1 npm run test:level1
    TEST_DIST=1 node tests/run.js budget.test.js
    node scripts/balance.js 20 1:1 1:2

The test fixtures create isolated saves. Avoid the unfiltered suite while the Level 1 limit applies. Phone checks used Chromium emulation. Run a physical-device check before release. The new class details reuse the existing base bodies. Custom rigs use their own armor, and procedural limb poses are designed for the standard rigs. Market decorations use projected artwork. They do not add collision or new buildings. No voice recordings or new character asset packs were added.
