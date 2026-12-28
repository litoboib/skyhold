// A battle's 3D scene: the things that change as a level is explored (doors, chests, torches and
// fires), and the flame's picture. Called by d3Build (js/delve3d.js).
import { goblinFires } from './goblinprops.js';
import { have } from './core.js';
import { T3S } from './dom.js';
import { DCELL } from './delvewalk.js';
import { t3DrawnTex, t3Merge } from './town3dkit.js';
import { D3, d3FogAll, d3Fogged, d3Tex } from './delve3d.js';
import { T3 } from './town3d.js';

// Doors, chests, torches and fires, which change as the level is explored.
export function d3Props() {
  have(D3);
  const view = D3,
    { map: m, mist } = D3.R,
    planks = new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0x9a7a58 }),
    iron = new THREE.MeshLambertMaterial({ color: 0x3a3a40 }),
    gold = d3Fogged(new THREE.MeshLambertMaterial({ color: 0xc9a227, emissive: 0x3a2a00 }));
  (m.doors || []).forEach(d => {
    // A wooden door hung on one side, swinging back when it opens.
    const hinge = new THREE.Group(),
      leaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.12), d3Fogged(planks)),
      w = DCELL * 2 * T3S;
    leaf.position.set(w / 2, 0.525, 0);
    [0.25, 0.8].forEach(y => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.14), d3Fogged(iron));
      band.position.set(w / 2, y, 0);
      hinge.add(band);
    });
    leaf.castShadow = true;
    hinge.add(leaf);
    const g = new THREE.Group();
    g.add(hinge);
    hinge.position.x = -w / 2;
    g.position.set(d.x * T3S, 0, d.y * T3S);
    if (d.vert) g.rotation.y = Math.PI / 2;
    view.scene.add(g);
    view.doors.push({ d, hinge, a: d.open ? 1 : 0 });
  });
  (m.chests || []).forEach(c => {
    if (c.find === 'purse') {
      const bag = new THREE.Group(),
        lid = new THREE.Group();
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 10), gold);
      coin.position.y = 0.39;
      const leather = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 5), planks);
      leather.position.y = 0.21;
      lid.add(leather, coin);
      bag.add(lid);
      bag.position.set(c.x * T3S, 0, c.y * T3S);
      view.scene.add(bag);
      view.chests.push({ c, lid, a: c.open ? 1 : 0 });
      return;
    }
    if (mist) {
      // The existing hinge animation folds the supplies below the ground on collection.
      const pile = new THREE.Group(),
        lid = new THREE.Group(),
        stone = new THREE.MeshLambertMaterial({ color: 0x95a9ad }),
        glow = new THREE.MeshBasicMaterial({ color: 0xa0ffdd });
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.65, 7), planks);
        log.rotation.z = Math.PI / 2;
        log.position.set(-0.25, i === 2 ? 0.28 : 0.11, i === 2 ? -0.6 : -0.7 + i * 0.2);
        const rock = new THREE.Mesh(new THREE.SphereGeometry(0.22, 5, 3), stone);
        rock.position.set(0.23 + 0.15 * (i % 2), 0.12 + 0.1 * i, -0.7 + 0.14 * (i % 2));
        rock.rotation.y = i;
        lid.add(log, rock);
      }
      const lock = new THREE.Mesh(new THREE.SphereGeometry(0.14, 4, 2), glow);
      lock.position.set(0, 0.83, -0.6);
      lock.scale.y = 1.45;
      lid.add(lock);
      t3Merge(lid);
      pile.add(lid);
      pile.position.set(c.x * T3S, 0, c.y * T3S + 0.6);
      view.scene.add(d3FogAll(pile));
      view.chests.push({ c, lid, a: c.open ? 1 : 0 });
      return;
    }
    const g = new THREE.Group(),
      body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.4), d3Fogged(planks)),
      lid = new THREE.Group(),
      top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.42), d3Fogged(planks)),
      band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.44), gold),
      lock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), gold),
      trim = new THREE.Group();
    body.position.y = 0.16;
    body.castShadow = true;
    band.position.y = 0.3;
    top.position.set(0, 0.07, 0.21);
    lid.add(top);
    lid.position.set(0, 0.32, -0.21);
    lock.position.set(0, 0.28, 0.21);
    trim.add(band, lock);
    t3Merge(trim);
    g.add(body, trim, lid);
    g.position.set(c.x * T3S, 0, c.y * T3S);
    view.scene.add(g);
    view.chests.push({ c, lid, a: c.open ? 1 : 0 });
  });
  // Flames: on a torch on the wall underground, on the ground among the ruins in the town.
  // Dozens burn at once, so all the flames are one mesh and all that carries them is another;
  // d3Fires (js/delve3dframe.js) puts in only the burning ones the party has found.
  view.fires = goblinFires(m)
    .concat(view.extraFires || [])
    .map(f => ({ f, on: false }));
  const n = view.fires.length;
  if (!n) return;
  const stick = view.town
      ? new THREE.CylinderGeometry(0.05, 0.05, 0.6, 5)
      : new THREE.BoxGeometry(0.06, 0.32, 0.06),
    wood = view.town
      ? new THREE.MeshLambertMaterial({ color: 0x2a1a10 })
      : d3Fogged(new THREE.MeshLambertMaterial({ color: 0x4a3a2a }));
  if (view.town) stick.rotateZ(Math.PI / 2).translate(0, 0.05, 0);
  else stick.rotateX(0.35).translate(0, 0.8, 0.07);
  const each = view.fires.map(({ f }) => stick.clone().translate(f.x * T3S, 0, f.y * T3S)),
    sticks = new THREE.Mesh(THREE.mergeGeometries(each), wood),
    flames = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        map: d3Flame(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    uv = [],
    ix = [];
  each.concat(stick).forEach(g => g.dispose());
  for (let i = 0; i < n; i++) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    ix.push(...[0, 1, 2, 0, 2, 3].map(k => i * 4 + k));
  }
  flames.geometry.setAttribute('position', new THREE.Float32BufferAttribute(n * 12, 3));
  flames.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  flames.geometry.setIndex(ix);
  // (after the rings under champions, which lie on the ground below them)
  flames.renderOrder = 1;
  // Only some are drawn, and the flames turn to the camera: their bounds say nothing.
  sticks.frustumCulled = flames.frustumCulled = false;
  sticks.visible = flames.visible = false;
  view.scene.add(sticks, flames);
  const index = sticks.geometry.index;
  have(index);
  view.flames = { sticks, flames, all: Array.from(index.array) };
}
// A soft flame, drawn once.
export function d3Flame() {
  have(T3);
  if (T3.flame) return T3.flame;
  return (T3.flame = t3DrawnTex(32, 48, g => {
    const gr = g.createRadialGradient(16, 32, 1, 16, 30, 20);
    gr.addColorStop(0, 'rgba(255,240,180,1)');
    gr.addColorStop(0.35, 'rgba(255,170,60,.9)');
    gr.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(16, 30, 12, 18, 0, 0, 7);
    g.fill();
  }));
}
