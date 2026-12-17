// Wildgate: seasons, gathering zones, expeditions.
import { t } from './text.js';
import { SKILLS } from './skills.js';
import { AFF, RESI, RESN, SKI, SKN } from './life.js';
import { INGREDIENTS, ING_BY, ING_RATE } from './ingredients.js';
import { S, UI, allC, dur, pick, rand, save } from './core.js';
import { addCls, fearful, ico, newName, tierRoll, vr } from './units.js';
import { ensureInv } from './inventory.js';
import { bondPairs, relV } from './relationships.js';
import { isGuard } from './defenses.js';
import { draw } from './ui.js';

export const HR = 36e5,
  WP = 8,
  WO = 3;
export const mkZ = (id, n, e, d, base, u) => ({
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
export const FOR = [
    ['wood', 'wood', 5],
    ['forage', 'herbs', 3],
  ],
  CAV = [
    ['mine', 'stone', 5],
    ['mine', 'ore', 2.5],
  ],
  PLN = [
    ['hunt', 'food', 6],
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
export function addR(r, v) {
  if (r.startsWith('u:')) {
    S.mats = S.mats || {};
    S.mats[r.slice(2)] = (S.mats[r.slice(2)] || 0) + v;
  } else S.res[r] = (S.res[r] || 0) + v;
}
export const seasonAt = h => SEASONS[Math.floor(h / SW) % 4];
export function matsCollection() {
  S.mats = S.mats || {};
  return `<h2>${t('wild.mats')}</h2><div class="lgs">${Object.entries(UQ)
    .map(([id, u]) => {
      const n = S.mats[id] || 0;
      return `<div><b>${n ? u.e : '❔'} ${n}</b><small>${n ? u.n : t('wild.undiscovered')} · ${u.s}</small></div>`;
    })
    .join('')}</div><p class="syp">${t('wild.matsAbout')}</p>`;
}
// Finds about n ingredients gathered by skill `by` (in `land`, in `season`), weighted by how
// common each is, and puts them in the pantry (S.ing). Returns { key: count } of what was found.
export function ingFind(by, land, season, n) {
  const ok = Object.keys(INGREDIENTS).filter(k => {
      const I = INGREDIENTS[k];
      return (
        I.by === by &&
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
export const ingTxt = got =>
  Object.entries(got)
    .map(([k, n]) => INGREDIENTS[k].e + ' ' + INGREDIENTS[k].n + (n > 1 ? ' ×' + n : ''))
    .join(', ');
// The pantry: every ingredient, found or not yet, grouped by how it is found.
export function pantryHtml() {
  S.ing = S.ing || {};
  return `<h2>${t('wild.pantry')}</h2>${Object.entries(ING_BY)
    .map(
      ([by, label]) =>
        `<p class="syp" style="margin:8px 0 4px"><b>${label}</b></p><div class="lgs">${Object.entries(
          INGREDIENTS,
        )
          .filter(([, I]) => I.by === by)
          .map(([id, I]) => {
            const n = S.ing[id] || 0;
            return `<div title="${I.d}"><b>${n ? I.e : '❔'} ${n}</b><small>${n ? I.n : t('wild.undiscovered')}${I.season ? ' · ' + I.season.join(', ') : ''}</small></div>`;
          })
          .join('')}</div>`,
    )
    .join(
      '',
    )}<p class="syp">Ingredients from the wilds and the farms, kept for cooking and brewing. What turns up depends on the land and the season.</p>`;
}
export const aff = (c, s) => AFF[s][c.cls] || AFF[s][c.role] || 1;
export const gLv = (c, s) => 1 + Math.min(9, Math.floor(((c.gs || {})[s] || 0) / 6));
export function wildNow() {
  const t = Date.now() / HR,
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
export function wildArt(w) {
  const o = w.open;
  return `<rect x="26" y="58" width="48" height="6" rx="2" fill="#6f6c80"/><path d="M30 60V34a20 20 0 0 1 40 0v26h-8V36a12 12 0 0 0-24 0v24z" fill="#8d8aa3"/><path d="M38 60V36a12 12 0 0 1 24 0v24z" fill="${o ? w.se.c : '#2a3a33'}"/>${o ? '<circle cx="45" cy="44" r="2" fill="#d9ffd9"/><circle cx="54" cy="51" r="1.6" fill="#d9ffd9"/>' : ''}<path d="M31 40c-5-2-6 6-2 8M69 44c5-1 5 7 1 8M40 22c-3-5 4-7 6-3" stroke="${w.se.v}" stroke-width="2.4" fill="none"/>`;
}
export const isOut = n => !!S.exp && S.exp.team.includes(n);
export const isWorker = n => S.plots.some(p => p && (p.w || []).includes(n));
export function noParty(c, out) {
  const rv = S.champs.find(o => o !== c && o !== out && relV(c.name, o.name) <= -30);
  return fearful(c)
    ? c.name + ' is too afraid to join a dungeon party.'
    : isOut(c.name)
      ? c.name + ' is out exploring the wilds.'
      : rv
        ? c.name + ' refuses to fight alongside their rival ' + rv.name + '.'
        : '';
}
export const expEligible = () =>
  (S.bench || []).filter(
    c =>
      !isGuard(c.name) &&
      !isWorker(c.name) &&
      !(S.lodge && S.lodge.chefs.includes(c.name)) &&
      !isOut(c.name),
  );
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
  if (!e || Date.now() < e.end) return false;
  const z = zById(e.z),
    team = e.team.map(n => allC().find(c => c.name === n)).filter(Boolean),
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
    c.gs = c.gs || {};
    new Set(z.sk.map(x => x[0])).forEach(k => {
      c.gs[k] = (c.gs[k] || 0) + hrs;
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
export function sendExp() {
  const w = wildNow();
  if (!w.open || S.exp) return;
  const team = expEligible()
    .filter(c => UI.wsT.includes(c.name))
    .slice(0, 3);
  if (!team.length) return;
  const ms = Math.min(UI.wsD ? UI.wsD * HR : w.left, w.left);
  S.exp = { team: team.map(c => c.name), z: w.z.id, start: Date.now(), end: Date.now() + ms };
  S.lastExp = '';
  UI.wsT = [];
  save();
  draw();
}
export function skillHint(c, z) {
  return [...new Set(z.sk.map(x => x[0]))].map(k => SKI[k] + gLv(c, k)).join(' ');
}
export function gatherTxt(c) {
  return Object.keys(SKI)
    .map(k => SKI[k] + ' ' + gLv(c, k))
    .join('  ');
}
export function wildHtml() {
  return wildBody() + matsCollection() + pantryHtml();
}
export function wildBody() {
  const w = wildNow(),
    now = Date.now();
  let h = `<div class="sth"><h2 style="margin:0">${t('wild.title')}</h2><button class="chip" id="wdb">${t('wild.backToTown')}</button></div><p class="syp">${t('wild.about', { every: WP, open: WO })}</p>`;
  h += `<div class="hcard"><h3>${w.open ? w.z.e + ' ' + w.z.n : t('wild.closed')}</h3><p class="pd" style="margin:0">${w.open ? t('wild.openNow', { left: `<b>${dur(w.left)}</b>`, about: w.z.d, rare: UQ[w.z.u].e + ' ' + UQ[w.z.u].n }) : t('wild.next', { zone: w.nz.e + ' ' + w.nz.n, left: `<b>${dur(w.left)}</b>` })}</p></div>`;
  h += `<p class="syp">${t('wild.season', { season: `${w.se.e} <b>${w.se.n}</b>`, next: w.next.e + ' ' + w.next.n, left: dur(w.sLeft) })}</p>`;
  if (S.lastExp) h += `<div class="dt">${S.lastExp}</div>`;
  if (S.exp) {
    const e = S.exp,
      pc = Math.min(100, (100 * (now - e.start)) / (e.end - e.start));
    return (
      h +
      `<h2>${t('wild.out')}</h2><div class="dt">${t(e.team.length > 1 ? 'wild.gatheringMany' : 'wild.gatheringOne', { team: e.team.join(', '), zone: zById(e.z).n })}<div class="hb" style="height:8px;margin:8px 0"><i style="width:${pc}%;background:#4f9a63"></i></div>${t('wild.backIn', { left: `<b>${dur(e.end - now)}</b>` })}</div>`
    );
  }
  if (!w.open) return h + `<p class="syp">${t('wild.comeBack')}</p>`;
  const el = expEligible();
  UI.wsT = UI.wsT.filter(n => el.some(c => c.name === n));
  h +=
    `<h2>${t('wild.team')}</h2>` +
    (el.length
      ? `<div class="party">${el
          .map(c => {
            const on = UI.wsT.includes(c.name);
            return `<button class="ch ${on ? 'on' : ''}" data-wt="${c.name}" aria-pressed="${on}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${skillHint(c, w.z)}</small></button>`;
          })
          .join('')}</div>`
      : `<p class="syp">${t('wild.noneFree')}</p>`);
  const mx = Math.floor(w.left / HR),
    opts = [1, 2, 3].filter(x => x <= mx);
  if (!opts.length) opts.push(0);
  if (!opts.includes(UI.wsD)) UI.wsD = opts[opts.length - 1];
  h += `<h2>${t('wild.howLong')}</h2><div class="chips">${opts.map(x => `<button class="chip ${UI.wsD === x ? 'on' : ''}" data-wd="${x}">${x ? t(x > 1 ? 'wild.hours' : 'wild.hour', { n: x }) : t('wild.untilClose', { left: dur(w.left) })}</button>`).join('')}</div>`;
  const team = el.filter(c => UI.wsT.includes(c.name)),
    est = haul(team, w.z, UI.wsD || w.left / HR);
  return (
    h +
    `<div class="dt"><b>${t('wild.haul')}</b><p class="syp" style="margin:4px 0 0">${
      team.length
        ? Object.keys(est)
            .map(
              r =>
                `${rI(r)} ~${Math.max(r.startsWith('u:') ? 0 : 1, Math.round(est[r]))} ${r.startsWith('u:') ? rN(r) : rN(r).toLowerCase()}`,
            )
            .join(' · ')
        : t('wild.pick')
    }</p><button class="cta" id="wgo" ${team.length ? '' : 'disabled'}>${t('wild.send')}</button><p class="syp">${t('wild.skills', { skills: Object.values(SKN).join(', ').toLowerCase() })}</p></div>`
  );
}
export function bindWild(el) {
  el.querySelector('#wdb').onclick = () => {
    UI.tab = 'town';
    draw();
  };
  el.querySelectorAll('[data-wt]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.wt;
        UI.wsT = UI.wsT.includes(n)
          ? UI.wsT.filter(x => x !== n)
          : UI.wsT.length < 3
            ? UI.wsT.concat(n)
            : UI.wsT;
        draw();
      }),
  );
  el.querySelectorAll('[data-wd]').forEach(
    b =>
      (b.onclick = () => {
        UI.wsD = +b.dataset.wd;
        draw();
      }),
  );
  const g = el.querySelector('#wgo');
  if (g) g.onclick = sendExp;
}
