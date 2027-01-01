// What champions do with their turn in a fight: damage dealers' and mages' skills, the tank's
// wall and taunt, and healers' heals. Called by the battle step (js/raidfight.js) and the player's
// orders (js/raidorders.js). Each class's own skills are in js/classskills.js, enhancers' and
// sabotagers' in js/supportskills.js, Second Wind and Blood Thirst in js/selfheal.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import { DPS_SKILLS } from './skills.js';
import { RAID } from './dungeons.js';
import { drawOn, inEarshot } from './aggro.js';
import { rand } from './core.js';
import { spellsOf } from './units.js';
import { arcMul } from './town.js';
import { elMul } from './combat.js';
import { R, RELEM, rdist } from './raid.js';
import { angle, skillBlow, skillUsed, turn } from './fightkit.js';
import { delveShown } from './delve.js';
import { landBy, takes } from './classpick.js';
import { classSkill, shove, spellGround, spellTouch } from './classskills.js';
import { raidWind, startLeech } from './selfheal.js';
import { breakCast, castingNear, raidBash } from './raidcasts.js';
import { raidAimDir } from './raidorders.js';
import { aimedAt, inArea } from './aim.js';
import { raidSupportCast } from './supportskills.js';
import { walks } from './pathfight.js';
import { pathTurn } from './pathskills.js';
import { raidAggro } from './raidfight.js';
import { raidNearestGob, unblocked } from './raidmove.js';
import { raidBuffMul, raidHurtGob, raidShotLands, raidStrike } from './raidhits.js';

