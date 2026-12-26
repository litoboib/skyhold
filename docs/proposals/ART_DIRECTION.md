# Skyhold — 3D Art Direction & Scalable Asset Pipeline
Version 1.0 | Design proposal | Mobile PWA first | December 2026

## 1. Purpose and constraints
Build a distinctive, dark medieval fantasy island and dungeon RPG with a high tilted camera, readable combat, and a warm sense of home. Use Diablo 4 and Path of Exile 2 as broad aesthetic references, not as sources to copy characters, textures, or designs. Favor stylized realism: believable materials, slightly exaggerated silhouettes, restrained detail and strong lighting composition. All recommendations are proposed, not measured production limits.

Source: PROJECT_HANDOFF.md. Existing stack: plain JS/HTML/CSS, three.js r170 trimmed bundle, Kenney (CC0) and Quaternius (its own licence) art, `scripts/pack3d.mjs` generating base64 `js/assets3d.js`, `scripts/vendor3d.js` rebuilding THREE, `scripts/build.js` creating standalone HTML and `dist/app` PWA, `scripts/sw.js` service worker. GitHub Pages deploys from main. No server or runtime dependencies beyond bundled code. Existing adaptive quality and battery saver must be retained. Touch UI must fit 360×640. No gameplay or save changes are authorized by this guide. CHAMPION_DESIGN.md is a companion proposal, not an approved roster.

## 2. Visual language
- Island: windswept cliffs, weathered slate roofs, timber framing, stone foundations, salt-stained walls, muted grass, warm windows and lanterns. Progress from rough camp to fortified settlement through added construction and upkeep, not a wholesale style change.
- Dungeons: damp stone, ancient masonry, broken timber, ironwork, moss, sparse warm torches and cool ambient light. Each biome has one dominant architectural motif and one accent color. Goblin town is the existing first level; give it rough timber, scavenged masonry, crude banners and warm embers.
- Characters: realistic to slightly heroic proportions (roughly 7–8 heads tall for humans), strong shoulder/head/weapon silhouettes, muted cloth, worn metal. Armor progression adds layers and craftsmanship, not disproportionate bulk.
- Props: visible function first; exaggerate handles, doors, entrances and interactable outlines for the camera. No tiny decorative clutter unless it supports composition.
- Monsters: recognizable silhouettes and movement patterns; avoid relying on color alone to distinguish enemy types. Bosses have unique shapes and telegraphs.
- UI: aged metal, charcoal surfaces, warm parchment text, restrained brass edges. Keep text contrast and touch targets; don't bake text into textures.

### Palette (sRGB reference, not mandatory exact material values)
| Use | Hex |
|---|---|
| Charcoal | #22252A |
| Weathered stone | #77746D |
| Timber | #665041 |
| Moss | #536044 |
| Sea | #395661 |
| Fog | #77868C |
| Warm lantern | #E6A65D |
| Brass | #B69A60 |
| Friendly effect | #83C4A6 |
| Hostile warning | #D66A50 |
| Arcane | #819BCB |

Use saturation as hierarchy: subdued backgrounds, clear characters, highest contrast reserved for actionable threats and interaction cues. Color must be reinforced by shape, animation and icons.

## 3. Camera, scale and composition
Proposed starting calibration: 1 world unit = 1 meter; human height 1.75–1.9 m; doors 2.2–2.5 m high; modular wall bays 2 or 4 m; storeys approximately 3 m. Y up, feet at origin, local forward +Z as an authoring convention, verify against current figure code before adoption. glTF coordinate conversion must be validated with a known facing test. Keep existing camera controls; experiment with elevation 45–60 degrees and low perspective distortion (orthographic or narrow FOV, depending on current scene). Test on the actual 360×640 viewport. Roofs and tall walls must fade or hide when they obscure playable characters, without exposing unexplored dungeon rooms. Use distinct foreground silhouettes, open walkways, clear doorways and ground contact shadows. Never let decoration change gameplay collision without approval.

