// A rough trial of the wolves' howl (docs/proposals/MONSTERS_NEXT.md), only for the developer panel
// (js/dev.js): nothing else calls it, so players never meet it, and the built game leaves it out.
// Wolves near the leader stop and howl; pale lines run to whoever stands furthest from their
// friends. With a friend beside them when it ends, the wolves are left confused; else they leap.
import { R, rdist } from './raid.js';
import { raidAlive, raidToast } from './raidfight.js';
import { raidHurtUnit } from './raidhits.js';

const HOWL = { time: 2, near: 60, reach: 420, blow: 4, confused: 1.5 };
const wolves = new Set(['briar_hound', 'rime_wolf', 'wolf', 'jackal', 'dire_wolf', 'worg']);

export function gatherTrial() {
  if (!R || R.over) return 'No battle is running.';
  const L = R.lead;
  raidAlive().forEach((u, i) => {
    if (u !== L) u.order = { k: 'move', x: L.x + (i % 2 ? 24 : -24), y: L.y + 22 };
  });
  raidToast('Gather!');
  return 'Everyone runs to the leader.';
}

export function howlTrial() {
  if (!R || R.over) return 'No battle is running.';
  const r = R,
    pack = r.gobs
      .filter(g => !g.dead && !g.boss && wolves.has(g.k) && rdist(g, r.lead) < HOWL.reach)
      .sort((a, b) => rdist(a, r.lead) - rdist(b, r.lead))
      .slice(0, 3),
    alone = (/** @type {any} */ u) =>
      Math.min(...raidAlive().map(o => (o === u ? Infinity : rdist(o, u)))),
    prey = raidAlive().sort((a, b) => alone(b) - alone(a))[0];
  if (!pack.length || !prey) return 'No wolf near the leader (only in the Mist).';
  const end = r.t + HOWL.time;
  // (The bar and the glow are those of any cast; its end is ours, so the rules never finish it.)
  for (const g of pack)
    Object.assign(g, { aggro: true, cast: { from: r.t, end: end + 0.5 }, daze: 0 });
  raidToast('The wolves howl! Gather round ' + prey.name);
  let drawn = 0;
  const step = () => {
    if (R !== r || r.over) return;
    const left = pack.filter(g => !g.dead);
    if (r.t < end) {
      if (r.t - drawn > 0.12) {
        drawn = r.t;
        for (const g of left)
          r.fx.push({ k: 'bolt', x: g.x, y: g.y, x2: prey.x, y2: prey.y, t: 0.25, col: '#dfe9ff' });
        r.fx.push({ k: 'ring', x: prey.x, y: prey.y, r: HOWL.near, t: 0.3, col: '#dfe9ff' });
      }
      return void requestAnimationFrame(step);
    }
    const saved = prey.dead || alone(prey) < HOWL.near;
    for (const g of left) {
      g.cast = null;
      if (saved) g.daze = HOWL.confused;
      else {
        const a = Math.atan2(g.y - prey.y, g.x - prey.x);
        g.x = prey.x + Math.cos(a) * 20;
        g.y = prey.y + Math.sin(a) * 20;
        r.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
        raidHurtUnit(prey, g.atk * HOWL.blow, g);
      }
    }
    raidToast(saved ? 'Together! The wolves lose their nerve' : 'They leap on ' + prey.name);
  };
  requestAnimationFrame(step);
  return pack.length + ' howl.';
}
