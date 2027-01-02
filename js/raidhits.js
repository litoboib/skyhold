// Who is hurt in a battle and by how much, part of the game's rules (docs/PORTING.md): a blow on a
// monster or on a champion, ailments, armour, buffs, whether a shot lands, a champion's own strike, and
// falling. The step that calls these is js/raidfight.js.
import { giftMul } from './findlast.js';
import { itemWeight, loadInfo } from './pack.js';
import { t } from './text.js';
import { nextSwing, swingOf } from './tankswings.js';
import { emit } from './hooks.js';
import { SUPPORT } from './skills.js';
import { ENCHANT, SETS } from './gear.js';
import { RAID } from './dungeons.js';
import { AILMENTS, FXCOL } from './monsters.js';
import { ROADS } from './roadtable.js';
import { pick, rand, save } from './core.js';
import { gradeName, newItem } from './inventory.js';
import { relAdd, relV, remember } from './relationships.js';
import { accOf, elMul, famOf, hitChance, kindOf, pastArmor } from './combat.js';
import { R, RCOL, rdist } from './raid.js';
import { leechHit } from './selfheal.js';
import { gritted, openWound, raiseByChance } from './classskills.js';
import { pastShield } from './goblintricks.js';
import { openTo, trollFell } from './troll.js';
import { raidAlive, raidToast } from './raidfight.js';
import { raidWake } from './raidmove.js';
import { note } from './mist.js';
import {
  blowLanded,
  blowPow,
  landsNow,
  pathTakes,
  soaked,
  threatOf,
  refuses,
  shotTakes,
  walks,
} from './pathfight.js';
import { countHit } from './crumble.js';
import { plainThrough, sureBlow } from './blades.js';
import { budOpens } from './buds.js';
import { drawing, drew } from './reddoctor.js';

// Gear a fallen monster leaves. In the Mist it goes into the packs, if there is room; in a dungeon it
// is the party's once the battle is won (js/raidresults.js). A town's defense and the street pay none.
/** @param {any} g @param {any[]} gear */
function leaveGear(g, gear) {
  for (const it of gear) {
    if (!R.mist) (R.gear ||= []).push(it);
    else if (loadInfo(R).free < itemWeight(it)) {
      raidToast(t('field.noGear', { name: gradeName(it) }));
      continue;
    } else {
      R.mist.gear.push(it);
      note(R, t('raid.mist.found', { item: gradeName(it) }));
    }
    emit('gear', g, it);
  }
  if (!R.mist && gear.length)
    raidToast(t('raid.foundGear', { item: gear.map(gradeName).join(', ') }));
}
/** Its own loot table (`loot` in js/monsters.js), each line thrown for by itself; in the goblin town the
 * troll and the warchief fill up to their `pieces` with ordinary gear or, now and
 * then, a piece of a set (`hoard`). Goblins the warchief's horn
 * called carry nothing: he may call for ever. @param {any} g */
