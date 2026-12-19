// The player's control of a battle: orders, casting, items, ability buttons, range rings and
// tapping champions and monsters.
// ---------- player control ----------
// A healer's long heal: keeps casting, or is interrupted by a monster in reach.
import { t } from './text.js';
import { ELS, RI } from './champions.js';
import { DESC, DPS_SKILLS, HEAL_SKILLS, SUPPORT } from './skills.js';
import { BAG, CONSUMABLE } from './gear.js';
import { RAID } from './dungeons.js';
import { magePath } from './units.js';
import { isCon, itemIcon, itemName } from './inventory.js';
import { R, RCOL, RELEM, rdist } from './raid.js';
import { raidHud } from './raidscreen.js';
import {
  raidAggro,
  raidAlive,
  raidHurtGob,
  raidMoveTo,
  raidNearestGob,
  raidStrike,
  raidToast,
} from './raidfight.js';
import {
  healReach,
  raidBubble,
  raidDps,
  raidHeal,
  raidHealUnit,
  raidMage,
  raidSkill,
  raidSupportCast,
  raidSweep,
  raidTaunt,
  raidWall,
} from './raidskills.js';
import { dSnap, delveLeadPick, delveShown, delveTap } from './delve.js';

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
    reach = u.beh === 'tank' || u.beh === 'melee' ? 26 : RAID.shootRange;
  if (o.k === 'attack') {
    if (o.g.dead) {
      u.order = null;
      return false;
    }
    u.cast = null;
    if (!u.manual && fighting) raidSkill(u, aggro);
    if (rdist(u, o.g) > reach * 0.9) raidMoveTo(u, o.g.x, o.g.y, u.spd, dt);
    else if (u.cd <= 0) {
      raidStrike(u, o.g);
      u.cd = RAID.atkCd[u.beh];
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
  if (o.idle > 3 && !(R.ex && !R.auto)) {
    u.order = null;
    return false;
  }
  if (rdist(u, o) > 12) raidMoveTo(u, o.x, o.y, u.spd, dt);
  u.state = 'holdpos';
  if (!fighting) return true;
  const near = raidNearestGob(u, aggro),
    nd = near ? rdist(u, near) : Infinity;
  if (raidCastTick(u, nd, dt)) return true;
  if (!u.manual) raidSkill(u, aggro);
  if (u.beh === 'healer' && !u.manual && raidHeal(u, alive, aggro)) return true;
  if (u.cd <= 0 && near && nd <= reach) {
    raidStrike(u, near);
    u.cd = RAID.atkCd[u.beh];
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
    const g = raidNearestGob(
      u,
      R.gobs.filter(o => !o.dead),
      RAID.shootRange,
    );
    if (!g) return t('raid.noMonster');
    R.gobs
      .filter(o => !o.dead && rdist(o, g) < k.range)
      .forEach(o => raidHurtGob(o, u.atk * k.bomb * RAID.heroDmg, u, 'crit'));
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col: '#ff7b22' });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.5, col: '#ff7b22' });
  }
  if (k.heal) {
    const a = Math.round(u.max * k.heal);
    u.hp = Math.min(u.max, u.hp + a);
    R.txt.push({ x: u.x, y: u.y - 18, s: '+' + a, col: '#7dffa8', t: 0.9 });
    R.fx.push({ k: 'heal', x: u.x, y: u.y, t: 0.6 });
  }
  if (k.mana) u.mp = Math.min(u.mmax, u.mp + k.mana);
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
function raidDpsRing(u, k) {
  const reach = u.beh === 'melee' ? 34 : RAID.shootRange,
    col = '#ff8a5a';
  if (k.type === 'cleave') return { r: k.range, col };
  if (k.type === 'volley') return { r: reach, area: k.range, col };
  if (k.type === 'bleed') return { r: reach, col };
  if (k.type === 'step') return { r: 320, col: '#b69cff' };
  if (k.type === 'clone') return { r: 150, col: '#b69cff' };
  return null;
}
// The ring shown under a selected champion when no ability is being previewed.
function raidBaseRing(u) {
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
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
// Range rings on the ground under the selected champion. A pressed-and-held (or hovered)
// ability shows its own reach brightly, plus the area it would hit around its target.
export function raidDrawRings(x) {
  const u = R.sel;
  if (!u || u.dead || R.over) return;
  const pv = R.pv && R.pv.u === u ? R.pv.ring : null,
    g = pv || raidBaseRing(u);
  if (!g || !g.r) return;
  x.fillStyle = rgba(g.col, pv ? 0.12 : 0.05);
  x.strokeStyle = rgba(g.col, pv ? 0.9 : 0.35);
  x.lineWidth = pv ? 2.5 : 1.5;
  x.setLineDash(pv ? [] : [8, 6]);
  x.beginPath();
  if (pv && pv.arc) {
    // An aimed ability: the half circle it will hit, turned where the player's thumb points.
    const a = R.pv.dir === undefined ? raidAimDir(u) : R.pv.dir;
    x.moveTo(u.x, u.y);
    x.arc(u.x, u.y, g.r, a - pv.arc / 2, a + pv.arc / 2);
    x.closePath();
    x.fillStyle = rgba(g.col, 0.28);
  } else x.arc(u.x, u.y, g.r, 0, 7);
  x.fill();
  x.stroke();
  x.setLineDash([]);
  if (pv && pv.area) {
    const t = raidNearestGob(
      u,
      R.gobs.filter(o => !o.dead),
      g.r,
    );
    if (t) {
      x.strokeStyle = rgba(g.col, 0.9);
      x.fillStyle = rgba(g.col, 0.18);
      x.setLineDash([5, 4]);
      x.beginPath();
      x.arc(t.x, t.y, pv.area, 0, 7);
      x.fill();
      x.stroke();
      x.setLineDash([]);
    }
  }
}
// Where an aimed ability points before the player moves their thumb: at the nearest monster
// in sight, else where the champion faces.
export function raidAimDir(u) {
  const g = raidNearestGob(
    u,
    R.gobs.filter(o => !o.dead && delveShown(o)),
    RAID.sweep.r * 2,
  );
  return g ? Math.atan2(g.y - u.y, g.x - u.x) : u.face || 0;
}
// The tank's Sweeping Slash as it swings: a bright yellow-green blade edge sweeping across the
// half circle, leaving a fading glow. Drawn on the floor (2D map and 3D decal).
export function raidDrawSweep(x, f) {
  const q = 1 - f.t / 0.35, // 0 → 1 as the swing goes
    a0 = f.a - f.arc / 2,
    a1 = a0 + f.arc * Math.min(1, q * 1.6);
  x.globalAlpha = Math.max(0, f.t / 0.35);
  x.fillStyle = 'rgba(214,255,120,.28)';
  x.beginPath();
  x.moveTo(f.x, f.y);
  x.arc(f.x, f.y, f.r, a0, a1);
  x.closePath();
  x.fill();
  x.strokeStyle = '#f4ff9a';
  x.lineWidth = 5;
  x.lineCap = 'round';
  x.beginPath();
  x.arc(f.x, f.y, f.r * 0.92, Math.max(a0, a1 - 0.9), a1);
  x.stroke();
  x.globalAlpha = 1;
}
// Every ability this champion can cast by hand. wait(): seconds until it can be used.
export function raidAbilities(u) {
  const c = u.c,
    out = [];
  // The healer's Shield Bubble comes first (always on the wheel): tap it, then an ally.
  if (c.role === 'healer')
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
  if (c.role === 'healer')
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
          ring: { r: healReach(k), col: '#7dffa8', heal: 1 },
          wait: () => Math.max(u.hcd[id] || 0, u.hgcd || 0),
        });
    });
  if (c.role === 'damage')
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
          ring: {
            r: RAID.shootRange,
            area: sp.type === 'chain' ? 90 : sp.range,
            col: RELEM[c.el] || '#ffffff',
          },
          wait: () => Math.max(u.hcd[sp.n] || 0, u.scd),
        }),
      );
  if (c.role === 'damage')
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
          ring: raidDpsRing(u, k),
          wait: () => Math.max(u.hcd[id] || 0, u.scd),
        });
    });
  if (c.role === 'tank')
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
        id: 'w:wall',
        e: '🛡️',
        n: t('raid.tag.shieldWall'),
        d: t('raid.ab.wallNote'),
        mp: 0,
        cd: RAID.wallCd,
        wait: () => u.wcd || 0,
      },
    );
  if ((c.role === 'enhancer' || c.role === 'sabotager') && c.skill)
    out.push({
      id: 's:' + c.skill,
      e: c.role === 'enhancer' ? '✨' : '🌀',
      n: c.skill,
      d: DESC[c.skill],
      mp: RAID.skill.ranged.mp,
      cd: SUPPORT.every,
      wait: () => Math.max(0, u.scd),
    });
  return out;
}
// Casts an ability the player tapped. Returns '' or why it could not be cast.
// dir: for an aimed ability (Sweeping Slash), the angle the player aimed it; left out, it aims
// itself. to: for one cast on an ally (Shield Bubble), who; left out, the most hurt in reach.
export function raidCast(u, id, dir, to) {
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
      c: () => raidSweep(u, dir),
      b: () => raidBubble(u, to),
      t: () => raidTaunt(u, aggro, true),
      s: () => raidSupportCast(u, aggro),
    }[id[0]]();
  return ok ? '' : t('hb'.includes(id[0]) ? 'raid.noAlly' : 'raid.noMonster');
}
// Why champion u cannot cast ability a now ('' if they can; null if the battle is over).
export function raidCantCast(u, a) {
  if (u.dead || R.over) return null;
  if (u.cast) return t('raid.busy', { name: u.name });
  if (a.wait() > 0.05) return t('raid.notReady', { skill: a.n });
  if (u.mp < a.mp) return t('raid.noMana');
  return '';
}
// While an ability cast on an ally is being aimed (R.pv.pick: its ring shows), the player picks
// ally o: cast on them if inside the ring, else say so. Returns the message to show.
export function raidPickAlly(o) {
  const pv = R.pv;
  if (!pv || !pv.pick) return '';
  if (rdist(o, pv.u) > pv.ring.r) return t('raid.tooFar');
  R.pv = null;
  const m = raidCast(pv.u, pv.pick, undefined, o);
  if (!m) R.msgT = 0; // done: the "tap an ally" hint goes
  return m;
}
// The big attack button: the champion goes for the nearest monster the party can see.
export function raidHitNearest(u) {
  const g = raidNearestGob(
    u,
    R.gobs.filter(o => !o.dead && delveShown(o)),
    RAID.hitReach,
  );
  if (!g) return t('raid.noMonster');
  u.retreat = false;
  u.cast = null;
  u.order = { k: 'attack', g };
  u.tag = t('raid.state.attack');
  u.tagT = 0.8;
  return '';
}
export function raidSelect(u) {
  R.sel = u;
  raidHud();
}
// A tap on the battlefield: select a champion, or order the selected one to move or attack.
export function raidTap(x, y) {
  if (!R || R.over) return;
  const p = { x, y },
    u = raidAlive().sort((a, b) => rdist(a, p) - rdist(b, p))[0];
  // Picking an ally for a Shield Bubble: a tap on one casts it, anywhere else gives up.
  if (R.pv && R.pv.pick) {
    if (!u || rdist(u, p) >= 26) {
      R.pv = null;
      return raidHud();
    }
    const m = raidPickAlly(u);
    if (m) raidToast(m);
    return raidHud();
  }
  if (u && rdist(u, p) < 26) return raidSelect(R.sel === u ? null : u);
  const s = R.sel;
  if (R.ex && (!s || s.dead)) {
    if (!R.lead || R.lead.dead) R.lead = delveLeadPick();
    return delveTap(x, y, true);
  }
  if (!s || s.dead) return raidToast('Tap a champion to command them');
  const g = raidNearestGob(
    p,
    R.gobs.filter(o => !o.dead && delveShown(o)),
    24,
  );
  // Open ground does nothing: champions are moved with the stick (js/stick.js) or arrow keys.
  if (!g) return;
  s.retreat = false;
  s.cast = null;
  s.order = { k: 'attack', g };
  s.tag = t('raid.state.attack');
  s.tagT = 0.8;
}
// Orders a champion to walk to a spot (the stick, or the arrow keys).
export function raidOrderMove(s, x, y) {
  const to = dSnap(x, y, true);
  if (!to) return raidToast('There is no way there');
  s.retreat = false;
  s.cast = null;
  s.order = { k: 'move', x: to.x, y: to.y };
  s.tag = t('raid.state.move');
  s.tagT = 0.8;
  R.fx.push({ k: 'ring', x, y, r: 14, t: 0.5, col: '#ffe9a8' });
}
// The selected champion's panel, small so the battle stays in view: name and health, then one
// row of abilities and usable bag items, then their orders.
export function raidSelHud() {
  const box = document.getElementById('rsel'),
    wh = document.getElementById('rwheel'),
    u = R && R.sel;
  if (!box || !wh) return;
  if (!u || u.dead || R.over) {
    if (u && u.dead) R.sel = null;
    box.hidden = wh.hidden = true;
    box.dataset.sig = '';
    return;
  }
  box.hidden = wh.hidden = false;
  const ab = raidAbilities(u),
    inv = u.c.inv,
    sig = [
      u.name,
      u.manual,
      !!u.order,
      u.stance,
      R.lead === u,
      ab.map(a => a.id).join(),
      inv.map(it => (it ? it.k + (it.q || '') : '')).join(),
    ].join('|');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    // The wheel on the right (as in Diablo Immortal): a big attack button, the first four
    // abilities around it and the first thing in the bag usable in battle (a potion) above.
    const pot = inv.findIndex(it => it && isCon(it)),
      pit = pot >= 0 ? inv[pot] : null,
      main = u.c.eq && u.c.eq.main;
    wh.innerHTML = `<button class="rwb big" data-rx="hit" aria-label="${t('raid.hitNearest')}" title="${t('raid.hitNearest')}"><span>${main ? itemIcon(main) : '⚔️'}</span></button>${ab
      .slice(0, RAID.wheel)
      .map(
        (a, k) =>
          `<button class="rwb s${k}" data-ra="${a.id}" aria-label="${a.n}" title="${a.n}: ${a.d || ''}"><span>${a.e}</span><i class="rcd"></i><em></em></button>`,
      )
      .join(
        '',
      )}${pit ? `<button class="rwb pot" data-rb="${pot}" aria-label="${itemName(pit)}" title="${CONSUMABLE[pit.k].d}"><span>${itemIcon(pit)}</span><em>${pit.q}</em></button>` : ''}`;
    // The panel's row: any further abilities, then the other things in the bag usable in battle.
    const items = inv
        .map((it, i) =>
          it && isCon(it) && i !== pot
            ? `<button class="rab" data-rb="${i}" title="${CONSUMABLE[it.k].d}"><span>${itemIcon(it)}</span><b>${itemName(it)}</b><em>×${it.q}</em></button>`
            : '',
        )
        .join(''),
      list =
        ab
          .slice(RAID.wheel)
          .map(
            a =>
              `<button class="rab" data-ra="${a.id}" title="${a.d || ''}"><span>${a.e}</span><b>${a.n}</b><em></em><i class="rcd"></i></button>`,
          )
          .join('') + items;
    box.title = t('raid.moveHint', { name: u.name });
    box.innerHTML = `<div class="rsh"><span class="rpi" style="background:${RCOL[u.c.role]}">${RI[u.c.role]}</span><div class="rsn"><b>${u.name}</b><small></small></div><button class="rtg ${u.manual ? '' : 'on'}" data-rx="auto" title="${t('raid.autoNote', { name: u.name })}">${t(u.manual ? 'raid.manual' : 'raid.auto')}</button><button data-rx="close" aria-label="${t('raid.deselect')}">✕</button></div>${
      list
        ? `<div class="rlist">${list}</div>`
        : ab.length
          ? ''
          : `<p class="rhint">${t('raid.noAbilities', { name: u.name })}</p>`
    }${
      (R.ex && !R.auto) || u.order
        ? `<div class="rst">${
            R.ex && !R.auto
              ? `<button class="rtg ${u.stance === 'engage' ? 'on' : ''}" data-rx="stance" title="${t('raid.stanceNote')}">${t(u.stance === 'engage' ? 'raid.engage' : 'raid.hold')}</button>${R.lead === u ? `<span class="rld">${t('raid.leading')}</span>` : `<button class="rtg" data-rx="lead" title="${t('raid.leadNote')}">${t('raid.lead')}</button>`}`
              : ''
          }${u.order ? `<button class="rtg" data-rx="free">${t(R.ex && !R.auto ? 'raid.backToParty' : 'raid.stopHolding')}</button>` : ''}</div>`
        : ''
    }`;
  }
  /** @type {HTMLElement} */ (box.querySelector('.rsn small')).textContent =
    `❤️ ${Math.ceil(u.hp)}/${u.max} · 🔷 ${Math.floor(u.mp)}/${u.mmax}`;
  ab.forEach(a => {
    const b = box.querySelector(`[data-ra="${a.id}"]`) || wh.querySelector(`[data-ra="${a.id}"]`);
    if (!b) return;
    const w = a.wait();
    b.classList.toggle('off', w > 0.05 || u.mp < a.mp || !!u.cast);
    // The dark part shrinks as the ability comes back (a sweep round a bubble).
    /** @type {HTMLElement} */ (b.querySelector('.rcd')).style.setProperty(
      '--cd',
      (w > 0.05 ? Math.min(100, (100 * w) / a.cd) : 0) + '%',
    );
    /** @type {HTMLElement} */ (b.querySelector('em')).textContent =
      w > 0.05
        ? w.toFixed(1) + 's'
        : b.classList.contains('rwb')
          ? ''
          : a.mp
            ? t('raid.mana', { n: a.mp })
            : t('raid.free');
  });
}
