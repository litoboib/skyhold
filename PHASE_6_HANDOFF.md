# Skyhold · Phase 6, first pass

This snapshot builds directly on the Phase 2 ZIP. The owner chose graphics, animation and audio as the next priority. Dungeon testing remains limited to Level 1, Goblin Town. Keep automatic recovery and permadeath. See PHASE_2_HANDOFF.md for setup and the earlier changes.

## What changed

- Occupied districts fly a red forked banner. A reclaimed district raises a blue star banner with a gold ripple and sparks. The shape and emblem distinguish ownership even without colour. The banner moves with the simulation clock and stays still when animations are off or reduced motion is requested. Both views share the canvas artwork in js/fx.js. The 3D view projects each standard onto the overlay at its plaza, without adding meshes. Unexplored districts stay hidden.
- Level 1 messages sit beside the map button, leaving the middle of the battle visible.
- js/audio.js synthesizes melee, ranged and heavy hits. The impact limit uses real time so 4× speed and area attacks stay manageable. Liberating each district plays layered bells. The final district uses the victory music alone. The master volume, effects volume and mute settings apply.
- No changes to damage, progression, drop rates or saves.

## Verification

Use npm run build, then TEST_DIST=1 node tests/run.js district.test.js and TEST_DIST=1 npm run test:level1 in a POSIX shell. The new tests compare canvas frames, simulate reduced motion and count Web Audio oscillator starts. They do not measure subjective loudness. The first visual checks used a 360 × 640 Chromium viewport. A useful next step is listening on phone speakers and headphones at 1× and 4× before tuning the mix.

Since merging into the main branch, the general test suite, soak and default balance command also stay on Level 1.
