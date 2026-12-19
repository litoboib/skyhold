// The player's settings (sound, text size, graphics, battle speed, animations), kept between
// visits. Part of the game's rules layer (docs/PORTING.md): the Settings screen changes them,
// and both rules (battle speed) and screens read them.
import { store } from './platform.js';

export let SET = { master: 80, music: 60, sfx: 80, muted: false };
try {
  const r = store.get('skyhold-settings');
  if (r) SET = { ...SET, ...JSON.parse(r) };
} catch (e) {}
export function saveSet() {
  store.set('skyhold-settings', JSON.stringify(SET));
}
