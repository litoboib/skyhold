// What champions do on the player's orders in a battle, part of the game's rules
// (docs/PORTING.md): a healer's long heal, carrying out an order, using a bag item, the abilities
// a champion can cast by hand (with the reach each shows) and casting them. The buttons and
// range rings that show them are in js/raidcontrol.js.
import { t } from './text.js';
import { ELS } from './champions.js';
import { DESC, DPS_SKILLS, HEAL_SKILLS, SUPPORT_USE, TANK_SKILLS } from './skills.js';
import { BAG, CONSUMABLE } from './gear.js';
import { RAID } from './dungeons.js';
import { healRing, restWhy, supportRing, windRing, winded } from './supportpick.js';
import { magePath } from './units.js';
import { ultimateOf } from './guardpath.js';
import { R, RELEM, rdist } from './raid.js';
import { raidAggro, raidAlive, wider, raidToast } from './raidfight.js';
import { raidMoveTo, raidNearestGob, unblocked } from './raidmove.js';
import { raidHurtGob, raidStrike } from './raidhits.js';
import { raidDps, raidMage, raidSkill, raidSweep, raidTaunt, raidWall } from './raidskills.js';
import { healReach, raidBubble, raidHeal, raidHealUnit } from './raidheals.js';
import { raidSupportCast, supportOf } from './supportskills.js';
import { raidWind, windOf } from './selfheal.js';
import { bashes, bashOnArrival, castsAlone, raidBash, runToBash } from './raidcasts.js';
import { roundShield } from './goblintricks.js';
import { angle } from './fightkit.js';
import { aimRing, castAt, inArea } from './aim.js';
import { classRing, classWhy } from './classskills.js';
import { delveShown } from './delve.js';
import { dClear, dSnap } from './delvewalk.js';
import { aimsOwn, presser, raidFire } from './freeshot.js';
import { paceOf, walks } from './pathfight.js';
import { castPath, pathAbilities, runToBreak } from './pathskills.js';
// A healer's long heal: keeps casting, or is interrupted by a monster in reach.
export function raidCastTick(u, nd, dt) {
  if (!u.cast) return false;
  if (nd < RAID.kiteAt || u.cast.tgt.dead) {
    u.tag = t('raid.tag.interrupted');
    u.tagT = 1;
    u.cast = null;
    return false;
  }
  u.cast.left -= dt;
  u.state = 'cast';
  if (u.cast.left <= 0) {
    raidHealUnit(u, u.cast.tgt, u.cast.amt);
    u.cast = null;
  }
  return true;
}

// Carries out a player's order. Returns false when the champion should act on their own.
export function raidOrder(u, aggro, alive, fighting, dt) {
  const o = u.order,
    hand = u.beh === 'tank' || u.beh === 'melee',
    reachOf = (/** @type {any} */ g) => (hand ? 26 + wider(g) : RAID.shootRange);
  if (o.k === 'attack') {
    if (o.g.dead) {
      u.order = null;
      return false;
    }
    // (Healers go on healing: "everyone on that one" is for their shots.)
    const heals = u.beh === 'healer' && castsAlone(u),
      near = heals && raidNearestGob(u, aggro);
    if (heals && raidCastTick(u, near ? rdist(u, near) : Infinity, dt)) return true;
    u.cast = null;
    if (o.bash) bashOnArrival(u, o);
    if (castsAlone(u) && fighting) raidSkill(u, aggro);
    if (o.g.dead) {
      u.order = null;
      return true;
    }
    if (roundShield(u, [o.g], dt)) return true;
    if (heals && raidHeal(u, alive, aggro)) return true;
    if (rdist(u, o.g) > reachOf(o.g) * 0.9 || (!hand && !dClear(u, o.g)))
      raidMoveTo(u, o.g.x, o.g.y, u.spd, dt);
    else if (u.cd <= 0) {
      raidStrike(u, o.g);
      u.cd = paceOf(u);
    }
    u.state = 'attack';
    return true;
  }
  if (o.k === 'move') {
    u.cast = null;
    if (raidMoveTo(u, o.x, o.y, u.spd * 1.05, dt)) {
      o.k = 'hold';
      o.idle = 0;
    }
    u.state = 'move';
    return true;
  }
  // Hold: fight from this spot without chasing; let go once the area is quiet for a while.
  o.idle = fighting ? 0 : (o.idle || 0) + dt;
  // While exploring, a champion holds where you put them until the party moves on.
  // So does one placed before a town's defense began, until told otherwise.
  if (o.idle > 3 && !o.placed && !(R.ex && !R.auto)) {
    u.order = null;
    return false;
  }
  if (rdist(u, o) > 12) raidMoveTo(u, o.x, o.y, u.spd, dt);
  u.state = 'holdpos';
  if (!fighting) return true;
  const near = raidNearestGob(u, aggro),
    nd = near ? rdist(u, near) : Infinity;
  if (raidCastTick(u, nd, dt)) return true;
  if (castsAlone(u)) raidSkill(u, aggro);
  if (u.beh === 'healer' && castsAlone(u) && raidHeal(u, alive, aggro)) return true;
  const foe = hand ? near : raidNearestGob(u, unblocked(u, aggro));
  if (u.cd <= 0 && foe && !foe.dead && rdist(u, foe) <= reachOf(foe)) {
    raidStrike(u, foe);
    u.cd = paceOf(u);
  }
  return true;
}

