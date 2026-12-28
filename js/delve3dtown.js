// A battle's 3D scene: open ground: the goblin-held town with its ruined houses, and the painted
// ground every open map lies on (d3GroundTex). Called by d3Build (js/delve3d.js).
import { have } from './core.js';
import { R, raidRng } from './raid.js';
import { raidGround } from './raidground.js';
import { t3Batch, t3DrawnTex, t3Merge } from './town3dkit.js';
import { D3, d3Apart, d3FogAll, d3Fogged, d3Tex } from './delve3d.js';
import { RAID } from './dungeons.js';
import { T3S } from './dom.js';
import { d3Snow } from './delve3dpaint.js';
import { townModel } from './openingstage.js';
import { t3Free } from './town3dfree.js';
import { T3 } from './town3d.js';

// Level 1: the goblin-held town at night. The ground is the 2D painting (road, plazas, burnt
// earth) laid flat; the houses are roofless ruins, the town hall still stands.
// The open map's ground, drawn at half size, then more drawn on it by extra(g) in map units.
/** @param {(g: CanvasRenderingContext2D) => void} extra */
export function d3GroundTex(extra) {
  have(D3);
  const m = D3.R.map;
  // (For a battle still to come nothing is seen of it: js/ahead.js.)
  if (D3.R !== R) return t3DrawnTex(1, 1, () => {}, { sharp: true });
  return t3DrawnTex(
    Math.round(m.w / 2),
    Math.round(m.h / 2),
    g => {
      g.setTransform(0.5, 0, 0, 0.5, 0, 0);
      raidGround(g, 0, 0, m.w, m.h, () => true, true);
      extra(g);
    },
    { sharp: true },
  );
}
export function d3Town() {
  have(D3);
  have(T3);
  const m = D3.R.map,
    tex = d3GroundTex(g =>
      m.houses.forEach(h => {
        g.save();
        g.translate(h.x, h.y);
        g.rotate(h.rot);
        // Burnt ground, darkest in the middle, with a soft and rounded edge.
        g.fillStyle = '#241d1840';
        for (let o = 12; o >= -8; o -= 3) {
          g.beginPath();
          g.roundRect(-h.w / 2 - o, -h.h / 2 - o, h.w + o * 2, h.h + o * 2, 14 + o);
          g.fill();
        }
        g.restore();
      }),
    );
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S, m.h * T3S),
    d3Fogged(new THREE.MeshLambertMaterial({ map: tex })),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((m.w * T3S) / 2, 0, (m.h * T3S) / 2);
  ground.receiveShadow = true;
  D3.scene.add(ground);
  // Dark heath beyond the town's edge, so the view never ends in a black void.
  const heath = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S * 4, m.h * T3S * 3),
    new THREE.MeshBasicMaterial({
      color: m.daylight
        ? 0x92954d
        : D3.R.mist?.region === 'frost'
          ? 0x26374e
          : D3.R.mist
            ? 0x102923
            : 0x241c15,
    }),
  );
  heath.rotation.x = -Math.PI / 2;
  heath.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  D3.scene.add(heath);
  if (D3.R.road) {
    // Keep the lookout readable beyond the lantern, without changing fog or sight.
    if (m.daylight && D3.hemi && D3.lamp && D3.spot && D3.rim) {
      D3.hemi.color.set(0xfff5de);
      D3.hemi.groundColor.set(0xa99574);
      D3.hemi.intensity = 1.85;
      D3.lamp.visible = D3.spot.visible = false;
      D3.rim.color.set(0xffddaa);
      D3.rim.intensity = 1.65;
    }
    if (m.fork && D3.hemi) {
      D3.hemi.color.set(0xc4dfd5);
      D3.hemi.groundColor.set(0x65543c);
      D3.hemi.intensity = 1.45;
      D3.rim?.color.set(0x87ddc7);
    }
    if (m.blocks) return fieldProps(m);
    const wall = t3Batch();
    for (const p of m.walls)
      wall.add('wall-fortified', p.x * T3S, 0, p.y * T3S, 0, [100 * T3S, 1, 100 * T3S]);
    if (m.walls.length) D3.scene.add(d3FogAll(wall.done(), true));
    return;
  }
  if (D3.R.mist) {
    const frost = D3.R.mist.region === 'frost';
    const woods = t3Batch(),
      wall = t3Batch();
    m.trees.forEach((p, i) => woods.add('tree-large', p.x * T3S, 0, p.y * T3S, i % 4, p.s));
    for (let x = 0.5; x < m.w * T3S; x++)
      if (Math.abs((x % ((m.divide || m.w) * T3S)) - ((m.divide || m.w) * T3S) / 2) > 1.6)
        wall.add('wall-fortified', x, 0, (m.h + 14) * T3S, 2, [1, 0.7, 0.6]);
    D3.scene.add(d3FogAll(woods.done(), true));
    d3Apart(d3FogAll(wall.done(), true));
    if (frost || m.divide) {
      // Low-poly ice formations and snow banks, merged into two draws.
      const ice = new THREE.Group(),
        blue = new THREE.MeshLambertMaterial({ color: 0x72bede }),
        snow = new THREE.MeshLambertMaterial({ color: 0xe4f5ff });
      m.trees.forEach((p, i) => {
        if (m.divide && p.x < m.divide) return;
        const bank = new THREE.Mesh(new THREE.SphereGeometry(0.85, 7, 4), snow);
        bank.scale.set(p.s, 0.24, p.s * 0.8);
        bank.position.set(p.x * T3S, 0, p.y * T3S);
        ice.add(bank);
        if (i % 3) return;
        for (let j = 0; j < 3; j++) {
          const shard = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.62 + p.s * 0.5, 5), blue);
          shard.position.set(p.x * T3S + 0.4 + j * 0.19, 0.32, p.y * T3S + 0.24);
          shard.rotation.z = (1 - j) * 0.38;
          ice.add(shard);
        }
      });
      t3Merge(ice);
      D3.scene.add(d3FogAll(ice, true));
      D3.snow = d3Snow(D3.scene, (m.divide || 0) * T3S);
    }
    D3.hemi?.color.set(frost ? 0x94bbef : 0x83ada3);
    D3.rim?.color.set(frost ? 0xd6faff : 0x87ddc7);
    return;
  }
  // Ruined houses: broken stone walls of uneven height, a charred beam or two.
  const rnd = raidRng(99),
    wm = new THREE.MeshLambertMaterial({ map: d3Tex('cobblestone'), color: 0x7a7068 }),
    bm = new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0x3a2a20 }),
    ruins = new THREE.Group();
  m.houses.forEach(h => {
    const hg = new THREE.Group(),
      w = h.w * T3S,
      d = h.h * T3S,
      seg = 0.5;
    [
      [0, -d / 2, w, 0],
      [0, d / 2, w, 0],
      [-w / 2, 0, d, 1],
      [w / 2, 0, d, 1],
    ].forEach(([x, z, len, side]) => {
      for (let t = -len / 2; t < len / 2 - 0.01; t += seg) {
        const ht = rnd() < 0.25 ? 0 : 0.15 + rnd() * 0.85 * (1 - h.br * 0.5);
        if (!ht) continue;
        const l = Math.min(seg, len / 2 - t),
          b = new THREE.Mesh(new THREE.BoxGeometry(side ? 0.16 : l, ht, side ? l : 0.16), wm);
        b.position.set(side ? x : t + l / 2, ht / 2, side ? t + l / 2 : z);
        b.castShadow = b.receiveShadow = true;
        hg.add(b);
      }
    });
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.08, 0.1), bm);
      b.position.set(0, 0.25 + i * 0.3, (i - 0.5) * d * 0.4);
      b.rotation.set(0.2, 0.3 * (i - 0.5), 0.35 * (i ? 1 : -1));
      b.castShadow = true;
      hg.add(b);
    }
    hg.position.set(h.x * T3S, 0, h.y * T3S);
    hg.rotation.y = -h.rot;
    ruins.add(hg);
  });
  // The warchief's throne, banners and drums before the town hall.
  const om = new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0x8a6248 });
  for (const o of m.solid || []) {
    if (o.what === 'hall') continue;
    const w = o.w * T3S,
      /** @type {(wide: number, tall: number, deep: number, x: number, y: number, z: number) => void} */
      box = (wide, tall, deep, x, y, z) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(wide, tall, deep), om);
        b.position.set(o.x * T3S + x, y + tall / 2, o.y * T3S + z);
        b.castShadow = b.receiveShadow = true;
        ruins.add(b);
      };
    if (o.what === 'throne') {
      box(w * 0.6, 0.6, 1, 0, 0, 0.2);
      box(w * 0.6, 2, 0.25, 0, 0, -0.45);
    } else if (o.what === 'banner') {
      for (const side of [-1, 1]) box(0.14, 2.8, 0.14, side * w * 0.45, 0, 0);
      box(w * 0.9, 1.1, 0.06, 0, 1.6, 0);
    } else box(w * 0.8, 0.75, w * 0.8, 0, 0, 0);
  }
  t3Merge(ruins); // hundreds of wall pieces, drawn as two
  D3.scene.add((D3.ruins = d3FogAll(ruins))); // (until js/goblinprops.js has its models)
  // The town hall at the north end, and the town wall with its broken gate at the south.
  const th = m.camps[m.camps.length - 1],
    b = t3Batch(),
    hx = th.x * T3S,
    hz = (th.y - 175) * T3S; // (townHall in js/townwalls.js)
  for (let i = 0; i < 6; i++)
    for (let z = 0; z < 2; z++) {
      const x = hx + (i - 2.5) * 1.08,
        zz = hz + (z - 0.5) * 1.37;
      b.add(
        z && i === 2 ? 'wall-door' : z && i % 2 ? 'wall-window' : 'wall',
        x,
        0,
        zz,
        z ? 2 : 0,
        [1.08, 1.2, 1.37],
      );
      b.add('roof-high-side', x, 1.2, zz, z ? 1 : 3, [1.08, 1, 1.37], '#5a3a2a');
    }
  d3Apart(d3FogAll(b.done()));
  const wall = t3Batch();
  // Just past the bottom edge of the map: champions may walk to within 20 of the edge (and start
  // 30 from it), so a wall inside the edge would have them standing in it.
  const W = RAID.w * T3S,
    Z = (RAID.h + 14) * T3S;
  for (let x = 0.5; x < W; x += 1)
    if (Math.abs(x - W / 2) > 1.6)
      // Beside the gap, the wall steps down to half height.
      wall.add('wall-fortified', x, 0, Z, 2, [1, Math.abs(x - W / 2) < 2.6 ? 0.45 : 0.9, 0.6]);
  d3Apart(d3FogAll(wall.done()));
  const stones = t3Batch();
  m.rubble.forEach(
    (r, i) => i % 4 || stones.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.3 + r.s * 0.05),
  );
  D3.scene.add(d3FogAll(stones.done()));
}

