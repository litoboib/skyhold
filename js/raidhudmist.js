// A battle's screen in the Mist: the top line (the day, the weather, what is carried), the job's
// note and the pack's button. raidHud (js/raidscreen.js) calls them.
import { t } from './text.js';
import { exhausted } from './camping.js';
import { giftMul, inThick } from './findlast.js';
import { mistStatus, span } from './mist.js';
import { contractView } from './contracts.js';
import { byId, qs } from './dom.js';
import { raidHide, raidMark, raidSay } from './raidcontrol.js';
import { R } from './raid.js';
import { loadInfo } from './pack.js';
import { packDraw, packIsOpen } from './packview.js';

export function mistHud(r) {
  const m = mistStatus(r);
  const warning =
    m.warned === m.hunt
      ? `<span style="color:#ffd18d">${t('raid.mist.hunter', { left: Math.ceil(m.hunt - r.t) })}</span>`
      : '';
  const time = t(
      m.night ? (m.lantern ? 'raid.mist.litNight' : 'raid.mist.night') : 'raid.mist.day',
    ),
    where = t(m.region === 'frost' ? 'raid.mist.reach' : 'raid.mist.woods', { rank: m.rank }),
    sky = m.round
      ? ' · ' + t('raid.mist.wx.round', { left: span((m.round.until - r.t) / m.hour) })
      : inThick(r)
        ? ' · ' + t('raid.mist.wx.thick')
        : m.weather && m.weather !== 'Clear'
          ? ' · ' + t('raid.mist.wx.' + m.weather)
          : '',
    gift = giftMul(r) > 1 ? ` · ⚔+${Math.round(giftMul(r) * 100 - 100)}%` : '',
    // A trip from before trips lasted days counts down its seconds.
    clock = m.short
      ? t('raid.mist.recall', {
          left: Math.floor(m.seconds / 60) + ':' + String(m.seconds % 60).padStart(2, '0'),
        })
      : t('raid.mist.left', { day: m.day, left: m.left }),
    food = m.short
      ? ''
      : ' · ' +
        t(
          m.foodDays > 1
            ? 'raid.mist.foodFor'
            : m.foodDays
              ? 'raid.mist.foodOne'
              : 'raid.mist.foodNone',
          { n: m.foodDays },
        );
  return `<b>${clock}</b><span>${time} · ${where}${sky}</span><span style="color:#87e8ff">◆ ${m.crystals}</span><span>🪵 ${m.wood} 🪨 ${m.stone} ⚔ ${m.gear.length}</span><span class="${m.short || m.foodDays ? '' : 'tired'}">🍞 ${m.rations}${food}</span><span class="${exhausted(m) ? 'tired' : ''}">${t(exhausted(m) ? 'raid.mist.tired' : 'raid.mist.fatigue', { n: Math.floor(m.fatigue || 0) })}${gift}</span>${warning}`;
}

// The job's place and how it stands. Its choice is on the card (js/findsview.js).
export function contractHud() {
  const box = byId('rcontract');
  const view = R.mist && !R.over ? contractView(R) : null;
  raidHide(box, !view);
  if (!view) return;
  box.classList.toggle('complete', view.done);
  const title = qs(box, 'b'),
    hint = qs(box, 'span');
  if (title.textContent !== view.title) title.textContent = view.title;
  if (hint.textContent !== view.hint) hint.textContent = view.hint;
}

export function packHud() {
  const button = byId('rpack');
  raidHide(button, !R.mist || R.over);
  if (!button.hidden) {
    const { weight, capacity, heavy } = loadInfo(R);
    raidSay(button, `🎒 ${weight}/${capacity}`);
    raidMark(button, 'title', t(heavy ? 'packui.heavy' : 'packui.title'));
    button.classList.toggle('heavy', heavy);
  }
  packDraw();
  raidMark(button, 'aria-expanded', String(packIsOpen()));
}
