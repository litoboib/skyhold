// Lighter copies of props that already stand in the game, for where dozens are in view at once: the trees, hedges and
// fences of the road to the goblin town (scenes/scenery/closed.gd). Each is called <name>-light and lies beside its
// original in godot/assets/made/, which is never committed. bake.js calls this near its end.
import fs from 'fs';
import path from 'path';
import { prune, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { glbIO } from '../../../scripts/glb.mjs';
import { count, lighter, pieces, relight } from './shrink.mjs';

// How many triangles each may have. (0: LEAVES says)
const LIGHT = {
  'tree-square': 0,
  'tree-cypress': 520,
  'burnt-tree': 700,
  'flower-bush': 0,
  'broken-fence': 420,
  'broken-wall': 560,
  'tall-rock': 380,
  'goblin-tent': 1100,
  'wild-hedge': 600,
  'standing-crops': 700,
  haystack: 620,
  scarecrow: 1100,
  'ruined-farmhouse': 2800,
  'fallen-log': 420,
  'tree-stump': 460,
  signpost: 420,
};
// Made of many loose pieces (leaves, beams): none of them may go altogether, or holes come and lumps are left. And how
// far a corner of each may move.
const LOOSE = { 'wild-hedge': 0.14, 'standing-crops': 0.06, 'ruined-farmhouse': 0.2 };
// A rougher copy still, <name>-shade, only to throw the shadow.
const SHADE = { 'ruined-farmhouse': 1200 };
// The leaves of late autumn. dark, mid, bright: what the green of their picture turns into (bark and blossoms stay as they
// are, so a tint laid over the whole model in the game only makes one a little redder or paler than the next). Trees and
// bushes with `cards` get clusters of leaves: so many small squares over what was green, which itself stays as a dark core of
// `core` triangles (0: gone, one sees through the crown); wood: how many triangles the rest keeps; size: of a cluster, against the model's half width.
const LEAVES = {
  'tree-square': {
    turned: ['#2e1808', '#6e3c16', '#a86c28'],
    cards: 230,
    core: 0,
    wood: 560,
    size: 0.33,
    leaf: ['#7a4218', '#9a5a20', '#b57428', '#c98c34', '#d9a648', '#a4501c'],
  },
  'flower-bush': {
    turned: ['#2b1a0b', '#664222', '#946428'],
    cards: 84,
    all: true, // (its pale blossoms too: it is late in the year)
    lumps: 0.34, // (no ball: so far in and out)
    core: 70,
    page: 256, // (never large in view)
    wood: 0,
    size: 0.46,
    leaf: ['#7a4a22', '#96602a', '#ae7c34', '#c09444', '#8a7a34', '#a0562a'],
  },
  'tree-cypress': { turned: ['#1f2410', '#5d5c26', '#a89244'] },
};
const PAGE = 512; // (one half of a leafy one's picture, if its `page` says nothing else; the other holds four clusters of leaves)
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const greenness = (r, g, b) =>
  Math.max(0, Math.min(1, ((g - Math.max(r * 0.98, b)) / (g + 8)) * 9));

// The same numbers each time it is made.
function dice(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Four clusters of leaves on nothing, as a picture.
async function clusters(colors, page) {
  const roll = dice(77),
    half = page / 2;
  let out = '';
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 88; i++) {
      const way = roll() * 360,
        far = Math.sqrt(roll()) * half * 0.4,
        x = (k % 2) * half + half / 2 + Math.cos(way) * far,
        y = (k >> 1) * half + half / 2 + Math.sin(way) * far,
        size = half * (0.062 + roll() * 0.034),
        dim = 0.5 + (0.6 * i) / 88,
        c = rgb(colors[Math.floor(roll() * colors.length)]).map(v =>
          Math.min(255, Math.round(v * dim)),
        );
      out +=
        `<g transform="translate(${x} ${y}) rotate(${way}) scale(${size})"><path d="M0 -1 C.55 -.6 .62 .2 0 1 C-.62 .2 -.55 -.6 0 -1Z" fill="rgb(${c})"/>` +
        `<path d="M0 -.9 L0 1.2" stroke="rgb(${c.map(v => Math.round(v * 0.6))})" stroke-width=".09"/></g>`;
    }
  return sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${page}" height="${page}">${out}</svg>`,
    ),
  )
    .ensureAlpha()
    .raw()
    .toBuffer();
}

