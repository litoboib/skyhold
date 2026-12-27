// Gear with a 3D model of its own (the table: js/gearmodels.js), on a champion and by itself. A model
// is downloaded when somebody first wears it or looks at it; until it is here the usual piece is
// shown (js/regalia.js, js/town3dfig.js), and outfitKey (js/regalia.js) changes when it comes, which
// makes every view draw the champion again.
import { lookIndex } from './atelier.js';
import { GEAR3D, packOf } from './gearmodels.js';
import { fromModel } from './ownarms.js';
import { T3 } from './town3d.js';
import { askPack } from './town3dart.js';

/** Whether item it has a model and that is here; if it is not here yet, it is asked for. */
export function modelHere(/** @type {any} */ it) {
  const pack = packOf(it);
  if (!pack) return false;
  if (T3?.rigs?.[pack]) return true;
  askPack(pack);
  return false;
}
/** Item it's model, upright, the point it is held by at the middle; the size a champion wears it. */
export function itemModel(/** @type {any} */ it, /** @type {any[]} */ mats = []) {
  const { pack = '', tall = 1, grip = [0, 0.5], string } = GEAR3D[it.b],
    all = new THREE.Group();
  all.add(fromModel({ mats }, T3?.rigs?.[pack], { tall, grip }, false));
  if (string) {
    const thread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, tall * 0.94, 5),
      new THREE.MeshLambertMaterial({ color: 0xd8cca8 }),
    );
    thread.position.x = string * tall;
    mats.push(thread.material);
    all.add(thread);
  }
  return all;
}
// The bones, on the usual body and on a Meshy or Mixamo one.
const BONES = {
  head: ['Head', 'mixamorigHead'],
  shoulders: ['spine_03', 'mixamorigSpine2'],
  neck: ['neck_01', 'mixamorigNeck'],
};
// How things point on a champion who faces z: a blade ahead and a little up, its edge down; a shield's
// face to the left.
const V = (/** @type {number[]} */ ...a) => new THREE.Vector3(...a),
  basis = (/** @type {any[]} */ ...v) =>
    new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v[0], v[1], v[2])),
  AHEAD = () => basis(V(-1, 0, 0), V(0, 0.34, 0.94), V(0, 0.94, -0.34)),
  SIDE = () => basis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0));
/**
 * Puts on the figure o of champion c all they wear that has a model (hands: see t3Arm in
 * js/town3dfig.js; mats: those of the figure, which fade and flash together).
 * @param {any} o @param {any} c
 * @param {{ r: string, l: string, k: number, grip?: number[], shield?: number, mats?: any[],
 *   stand?: { r: import('three').Quaternion, l: import('three').Quaternion } }} hands
 */
export function wearModels(o, c, hands) {
  const eq = c?.eq || {},
    rig = hands.r !== 'hand_r';
  for (const slot of ['main', 'off', 'head', 'shoulder', 'necklace']) {
    const it = eq[slot];
    if (!it || !modelHere(it) || (slot === 'head' && lookIndex(c, 'hideHead'))) continue;
    const { on, turn = 0 } = GEAR3D[it.b],
      held = on === 'hand' || on === 'bow' || on === 'arm',
      name = held ? (slot === 'main' && on !== 'bow' ? hands.r : hands.l) : BONES[on][rig ? 1 : 0],
      bone = o.getObjectByName(name);
    if (!bone) continue;
    const g = new THREE.Group(),
      m = itemModel(it, hands.mats);
    m.rotation.y = (turn * Math.PI) / 2;
    g.add(m);
    g.name = 'gear:' + it.b;
    g.scale.setScalar(hands.k * (on === 'arm' ? hands.shield || 1 : 1));
    // On the usual body the arm runs along the hand's y and the thumb along its z, as its usual
    // weapons and shield are held (put() in js/town3dfig.js). A body of its own may turn its hands
    // any way: there each thing is held as it looks right while they stand (hands.stand).
    const turned = hands.stand?.[name === hands.r ? 'r' : 'l'].clone().invert();
    if (on === 'arm') {
      g.rotation.z = Math.PI / 2;
      g.position.set(0.05, 0.05, 0.09); // (in front of the hand)
      if (turned) {
        g.quaternion.copy(turned).multiply(SIDE());
        g.position.set(0.09, 0, 0).applyQuaternion(turned).add({ x: 0, y: 0.05, z: 0 });
      }
    } else if (held) {
      g.rotation.x = slot === 'main' ? 1.22 : Math.PI / 2;
      g.position.set(-0.03, 0.09, 0);
      if (turned) g.quaternion.copy(turned).multiply(AHEAD());
    }
    g.position.multiplyScalar(hands.k);
    if (held) g.userData.held = 1;
    bone.add(g);
  }
}
