// The lit windows of the town's models: a picture for each building that is black everywhere but
// the panes, which carry the colour they glow in after dark. scripts/townpacks.mjs puts it in the
// building's file as its emissive picture, and js/square3d.js turns it up at dusk.
import sharp from 'sharp';

const WARM = [255, 172, 82],
  SIDE = 512,
  sum = c => c[0] + c[1] + c[2];
// Where the windows are, on each side of a model as it is seen straight on: f(ront), r(ight),
// b(ack) and l(eft), each [left, bottom, right, top] in hundredths of the model's width and height
// on that side. Dark panes glow in WARM; 'own' ones (lamps, windows painted as lit) glow in the
// colours they are painted in ('round' ones too, without their corners), and 'bulbs' are strings of
// small lights. A model whose glass has a colour nothing else on it has needs no
// places, only `glass`.
export const WINDOWS = {
  barracks: {
    f: [
      [19, 47, 24.5, 55.5],
      [60.5, 47, 66, 55.5],
      [13.5, 18, 17, 27],
      [60.5, 18, 63.5, 27],
    ],
    r: [
      [39.5, 47, 48.5, 55.5],
      [67, 47, 75.5, 55.5],
    ],
    b: [[33.5, 47, 39.5, 55.5]],
    l: [
      [26, 47, 34, 55.5],
      [52.5, 47, 61.5, 55.5],
    ],
  },
  inn: {
    f: [
      [44.5, 64, 51, 71],
      [14, 49, 21, 55],
      [34, 49, 41, 55],
      [49.5, 49, 56.5, 55],
      [67.5, 49, 75, 55],
      [83.5, 49, 90, 55],
      [14, 34, 24, 41],
      [34, 34, 41, 41],
      [49, 34, 59, 41],
      [69.5, 34, 77, 41],
      [82, 34, 89, 41],
      [18, 12.5, 21.5, 19.5],
      [32, 12.5, 35.5, 19.5],
      [72.5, 12.5, 76, 19],
      [82, 12.5, 85, 19],
    ],
    r: [
      [48, 58.5, 54, 63.5],
      [48, 33.5, 64.5, 41.5],
      [51, 12, 57, 19],
    ],
    b: [
      [40.5, 32, 47.5, 41],
      [58.5, 32, 65.5, 41],
    ],
    l: [
      [47, 55.5, 59, 64],
      [33.5, 35, 48.5, 42],
      [41, 12.5, 51, 19.5],
    ],
  },
  'house-a': {
    f: [
      [41, 56, 59.5, 65],
      [41, 35, 60, 44],
      [56, 10.5, 69, 17.5],
    ],
    b: [
      [40, 56, 59, 65],
      [39, 35, 59.5, 44],
      [31, 10, 43, 17.5],
      [54, 10, 67.5, 17.5],
    ],
  },
  'house-b': {
    f: [
      [46, 62, 51.5, 71.5],
      [16.5, 41, 22.5, 50],
      [45.5, 41, 51.5, 50],
      [77.5, 41, 83.5, 50],
      [17, 13, 23, 24],
      [77, 13, 83, 24],
      [39.3, 18, 42, 22, 'own'],
      [58, 18, 60.5, 22, 'own'],
    ],
    r: [
      [53.5, 43, 60.5, 54],
      [9, 18, 13.5, 21, 'own'],
    ],
    b: [
      [48.5, 62, 53, 71.5],
      [16.5, 41, 22, 50],
      [48, 41, 53.5, 50],
      [77, 41, 83.5, 50],
      [16.5, 13, 22.5, 24],
      [77.5, 13, 84, 24],
    ],
    l: [
      [39.5, 43, 47, 54],
      [87, 18, 91, 21, 'own'],
    ],
  },
  'house-c': {
    f: [[63, 44, 70, 53]],
    r: [
      [27, 45.5, 37, 58],
      [38.5, 45.5, 48, 58],
      [50, 45.5, 60, 58],
      [75.5, 44.5, 84.5, 54.5],
    ],
    l: [
      [16, 45, 24.5, 54],
      [41, 45.5, 50.5, 57.5],
    ],
  },
  'house-e': {
    f: [[6, 54, 10.5, 57, 'own']],
    r: [
      [26, 46, 32.5, 54.5],
      [74.5, 46, 80.5, 54.5],
    ],
    l: [[85, 54, 88, 57, 'own']],
  },
  'town-hall': {
    // Not the blue banners that hang in front of the windows.
    glass: c => c[2] > c[0] * 1.1 && c[2] < c[0] * 3 + 8 && sum(c) < 330,
    f: [
      [6, 30.5, 30, 40],
      [66, 30, 96, 40],
      [6, 11.5, 30, 21.5],
      [66, 11.5, 96, 21.5],
      [40.5, 41.5, 50, 49],
      [41, 56.5, 50, 65.5, 'round'],
    ],
    r: [
      [39.5, 30, 58.5, 40],
      [39.5, 11, 58.5, 21.5],
    ],
    b: [
      [5, 30.5, 33, 40],
      [71, 30.5, 95, 40],
      [5, 12, 33, 21.5],
      [71, 12, 95, 21.5],
      [53, 11.5, 59.5, 17.5],
    ],
    l: [
      [41, 30.5, 69, 40],
      [41, 11.5, 69, 21.5],
    ],
  },
  tavern: {
    f: [
      [44, 45, 58, 60.5, 'own'],
      [80, 16, 91.5, 30, 'own'],
      [43, 10, 58, 28, 'own'],
      [5, 22, 31, 36, 'bulbs'],
    ],
    r: [
      [46, 49.5, 59.5, 60.5, 'own'],
      [9, 15, 24, 28, 'bulbs'],
    ],
    b: [
      [39.5, 43, 55.5, 61, 'own'],
      [9, 17, 19, 29.5, 'own'],
      [70, 24, 95, 36, 'bulbs'],
    ],
    l: [
      [23, 25, 40, 36, 'own'],
      [43, 25, 64, 36.5, 'own'],
      [65.5, 25, 73, 36, 'own'],
      [31, 50, 38, 58, 'own'],
      [58, 50.5, 66, 60, 'own'],
      [2, 24, 20, 38, 'bulbs'],
    ],
  },
  'budget-inn': {
    f: [
      [62.5, 16.5, 72.5, 27, 'own'],
      [83, 21, 85.5, 27, 'own'],
    ],
    r: [
      [51, 47, 63, 57, 'own'],
      [66.5, 21, 72, 26, 'own'],
    ],
  },
  apothecary: {
    f: [
      [70, 11, 90, 28, 'own'],
      [49, 58, 55.5, 66],
      [13, 21, 19, 25.5, 'own'],
    ],
    r: [
      [21, 10.5, 68, 28, 'own'],
      [35, 54, 47, 64.5, 'own'],
      [75.5, 57.5, 79.5, 66],
      [80, 20.5, 84, 25.5],
      [89, 32, 92.5, 42],
    ],
    b: [
      [13.5, 32, 19, 42],
      [34.5, 33, 40, 44],
      [81.5, 21, 86, 25.5, 'own'],
    ],
    l: [
      [18, 57.5, 22.5, 66.5],
      [16.5, 34, 22, 43],
      [16.5, 20.5, 21, 26],
      [51, 53.5, 63, 64, 'own'],
    ],
  },
  'explorers-guild': {
    f: [
      [15, 41.5, 18.5, 46],
      [57.5, 42, 62, 46.5],
      [16.5, 30.5, 19.5, 36],
      [56, 31, 61, 35],
      [16.5, 13, 20, 19],
      [84, 48, 88, 54.5],
      [86.5, 10, 90, 15.5],
    ],
    r: [
      [46, 46.5, 49.5, 50],
      [60.5, 30, 64.5, 35.5],
      [73, 30, 77, 35.5],
      [85, 30, 89.5, 35.5],
      [58.5, 16.5, 63.5, 24],
      [75, 17.5, 79.5, 23.5],
      [84.5, 17, 89, 24],
      [58.5, 7, 63, 14],
      [84.5, 5, 89.5, 12.5],
      [44, 21.5, 48, 26],
      [40, 9, 44, 14.5],
    ],
    b: [
      [11.5, 48.5, 15, 53.5],
      [10.5, 10.5, 14, 15.5],
      [39, 41.5, 43, 46],
    ],
    l: [
      [29, 41, 33.5, 46],
      [59.5, 42.5, 64, 49],
      [13, 30.5, 16, 35],
      [30, 30.5, 37, 35.5],
      [44, 30.5, 47.5, 35],
      [62, 30.5, 66.5, 35.5],
      [43.5, 11, 49, 17],
      [60.5, 10.5, 67.5, 17.5],
    ],
  },
  bank: { glass: c => c[2] > 130 && c[1] > 110 && c[2] > c[0] * 1.7 },
  // Its amber panes.
  'lantern-post': { glass: c => c[0] > 120 && c[0] - c[2] > 85 },
  enchanter: { glass: c => c[2] > 110 && c[2] > c[1] * 1.45 && c[0] > c[1] * 1.05 },
};
WINDOWS['house-a-far'] = WINDOWS['house-a'];
WINDOWS['house-b-far'] = WINDOWS['house-b'];

