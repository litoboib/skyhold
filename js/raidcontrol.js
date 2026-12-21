// The player's control of a battle, on screen: the selected champion's panel and button wheel,
// range rings and aiming, and tapping champions and monsters. What the orders do is in
// js/raidorders.js (the rules).
import { t } from './text.js';
import { RI } from './champions.js';
import { CONSUMABLE } from './gear.js';
import { RAID } from './dungeons.js';
import { isCon, itemIcon, itemName } from './inventory.js';
import { R, RCOL, rdist } from './raid.js';
import { raidHud } from './raidscreen.js';
import { raidAlive, raidNearestGob, raidToast } from './raidfight.js';
import { delveLeadPick, delveShown, delveTap } from './delve.js';
import { raidAbilities, raidAimDir, raidBaseRing, raidCast } from './raidorders.js';

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
// Range rings on the ground under the selected champion. A pressed-and-held (or hovered)
// ability shows its own reach brightly, plus the area it would hit around its target.
export function raidDrawRings(x) {
  for (const g of R.gobs) {
    const z = g.windup;
    if (!z || g.dead || !delveShown(g)) continue;
    x.save();
    x.beginPath();
    x.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
    x.fillStyle = '#ef301c66';
    x.fill();
    x.strokeStyle = '#ff6049';
    x.lineWidth = 3;
    x.stroke();
    x.beginPath();
    x.arc(z.x, z.y, z.radius - 4, -Math.PI / 2, Math.PI * (1.5 - 1.6 * (z.end - R.t)));
    x.strokeStyle = '#fff1ba';
    x.stroke();
    x.restore();
  }
  // A leader can aim from the wheel without opening the selection panel.
  const u = raidWheelUnit();
  if (!u) return;
  const pv = R.pv && R.pv.u === u ? R.pv.ring : null,
    g = pv || (u === R.sel ? raidBaseRing(u) : null);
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
// Whose abilities the button wheel shows: the selected champion, else (exploring, steering with
// the stick) the party's leader, so skills are at hand while walking.
export function raidWheelUnit() {
  if (!R || R.over) return null;
  if (R.sel && !R.sel.dead) return R.sel;
  return R.ex && !R.auto && R.lead && !R.lead.dead ? R.lead : null;
}
// The selected champion's panel, small so the battle stays in view: name and health, then one
// row of abilities and usable bag items, then their orders. The wheel can show on its own, for
// the leader (raidWheelUnit).
export function raidSelHud() {
  const box = document.getElementById('rsel'),
    wh = document.getElementById('rwheel');
  if (!box || !wh || !R) return;
  if (R.sel && R.sel.dead) R.sel = null;
  const u = raidWheelUnit();
  if (!u) {
    box.hidden = wh.hidden = true;
    box.dataset.sig = '';
    return;
  }
  box.hidden = R.sel !== u;
  wh.hidden = false;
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
