// The battle simulation: each step of a fight (raidStep), hits and damage, monsters waking and
// moving, champions' attacks, skills, spells, support and heals. Started by js/raid.js.
// ---------- simulation ----------
import { t } from './text.js';
import { DPS_SKILLS, HEAL_SKILLS, SUPPORT } from './skills.js';
import { BAG, CONSUMABLE, ENCHANT } from './gear.js';
import { BREAK, RAID } from './dungeons.js';
import { AILMENTS } from './monsters.js';
import { rand } from './core.js';
import { magePath } from './units.js';
import { relAdd, relV } from './relationships.js';
import { arcMul } from './town.js';
import { accOf, elMul, famOf, hitChance, kindOf } from './combat.js';
import { R, RCOL, RELEM, raidBreach, raidFinish, rclamp, rdist } from './raid.js';
import { raidCastTick, raidOrder, raidUseItem } from './raidcontrol.js';
import { dClear, dMoveTo, dWalk, delveDone, delveStep, delveUnit } from './delve.js';
import { FXCOL, fxBurst, fxHit, fxLunge, fxShake } from './fx.js';
import { sfx } from './audio.js';

export function raidAlive() {
  return R.units.filter(u => !u.dead);
}
export function raidAggro() {
  return R.gobs.filter(g => !g.dead && g.aggro);
}
export function raidToast(m) {
  R.msg = m;
  R.msgT = 3;
}
export function raidHurtGob(g, d, u, kind) {
  if (g.dead) return;
  if (u) u.calm = 0; // attacking puts a champion in combat (see raidStep)
  if (R.debuff.Wither > 0) d *= SUPPORT.Wither;
  if (u && u.rune && u.rune.els.includes(famOf(R.mon).weak)) d *= 1 + ENCHANT.weak;
  if (u && u.c && u.c.legend === 'emberlyn' && !u.clone) d *= 2 - u.hp / u.max;
  g.hp -= d;
  g.hitT = 0.15;
  if (kind !== 'bleed') fxHit(g, u, FXCOL[R.mon] || '#d0453a', kind === 'crit');
  if (!g.aggro) raidWake(g);
  g.threat.set(u, (g.threat.get(u) || 0) + d * (u.beh === 'tank' ? RAID.tankThreat : 1));
  if (d >= 1)
    R.txt.push({
      x: g.x,
      y: g.y - 14,
      s: Math.round(d) + '',
      col: kind === 'crit' ? '#ffd34d' : kind === 'bleed' ? '#ff4d5e' : '#fff',
      big: kind === 'crit',
      t: 0.8,
    });
  if (g.hp <= 0) {
    g.dead = true;
    R.killed++;
    // Necromancers raise some of the fallen to fight for the party.
    if (
      u &&
      u.c &&
      u.c.cls === 'Necromancer' &&
      !u.clone &&
      R.clones.filter(k => k.minion && !k.dead).length < 3 &&
      rand() < 0.3
    ) {
      R.clones.push({
        clone: true,
        minion: true,
        c: u.c,
        name: 'Risen ' + (kindOf(g).n || 'monster').toLowerCase(),
        beh: 'melee',
        x: g.x,
        y: g.y,
        hp: g.max * 0.6,
        max: g.max * 0.6,
        atk: Math.max(2, u.atk * 0.35),
        def: 0,
        life: 1e9,
        cd: 0.5,
        face: 0,
        hitT: 0,
        dead: false,
      });
    }
    R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
    fxBurst(g.x, g.y, FXCOL[R.mon] || '#d0453a', g.boss ? 26 : 9, g.boss ? 120 : 70);
    if (g.boss) fxShake(7);
    const left = R.gobs.filter(x => !x.dead && x.camp === g.camp).length;
    if (!left) {
      const k = R.map.camps[g.camp];
      k.freed = true;
      k.cheer = 4;
      raidToast(
        t(
          R.mode === 'raid'
            ? 'raid.liberated'
            : R.mode === 'defense'
              ? 'raid.stopped'
              : 'raid.campCleared',
          {
            name: k.name,
          },
        ),
      );
      sfx('win');
    }
  }
}
// Ailment id (AILMENTS) on champion u from monster g; the same one again starts it over.
export function raidAfflict(u, g, id) {
  const A = AILMENTS[id];
  u.ails = (u.ails || []).filter(a => a.id !== id);
  u.ails.push({ id, amt: g.atk * A.pow, left: A.dur, next: 1, from: g });
}
// kind 'ail': health lost to an ailment (a bleed...), which armor, walls and wards do not lessen
// and no friend can step in front of.
function raidHurtUnit(u, d, from, kind) {
  if (u.dead) return;
  u.calm = 0; // in combat (see raidStep)
  if (kind === 'ail') d = Math.max(1, Math.round(d));
  else
    d = Math.max(
      1,
      Math.round(
        d *
          (u.wall > 0 ? 0.5 : 1) *
          (R.buff.Ward > 0 ? SUPPORT.Ward : 1) *
          (u.c && u.c.legend === 'emberlyn' && !u.clone ? 0.75 : 1) -
          u.def,
      ),
    );
  // A close friend may throw themselves in front of a killing blow, once per battle.
  if (kind !== 'ail' && !u.clone && u.hp + (u.sh || 0) - d <= 0 && !u.saved) {
    const bf = raidAlive().find(
      o => o !== u && relV(o.name, u.name) >= 60 && o.hp > d && rdist(o, u) < 150,
    );
    if (bf && rand() < 0.35) {
      u.saved = 1;
      bf.hp -= Math.round(d * 0.6);
      R.saves.push(t('raid.threw', { a: bf.name, b: u.name }));
      raidToast(t('raid.shields', { a: bf.name, b: u.name }));
      relAdd(bf.name, u.name, 10);
      return;
    }
  }
  const ab = Math.min(u.sh || 0, d);
  if (ab) u.sh -= ab;
  d -= ab;
  u.hp -= d;
  u.hitT = 0.15;
  if (kind !== 'ail') fxHit(u, from, '#e04a3a', d > u.max * 0.18 || (from && from.boss));
  u.hits = (u.hits || 0) + 1;
  R.txt.push({
    x: u.x,
    y: u.y - 16,
    s: '-' + d,
    col: kind === 'ail' ? '#ff4d5e' : '#ff8a7a',
    t: 0.8,
  });
  if (u.hp <= 0) {
    u.hp = 0;
    u.dead = true;
    u.diedAt = R.map.camps.findIndex(k => !k.freed);
    if (!u.clone) raidToast(t('raid.fell', { name: u.name }));
    else if (u.minion) raidToast(t('raid.crumbles', { name: u.name }));
    fxBurst(u.x, u.y, '#9a948c', 14, 60);
    fxShake(5);
    R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.8 });
  }
}
// Monster w has noticed the party: it wakes with its own pack, and any sleeping monster standing
// within RAID.packCall of one of them joins in. The rest of the room sleeps on, so a careful
// party can pull one pack at a time. (Bosses and dungeon-break waves wake their whole camp.)
function raidWake(w) {
  const woke = [],
    wake = g => {
      if (g.dead || g.aggro || R.t < g.spawnAt) return;
      g.aggro = true;
      woke.push(g);
      const near = raidAlive().reduce((a, u) => (!a || rdist(u, g) < rdist(a, g) ? u : a), null);
      if (near) g.threat.set(near, 5);
    };
  const whole = w.boss || w.pack == null || w.pack < 0 || R.mode === 'defense';
  R.gobs.forEach(g => g.camp === w.camp && (whole || g.pack === w.pack) && wake(g));
  for (let i = 0; i < woke.length; i++)
    R.gobs.forEach(g => g.camp === w.camp && rdist(g, woke[i]) < RAID.packCall && wake(g));
}
export function raidMoveTo(o, tx, ty, spd, dt) {
  if (R && R.map.grid) return dMoveTo(o, tx, ty, spd, dt);
  const dx = tx - o.x,
    dy = ty - o.y,
    d = Math.hypot(dx, dy);
  if (d < 2) return true;
  const s = Math.min(d, spd * dt);
  o.x += (dx / d) * s;
  o.y += (dy / d) * s;
  o.face = Math.atan2(dy, dx);
  return false;
}
export function raidNearestGob(p, list, maxD = Infinity) {
  let b = /** @type {any} */ (null), // the nearest monster (monsters are not typed yet)
    bd = maxD;
  list.forEach(g => {
    const d = rdist(p, g);
    if (d < bd) {
      bd = d;
      b = g;
    }
  });
  return b;
}
// Damage bonus from the enhancers' active skills.
function raidBuffMul() {
  return (R.buff.Fury > 0 ? SUPPORT.Fury : 1) * (R.buff.Focus > 0 ? SUPPORT.Focus : 1);
}
// Whether champion u's ranged shot lands on monster g: accuracy against the monster's agility
// (RAID.acc). A dodged shot still puts both in the fight and shows "Miss".
export function raidShotLands(u, g) {
  const acc = accOf(u.c) + (R.buff.Focus > 0 ? SUPPORT.FocusAcc : 0),
    p = hitChance(acc, g.agi || 0) / 100;
  if (rand() < p) return true;
  u.calm = 0;
  if (!g.aggro) raidWake(g);
  if (!g.threat.has(u)) g.threat.set(u, 1);
  R.missed = (R.missed || 0) + 1;
  R.txt.push({ x: g.x, y: g.y - 14, s: t('raid.miss'), col: '#b8c0cc', t: 0.8 });
  return false;
}
// One attack from champion u against monster g.
export function raidStrike(u, g) {
  const B = R.buff,
    crit =
      rand() <
      0.1 +
        (u.c.cls === 'Assassin' ? 0.25 : 0) +
        ((u.rw && u.rw.crit) || 0) +
        ((u.rune && u.rune.crit) || 0) +
        (B.Edge > 0 ? SUPPORT.Edge : 0);
  const cm = crit ? (u.c.cls === 'Assassin' ? 2.2 : 1.5) + (B.Edge > 0 ? 0.5 : 0) : 1,
    rm = raidBuffMul() * (u.c.el ? elMul(u.c.el, R.mon) : 1) * (u.ambush || 1),
    pierce =
      B.Pierce > 0 || u.c.cls === 'Mage' || u.c.cls === 'Necromancer' || (u.rw && u.rw.pierce);
  const hit = s => Math.max(1, u.atk * s * cm * rm * RAID.heroDmg - (pierce ? 0 : g.def));
  u.ambush = 0;
  fxLunge(u, g);
  if (u.rw) {
    for (let i = 0; i < u.rw.shots; i++)
      if (raidShotLands(u, g)) raidHurtGob(g, hit(u.rw.hit), u, crit ? 'crit' : '');
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: u.rw.shots });
  } else if (u.beh === 'ranged' || u.beh === 'healer') {
    const lands = raidShotLands(u, g);
    if (lands) raidHurtGob(g, hit(1), u, crit ? 'crit' : '');
    if (lands && u.c.cls === 'Mage')
      R.gobs.forEach(o => {
        if (o !== g && !o.dead && rdist(o, g) < 45) raidHurtGob(o, hit(0.4), u, '');
      });
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.22, col: RCOL[u.c.role] });
  } else {
    raidHurtGob(g, hit(1), u, crit ? 'crit' : '');
    R.fx.push({ k: 'slash', x: g.x, y: g.y, a: u.face, t: 0.2 });
  }
}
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
  const em = (u.c.el ? elMul(u.c.el, R.mon) : 1) * raidBuffMul(),
    hit = (g, p) =>
      raidHurtGob(
        g,
        Math.max(1, u.atk * p * em * RAID.heroDmg - (R.buff.Pierce > 0 ? 0 : g.def)),
        u,
        'crit',
      );
  for (const k of ready) {
    if (k.type === 'cleave') {
      const near = aggro.filter(g => rdist(g, u) < k.range);
      if (near.length < (force ? 1 : 2)) continue;
      near.forEach(g => hit(g, k.pow));
      R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.3, col: '#ff6b5a' });
    } else if (k.type === 'volley') {
      const g = raidNearestGob(u, aggro, reach);
      if (!g || aggro.filter(o => rdist(o, g) < k.range).length < (force ? 1 : 3)) continue;
      aggro.filter(o => rdist(o, g) < k.range && raidShotLands(u, o)).forEach(o => hit(o, k.pow));
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.4, col: '#ff9a3c' });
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
        amt: u.atk * k.pow * em * RAID.heroDmg,
        left: k.dur,
        next: 1,
        from: u,
      });
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.4, col: '#b3122a' });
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
      const g =
        aggro.find(o => o.tgt && o.tgt !== u && o.tgt.beh !== 'tank' && rdist(o, u) < 320) ||
        aggro.filter(o => rdist(o, u) < 260).sort((a, b) => rdist(b, u) - rdist(a, u))[0];
      if (!g || (!force && rdist(g, u) < 60)) continue;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      const tg = g.tgt || u,
        dx = g.x - tg.x,
        dy = g.y - tg.y,
        dd = Math.hypot(dx, dy) || 1;
      u.x = g.x + (dx / dd) * 18;
      u.y = g.y + (dy / dd) * 18;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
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
    } else continue;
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
// A mage casts the strongest ready spell from their elemental path that fits the fight.
export function raidMage(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const el = u.c.el,
    em = (el ? elMul(el, R.mon) : 1) * raidBuffMul() * arcMul(u.c);
  const ready = magePath(u.c)
    .filter(sp => sp.known && (!only || sp.n === only) && (u.hcd[sp.n] || 0) <= 0 && u.mp >= sp.mp)
    .reverse();
  // Spells can miss like any ranged shot (raidShotLands): each monster dodges on its own.
  const hit = (g, p) => {
    if (!raidShotLands(u, g)) return false;
    raidHurtGob(g, Math.max(1, u.atk * p * em * RAID.heroDmg), u, 'crit');
    return true;
  };
  const col = RELEM[el] || '#fff';
  for (const sp of ready) {
    const g = raidNearestGob(u, aggro, RAID.shootRange);
    if (!g) return false;
    const group = sp.range ? aggro.filter(o => rdist(o, g) < sp.range) : [g];
    if (!force && (sp.type === 'volley' || sp.type === 'slow') && sp.range > 40 && group.length < 2)
      continue;
    if (sp.type === 'dot') {
      if (!force && (g.dots || []).some(d => d.id === sp.n)) continue;
      // A dodged spell leaves no burn behind.
      if (hit(g, 1))
        g.dots = (g.dots || []).concat({
          id: sp.n,
          amt: u.atk * sp.pow * em * RAID.heroDmg,
          left: sp.dur,
          next: 1,
          from: u,
        });
    } else if (sp.type === 'volley' || sp.type === 'slow') {
      group.forEach(o => {
        if (hit(o, sp.pow) && sp.type === 'slow') o.slow = Math.max(o.slow, sp.dur);
      });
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
      hitList.forEach(o => hit(o, sp.pow));
    } else continue;
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: Math.max(20, sp.range || 20), t: 0.45, col });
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
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 120, t: 0.6, col: '#ffd34d' });
  } else {
    R.debuff[k] = SUPPORT.time;
    const g = raidNearestGob(u, aggro) || u;
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 140, t: 0.6, col: '#a77be0' });
  }
  u.tag = k;
  return true;
}
export function raidSkill(u, aggro) {
  if (u.c.role === 'damage') return (u.c.cls === 'Mage' && raidMage(u, aggro)) || raidDps(u, aggro);
  if (u.beh === 'tank') {
    if (u.scd > 0 || u.mp < RAID.skill.tank.mp) return false;
    return raidWall(u) || raidTaunt(u, aggro);
  }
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
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: RAID.tauntR, t: 0.6, col: '#ffb347' });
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
    inReach = k => alive.filter(o => rdist(o, u) < healReach(k)).sort((a, b) => pct(a) - pct(b)),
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
  if (grp && inReach(grp).filter(o => pct(o) < H.group).length >= 3) k = grp;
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
  // The player picked the spell: it goes to whoever in its reach is most hurt.
  if (only) {
    k = ready.find(x => x.id === only);
    tgt = lowIn(k);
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
  else if (k.type === 'cast') {
    u.cast = { tgt, amt: base * k.pow, left: k.cast, n: k.n, full: k.cast };
    u.tag = t('raid.tag.casting', { skill: k.n });
    u.tagT = k.cast;
  } else if (k.type === 'hot') {
    tgt.hots = (tgt.hots || []).concat({
      id: k.id,
      amt: base * k.pow,
      left: k.dur,
      next: 1,
      from: u,
    });
    R.fx.push({ k: 'ring', x: tgt.x, y: tgt.y, r: 22, t: 0.5, col: '#7dffa8' });
  } else if (k.type === 'group') {
    alive.forEach(o => {
      if (rdist(o, u) < k.range) raidHealUnit(u, o, base * k.pow, true);
    });
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.7, col: '#7dffa8' });
  }
  return true;
}

