// Wildgate: seasons, gathering zones, expeditions.
import { t } from './text.js';
import { emit } from './hooks.js';
import { SKILLS } from './skills.js';
import { AFF, RESI, RESN } from './life.js';
import { ING_RATE, INGREDIENTS } from './ingredients.js';
import { S, allC, pick, rand, save } from './core.js';
import { addCls, fearful, newName, tierRoll, vr } from './units.js';
import { ensureInv } from './inventory.js';
import { bondPairs, relV } from './relationships.js';
import { isGuard } from './defenses.js';
import { inJail, jailed } from './jail.js';
import { worldNow } from './clock.js';
export const HR = 36e5,
  WP = 8,
  WO = 3;
const mkZ = (id, n, e, d, base, u) => ({
  id,
  n,
  e,
  d,
  u: u[0],
  un: u,
  sk: base.concat([[u[3], 'u:' + u[0], 0.4]]),
  // The kind of land, for which ingredients grow there (INGREDIENTS in js/ingredients.js).
  land: base === FOR ? 'forest' : base === CAV ? 'cave' : 'plains',
});
const FOR = [
    ['wood', 'wood', 5],
    ['forage', 'herbs', 3],
  ],
  CAV = [
    ['mine', 'stone', 5],
    ['mine', 'ore', 2.5],
  ],
  PLN = [
    ['hunt', 'wood', 6],
    ['forage', 'herbs', 2],
  ];
export const SEASONS = [
  {
    n: 'Spring',
    e: '🌱',
    c: '#e79bb8',
    v: '#6aae52',
    z: [
      mkZ('sp1', 'Blossom Grove', '🌳', 'Woodcutting and foraging among flowering trees.', FOR, [
        'dewpetal',
        '🌸',
        'Dewpetal',
        'forage',
      ]),
      mkZ('sp2', 'Mossy Grotto', '🕳️', 'Mining in damp caves lit by glowing fungus.', CAV, [
        'glowcap',
        '🍄',
        'Glowcap',
        'mine',
      ]),
      mkZ('sp3', 'Rainmeadow', '🌧️', 'Hunting and foraging on rain-soaked plains.', PLN, [
        'antler',
        '🦌',
        'Stag antler',
        'hunt',
      ]),
    ],
  },
  {
    n: 'Summer',
    e: '☀️',
    c: '#f2c94c',
    v: '#4f8f3f',
    z: [
      mkZ('su1', 'Sunpine Forest', '🌲', 'Woodcutting and foraging under a blazing sun.', FOR, [
        'amber',
        '🍯',
        'Amber sap',
        'wood',
      ]),
      mkZ('su2', 'Ember Caverns', '🌋', 'Mining in caves warmed by magma.', CAV, [
        'opal',
        '🔶',
        'Fire opal',
        'mine',
      ]),
      mkZ('su3', 'Golden Savanna', '🌾', 'Hunting and foraging across sunlit grassland.', PLN, [
        'sunhide',
        '🦁',
        'Sunhide',
        'hunt',
      ]),
    ],
  },
  {
    n: 'Autumn',
    e: '🍂',
    c: '#d9763a',
    v: '#a0522d',
    z: [
      mkZ(
        'au1',
        'Emberleaf Woods',
        '🍂',
        'Woodcutting and foraging among falling red leaves.',
        FOR,
        ['emberbark', '🍁', 'Emberbark', 'wood'],
      ),
      mkZ('au2', 'Echoing Hollows', '🕳️', 'Mining in deep, whispering tunnels.', CAV, [
        'quartz',
        '🔮',
        'Shadow quartz',
        'mine',
      ]),
      mkZ('au3', 'Harvest Fields', '🌾', 'Hunting and foraging through ripe fields.', PLN, [
        'gourd',
        '🎃',
        'Harvest gourd',
        'forage',
      ]),
    ],
  },
  {
    n: 'Winter',
    e: '❄️',
    c: '#8fd3f0',
    v: '#d9eef7',
    z: [
      mkZ('wi1', 'Frostpine Forest', '🌲', 'Woodcutting and foraging in snowy pines.', FOR, [
        'frostwood',
        '❄️',
        'Frostwood',
        'wood',
      ]),
      mkZ('wi2', 'Ice Caverns', '🧊', 'Mining through walls of ancient ice.', CAV, [
        'crystal',
        '💠',
        'Frost crystal',
        'mine',
      ]),
      mkZ('wi3', 'Snowfield', '🏔️', 'Hunting across frozen plains.', PLN, [
        'pelt',
        '🐺',
        'Winter pelt',
        'hunt',
      ]),
    ],
  },
];
export const UQ = {};
SEASONS.forEach(x =>
  x.z.forEach(z => {
    UQ[z.u] = { e: z.un[1], n: z.un[2], s: x.n };
  }),
);
export const ALLZ = SEASONS.flatMap(x => x.z),
  zById = id => ALLZ.find(z => z.id === id) || ALLZ[0],
  SW = 168;
