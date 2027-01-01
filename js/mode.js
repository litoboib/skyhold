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
  crowd: true, // the hurt fill no bed for the portal: with its crystals it still brings someone
  tax: true, // a tax bill waits until they are up again
  fear: false, // a fall frightens the others and lowers their mood, as a death does
  credit: true, // whoever fell shares in a win as those who stood: the climb, the win counted, bonds,
  // mood (the owner, 1 January 2027); a lost fight leaves them as they were
  purse: true, // and in the crystals of a trip that comes home, but not who went down from hunger
};

/** Whether the fallen of this town come back. */
export const isNormal = () => S.mode === 'normal';
/** A line of wording that speaks of a fall: its '.normal' twin in a Normal town.
 * @param {string} key @param {Record<string, any>} [parts] */
export const tm = (key, parts) => t(isNormal() ? key + '.normal' : key, parts);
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
export function settleMode() {
  S.mode = isNormal() ? 'normal' : 'hardcore';
  S.begun ||= worldNow();
}

/** The choice is taken back, while nobody lives here yet. */
export function unchooseMode() {
  if (!modeOpen()) return;
  delete S.mode;
  save();
}
/**
 * The towns so far that count for a mode's records, this one last. (Every town from before there were
 * modes was Hardcore; one that began as Normal and changed counts for neither.)
 * @param {'normal' | 'hardcore'} m
 * @returns {{ lv: number, days?: number }[]}
 */
export function towns(m) {
  const past = (S.towns || []).filter(x => !x.changed && (x.mode || 'hardcore') === m);
  return S.started && !S.hardened && isNormal() === (m === 'normal')
    ? [...past, { lv: S.unlocked || 1, days: townDays() }]
    : past;
}
/** How many days this town has stood; 0 for one from before that was written down. */
export const townDays = () =>
  S.begun ? Math.max(0, Math.floor((worldNow() - S.begun) / 864e5)) : 0;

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
