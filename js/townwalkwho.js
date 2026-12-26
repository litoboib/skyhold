// Who you walk the town as: the Walk as button, its list, and "walk as them" on someone you met
// (js/buttons.js; the list itself is drawn in js/townwalkpanel.js).
import { t } from './text.js';
import { S, allC } from './core.js';
import { sqStand } from './square3d.js';
import { folkBack, folkPeople } from './townsfolk.js';
import { TW, twNote } from './townwalk.js';
import { twPanel } from './townwalkpanel.js';
import { WALK_BUTTONS } from './buttons.js';

WALK_BUTTONS.on('pick', () => {
  TW.pickWho = !TW.pickWho;
  return twPanel();
});
WALK_BUTTONS.on('as who', v => {
  const c = allC().find(x => x.name === v);
  if (!c) return;
  S.walker = c.name;
  // They take over where they stand (or beside you), and who you were goes back to their day.
  const m = TW.men.find(m => m.c === c),
    was = TW.you;
  folkBack(was);
  TW.you = m || { c, x: was.x, z: was.z, path: [], wait: 0 };
  Object.assign(TW.you, { mine: true, pose: null, shift: undefined, path: [] });
  if (!m) TW.men.push(TW.you);
  sqStand(TW.you.x, TW.you.z);
  TW.pickWho = false;
  TW.sel = null;
  // The previous walker may be due indoors already.
  folkPeople();
  twNote(t('walk.youAre', { name: c.name }));
  twPanel();
});