## 4. Scene kits
| Kit | Initial pieces | Reuse strategy |
|---|---|---|
| Island terrain | Cliff, shoreline, ground tile, slope, path | Modular seams, shared material |
| Settlement | Wall, corner, roof, door, window, chimney | Snap grid, interchangeable roof/wall |
| Vegetation | 3 trees, shrubs, grass clumps, rocks | Instancing, low LOD, seeded visual variation |
| Goblin dungeon | Floor, straight/corner wall, gate, stairs, bridge | Grid-aligned modules, fog compatible |
| Goblin props | Crate, barrel, sack, brazier, banner, bedroll | Shared atlas, instanced repeat pieces |
| Lodge | Bed, table, chair, shelf, fireplace, chest | Modular furniture, separate collision proxy |
| Monsters | Goblin melee, ranged, elite; existing enemy equivalents | Shared rig only if compatible |
| Champions | Existing role silhouettes and Mara prototype | Shared humanoid rig, modular equipment |

Prioritize upgrading one existing scene to a complete visual benchmark before creating many biomes. Additional crypt, flooded ruin, volcanic keep and forest concepts are future proposals, not new gameplay commitments.

## 5. Geometry budgets
Starting triangle targets per model (rendered triangles, not Blender faces); validate on real devices, including simultaneous combat and shadows. LOD0 is close view, LOD1 default distant view, LOD2 far view. Avoid extra LODs for tiny props when their switching cost exceeds savings.
| Asset | LOD0 | LOD1 | LOD2 | Materials target |
|---|---:|---:|---:|---:|
| Champion | 6–10k | 3–5k | 1–2k | 1–2 |
| Common monster | 3–6k | 1.5–3k | 500–1200 | 1–2 |
| Boss | 12–20k | 6–10k | 2–4k | 2–3 |
| Building shell | 4–10k | 2–5k | 500–2000 | 1–2 |
| Modular wall/floor | 200–1200 | 100–600 | optional | 1 |
| Furniture | 300–1500 | 150–750 | optional | 1 |
| Tree | 800–2500 | 300–1000 | 100–300 | 1–2 |
| Small prop | 80–500 | optional | optional | 1 |

Use simplified topology, baked normal detail, opaque materials wherever possible, no invisible interior faces except modular boundaries, and no elaborate geometry below the camera's visible resolution. Avoid excessive alpha foliage overdraw. Keep skinned equipment minimal, reuse static attachments when appropriate. Count shadow passes separately in profiling.

## 6. Textures and materials
Use glTF metallic-roughness PBR, with base color in sRGB and normal/roughness/metalness/AO in linear space. Pack AO/Roughness/Metallic into RGB (glTF conventions). Avoid baking directional lighting into base color. Use normal maps only when they visibly improve the model at gameplay distance. Prefer shared material libraries and atlases to unique textures per prop.
| Type | Default | Upper bound for approved hero asset |
|---|---|---|
| Small prop | 128–256 px | 512 |
| Modular environment atlas | 512–1024 | 2048 |
| Champion/monster | 512–1024 | 2048 |
| VFX atlas | 256–512 | 1024 |
| Portrait (separate UI asset) | 256 | 512 |
Use mipmaps, adequate atlas padding, consistent texel density and power-of-two sizes when practical. Prefer WebP/PNG in baseline GLB if supported by current loader; evaluate KTX2/Basis Universal for GPU compression as a later pilot. ETC1S suits many color textures; UASTC may suit normal maps with careful QA. KTX2 requires loader/transcoder integration, capability checks, deployment of decoder assets and fallback; do not assume trimmed THREE supports it. A 1024² RGBA8 texture is about 4 MiB before mipmaps (~5.33 MiB with full chain), even if downloaded file is small. Monitor decoded and GPU memory separately.

