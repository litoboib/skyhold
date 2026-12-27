// What monsters with a model of their own carry: the goblin's dagger, the archer's bow, the knight's
// sword and shield, the warchief's cleaver and war horn (models too, see MODELS; made here until those
// have come). Each
// lies in the hand that holds it: along y the way the arm points, along z the thumb. One shape for
// all who carry it. Only to be seen (js/ownmoves.js has their moves).
import { T3 } from './town3d.js';
/** @typedef {[number, number]} Spot (y, z), in metres */
/** @typedef {{ rod?: [Spot, Spot, number, number?], slab?: Spot[], thick?: number, col: number[] }} Part
 * rod: from, to, how thick it is there (and at its end); slab: a flat shape with this outline. */
const WOOD = [0.3, 0.17, 0.08],
  IRON = [0.2, 0.19, 0.19],
  EDGE = [0.5, 0.49, 0.47],
  WRAP = [0.36, 0.12, 0.07];
/** @type {Spot[]} */
const BOW = [[-0.13, 0.4], [0, 0.22], [0.04, 0], [0, -0.22], [-0.13, -0.4]]; // prettier-ignore
/** @type {Record<string, Part[]>} */
const ARMS = {
  bow: [
    ...BOW.slice(1).map((p, i) => ({
      rod: /** @type {[Spot, Spot, number]} */ ([BOW[i], p, 0.022]),
      col: WOOD,
    })),
    { rod: [BOW[0], BOW[4], 0.006], col: [0.75, 0.7, 0.55] },
  ],
  string: [{ rod: [[-0.15, 0.4], [-0.15, -0.4], 0.006], col: [0.75, 0.7, 0.55] }], // prettier-ignore
  dagger: [
    { rod: [[0, -0.08], [0, 0.07], 0.018], col: WRAP }, // prettier-ignore
    { slab: [[-0.035, 0.07], [0.035, 0.07], [0.03, 0.24], [0, 0.32], [-0.03, 0.24]], thick: 0.016, col: EDGE }, // prettier-ignore
  ],
  sword: [
    { rod: [[0, -0.1], [0, 0.1], 0.02], col: WRAP }, // prettier-ignore
    { rod: [[-0.09, 0.1], [0.09, 0.1], 0.02], col: IRON }, // prettier-ignore
    { slab: [[-0.04, 0.1], [0.04, 0.1], [0.05, 0.5], [0, 0.62], [-0.04, 0.52]], thick: 0.018, col: EDGE }, // prettier-ignore
  ],
  // A hinge torn off a gate: a long iron slab with a bright edge, on a handle for two hands.
  cleaver: [
    { rod: [[0, -0.34], [0, 0.36], 0.032], col: WOOD }, // prettier-ignore
    { rod: [[0, -0.22], [0, 0.1], 0.038], col: WRAP }, // prettier-ignore
    { rod: [[0, -0.38], [0, -0.32], 0.05], col: IRON }, // prettier-ignore
    { slab: [[-0.07, 0.28], [0.1, 0.28], [0.24, 0.45], [0.27, 1.02], [0.1, 1.14], [-0.02, 1.02], [-0.07, 1.1]], thick: 0.05, col: IRON }, // prettier-ignore
    { slab: [[0.18, 0.36], [0.28, 0.44], [0.32, 1.03], [0.2, 1.08], [0.24, 0.98], [0.21, 0.46]], thick: 0.03, col: EDGE }, // prettier-ignore
    ...[0.45, 0.68, 0.91].map(z => ({
      rod: /** @type {[Spot, Spot, number]} */ ([[0.05, z - 0.03], [0.05, z + 0.03], 0.045]), // prettier-ignore
      col: [0.09, 0.08, 0.08],
    })),
  ],
  horn: [
    { rod: [[-0.05, -0.16], [0, 0], 0.02, 0.035], col: [0.2, 0.14, 0.09] }, // prettier-ignore
    { rod: [[0, 0], [0.09, 0.14], 0.035, 0.06], col: [0.62, 0.52, 0.36] }, // prettier-ignore
    { rod: [[0.09, 0.14], [0.24, 0.23], 0.06, 0.1], col: [0.72, 0.62, 0.45] }, // prettier-ignore
  ],
};
// Those with a model of their own (assets/packs): it stands upright, its back or edge to the left.
// tall: how long it is in the hand; grip: where the hand holds it (to the side, up), as shares of its
// height; flip: its edge is on the right; roll: turned so far in the hand; plus: what is still made here. Until it has come, the one
// above is carried.
/** @typedef {{ pack: string, tall: number, grip: Spot, flip?: boolean, roll?: number, plus?: string }} Model */
/** @type {Record<string, Model>} */
const MODELS = {
  bow: { pack: 'goblin-bow', tall: 0.85, grip: [-0.08, 0.5], plus: 'string' },
  dagger: { pack: 'goblin-dagger', tall: 0.42, grip: [0, 0.22] },
  sword: { pack: 'goblin-sword', tall: 0.72, grip: [0, 0.2], flip: true },
  cleaver: { pack: 'goblin-cleaver', tall: 1.5, grip: [-0.07, 0.25], flip: true },
  // (It lies on its side, its mouthpiece to the left.)
  horn: { pack: 'goblin-horn', tall: 0.29, grip: [-0.3, 0.35], flip: true, roll: 0.95 },
};
/** @type {Record<string, import('three').BufferGeometry>} */
const made = {};
/** The shape of one of ARMS, all its parts in one. @param {string} id */
function shape(id) {
  if (made[id]) return made[id];
  const at = /** @type {number[]} */ ([]),
    look = /** @type {number[]} */ ([]),
    col = /** @type {number[]} */ ([]);
  for (const p of ARMS[id]) {
    const geo = p.rod ? rod(p.rod) : slab(p.slab || [], p.thick || 0.02),
      { position, normal } = geo.attributes;
    at.push(...position.array);
    look.push(...normal.array);
    for (let i = 0; i < position.count; i++) col.push(...p.col);
  }
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  all.setAttribute('normal', new THREE.Float32BufferAttribute(look, 3));
  all.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return (made[id] = all);
}
function rod(/** @type {NonNullable<Part['rod']>} */ [p, q, r, end = r]) {
  const from = new THREE.Vector3(0, p[0], p[1]),
    way = new THREE.Vector3(0, q[0], q[1]).sub(from),
    geo = new THREE.CylinderGeometry(end, r, way.length(), r > 0.03 ? 8 : 5).toNonIndexed();
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()),
  );
  geo.translate(0, from.y + way.y / 2, from.z + way.z / 2);
  return geo;
}
// A flat shape as thick as said, thinner along its rim: a fan from its middle on both sides.
function slab(/** @type {Spot[]} */ rim, /** @type {number} */ thick) {
  const mid = [0, 1].map(k => rim.reduce((n, p) => n + p[k], 0) / rim.length),
    at = /** @type {number[]} */ ([]);
  for (const side of [1, -1])
    rim.forEach((p, i) => {
      const q = rim[(i + 1) % rim.length],
        a = [0, ...p],
        b = [0, ...q],
        c = [(side * thick) / 2, ...mid];
      at.push(...c, ...(side > 0 ? [...a, ...b] : [...b, ...a]));
    });
  // (Whichever way round the outline goes, both sides are drawn: see ownGear.)
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.computeVertexNormals();
  return geo;
}
// The knight's shield, in place of the one made in js/trickmarks.js: it follows his left hand (shieldInHand there).
const SHIELD = { pack: 'goblin-shield', tall: 0.96, grip: /** @type {Spot} */ ([0, 0.5]) };
/** The models monsters carry: they come with the battles' others, whoever wears them. */
export const MONSTERS_CARRY = new Set([...Object.values(MODELS), SHIELD].map(m => m.pack));
/** Who carries what, in which hand. horn: only while he blows it, his cleaver in the other hand.
 * @type {Record<string, { id: string, hand: 'Left' | 'Right', horn?: boolean }[]>} */
