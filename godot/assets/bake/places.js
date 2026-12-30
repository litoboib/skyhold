// Where each model, picture and list of the Godot game belongs: the ONE table that says so. bake.js sorts by it
// into godot/assets/made/ and stops at a name that is not here.
//
// The rule: what would be seen in another town too goes in shared/, the rest in its town. A name is that of the
// file in assets/packs/ or of what the bake makes itself; "town-" and "town-npc-" are left out of the new name.
// To move a thing, move its name here and run the bake: the game looks in the town's folders, then in shared/.
const fs = require('fs'),
  path = require('path');

const TOWN = ['buildings', 'characters', 'props'],
  SHARED = ['champions', 'monsters', 'gear', 'props'];

const PLACES = {
  // (the usual bodies, "q-...": champions without a model of their own, and townspeople)
  'shared/champions': [
    'battlemage.glb',
    'battlemage-petite.glb',
    'healer-meshy.glb',
    'tank-meshy.glb',
    'q-female-peasant.glb',
    'q-male-peasant.glb',
    'rigs.json',
  ],
  'shared/monsters': [
    'feminine.glb',
    'goblin.glb',
    'goblin-archer.glb',
    'goblin-bow.glb',
    'goblin-cleaver.glb',
    'goblin-dagger.glb',
    'goblin-horn.glb',
    'goblin-knight.glb',
    'goblin-powder.glb',
    'goblin-shaman.glb',
    'goblin-shield.glb',
    'goblin-sword.glb',
    'goblin-warchief.glb',
    'granary-troll.glb',
    'large.glb',
    'medium.glb',
    'q-imp.glb',
    'q-puglin.glb',
    'skin-*.png',
    'beasts.json',
    'looks.json',
  ],
  // (what is held in the hand)
  'shared/gear': ['held.glb'],
  // (goblin-...: what stands in a town the goblins hold; kit: walls, roofs and furniture that battles are built of; pieces and shell: the rooms')
  'shared/props': [
    'kit.glb',
    'pieces.glb',
    'shell.glb',
    'goblin-banner.glb',
    'goblin-barricade.glb',
    'goblin-campfire.glb',
    'goblin-drum.glb',
    'goblin-greatbanner.glb',
    'goblin-lookout.glb',
    'harvest-cart.glb',
    'warning-line.glb',
    'puddle-planks.glb',
    'goblin-loot.glb',
    'goblin-ruin.glb',
    'goblin-tent.glb',
    'goblin-throne.glb',
    // (the goblin town's and its road's: scenes/scenery/zones.gd)
    'bramble.glb',
    'broken-wall.glb',
    'burnt-tree.glb',
    'cart-wheel.glb',
    'dry-grass.glb',
    'fallen-log.glb',
    'fern.glb',
    'haystack.glb',
    'leaf-pile.glb',
    'loose-stones.glb',
    'root-mushrooms.glb',
    'rubble-heap.glb',
    'ruined-farmhouse.glb',
    'scarecrow.glb',
    'signpost.glb',
    'standing-crops.glb',
    'thorn-bush.glb',
    'trampled-grass.glb',
    'tree-stump.glb',
    'wayside-grave.glb',
    'wayside-shrine.glb',
    'wild-hedge.glb',
    'rooms.json',
    'cobblestone.png',
    'cobblestoneAlternative.png',
    'planks.png',
    'roof-grey.png',
    'town-barrel.glb',
    'town-baskets.glb',
    'town-bench.glb',
    'town-broken-fence.glb',
    'town-cat-bench.glb',
    'town-crystal-lamp.glb',
    'town-flat-rock.glb',
    'town-flower-box.glb',
    'town-flower-bush.glb',
    'town-goods-cart.glb',
    'town-ladder.glb',
    'town-lamp.glb',
    'town-lantern-post.glb',
    'town-milestone.glb',
    'town-mooring-post.glb',
    'town-mossy-stone.glb',
    'town-notice-board.glb',
    'town-pennants.glb',
    'town-picket.glb',
    'town-potted-shrub.glb',
    'town-rose-gate.glb',
    'town-rowing-boat.glb',
    'town-sack.glb',
    'town-sign-apothecary.glb',
    'town-sign-bakery.glb',
    'town-sign-smith.glb',
    'town-sign-tavern.glb',
    'town-tall-rock.glb',
    'town-tree-cypress.glb',
    'town-tree-square.glb',
    'town-trough.glb',
    'town-wall-lamp.glb',
    'town-wood-shed.glb',
  ],
  // (small pictures shown over things)
  'shared/signs': ['icon-*.png', 'dot-*.png'],

  'stonebridge/buildings': [
    'town-apothecary.glb',
    'town-bank.glb',
    'town-blacksmith.glb',
    'town-budget-inn.glb',
    'town-enchanter.glb',
    'town-explorers-guild.glb',
    'town-house-a.glb',
    'town-house-a-far.glb',
    'town-house-b.glb',
    'town-house-b-far.glb',
    'town-house-c.glb',
    'town-house-e.glb',
    'town-inn.glb',
    'town-stair-grand.glb',
    'town-tavern.glb',
    'town-terrace-wall.glb',
    'town-town-hall.glb',
    'bridges.glb',
    'lots.glb',
    'shutter.glb',
    'walls.glb',
  ],
  // (trades: the smith at the anvil)
  'stonebridge/characters': [
    'town-npc-blacksmith.glb',
    'town-npc-enchanter.glb',
    'town-npc-guild-master.glb',
    'town-npc-merchant.glb',
    'trades.glb',
  ],
  // (still: the ground and all that is built in code; pools: the light on the ground at night)
  'stonebridge/props': [
    'town-fountain.glb',
    'town-market-stall.glb',
    'town-market-stall-cloth.glb',
    'town-market-stall-herbs.glb',
    'grass.glb',
    'mist.glb',
    'pools.glb',
    'portal.glb',
    'signs.glb',
    'still.glb',
    'works.glb',
  ],
  stonebridge: ['town.json', 'heights.bin', 'free.bin', 'grass.bin'],
};
/** In assets/packs/, but the game has them only as part of lots.glb and portal.glb. */
const INSIDE = ['town-barracks.glb', 'town-portal.glb'];