export function rollMonsterLoot(g) {
  if (g.called || (!R.mist && !R.road && R.mode !== 'raid' && R.mode !== 'dungeon'))
    return { crystals: 0, gear: [] };
  const crystals = R.road && rand() < R.road.chance ? 1 : 0;
  const ordinary = R.road && rand() < 0.08 * ROADS.goblins.gearFactor ? [newItem(R.LS)] : [];
  const { loot = [], pieces = 0, hoard } = kindOf(g),
    of = (/** @type {string} */ set) => pick(SETS[set].pieces),
    got = loot
      .filter(l => rand() < l.p * (R.road ? ROADS.goblins.gearFactor : 1))
      .map(l => newItem(R.LS, l.set ? of(l.set) : l.b));
  while (!R.mist && R.mode === 'raid' && got.length < pieces)
    got.push(newItem(R.LS, hoard && rand() < hoard.p ? of(pick(hoard.sets)) : undefined));
  return { crystals, gear: ordinary.concat(got) };
}
export function raidHurtGob(g, d, u, kind) {
  if (g.dead) return;
  if (u) u.calm = 0; // attacking puts a champion in combat (see raidStep)
  if (R.debuff.Wither > 0) d *= SUPPORT.Wither;
  if (u && u.rune && u.rune.els.includes(famOf(g.family || R.mon).weak)) d *= 1 + ENCHANT.weak;
  if (u && u.c && u.c.legend === 'emberlyn' && !u.clone) d *= 2 - u.hp / u.max;
  if (u && u.ails) d *= raidAilMul(u, 'weak');
  // Count landed hits, never missed shots or damage over time.
  if (R.ex && u?.c && !u.clone && (kind === '' || kind === 'crit')) {
    const last = g.lastHit;
    if (
      last &&
      last.u !== u &&
      !last.u.dead &&
      R.t - last.at < RAID.combo.within &&
      R.t >= (g.comboAt || 0) &&
      (relV(last.u.name, u.name) >= RAID.combo.friends || last.u.beh === 'tank' || u.beh === 'tank')
    ) {
      d *= RAID.combo.blow;
      g.comboAt = R.t + RAID.combo.every;
      R.txt.push({ x: g.x, y: g.y - 34, s: t('raid.linked'), col: '#ffde78', big: true, t: 1 });
      if (!R.auto) emit('sound', 'linked');
    }
    g.lastHit = { u, at: R.t };
  }
  if (kind === '' || kind === 'crit') d = pastShield(g, d, u) * openTo(g);
  leechHit(u, g, d, kind);
  if (kind === '' || kind === 'crit') drew(u, Math.min(d, g.hp));
  g.hp -= d;
  g.hitT = 0.15;
  if (kind !== 'bleed')
    emit('fx', 'hit', g, u, FXCOL[g.family || R.mon] || '#d0453a', kind === 'crit');
  if (!g.aggro) raidWake(g);
  if (u)
    g.threat.set(
      u,
      (g.threat.get(u) || 0) + d * (u.beh === 'tank' ? RAID.tankThreat * threatOf(u) : 1),
    );
  if (d >= 1 && kind !== 'burst')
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
    if (R.mist) {
      R.mist.crystals += g.crystals;
      emit('loot', g, g.crystals);
      if (rand() < 0.08) leaveGear(g, [newItem(R.LS)]);
      if (g.boss) note(R, t('trip.slew', { name: kindOf(g).n }));
    }
    const { crystals, gear } = rollMonsterLoot(g);
    if (crystals) {
      R.haul = (R.haul || 0) + crystals;
      emit('loot', g, crystals);
    }
    leaveGear(g, gear);
    trollFell(g);
    raiseByChance(u, g);
    R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
    emit(
      'fx',
      'burst',
      g.x,
      g.y,
      FXCOL[g.family || R.mon] || '#d0453a',
      g.boss ? 26 : 9,
      g.boss ? 120 : 70,
    );
    if (g.boss) emit('fx', 'shake', 7);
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
              ? R.gobs.some(x => x.breach && x.camp === g.camp)
                ? 'raid.waveOver'
                : 'raid.stopped'
              : 'raid.campCleared',
          {
            name: k.name,
          },
        ),
      );
      // The last district already gets the battle victory fanfare.
      if (R.mode !== 'raid') emit('sound', 'win');
      else if (!R.auto && R.map.camps.some(c => !c.freed)) emit('sound', 'liberate');
    }
    if (R.road || R.roadTown) save();
  }
}
// Ailment id (AILMENTS) on champion u from monster g; the same one again starts it over.
export function raidAfflict(u, g, id) {
  const A = AILMENTS[id];
  u.ails = (u.ails || []).filter(a => a.id !== id);
  u.ails.push({ id, amt: A.eff === 'dot' ? g.atk * A.pow : 0, left: A.dur, next: 1, from: g });
}
// What champion u's ailments of one effect ('slow', 'weak') leave of their speed or damage:
// 1 with none, less with each.
export const raidAilMul = (u, eff) =>
  (u.ails || []).reduce(
    (m, a) => (AILMENTS[a.id].eff === eff ? m * (1 - AILMENTS[a.id].pow) : m),
    1,
  );