// One visible batch per reserved footprint. Reuse the woodland kit, broken
// masonry and the opening street's plank, crate and wheel shapes.
function fieldProps(m) {
  have(D3);
  const view = D3,
    lots = new Map();
  const rnd = raidRng(313);
  for (const b of m.blocks.concat(m.dressing || [])) {
    const g = new THREE.Group(),
      w = b.w * T3S,
      h = b.h * T3S;
    g.position.set(b.x * T3S, 0, b.y * T3S);
    if (b.kind === 'thicket') {
      // Cluster trees and low foliage into one kit batch per blocked patch.
      const batch = t3Batch();
      const step = 100 * T3S;
      for (let x = step / 2; x < w; x += step)
        for (let z = step / 2; z < h; z += step) {
          const u = x - w / 2,
            v = z - h / 2;
          const south = (b.y * T3S + v) / step;
          const density = Math.min(1, 0.32 + (30 - south) * 0.07);
          if (rnd() < density)
            batch.add(
              'tree-large',
              u + rnd() - 0.5,
              0,
              v + rnd() - 0.5,
              rnd() * 4,
              0.74 + rnd() * 0.49,
            );
          for (let j = 0; j < 1 + density * 2; j++) {
            const a = 0.63 + rnd() * 0.35;
            batch.add(
              'tree-large',
              u + (rnd() - 0.5) * 1.55,
              0,
              v + (rnd() - 0.5) * 1.55,
              rnd() * 4,
              [a, 0.22 + rnd() * 0.17, a],
            );
          }
        }
      g.add(batch.done());
    } else if (b.kind === 'trees') {
      const batch = t3Batch();
      for (let j = 0; j < (w * h) / 2.7; j++)
        batch.add(
          'tree-large',
          (rnd() - 0.5) * (w - 1),
          0,
          (rnd() - 0.5) * (h - 1),
          rnd() * 4,
          0.65 + rnd() * 0.52,
        );
      g.add(batch.done());
    } else {
      const mats = new Map();
      function add(geo, c, x, y, z, turn = 0) {
        if (!mats.has(c)) mats.set(c, new THREE.MeshLambertMaterial({ color: c }));
        const mesh = new THREE.Mesh(geo, mats.get(c));
        mesh.position.set(x, y, z);
        mesh.rotation.y = turn;
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
        return mesh;
      }
      const box = (x, y, z, a, d, e, c, turn = 0) =>
        add(new THREE.BoxGeometry(a, d, e), c, x, y, z, turn);
      const wood = 0x966239,
        dark = 0x533b29;
      if (b.kind === 'fence') {
        const l = Math.max(w, h);
        if (h > w) g.rotation.y = Math.PI / 2;
        for (let j = 0.1; j < l; j += 0.9)
          box(j - l / 2, 0.36, 0, 0.12, 0.73 + rnd() * 0.12, 0.13, dark, rnd() * 0.3);
        for (const y of [0.25, 0.56]) box(0, y, 0, l, 0.11, 0.09, wood);
      } else if (b.kind === 'ruined') {
        for (const s of [-1, 1]) {
          for (let j = 0.4; j < w; j += 0.8) {
            const a = 0.45 + rnd() * 0.83;
            box(j - w / 2, a / 2, s * (h / 2 - 0.28), 0.78, a, 0.45, 0x8c8172);
          }
          for (let j = 0.38; j < h; j += 0.78) {
            const a = 0.5 + rnd();
            box(s * (w / 2 - 0.27), a / 2, j - h / 2, 0.4, a, 0.76, 0x766d63);
          }
          box(s * w * 0.2, 0.31, 0, 0.18, 0.24, h * 0.86, dark, s * 0.32);
        }
      } else if (b.kind === 'cart') {
        for (let i = -2; i <= 2; i++) box(0, 0.52, i * 0.24, 2.6, 0.13, 0.22, wood);
        for (const s of [-1, 1]) {
          box(0, 0.8, s * 0.6, 2.6, 0.49, 0.09, dark);
          box(1.6, 0.41, s * 0.45, 1.65, 0.1, 0.1, wood);
          add(
            new THREE.CylinderGeometry(0.48, 0.48, 0.16, 12),
            dark,
            -0.25,
            0.48,
            s * 0.77,
          ).rotation.x = Math.PI / 2;
          box(-0.25, 0.48, s * 0.87, 0.15, 0.15, 0.15, wood);
        }
      } else if (b.kind === 'tent') {
        for (const sign of [-1, 1])
          box(0, 0.72, sign * 0.51, w * 0.93, 0.12, 1.75, wood).rotation.x = sign * 0.94;
      } else if (b.kind === 'campfire') {
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4;
          box(Math.cos(a) * 0.67, 0.12, Math.sin(a) * 0.67, 0.4, 0.26, 0.37, 0x786e63, a);
        }
        for (const a of [-0.7, 0.7]) box(0, 0.16, 0, 1, 0.18, 0.19, dark, a);
      } else if (b.kind === 'crates') {
        for (let j = 0; j < 4; j++)
          box(
            (j % 2) - 0.5,
            0.43,
            Math.floor(j / 2) - 0.5,
            0.86,
            0.86,
            0.86,
            j % 2 ? wood : dark,
            rnd() * 0.26,
          );
      } else {
        const stone = b.kind === 'rocks';
        for (let j = 0; j < (w * h) / 1.15; j++) {
          const size = 0.48 + rnd() * 0.37;
          add(
            new THREE.SphereGeometry(size, 6, 4),
            stone ? 0x948978 : j % 2 ? 0x69783a : 0x536d3a,
            (rnd() - 0.5) * (w - 1),
            0.23,
            (rnd() - 0.5) * (h - 1),
            rnd() * 5,
          ).scale.y = stone ? 1.1 : 0.76;
        }
      }
      t3Merge(g);
    }
    d3Apart(d3FogAll(g, true));
    if (!lots.has(b.kind)) lots.set(b.kind, []);
    lots.get(b.kind).push({ g, w, h, part: view.apart[view.apart.length - 1] });
  }
  // Keep the built-in scenery in the single file and while downloads are pending.
  for (const [kind, name] of Object.entries({
    fence: 'broken-fence',
    cart: 'goods-cart',
    bushes: 'flower-bush',
    rocks: 'flat-rock',
    ...m.models,
  })) {
    if (!lots.has(kind)) continue;
    townModel(name).then(model => {
      if (!model) return;
      if (view.scene.userData.gone) return t3Free(model);
      dressLots(kind, lots.get(kind), model);
    });
  }
  const waiting = [
    ['ruined', 'goblin-ruin'],
    ['crates', 'goblin-loot'],
    ['tent', 'goblin-tent'],
    ['campfire', 'goblin-campfire'],
  ];
  view.scene.userData.fieldDress = () => {
    for (let i = waiting.length - 1; i >= 0; i--) {
      const [kind, name] = waiting[i],
        source = T3?.rigs?.[name]?.scene;
      if (!source) continue;
      if (lots.has(kind)) dressLots(kind, lots.get(kind), source);
      waiting.splice(i, 1);
    }
    if (!waiting.length) view.scene.userData.fieldDress = null;
  };
}

