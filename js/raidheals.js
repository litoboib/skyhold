// Healers' heals in a fight, called like the other skills (js/raidskills.js): the bubble, what one heal
// gives, whom it reaches and who needs it most, and which of their own spells a healer casts.
import { t } from './text.js';
import { RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { emit } from './hooks.js';
import { raidAggro } from './raidfight.js';
import { HEAL_SKILLS } from './skills.js';
import { counted } from './fightkit.js';
import { ailing, cleanse } from './classskills.js';
import { healsOf } from './pathheals.js';

// Healer: Shield Bubble on ally o (by default the most hurt one in reach). For RAID.bubble.time
// seconds o soaks damage up to a share of their max health. Returns true if cast.
export function raidBubble(u, o) {
  const B = RAID.bubble;
  if ((u.bcd || 0) > 0.05) return false;
  if (!o) o = R.units.filter(a => !a.dead && rdist(a, u) <= B.r).sort(neediest)[0];
  if (!o || o.dead || rdist(o, u) > B.r) return false;
  u.bcd = B.cd;
  u.calm = 0;
  o.bub = Math.ceil(o.max * B.pow);
  o.bubT = B.time;
  R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 22, t: 0.5, col: '#8fd8ff' });
  u.tag = t('raid.ab.bubble');
  u.tagT = 0.8;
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
/** Orders friends for a heal: the most hurt first (by share of health), the tank first of equals. */
export const neediest = (a, b) =>
  a.hp / a.max - b.hp / b.max || +(b.beh === 'tank') - +(a.beh === 'tank');
// Chooses and uses one of this healer's own spells. Returns true if a spell was used.
export function raidHeal(u, alive, aggro, only) {
  // (On a path, their heals are its skills: js/pathskills.js, in raidSkill. Choir of Dawn stays a while.)
  if (!healsOf(u).length) return false;
  // A spell the player picks only waits for the short pause between spells, not for attacks.
  if (only ? (u.hgcd || 0) > 0 : u.cd > 0) return false;
  const base = RAID.healBase + u.atk * RAID.healAtk,
    pct = o => o.hp / o.max,
    // Each spell reaches its own distance (HEAL_SKILLS range).
    inReach = k => alive.filter(o => !o.dead && rdist(o, u) < healReach(k)).sort(neediest),
    lowIn = k => k && inReach(k)[0],
    safe = !aggro.some(g => rdist(g, u) < RAID.kiteAt * 1.6),
    tank = alive.find(o => o.beh === 'tank');
  const ready = healsOf(u)
    .map(id => HEAL_SKILLS[id] && { id, ...HEAL_SKILLS[id] })
    .filter(k => k && (u.hcd[k.id] || 0) <= 0);
  const of = t => ready.find(k => k.type === t),
    ins = of('instant'),
    cst = of('cast'),
    hot = of('hot'),
    grp = of('group'),
    li = lowIn(ins),
    lc = lowIn(cst);
  // When to heal, by spell (RAID.healAt): wait until an ally is really hurt, so the
  // spell is ready when it counts.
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
  u.calm = 0;
  u.hcd[k.id] = k.cd;
  u.cd = 0.5;
  u.hgcd = 0.5;
  u.tag = k.n;
  u.tagT = 1.2;
  counted(k.type);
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
