// A tank's plain attack in a battle, part of the game's rules (docs/PORTING.md): which of its three
// swings comes next, and the short step each takes with a tank whom the player is walking. The table is
// TANK_SWINGS (js/skills.js); how they look: js/swingpose.js.
//
// On a tank in a battle (u):
//   blow { i, at }   the swing they made last (its place in the table), and when
//   step { a, left } the step of that swing, while their feet are planted for it: which way, and how
//                    far it still goes
import { TANK_SWINGS } from './skills.js';
import { R, rdist } from './raid.js';
import { wider } from './raidfight.js';
import { raidMoveTo } from './raidmove.js';
import { hasShield } from './raidcasts.js';
import { dashFree } from './dash.js';
import { delveShown } from './delve.js';

const TOUCH = 18, // bodies are kept this far apart (js/raidfight.js)
  CLEAR = 4; // how far before a wall they stop

/** Which swing champion u is making, or made last: 'right', 'shield' ('left' without one) or 'over'.
 * Undefined for anyone but a tank. @param {any} u @returns {string | undefined} */
export function swingOf(u) {
  if (u?.beh !== 'tank' || !u.blow) return undefined;
  const s = TANK_SWINGS.swings[u.blow.i];
  return s.bare && !hasShield(u) ? s.bare : s.k;
}
/** Champion u strikes a plain blow, at a monster or at the air: a tank's next swing.
 * @param {any} u */
export function nextSwing(u) {
  if (u.beh !== 'tank') return undefined;
  const b = u.blow,
    on = b && R.t - b.at < TANK_SWINGS.pause;
  u.blow = { i: on ? (b.i + 1) % TANK_SWINGS.swings.length : 0, at: R.t };
  return swingOf(u);
}

// Where the player is walking champion u to, if they do: by the stick, the keys or a tap. (In a town's
// defense that is an order of their own.)
const walkTo = (/** @type {any} */ u) =>
  R.ex ? (u === R.lead ? R.dest : null) : u.order?.k === 'move' ? u.order : null;
/** A swing the player asked for begins: on the move, it takes a tank a step that way. @param {any} u */
export function stepIn(u) {
  const to = u.beh === 'tank' ? walkTo(u) : null;
  u.step = to
    ? { a: Math.atan2(to.y - u.y, to.x - u.x), left: Math.min(TANK_SWINGS.step.far, rdist(u, to)) }
    : null;
}
// Whether a living monster stands in the way of a step to p.
const bumps = (/** @type {any} */ u, /** @type {{ x: number, y: number }} */ p) =>
  R.gobs.some((/** @type {any} */ g) => {
    if (g.dead || R.t < g.spawnAt || !delveShown(g)) return false;
    const d = rdist(p, g);
    return d < TOUCH + wider(g) && d < rdist(u, g);
  });
/**
 * The step under way, dt seconds of it: as any walk of theirs goes (a snare holds them, a wound slows
 * them), but straight on: at a wall or a monster it is over. They go on facing their blow.
 * @param {any} u @param {number} dt
 */
export function stepOn(u, dt) {
  const s = u.step;
  if (!s) return;
  // (Their feet are free again: whatever was left of it is over.)
  if (R.t >= u.stand) return void (u.step = null);
  if (s.left <= 0) return;
  const pace = TANK_SWINGS.step.far / TANK_SWINGS.step.time,
    far = Math.min(s.left, pace * dt),
    at = (/** @type {number} */ d) => ({ x: u.x + Math.cos(s.a) * d, y: u.y + Math.sin(s.a) * d }),
    to = at(far + CLEAR);
  s.left -= far;
  if (u.dash || u.cast || !dashFree(u, to) || bumps(u, at(far))) return void (s.left = 0);
  // (Their feet are planted for the blow: this is the one walk that may move them.)
  const { stand, face } = u;
  u.stand = 0;
  raidMoveTo(u, to.x, to.y, far / dt, dt);
  Object.assign(u, { stand, face });
}