export const rI = r => (r.startsWith('u:') ? UQ[r.slice(2)].e : RESI[r]),
  rN = r => (r.startsWith('u:') ? UQ[r.slice(2)].n : RESN[r]);
function addR(r, v) {
  if (r.startsWith('u:')) {
    S.mats = S.mats || {};
    S.mats[r.slice(2)] = (S.mats[r.slice(2)] || 0) + v;
  } else S.res[r] = (S.res[r] || 0) + v;
}
export const seasonAt = h => SEASONS[Math.floor(h / SW) % 4];
// Finds about n ingredients gathered by skill `by` (in `land`, in `season`), weighted by how
// common each is, and puts them in the pantry (S.ing). Returns { key: count } of what was found.
export function ingFind(by, land, season, n) {
  const ok = Object.keys(INGREDIENTS).filter(k => {
      const I = INGREDIENTS[k];
      return (
        I.by === by &&
        (!land || !I.use?.includes('cook')) &&
        (!land || !I.land || I.land === land) &&
        (!I.season || I.season.includes(season))
      );
    }),
    tot = ok.reduce((a, k) => a + INGREDIENTS[k].w, 0),
    got = {};
  if (!ok.length) return got;
  let cnt = Math.floor(n) + (rand() < n % 1 ? 1 : 0);
  while (cnt-- > 0) {
    let x = rand() * tot,
      k = ok[0];
    for (const id of ok)
      if ((x -= INGREDIENTS[id].w) < 0) {
        k = id;
        break;
      }
    got[k] = (got[k] || 0) + 1;
  }
  S.ing = S.ing || {};
  for (const k in got) S.ing[k] = (S.ing[k] || 0) + got[k];
  return got;
}
// Ingredients as text: "🌿 Wild thyme ×2, 🐇 Rabbit".
const ingTxt = got =>
  Object.entries(got)
    .map(([k, n]) => INGREDIENTS[k].e + ' ' + INGREDIENTS[k].n + (n > 1 ? ' ×' + n : ''))
    .join(', ');
/** @param {Champion} c */
export const aff = (c, s) => AFF[s][c.cls || ''] || AFF[s][c.role] || 1;
/** @param {Champion} c */
export const gLv = (c, s) => 1 + Math.min(9, Math.floor(((c.gs || {})[s] || 0) / 6));
export function wildNow() {
  const t = worldNow() / HR,
    ph = t % WP,
    cy = Math.floor(t / WP),
    open = ph < WO,
    se = seasonAt(cy * WP);
  return {
    open,
    se,
    next: SEASONS[(SEASONS.indexOf(se) + 1) % 4],
    z: se.z[cy % 3],
    nz: seasonAt((cy + 1) * WP).z[(cy + 1) % 3],
    left: (open ? WO - ph : WP - ph) * HR,
    sLeft: (SW - (t % SW)) * HR,
  };
}
/** Away from the town: on an expedition from here, or on a trip into the Mist (js/trip.js). */
export const isAway = (/** @type {string} */ n) =>
  !!S.exp?.team.includes(n) || !!S.trip?.team.includes(n);
/**
 * Whether nobody can call on this champion now: they are away, or in jail (js/jail.js). Every list
 * of who is available (work, party, defence, gear, walks, talks, weddings...) asks this.
 */
export const isOut = (/** @type {string} */ n) => isAway(n) || inJail(n);
/** Where someone out of the town is. @param {Champion} c */
export const outTxt = c =>
  t(jailed(c) ? 'jail.isIn' : S.trip?.team.includes(c.name) ? 'trip.isOut' : 'work.isExploring', {
    name: c.name,
  });
export const isWorker = n => S.plots.some(p => p && (p.w || []).includes(n));
/**
 * @param {Champion} c
 * @param {Champion} [out] a champion leaving the party (not counted)
 */
