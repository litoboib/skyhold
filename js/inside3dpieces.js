// Building interiors in 3D, the furniture: what each piece looks like, by its name.
//
// The pieces are in four lists, by the kind of room they mostly stand in (js/inside3dcommon.js,
// js/inside3dworkroom.js, js/inside3dstores.js, js/inside3dsmall.js; many stand in several buildings, a
// table in nine). The first entry whose test fits builds it (a regular expression tests the
// lower-case name). A test that places a model piece (i3Kit) builds it as it tests; when the model is
// missing, the drawn version after it is used.
import { d3Tex } from './delve3d.js';
import { i3Mat, i3Box, i3Kit } from './inside3dparts.js';
import { COMMON_ROOM } from './inside3dcommon.js';
import { WORKROOM } from './inside3dworkroom.js';
import { STORES } from './inside3dstores.js';
import { SMALL_THINGS } from './inside3dsmall.js';

/**
 * What a piece's builder is given: its group g, the piece q (from IN.room.props), its footprint
 * w x d, its colour, ready materials, the back edge's z, has(re) to test its name, and helpers.
 * @typedef {import('three').MeshLambertMaterial} I3Mat
 * @typedef {{ g: import('three').Group, q: any, w: number, d: number, col: import('three').Color,
 *   wood: I3Mat, dark: I3Mat, iron: I3Mat, stone: I3Mat, cloth: I3Mat, back: number,
 *   has: (re: RegExp) => boolean, table: (h: number, top?: I3Mat) => number,
 *   clutter: (y: number, cols: string[], k?: number) => void }} I3P
 */
/** @typedef {[RegExp | ((p: I3P) => unknown), (p: I3P) => void][]} I3List */
// One piece of furniture, built inside its group (centred on the piece, w × d its footprint).
export function i3Piece(g, q, w, d) {
  const n = q.n.toLowerCase(),
    col = new THREE.Color(q.c || '#8a6648'),
    wood = i3Mat(col.clone().lerp(new THREE.Color(0x8a6648), 0.4), { map: d3Tex('planks') }),
    dark = i3Mat(0x5a4030, { map: d3Tex('planks') }),
    iron = i3Mat(0x55585e),
    stone = i3Mat(0x8a847a, { map: d3Tex('cobblestone') }),
    cloth = i3Mat(col),
    back = -d / 2 + 0.08,
    has = re => re.test(n);
  // A table top on four legs, at height h.
  const table = (h, top = wood) => {
    if (
      top === wood &&
      i3Kit(g, has(/workbench|tinker/) ? 'p:Workbench' : 'p:Table_Large', w, d, { fill: true, h })
    )
      return h;
    i3Box(g, top, 0, h - 0.08, 0, w, 0.08, d);
    [-1, 1].forEach(sx =>
      [-1, 1].forEach(sz =>
        i3Box(g, dark, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.08, h - 0.08, 0.08),
      ),
    );
    return h;
  };
  // Things lying on a table or shelf: a few small coloured blocks.
  const clutter = (y, cols, k = 3) => {
    for (let i = 0; i < k; i++) {
      const x = (i / Math.max(1, k - 1) - 0.5) * w * 0.6;
      i3Box(
        g,
        i3Mat(cols[i % cols.length]),
        x,
        y,
        (i % 2 ? 0.08 : -0.06) * d,
        0.16,
        0.08 + (i % 3) * 0.04,
        0.14,
      );
    }
  };
  const p = { g, q, w, d, col, wood, dark, iron, stone, cloth, back, has, table, clutter };
  // (In this order: where two entries fit a name, the first one builds it.)
  for (const list of [COMMON_ROOM, WORKROOM, STORES, SMALL_THINGS])
    for (const [test, build] of list)
      if (test instanceof RegExp ? has(test) : test(p)) return build(p);
  // Anything else: a solid block in its colour.
  i3Box(g, cloth, 0, 0, 0, w * 0.9, 0.45, d * 0.9);
}