const CARRIES = {
  goblin: [{ id: 'dagger', hand: 'Right' }],
  'goblin-archer': [{ id: 'bow', hand: 'Left' }],
  'goblin-knight': [{ id: 'sword', hand: 'Right' }],
  'goblin-warchief': [
    { id: 'cleaver', hand: 'Right', horn: false },
    { id: 'cleaver', hand: 'Left', horn: true },
    { id: 'horn', hand: 'Right', horn: true },
  ],
};
/** A weapon's own model, turned to lie in a hand. @param {any} f @param {any} own a row of T3.rigs
 * @param {{ tall: number, grip: Spot, flip?: boolean, roll?: number }} how */
export function fromModel(f, own, { tall, grip, flip, roll }, inHand = true) {
  const o = own.scene.clone(),
    all = new THREE.Group(),
    h = 1.15 / own.s, // (js/town3dart.js measures every pack to 1.15 tall)
    s = tall / h;
  o.traverse((/** @type {any} */ x) => {
    if (!x.isMesh) return;
    x.material = new THREE.MeshLambertMaterial({ map: x.material.map, side: x.material.side });
    x.castShadow = true;
    f.mats.push(x.material);
  });
  o.position.set(-own.cx - grip[0] * h, -own.y0 - grip[1] * h, -own.cz);
  all.add(o);
  all.scale.setScalar(s);
  if (!inHand) return all;
  // (Its height along the thumb, its back or edge the way the arm points.)
  const k = flip ? 1 : -1;
  all.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, k, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(k, 0, 0),
    ),
  );
  if (roll) all.rotateZ(roll);
  return all;
}
/** What a monster with its own model carries, put in its hands once; again if a weapon's own model
 * comes later than its bearer (f.awaits). @param {any} f */
export function ownGear(f) {
  const list = CARRIES[f.t?.pack];
  if (!list || (f.gear && !T3?.rigs?.[f.awaits])) return;
  for (const m of f.gear || []) m.removeFromParent();
  Object.assign(f, { gear: [], horn: null, awaits: '' });
  f.o.updateMatrixWorld(true);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  f.mats.push(mat);
  for (const c of list) {
    const hand = f.o.getObjectByName(`mixamorig${c.hand}Hand`);
    if (!hand) continue;
    const model = MODELS[c.id],
      own = model && T3?.rigs?.[model.pack],
      m =
        own && !model.plus
          ? new THREE.Group()
          : new THREE.Mesh(shape(own ? model.plus || '' : c.id), mat);
    f.gear.push(m);
    if (model && !own) f.awaits = model.pack;
    if (own) m.add(fromModel(f, own, model));
    m.name = c.id;
    m.castShadow = true;
    m.scale.setScalar(1 / hand.getWorldScale(new THREE.Vector3()).x);
    m.position.y = 0.07 * m.scale.x;
    hand.add(m);
    if (c.horn == null) continue;
    m.visible = !c.horn;
    m.userData.horn = c.horn;
    (f.horn ||= []).push(m);
  }
  if (!f.shield) return;
  const shield = T3?.rigs?.[SHIELD.pack];
  if (!shield) f.awaits = SHIELD.pack;
  else if (!f.shield.userData.own) {
    f.shield.userData.own = true;
    f.shield.clear();
    f.shield.add(fromModel(f, shield, SHIELD, false));
  }
}