// Uses the consumable in bag slot i. Returns '' or why it could not be used.
export function raidUseItem(u, i) {
  const it = u.c.inv[i],
    k = it && CONSUMABLE[it.k];
  if (!k || u.dead || R.over) return '';
  if (u.bagCd > 0) return t('raid.moment', { name: u.name });
  if (k.heal && u.hp >= u.max) return t('raid.fullHp', { name: u.name });
  if (k.mana && u.mp >= u.mmax) return t('raid.fullMp', { name: u.name });
  if (k.bomb) {
    const g = raidNearestGob(u, inArea(u, RAID.shootRange));
    if (!g) return t('raid.noMonster');
    inArea(g, k.range).forEach(o => raidHurtGob(o, u.atk * k.bomb * RAID.heroDmg, u, 'crit'));
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col: '#ff7b22' });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.5, col: '#ff7b22' });
  }
  if (k.heal) {
    const a = Math.round(u.max * k.heal);
    u.hp = Math.min(u.max, u.hp + a);
    R.txt.push({ x: u.x, y: u.y - 18, s: '+' + a, col: '#7dffa8', t: 0.9 });
    R.fx.push({ k: 'heal', x: u.x, y: u.y, t: 0.6 });
  }
  if (k.mana) {
    const was = u.mp;
    u.mp = Math.min(u.mmax, u.mp + k.mana);
    // (A spell cast in the same moment still shows as mana spent: calmStep, js/raidrest.js.)
    if (u.mpWas != null) u.mpWas += u.mp - was;
    R.txt.push({ x: u.x, y: u.y - 18, s: '+' + k.mana, col: '#8ab8ff', t: 0.9 });
  }
  if (k.ward) {
    u.wall = Math.max(u.wall || 0, k.ward);
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#c9b48a' });
  }
  R.used[it.k] = (R.used[it.k] || 0) + 1;
  it.q--;
  if (it.q <= 0) u.c.inv[i] = null;
  u.bagCd = BAG.cd;
  u.tag = k.n;
  u.tagT = 1.2;
  return '';
}

// Where a damage skill reaches (r, around the champion) and the area it hits (area, around
// its target), for the ring shown on the ground.
export function raidDpsRing(u, k) {
  const reach = u.beh === 'melee' ? RAID.hand : RAID.shootRange,
    col = '#ff8a5a';
  if (k.type === 'cleave') return { r: k.range, col };
  const own = classRing(u, k);
  if (own) return { ...own, ...aimRing(k) };
  if (k.type === 'volley' || k.aim) return { r: reach, area: k.range, col, ...aimRing(k) };
  if (k.type === 'clone') return { r: k.reach, col: '#b69cff' };
  return null;
}

// The ring shown under a selected champion when no ability is being previewed.
export function raidBaseRing(u) {
  if (u.beh === 'healer') {
    const r = Math.max(...(u.c.heals || ['mend']).map(id => healReach(HEAL_SKILLS[id] || {})));
    return { r, col: '#7dffa8', heal: 1 };
  }
  if (u.beh === 'ranged') return { r: RAID.shootRange, col: '#ffe9a8' };
  return null;
}

