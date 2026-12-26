// A battle's screen: the fingers on the wheel of a champion's abilities and belt (js/raidscreen.js
// binds it once; the wheel itself is drawn by raidHud there, the potions on it by js/potionwheel.js).
import { t } from './text.js';
import { qs } from './dom.js';
import { raidToast } from './raidfight.js';
import { raidWheelUnit } from './raidcontrol.js';
import {
  raidAbilities,
  raidCantCast,
  raidCast,
  raidHitNearest,
  raidItemRing,
  raidUseItem,
} from './raidorders.js';
import { R } from './raid.js';
import { aimPress } from './aimview.js';
import { teach } from './raidcasts.js';
import { POTION } from './gear.js';
import { potionGone, potionTap } from './potionwheel.js';
import { raidHud } from './raidscreen.js';
import { steerAngle } from './keys.js';

// The wheel of a champion's abilities and belt: a tap casts or uses, a press held (or a mouse over
// it) shows the range on the ground, and sliding on from there aims (js/aimview.js).
/** @param {HTMLElement} o the battle's screen */
export function raidWheelBind(o) {
  const wheel = qs(o, '#rwheel'),
    ringFor = b => {
      const u = raidWheelUnit();
      if (!u || !b) return null;
      if (b.dataset.ra) {
        const a = raidAbilities(u).find(x => x.id === b.dataset.ra);
        return a && a.ring;
      }
      return b.dataset.rb ? raidItemRing(u, +b.dataset.rb) : null;
    },
    preview = b => {
      if (!R) return;
      const ring = ringFor(b);
      R.pv = ring ? { u: raidWheelUnit(), ring } : null;
    };
  // The button wheel. Press and hold (or hover with a mouse) an
  // ability to see its range on the ground.
  wheel.addEventListener('pointerdown', e => {
    const b = /** @type {Element} */ (e.target).closest('[data-ra],[data-rb]');
    if (!R || !b) return;
    // (the event's own time, when the finger moved: a slow phone may hear of it much later)
    R.press = { t: e.timeStamp, mouse: e.pointerType === 'mouse' };
    if (R.pv && R.pv.pick) return; // an ally is being picked: the click decides
    if (R.pv?.aim) return; // another finger is aiming
    preview(b);
    // (Sliding on from here aims it: js/aimview.js.)
    if (R.pv && b instanceof HTMLElement) aimPress(e, b);
  });
  wheel.addEventListener('pointerup', e => {
    if (R && R.press) R.press.up = e.timeStamp;
  });
  wheel.addEventListener('pointerover', e => {
    if (e.pointerType === 'mouse' && !(R && R.pv && (R.pv.aim || R.pv.pick)))
      preview(/** @type {Element} */ (e.target).closest('[data-ra],[data-rb]'));
  });
  const endPress = e => {
    // Still aiming, or another finger is.
    if (R?.pv?.aim && (e.type === 'pointerout' || R.pv.aim.finger !== e.pointerId)) return;
    if (R && R.pv && R.pv.pick) return; // waiting for an ally to be picked
    if (R && (e.pointerType !== 'mouse' || e.type === 'pointerout')) R.pv = null;
  };
  ['pointerup', 'pointercancel', 'pointerout'].forEach(t => wheel.addEventListener(t, endPress));
  wheel.addEventListener('contextmenu', e => e.preventDefault());
  wheel.addEventListener('click', e => {
    const b = /** @type {Element} */ (e.target).closest('button'),
      u = raidWheelUnit();
    if (!b || !u) return;
    const d = b.dataset;
    // A long press on a touch screen only shows the range; a quick tap casts.
    // (Timed by when the finger lifted: a second finger's click is made here, maybe much later.)
    const lifted = R.press?.up ?? e.timeStamp,
      peek = R.press && !R.press.mouse && lifted - R.press.t > 400;
    R.press = null;
    // An aimed ability already swung when the thumb let go.
    const aimed = R.aimed && R.aimed.id === d.ra && lifted - R.aimed.t < 800;
    R.aimed = null;
    if (aimed || (peek && (d.ra || d.rb))) return;
    let m = '';
    if (R.pv && R.pv.pick && d.ra !== R.pv.pick) R.pv = null; // another button gives up
    if (potionTap(u, d)) {
      if (d.pot) raidToast(t('potion.chosen', { what: POTION[d.pot].n }));
      return raidHud();
    }
    if (d.rx === 'hit') m = raidHitNearest(u, steerAngle());
    else if (d.ra) {
      // Cast on an ally (Shield Bubble): the ring stays up until one is tapped; a second tap
      // on the button gives up.
      const a = raidAbilities(u).find(x => x.id === d.ra);
      if (a && a.ring && a.ring.pick) {
        const was = R.pv && R.pv.pick === d.ra;
        R.pv = null;
        m = was ? '' : raidCantCast(u, a) || '';
        if (!was && !m) {
          R.pv = { u, ring: a.ring, pick: d.ra };
          m = t('raid.pickAlly');
        }
      } else {
        m = raidCast(u, d.ra);
        if (!m && a?.ring?.spot) teach('raid.teach.aim');
      }
    } else if (d.rb) {
      const k = u.c.inv[+d.rb]?.k;
      m = raidUseItem(u, +d.rb) || (POTION[k] ? potionGone(u, k) : '');
    }
    if (m) raidToast(m);
    raidHud();
  });
}
