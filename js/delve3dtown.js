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
      raidGround(g, 0, 0, m.w, m.h, () => true);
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
      color: D3.R.mist?.region === 'frost' ? 0x26374e : D3.R.mist ? 0x102923 : 0x241c15,
    }),
  );
  heath.rotation.x = -Math.PI / 2;
  heath.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  D3.scene.add(heath);
  if (D3.R.road) {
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
