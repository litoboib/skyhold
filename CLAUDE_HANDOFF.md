# Skyhold | Stonebridge handoff

This is a cumulative source patch against public litoboib/skyhold main at 3d354b6fbc4ff7d8117af327d123499086ad46f7 (PR 46). No commit, push or PR was made. It contains all 35 source and test changes in this pass. No earlier patch is required on that commit.

## Apply

Read the repository’s AGENTS.md and CLAUDE.md. Keep any independent work safe. In a clean checkout of the base, extract the compact ZIP and run the following with the patch path adjusted as needed.

```sh
git apply --check Stonebridge.patch
git apply Stonebridge.patch
npm ci
STONEBRIDGE=1 npm run build
```

Use dist/stonebridge.html for a standalone town with models. The ordinary dist/skyhold.html uses placeholder buildings. The separate playable ZIP already contains the standalone edition as Skyhold.html. Keep existing saves and browser origins separate when trying a local copy. There are no save migrations. If the branch has moved and the patch check fails, apply to a clean copy of the named base first and merge those changes with newer work. Preserve user edits.

## Changes

- Seven roads now meet closed, named gates. Stone walls, battlements, towers, banners, barred doors, lanterns, a belfry, a hoist and mill sails share a procedural texture. Occluding sections fade independently. The open walking district has radius 58 with a one-unit body margin. The larger planned radius 88 is still for the grey box. Movement and route checks enforce the boundary in both directions. An approach prompt leads you on foot to the Explorers’ Guild. Planned trips, the portal and scripted opening remain available.
- Normal streets have no roaming monster system. Dungeon breaks are separate defense battles. Monsters can no longer walk through the wall. At the central doors an individual attacker must remain unopposed for six seconds. Engaging or restraining it cancels its progress. The shared warning tracks the closest breach in 2D and 3D. Existing consequences for losses, an unguarded town and saved breaches remain. The six seconds use BREAK.atGate and can be tuned after playtesting.
- The ring road now follows surveyed bends. There are 17 side lanes and six differently surfaced yards. Short shared-wall rows, offset facades, narrow approaches, an orchard, a sheltered garden, a workshop and mill yards replace several regular arcs. The square’s trees, seats, stalls, market path and NPC stops were adjusted. The underlying seven roads and town footprint remain. The map now covers the whole playable town.
- Point 5 adds darker foundations, terrain-following contact shadows, cooler street light, warmer windows and doorways, torch flicker respecting animation settings, layered drifting mist, grass, slate, planks and dark iron controls with brass accents. Window warmth is a street-view effect. Interiors were not rebuilt. Several lamps on the raised terrace and floating placements over the future College were corrected.
- Author buildings in tools/greybox/index.html and dressing in js/stonebridgedress.js. Shared roads, courts and sections are in js/stonebridge.js. Regenerate js/stonebridgeplaces.js and js/stonebridgesolids.js with node scripts/stonebridgedata.mjs after placement changes. Coordinate fixes belong in the generator. Keep the ramparts and shared movement boundary aligned when adding future districts.

## Godot preparation

Stonebridge-layout.json is an engine-neutral placement reference. Regenerate with node --no-warnings scripts/stonebridgelayout.mjs > Stonebridge-layout.json. It includes 322 instances, 28 model references, roads, courtyards, stairs, gates, wall sections, carts, lots, and destinations. The files under assets/packs in the base repo supply the GLBs. The JSON includes axis and matrix instructions. Test Meshopt support in the target importer. Reuse the meshes and layout, then recreate procedural wall details, terrain, physics, navigation, effects, UI and logic in Godot. No engine port is included.

## Verification and next work

47 focused rules passed covering Stonebridge, the perimeter, battles and defense. Browser checks passed for the gate prompt and Guild route, camera following, party paths, the portal walk, the market, residents, the Grand Stair and a 3D dungeon break. The town benchmark measured 83 draw calls against a limit of 90. The build, lint, type and formatting checks ran successfully. The compact patch was checked and reapplied to base files and compared byte for byte. Tests stayed in town and Level 1. The full suite and physical phone performance remain unchecked.

Review and refresh the three town screenshot references for the intentionally changed layout and styling. The compact patch excludes image baselines and unchanged model files. Use UPDATE_PICTURES=1 with only the three town cases in tests/pictures.test.js, then inspect the results. Keep Phase 3 paused. Preserve permadeath, automatic recovery only, no healing in combat, pack food before leaving, and monster drops limited to mana crystals and gear. Next check diagonal gate visibility including Mill Gate, the difficulty of defending the six-second breach, and reachability on a landscape phone. Then prototype one district in Godot before investing further in renderer-specific polish.
