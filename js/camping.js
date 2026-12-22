// Camps and sleep. One kit is one night: woken by an ambush, the party goes back to bed at the
// same camp until morning. While it sleeps its time runs faster (js/trip.js), it gathers nothing
// and it is ambushed more often.
import { loadInfo } from './pack.js';
import { t } from './text.js';
import { TRIP } from './dungeons.js';
import { nightAt, note } from './mist.js';

export const exhausted = m => (m?.fatigue || 0) >= 75;
export const huntersAt = (r, at) => (nightAt(r, at) && !r.mist.lantern ? 2 : 1);
export function disturbed(r) {
  return (
    r.gobs.some(g => g.aggro && !g.dead) ||
    r.units.some(u => !u.dead && (u.cast || u.dash || u.order || u.ails?.some(a => a.amt > 0)))
  );
}
/** Tonight's camp, if the party is standing in it. */
export const bed = r => {
  const c = r.mist.camp;
  return c && r.t < c.wake && Math.hypot(r.lead.x - c.x, r.lead.y - c.y) < 90 ? c : null;
};
export function toggleCamp(r) {
  const m = r.mist;
  if (m.sleepUntil) {
    m.sleepUntil = 0;
    m.camp = null;
    return t('raid.mist.campBroken');
  }
  const here = bed(r);
  if (!here && !(m.kits > 0)) return t('raid.mist.noKits');
  if (disturbed(r)) return t('raid.mist.unsafe');
  if (!here && m.duration - r.t < m.nap) return t('raid.mist.tooLate');
  if (!here) {
    m.kits--;
    m.camp = { x: r.lead.x, y: r.lead.y, wake: r.t + m.nap };
  }
  m.sleepUntil = m.camp.wake;
  r.dest = null;
  return t('raid.mist.sleeping');
}
export function tickCamp(r, dt) {
  const m = r.mist;
  m.night = nightAt(r);
  m.fatigue ??= 0;
  if (m.sleepUntil) {
    if (disturbed(r) || r.dest) {
      m.sleepUntil = 0;
      if (m.short) m.camp = null;
      return note(r, t('raid.mist.woken'));
    }
    if (!m.short) m.fatigue = Math.max(0, m.fatigue - (TRIP.rested * dt) / m.hour);
    if (r.t >= m.sleepUntil) {
      m.sleepUntil = 0;
      m.camp = null;
      if (m.short) m.fatigue = Math.max(0, m.fatigue - 65);
      return note(r, t('raid.mist.rested'));
    }
    return;
  }
  const tired = exhausted(m);
  m.fatigue = Math.min(
    100,
    m.fatigue +
      ((TRIP.fatigue * dt) / m.hour) *
        (loadInfo(r).heavy ? 1.25 : 1) *
        (m.region === 'frost' ? 1.4 : 1.15) *
        (m.weather === 'Blizzard' ? 1.5 : m.weather === 'Rain' ? 1.25 : 1),
  );
  if (!tired && exhausted(m)) note(r, t('raid.mist.exhausted'));
}