## 7. Characters, rigging and animation
Use shared humanoid skeleton where anatomy permits; aim for 30–50 deforming bones and max four weights per vertex initially. Use neutral A/T pose agreed with current animation pipeline. Separate equipment attachment points (hand, offhand, back, head) from deformation. Name bones and clips consistently. Export in-place clips unless the existing movement system explicitly supports root motion. Game logic controls travel, hit timing and collisions; visual animation must not alter seeded outcomes.
Required first clips: idle, walk, run if used, basic attack, cast, hit reaction, death. Optional later: block, dodge, ranged attack, interaction, sit, work. For combat, use authored timing markers or a metadata table for visual contact, but never make animation completion decide rule outcomes. Start at 24–30 fps authoring and reduce redundant keyframes. Test loops, foot sliding, transitions, hand attachments and death cleanup. Mara is currently waiting for a rigged model; prototype on one model before bulk generation. LOD rigs must share compatible bone mappings or use a carefully tested simplified representation.

## 8. Lighting, weather and effects
Island: cool daylight, warm sunrise/sunset and lanterns, low-cost ambient/hemi light and a dominant directional light. Dungeons: cool low ambient and warm torch pools; use emissive geometry, baked vertex AO and inexpensive projected glows instead of many dynamic lights. Avoid pure black hiding exits. Keep existing fog of war and d3Mood behavior; profile overlay cost before replacing. Shadows: one main shadow light when enabled, modest map sizes (512 low, 1024 medium, 2048 high trial), tight frustum, static or infrequently updated where safe. Blob shadows on low tier. Avoid full-screen bloom/SSAO on low tier; use localized sprites. Effects: simple meshes, atlas particles, pooled objects, capped lifetimes; visual cues stay readable at 1x/2x/4x speed. Reduced-motion option should limit shake and flashes without hiding warnings. Weather and visual variation must not consume gameplay `rand()` calls.

## 9. Mobile performance targets (initial proposals)
| Metric | Low | Medium | High |
|---|---:|---:|---:|
| FPS goal (sustained) | 30 | 30–45 | 60 where feasible |
| Frame time goal | 33.3 ms | 22–33 ms | 16.7 ms |
| Visible triangles | 80k | 150k | 250k |
| Draw calls per main render | 60 | 100 | 150 |
| Estimated resident GPU textures | 48 MiB | 96 MiB | 160 MiB |
| Render pixel ratio cap | 1.0 | 1.25 | 1.5 |
| Dynamic shadow-casting lights | 0 | 1 | 1 |
These are profiling hypotheses, not device guarantees; adjust after measuring existing scenes. A draw call count alone is insufficient; account for shadow passes, transparency, shader complexity, CPU animation and texture uploads. Use renderer.info plus frame time samples (median/p95), heap trends, loading times and device thermal behavior. Keep interface resolution independent of 3D render scale. Adapt quality using sustained frame timings with hysteresis, not instantaneous FPS. Pause nonessential animation when document hidden or screen inactive; preserve correct gameplay timing. Test 10–20 minute sessions on older Android, midrange Android and iPhone Safari, plus desktop Chromium. Battery saver remains an override. Test context loss/restoration and memory pressure.

## 10. Delivery architecture: recommended dual build
Existing standalone HTML ~2.88 MB vs 2900 KB budget; assets3d.js ~1.55 MB vs 1650 KB budget (handoff figures, not measured here). These are internal budgets, not browser limits. Base64 expands binary roughly 33% before other overhead. Splitting files helps startup and caching but does not eliminate decoded memory. Keep standalone build as a compatible compact edition using embedded baseline assets; use external assets for the installable PWA. Optional art may be omitted from standalone only with explicit owner approval, documented fallback, and equal gameplay functionality. Alternatively keep full visual parity by raising standalone budget with approval. Never silently change output contract.

