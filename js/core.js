// Core helpers and game state: random helpers, UI state variables, save/load, resource checks.
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
let S,
  busy = false,
  sel = 1,
  psel = null,
  bsel = null,
  tab = 'town',
  usel = 0,
  usw = false,
  isel = null,
  imsg = '',
  view = 'lobby',
  msel = null,
  bk = null,
  utab = 'combat',
  sf = 'all',
  scf = null,
  smsg = '',
  syF = [],
  syc = false,
  sym = '',
  lsel = null,
  lmsg = '',
  wk = null,
  wsel = null,
  wmsg = '',
  esel = null,
  erune = null,
  emsg = '',
  wsT = [],
  wsD = 0,
  dsel = null,
  dmsg = '';
function fresh() {
  return {
    res: { wood: 0, stone: 0, gold: 0, food: 40, herbs: 0, ore: 0, potion: 0 },
    champs: [],
    b: { forge: 0, barracks: 0, workshop: 0 },
    gear: 0,
    unlocked: 1,
    clearedAt: 0,
    pop: 10,
    report: '',
    used: [],
    bench: [],
    stash: [],
    skins: [],
    plots: Array(8).fill(null),
    climbV: 1,
  };
}
function load() {
  try {
    const r = localStorage.getItem('skyhold');
    if (r) return JSON.parse(r);
  } catch (e) {}
  return null;
}
function save() {
  try {
    localStorage.setItem('skyhold', JSON.stringify(S));
  } catch (e) {}
}
const allC = () => S.champs.concat(S.bench || []);
function dur(ms) {
  const m = Math.max(0, Math.round(ms / 6e4));
  return m >= 60 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : m + 'm';
}
const afford = c => Object.keys(c).every(r => S.res[r] >= c[r]);
