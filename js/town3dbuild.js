// The town in 3D, part 2 of 4 (js/town3d.js starts it): the parts of the town that never
// change (ground, walls, gate, portal, trees), and the buildings on the plots.
// ---------- the town that does not change ----------
import { S, T3S, ctx2d, have } from './core.js';
import { wildNow } from './wildgate.js';
import { ROOF, TFIX, TLAMPS, TPROPS, TTREES, TW, TWALL, TWH, TWW, twStatic } from './townwalk.js';
import { T3, t3Batch } from './town3d.js';

export function t3World() {
  have(T3);
  const S3 = T3.scene;
  // The ground: the 2D town's painted streets, lots, grass and flowers, laid flat.
  const tex = new THREE.CanvasTexture(twStatic());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, T3.ren.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(TWW * T3S, TWH * T3S),
    new THREE.MeshLambertMaterial({ map: tex }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((TWW * T3S) / 2, 0, (TWH * T3S) / 2);
  ground.receiveShadow = true;
  T3.ground = ground;
  // The island's rock falling away below the town's edge.
  const rock = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 9, 14, 10, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x5a4c40, side: THREE.DoubleSide }),
  );
  rock.scale.set(1, 1, 1.25);
  rock.position.set((TWW * T3S) / 2, -7.05, (TWH * T3S) / 2);
  S3.add(ground, rock);

  // Town walls with battlements, gate towers, corner towers and the two gates.
  const w = t3Batch(),
    N = TWALL * T3S,
    E = (TWW - 24) * T3S + 0.5,
    Wx = 24 * T3S - 0.5,
    Sz = (TWH - 24) * T3S + 0.5;
  const run = (from, to, at, axis, outer) => {
    for (let i = Math.floor(from); i < Math.ceil(to); i++) {
      const c = i + 0.5,
        [x, z] = axis === 'x' ? [c, at] : [at, c];
      w.add(
        i % 4 === 2 ? 'wall-fortified-window' : 'wall-fortified',
        x,
        0,
        z,
        outer + 2,
        [1, 1.3, 1],
      );
      w.add('battlement', x, 1.3, z, outer);
    }
  };
  run(0, 555 * T3S, N, 'x', 0);
  run(645 * T3S, TWW * T3S, N, 'x', 0);
  run(N + 0.5, 735 * T3S, E, 'z', 3);
  run(865 * T3S, Sz, E, 'z', 3);
  run(N + 0.5, Sz, Wx, 'z', 1);
  run(0, TWW * T3S, Sz, 'x', 2);
  // The Wildgate in the east wall.
  [19.25, 20.5, 21.75].forEach((z, i) =>
    w.add(i === 1 ? 'wall-fortified-gate' : 'wall-fortified', E, 0, z, 3, [1, 1.3, 1.25]),
  );
  // Towers: either side of the north gate and at the corners.
  [
    [532, TWALL],
    [668, TWALL],
    [12, TWALL],
    [TWW - 12, TWALL],
    [12, TWH - 12],
    [TWW - 12, TWH - 12],
  ].forEach(([x, y]) => {
    x *= T3S;
    y *= T3S;
    w.add('tower-base', x, 0, y, 0, [1.6, 1, 1.6]);
    w.add('tower', x, 1, y, 0, [1.6, 0.9, 1.6]);
    w.add('tower-top', x, 1.9, y, 0, [1.6, 1, 1.6]);
  });
  // A wooden gate arch over the north gate.
  w.add('column-wood', 14.1, 0, N, 0, [1.4, 1.7, 1.4]);
  w.add('column-wood', 16.0, 0, N, 0, [1.4, 1.7, 1.4]);
  w.add('overhang', 15.05, 1.6, N, 0, [2.2, 1, 1.4]);
  S3.add(w.done());

  // Trees: tall ones and some shrubby ones, each a little different.
  const tb = t3Batch();
  TTREES.forEach(([x, y], i) => {
    const s = 1.35 + ((i * 37) % 10) / 30;
    tb.add(i % 4 === 3 ? 'tree-shrub' : 'tree-large', x * T3S, 0, y * T3S, i % 4, [
      s,
      i % 4 === 3 ? s * 1.6 : s,
      s,
    ]);
  });
  T3.trees = tb.done();
  T3.trees.children.forEach(o => (o.receiveShadow = false));
  S3.add(T3.trees);

  // Street lamps: a post and a lantern that glows after dark.
  const lb = t3Batch(),
    lantern = new THREE.MeshBasicMaterial({ color: 0xffd08a });
  const lanterns = (T3.lanterns = []);
  TLAMPS.forEach(([x, y]) => {
    lb.add('structure-pole', x * T3S, 0, y * T3S, 0, [0.9, 1.25, 0.9]);
    lb.add('detail-crate-small', x * T3S, 1.2, y * T3S, 0, [0.7, 0.6, 0.7]);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), lantern);
    l.position.set(x * T3S, 1.27, y * T3S);
    S3.add(l);
    lanterns.push(l);
  });
  T3.lanternMat = lantern;
  S3.add(lb.done());

  // The market: stalls with striped awnings and goods, the well and the notice board.
  const mb = t3Batch();
  T3.awnings = [];
  TPROPS.forEach(q => {
    const cx = (q.x + q.w / 2) * T3S,
      cz = (q.y + q.h / 2) * T3S;
    if (q.n === 'Well') {
      mb.add('tower-edge', cx, 0, cz, 0, [1.05, 1.4, 1.05]);
      mb.add('structure-pole', cx - 0.55, 0, cz, 0, [1.4, 1.3, 1.4]);
      mb.add('structure-pole', cx + 0.55, 0, cz, 0, [1.4, 1.3, 1.4]);
      mb.add('overhang', cx, 1.25, cz, 0, [1.4, 0.6, 1.6]);
      mb.add('detail-barrel', cx + 0.1, 0.55, cz, 0, 0.8);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 16),
        new THREE.MeshLambertMaterial({ color: 0x2c5a7a, emissive: 0x0a1a2a }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(cx, 0.4, cz);
      S3.add(water);
    } else if (q.n.endsWith('stall')) {
      const sw = (q.w * T3S) / 1,
        sd = q.h * T3S;
      mb.add('structure-poles', cx, 0, cz, 0, [sw, 1.05, sd]);
      mb.add('detail-crate', cx - sw * 0.25, 0, cz, 1, 1.2);
      mb.add('detail-crate-ropes', cx + sw * 0.2, 0, cz + 0.1, 0, 1.1);
      mb.add('detail-barrel', cx + sw * 0.38, 0, cz - 0.2, 0, 1);
      const col = q.n.startsWith('Fruit')
          ? '#b0403a'
          : q.n.startsWith('Cloth')
            ? '#3d5aa0'
            : '#2f7a6a',
        c = document.createElement('canvas');
      c.width = 64;
      c.height = 8;
      const g = ctx2d(c);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#efe4cc' : col;
        g.fillRect(i * 8, 0, 8, 8);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      const aw = new THREE.Mesh(
        new THREE.BoxGeometry(sw + 0.2, 0.05, sd + 0.3),
        new THREE.MeshLambertMaterial({ map: t }),
      );
      aw.position.set(cx, 1.08, cz);
      aw.rotation.x = -0.18;
      aw.castShadow = true;
      S3.add(aw);
    } else {
      mb.add('structure-wall-cross', cx, 0, cz, 0, [q.w * T3S, 0.9, 1]);
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(q.w * T3S * 0.8, 0.35),
        new THREE.MeshLambertMaterial({ color: 0xefe4cc }),
      );
      paper.position.set(cx, 0.55, cz + 0.07);
      S3.add(paper);
    }
  });
  S3.add(mb.done());

  // Beyond the north wall: the portal field with its standing stones.
  const pb = t3Batch(),
    P = TFIX.portal,
    pcx = (P.x + P.w / 2) * T3S,
    pcz = (P.y + P.h / 2) * T3S;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pb.add(
      i % 3 ? 'column' : 'column-damaged',
      pcx + Math.cos(a) * 2.2,
      0,
      pcz + Math.sin(a) * 1.6,
      i,
      [2.6, 1.1 + (i % 2) * 0.3, 2.6],
    );
  }
  S3.add(pb.done());
  const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.13, 8, 32),
      new THREE.MeshLambertMaterial({ color: 0x4a4560 }),
    ),
    swirl = document.createElement('canvas');
  swirl.width = swirl.height = 128;
  const sg = ctx2d(swirl),
    gr = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, '#f4ecff');
  gr.addColorStop(0.35, '#a98cff');
  gr.addColorStop(1, '#3a1d8a');
  sg.fillStyle = gr;
  sg.fillRect(0, 0, 128, 128);
  sg.strokeStyle = 'rgba(255,255,255,.35)';
  sg.lineWidth = 3;
  for (let a = 0; a < 4; a++) {
    sg.beginPath();
    for (let r = 4; r < 64; r += 2) {
      const t = (a * Math.PI) / 2 + r * 0.08;
      sg.lineTo(64 + Math.cos(t) * r, 64 + Math.sin(t) * r);
    }
    sg.stroke();
  }
  const st = new THREE.CanvasTexture(swirl);
  st.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 32),
    new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: 0.92 }),
  );
  ring.position.set(pcx, 1.25, pcz);
  disc.position.set(pcx, 1.25, pcz + 0.01);
  const plight = new THREE.PointLight(0xa070ff, 6, 9, 1.4);
  plight.position.set(pcx, 1.3, pcz + 1);
  S3.add(ring, disc, plight);
  T3.portal = { disc, plight };

  // Banners in the hero's colour, on the gate towers.
  T3.banners = [
    [532, TWALL],
    [668, TWALL],
  ].map(([x, y]) => {
    const geo = new THREE.PlaneGeometry(0.5, 0.8, 6, 1),
      m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })),
      pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.2),
        new THREE.MeshLambertMaterial({ color: 0x4a3322 }),
      );
    pole.position.set(x * T3S, 2.75, y * T3S);
    m.position.set(x * T3S + 0.27, 2.95, y * T3S);
    m.castShadow = true;
    m.userData.base = Float32Array.from(geo.attributes.position.array);
    S3.add(m, pole);
    return m;
  });

  // Fireflies, for summer nights.
  const fg = new THREE.BufferGeometry(),
    fp = new Float32Array(TTREES.length * 2 * 3);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  T3.flies = new THREE.Points(
    fg,
    new THREE.PointsMaterial({
      color: 0xdfff8c,
      size: 0.12,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  S3.add(T3.flies);
}

// ---------- buildings (rebuilt when the plots change) ----------
export const T3HOUSE = {
  // walls: plain stone, plastered, or fortified; storeys; a flat fortified top instead of a roof
  lodge: { wall: 'wall-paint', storeys: 2, roof: '#8a3a2a' },
  guard: { wall: 'wall-fortified', storeys: 2, flat: 1 },
  chamber: { wall: 'wall', storeys: 1, roof: '#6a4aa0' },
  synth: { wall: 'wall', storeys: 1, roof: '#3d6a8a' },
  barracks: { wall: 'wall-fortified', storeys: 1, roof: '#56636e' },
  smithy: { wall: 'wall', storeys: 1, roof: '#4e4440' },
  forge: { wall: 'wall', storeys: 1, roof: '#8a4a3a' },
};
export function t3Places() {
  have(T3);
  const sig = JSON.stringify(
    TW.places.map(q => [
      q.key,
      q.p && q.p.k,
      q.p && (q.p.hp ?? 0) > 0,
      q.empty,
      q.key === 'lodge' && (S.lodge?.hp ?? 0) > 0,
    ]),
  );
  if (sig === T3.sig && T3.builds) return;
  T3.sig = sig;
  if (T3.builds) {
    T3.scene.remove(T3.builds);
    T3.builds.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  const builds = (T3.builds = new THREE.Group());
  T3.glows = [];
  T3.wild = null;
  TW.places.forEach(q => {
    const g = t3Building(q);
    if (!g) return;
    g.userData.q = q;
    builds.add(g);
  });
  T3.scene.add(T3.builds);
}
// One place as a group of merged meshes, or null for ones with nothing standing (empty lots
// get a little fence; the portal and Wildgate are part of the walls and field).
function t3Building(q) {
  const b = t3Batch(),
    k = q.p ? q.p.k : q.key,
    cx = (q.x + q.w / 2) * T3S,
    cz = (q.y + q.h / 2) * T3S,
    wreck =
      (q.p && q.p.hp != null && q.p.hp <= 0) ||
      (q.key === 'lodge' && S.lodge?.hp != null && S.lodge.hp <= 0);
  if (q.portal) return null;
  if (q.gate) {
    if (wildNow().open) {
      const l = new THREE.PointLight(0x9be07a, 4, 6, 1.5);
      l.position.set(cx - 0.6, 1, cz);
      const g = new THREE.Group();
      g.add(l);
      return g;
    }
    return null;
  }
  if (q.empty) {
    const hw = (q.w * T3S) / 2 - 0.3,
      hd = (q.h * T3S) / 2 - 0.4;
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz]) => {
      b.add('fence-wood', cx + sx * (hw - 0.5), 0, cz + sz * hd, 0);
      b.add('fence-wood', cx + sx * hw, 0, cz + sz * (hd - 0.5), 1);
    });
    b.add('detail-crate', cx + hw - 0.8, 0, cz + hd - 0.6, 0, 1.3);
    return b.done();
  }
  if (q.round) {
    // Watchtower and Magic Tower: stacked round tower pieces, the Magic Tower plastered and
    // capped with a pointed roof.
    const s = (q.w * T3S) / 1.1,
      magic = k === 'tower',
      h = wreck ? 1 : magic ? 3 : 2;
    b.add('tower-base', cx, 0, cz, 0, [s, 1, s]);
    for (let i = 1; i < h; i++)
      b.add(magic ? 'tower-paint' : 'tower', cx, i, cz, i, [s * 0.92, 1, s * 0.92]);
    if (wreck) {
      b.add('bricks', cx + 0.6, 1, cz, 0, 2);
      b.add('column-damaged', cx - 0.7, 1, cz + 0.3, 0, 2);
    } else if (!magic) b.add('tower-top', cx, h, cz, 0, [s, 1, s]);
    const g = b.done();
    if (magic && !wreck) {
      have(T3);
      have(T3.mats);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(s * 0.62, 1.8, 8),
        new THREE.MeshLambertMaterial({ map: T3.mats.roof && T3.mats.roof.map, color: 0x6a64d8 }),
      );
      cone.position.set(cx, h + 0.9, cz);
      cone.castShadow = true;
      g.add(cone);
      const orb = new THREE.PointLight(0x9a8cff, 3, 5, 1.5);
      orb.position.set(cx, h + 2, cz);
      g.add(orb);
    }
    t3Windows(g, q, cx, cz + (q.h * T3S) / 2, [0], h);
    return g;
  }
  // A house: W blocks wide and 2 deep (stretched to fit the footprint), the front row with
  // windows and a door, then a gabled roof tinted for the building, or battlements.
  const st = T3HOUSE[k] || { wall: 'wall-paint', storeys: 1, roof: ROOF[k] || '#7a5a3a' },
    W = Math.max(2, Math.round(q.w / 40)),
    D = 2,
    sx = (q.w * T3S) / W,
    sz = (q.h * T3S) / D,
    H = wreck ? 1 : st.storeys,
    win = st.wall === 'wall' ? 'wall-window' : st.wall + '-window',
    door = st.wall === 'wall' ? 'wall-door' : st.wall + '-door',
    mid = Math.floor(W / 2),
    at = (i, z) => [cx + (i + 0.5 - W / 2) * sx, cz + (z + 0.5 - D / 2) * sz],
    wins = [];
  for (let i = 0; i < W; i++)
    for (let z = 0; z < D; z++)
      for (let y = 0; y < H; y++) {
        const [x, zz] = at(i, z),
          front = z === D - 1;
        if (wreck && (i + z) % 3 === 1) {
          b.add('wall-low', x, 0, zz, 0, [sx, 1, sz]);
          continue;
        }
        let n = st.wall;
        if (front && y === 0 && i === mid) n = door;
        else if (front && (i + y) % 2 === (mid % 2 ? 0 : 1)) {
          n = win;
          wins.push([x, y]);
        }
        b.add(n, x, y, zz, front ? 2 : 0, [sx, 1, sz]);
      }
  if (wreck) {
    b.add('bricks', cx - 0.4, 0, cz + 0.6, 1, 2);
    b.add('column-damaged', cx + 0.6, 1, cz, 0, 1.4);
  } else if (st.flat)
    for (let i = 0; i < W; i++) {
      const [x, zf] = at(i, D - 1),
        [, zb] = at(i, 0);
      b.add('battlement', x, H, zf, 2, [sx, 1, sz]);
      b.add('battlement', x, H, zb, 0, [sx, 1, sz]);
    }
  else
    for (let i = 0; i < W; i++)
      for (let z = 0; z < D; z++) {
        const [x, zz] = at(i, z);
        b.add('roof-high-side', x, H, zz, z === D - 1 ? 1 : 3, [sx, 1, sz], st.roof);
      }
  // A chimney on working buildings.
  if (!wreck && (k === 'lodge' || ['forge', 'smithy', 'apoth'].includes(k))) {
    const [x, z] = at(W - 1, 0);
    b.add('tower', x, H, z, 0, [0.35, 1.1, 0.35]);
  }
  // Barrels and crates by the door.
  if (!wreck) {
    const [x, z] = at(mid, D - 1);
    b.add('detail-barrel', x - 0.62, 0, z + sz / 2 + 0.2, 0, 1.2);
    if (W > 2) b.add('detail-crate', x + 0.7, 0, z + sz / 2 + 0.25, 1, 1.2);
  }
  const g = b.done();
  if (!wreck) t3Windows(g, q, null, cz + (q.h * T3S) / 2, wins, H);
  return g;
}
// Warm window panes in front of a building's front windows, lit after dark.
function t3Windows(g, q, cx, fz, wins, H) {
  have(T3);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0 });
  (cx != null ? [[cx, Math.max(0, H - 2)]] : wins).forEach(([x, y]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), mat);
    p.position.set(x, y + 0.55, fz + 0.012);
    g.add(p);
  });
  T3.glows.push(mat);
}