// kind 'ail': health lost to an ailment (a bleed...), which armor, walls and wards do not lessen
// and no friend can step in front of. Kind 'debt': a part of an earlier blow that lands only now (a
// Revenant's, js/pathfight.js): nothing lessens it a second time. Kind 'slam': a red circle, which alone reaches a dashing one.
export function raidHurtUnit(u, d, from, kind) {
  // (Not a Shoulder Charge, js/classskills.js: whoever runs at a monster can be hit.)
  if (u.dead || (u.dash && !kind)) return;
  u.calm = 0; // in combat (see raidStep)
  const blow = kind !== 'ail' && kind !== 'debt';
  if (kind === 'ail') d = Math.max(1, Math.round(d));
  else if (blow) {
    d *=
      (u.wall > 0 ? RAID.wallTakes : 1) *
      gritted(u) *
      pathTakes(u, from) *
      (R.buff.Ward > 0 ? SUPPORT.Ward : 1) *
      (u.c && u.c.legend === 'emberlyn' && !u.clone ? 0.75 : 1);
    // (The opening street counts its blows by armor alone.)
    d = Math.round(pastArmor(d, u.def, R.street ? 0 : undefined));
  }
  // (Nobody needs to while the champion refuses to die: Refuse Death, js/pathfight.js.)
  // A close friend may throw themselves in front of a killing blow, once per battle.
  const soaks = (u.sh || 0) + (u.bub || 0) + (u.bar || 0);
  if (blow && !u.clone && !u.refuse && u.hp + soaks - d <= 0 && !u.saved) {
    const bf = raidAlive().find(
      o =>
        o !== u &&
        relV(o.name, u.name) >= RAID.save.friends &&
        o.hp > d &&
        rdist(o, u) < RAID.save.r,
    );
    if (bf && rand() < RAID.save.chance) {
      u.saved = 1;
      remember(u.c, { kind: 'rescue', who: bf.name });
      bf.hp -= Math.round(d * RAID.save.takes);
      R.saves.push(t('raid.threw', { a: bf.name, b: u.name }));
      raidToast(t('raid.shields', { a: bf.name, b: u.name }));
      relAdd(bf.name, u.name, 10);
      return;
    }
  }
  // A healer's Shield Bubble soaks damage first, then a Vigor shield.
  // (Between the two a barrier, js/pathfight.js.)
  if (kind !== 'debt') {
    const bb = Math.min(u.bub || 0, d);
    if (bb) u.bub -= bb;
    d = soaked(u, d - bb);
    const ab = Math.min(u.sh || 0, d);
    if (ab) u.sh -= ab;
    d -= ab;
  }
  if (blow) d = landsNow(u, d, from);
  const had = u.hp;
  u.hp -= d;
  if (d > 0 && u.bud) budOpens(u);
  u.hitT = 0.15;
  if (blow) emit('fx', 'hit', u, from, '#e04a3a', d > u.max * 0.18 || (from && from.boss));
  u.hits = (u.hits || 0) + 1;
  R.txt.push({
    x: u.x,
    y: u.y - 16,
    s: d ? '-' + Math.max(1, Math.round(d)) : t('raid.blocked'), // (all of it soaked by a bubble or a shield)
    col: !d ? '#b9d4ea' : !blow ? '#ff4d5e' : '#ff8a7a',
    t: 0.8,
  });
  if (u.hp > 0 || refuses(u, had)) return;
  u.foe = from?.k; // for the memorial (js/burial.js)
  raidFall(u, t(u.minion ? 'raid.crumbles' : 'raid.fell', { name: u.name }));
}
// Champion u falls. (Shadow clones and the risen go the same way, clones without a word.)
export function raidFall(u, say) {
  u.hp = 0;
  u.dead = true;
  u.diedAt = R.map.camps.findIndex(k => !k.freed);
  if (!u.clone || u.minion) raidToast(say);
  emit('fx', 'burst', u.x, u.y, '#9a948c', 14, 60);
  emit('fx', 'shake', 5);
  if (!R.auto && (!u.clone || u.minion)) emit('sound', 'fallen');
  R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.8 });
}