export function noParty(c, out) {
  const rv = S.champs.find(o => o !== c && o !== out && relV(c.name, o.name) <= -30);
  return fearful(c)
    ? c.name + ' is too afraid to join a dungeon party.'
    : isOut(c.name)
      ? outTxt(c)
      : rv
        ? c.name + ' refuses to fight alongside their rival ' + rv.name + '.'
        : '';
}
/** Whether someone has a job: a guard, a worker or a cook. @param {string} n */
export const hasJob = n => isGuard(n) || isWorker(n) || !!S.lodge?.chefs.includes(n);
// Who can go out of the Wildgate: the reserve, but for those with a job.
export const expEligible = () => (S.bench || []).filter(c => !hasJob(c.name) && !isOut(c.name));
/**
 * Who can be given a job: anyone in town without one, resting from a trip or in the party too
 * (they leave it to go out or to fight: leaveJobs in js/town.js). The reserve comes first.
 */
export const jobEligible = () =>
  (S.bench || []).concat(S.champs).filter(c => !hasJob(c.name) && !isOut(c.name));
export function haul(team, z, hrs) {
  const o = {};
  team.forEach(c =>
    z.sk.forEach(([s, r, b]) => {
      o[r] =
        (o[r] || 0) + b * hrs * aff(c, s) * (1 + 0.1 * (gLv(c, s) - 1)) * (1 + 0.05 * (c.star - 1));
    }),
  );
  return o;
}
export function newRecruit() {
  const role = pick(['tank', 'healer', 'damage', 'enhancer', 'sabotager']),
    c = { name: newName(), role, star: rand() < 0.3 ? 2 : 1, tier: tierRoll(), v: vr() };
  if (SKILLS[role]) c.skill = pick(SKILLS[role]);
  addCls(c);
  ensureInv(c);
  return c;
}
export function expTick() {
  const e = S.exp;
  if (!e || worldNow() < e.end) return false;
  const z = zById(e.z),
    team = e.team
      .map(n => allC().find(c => c.name === n))
      .filter(/** @returns {c is Champion} */ c => !!c),
    hrs = (e.end - e.start) / HR,
    got = haul(team, z, hrs);
  for (const r in got) {
    got[r] = Math.round(got[r]);
    if (!got[r]) {
      delete got[r];
      continue;
    }
    addR(r, got[r]);
  }
  bondPairs(team, 4);
  team.forEach(c => {
    const gs = (c.gs = c.gs || {});
    new Set(z.sk.map(x => x[0])).forEach(k => {
      gs[k] = (gs[k] || 0) + hrs;
    });
    c.rs = Math.min(100, (c.rs ?? 50) + 3);
  });
  let ev = '';
  const ro = rand();
  if (ro < 0.07 && Object.keys(got).length) {
    const r = pick(Object.keys(got));
    addR(r, got[r]);
    got[r] *= 2;
    ev = ' ' + t('wild.lucky', { what: rN(r).toLowerCase() });
  } else if (ro < 0.13) {
    team.forEach(c => {
      c.rs = Math.min(100, (c.rs ?? 50) + 15);
    });
    ev = ' ' + t('wild.shrine');
  } else if (ro < 0.17 && (S.bench || []).length < 10) {
    const c = newRecruit();
    S.bench.push(c);
    ev = ' ' + t('wild.traveler', { name: c.name });
  }
  // Ingredients: each champion gathers with every skill the area uses.
  const se = (SEASONS.find(x => x.z.includes(z)) || SEASONS[0]).n,
    ing = {};
  team.forEach(c =>
    [...new Set(z.sk.map(x => x[0]))].forEach(sk => {
      const f = ingFind(sk, z.land, se, ING_RATE.wild * hrs * aff(c, sk));
      for (const k in f) ing[k] = (ing[k] || 0) + f[k];
    }),
  );
  S.lastExp =
    t('wild.back', {
      team: team.map(c => c.name).join(', '),
      zone: z.n,
      haul: Object.keys(got)
        .map(r => `${rI(r)} ${got[r]} ${r.startsWith('u:') ? rN(r) : rN(r).toLowerCase()}`)
        .join(', '),
    }) +
    (Object.keys(ing).length ? ' ' + t('wild.ingredients', { list: ingTxt(ing) }) : '') +
    ev;
  S.exp = null;
  S.expNew = true;
  save();
  return true;
}
// Sends up to three of the named champions out for the given hours (0: until the gate closes).
/** @param {string[]} names @param {number} hours @returns {boolean} whether they set out */
export function sendExp(names, hours) {
  const w = wildNow();
  if (!w.open || S.exp) return false;
  const team = expEligible()
    .filter(c => names.includes(c.name))
    .slice(0, 3);
  if (!team.length) return false;
  const ms = Math.min(hours ? hours * HR : w.left, w.left);
  S.exp = { team: team.map(c => c.name), z: w.z.id, start: worldNow(), end: worldNow() + ms };
  S.lastExp = '';
  save();
  emit('redraw');
  return true;
}
