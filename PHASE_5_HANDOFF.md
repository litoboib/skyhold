# Skyhold · Living town and NPC interactions

This Phase 5 snapshot builds on the Phase 6 graphics and sound pass. Keep the project local, preserve automatic recovery and permadeath, and limit dungeon testing to Level 1. See PHASE_2_HANDOFF.md for setup.

Open Town in walking mode. Tap another champion, then Chat. The same options are available inside buildings when controlling a champion. Ask about plans, check their mood and relationship, share food, or say goodbye. Selecting a person pauses their walk. They resume when dismissed.

Street wanderers alternate ordinary walks with visits to the guardhouse at dawn, summoning chamber by day and lodge at dusk and night, using local time. Workers and sentries have their own dialogue. The visits are visual and do not reassign jobs.

Sharing costs two food and gives the recipient up to five happiness and the pair up to two relationship points. The optional champion field mealDay records the local calendar date as YYYYMMDD. It prevents repeat meals for the same recipient across rooms, players and reloads within one island. Older saves need no migration.

The shared conversation code lives in js/interior.js. Street movement and controls are in js/townwalk.js. Run npm run build, then TEST_DIST=1 node tests/run.js social.test.js and TEST_DIST=1 npm run test:level1. The phone test uses the street interface and calls the shared handler for a duplicate indoor attempt. It does not walk through every building or simulate a full day.

## Follow-up on the updated tank model build

Street wanderers now reconsider their route when the local day phase changes, waiting until goodbye if they are talking. Patrol guards have their own dialogue and loop between the guardhouse, market well and Wildgate. Their spawn uses a single walkable coordinate pair. The social suite now also simulates dawn, daytime, dusk, night and the next dawn, plus a separate midnight food check. It does not simulate every hour of the economy. No change to combat, save fields or art packs.

## Champion memories and personalities

Use Town in walking mode, tap another champion, then Chat. After an event, Memories cycles through that champion's recollections. Their Social tab lists them newest first. Both participants remember a shared meal. Ten personalities have different greetings and favourite daytime walking spots. Grief, a request to join, or a recent shared event can take precedence over a normal greeting.

Optional Champion fields are memories (at most six event records) and missedRuns (one to three). Older saves start without a history. The game records events going forward. Repeated events of the same kind with the same companion replace the older entry. Each new dungeon result replaces the last result and clears requests to join. Chronological memories can eventually fall off the list. They contain facts only and cannot restore a character.

After three missed dungeon runs while available, a reserve asks to join. Guards, workers, chefs, expedition members and fearful champions do not accrue missed runs while unavailable. Returning to a run resets the count. This adds no stat penalty. Existing bond, rescue and grief mechanics determine the events. Combat balance and automatic recovery rules are unchanged.

Focused checks are tests/memories.test.js, tests/social.test.js, tests/recovery.test.js and npm run test:level1. Keep dungeon checks on Level 1 only. The single-file preview uses fallback models. Build the installable app with npm run build to include the separate tank pack.