// Damage bonus from the enhancers' active skills.
export function raidBuffMul() {
  const B = R.buff;
  return (
    (B.Fury > 0 ? SUPPORT.Fury : 1) *
    (B.Focus > 0 ? SUPPORT.Focus : 1) *
    (B.Pierce > 0 ? SUPPORT.Pierce : 1) *
    giftMul(R)
  );
}
/** What monster g's armor takes off a blow now. */
export const armorOf = g => (R.buff.Pierce > 0 ? 0 : g.def);
// Whether champion u's ranged shot lands on monster g: accuracy against the monster's agility
// (RAID.acc). A dodged shot still puts both in the fight and shows "Miss".
export function raidShotLands(u, g) {
  if (R.buff.Focus > 0) return true;
  const p = hitChance(accOf(u.c), g.agi || 0) / 100;
  if (rand() < p) return true;
  u.calm = 0;
  if (!g.aggro) raidWake(g);
  if (!g.threat.has(u)) g.threat.set(u, 1);
  R.missed = (R.missed || 0) + 1;
  R.txt.push({ x: g.x, y: g.y - 14, s: t('raid.miss'), col: '#b8c0cc', t: 0.8 });
  return false;
}
// One attack from champion u against monster g. swung: it is under way already (js/freeshot.js).
export function raidStrike(u, g, swung = false) {
  const landed = drawing(u, undefined, true);
  const B = R.buff,
    crit =
      openWound(u, g) ||
      sureBlow(u, g) ||
      rand() <
        RAID.crit.chance +
          (u.c.cls === 'Assassin' ? RAID.crit.assassin : 0) +
          ((u.rw && u.rw.crit) || 0) +
          ((u.rune && u.rune.crit) || 0) +
          (B.Edge > 0 ? SUPPORT.Edge : 0);
  const cm = crit
      ? (u.c.cls === 'Assassin' ? RAID.crit.deep : RAID.crit.blow) +
        (B.Edge > 0 ? RAID.crit.edge : 0)
      : 1,
    rm = raidBuffMul() * (u.c.el ? elMul(u.c.el, g.family || R.mon) : 1) * (u.ambush || 1),
    pierce =
      B.Pierce > 0 || u.c.cls === 'Mage' || u.c.cls === 'Necromancer' || (u.rw && u.rw.pierce);
  // (A swing at the air that met somebody is counted already.)
  const cut = swung ? swingOf(u) : nextSwing(u);
  const through = plainThrough(u, g);
  const hit = s =>
    Math.max(1, u.atk * s * cm * rm * RAID.heroDmg - (pierce ? 0 : g.def * (1 - through)));
  u.ambush = 0;
  if (!swung) emit('fx', 'lunge', u, g, cut);
  if (u.rw) {
    // (On a path the weapon still says how many fly and how hard: each does its share of that path's shot.
    // However many land, it is one blow for whatever a blow sets off.)
    const pow = u.rw.hit * blowPow(u, g);
    let landed = false;
    for (let i = 0; i < u.rw.shots; i++)
      if (raidShotLands(u, g)) {
        raidHurtGob(g, hit(pow), u, crit ? 'crit' : '');
        landed = true;
      }
    if (landed) blowLanded(u, g);
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: u.rw.shots });
  } else if (u.beh === 'ranged' || u.beh === 'healer') {
    const lands = raidShotLands(u, g),
      pow = blowPow(u, g),
      others = shotTakes(u, g);
    if (lands) {
      raidHurtGob(g, hit(pow), u, crit ? 'crit' : '');
      blowLanded(u, g);
    }
    for (const o of others)
      if (!o.dead && raidShotLands(u, o)) {
        raidHurtGob(o, hit(pow), u, '');
        countHit(u, o);
      }
    // (On a path, its own shot takes the place of this splash.)
    if (lands && u.c.cls === 'Mage' && !walks(u))
      R.gobs.forEach(o => {
        // (Not one of a wave that has not come yet.)
        if (o !== g && !o.dead && !(R.t < o.spawnAt) && rdist(o, g) < RAID.splash.r)
          raidHurtGob(o, hit(RAID.splash.pow), u, '');
      });
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.22, col: RCOL[u.c.role] });
  } else {
    raidHurtGob(g, hit(blowPow(u, g)), u, crit ? 'crit' : '');
    blowLanded(u, g);
    R.fx.push({ k: 'slash', x: g.x, y: g.y, a: u.face, t: 0.2, cut });
  }
  landed();
}
