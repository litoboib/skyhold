// The player's control of a battle, on screen: picking a champion, the button wheel,
// range rings and aiming, and tapping champions and monsters. What the orders do is in
// js/raidorders.js (the rules).
import { shoots } from './freeshot.js';
import { t } from './text.js';
import { CONSUMABLE } from './gear.js';
import { PAINTED, skillGlow, skillPic } from './skillart.js';
import { RAID } from './dungeons.js';
import { isCon, itemIcon, itemName } from './inventory.js';
import { R, rdist } from './raid.js';
import { potionHtml, potionSig } from './potionwheel.js';
import { qs } from './dom.js';
import { pathSlots } from './guardpath.js';
import { debtOf } from './pathfight.js';
import { bound } from './chains.js';
import { settled } from './setheels.js';
import { bladeSign } from './blades.js';
import { itemPic } from './itemart.js';
import { isPotion } from './potions.js';
import { raidHud } from './raidscreen.js';
import { raidAggro, raidAlive, raidToast } from './raidfight.js';
import { raidNearestGob } from './raidmove.js';
import { delveLead, delveShown, delveTap } from './delve.js';
import { dangerMark, rainMarks, slamMarks } from './groundmarks.js';
import { fuseRing } from './castmarks.js';
import { drawTricks } from './trickmarks.js';
import { inArea } from './aim.js';
import { aimMark, taken } from './aimview.js';
import { heldMark } from './heldbutton.js';
import { seeThrough } from './seethrough.js';
import { classMark, underfoot } from './classskillsfx.js';
import { gatherMark } from './gatherview.js';
import { laidMarks } from './supportmarks.js';
import { castingNear } from './raidcasts.js';
import { raidAbilities, raidAimDir, raidBaseRing, raidCantCast, raidCast } from './raidorders.js';

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
// Range rings on the ground under the selected champion. A pressed-and-held (or hovered)
// ability shows its own reach brightly, plus the area it would hit around its target.
export function raidDrawRings(x) {
  // First what is the party's own, then over it whatever can hurt them.
  for (const f of R.fx) if (underfoot(f)) classMark(x, f);
  rainMarks(x);
  gatherMark(x);
  laidMarks(x);
  drawTricks(x);
  for (const g of R.gobs) {
    if (g.dead || !delveShown(g)) continue;
    fuseRing(x, g);
    const z = g.windup;
    if (!z) continue;
    dangerMark(x, z);
  }
  slamMarks(x);
  // A leader can aim from the wheel without opening the selection panel.
  const u = raidWheelUnit();
  if (!u) return;
  const pv = R.pv && R.pv.u === u ? R.pv.ring : null,
    g = pv || (u === R.sel ? raidBaseRing(u) : null);
  if (!g || (!g.r && !g.look)) return;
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
  } else x.arc((g.at || u).x, (g.at || u).y, g.r, 0, 7);
  x.fill();
  x.stroke();
  x.setLineDash([]);
  if (pv && !aimMark(x, u) && pv.area) {
    const t = raidNearestGob(u, raidAggro(), g.r);
    if (t) {
      x.strokeStyle = rgba(g.col, 0.9);
      x.fillStyle = rgba(g.col, 0.18);
      x.setLineDash([5, 4]);
      x.beginPath();
      x.arc(t.x, t.y, pv.area, 0, 7);
      x.fill();
      x.stroke();
      x.setLineDash([]);
      if (pv.spot) taken(x, inArea(t, pv.area));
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
// Picks champion u (null: nobody). Exploring, whoever is picked leads the party at once; in other
// battles they wait for orders, and picking them again lets them go back to acting on their own.
export function raidSelect(u) {
  if (u && R.ex && !R.auto) {
    if (R.lead !== u) raidToast(t('raid.leads', { name: u.name }));
    R.lead = u;
    u.order = u.home = u.post = null;
    u = null;
  } else if (u && u === R.sel) u = u.order = null;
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
  if (u && rdist(u, p) < 26) return raidSelect(u);
  const s = R.sel;
  if (R.ex && (!s || s.dead)) {
    delveLead(); // (someone living leads, and the fall of the last is told)
    return delveTap(x, y, true);
  }
  if (!s || s.dead) return raidToast(t('raid.pickFirst'));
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
// The battle's words and buttons are gone over ten times a second. Writing to the page makes the
// browser work its looks out anew even when what is written was there already, and a piece of text
// put in a new one's place makes it look through the whole page: so only what changed is written,
// into the text that is there.
/** @param {HTMLElement} el @param {string} words */
export function raidSay(el, words) {
  if (el.textContent === words) return;
  const was = el.firstChild;
  if (words && was instanceof Text && !was.nextSibling) was.data = words;
  else el.textContent = words;
}
/** Hides el or shows it. (Written only when it changes: each write, even of what it already is, has
 * the browser go over the page's styles again.) @param {HTMLElement} el @param {boolean} hidden */
export function raidHide(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden;
}
/** The same for an attribute. @param {HTMLElement} el @param {string} name @param {string} value */
export function raidMark(el, name, value) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}
// The button wheel of that champion (raidWheelUnit).
export function raidSelHud() {
  const wh = document.getElementById('rwheel');
  if (!wh || !R) return;
  if (R.sel && R.sel.dead) R.sel = null;
  const u = raidWheelUnit();
  // Whoever was aiming fell, or someone else is picked: the next tap is not for their ability.
  if (R.pv && R.pv.u !== u) R.pv = null;
  raidHide(wh, !u);
  if (!u) return;
  const ab = raidAbilities(u),
    inv = u.c.inv,
    sig = [
      u.name,
      ab.map(a => a.id).join(),
      inv.map(it => (it ? it.k + (it.q || '') : '')).join(),
      potionSig(u),
      pathSlots(u.c)[0],
      shoots(u), // (what the big button says)
      u.c.eq?.main?.b, // (gear can be put on between fights)
    ].join('|');
  if (wh.dataset.sig !== sig) {
    wh.dataset.sig = sig;
    // The wheel on the right (as in Diablo Immortal): a big attack button, circles for
    // abilities round it (four at least, black where the champion has not learned one) and the potion to drink
    // above (js/potionwheel.js), or the first other thing in the bag usable in battle. What does
    // not fit stands in a row beside it.
    const main = u.c.eq && u.c.eq.main,
      drinks = potionHtml(u),
      pot = drinks ? -1 : inv.findIndex(it => it && isCon(it)),
      skill = (a, at) =>
        `<button class="rwb ${at}${skillGlow(a.id) ? ' lit' : ''}" style="--glow:${skillGlow(a.id) || 'none'}${PAINTED[a.id] ? '' : ';--dim:55%'}" data-ra="${a.id}" aria-label="${a.n}" title="${a.n}: ${a.d || ''}"><span>${skillPic(a.id) || a.e}</span><i class="rcd"></i><em></em></button>`,
      item = (it, i) =>
        it && isCon(it) && !isPotion(it)
          ? `<button class="rwb pot" data-rb="${i}" aria-label="${itemName(it)}" title="${itemName(it)}: ${CONSUMABLE[it.k].d}"><span>${itemIcon(it)}</span><em>${it.q}</em></button>`
          : '',
      // (One on a path strikes, or shoots, with that path's own weapon skill.)
      strike = pathSlots(u.c)[0],
      hit = strike ? skillPic('p:' + strike) : u.c.role === 'tank' ? skillPic('hit:tank') : '',
      circles = Array.from({ length: RAID.wheel }, (_, k) =>
        ab[k]
          ? skill(ab[k], 's' + k)
          : k > 3
            ? ''
            : `<button class="rwb none s${k}" disabled aria-label="${t('raid.noSkill')}"></button>`,
      ).join(''),
      more =
        ab
          .slice(RAID.wheel)
          .map(a => skill(a, ''))
          .join('') + inv.map((it, i) => (i === pot ? '' : item(it, i))).join('');
    wh.innerHTML = `<button class="rwb big${u.c.role === 'tank' ? ' lit' : ''}" style="--glow:${skillGlow('hit:tank')}" data-rx="hit" aria-label="${t(shoots(u) ? 'raid.fire' : 'raid.swing')}" title="${t(shoots(u) ? 'raid.fireTip' : 'raid.swingTip')}"><span>${hit || (main ? itemPic(main) : '⚔️')}</span></button><b class="rown" role="img" hidden></b>${circles}${drinks || item(inv[pot], pot)}${more ? `<div class="rmore">${more}</div>` : ''}`;
  }
  // What a path's own skills spend or clear stands on the attack button: bells, monsters in chains, or wounds to
  // come; or that the next shot is a settled one.
  const debt = debtOf(u),
    own = /** @type {HTMLElement} */ (qs(wh, '.rown'));
  const held = bound(u).length,
    dots = u.bells || held,
    firm = !!u.fights && !u.fights.dead && settled(u, u.fights),
    sign = bladeSign(u);
  raidHide(own, !dots && !firm && !sign && debt < 1);
  raidSay(own, debt >= 1 ? '−' + Math.ceil(debt) : sign ? sign.s : firm ? '◉' : '●'.repeat(dots));
  raidMark(
    own,
    'aria-label',
    debt >= 1
      ? t('raid.debtLeft', { n: Math.ceil(debt) })
      : sign
        ? t(sign.key, { n: sign.n })
        : t(firm ? 'raid.settled' : held ? 'raid.chained' : 'raid.bells', { n: dots }),
  );
  heldMark(wh);
  seeThrough(wh);
  // A monster is casting close by: what breaks it stands out, if it is ready.
  const caster = castingNear(u, R.gobs.filter(delveShown), RAID.bash.seek);
  ab.forEach(a => {
    const b = wh.querySelector(`[data-ra="${a.id}"]`);
    if (!b) return;
    const w = a.wait();
    b.classList.toggle('now', !!caster && !!a.breaks && raidCantCast(u, a) === '');
    // (Idle: nothing for it to do, as with no fallen monster to raise. Ripe: a weak one to finish.)
    b.classList.toggle('off', w > 0.05 || !!u.cast || !!a.lacks?.() || !!a.ring?.idle?.());
    b.classList.toggle('ripe', !!a.ring?.ripe?.() && raidCantCast(u, a) === '');
    // The dark part shrinks as the ability comes back (a sweep round a bubble).
    /** @type {HTMLElement} */ (b.querySelector('.rcd')).style.setProperty(
      '--cd',
      (w > 0.05 ? Math.min(100, (100 * w) / a.cd) : 0) + '%',
    );
    raidSay(
      /** @type {HTMLElement} */ (b.querySelector('em')),
      a.lacks?.() ? t('raid.needsShield') : w > 0.05 ? w.toFixed(1) + 's' : '',
    );
  });
}
