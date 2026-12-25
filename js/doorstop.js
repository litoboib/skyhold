// The doorstop (docs/proposals/STORY_LINES.md, 4 C): a small moment of the story. On a morning
// after the bells, Orrin the baker stands on the Great Square with the loaf that was in the oven
// that night. It happens once, gives and takes nothing (you only hear of the loaf), and a town
// from before the opening never sees it. This file holds its rules; the square and the town's map
// show it (js/doorstopview.js).
import { S, save } from './core.js';
import { t } from './text.js';
import { worldNow } from './clock.js';

const LINES = 3,
  MORNING = [5, 12]; // from this hour until before this one
/** A town that begins with the opening is owed it (js/opening.js). owed false: it is not. */
export function doorstopOwe(owed = true) {
  if (owed) S.loaf = true;
  else delete S.loaf;
}
/**
 * What Orrin says, on a morning once the opening is over; null at other hours, once it was heard,
 * and in a town that is not owed it.
 */
export function doorstopLines() {
  const h = new Date(worldNow()).getHours();
  if (!S.loaf || S.opening || h < MORNING[0] || h >= MORNING[1]) return null;
  return Array.from({ length: LINES }, (_, i) => t('sq.loaf.' + (i + 1)));
}
/** They have heard it. */
export function doorstopTold() {
  if (!S.loaf) return;
  delete S.loaf;
  save();
}