// Skills that spend mana.
// A damage dealer uses one of their own random skills (DPS_SKILLS). Returns true if used.
export function raidDps(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const reach = u.beh === 'melee' ? RAID.hand : RAID.shootRange;
  const ready = (u.c.dskills || [])
    .map(id => DPS_SKILLS[id] && { id, ...DPS_SKILLS[id] })
    .filter(k => k && (!only || k.id === only) && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  for (const k of ready) {
    if (k.type === 'cleave') {
      const near = aggro.filter(g => rdist(g, u) < k.range);
      if (near.length < (force ? 1 : 2)) continue;
      near.forEach(g => skillBlow(u, g, k.pow));
      R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.3, col: '#ff6b5a', as: 'cleave' });
    } else if (k.type === 'volley') {
      const spot = aimedAt(u),
        g = spot || raidNearestGob(u, unblocked(u, aggro), reach);
      if (!g) continue;
      const group = spot ? inArea(spot, k.range) : aggro.filter(o => rdist(o, g) < k.range);
      if (group.length < (force ? 1 : 3)) continue;
      group.filter(o => raidShotLands(u, o)).forEach(o => skillBlow(u, o, k.pow));
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.4, col: '#ff9a3c', as: 'volley' });
    } else if (k.type === 'bleed') {
      const g = takes(u, k, aggro, null, force)?.g;
      if (!g) continue;
      raidStrike(u, g);
      g.dots = (g.dots || []).concat({
        id: k.id,
        amt: u.atk * k.pow * raidBuffMul() * RAID.heroDmg,
        left: k.dur,
        next: 1,
        from: u,
      });
      g.gash = u;
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.4, col: '#b3122a', as: 'rend' });
    } else if (k.type === 'vanish') {
      const hunters = aggro.filter(g => g.tgt === u);
      if (!force && hunters.length < 2 && u.hp / u.max > 0.5) continue;
      u.hid = k.dur;
      u.ambush = k.pow;
      hunters.forEach(g => {
        g.threat.delete(u);
        g.tgt = null;
      });
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.6 });
    } else if (k.type === 'step') {
      if (!force && u.retreat) continue; // (hurt and on the way back: not in among them again)
      const g = takes(u, k, aggro, aimedAt(u), force)?.g,
        chanter = k.breaks && castingNear(u, aggro, k.reach, !force);
      // (By themselves not for a short hop, but to break a cast.)
      if (!g || (!force && g !== chanter && rdist(g, u) < 60)) continue;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      Object.assign(u, landBy(g, g.tgt || u, 18));
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      if (k.breaks) breakCast(g);
      skillBlow(u, g, k.pow);
    } else if (k.type === 'clone') {
      if (aggro.filter(g => rdist(g, u) < k.reach).length < (force ? 1 : 2)) continue;
      R.clones.push({
        clone: true,
        c: u.c,
        name: u.name + '’s shadow',
        beh: 'melee',
        x: u.x + 16,
        y: u.y + 6,
        hp: u.max * k.pow,
        max: u.max * k.pow,
        atk: u.atk * k.pow,
        def: u.def,
        life: k.dur,
        cd: 0,
        face: u.face,
        hitT: 0,
        dead: false,
      });
      aggro.forEach(g => {
        if (rdist(g, u) < k.reach && rand() < 0.5) g.threat.set(R.clones[R.clones.length - 1], 30);
      });
      R.fx.push({ k: 'puff', x: u.x + 16, y: u.y + 6, t: 0.5 });
    } else if (k.type === 'leech') {
      const g = startLeech(u, k, aggro, force);
      if (!g) continue;
      skillBlow(u, g, k.hit);
    } else if (!classSkill(u, k, aggro, force)) continue;
    skillUsed(u, k, k.id, k.n, k.type);
    return true;
  }
  return false;
}
// Seconds from a spell's cast until it hurts: just before its bolt (0.25 seconds in the air) is there.
const SPELL_LANDS = 0.2;
// The spells whose bolts have now reached their monsters do their work (called every battle step).
export function raidLand() {
  const due = (R.landing || []).filter(l => l.at <= R.t);
  if (!due.length) return;
  R.landing = R.landing.filter(l => l.at > R.t);
  for (const { u, g, dmg, dot, slow, breaks, touch, from, mark, ground } of due) {
    // (The mark on the ground shows even where every monster dodged.)
    if (mark) {
      R.fx.push({ k: 'ring', x: g.x, y: g.y, t: 0.45, as: 'spell', ...mark });
      spellGround(u, ground, g);
    } else if (!g.dead) {
      raidHurtGob(g, dmg, u, '');
      if (g.dead) continue;
      if (dot) g.dots = (g.dots || []).concat(dot);
      if (slow) g.slow = Math.max(g.slow, slow);
      if (breaks) breakCast(g);
      if (touch) spellTouch(u, touch, g, from);
    }
  }
}
// A mage casts the strongest ready spell from their elemental path that fits the fight.
export function raidMage(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const el = u.c.el,
    em = g => (el ? elMul(el, g.family || R.mon) : 1) * raidBuffMul() * arcMul(u.c);
  // By themselves they keep back the mana to Blink out of trouble (which no path has).
  const kept = !force && !walks(u) && u.c.dskills?.includes('blink') ? DPS_SKILLS.blink.mp : 0;
  const ready = spellsOf(u.c)
    .filter(sp => (!only || sp.n === only) && (u.hcd[sp.n] || 0) <= 0 && u.mp >= sp.mp + kept)
    .reverse();
  // Spells can miss like any ranged shot (raidShotLands): each monster dodges on its own. One that
  // does not is hurt as the bolt reaches it (raidLand); more: what else the spell leaves on it.
  const hit = (g, p, more = {}) => {
    if (raidShotLands(u, g))
      (R.landing ||= []).push({
        at: R.t + SPELL_LANDS,
        u,
        g,
        dmg: Math.max(1, u.atk * p * em(g) * RAID.heroDmg),
        ...more,
      });
  };
  const col = RELEM[el] || '#fff',
    seen = unblocked(u, aggro);
  for (const sp of ready) {
    const spot = aimedAt(u),
      g =
        spot ||
        (sp.breaks && castingNear(u, seen, RAID.shootRange, !force)) ||
        raidNearestGob(u, seen, RAID.shootRange);
    if (!g) return false;
    const group = spot
      ? inArea(spot, sp.range)
      : sp.range
        ? aggro.filter(o => rdist(o, g) < sp.range)
        : [g];
    if (!force && (sp.type === 'volley' || sp.type === 'slow') && sp.range > 40 && group.length < 2)
      continue;
    if (sp.type === 'dot') {
      if (!force && (g.dots || []).some(d => d.id === sp.n)) continue;
      // A dodged spell leaves no burn behind.
      hit(g, 1, {
        dot: {
          id: sp.n,
          amt: u.atk * sp.pow * em(g) * RAID.heroDmg,
          left: sp.dur,
          next: 1,
          from: u,
        },
      });
    } else if (sp.type === 'volley' || sp.type === 'slow') {
      group.forEach(o =>
        hit(o, sp.pow, { touch: sp, from: g, slow: sp.type === 'slow' ? sp.dur : 0 }),
      );
    } else if (sp.type === 'chain') {
      const hitList = [g];
      let cur = g;
      for (let j = 0; j < sp.jumps; j++) {
        const nx = raidNearestGob(
          cur,
          unblocked(
            cur,
            aggro.filter(o => !hitList.includes(o)),
          ),
          RAID.leap,
        );
        if (!nx) break;
        hitList.push(nx);
        R.fx.push({ k: 'bolt', x: cur.x, y: cur.y, x2: nx.x, y2: nx.y, t: 0.25, col });
        cur = nx;
      }
      hitList.forEach(o => hit(o, sp.pow, { touch: sp, from: g, breaks: sp.breaks }));
    } else continue;
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col });
    (R.landing ||= []).push({
      at: R.t + SPELL_LANDS,
      u,
      g,
      ground: sp,
      mark: { r: Math.max(20, sp.range || 20), col, el },
    });
    skillUsed(u, sp, sp.n, sp.n, 'spell:' + sp.type);
    return true;
  }
  return false;
}
export function raidSkill(u, aggro) {
  // (Whoever walks a path has its skills in place of their own.)
  if (walks(u)) return pathTurn(u, aggro);
  // (A mage's own two skills are a way out of trouble: they come before the spells.)
  if (u.c.role === 'damage') return raidDps(u, aggro) || (u.c.cls === 'Mage' && raidMage(u, aggro));
  // (Shield Wall is free: neither an empty mana bar nor a Taunt just now holds it back.)
  if (u.beh === 'tank')
    return raidWall(u) || raidWind(u, aggro) || raidBash(u) || raidTaunt(u, aggro);
  if (u.c.role === 'enhancer' || u.c.role === 'sabotager') return raidSupportCast(u, aggro);
  return false;
}
// Tank: Shield Wall halves damage taken for a while. force: the player asked for it.
export function raidWall(u, force) {
  if ((u.wcd || 0) > 0 || (!force && u.hp / u.max >= RAID.wallAt)) return false;
  u.wall = RAID.wallTime;
  drawOn(u, RAID.tankDraw.wall, inEarshot(u, raidAggro()));
  u.wcd = RAID.wallCd;
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#9fc4ff' });
  u.tag = t('raid.tag.shieldWall');
  u.tagT = 1.5;
  return true;
}
// Tank: Sweeping Slash, a half circle of sword in direction dir (an angle; by default toward
// the nearest monster in sight, else where the tank faces). Every monster inside is hit and
// turns on the tank. Free, on a short cooldown (RAID.sweep). Returns true if swung.
export function raidSweep(u, dir) {
  const W = RAID.sweep;
  if ((u.ccd || 0) > 0.05) return false;
  const live = R.gobs.filter(g => !g.dead && delveShown(g));
  dir ??= raidAimDir(u);
  u.face = dir;
  u.ccd = W.cd;
  u.calm = 0;
  const hit = sweepHits(u, dir, live);
  hit.forEach(g => {
    skillBlow(u, g, W.pow, '');
    g.threat.set(u, (g.threat.get(u) || 0) + W.threat);
    g.tgt = u;
    shove(g, u, W.push);
    // The blade's edge bursts where it lands, thrown the way the monster is knocked.
    emit('fx', 'burst', g.x, g.y - 6, '#e6ff8c', 8, 190, angle(u, g));
  });
  if (hit.length) {
    emit('fx', 'shake', 1.5);
    emit('fx', 'freeze', 0.05);
  }
  // The tank swings as for a blow of their own, the way they aimed (the model's sword slash).
  emit('fx', 'lunge', u, { x: u.x + Math.cos(dir) * 30, y: u.y + Math.sin(dir) * 30 });
  R.fx.push({ k: 'sweep', x: u.x, y: u.y, a: dir, r: W.r, arc: W.arc, t: 0.35 });
  u.tag = t('raid.ab.sweep');
  u.tagT = 0.8;
  return true;
}
// The monsters in list inside the tank's half circle facing dir.
function sweepHits(u, dir, list) {
  const W = RAID.sweep;
  return list.filter(g => {
    if (g.dead || rdist(g, u) > W.r + (g.boss ? 14 : 6)) return false;
    return Math.abs(turn(dir, angle(u, g))) <= W.arc / 2;
  });
}
// Tank: pulls every monster nearby onto themselves.
export function raidTaunt(u, aggro, force) {
  const R2 = RAID.skill.tank;
  if (u.scd > 0 || u.mp < R2.mp) return false;
  const near = aggro.filter(g => rdist(g, u) < RAID.tauntR);
  if (!near.length || (!force && !near.some(g => g.tgt !== u))) return false;
  near.forEach(g => {
    g.taunt = RAID.tauntTime;
    g.tgt = u;
    g.threat.set(u, (g.threat.get(u) || 0) + 50);
  });
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: RAID.tauntR, t: 0.6, col: '#ffb347', as: 'taunt' });
  u.tag = t('raid.tag.taunt');
  u.tagT = 1.2;
  u.mp -= R2.mp;
  u.scd = R2.cd;
  return true;
}
