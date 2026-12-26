// Building on the Map: what its Build, Upgrade and Repair buttons do (js/buttons.js; the buttons
// themselves are in a place's panel, js/mappanel.js).
import { S } from './core.js';
import { UI } from './dom.js';
import { buildOrRaise, repairLodge, repairPlot } from './town.js';
import { MAP_BUTTONS } from './buttons.js';

MAP_BUTTONS.on('build up', (_, a) => {
  const p = S.plots[/** @type {number} */ (UI.msel)],
    k = a === 'up' ? p && p.k : UI.bk;
  if (!k || UI.busy || !buildOrRaise(/** @type {number} */ (UI.msel), k)) return false;
  if (!p) UI.bk = null;
  return true;
});
MAP_BUTTONS.on('repair', () => {
  if (UI.busy) return false;
  return !!(UI.msel === 'lodge' ? repairLodge() : repairPlot(/** @type {number} */ (UI.msel)));
});
