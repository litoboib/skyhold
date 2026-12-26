// Leaving the streets of the town you walk for its map, a place's panel there, or one of the town's screens.
import { save } from './core.js';
import { draw } from './ui.js';
import { SET, saveSet } from './settings.js';
import { twStop } from './townwalk.js';
import { UI } from './dom.js';
import { act } from './map.js';
import { WALK_BUTTONS, placeKey } from './buttons.js';

// Switches the Town tab to the map (js/sbmap.js).
export function twClose() {
  SET.town = 'map';
  saveSet();
  twStop();
  save();
  draw();
}
// Goes to the map with a place's panel open (or a town screen); closing the panel
// comes back to the streets.
export function twTo(key, a) {
  twClose();
  UI.twBack = true;
  UI.msel = key;
  if (a) act(a);
  draw();
  // The notice board's contracts are some way down the Explorers' Guild's page: straight to them.
  if (a === 'contracts') document.querySelector('#wild .mistBoard')?.scrollIntoView();
}

// ---------- the buttons that go there (js/buttons.js) ----------
WALK_BUTTONS.on('map', () => twClose());
WALK_BUTTONS.on('to', v => twTo(placeKey(v)));
WALK_BUTTONS.on('wk', v => twTo(placeKey(v), 'openwk'));
WALK_BUTTONS.on('lg', () => twTo('lodge', 'openlg'));
WALK_BUTTONS.on('df', () => twTo('guard', 'opendef'));
WALK_BUTTONS.on('ex', () => twTo('wild', 'openwild'));
WALK_BUTTONS.on('contracts', () => twTo('wild', 'contracts'));
