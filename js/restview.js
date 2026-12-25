// The Rest button, and how a resting party looks in 3D. The rules are in js/raidrest.js.
import { t } from './text.js';
import { byId } from './dom.js';
import { raidHide, raidSay } from './raidcontrol.js';
import { R } from './raid.js';
import { canRest, raidRest, restSecs } from './raidrest.js';

/** The button in the battle's bar, with the seconds until everyone is full. */
export function restHud() {
  const b = byId('rrest');
  raidHide(b, !R.rest && !canRest());
  if (b.hidden) return;
  b.onclick ||= () => {
    raidRest();
    restHud();
  };
  raidSay(b, t(R.rest ? 'raid.rest.up' : 'raid.rest', { n: Math.ceil(restSecs()) }));
  b.classList.toggle('on', !!R.rest);
}

/** A champion's figure f sits down on the ground, or gets up again; s: seconds since the last frame.
 * @param {any} f @param {boolean} sit */
export function sitDown(f, sit, s) {
  f.sat = Math.max(0, Math.min(1, (f.sat || 0) + s * (sit ? 2.4 : -4)));
  if (!f.sat) return;
  const k = f.sat * f.sat * (3 - 2 * f.sat),
    o = f.o,
    y = o.position.y,
    turn = new THREE.Quaternion(),
    /** @type {[any, any][]} */ was = [];
  /** @param {string} name @param {number} angle */
  const bend = (name, angle) => {
    const b = o.getObjectByName(name);
    if (!b) return;
    was.push([b, b.quaternion.clone()]);
    const axis = new THREE.Vector3(1, 0, 0)
      .applyQuaternion(o.getWorldQuaternion(turn))
      .applyQuaternion(b.getWorldQuaternion(turn).invert());
    b.rotateOnAxis(axis, angle * k);
  };
  o.updateMatrixWorld(true);
  o.position.y -= 0.42 * k;
  for (const side of ['l', 'r']) {
    bend('thigh_' + side, -1.75);
    bend('calf_' + side, 1.7);
  }
  bend('spine_01', 0.2);
  bend('Head', 0.12);
  // Undone before the figure moves on (js/delve3dfig.js), so that the bends never add up.
  f.unsit = () => {
    o.position.y = y;
    for (const [b, q] of was) b.quaternion.copy(q);
    f.unsit = null;
  };
}