// Fit copies inside their reserved ground, sharing the source geometry and textures.
function dressLots(kind, lots, source) {
  const model = source.clone();
  model.traverse(o => {
    if (!o.isMesh) return;
    o.material = d3Fogged(new THREE.MeshLambertMaterial({ map: o.material.map }), true);
    o.castShadow = o.receiveShadow = true;
  });
  const box = new THREE.Box3().setFromObject(model),
    size = box.getSize(new THREE.Vector3()),
    mid = box.getCenter(new THREE.Vector3());
  model.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z));
  const rnd = raidRng(173);
  for (const { g, w, h, part } of lots) {
    for (const child of [...g.children]) {
      g.remove(child);
      child.traverse(o => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
    g.rotation.y = 0;
    const scatter = kind === 'rocks' || kind === 'bushes';
    const nx = scatter ? Math.max(1, Math.round(w / (100 * T3S))) : 1,
      nz = scatter ? Math.max(1, Math.round(h / (100 * T3S))) : 1;
    const turn = kind === 'cart' || (kind === 'fence' && h > w);
    for (let x = 0; x < nx; x++)
      for (let z = 0; z < nz; z++) {
        const obj = new THREE.Group();
        obj.name = 'fields-' + kind;
        obj.add(model.clone());
        const a = (turn ? h : w) / nx,
          b = (turn ? w : h) / nz;
        const scale = Math.min(a / size.x, b / size.z);
        if (scatter) {
          obj.scale.setScalar(scale * (0.68 + rnd() * 0.17));
          obj.rotation.y = rnd() * Math.PI * 2;
          obj.position.set(
            (x + 0.42 + rnd() * 0.16) * a - w / 2,
            0,
            (z + 0.42 + rnd() * 0.16) * b - h / 2,
          );
        } else {
          if (turn) obj.rotation.y = Math.PI / 2;
          obj.scale.set(
            a / size.x,
            Math.min(scale, (kind === 'ruined' ? 2.3 : 1.55) / size.y),
            kind === 'fence' ? Math.min(scale, b / size.z) : b / size.z,
          );
        }
        g.add(obj);
      }
    if (kind === 'rocks' && w >= 10) {
      const scrub = t3Batch();
      for (let i = 0; i < 18; i++)
        scrub.add('tree-large', (rnd() - 0.5) * (w - 1), 0, (rnd() - 0.5) * (h - 1), rnd() * 4, [
          0.78,
          0.36 + rnd() * 0.36,
          0.78,
        ]);
      g.add(d3FogAll(scrub.done(), true));
    }
    g.updateMatrixWorld(true);
    part.box.setFromObject(g).expandByScalar(2);
  }
}