export function raidItemRing(u, i) {
  const it = u.c.inv[i],
    k = it && CONSUMABLE[it.k];
  return k && k.bomb ? { r: RAID.shootRange, area: k.range, col: '#ff7b22' } : null;
}

// Where an aimed ability points before the player moves their thumb: at the nearest monster
// in sight, else where the champion faces.
export function raidAimDir(u) {
  const g = raidNearestGob(
    u,
    R.gobs.filter(o => !o.dead && delveShown(o)),
    RAID.sweep.r * 2,
  );
  return g ? angle(u, g) : u.face || 0;
}

// Every ability this champion can cast by hand. wait(): seconds until it can be used.
export function raidAbilities(u) {
  const c = u.c,
    out = [],
    path = !!walks(u);
  // (Whoever walks a path has its skills in place of their own, js/pathskills.js.)
  if (path) out.push(...pathAbilities(u));
  // The healer's Shield Bubble comes first (always on the wheel): tap it, then an ally.
  if (c.role === 'healer' && !path)
    out.push({
      id: 'b:bubble',
      e: '💠',
      n: t('raid.ab.bubble'),
      d: t('raid.ab.bubbleNote'),
      mp: RAID.bubble.mp,
      cd: RAID.bubble.cd,
      ring: { r: RAID.bubble.r, col: '#8fd8ff', heal: 1, pick: 1 },
      wait: () => u.bcd || 0,
    });
  if (c.role === 'healer' && !path)
    (c.heals || ['mend']).forEach(id => {
      const k = HEAL_SKILLS[id];
      if (k)
        out.push({
          id: 'h:' + id,
          e: '💚',
          n: k.n,
          d: k.d,
          mp: k.mp,
          cd: k.cd,
          ring: healRing(u, k),
          wait: () => Math.max(u.hcd[id] || 0, u.hgcd || 0),
        });
    });
  if (c.role === 'damage' && !path)
    magePath(c)
      .filter(sp => sp.known)
      .forEach(sp =>
        out.push({
          id: 'm:' + sp.n,
          e: (ELS[c.el] && ELS[c.el].e) || '✨',
          n: sp.n,
          d: sp.d,
          mp: sp.mp,
          cd: sp.cd,
          breaks: sp.breaks,
          ring: {
            r: RAID.shootRange,
            area: sp.type === 'chain' ? RAID.leap : sp.range,
            col: RELEM[c.el] || '#ffffff',
            ...aimRing(sp),
          },
          wait: () => Math.max(u.hcd[sp.n] || 0, u.scd),
        }),
      );
  if (c.role === 'damage' && !path)
    (c.dskills || []).forEach(id => {
      const k = DPS_SKILLS[id];
      if (k)
        out.push({
          id: 'd:' + id,
          e: '⚔️',
          n: k.n,
          d: k.d,
          mp: k.mp,
          cd: k.cd,
          breaks: k.breaks,
          ring: raidDpsRing(u, k),
          wait: () => Math.max(u.hcd[id] || 0, u.scd),
        });
    });
  if (c.role === 'tank' && !path)
    out.push(
      {
        id: 't:taunt',
        e: '📣',
        n: t('raid.ab.taunt'),
        d: t('raid.ab.tauntNote'),
        ring: { r: RAID.tauntR, col: '#ffb347' },
        mp: RAID.skill.tank.mp,
        cd: RAID.skill.tank.cd,
        wait: () => Math.max(0, u.scd),
      },
      {
        id: 'c:sweep',
        e: '🗡️',
        n: t('raid.ab.sweep'),
        d: t('raid.ab.sweepNote'),
        ring: { r: RAID.sweep.r, col: '#6fb6ff', arc: RAID.sweep.arc },
        mp: 0,
        cd: RAID.sweep.cd,
        wait: () => u.ccd || 0,
      },
      {
        id: 'k:bash',
        e: '💥',
        n: t('raid.ab.bash'),
        d: t('raid.ab.bashNote'),
        ring: { r: RAID.bash.r, col: '#ffe9a8' },
        mp: RAID.bash.mp,
        cd: RAID.bash.cd,
        breaks: true,
        lacks: () => (bashes(u) ? '' : t('raid.ab.bashBare')),
        wait: () => u.kcd || 0,
      },
    );
  const wind = windOf(c);
  if (wind && !(path && ultimateOf(c))) {
    const { n, d, mp, cd } = TANK_SKILLS[wind];
    out.push({ id: 'r:' + wind, e: '💚', n, d, mp, cd, ring: windRing(u), wait: () => u.rcd || 0 });
  }
  // (Last of the tank's: where they have five, it stands beside the wheel of four.)
  if (c.role === 'tank' && !path)
    out.push({
      id: 'w:wall',
      e: '🛡️',
      n: t('raid.tag.shieldWall'),
      d: t('raid.ab.wallNote'),
      mp: 0,
      cd: RAID.wallCd,
      wait: () => u.wcd || 0,
    });
  if ((c.role === 'enhancer' || c.role === 'sabotager') && !path)
    supportOf(c).forEach(k => {
      const use = SUPPORT_USE[k];
      out.push({
        id: 's:' + k,
        e: c.role === 'enhancer' ? '✨' : '🌀',
        n: k,
        d: DESC[k],
        mp: use.mp,
        cd: use.cd,
        breaks: use.breaks,
        ring: supportRing(u, k),
        wait: () => Math.max(u.hcd[k] || 0, u.scd),
      });
    });
  return out;
}