const fits = (rule, f) =>
  rule.includes('*')
    ? f.startsWith(rule.split('*')[0]) && f.endsWith(rule.split('*')[1])
    : f === rule;
/** Where file f goes, from godot/assets/made/; null: nowhere, it is in another; undefined: not in the table. */
function placeOf(f) {
  if (INSIDE.includes(f)) return null;
  const folder = Object.keys(PLACES).find(k => PLACES[k].some(rule => fits(rule, f)));
  return folder && `${folder}/${f.replace(/^town-(npc-)?/, '')}`;
}
/** Stops with a clear message if any of these files is not in the table. */
function known(files) {
  const lost = files.filter(f => placeOf(f) === undefined);
  if (lost.length)
    throw new Error(
      `No folder is set for: ${lost.join(', ')}\n` +
        'Add each name to the table in godot/assets/bake/places.js, then run the bake again.',
    );
}
/** Moves everything out of the folder raw into its place in made. */
function sort(raw, made) {
  const files = fs.readdirSync(raw),
    taken = new Map();
  known(files);
  for (const f of files) {
    const to = placeOf(f);
    if (!to) continue;
    if (taken.has(to)) throw new Error(`${f} and ${taken.get(to)} would both be ${to}`);
    taken.set(to, f);
    fs.mkdirSync(path.dirname(path.join(made, to)), { recursive: true });
    fs.renameSync(path.join(raw, f), path.join(made, to));
  }
  fs.rmSync(raw, { recursive: true });
}
/** The folders of dir (godot/assets/models/, or packs/) that hold models: "stonebridge/props"... Any other folder stops it. */
function ownFolders(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const top of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!top.isDirectory()) {
      if (/\.(glb|gltf|fbx|obj|blend)$/i.test(top.name))
        throw new Error(
          `${top.name} lies loose in godot/assets/${path.basename(dir)}/: put it in one of the folders`,
        );
      continue;
    }
    const allowed = top.name === 'shared' ? SHARED : TOWN;
    for (const sub of fs.readdirSync(path.join(dir, top.name), { withFileTypes: true })) {
      const here = `${top.name}/${sub.name}`;
      if (sub.name.startsWith('.')) continue;
      if (!sub.isDirectory() || !allowed.includes(sub.name))
        throw new Error(
          `godot/assets/${path.basename(dir)}/${here}: only ${allowed.join(', ')} belong in ${top.name}/`,
        );
      const files = fs.readdirSync(path.join(dir, here)).filter(f => !f.startsWith('.')),
        odd = files.filter(f => !/^[a-z0-9-]+\.glb$/.test(f));
      if (odd.length)
        throw new Error(
          `godot/assets/${path.basename(dir)}/${here}: ${odd.join(', ')}: a model is one .glb file, its name in small letters, digits and "-"`,
        );
      if (files.length) out.push(here);
    }
  }
  return out;
}
module.exports = { known, sort, ownFolders };
