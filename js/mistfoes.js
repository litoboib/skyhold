// The Mist starts from the level-one pack layout and depth multipliers. Replace
// each borrowed goblin stat block exactly once, keeping the pack IDs and seats.
import { FAMILY, MONSTER } from './monsters.js';

export function prepareFoes(r) {
  const frost = r.mist.region === 'frost';
  r.mon = frost ? 'Frostborn' : 'Thornbound';
  const family = FAMILY[r.mon];
  const names = frost
    ? [
        'Snowline',
        'Rime Trail',
        'White Pass',
        'Silent Tarn',
        'Shattered Lake',
        'Frost Cairns',
        'Blue Glacier',
        'Pale Summit',
      ]
    : [
        'Fern Gate',
        'Briar Path',
        'Hollow Oak',
        'Wisp Pools',
        'Mossy Stones',
        'Moon Grove',
        'Split Pines',
        'Thorn Crown',
      ];
  r.map.camps.forEach((camp, i) => {
    camp.name = names[i] || family.n;
  });
  // Distribute each role regularly so every trip includes all three kinds.
  const cycle = family.roster.flatMap(([kind, weight]) => Array(weight).fill(kind));
  r.gobs.forEach((g, i) => {
    const old = MONSTER[g.k];
    g.family = r.mon;
    g.k = g.boss ? family.boss : cycle[(i * 5) % cycle.length];
    const kind = MONSTER[g.k];
    g.hp = g.max = Math.ceil((g.max * (kind.hp || 1)) / (old.hp || 1));
    g.atk *= (kind.atk || 1) / (old.atk || 1);
    g.def = Math.round((g.def * (kind.def || 1)) / (old.def || 1));
    g.spd = family.spd * (kind.spd || 1);
    g.mcd = family.cd * (kind.cd || 1);
    g.rng = kind.rng || 0;
    g.agi = kind.agi ?? family.agi;
    if (g.boss) r.mist.bossIndex = i;
  });
}

// Wolves scout the outskirts of the camp. The other monsters defend supplies.
// Derive these roles from the kind so earlier expeditions can resume unchanged.
const scout = g => g.k === 'briar_hound' || g.k === 'rime_wolf';
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function foeActivity(g) {
  if (g.hunting) return 'Hunting';
  if (g.returning) return 'Returning';
  if (g.boss) return g.aggro ? 'Pursuing' : 'Patrolling';
  if (g.aggro) return 'Defending';
  return scout(g) ? 'Roaming' : 'Guarding';
}

// Prefer fast enemies within reach of the party. A hunt can cross territory
// boundaries and singles out an exposed, wounded champion until threat changes.
export function dispatchHunt(r, alive, count) {
  const lead = alive.includes(r.lead) ? r.lead : alive[0];
  const score = g => distance(g, lead) / g.spd + (scout(g) ? 0 : 1);
  const hunters = r.gobs
    .filter(g => !g.dead && !g.aggro && !g.boss)
    .sort((a, b) => score(a) - score(b))
    .slice(0, count);
  const visible = alive.filter(u => !(u.hid > 0));
  for (const g of hunters) {
    const risk = u => distance(u, g) + 120 * (u.hp / u.max);
    const target = visible.reduce((best, u) => (!best || risk(u) < risk(best) ? u : best), null);
    g.hunting = true;
    g.aggro = true;
    g.returning = false;
    if (target) g.threat.set(target, 5);
  }
  return hunters;
}

// How far from its post a guard follows the party. It wakes for a champion a little further in
// than where it gives up, or it would wake and give up over and over at the edge.
// (On the trial land, js/biglandplaces.js, g.ear is one of its own, and g.post keeps it from
// strolling over to the chest.)
const ground = g => g.ear ?? (scout(g) ? 330 : 225);
const EDGE = 20;
/** Whether champion u has come far enough into guard g's ground to wake it (outside the Mist, and
 * for bosses, always). */
export const guards = (r, g, u) =>
  !r.mist?.region || g.boss || Math.hypot(g.hx - u.x, g.hy - u.y) < ground(g) - EDGE;

// A guard gives up a long chase once the whole party leaves its territory.
// Taunts, incoming damage and announced attacks resolve before it disengages.
function patrol(r, g, dt) {
  const roams = scout(g),
    radius = ground(g);
  if (g.aggro) {
    if (g.hunting || g.taunt > 0 || g.windup || g.hitT > 0 || g.dots?.length) return;
    if (r.units.some(u => !u.dead && Math.hypot(g.hx - u.x, g.hy - u.y) < radius)) return;
    g.aggro = false;
    g.returning = true;
    g.tgt = null;
    g.threat.clear();
  }
  if (dt <= 0) return;
  const site = r.map.chests?.[g.camp];
  const guard = !roams && !g.post && site && !site.open;
  const angle = r.t * (roams ? 0.52 : 0.27) + g.hx * 0.1 + g.hy * 0.035;
  const x = g.hx + (guard ? (site.x - g.hx) * 0.52 : 0) + Math.cos(angle) * (roams ? 69 : 15);
  const y = g.hy + (guard ? (site.y - g.hy) * 0.52 : 0) + Math.sin(angle) * (roams ? 48 : 12);
  // Move at a bounded speed, including when returning from a chase.
  const dx = Math.max(20, Math.min(r.map.w - 20, x)) - g.x;
  const dy = Math.max(20, Math.min(r.map.h - 20, y)) - g.y;
  const d = Math.hypot(dx, dy);
  if (d < 30) g.returning = false;
  if (d < 1) return;
  const step = Math.min(1, (g.spd * (g.returning ? 0.85 : roams ? 0.46 : 0.25) * dt) / d);
  g.face = Math.atan2(dy, dx);
  g.x += dx * step;
  g.y += dy * step;
}

// Each guardian patrols its own northern pass on a 40-second circuit.
export function tickFoes(r, dt = 0) {
  const phase = (r.t * Math.PI) / 20;
  for (const g of r.gobs) {
    if (g.dead) continue;
    if (!g.boss) {
      patrol(r, g, dt);
      continue;
    }
    if (g.aggro) continue;
    if (dt > 0) g.face = Math.atan2(300 * Math.sin(phase), 140 * Math.cos(phase));
    g.x = g.hx + 140 * Math.sin(phase);
    g.y = g.hy + 300 * (1 - Math.cos(phase));
  }
}
