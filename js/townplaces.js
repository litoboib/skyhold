// The places of the town you walk: the building lots, the fixed places (what each opens, and its
// room if it has one) and the things in the square you can walk up to. No picture is needed for
// any of it (who draws them: js/square3dplaces.js; what their panel says: js/townwalkpanel.js).
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { WAITS, placeSpots } from './stonebridgespots.js';

// The fixed places: what each opens, and its room if it has one.
const TFIX = /** @type {Record<string, { open: string, room?: string, portal?: number }>} */ ({
  chamber: { open: 'chamber' },
  synth: { open: 'synth' },
  guard: { open: 'guard', room: 'guard' },
  lodge: { open: 'lodge', room: 'lodge' },
  wild: { open: 'wild' },
  portal: { open: 'portal', portal: 1 },
});
// Things in the square you can walk up to, with a line about each.
export const TPROPS = [
  { k: 'fountain', e: '⛲', n: t('walk.fountain'), say: t('prop.fountain.say') },
  { k: 'board', e: '📜', n: t('prop.board'), say: t('prop.board.say') },
  {
    k: 'fruit',
    e: '🍎',
    n: t('prop.fruit'),
    say: t('prop.fruit.say'),
    dawn: t('prop.fruit.dawn'),
    dusk: t('prop.fruit.dusk'),
    night: t('prop.fruit.night'),
  },
  {
    k: 'cloth',
    e: '🧵',
    n: t('prop.cloth'),
    say: t('prop.cloth.say'),
    dawn: t('prop.cloth.dawn'),
    dusk: t('prop.cloth.dusk'),
    night: t('prop.cloth.night'),
  },
  {
    k: 'herbs',
    e: '🌿',
    n: t('prop.herbs'),
    say: t('prop.herbs.say'),
    dawn: t('prop.herbs.dawn'),
    dusk: t('prop.herbs.dusk'),
    night: t('prop.herbs.night'),
  },
];
/** The stalls that trade (their page of the journal is the Market). */
export const STALLS = ['fruit', 'cloth', 'herbs'];
/** Every place you can walk up to: built plots, empty lots and the fixed places. */
export function twPlaces() {
  const out = /** @type {any[]} */ (
    S.plots.map((p, i) =>
      p ? { key: i, p, n: BLD[p.k].n, room: i } : { key: i, n: t('sq.lot'), empty: 1 },
    )
  );
  for (const k in TFIX) out.push({ key: k, n: t('map.' + k), ...TFIX[k] });
  // A workshop that stands in town with nothing built for it yet: wait is what to build.
  const spots = placeSpots(S.plots);
  for (const k in WAITS) if (spots[k]) out.push({ key: k, n: t('sbm.' + k), wait: WAITS[k] });
  return out;
}
