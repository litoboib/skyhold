// One monster's turn in a step of the battle (js/raidfight.js): its clocks and wounds, the march on the
// town's gate, a heavy blow's red circle, whom it goes for, how it closes in or steps back, and its hit.
import { t } from './text.js';
import { emit } from './hooks.js';
import { SUPPORT } from './skills.js';
import { BREAK, RAID } from './dungeons.js';
import { rand } from './core.js';
import { kindOf } from './combat.js';
import { R, rdist } from './raid.js';
import { raidBreach } from './raiddefense.js';
import { dClear } from './delvewalk.js';
import { monsterBlow, slowed } from './fightkit.js';
import { inSnare } from './supportskills.js';
import { trickStep } from './raidcasts.js';
import { haste } from './warchief.js';
import { raidAfflict, raidHurtGob, raidHurtUnit } from './raidhits.js';
import { raidMoveTo, raidNearestGob } from './raidmove.js';
import { fellUp } from './raidnews.js';
import { raidToast, reachOf } from './raidfight.js';
import { hasStruck } from './openings.js';

// A warning locks onto a point. Moving out works even without a dash (js/dash.js).
// (Not over the news of a death, nor after it: by then the circle has gone off.)
export const warnCircle = () => fellUp(R) || raidToast(t('raid.circle'));
function bleedOn(g, dt) {
  g.dots.forEach(d => {
    d.left -= dt;
    d.next -= dt;
    if (d.next <= 0 && !g.dead) {
      d.next += 1;
      raidHurtGob(g, d.amt, d.from, 'bleed');
    }
  });
}
function invade(g, dt) {
  // Invaders march on the town gate until someone stops them.
  if (R.mode === 'defense') {
    const gt = R.map.gate,
      tx = gt.x + ((g.wob * 7) % 80) - 40;
    if (g.y > gt.y + 28) g.gateT = (g.gateT || 0) + dt;
    if (
      raidMoveTo(g, tx, gt.y + 30, g.spd * BREAK.march * (g.slow > 0 ? SUPPORT.Slow : 1), dt) ||
      g.gateT > BREAK.atGate
    )
      raidBreach(g);
  }
}
// The red circle is full: the blow lands on whoever stands in it.
function heavyBlow(g, alive) {
  const zone = g.windup;
  g.windup = null;
  g.cd = (g.mcd || R.mcd) / haste(g) / (R.debuff.Slow > 0 ? SUPPORT.Slow : 1);
  emit('fx', 'slam', zone.x, zone.y, zone.radius);
  if (g.boss) hasStruck(g); // (he strikes no other way)
  const ail = g.boss && kindOf(g).inflict;
  for (const u of alive) {
    // (Whoever is dashing: where they are going to.)
    const at = u.dash || u;
    if (!u.dead && rdist(at, zone) < zone.radius && dClear(g, at)) {
      raidHurtUnit(
        u,
        monsterBlow(
          g,
          (u === zone.target ? RAID.circle.blow : RAID.circle.beside) *
            (g.boss ? RAID.bossBlow : 1),
        ),
        g,
        'slam',
      );
      // A boss strikes only this way, so its bleed or chill comes with it.
      if (ail && !u.dead && rand() < ail[1]) raidAfflict(u, g, ail[0]);
    }
  }
}
function chooseTarget(g, alive) {
  if (g.taunt > 0 && g.tgt && !g.tgt.dead) {
    // stay on the taunting tank
  } else {
    let best = null,
      bv = -1;
    g.threat.forEach((v, u) => {
      if (!u.dead && !(u.hid > 0) && v > bv) {
        bv = v;
        best = u;
      }
    });
    g.tgt =
      best ||
      raidNearestGob(g, alive.filter(u => !(u.hid > 0)).concat(R.clones.filter(k => !k.dead)));
    if (g.tgt && !g.threat.size) g.threat.set(g.tgt, 1);
  }
}
// (an archer or a caster with someone too near)
function stepBack(g, t, d, slow, dt) {
  const p = {
    x: g.x + ((g.x - t.x) / Math.max(1, d)) * 26,
    y: g.y + ((g.y - t.y) / Math.max(1, d)) * 26,
  };
  if (p.x > 20 && p.x < R.map.w - 20 && p.y > 20 && p.y < R.map.h - 20 && dClear(g, p))
    raidMoveTo(g, p.x, p.y, g.spd * slow * 0.65, dt);
}
function closeOn(g, t, d, slow, dt) {
  const wing = R.ex && !g.rng && !g.taunt && d > 52 && d < 150 ? g.wing * 28 : 0;
  const p = { x: t.x + ((t.y - g.y) / d) * wing, y: t.y - ((t.x - g.x) / d) * wing };
  const aim = wing && dClear(g, p) ? p : t;
  raidMoveTo(g, aim.x, aim.y, g.spd * slow, dt);
}
function windUp(g, t) {
  g.windup = {
    target: t,
    x: t.x,
    y: t.y,
    radius: g.boss ? RAID.circle.boss : RAID.circle.r,
    from: R.t,
    end: R.t + RAID.circle.time,
  };
  g.warned = true;
  if (!R.auto) {
    warnCircle();
    emit('sound', 'warn');
  }
}
function strike(g, t, slow) {
  const K = kindOf(g);
  if (g.rng)
    R.fx.push(
      K.shot === 'bolt'
        ? { k: 'bolt', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.22, col: K.sc || '#b07cff' }
        : { k: 'arrow', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.18, n: 1 },
    );
  emit('fx', 'lunge', g, t);
  raidHurtUnit(
    t,
    monsterBlow(g, !(R.debuff.Silence > 0) && rand() < RAID.crit.foe ? RAID.crit.foeBlow : 1),
    g,
  );
  if (!t.clone) hasStruck(g);
  // Some monsters' hits leave an ailment (a dire wolf's bite may make them bleed).
  if (K.inflict && !t.dead && !t.dash && rand() < K.inflict[1]) raidAfflict(t, g, K.inflict[0]);
  g.cd = ((g.mcd || R.mcd) * (g.boss ? 1.3 : 1)) / slow;
  if (!g.rng) R.fx.push({ k: 'claw', x: t.x, y: t.y, t: 0.15 });
}
/** Monster g's turn. @param {any} g @param {any[]} alive the champions who stood as the step began @param {number} dt */
export function monsterStep(g, alive, dt) {
  if (g.dead || R.t < g.spawnAt) return;
  g.hitT = Math.max(0, g.hitT - dt);
  g.cd -= dt;
  g.slow = Math.max(0, g.slow - dt);
  g.wob += dt * 6;
  if (g.dots && g.dots.length) {
    bleedOn(g, dt);
    if (g.dead) return; // A fatal bleed ends the monster's turn.
    g.dots = g.dots.filter(d => d.left > 0);
  }
  if (!g.aggro) {
    if (g.patrol) {
      const to = g.back ? { x: g.hx, y: g.hy } : g.patrol;
      if (raidMoveTo(g, to.x, to.y, g.spd, dt)) g.back = !g.back;
    }
    invade(g, dt);
    return;
  }
  if (R.mode === 'defense' && g.y > R.map.gate.y + 20) return raidBreach(g);
  g.taunt = Math.max(0, g.taunt - dt);
  if (trickStep(g, alive, dt) || inSnare(g)) return;
  if (g.windup) {
    if (R.t >= g.windup.end) heavyBlow(g, alive);
    return;
  }
  chooseTarget(g, alive);
  const t = g.tgt;
  if (!t || t.dead) return;
  const d = rdist(g, t);
  const slow = slowed(g) * haste(g);
  // Melee monsters close in; archers and casters attack from their range.
  if (R.ex && g.rng && d < 54 && !g.taunt) stepBack(g, t, d, slow, dt);
  // (No shot goes through a house, nor does a boss's red circle: they walk until they see whom they are after.)
  if (d > reachOf(g) || ((g.rng || g.boss) && !dClear(g, t))) {
    closeOn(g, t, d, slow, dt);
  } else if (R.ex && g.cd <= 0 && !t.clone && ((g.boss && !g.mini) || (g.captain && !g.warned))) {
    windUp(g, t);
  } else if (g.cd <= 0) {
    strike(g, t, slow);
  }
}