// Casts an ability the player tapped. Returns '' or why it could not be cast.
// dir: for an aimed ability (Sweeping Slash), the angle the player aimed it; left out, it aims
// itself. to: for one cast on an ally (Shield Bubble), who; left out, the most hurt in reach.
// at: for an area skill (js/aim.js), the spot it was aimed at; left out, it aims itself.
export function raidCast(u, id, dir, to, at) {
  if (at) return castAt(u, id, at);
  const a = raidAbilities(u).find(x => x.id === id),
    no = a && raidCantCast(u, a);
  if (!a || no !== '') return no || '';
  const aggro = raidAggro(),
    k = id.slice(2),
    ok = {
      h: () => raidHeal(u, raidAlive(), aggro, k),
      m: () => raidMage(u, aggro, k),
      d: () => raidDps(u, aggro, k),
      w: () => raidWall(u, true),
      r: () => winded(u) && raidWind(u, aggro, true),
      c: () => raidSweep(u, dir),
      b: () => raidBubble(u, to),
      t: () => raidTaunt(u, aggro, true),
      k: () => runToBash(u) || raidBash(u, true),
      s: () => raidSupportCast(u, aggro, k),
      p: () => (dir == null && runToBreak(u, k)) || castPath(u, k, true, dir),
    }[id[0]]();
  return ok
    ? ''
    : classWhy(id) || restWhy(id) || t('hb'.includes(id[0]) ? 'raid.noAlly' : 'raid.noMonster');
}

// Why champion u cannot cast ability a now ('' if they can; null if the battle is over).
export function raidCantCast(u, a) {
  if (u.dead || R.over) return null;
  if (a.lacks?.()) return a.lacks();
  if (u.cast) return t('raid.busy', { name: u.name });
  if (a.wait() > 0.05) return t('raid.notReady', { skill: a.n });
  if (u.mp < a.mp) return t('raid.noMana');
  return '';
}

// The big attack button, tapped: one swing or shot of whoever has it, from where they stand
// (js/freeshot.js). way: the angle the player steers, if they do (an Archer, a Mage or a Necromancer
// who leads keeps to the way they face).
export function raidAttack(u, /** @type {number | undefined} */ way = undefined) {
  if (u === presser() && raidFire(true, aimsOwn(u) ? undefined : way)) raidFire(false);
  return '';
}

// Orders a champion to walk to a spot (the stick, or the arrow keys).
export function raidOrderMove(s, x, y) {
  const to = dSnap(x, y, true);
  if (!to) return raidToast(t('raid.noWay'));
  s.retreat = false;
  s.cast = null;
  s.order = { k: 'move', x: to.x, y: to.y, placed: !!R.brief };
  s.tag = t('raid.state.move');
  s.tagT = 0.8;
}
