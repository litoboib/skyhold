// What champions do with their turn in a fight: damage dealers' and mages' skills, the tank's
// wall and taunt, support spells, and healers' heals. Called by the battle step (js/raidfight.js)
// and the player's controls (js/raidcontrol.js).
import { t } from './text.js';
import { DPS_SKILLS, HEAL_SKILLS, SUPPORT } from './skills.js';
import { RAID } from './dungeons.js';
import { rand } from './core.js';
import { emit } from './hooks.js';
import { magePath } from './units.js';
import { arcMul } from './town.js';
import { elMul } from './combat.js';
import { R, RELEM, rdist } from './raid.js';
import { delveShown } from './delve.js';
import { ailing, classSkill, cleanse, spellGround, spellTouch } from './classskills.js';
import { breakCast, castingNear, raidBash } from './raidcasts.js';
import { aimedAt, inArea } from './aim.js';
import {
  raidAggro,
  raidAlive,
  raidBuffMul,
  raidHurtGob,
  raidNearestGob,
  raidShotLands,
  raidStrike,
} from './raidfight.js';

// Skills that spend mana.
// A damage dealer uses one of their own random skills (DPS_SKILLS). Returns true if used.
export function raidDps(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const style = u.beh,
    reach = style === 'melee' ? 34 : RAID.shootRange;
  const ready = (u.c.dskills || [])
    .map(id => DPS_SKILLS[id] && { id, ...DPS_SKILLS[id] })
    .filter(k => k && (!only || k.id === only) && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  const em = g => (u.c.el ? elMul(u.c.el, g.family || R.mon) : 1) * raidBuffMul(),
    hit = (g, p) =>
      raidHurtGob(
        g,
        Math.max(1, u.atk * p * em(g) * RAID.heroDmg - (R.buff.Pierce > 0 ? 0 : g.def)),
        u,
        'crit',
      );
  for (const k of ready) {
    if (k.type === 'cleave') {
      const near = aggro.filter(g => rdist(g, u) < k.range);
      if (near.length < (force ? 1 : 2)) continue;
      near.forEach(g => hit(g, k.pow));
      R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.3, col: '#ff6b5a', as: 'cleave' });
    } else if (k.type === 'volley') {
      const spot = aimedAt(u),
        g = spot || raidNearestGob(u, aggro, reach);
      if (!g) continue;
      const group = spot ? inArea(spot, k.range) : aggro.filter(o => rdist(o, g) < k.range);
      if (group.length < (force ? 1 : 3)) continue;
      group.filter(o => raidShotLands(u, o)).forEach(o => hit(o, k.pow));
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.4, col: '#ff9a3c', as: 'volley' });
    } else if (k.type === 'bleed') {
      const g = aggro
        .filter(
          o =>
            rdist(o, u) < reach &&
            (force || (!(o.dots || []).some(d => d.id === k.id) && o.hp > u.atk * 2)),
        )
        .sort((a, b) => b.hp - a.hp)[0];
      if (!g) continue;
      raidStrike(u, g);
      g.dots = (g.dots || []).concat({
        id: k.id,
        amt: u.atk * k.pow * em(g) * RAID.heroDmg,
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
      const chanter = k.breaks && castingNear(u, aggro, 320, !force);
      const g =
        chanter ||
        aggro.find(o => o.tgt && o.tgt !== u && o.tgt.beh !== 'tank' && rdist(o, u) < 320) ||
        aggro.filter(o => rdist(o, u) < 260).sort((a, b) => rdist(b, u) - rdist(a, u))[0];
      if (!g || (!force && !chanter && rdist(g, u) < 60)) continue;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      const tg = g.tgt || u,
        dx = g.x - tg.x,
        dy = g.y - tg.y,
        dd = Math.hypot(dx, dy) || 1;
      u.x = g.x + (dx / dd) * 18;
      u.y = g.y + (dy / dd) * 18;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      if (k.breaks) breakCast(g);
      hit(g, k.pow);
    } else if (k.type === 'clone') {
      if (aggro.filter(g => rdist(g, u) < 150).length < (force ? 1 : 2)) continue;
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
        if (rdist(g, u) < 150 && rand() < 0.5) g.threat.set(R.clones[R.clones.length - 1], 30);
      });
      R.fx.push({ k: 'puff', x: u.x + 16, y: u.y + 6, t: 0.5 });
    } else if (!classSkill(u, k, aggro, force)) continue;
    u.mp -= k.mp;
    u.hcd[k.id] = k.cd;
    u.scd = 1;
    u.tag = k.n;
    u.tagT = 1;
    R.casts = R.casts || {};
    R.casts[k.type] = (R.casts[k.type] || 0) + 1;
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
  for (const { u, g, dmg, dot, slow, breaks, touch, mark, ground } of due) {
    if (ground) spellGround(u, ground, g);
    // (The mark on the ground shows even where every monster dodged.)
    if (mark) R.fx.push({ k: 'ring', x: g.x, y: g.y, t: 0.45, as: 'spell', ...mark });
    else if (!g.dead) {
      raidHurtGob(g, dmg, u, '');
      if (g.dead) continue;
      if (dot) g.dots = (g.dots || []).concat(dot);
      if (slow) g.slow = Math.max(g.slow, slow);
      if (breaks) breakCast(g);
      if (touch) spellTouch(u, touch[0], g, touch[1]);
    }
  }
}
// A mage casts the strongest ready spell from their elemental path that fits the fight.
export function raidMage(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const el = u.c.el,
    em = g => (el ? elMul(el, g.family || R.mon) : 1) * raidBuffMul() * arcMul(u.c);
  // By themselves they keep back the mana to Blink out of trouble.
  const kept = !force && u.c.dskills?.includes('blink') ? DPS_SKILLS.blink.mp : 0;
  const ready = magePath(u.c)
    .filter(
      sp => sp.known && (!only || sp.n === only) && (u.hcd[sp.n] || 0) <= 0 && u.mp >= sp.mp + kept,
    )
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
  const col = RELEM[el] || '#fff';
  for (const sp of ready) {
    const spot = aimedAt(u),
      g =
        spot ||
        (sp.breaks && castingNear(u, aggro, RAID.shootRange, !force)) ||
        raidNearestGob(u, aggro, RAID.shootRange);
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
        hit(o, sp.pow, { touch: [sp, g], ...(sp.type === 'slow' ? { slow: sp.dur } : {}) }),
      );
    } else if (sp.type === 'chain') {
      const hitList = [g];
      let cur = g;
      for (let j = 0; j < sp.jumps; j++) {
        const nx = raidNearestGob(
          cur,
          aggro.filter(o => !hitList.includes(o)),
          90,
        );
        if (!nx) break;
        hitList.push(nx);
        R.fx.push({ k: 'bolt', x: cur.x, y: cur.y, x2: nx.x, y2: nx.y, t: 0.25, col });
        cur = nx;
      }
      hitList.forEach(o => hit(o, sp.pow, { breaks: sp.breaks, touch: [sp, g] }));
    } else continue;
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col });
    (R.landing ||= []).push({
      at: R.t + SPELL_LANDS,
      u,
      g,
      ground: sp,
      mark: { r: Math.max(20, sp.range || 20), col, el },
    });
    u.mp -= sp.mp;
    u.hcd[sp.n] = sp.cd;
    u.scd = 1;
    u.tag = sp.n;
    u.tagT = 1;
    R.casts = R.casts || {};
    R.casts['spell:' + sp.type] = (R.casts['spell:' + sp.type] || 0) + 1;
    return true;
  }
  return false;
}
// Enhancers and sabotagers use their own skill (SUPPORT in data.js) on the whole fight.
function raidSupport(u, aggro) {
  const k = u.c.skill;
  if (!k || !aggro.length) return false;
  if (u.c.role === 'enhancer') {
    if (k === 'Vigor')
      raidAlive().forEach(o => {
        o.sh = Math.max(o.sh || 0, Math.ceil(o.max * SUPPORT.Vigor));
        R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 18, t: 0.6, col: '#9fc4ff' });
      });
    else R.buff[k] = SUPPORT.time;
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 120, t: 0.6, col: '#ffd34d', as: k });
  } else {
    R.debuff[k] = SUPPORT.time;
    const g = raidNearestGob(u, aggro) || u;
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 140, t: 0.6, col: '#a77be0', as: k, foe: true });
  }
  u.tag = k;
  return true;
}
export function raidSkill(u, aggro) {
  // (A mage's own two skills are a way out of trouble: they come before the spells.)
  if (u.c.role === 'damage') return raidDps(u, aggro) || (u.c.cls === 'Mage' && raidMage(u, aggro));
  // (Shield Wall is free: neither an empty mana bar nor a Taunt just now holds it back.)
  if (u.beh === 'tank') return raidWall(u) || raidBash(u) || raidTaunt(u, aggro);
  if (u.c.role === 'enhancer' || u.c.role === 'sabotager') return raidSupportCast(u, aggro);
  return false;
}
// Tank: Shield Wall halves damage taken for a while. force: the player asked for it.
export function raidWall(u, force) {
  if ((u.wcd || 0) > 0 || (!force && u.hp / u.max >= RAID.wallAt)) return false;
  u.wall = RAID.wallTime;
  u.wcd = RAID.wallCd;
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#9fc4ff' });
  u.tag = t('raid.tag.shieldWall');
  u.tagT = 1.5;
  return true;
}
// Healer: Shield Bubble on ally o (by default the most hurt one in reach). For RAID.bubble.time
// seconds o soaks damage up to a share of their max health. Returns true if cast.
export function raidBubble(u, o) {
  const B = RAID.bubble;
  if ((u.bcd || 0) > 0.05 || u.mp < B.mp) return false;
  if (!o)
    o = R.units
      .filter(a => !a.dead && rdist(a, u) <= B.r)
      .sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
  if (!o || o.dead || rdist(o, u) > B.r) return false;
  u.mp -= B.mp;
  u.bcd = B.cd;
  u.calm = 0;
  o.bub = Math.ceil(o.max * B.pow);
  o.bubT = B.time;
  R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 22, t: 0.5, col: '#8fd8ff' });
  u.tag = t('raid.ab.bubble');
  u.tagT = 0.8;
  return true;
}
// Tank: Sweeping Slash, a half circle of sword in direction dir (an angle; by default toward
// the nearest monster in sight, else where the tank faces). Every monster inside is hit and
// turns on the tank. Free, on a short cooldown (RAID.sweep). Returns true if swung.
export function raidSweep(u, dir) {
  const W = RAID.sweep;
  if ((u.ccd || 0) > 0.05) return false;
  const live = R.gobs.filter(g => !g.dead && delveShown(g));
  if (dir === undefined) {
    const g = raidNearestGob(u, live, W.r * 2);
    dir = g ? Math.atan2(g.y - u.y, g.x - u.x) : u.face || 0;
  }
  u.face = dir;
  u.ccd = W.cd;
  u.calm = 0;
  const hit = sweepHits(u, dir, live);
  hit.forEach(g => {
    raidHurtGob(g, Math.max(1, u.atk * W.pow * raidBuffMul() * RAID.heroDmg - g.def), u, '');
    g.threat.set(u, (g.threat.get(u) || 0) + W.threat);
    g.tgt = u;
  });
  R.fx.push({ k: 'sweep', x: u.x, y: u.y, a: dir, r: W.r, arc: W.arc, t: 0.35 });
  u.tag = t('raid.ab.sweep');
  u.tagT = 0.8;
  return true;
}
// The monsters in list inside the tank's half circle facing dir.
export function sweepHits(u, dir, list) {
  const W = RAID.sweep;
  return list.filter(g => {
    if (g.dead || rdist(g, u) > W.r + (g.boss ? 14 : 6)) return false;
    let d = Math.atan2(g.y - u.y, g.x - u.x) - dir;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return Math.abs(d) <= W.arc / 2;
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
export function raidSupportCast(u, aggro) {
  const R2 = RAID.skill.ranged;
  if (u.scd > 0 || u.mp < R2.mp || !raidSupport(u, aggro)) return false;
  u.tagT = 1;
  u.mp -= R2.mp;
  u.scd = SUPPORT.every;
  return true;
}
export function raidHealUnit(u, t, amt, quiet) {
  if (t.dead) return;
  t.hp = Math.min(t.max, t.hp + amt);
  if (!quiet) {
    emit('fx', 'restore', u, t);
    R.fx.push({ k: 'heal', x: t.x, y: t.y, t: 0.6 });
    R.fx.push({ k: 'beam', x: u.x, y: u.y, x2: t.x, y2: t.y, t: 0.25 });
  }
  R.txt.push({ x: t.x, y: t.y - 18, s: '+' + Math.round(amt), col: '#7dffa8', t: 0.9 });
  R.healed = (R.healed || 0) + amt;
  raidAggro().forEach(g => g.threat.set(u, (g.threat.get(u) || 0) + amt * RAID.healThreat));
}
export const healReach = k => k.range || RAID.healRange;
// Chooses and uses one of this healer's own spells. Returns true if a spell was used.
export function raidHeal(u, alive, aggro, only) {
  // A spell the player picks only waits for the short pause between spells, not for attacks.
  if (only ? (u.hgcd || 0) > 0 : u.cd > 0) return false;
  const base = RAID.healBase + u.atk * RAID.healAtk,
    pct = o => o.hp / o.max,
    // Each spell reaches its own distance (HEAL_SKILLS range).
    inReach = k =>
      alive.filter(o => !o.dead && rdist(o, u) < healReach(k)).sort((a, b) => pct(a) - pct(b)),
    lowIn = k => k && inReach(k)[0],
    safe = !aggro.some(g => rdist(g, u) < RAID.kiteAt * 1.6),
    tank = alive.find(o => o.beh === 'tank');
  const ready = (u.c.heals || ['mend'])
    .map(id => HEAL_SKILLS[id] && { id, ...HEAL_SKILLS[id] })
    .filter(k => k && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  const of = t => ready.find(k => k.type === t),
    ins = of('instant'),
    cst = of('cast'),
    hot = of('hot'),
    grp = of('group'),
    li = lowIn(ins),
    lc = lowIn(cst);
  // When to heal, by spell (RAID.healAt): wait until an ally is really hurt, to save mana.
  const H = RAID.healAt;
  // The spell chosen and the ally it goes to (champions are not typed yet).
  /** @type {any} */
  let k = null,
    /** @type {any} */
    tgt = null;
  if (grp && inReach(grp).filter(o => pct(o) < H.group).length >= (R.units.length > 3 ? 3 : 2))
    k = grp;
  else if (li && pct(li) < H.urgent) [k, tgt] = [ins, li];
  else if (lc && pct(lc) < H.cast && safe) [k, tgt] = [cst, lc];
  else if (hot) {
    const t = [tank]
      .concat(inReach(hot))
      .find(
        o =>
          o &&
          !o.dead &&
          pct(o) < H.hot &&
          !(o.hots || []).some(x => x.id === hot.id) &&
          rdist(o, u) < healReach(hot),
      );
    if (t) [k, tgt] = [hot, t];
  }
  if (!k && li && pct(li) < H.instant) [k, tgt] = [ins, li];
  if (!k && lc && pct(lc) < H.instant && safe) [k, tgt] = [cst, lc];
  const cure = of('cleanse'),
    sick = cure && inReach(cure).find(ailing);
  if (!k && sick) [k, tgt] = [cure, sick];
  // The player picked the spell: it goes to whoever in its reach is most hurt.
  if (only) {
    k = ready.find(x => x.id === only);
    tgt = k?.type === 'cleanse' ? sick : lowIn(k);
    if (!k || (!tgt && k.type !== 'group')) return false;
  }
  if (!k) return false;
  u.mp -= k.mp;
  u.hcd[k.id] = k.cd;
  u.cd = 0.5;
  u.hgcd = 0.5;
  u.tag = k.n;
  u.tagT = 1.2;
  R.casts = R.casts || {};
  R.casts[k.type] = (R.casts[k.type] || 0) + 1;
  if (k.type === 'instant') raidHealUnit(u, tgt, base * k.pow);
  else if (k.type === 'cleanse') cleanse(tgt);
  else if (k.type === 'cast') {
    u.cast = { tgt, amt: base * k.pow, left: k.cast, n: k.n, full: k.cast };
    u.tag = t('raid.tag.casting', { skill: k.n });
    u.tagT = k.cast;
  } else if (k.type === 'hot') {
    if (k.now) raidHealUnit(u, tgt, base * k.now, true);
    tgt.hots = (tgt.hots || []).concat({
      id: k.id,
      amt: base * k.pow,
      left: k.dur,
      next: 1,
      from: u,
    });
    emit('fx', 'restore', u, tgt);
    R.fx.push({ k: 'heal', x: tgt.x, y: tgt.y, t: 0.6 });
    R.fx.push({ k: 'ring', x: tgt.x, y: tgt.y, r: 22, t: 0.5, col: '#7dffa8' });
  } else if (k.type === 'group') {
    emit('fx', 'restore', u, u);
    alive.forEach(o => {
      if (!o.dead && rdist(o, u) < k.range) {
        raidHealUnit(u, o, base * k.pow, true);
        R.fx.push({ k: 'heal', x: o.x, y: o.y, t: 0.6 });
      }
    });
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.7, col: '#7dffa8' });
  }
  return true;
}