Proposed PWA layout (paths illustrative, actual repository naming to be reviewed):
```
dist/app/
  index.html
  assets/manifest.<hash>.json
  assets/core/<hash>.glb
  assets/town/<hash>.glb
  assets/dungeon-goblin/<hash>.glb
  assets/champions/<hash>.glb
  assets/portraits/<hash>.webp
  assets/decoders/  # only if needed and approved
```
Core contains current fallback figures and critical UI; pre-cache shell plus fallback assets. Load town and dungeon packs on demand or idle-prefetch based on navigation, never block simulation on art. Use a bounded concurrent queue (2–3 initial loads), progress UI and retries with backoff. Use same-origin relative URLs compatible with GitHub Pages subpaths. Lazy load by scene and quality tier. Deduplicate in-flight promises and loaded model resources. Cache immutable content-hashed URLs. Keep manifests and code version-compatible; service worker activation and cleanup must not strand open clients or remove active packs. Use explicit offline-ready indicator for downloaded optional packs; if missing offline show baseline art, not a blank scene. Handle failed loads, storage eviction, stale manifest, and partial updates. Cache Storage is best-effort, not permanent; never place game saves there. Keep localStorage save behavior untouched. Standalone must open via file:// without fetching assets; preserve current global A3D compatibility via an adapter or equivalent tested route.

### Proposed asset manifest entry
```json
{
  "schemaVersion": 1,
  "id": "env.goblin.crate_a",
  "kind": "prop",
  "pack": "dungeon-goblin",
  "lods": [{"level": 0, "url": "assets/dungeon-goblin/crate_a.abc123.glb", "bytes": 42000, "triangles": 380}],
  "fallbackId": "baseline.crate",
  "licenseId": "asset-license-001",
  "scaleMeters": 1,
  "bounds": [0.8, 0.8, 0.8]
}
```
Example values only. Use actual content hashes and measured sizes. Manifest is build output derived from source metadata. Stable asset IDs are distinct from file names; rules and saves must not depend on visual asset availability. Validate relative paths, unique IDs, missing references, cycles in fallbacks, budget totals and schema version. Use file hashes for cache invalidation, not save identifiers.

## 11. Runtime asset management
Introduce a view-layer asset provider, with embedded and external implementations behind the same API. Suggested operations: preload(pack), acquire(id, tier), release(handle), disposeUnused(), status(pack). Inspect actual loader and A3D interfaces first. Cache shared geometries/materials/textures, reference-count or use scoped ownership; dispose only when no active instance depends on them. Skinned instances need independent skeleton state, not accidental shared animation. Stop animation mixers, remove event listeners, cancel pending requests or discard late results on scene exit. Use InstancedMesh for repeated static props with identical geometry/material, group by spatial chunk and LOD to retain culling. Reuse particle and temporary objects; do not batch interactive or independently animated objects blindly. Avoid recreating scene assets on unrelated UI redraws. Keep platform/rules/view boundaries; no THREE imports in gameplay rules. Use visual-only randomness or stable asset variation without perturbing seeded gameplay.

## 12. Production workflow
1. Owner approves reference board and asset brief (role, dimensions, palette, budget, required views, provenance).
2. Generate concept or source licensed reference. Keep tool/model version and license record.
3. Create mesh (Blender or approved Meshy/Tripo output). Generated mesh is raw input, not game-ready.
4. Clean topology, remove floating geometry, fix normals, UV seams, scale, pivot and material slots; retopologize as necessary.
5. Bake PBR textures and simplify; atlas where useful. Rig and animate only where needed.
6. Create LODs and simple collision proxies; validate silhouette from game camera.
7. Export GLB (glTF 2.0), applied transforms, intended animation clips, no external references for baseline GLB. Verify material channels and orientation. Retain editable source separately.
8. Validate glTF, metadata, file sizes, triangle counts, bounds, texture sizes, clip names, license and fallback.
9. Preview in an existing scene on low/medium/high quality and actual phones. Compare screenshots; review lighting, clipping, fog and combat readability.
10. Approve, register ID, integrate in one controlled PR, run tests and record results. Never replace picture baselines unless visual change intended.

