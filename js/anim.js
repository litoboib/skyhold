// Character animation: idle motion driven by mood, legend glow, battle reactions.
// Purely visual. Never calls Math.random, so it cannot change game outcomes.

// Stable per-name number, so each champion moves slightly out of step with the others.
function animSeed(name) {
  let h = 0;
  for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

// Which idle style a champion uses, and how long one loop takes (ms).
function animStyle(c) {
  if (c.legend) return ['legend', 3200];
  if (fearful(c)) return ['fear', 2400];
  if (c.grief) return ['sad', 4600];
  const n = mood(c).n;
  if (n === 'Inspired') return ['happy', 1700];
  if (n === 'Content') return ['calm', 2800];
  if (n === 'Unhappy') return ['low', 3800];
  return ['sad', 4600];
}

// Pages are redrawn often (the battle every 260 ms). A negative delay computed from the
// current time keeps each loop at the same point it would have reached, so redraws
// never make the motion jump back to the start.
function animDelay(period, name) {
  return -Math.round((performance.now() + animSeed(name) * 97) % period);
}

// Wraps a champion icon in an animated span. CSS only animates it inside cards and headings.
function avatar(c, inner) {
  const [k, p] = animStyle(c);
  return `<span class="av av-${k}" style="animation-duration:${p}ms;animation-delay:${animDelay(p, c.name)}ms">${inner}</span>`;
}

// Battle icons: remembers each fighter's health between frames to show hits and heals.
const animPrevHp = new WeakMap();
function battleAvatar(c, inner) {
  const prev = animPrevHp.get(c);
  animPrevHp.set(c, c.hp);
  let fx = '';
  if (c.hp <= 0) fx = 'down';
  else if (prev != null && c.hp < prev) fx = 'hit';
  else if (prev != null && c.hp > prev) fx = 'heal';
  const p = 1300;
  return `<span class="fx ${fx}"><span class="av av-fight" style="animation-delay:${animDelay(p, c.name)}ms">${inner}</span></span>`;
}

// Turns animations on or off for the whole page (Settings > Animations).
function applyAnimSetting() {
  document.documentElement.classList.toggle('noanim', SET.anim === false);
}
