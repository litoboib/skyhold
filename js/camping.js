// Camp times use the simulation clock. The world and approaching hunters keep moving.
const SLEEP = 4;
export const exhausted = m => (m?.fatigue || 0) >= 75;
export const nightAt = seconds => seconds % 90 >= 45;
export const huntersAt = (m, time) => (nightAt(time) && !m.lantern ? 2 : 1);
function disturbed(r) {
  return (
    r.gobs.some(g => g.aggro && !g.dead) ||
    r.units.some(u => !u.dead && (u.cast || u.dash || u.order || u.ails?.some(a => a.amt > 0)))
  );
}
export function toggleCamp(r) {
  const m = r.mist;
  if (m.sleepUntil) {
    m.sleepUntil = 0;
    return 'Camp broken early · kit spent';
  }
  if (!(m.kits > 0)) return 'Pack camp kits at the portal';
  if (disturbed(r)) return 'Find safety before sleeping';
  if ((m.duration || 90) - r.t < SLEEP) return 'Too close to recall';
  m.kits--;
  m.sleepUntil = r.t + SLEEP;
  r.dest = null;
  return 'Sleeping · hunters can interrupt';
}
export function tickCamp(r, dt) {
  const m = r.mist;
  m.night = nightAt(r.t);
  m.fatigue ??= 0;
  if (m.sleepUntil) {
    if (disturbed(r) || r.dest) {
      m.sleepUntil = 0;
      return 'Sleep interrupted · kit spent';
    }
    if (r.t >= m.sleepUntil) {
      m.sleepUntil = 0;
      m.fatigue = Math.max(0, m.fatigue - 65);
      return 'Rested · fatigue reduced';
    }
    return;
  }
  const tired = exhausted(m);
  m.fatigue = Math.min(
    100,
    m.fatigue +
      dt *
        (m.region === 'frost' ? 1.4 : 1.15) *
        (m.weather === 'Blizzard' ? 1.5 : m.weather === 'Rain' ? 1.25 : 1),
  );
  if (!tired && exhausted(m)) return 'Exhausted · attacks 20% slower until rested';
}