### Suggested source folder structure
Keep current `art/scenery`, `art/dungeon`, `art/props`, `art/monsters` and extend only as needed. Add `art/champions`, `art/materials`, `art/metadata`, `art/licenses` if approved. Separate raw/source files from optimized release GLBs. Large source archives belong in an approved release or external asset store with pinned checksums; keep a reproducible acquisition script and license inventory in git. Do not rewrite git history or delete old sources without owner approval. Generated bundles should follow current repository tracking conventions until reviewed.

### Naming
`<category>_<theme>_<object>_<variant>_lod<N>.glb` e.g. `prop_goblin_crate_a_lod0.glb`. IDs use stable dotted names. Clips: `idle`, `walk`, `attack_01`, `cast_01`, `hit`, `death`. Texture suffixes `_basecolor`, `_normal`, `_orm`, `_emissive`. Avoid spaces and mixed case; semantic version/source hash stored in metadata, content hash in delivery path. Use consistent modular dimensions and pivot positions.

## 13. AI asset prompt library
Use prompts as visual briefs; generation cannot guarantee topology, rigging, material channels, dimensions or license. Clean and verify every output. Do not request replicas of specific commercial game assets.

**Global style suffix:** grounded dark medieval fantasy, stylized realism, weathered handcrafted materials, muted colors, readable silhouette from elevated three-quarter camera, restrained ornament, neutral studio lighting, isolated object, no environment, no text, no logos, no baked cast shadow, game asset concept.

| Asset | Prompt subject and constraints |
|---|---|
| Mara (pending existing design review) | Human adventurer matching approved Mara references; practical layered travel clothing, clear hands and feet, neutral A-pose, front/back/side consistency; no integrated weapon or base; preserve existing identity |
| Warrior | Human frontline fighter, practical worn steel armor over dark cloth, restrained brass trim, strong broad silhouette, neutral A-pose, separate shield/sword |
| Cleric | Hoodless field healer, layered muted linen and leather, subtle sacred motifs, clear silhouette, neutral A-pose, separate staff |
| Goblin melee | Compact wiry creature, exaggerated ears and posture for top-down recognition, scavenged patchwork armor, neutral A-pose, separate weapon |
| Goblin ranged | Similar species, lean silhouette, distinct shoulder shape and quiver, separate bow, neutral A-pose |
| Town house | Coastal medieval timber-and-stone dwelling, slate roof, salt-weathered wood, modular walls and removable roof, no ground base |
| Dungeon wall | Two-meter modular worn stone wall bay, consistent straight ends, damp cracks and moss, no decorative protrusions across seams |
| Brazier | Compact iron basket on stone footing, worn metal, empty fuel bed; flame is separate VFX |
| Tree | Windswept coastal pine, distinct asymmetric silhouette, low-density grouped foliage, no ground disk |
| Crate | Rough plank storage crate, iron corner braces, readable broad details, closed, origin at base center |

Use front/side/back orthographic references for characters when tool allows, consistent lighting and neutral pose. Produce variants via material tint or small accessory swaps before generating new full meshes. Negative directions: no floating parts, no text, no pedestal, no extra limbs, no complex background, no glossy plastic, no fused accessories. Verify current provider terms yourself; current Meshy/Tripo pricing and licenses were not verified in this guide.

## 14. Automated validation and quality gates
Extend existing tests only after inspecting their conventions. Proposed checks: manifest schema and unique IDs; GLB parse/validation; texture dimensions and triangles; pack compressed size; missing license/fallback; relative URL resolution; standalone runs offline from disk; PWA cold install, offline fallback and version update; scene transitions and repeated disposal; no raw localization keys; 360×640 usability; pictures for intended visuals; frame/memory budgets; deterministic combat and old saves unchanged. Use `npm run lint`, `npm run types`, `npm run format:check`, related tests, full `npm test` before commit and `npm run test:dist` before PR. Run balance if rules or random order changed; art work should not change them. Validate on real devices; headless Chromium is not proof of mobile GPU performance.