// Timber frames and bright plaster round a window that a place takes in with it.
const notGlass = c => c[0] > c[2] * 1.22 || sum(c) > 560;

/**
 * The glow picture (WebP) for a model, or null when it has no windows; `share` is how much of the
 * whole picture glows, to check a new model by.
 * @param {any} doc the model, before its positions are squeezed @param {string} name
 */
export async function windowGlow(doc, name) {
  const want = WINDOWS[name];
  if (!want) return null;
  const tex = doc.getRoot().listMaterials()[0].getBaseColorTexture(),
    pic = await sharp(Buffer.from(tex.getImage()))
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
    { width: W, height: H } = pic.info,
    colour = i => [pic.data[i * 3], pic.data[i * 3 + 1], pic.data[i * 3 + 2]],
    // The points of the picture in each window; one list for a model known by its glass alone.
    places = 'frbl'.split('').flatMap(s => (want[s] || []).map(at => ({ s, at, in: new Set() }))),
    all = new Set();
  for (const mesh of doc.getRoot().listMeshes())
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'),
        uv = p.getAttribute('TEXCOORD_0'),
        idx = p.getIndices().getArray(),
        lo = pos.getMin([]),
        hi = pos.getMax([]);
      for (let i = 0; i < idx.length; i += 3) {
        // The corners as shares of the model's box, and which side the face looks to.
        const real = [0, 1, 2].map(k => pos.getElement(idx[i + k], [])),
          at = real.map(q => q.map((v, k) => ((v - lo[k]) / (hi[k] - lo[k])) * 100)),
          uvs = [0, 1, 2].map(k => uv.getElement(idx[i + k], [])),
          u = real[1].map((v, k) => v - real[0][k]),
          w = real[2].map((v, k) => v - real[0][k]),
          n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
          side = Math.abs(n[2]) > Math.abs(n[0]) ? (n[2] > 0 ? 'f' : 'b') : n[0] > 0 ? 'r' : 'l',
          across = { f: q => q[0], b: q => 100 - q[0], r: q => 100 - q[2], l: q => q[2] }[side],
          // Roof edges and sills inside a window's place are not the window.
          upright = Math.abs(n[1]) < 0.5 * Math.hypot(...n),
          flat = at.map(q => [across(q), q[1]]),
          here = places.filter(
            q =>
              q.s === side &&
              (upright || q.at[4] === 'bulbs') &&
              Math.min(...flat.map(c => c[0])) < q.at[2] &&
              Math.max(...flat.map(c => c[0])) > q.at[0] &&
              Math.min(...flat.map(c => c[1])) < q.at[3] &&
              Math.max(...flat.map(c => c[1])) > q.at[1],
          );
        if (places.length && !here.length) continue;
        points(uvs, W, H, (k, s, t) => {
          if (!places.length) return all.add(k);
          const x = flat[0][0] * s + flat[1][0] * t + flat[2][0] * (1 - s - t),
            y = flat[0][1] * s + flat[1][1] * t + flat[2][1] * (1 - s - t);
          for (const q of here) {
            const [l, b, r, o, kind] = q.at,
              round = Math.hypot((x - (l + r) / 2) / (r - l), (y - (b + o) / 2) / (o - b));
            if (kind === 'round' ? round < 0.5 : x > l && x < r && y > b && y < o) q.in.add(k);
          }
        });
      }
    }
  const out = Buffer.alloc(W * H * 3);
  let lit = 0;
  const glow = (i, c) => {
    out.set(c.map(Math.round), i * 3);
    lit++;
  };
  for (const i of all) if (want.glass(colour(i))) glow(i, colour(i));
  for (const q of places) {
    const kind = q.at[4],
      px = [...q.in];
    if (kind === 'bulbs') {
      for (const i of px) if (colour(i)[0] > 170 && colour(i)[2] > 110) glow(i, [255, 205, 130]);
    } else if (kind === 'own' || kind === 'round') {
      for (const i of px) glow(i, colour(i));
    } else {
      // Panes are most of a window: what is much lighter or darker than its middle shade is the
      // lead between them, and stays dim.
      const panes = px.filter(i => (want.glass ? want.glass(colour(i)) : !notGlass(colour(i)))),
        mid = panes.map(i => sum(colour(i))).sort((a, b) => a - b)[panes.length >> 1] || 0;
      for (const i of panes) {
        const off = Math.abs(sum(colour(i)) - mid) > 28 + mid * 0.3;
        glow(i, off ? WARM.map(v => v * 0.4) : WARM);
      }
    }
  }
  const image = await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .resize(SIDE, SIDE, { kernel: 'cubic' })
    .webp({ quality: 72 })
    .toBuffer();
  return { image, share: lit / (W * H) };
}
// Every point of the picture inside a triangle, given its corners there: calls back with the
// point's number and how near it is to the first two corners.
function points(uvs, W, H, each) {
  const [a, b, c] = uvs.map(([x, y]) => [x * W - 0.5, y * H - 0.5]),
    area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    span = (k, top) => [
      Math.max(0, Math.floor(Math.min(a[k], b[k], c[k]))),
      Math.min(top - 1, Math.ceil(Math.max(a[k], b[k], c[k]))),
    ];
  if (!area) return;
  const [x0, x1] = span(0, W),
    [y0, y1] = span(1, H);
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const s = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area,
        t = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
      if (s >= -0.02 && t >= -0.02 && s + t <= 1.02) each(y * W + x, s, t);
    }
}
