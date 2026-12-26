// Static Stonebridge scene reference for other engines, independent of save files.
// Run node --no-warnings scripts/stonebridgelayout.mjs > stonebridge-layout.json
// After editing the grey box, run scripts/stonebridgedata.mjs first, as for the game.
import * as streets from '../js/stonebridgelanes.js';
import * as walls from '../js/stonebridge.js';
import { DRAWN, edgeLeft, heightAt, STAIRS, stairThere } from '../js/stonebridgeground.js';
import { PLACES } from '../js/stonebridgeplaces.js';
import { placeDoor, placeSpots, PORTAL } from '../js/stonebridgespots.js';

const town = { ...walls, ...streets };
const { SB, at, inward, curtain, TERRACE, ROWS, LANES, CARTS, laneLine } = town;
const radius = DRAWN[0].r;

// placeMatrix in square3dplaces.js restores the fourth row of the baked, column-major data.
// Keep each GLB's local scene intact, including the node transforms of compressed meshes.
const models = PLACES.placed.map(([model, ...m]) => ({
  model,
  matrix: [...m.slice(0, 3), 0, ...m.slice(3, 6), 0, ...m.slice(6, 9), 0, ...m.slice(9), 1],
}));
function add(model, x, y, z, yaw, k) {
  const c = Math.cos(yaw) * k,
    s = Math.sin(yaw) * k;
  models.push({ model, matrix: [c, 0, -s, 0, 0, k, 0, 0, s, 0, c, 0, x, y, z, 1] });
}
// The extra houses stand on the bases of their model bounds, as in square3dbuild.js.
for (const [x, z, yaw, k] of ROWS)
  add('house-a', x, -PLACES.models['house-a'].box[1] * k, z, yaw, k);
// Compose the portal's parent yaw with the local turn of its ring in square3dportal.js.
const places = placeSpots([]);
const [px, pz] = places.portal.at;
add(
  'portal',
  px,
  heightAt(px, pz) + 0.44575 * 3.2,
  pz,
  Math.atan2(-px, -pz) + PORTAL.turn - Math.PI / 2,
  3.2,
);

const layout = {
  format: 'stonebridge-layout-1',
  guide: {
    scope:
      'Static GLB scenery and layout guides only. Rebuild procedural geometry, navigation, effects and interactive objects in the target engine. No save data.',
    axes: 'Right handed. The square is at the origin. East is +X, up is +Y and north is -Z. Ground points use [x,z]. A champion is 1.3 game units tall.',
    angles: 'Bearings in degrees clockwise from north. Yaw and turn in radians about +Y.',
    matrix:
      'Apply the 16 values as a column-major transform on the GLB scene parent. Translation starts at index 12. All placement scaling is included. Keep the original pivot.',
    conversion:
      'For assets already converted by an importer, change basis on the placement matrix using B * M * inverse(B). Godot can retain glTF axes. Blender can map [x,y,z] to [x,-z,y]. Unity can map to [x,y,-z]. Check your importer before converting.',
    assets:
      'Paths relative to the game root. Packed GLBs use Meshopt compression. Bounds are in model space, ordered min XYZ then max XYZ.',
    stairs:
      'x,z is the top edge midpoint. dx,dz is the direction downhill. Stair models already occur in instances.',
  },
  assets: Object.fromEntries(
    [...new Set(models.map(m => m.model))].map(name => [
      name,
      { file: 'assets/packs/town-' + name + '.glb', ...PLACES.models[name] },
    ]),
  ),
  instances: models,
  terrain: {
    squareRadius: SB.square,
    drawnRadius: radius,
    walkableRadiusExclusive: edgeLeft(0, 0),
    terrace: { ...TERRACE, out: radius },
    stairs: STAIRS.filter(s => stairThere(s) && Math.hypot(s.x, s.z) <= radius),
  },
  roads: {
    width: SB.street,
    main: SB.streets.map(({ deg, to }) => ({
      bearing: deg,
      to,
      line: [at(deg, SB.square), at(deg, radius)],
    })),
    circuit: town.RING_ROAD,
    lanes: LANES.map(({ width, points }) => ({ width, line: laneLine(points) })),
  },
  courts: town.COURTS,
  landmarks: town.LANDMARKS,
  // The centre of each inner face follows the chord used in square3dwall.js.
  walls: curtain().map(({ deg, span, gate, watch, landmark }) => {
    const [x, z] = at(deg, (radius - 0.14) * Math.cos((span * Math.PI) / 360));
    return {
      bearing: deg,
      spanDegrees: span,
      x,
      y: heightAt(x, z),
      z,
      yaw: inward(deg),
      gate,
      watch,
      landmark,
    };
  }),
  lotSites: PLACES.lots.map(([x, z, yaw, width, depth], plot) => ({
    plot,
    x,
    z,
    yaw,
    width,
    depth,
  })),
  carts: CARTS.map(([x, z, yaw]) => ({ x, z, yaw })),
  destinations: Object.entries(places).map(([key, spot]) => ({
    key,
    centre: spot.at,
    door: placeDoor(spot),
  })),
};

process.stdout.write(
  JSON.stringify(
    layout,
    (key, value) => {
      if (typeof value !== 'number') return value;
      if (!Number.isFinite(value)) throw new Error('Invalid layout value at ' + key);
      return Number(value.toFixed(7));
    },
    2,
  ) + '\n',
);
