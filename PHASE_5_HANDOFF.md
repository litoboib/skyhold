# Skyhold · Living town and NPC interactions

This Phase 5 snapshot builds on the Phase 6 graphics and sound pass. Keep the project local, preserve automatic recovery and permadeath, and limit dungeon testing to Level 1. See PHASE_2_HANDOFF.md for setup.

Open Town in walking mode. Tap another champion, then Chat. The same options are available inside buildings when controlling a champion. Ask about plans, check their mood and relationship, share food, or say goodbye. Selecting a person pauses their walk. They resume when dismissed.

Street wanderers alternate ordinary walks with visits to the guardhouse at dawn, summoning chamber by day and lodge at dusk and night, using local time. Workers and sentries have their own dialogue. The visits are visual and do not reassign jobs.

Sharing costs two food and gives the recipient up to five happiness and the pair up to two relationship points. The optional champion field mealDay records the local calendar date as YYYYMMDD. It prevents repeat meals for the same recipient across rooms, players and reloads within one island. Older saves need no migration.

The shared conversation code lives in js/interior.js. Street movement and controls are in js/townwalk.js. Run npm run build, then TEST_DIST=1 node tests/run.js social.test.js and TEST_DIST=1 npm run test:level1. The phone test uses the street interface and calls the shared handler for a duplicate indoor attempt. It does not walk through every building or simulate a full day.
