// The town in 3D, part 2 of 4 (js/town3d.js starts it): the parts of the town that never
// change (ground, walls, gate, portal, trees), and the buildings on the plots.
// ---------- the town that does not change ----------
import { S, have } from './core.js';
import { T3S } from './dom.js';
import { wildNow } from './wildgate.js';
import { ROOF, TFIX, TLAMPS, TPROPS, TTREES, TW, TWALL, TWH, TWW } from './townwalk.js';
import { twStatic } from './townwalkdraw.js';
import { T3, t3Batch, t3DrawnTex } from './town3d.js';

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
  // Reuse the same ironwork meshes across town, with one draw per part.
  const frame = new THREE.MeshLambertMaterial({ color: 0x513827 });
  const iron = (geometry, height) => {
    const copies = TLAMPS.map(([x, y]) => geometry.clone().translate(x * T3S, height, y * T3S));
    const batch = new THREE.Mesh(THREE.mergeGeometries(copies), frame);
    geometry.dispose();
    copies.forEach(piece => piece.dispose());
    S3.add(batch);
  };
  iron(new THREE.CylinderGeometry(0.09, 0.15, 0.23, 8), 0.115);
  iron(new THREE.CylinderGeometry(0.18, 0.095, 0.1, 6), 1.15);
  iron(new THREE.CylinderGeometry(0.025, 0.21, 0.16, 6), 1.56);
  const glass = new THREE.CylinderGeometry(0.145, 0.125, 0.29, 6);
  TLAMPS.forEach(([x, y]) => {
    lb.add('structure-pole', x * T3S, 0, y * T3S, 0, [0.9, 1.25, 0.9]);

    const l = new THREE.Mesh(glass, lantern);
    l.position.set(x * T3S, 1.34, y * T3S);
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
        t = t3DrawnTex(
          64,
          8,
          g => {
            for (let i = 0; i < 8; i++) {
              g.fillStyle = i % 2 ? '#efe4cc' : col;
              g.fillRect(i * 8, 0, 8, 8);
            }
          },
          { nearest: true },
        );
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
    st = t3DrawnTex(128, 128, sg => {
      const gr = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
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
    });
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
// Sizes for houses from the village kit: a wall piece's width and a storey's height on the map,
// wall thickness (as a scale of the piece), and how steep roofs are (1 = the kit's own pitch).
const V3 = { mod: 0.8, storey: 1.3, thick: 0.4, pitch: 0.55, eaves: 0.25 };
// The village kit's wall pieces: plastered for painted walls, uneven brick for stone ones.
export const V3WALL = {
  Plaster: {
    plain: 'v:Wall_Plaster_Straight',
    window: 'v:Wall_Plaster_Window_Wide_Flat',
    door: 'v:Wall_Plaster_Door_Flat',
  },
  UnevenBrick: {
    plain: 'v:Wall_UnevenBrick_Straight',
    window: 'v:Wall_UnevenBrick_Window_Wide_Flat',
    door: 'v:Wall_UnevenBrick_Door_Flat',
  },
};
export const T3HOUSE = {
  // walls: plastered or brick (V3WALL); storeys; a flat top with battlements instead of a roof
  lodge: { wall: 'Plaster', storeys: 2, roof: '#8a3a2a' },
  guard: { wall: 'UnevenBrick', storeys: 2, flat: 1 },
  chamber: { wall: 'UnevenBrick', storeys: 1, roof: '#6a4aa0' },
  synth: { wall: 'UnevenBrick', storeys: 1, roof: '#3d6a8a' },
  barracks: { wall: 'UnevenBrick', storeys: 1, roof: '#56636e' },
  smithy: { wall: 'UnevenBrick', storeys: 1, roof: '#4e4440' },
  forge: { wall: 'UnevenBrick', storeys: 1, roof: '#8a4a3a' },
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
  // A house from the village kit (Quaternius): wall pieces 2 m wide and 3.12 m tall, scaled down
  // and stretched so a whole number of them fits each side of the footprint; windows and a door
  // in the front, a few windows on the sides, then a tiled gabled roof tinted for the building, or
  // a flat top with battlements.
  const st = T3HOUSE[k] || { wall: 'Plaster', storeys: 1, roof: ROOF[k] || '#7a5a3a' },
    fw = q.w * T3S,
    fd = q.h * T3S,
    W = Math.max(2, Math.round(fw / V3.mod)),
    D = Math.max(2, Math.round(fd / V3.mod)),
    kx = fw / W / 2,
    kz = fd / D / 2,
    ky = V3.storey / 3.12,
    kd = V3.thick,
    H = wreck ? 1 : st.storeys,
    top = H * V3.storey,
    brick = st.wall !== 'Plaster',
    vw = V3WALL[st.wall],
    mid = Math.floor(W / 2),
    wins = [],
    // Sides: [first piece centre x, z, step x, z, turn, pieces, width scale]
    sides = [
      [cx - fw / 2 + kx, cz + fd / 2 - 0.1 * kd, 2 * kx, 0, 0, W, kx],
      [cx + fw / 2 - kx, cz - fd / 2 + 0.1 * kd, -2 * kx, 0, 2, W, kx],
      [cx + fw / 2 - 0.1 * kd, cz + fd / 2 - kz, 0, -2 * kz, 1, D, kz],
      [cx - fw / 2 + 0.1 * kd, cz - fd / 2 + kz, 0, 2 * kz, 3, D, kz],
    ];
  sides.forEach(([x0, z0, dx, dz, r, n, kw], side) => {
    // the way the wall faces, to set window glass and doors just inside its outer face
    const ox = r === 1 ? 1 : r === 3 ? -1 : 0,
      oz = r === 0 ? 1 : r === 2 ? -1 : 0,
      sc = [kw, ky, kd];
    for (let i = 0; i < n; i++)
      for (let y = 0; y < H; y++) {
        const x = x0 + dx * i,
          z = z0 + dz * i,
          yy = y * V3.storey,
          front = side === 0;
        if (wreck) {
          if ((i + side) % 3 !== 1) b.add(vw.plain, x, 0, z, r, [kw, ky * 0.4, kd]);
          continue;
        }
        let piece = vw.plain;
        if (front && y === 0 && i === mid) {
          piece = vw.door;
          b.add('v:Door_1_Flat', x - 0.53 * kw * (r === 0 ? 1 : -1), yy, z - 0.1 * kd * oz, r, sc);
        } else if (
          front ? (i + y) % 2 === (mid % 2 ? 0 : 1) : side > 1 && n > 2 && (i + y) % 2 === 1
        ) {
          piece = vw.window;
          b.add('v:Window_Wide_Flat1', x - 0.1 * kd * ox, yy, z - 0.1 * kd * oz, r, sc);
          if (front) wins.push([x, yy + 1.73 * ky, z - 0.1 * kd + 0.02, kw]);
        } else if (!brick && y > 0) piece = 'v:Wall_Plaster_WoodGrid';
        b.add(piece, x, yy, z, r, sc);
      }
  });
  // timber posts hide the joins at the corners
  if (!wreck)
    [-1, 1].forEach(sx =>
      [-1, 1].forEach(sz =>
        b.add('v:Corner_Exterior_Wood', cx + (sx * fw) / 2, 0, cz + (sz * fd) / 2, 0, [
          0.8,
          top / 3,
          0.8,
        ]),
      ),
    );
  if (wreck) {
    [
      [-0.5, 0.7, 1.6],
      [0.3, 0.9, 1.3],
      [0.8, 0.5, 1.8],
      [-0.9, 0.2, 1.5],
    ].forEach(([x, z, s], i) =>
      b.add(i % 2 ? 'v:Prop_Brick1' : 'v:Prop_Brick2', cx + x, 0.05, cz + z, i, s),
    );
    b.add('bricks', cx - 0.4, 0, cz + 0.2, 1, 1.6);
    b.add('column-damaged', cx + 0.6, 0.5, cz - 0.2, 0, 1.2);
  } else if (st.flat) {
    // a paved flat top with battlements round its edge
    for (let i = 0; i < W; i++)
      for (let j = 0; j < D; j++)
        b.add(
          'v:Floor_UnevenBrick',
          cx - fw / 2 + kx * (2 * i + 1),
          top,
          cz - fd / 2 + kz * (2 * j + 1),
          0,
          [kx, 1, kz],
        );
    // (a battlement piece stands 0.3 to 0.6 out from its centre, on its back side)
    for (let i = 0; i < W; i++) {
      const x = cx - fw / 2 + kx * (2 * i + 1);
      b.add('battlement', x, top, cz + fd / 2 - 0.6, 2, [2 * kx, 1, 1]);
      b.add('battlement', x, top, cz - fd / 2 + 0.6, 0, [2 * kx, 1, 1]);
    }
    for (let j = 0; j < D; j++) {
      const z = cz - fd / 2 + kz * (2 * j + 1);
      b.add('battlement', cx + fw / 2 - 0.6, top, z, 3, [2 * kz, 1, 1]);
      b.add('battlement', cx - fw / 2 + 0.6, top, z, 1, [2 * kz, 1, 1]);
    }
  } else {
    // the roof's ridge runs along the front; tile gables close its ends
    // (the gable is 4 m across under the roof's 5.5 m; the roof's eaves hang V3.eaves out)
    const kg = fd / 4,
      kh = kg * V3.pitch,
      kr = (fd + 2 * V3.eaves) / 5.51;
    // a long roof is several pieces, so its tiles keep their size; each overlaps the next a
    // little, every other one raised a touch so the overlap does not flicker
    const n = Math.max(1, Math.round(fw / (fd + 1))),
      len = (fw + V3.eaves) / n;
    for (let i = 0; i < n; i++)
      b.add(
        'v:Roof_RoundTiles_4x4',
        cx - (fw + V3.eaves) / 2 + len * (i + 0.5),
        top + 0.3 * kh + (i % 2) * 0.03,
        cz,
        1,
        [kr, kh, (len + (n > 1 ? 0.35 : 0)) / 5.56],
        st.roof,
      );
    b.add('v:Roof_Front_Brick4', cx + fw / 2 - 0.1 * kd, top, cz, 1, [kg, kh, kd]);
    b.add('v:Roof_Front_Brick4', cx - fw / 2 + 0.1 * kd, top, cz, 3, [kg, kh, kd]);
  }
  // A chimney on working buildings.
  if (!wreck && (k === 'lodge' || ['forge', 'smithy', 'apoth'].includes(k)))
    b.add('v:Prop_Chimney2', cx + fw / 2 - 0.55, top - 0.3, cz - fd / 4, 0, [0.45, 0.5, 0.45]);
  // Ivy on the lodge, barrels and crates by the door.
  if (!wreck) {
    const x = cx - fw / 2 + kx * (2 * mid + 1),
      z = cz + fd / 2;
    if (k === 'lodge') b.add('v:Prop_Vine2', cx - fw / 2 + 0.5, top, z + 0.02, 0, 0.5);
    b.add('detail-barrel', x - 0.62, 0, z + 0.3, 0, 1.2);
    if (W > 2) b.add('v:Prop_Crate', x + 0.72, 0, z + 0.3, 0, 0.42);
  }
  const g = b.done();
  if (!wreck) t3Windows(g, q, null, 0, wins, H);
  return g;
}
// Warm light behind a building's front windows, lit after dark. A house passes its windows as
// [x, y, z, width scale]; a round tower gets one window above the door.
function t3Windows(g, q, cx, fz, wins, H) {
  have(T3);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0 });
  if (cx != null) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), mat);
    p.position.set(cx, Math.max(0, H - 2) + 0.55, fz + 0.012);
    g.add(p);
  } else
    wins.forEach(([x, y, z, kw]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0 * kw, (1.26 * V3.storey) / 3.12), mat);
      p.position.set(x, y, z);
      g.add(p);
    });
  T3.glows.push(mat);
}