async function turn(pic, leaves) {
  const page = leaves.page || PAGE;
  const { data, info } = await sharp(pic.getImage())
      .resize(page, page, { fit: 'fill' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
    [dark, mid, bright] = leaves.turned.map(rgb),
    was = Buffer.from(data),
    green = i => (leaves.all ? 1 : greenness(was[i], was[i + 1], was[i + 2])),
    greens = [];
  for (let i = 0; i < data.length; i += 3) if (green(i) > 0.5) greens.push(was[i + 1]);
  greens.sort((a, b) => a - b);
  const low = greens[Math.floor(greens.length * 0.04)],
    high = greens[Math.floor(greens.length * 0.96)];
  for (let i = 0; i < data.length; i += 3) {
    const g = green(i),
      k = Math.max(0, Math.min(1, (was[i + 1] - low) / (high - low))) * 2,
      [from, to, f] = k < 1 ? [dark, mid, k] : [mid, bright, k - 1];
    for (let j = 0; j < 3; j++)
      data[i + j] = was[i + j] * (1 - g) + (from[j] + (to[j] - from[j]) * f) * g;
  }
  if (!leaves.cards) {
    pic.setImage(await sharp(data, { raw: info }).png().toBuffer()).setMimeType('image/png');
    return was;
  }
  const own = await clusters(leaves.leaf, page),
    both = Buffer.alloc(page * page * 8);
  for (let y = 0; y < page; y++)
    for (let x = 0; x < page; x++) {
      const i = (y * page + x) * 3,
        o = (y * page + x) * 4,
        to = y * page * 8;
      for (let j = 0; j < 3; j++) {
        both[to + x * 4 + j] = data[i + j];
        // (Between the leaves their own colour goes on, or a pale edge would show from afar.)
        both[to + (page + x) * 4 + j] = own[o + 3] > 8 ? own[o + j] : mid[j] * 0.8;
      }
      both[to + x * 4 + 3] = 255;
      both[to + (page + x) * 4 + 3] = own[o + 3];
    }
  pic
    .setImage(
      await sharp(both, { raw: { width: page * 2, height: page, channels: 4 } })
        .png()
        .toBuffer(),
    )
    .setMimeType('image/png');
  return was;
}

const minus = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = a => a.map(v => v / (Math.hypot(...a) || 1));

// Leaves over what is green in the picture `was`; the corners of both, the core and the clusters, end in one mesh.
function leafy(doc, prim, leaves, was) {
  const page = leaves.page || PAGE,
    roll = dice(415),
    pos = prim.getAttribute('POSITION'),
    uv = prim.getAttribute('TEXCOORD_0'),
    all = Array.from(prim.getIndices().getArray()),
    P = i => pos.getElement(i, []),
    faces = { wood: [], core: [] };
  for (let i = 0; i < all.length; i += 3) {
    const t = all.slice(i, i + 3),
      mid = t
        .map(v => uv.getElement(v, []))
        .reduce((a, b) => [a[0] + b[0] / 3, a[1] + b[1] / 3], [0, 0]),
      dot = v => Math.min(page - 1, Math.floor((v - Math.floor(v)) * page)),
      o = (dot(mid[1]) * page + dot(mid[0])) * 3;
    faces[!leaves.wood || greenness(was[o], was[o + 1], was[o + 2]) > 0.3 ? 'core' : 'wood'].push(
      ...t,
    );
  }
  if (leaves.lumps)
    for (let i = 0; i < pos.getCount(); i++) {
      const p = P(i),
        [x, y, z] = unit(p),
        far =
          1 +
          leaves.lumps *
            (0.6 * Math.sin(x * 3.1 + z * 1.7 + 0.8) +
              0.5 * Math.sin(z * 4.3 - x * 2.2 + 2.1) +
              0.3 * Math.sin(y * 5 + x * 5.3));
      pos.setElement(i, [p[0] * far, p[1] * far, p[2] * far]);
    }
  // Where the clusters go: by how large each face is, looking out and a little up.
  const sums = [];
  let sum = 0;
  for (let i = 0; i < faces.core.length; i += 3) {
    const [a, b, c] = faces.core.slice(i, i + 3).map(P);
    sum += Math.hypot(...cross(minus(b, a), minus(c, a)));
    sums.push(sum);
  }
  const middle = [0, 1, 2].map(
      j => faces.core.reduce((n, v) => n + P(v)[j], 0) / faces.core.length,
    ),
    put = { pos: [], nor: [], uv: [], idx: [] };
  for (let n = 0; n < leaves.cards; n++) {
    const want = ((n + roll()) / leaves.cards) * sum,
      f = sums.findIndex(v => v >= want) * 3,
      [a, b, c] = faces.core.slice(f, f + 3).map(P);
    let u = roll(),
      v = roll();
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const at = a.map((x, j) => x + (b[j] - x) * u + (c[j] - x) * v),
      face = unit(cross(minus(b, a), minus(c, a))),
      out = unit(minus(at, middle)),
      look = unit(
        face.map((x, j) => x + out[j] * 0.8 + (j === 1 ? 0.5 : 0) + (roll() - 0.5) * 0.9),
      ),
      lit = unit(face.map((x, j) => x * 0.5 + out[j] + (j === 1 ? 0.35 : 0))),
      side0 = unit(cross(look, unit([roll() - 0.5, roll() - 0.5, roll() - 0.5]))),
      up0 = cross(look, side0),
      half = (leaves.size / 2) * (0.75 + roll() * 0.5),
      which = Math.floor(roll() * 4),
      base = put.pos.length / 3;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      put.pos.push(
        ...at.map((q, j) => q + out[j] * half * 0.25 + (side0[j] * x + up0[j] * y) * half),
      );
      put.nor.push(...lit);
      put.uv.push(0.5 + ((which % 2) + (x + 1) / 2) * 0.25, ((which >> 1) + (y + 1) / 2) * 0.5);
    }
    put.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  // The core and the wood, each made lighter by itself.
  const done = [];
  for (const [what, want] of [
    ['wood', leaves.wood],
    ['core', leaves.core],
  ]) {
    if (!want || !faces[what].length) continue;
    prim.getIndices().setArray(new Uint32Array(faces[what]));
    lighter(prim, want, what === 'core' ? 1 : 0.5, what === 'core');
    done.push(...prim.getIndices().getArray());
  }
  prim.getIndices().setArray(new Uint32Array(done));
  relight(doc, prim);
  const buffer = doc.getRoot().listBuffers()[0],
    have = pos.getCount(),
    join = (old, more, k) => {
      const joined = new Float32Array(have * k + more.length),
        el = [];
      for (let i = 0; i < have; i++) joined.set(old.getElement(i, el).slice(0, k), i * k);
      joined.set(more, have * k);
      return doc.createAccessor().setType(`VEC${k}`).setArray(joined).setBuffer(buffer);
    },
    whole = join(uv, put.uv, 2);
  for (let i = 0; i < have; i++) {
    const [u, v] = whole.getElement(i, []);
    whole.setElement(i, [(u - Math.floor(u)) * 0.498 + 0.001, v]);
  }
  prim.setAttribute('NORMAL', join(prim.getAttribute('NORMAL'), put.nor, 3));
  prim.setAttribute('POSITION', join(pos, put.pos, 3)).setAttribute('TEXCOORD_0', whole);
  prim.setIndices(
    doc
      .createAccessor()
      .setType('SCALAR')
      .setArray(new Uint32Array([...done, ...put.idx.map(i => i + have)]))
      .setBuffer(buffer),
  );
}
export async function light(made) {
  await MeshoptSimplifier.ready;
  const io = await glbIO(),
    dir = path.join(made, 'shared/props');
  const all = [
    ...Object.entries(LIGHT).map(o => [...o, 'light']),
    ...Object.entries(SHADE).map(o => [...o, 'shade']),
  ];
  for (const [name, tris, as] of all) {
    const doc = await io.read(path.join(dir, `${name}.glb`)),
      before = count(doc);
    for (const p of pieces(doc))
      for (const a of ['NORMAL', 'TANGENT', 'TEXCOORD_1']) p.setAttribute(a, null);
    await doc.transform(weld());
    const leaves = LEAVES[name],
      was = leaves && (await turn(doc.getRoot().listTextures()[0], leaves));
    for (const p of pieces(doc)) {
      if (leaves?.cards) {
        leafy(doc, p, leaves, was);
        continue;
      }
      lighter(
        p,
        (tris * p.getIndices().getCount()) / 3 / before,
        (as === 'light' && LOOSE[name]) || 0.2,
        as === 'light' && name in LOOSE,
      );
      relight(doc, p);
    }
    await doc.transform(prune());
    fs.writeFileSync(path.join(dir, `${name}-${as}.glb`), await io.writeBinary(doc));
    console.log(`${name}-${as}: ${Math.round(before)} -> ${Math.round(count(doc))} triangles`);
  }
}
