// Draws the small things of js/stonebridgetrim.js: the grass banks at the terrace's sides, the
// gardens, the hanging signs and the washing lines. All of it is one mesh, coloured without a picture, so it is
// one thing to draw.

import { DRAWN, STAIRS, heightAt } from './stonebridgeground.js';
import {
  BANKS,
  GARDENS,
  SIGNPOSTS,
  WASHING,
  bankAt,
  bankHigh,
  bankWide,
} from './stonebridgetrim.js';

// Always the same scatter, so the town looks the same every time.
function dice(/** @type {number} */ seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
const GRASS = [0x2f3a22, 0x3a4727, 0x46522c, 0x38422a, 0x505a33],
  CLOTH = [0xd9cfb4, 0x8f3b32, 0x46646e, 0xc9a25a, 0xe4dcc8, 0x6d5a7e],
  OAK = 0x5a3a24,
  IRON = 0x2b2a2c;

/** Everything as one mesh. */
export function sqTrim() {
  const rand = dice(90217),
    pos = /** @type {number[]} */ ([]),
    nor = /** @type {number[]} */ ([]),
    rgb = /** @type {number[]} */ ([]),
    tint = new THREE.Color(),
    paint = (/** @type {number} */ hex, k = 1) => {
      tint.set(hex);
      rgb.push(tint.r * k, tint.g * k, tint.b * k);
    },
    tri = (
      /** @type {number[]} */ a,
      /** @type {number[]} */ b,
      /** @type {number[]} */ c,
      /** @type {number} */ hex,
      k = 1,
    ) => {
      const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
        nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx,
        l = Math.hypot(nx, ny, nz) || 1;
      pos.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) nor.push(nx / l, ny / l, nz / l);
      for (let i = 0; i < 3; i++) paint(hex, k);
    },
    // A ready shape, moved into place.
    put = (/** @type {any} */ geo, /** @type {number} */ hex, k = 1) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      pos.push(...g.attributes.position.array);
      nor.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) paint(hex, k);
      g.dispose();
    };
  for (const b of BANKS) for (const run of b.runs) bank(b, run);
  for (const [x, z, sign] of SIGNPOSTS) post(x, z, sign);
  WASHING.forEach(line);
  for (const s of STAIRS) if (s.kind === 'ramp' && Math.hypot(s.x, s.z) < DRAWN[0].r) slope(s);
  meadow();
  GARDENS.forEach(garden);

  /** One stretch of bank: a smooth mound against the wall, with stones on it. (Its leaves are
   * planted by js/square3dlife.js, with the flower tubs'.) */
  function bank(/** @type {typeof BANKS[number]} */ b, /** @type {number[]} */ run) {
    const from = run[0],
      to = run[run.length - 2],
      n = Math.round((to - from) / 0.35),
      ACROSS = 7,
      grid = /** @type {number[]} */ ([]),
      shade = /** @type {number[]} */ ([]),
      index = [];
    for (let i = 0; i <= n; i++) {
      const r = from + ((to - from) * i) / n,
        w = bankWide(run, r);
      for (let j = 0; j <= ACROSS; j++) {
        const part = j / ACROSS,
          edge = j === 0 || j === ACROSS,
          [x, z] = bankAt(b, r, 0.2 + part * w * (edge ? 1 : 0.95 + rand() * 0.1));
        grid.push(x, 0.015 + bankHigh(part, w) * (edge ? 1 : 0.92 + rand() * 0.16), z);
        tint.set(GRASS[Math.floor(rand() * GRASS.length)]);
        // (dark in the wall's corner and at the foot, where it meets the paving)
        const k = j === 0 ? 0.7 : j === ACROSS ? 0.6 : 1;
        shade.push(tint.r * k, tint.g * k, tint.b * k);
        if (i === n || j === ACROSS) continue;
        const p = i * (ACROSS + 1) + j,
          q = p + ACROSS + 1;
        if (b.side > 0) index.push(p, q + 1, p + 1, p, q, q + 1);
        else index.push(p, p + 1, q + 1, p, q + 1, q);
      }
      if (w > 0.9 && rand() < 0.22) {
        const part = 0.35 + rand() * 0.55,
          [x, z] = bankAt(b, r, 0.2 + part * w),
          size = 0.12 + rand() * 0.2;
        put(
          new THREE.SphereGeometry(size, 6, 4)
            .scale(1.25, 0.8, 1)
            .rotateY(rand() * 6)
            .translate(x, bankHigh(part, w), z),
          [0x6a6a66, 0x57564f, 0x747067][Math.floor(rand() * 3)],
        );
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const at = g.attributes.position,
      up = g.attributes.normal;
    for (const v of index) {
      pos.push(at.getX(v), at.getY(v), at.getZ(v));
      nor.push(up.getX(v), up.getY(v), up.getZ(v));
      rgb.push(shade[v * 3], shade[v * 3 + 1], shade[v * 3 + 2]);
    }
    g.dispose();
  }

  /** The stonework of a sloping street: kerbs along both edges, and rough courses down its sides. */
  function slope(/** @type {import('./stonebridgeground.js').Stair} */ s) {
    const yaw = Math.atan2(s.dx, s.dz),
      tilt = Math.atan2(s.top - s.bottom, s.len),
      long = s.len / Math.cos(tilt),
      STONE = [0x77716a, 0x69645d, 0x857d70, 0x5f5b56],
      stone = () => STONE[Math.floor(rand() * STONE.length)],
      high = (/** @type {number} */ along) => s.bottom + (s.top - s.bottom) * (1 - along / s.len),
      set = (
        /** @type {any} */ g,
        /** @type {number} */ along,
        /** @type {number} */ across,
        /** @type {number} */ y,
      ) =>
        put(
          g
            .rotateY(yaw)
            .translate(s.x + s.dx * along - s.dz * across, y, s.z + s.dz * along + s.dx * across),
          stone(),
          0.9 + rand() * 0.2,
        );
    for (const side of [-1, 1]) {
      const across = (side * s.width) / 2,
        kerbs = Math.round(long / 0.62);
      for (let i = 0; i < kerbs; i++) {
        const along = ((i + 0.5) * s.len) / kerbs;
        set(
          new THREE.BoxGeometry(0.24, 0.2, long / kerbs - 0.05).rotateX(tilt),
          along,
          across,
          high(along) + 0.05 + rand() * 0.03,
        );
      }
      for (let row = 0, y = s.bottom; y < s.top - 0.2; row++, y += 0.34)
        for (let along = row % 2 ? 0.3 : 0; along < s.len; along += 0.68) {
          // (cut off where the road comes down to it)
          const top = Math.min(y + 0.3, high(along + 0.62) - 0.05);
          if (top - y < 0.08) continue;
          set(
            new THREE.BoxGeometry(0.16 + rand() * 0.07, top - y, 0.62),
            along + 0.31,
            across,
            (top + y) / 2,
          );
        }
    }
  }

  /** Open country round the town, so that it does not stand in the empty sky; haze takes it. */
  function meadow() {
    const from = DRAWN[0].r - 0.5,
      AROUND = 72,
      RINGS = [from, from + 4, from + 10, from + 20, from + 36],
      spots = RINGS.map((r, i) =>
        Array.from({ length: AROUND }, (_, k) => {
          const a = (k / AROUND) * 2 * Math.PI,
            out = r + (i ? (rand() - 0.5) * 3 : 0);
          return [Math.cos(a) * out, i ? -0.35 - rand() * 0.25 : -0.12, Math.sin(a) * out];
        }),
      ),
      // Each spot has one shade for all the ground that meets there, so it runs softly.
      shades = RINGS.map(() =>
        Array.from({ length: AROUND }, () =>
          tint.set(GRASS[Math.floor(rand() * GRASS.length)]).toArray(),
        ),
      ),
      spot = (/** @type {number} */ i, /** @type {number} */ k) => {
        pos.push(...spots[i][k]);
        nor.push(0, 1, 0);
        rgb.push(...shades[i][k].map((/** @type {number} */ v) => v * 1.2));
      };
    for (let i = 0; i + 1 < RINGS.length; i++)
      for (let k = 0; k < AROUND; k++) {
        const n = (k + 1) % AROUND;
        (spot(i, k), spot(i, n), spot(i + 1, n));
        (spot(i, k), spot(i + 1, n), spot(i + 1, k));
      }
  }

  /** A garden behind a house: beds of dark earth with rows growing in them, in a low fence. */
  function garden(/** @type {number[]} */ [x, z, yaw, w, d], /** @type {number} */ nth) {
    const y = heightAt(x, z),
      set = (
        /** @type {any} */ g,
        /** @type {number} */ u,
        /** @type {number} */ up,
        /** @type {number} */ v,
        /** @type {number} */ hex,
        k = 1,
      ) =>
        put(
          g
            .translate(u, y + up, v)
            .rotateY(yaw)
            .translate(x, 0, z),
          hex,
          k,
        );
    set(new THREE.BoxGeometry(w, 0.06, d), 0, 0.02, 0, 0x4a5230);
    const beds = Math.round((d - 0.5) / 0.75),
      GROWS = [0x4a5f30, 0x66783f, 0x6b4c62, 0x8c7238, 0x41562f, 0x7d3f33];
    for (let b = 0; b < beds; b++) {
      const v = ((b + 0.5) / beds - 0.5) * (d - 0.4);
      set(new THREE.BoxGeometry(w - 0.6, 0.14, 0.44), 0, 0.09, v, 0x3b2a1e, 0.9 + rand() * 0.3);
      const hex = GROWS[(nth + b * (1 + (nth % 2))) % GROWS.length];
      for (let u = -w / 2 + 0.55; u < w / 2 - 0.4; u += 0.42) {
        const size = 0.13 + rand() * 0.07;
        set(
          new THREE.SphereGeometry(size, 5, 3).scale(1, 0.95, 1),
          u + rand() * 0.08,
          0.2,
          v + (rand() - 0.5) * 0.08,
          hex,
          0.8 + rand() * 0.45,
        );
      }
    }
    // The fence, with a gap for the gate in one long side.
    for (const side of [-1, 1]) {
      for (const up of [0.24, 0.44]) {
        set(new THREE.BoxGeometry(0.05, 0.06, d), (side * w) / 2, up, 0, 0x6b5138);
        if (side < 0) set(new THREE.BoxGeometry(w, 0.06, 0.05), 0, up, -d / 2, 0x6b5138);
        else
          for (const half of [-1, 1])
            set(
              new THREE.BoxGeometry(w / 2 - 0.45, 0.06, 0.05),
              half * (w / 4 + 0.225),
              up,
              d / 2,
              0x6b5138,
            );
      }
      const posts = Math.round(w);
      for (let i = 0; i <= posts; i++) {
        const u = (i / posts - 0.5) * w;
        if (side > 0 && Math.abs(u) < 0.4) continue;
        set(new THREE.BoxGeometry(0.09, 0.62, 0.09), u, 0.31, (side * d) / 2, 0x574029);
      }
    }
  }

  /** A sign on its post: an arm out over the street with a painted board hanging from it. */
  function post(/** @type {number} */ x, /** @type {number} */ z, /** @type {string} */ sign) {
    const y = heightAt(x, z),
      box = (
        /** @type {number} */ w,
        /** @type {number} */ h,
        /** @type {number} */ d,
        /** @type {number} */ hex,
        /** @type {number} */ a,
        /** @type {number} */ up,
        c = 0,
      ) => put(new THREE.BoxGeometry(w, h, d).translate(x + a, y + up, z + c), hex);
    box(0.15, 2.75, 0.15, OAK, 0, 1.375);
    box(0.3, 0.16, 0.3, IRON, 0, 0.08);
    box(1.05, 0.1, 0.1, OAK, 0.42, 2.58);
    put(new THREE.BoxGeometry(0.07, 0.6, 0.07).rotateZ(-0.8).translate(x + 0.2, y + 2.36, z), OAK);
    for (const a of [0.28, 0.76]) box(0.025, 0.2, 0.025, IRON, a, 2.44);
    box(0.78, 0.66, 0.06, 0xb98b45, 0.52, 2.02);
    box(0.68, 0.56, 0.08, 0x2f2430, 0.52, 2.02);
    // What is painted on it, on both of its faces.
    const gold = 0xe9c46a,
      mark = (/** @type {any} */ g, /** @type {number} */ hex, a = 0, up = 0) =>
        put(g.translate(x + 0.52 + a, y + 2.02 + up, z), hex),
      disc = (/** @type {number} */ r, d = 0.12, sides = 14) =>
        new THREE.CylinderGeometry(r, r, d, sides).rotateX(Math.PI / 2),
      slab = (/** @type {number} */ w, /** @type {number} */ h, d = 0.12) =>
        new THREE.BoxGeometry(w, h, d);
    if (sign === 'mug') {
      mark(slab(0.24, 0.28), gold, -0.03, -0.04);
      mark(slab(0.28, 0.1, 0.13), 0xf6efdc, -0.03, 0.13);
      mark(slab(0.1, 0.04), gold, 0.13, 0.03);
      mark(slab(0.1, 0.04), gold, 0.13, -0.11);
      mark(slab(0.04, 0.18), gold, 0.18, -0.04);
    } else if (sign === 'coin') {
      mark(disc(0.2), gold);
      mark(disc(0.14, 0.13), 0xb98b45);
      mark(disc(0.08, 0.14, 4), 0x66d6e8);
    } else if (sign === 'bed') {
      mark(slab(0.5, 0.09), gold, 0, -0.08);
      mark(slab(0.05, 0.34), gold, -0.24, 0);
      mark(slab(0.05, 0.2), gold, 0.24, -0.08);
      mark(slab(0.13, 0.08), 0xf6efdc, -0.14, 0.01);
      mark(slab(0.27, 0.07), 0x9c3a34, 0.07, 0);
    } else if (sign === 'moon') {
      mark(disc(0.2), 0xf0e2b0);
      mark(disc(0.17, 0.13), 0x2f2430, 0.09, 0.05);
    } else {
      mark(disc(0.21, 0.12, 3), 0xb58cff);
      mark(disc(0.21, 0.13, 3).rotateZ(Math.PI), 0xb58cff);
      mark(disc(0.08, 0.14, 6), 0xf0e6ff);
    }
  }

  /** A washing line: a cord sagging between two walls, with the week's clothes on it. */
  function line(/** @type {number[]} */ [ax, az, bx, bz], /** @type {number} */ which) {
    const len = Math.hypot(bx - ax, bz - az),
      ux = (bx - ax) / len,
      uz = (bz - az) / len,
      base = heightAt((ax + bx) / 2, (az + bz) / 2) + 3.15,
      // (its ends go in under the eaves, to the wall)
      IN = 0.5,
      drop = (/** @type {number} */ t) => 0.32 * 4 * (t / len) * (1 - t / len),
      p = (/** @type {number} */ t, down = 0, out = 0) => [
        ax + ux * t - uz * out,
        base - drop(Math.min(len, Math.max(0, t))) - down,
        az + uz * t + ux * out,
      ],
      flat = (
        /** @type {number[]} */ a,
        /** @type {number[]} */ b,
        /** @type {number[]} */ c,
        /** @type {number[]} */ d,
        /** @type {number} */ hex,
        k = 1,
      ) => {
        tri(a, b, c, hex, k);
        tri(a, c, d, hex, k);
      },
      steps = 8;
    for (let i = 0; i < steps; i++) {
      const s = -IN + ((len + 2 * IN) * i) / steps,
        e = -IN + ((len + 2 * IN) * (i + 1)) / steps;
      flat(p(s, 0, -0.012), p(e, 0, -0.012), p(e, 0, 0.012), p(s, 0, 0.012), 0xb9a684);
      flat(p(s, -0.012), p(e, -0.012), p(e, 0.012), p(s, 0.012), 0xb9a684);
    }
    let t = 0.35;
    for (let i = which; t < len - 0.75; i++) {
      const hex = CLOTH[i % CLOTH.length],
        w = 0.4 + rand() * 0.24,
        h = 0.5 + rand() * 0.35,
        blow = 0.1 + rand() * 0.14;
      if (i % 3 === 1) {
        // A shirt: a body and two sleeves.
        const m = t + w / 2;
        flat(p(m - 0.17), p(m + 0.17), p(m + 0.18, h, blow), p(m - 0.18, h, blow), hex);
        flat(p(m - 0.36, 0.12), p(m - 0.17), p(m - 0.17, 0.2), p(m - 0.34, 0.3, 0.05), hex, 0.86);
        flat(p(m + 0.17), p(m + 0.36, 0.12), p(m + 0.34, 0.3, 0.05), p(m + 0.17, 0.2), hex, 0.86);
      } else {
        flat(p(t), p(t + w), p(t + w, h * 0.55, blow * 0.4), p(t, h * 0.55, blow * 0.5), hex);
        flat(
          p(t, h * 0.55, blow * 0.5),
          p(t + w, h * 0.55, blow * 0.4),
          p(t + w, h, blow),
          p(t, h, blow * 1.2),
          hex,
          0.86,
        );
      }
      t += w + 0.22 + rand() * 0.25;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const o = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  o.name = 'Banks, signs and washing';
  o.receiveShadow = true;
  return o;
}