### Asset acceptance checklist
- Approved visual brief and license/provenance recorded.
- Scale, orientation, pivot, bounds and collision separation correct.
- Geometry, material and texture budgets measured; exceptions approved.
- GLB opens and renders without missing files; LOD and animation validated.
- Readable at actual camera and minimum viewport; no clipping or fog leaks.
- Low quality and offline fallback tested; no gameplay dependency on art.
- Repeated scene enter/exit does not cause sustained resource growth.
- Existing saves and gameplay remain compatible; relevant tests pass.

## 15. Implementation phases and milestones
| Phase | Deliverable | Acceptance |
|---|---|---|
| 0 | Read-only inventory and baseline | Actual sizes, loader capabilities, scene profiles and current assets documented |
| 1 | Art benchmark | One goblin room and one town corner, approved visual style, measured performance |
| 2 | Dual asset delivery prototype | One external pack, embedded fallback, PWA and standalone tests passing |
| 3 | Lifecycle and quality | Shared caching, disposal, instancing and tier selection validated |
| 4 | Environment production | Modular goblin, island and lodge kits integrated in batches |
| 5 | Character production | Mara or existing humanoid pilot, compatible rig and clips, equipment attachments |
| 6 | Expanded assets | Monsters, portraits and approved champion designs; no new gameplay without approval |
| 7 | Portability | Document glTF import, units, rig naming, material mapping and stable IDs for Godot/Unity |

Phase 0 precedes architecture changes; phase 1 can use current embedded assets within budget; phase 2 requires approval of standalone parity strategy. No bulk asset purchase/generation until benchmark and delivery are validated. Suggested initial PWA transfer targets for discussion: core art 1–2 MB, first optional scene pack 1–3 MB, individual common GLBs 50–300 KB, hero GLBs 200–800 KB. Measure compressed transfer, install storage and GPU memory separately. These are proposed planning targets, not current limits.

## 16. Agent handoff (copy into Claude Code or Codex)
Read PROJECT_HANDOFF.md, CLAUDE.md, README.md, docs/PORTING.md, scripts/layers.js, this guide, scripts/pack3d.mjs, scripts/vendor3d.js, scripts/build.js, scripts/sw.js, relevant 3D modules, types/view3d.d.ts and tests/budget.test.js, tests/view3d.test.js, tests/pictures.test.js. Review the current branch before work; coordinate with the other agent. Start with a read-only asset and rendering audit. Inventory source assets and licenses, current loader and decoder support, build sizes, draw calls/triangles, memory and frame-time bottlenecks. Compare dual-delivery options including standalone parity, offline behavior and migration risk. Recommend one smallest viable pilot with acceptance criteria and rollback. Do not alter files, raise budgets, add dependencies, change saves, change combat or open PRs without approval. Preserve existing owner rules: permadeath, no save import/export, five-party cap, healing restrictions, starter equipment, full health/mana at battle start, seeded randomness and mobile touch support. Use existing text localization and architecture. Report in plain language, distinguishing measured results from estimates. After approval, work on a separate coordinated branch; owner controls merging.

## 17. Decisions requiring owner approval
- Final visual benchmark and palette; Mara appearance and approved roster.
- Standalone visual parity versus compact fallback edition, and any revised size budgets.
- Third-party asset generation tools, licenses, spending and source storage.
- Compression decoder additions or other new dependencies.
- Optional scene-pack offline behavior and storage targets.
- Actual platform performance thresholds after device profiling.

This guide does not include generated models, licensed reference images, measured benchmarks or source changes. The actual repository and live tool terms were not inspected; all numerical targets and architectural proposals require validation. Existing game behavior and saves should remain unchanged.