// Whether champion u stands where awake monster g could attack them: within its reach (close by
// for a melee monster, its shooting range for archers and casters) with a clear line to them.
const inReachOf = (g, u) =>
  !g.dead && rdist(g, u) <= (g.rng || 22) + RAID.calmReach && (!R.ex || dClear(g, u));
// Who the party marches behind: the tank, else the first still standing.
const tank0 = alive => alive.find(u => u.beh === 'tank') || alive[0];
export function raidStep(dt) {
  if (!R || R.over) return;
  R.t += dt;
  for (const k in R.buff) R.buff[k] = Math.max(0, R.buff[k] - dt);
  for (const k in R.debuff) R.debuff[k] = Math.max(0, R.debuff[k] - dt);
  R.msgT = Math.max(0, R.msgT - dt);
  const alive = raidAlive(),
    aggro = raidAggro(),
    fighting = aggro.length > 0,
    tank = alive.find(u => u.beh === 'tank'),
    healers = alive.filter(u => u.beh === 'healer'),
    next = R.map.camps.find(k => !k.freed && !k.side);
  if (!alive.length) return raidFinish(R.won);
  if (R.ex) delveStep(dt);
  // Party anchor: the tank leads; the rest follow at role-based distances.
  const lead = tank || alive[0];
  const camp = R.mode === 'defense' ? R.map.hold : next || R.map.camps[R.map.camps.length - 1],
    head = tank0(alive);
  // Packs sleep apart (raidWake): once the party has reached the camp, it goes on to the camp's
  // nearest sleeping monster.
  if (next && head && rdist(head, next) < 120) R.reached = next.i;
  const sleeper =
      next && head && R.reached === next.i
        ? raidNearestGob(
            head,
            R.gobs.filter(g => g.camp === next.i && !g.dead && !g.aggro),
          )
        : null,
    goal = sleeper || camp;
  // Enemy centre, used to decide what "behind the tank" means.
  const ec = fighting
    ? {
        x: aggro.reduce((a, g) => a + g.x, 0) / aggro.length,
        y: aggro.reduce((a, g) => a + g.y, 0) / aggro.length,
      }
    : goal;
  const away = (() => {
    const dx = lead.x - ec.x,
      dy = lead.y - ec.y,
      d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  })();
  alive.forEach((u, idx) => {
    u.cd -= dt / (R.buff.Haste > 0 ? SUPPORT.Haste : 1);
    u.scd -= dt;
    u.hitT = Math.max(0, u.hitT - dt);
    if (u.tagT) u.tagT = Math.max(0, u.tagT - dt);
    if (!u.tagT) u.tag = '';
    // Out of combat: a champion who for RAID.calm seconds has not attacked, cast a spell (spent
    // mana), been hit or been a monster's target. Only then do their health and mana slowly
    // refill; in combat, health comes back only from a healer's spells and potions, and mana
    // only from a mana tonic.
    if (u.mp < (u.mpWas ?? u.mp) || aggro.some(g => g.tgt === u || inReachOf(g, u))) u.calm = 0;
    u.calm = (u.calm || 0) + dt;
    if (u.calm >= RAID.calm) {
      u.mp = Math.min(u.mmax, u.mp + RAID.manaRest[u.beh] * dt);
      u.hp = Math.min(u.max, u.hp + u.max * RAID.hpRest * dt);
    }
    u.mpWas = u.mp;
    u.hid = Math.max(0, (u.hid || 0) - dt);
    u.wall = Math.max(0, (u.wall || 0) - dt);
    u.wcd = Math.max(0, (u.wcd || 0) - dt);
    for (const id in u.hcd) u.hcd[id] -= dt;
    (u.hots || []).forEach(h => {
      h.left -= dt;
      h.next -= dt;
      if (h.next <= 0) {
        h.next += 1;
        raidHealUnit(h.from, u, h.amt, true);
      }
    });
    u.hots = (u.hots || []).filter(h => h.left > 0);
    // Ailments (a bleed...) take their health every second until they wear off.
    (u.ails || []).forEach(a => {
      a.left -= dt;
      a.next -= dt;
      if (a.next <= 0) {
        a.next += 1;
        raidHurtUnit(u, a.amt, a.from, 'ail');
      }
    });
    u.ails = (u.ails || []).filter(a => a.left > 0);
    if (u.dead) return;
    u.bagCd = Math.max(0, u.bagCd - dt);
    u.hgcd = Math.max(0, (u.hgcd || 0) - dt);
    // On auto, champions drink a potion from their own bag when close to falling.
    if (fighting && !u.manual && u.hp / u.max < BAG.autoAt && u.bagCd <= 0) {
      const i = u.c.inv.findIndex(it => it && CONSUMABLE[it.k] && CONSUMABLE[it.k].heal);
      if (i >= 0) raidUseItem(u, i);
    }
    if (u.order && raidOrder(u, aggro, alive, fighting, dt)) return;
    // Exploring: the party goes only where you send it (js/delve.js).
    if (R.ex && !R.auto && delveUnit(u, aggro, alive, fighting, dt)) return;
    const side = ((idx % 3) - 1) * 34;
    const near = raidNearestGob(u, aggro);
    const nd = near ? rdist(u, near) : Infinity;
    if (!fighting) {
      // March in formation toward the next camp.
      if (u === lead) {
        const d = rdist(u, goal);
        if (d > 40) raidMoveTo(u, goal.x, goal.y, u.spd * 0.9, dt);
      } else {
        const back = u.beh === 'melee' ? 40 : u.beh === 'tank' ? 20 : 80;
        raidMoveTo(
          u,
          lead.x + away.x * back - away.y * side,
          lead.y + away.y * back + away.x * side,
          u.spd,
          dt,
        );
      }
      u.state = 'march';
      return;
    }
    if (!u.manual) raidSkill(u, aggro);
    if (u.beh === 'tank') {
      // Peel: go for goblins chasing anyone else first.
      const peel = aggro
        .filter(g => g.tgt && g.tgt !== u && !g.tgt.dead)
        .sort((a, b) => rdist(a, a.tgt) - rdist(b, b.tgt))[0];
      const foe = peel || near;
      u.state = peel ? 'peel' : 'hold';
      if (rdist(u, foe) > 26) raidMoveTo(u, foe.x, foe.y, u.spd, dt);
      else if (u.cd <= 0) {
        raidStrike(u, foe);
        u.cd = RAID.atkCd.tank;
      }
    } else if (u.beh === 'melee') {
      if (u.retreat && (u.hp / u.max >= RAID.returnAt || !healers.length)) u.retreat = false;
      if (!u.retreat && u.hp / u.max < RAID.retreatAt && healers.length) {
        u.retreat = true;
        u.tag = t('raid.state.retreat');
        u.tagT = 1.5;
      }
      if (u.retreat) {
        const h = healers[0];
        raidMoveTo(u, h.x + away.x * 20 + side * 0.3, h.y + away.y * 20, u.spd * 1.1, dt);
        u.state = 'retreat';
        return;
      }
      const foe =
        (tank && aggro.filter(g => g.tgt === tank).sort((a, b) => rdist(a, u) - rdist(b, u))[0]) ||
        near;
      u.state = 'fight';
      if (rdist(u, foe) > 24) raidMoveTo(u, foe.x, foe.y, u.spd, dt);
      else if (u.cd <= 0) {
        raidStrike(u, foe);
        u.cd = RAID.atkCd.melee;
      }
    } else {
      // Ranged and healers stay back and kite anything that gets into melee range.
      if (raidCastTick(u, nd, dt)) return;
      const want = u.beh === 'healer' ? RAID.healerBack : RAID.rangedBack;
      if (nd < RAID.kiteAt) {
        const dx = u.x - near.x,
          dy = u.y - near.y,
          d = Math.hypot(dx, dy) || 1;
        raidMoveTo(
          u,
          u.x + (dx / d) * 60 + away.x * 30,
          u.y + (dy / d) * 60 + away.y * 30,
          u.spd * 1.15,
          dt,
        );
        u.state = 'kite';
        u.kites = (u.kites || 0) + dt;
      } else {
        const px = lead.x + away.x * want - away.y * side,
          py = lead.y + away.y * want + away.x * side;
        if (rdist(u, { x: px, y: py }) > 12) raidMoveTo(u, px, py, u.spd, dt);
        u.state = 'back';
      }
      if (u.beh === 'healer') {
        if (!(!u.manual && raidHeal(u, alive, aggro)) && u.cd <= 0 && nd < RAID.shootRange) {
          raidStrike(u, near);
          u.cd = RAID.atkCd.ranged;
        }
      } else if (u.cd <= 0) {
        const foe =
          (tank && aggro.filter(g => g.tgt === tank && rdist(g, u) < RAID.shootRange)[0]) ||
          raidNearestGob(u, aggro, RAID.shootRange);
        if (foe) {
          raidStrike(u, foe);
          u.cd = RAID.atkCd.ranged;
        } else if (near) raidMoveTo(u, near.x, near.y, u.spd, dt);
      }
    }
  });
  // Wake camps the party walks into.
  R.gobs.forEach(g => {
    if (
      !g.dead &&
      !g.aggro &&
      R.t >= g.spawnAt &&
      alive.some(u => rdist(u, g) < RAID.aggroR && dClear(u, g))
    )
      raidWake(g);
  });
  // Shadow clones fight the nearest goblin until they fade.
  R.clones.forEach(k => {
    if (k.dead) return;
    k.life -= dt;
    k.cd -= dt;
    k.hitT = Math.max(0, k.hitT - dt);
    if (k.life <= 0) {
      k.dead = true;
      R.fx.push({ k: 'puff', x: k.x, y: k.y, t: 0.5 });
      return;
    }
    const g = raidNearestGob(k, aggro);
    if (!g) return;
    if (rdist(k, g) > 24) raidMoveTo(k, g.x, g.y, 110, dt);
    else if (k.cd <= 0) {
      raidHurtGob(g, Math.max(1, k.atk * RAID.heroDmg - g.def), k, '');
      R.fx.push({ k: 'slash', x: g.x, y: g.y, a: k.face, t: 0.2 });
      k.cd = RAID.atkCd.melee;
    }
  });
  R.clones = R.clones.filter(k => !k.dead);
  // In a dungeon break, the next wave comes early once the field is clear.
  if (R.mode === 'defense' && !R.gobs.some(g => !g.dead && R.t >= g.spawnAt)) {
    const nx = R.gobs.filter(g => !g.dead).reduce((a, g) => Math.min(a, g.spawnAt), Infinity);
    if (nx < Infinity) R.gobs.forEach(g => g.spawnAt === nx && (g.spawnAt = R.t));
  }
  // Goblins.
  R.gobs.forEach(g => {
    if (g.dead || R.t < g.spawnAt) return;
    g.hitT = Math.max(0, g.hitT - dt);
    g.cd -= dt;
    g.slow = Math.max(0, g.slow - dt);
    g.weak = Math.max(0, g.weak - dt);
    g.wob += dt * 6;
    if (g.dots && g.dots.length) {
      g.dots.forEach(d => {
        d.left -= dt;
        d.next -= dt;
        if (d.next <= 0 && !g.dead) {
          d.next += 1;
          raidHurtGob(g, d.amt, d.from, 'bleed');
        }
      });
      g.dots = g.dots.filter(d => d.left > 0);
    }
    if (!g.aggro) {
      // Invaders march on the town gate until someone stops them.
      if (R.mode === 'defense') {
        const gt = R.map.gate,
          tx = gt.x + ((g.wob * 7) % 80) - 40;
        if (raidMoveTo(g, tx, gt.y + 30, g.spd * BREAK.march * (g.slow > 0 ? 0.55 : 1), dt))
          raidBreach(g);
      }
      return;
    }
    if (R.mode === 'defense' && g.y > R.map.gate.y + 20) return raidBreach(g);
    g.taunt = Math.max(0, g.taunt - dt);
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
    const t = g.tgt;
    if (!t || t.dead) return;
    const d = rdist(g, t);
    const DB = R.debuff,
      slow = g.slow > 0 || DB.Slow > 0 ? SUPPORT.Slow : 1;
    // Melee monsters close in; archers and casters attack from their range.
    if (d > (g.rng || 22)) raidMoveTo(g, t.x, t.y, g.spd * slow, dt);
    else if (g.cd <= 0) {
      const K = kindOf(g);
      if (g.rng)
        R.fx.push(
          K.shot === 'bolt'
            ? { k: 'bolt', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.22, col: K.sc || '#b07cff' }
            : { k: 'arrow', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.18, n: 1 },
        );
      else fxLunge(g, t);
      raidHurtUnit(
        t,
        g.atk *
          (g.weak > 0 || DB.Hex > 0 ? SUPPORT.Hex : 1) *
          (!(DB.Silence > 0) && rand() < 0.2 ? 2 : 1),
        g,
      );
      // Some monsters' hits leave an ailment (a dire wolf's bite may make them bleed).
      if (K.inflict && !t.dead && rand() < K.inflict[1]) raidAfflict(t, g, K.inflict[0]);
      g.cd = ((g.mcd || R.mcd) * (g.boss ? 1.3 : 1)) / slow;
      if (!g.rng) R.fx.push({ k: 'claw', x: t.x, y: t.y, t: 0.15 });
    }
  });
  // Keep bodies from stacking.
  const marching = R.ex && !R.auto && (R.dest || !fighting);
  const bodies = alive.concat(
    R.clones,
    R.gobs.filter(g => !g.dead && g.aggro),
  );
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i],
        b = bodies[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy),
        m = (a.boss || b.boss ? 26 : 18) - d;
      // On the march, champions slip past each other in narrow corridors.
      if (marching && a.c && b.c) continue;
      if (m > 0 && d > 0.01) {
        const px = (dx / d) * m * 0.5,
          py = (dy / d) * m * 0.5;
        // Never into a wall.
        if (dWalk(a.x - px, a.y - py, !!a.c)) {
          a.x -= px;
          a.y -= py;
        }
        if (dWalk(b.x + px, b.y + py, !!b.c)) {
          b.x += px;
          b.y += py;
        }
      }
    }
  bodies.forEach(o => {
    o.x = rclamp(o.x, 20, R.map.w - 20);
    o.y = rclamp(o.y, 20, R.map.h - 20);
  });
  R.fx.forEach(f => (f.t -= dt));
  R.fx = R.fx.filter(f => f.t > 0);
  R.txt.forEach(f => {
    f.t -= dt;
    f.y -= 22 * dt;
  });
  R.txt = R.txt.filter(f => f.t > 0).slice(-60);
  R.map.camps.forEach(k => (k.cheer = Math.max(0, k.cheer - dt)));
  // End conditions.
  const dead = R.units.filter(u => u.dead).length;
  if (R.mode === 'defense') {
    if (R.gobs.every(g => g.dead)) {
      R.endT += dt;
      if (R.endT > 1.5) raidFinish(true);
    } else if (!alive.length) raidFinish(false);
    return;
  }
  // Won once every room on the way is cleared; side rooms are up to you.
  if (!R.won && R.map.camps.every(k => k.freed || k.side)) {
    R.won = true;
    if (R.ex && !R.auto && !delveDone())
      raidToast('Level cleared! Explore what is left, or tap Leave.');
  }
  if (R.won && (!R.ex || R.auto || delveDone())) {
    R.endT += dt;
    if (R.endT > 1.5) raidFinish(true);
  } else if (dead >= RAID.loseDead || !alive.length) raidFinish(R.won);
}
