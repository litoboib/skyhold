// The town's mode, chosen when it is founded (docs/proposals/MODES.md; the owner, 31 December 2026).
// Hardcore: the fallen never return. Normal: they wake at the inn, hurt for some days (js/hurt.js).
// A fight is the same in both; only what follows a fall differs, at one gate: bury() in js/burial.js.
//
// A Normal town may become Hardcore, never the other way. The change is written down the way a death
// is (noteHard in js/deathnote.js), so that no older copy of the town takes it back.
// A town with no mode, or one nobody knows, is Hardcore.
import { t } from './text.js';
import { RUN, S, allC, save } from './core.js';
import { worldNow } from './clock.js';
import { noteHard } from './deathnote.js';
import { reportTown } from './hold.js';

/** What a Normal town does differently: each line is one decision. */
export const NORMAL = {
  hurt: 3, // days (of the world) in bed after a fall
  harden: true, // a Normal town may become Hardcore
  bed: true, // the hurt lie in the inn's sickroom for nothing, and need no bed of their own
  tax: true, // a tax bill waits until they are up again
  fear: false, // a fall frightens the others and lowers their mood, as a death does
  credit: false, // whoever fell shares in a win as those who stood: the win counted, bonds, mood
};

/** Whether the fallen of this town come back. */
export const isNormal = () => S.mode === 'normal';
/** Whether a mode can still be chosen: nobody has lived in this town yet. */
export const modeOpen = () => !S.started && !allC().length && !S.fallen?.length;
/** The mode of a town about to be founded; false once it is founded. @param {'normal' | 'hardcore'} m */
export function chooseMode(m) {
  if (!modeOpen()) return false;
  S.mode = m === 'normal' ? 'normal' : 'hardcore';
  save();
  return true;
}
/** The town is founded: whoever chose nothing has a Hardcore town. (The caller saves.) */
export const settleMode = () => void (S.mode = isNormal() ? 'normal' : 'hardcore');

/** Whether this town could become Hardcore, now or once nobody is out. */
export const canHarden = () => NORMAL.harden && isNormal() && !!S.started;
/** Why not at this moment, or '': never in the middle of a battle or a trip. */
export const hardenWhy = () =>
  RUN.busy || S.trip || S.road?.run || S.slain?.length ? t('mode.why.out') : '';
/** This Normal town is Hardcore from now on, for good. False when it cannot be done. */
export function harden() {
  if (!canHarden() || hardenWhy()) return false;
  noteHard();
  hardened();
  reportTown(t('mode.news.hard'));
  save();
  return true;
}
/** It is Hardcore: chosen now, or found written down as the game opens (js/burial.js). */
export function hardened() {
  S.mode = 'hardcore';
  S.hardened = worldNow();
}
