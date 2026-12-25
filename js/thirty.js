// The page with thirty names (docs/proposals/STORY_LINES.md, 4 A): a small moment of the story.
// Ninety days before the opening thirty fighters left Stonebridge and never came back. The first
// time someone from a town that began with the opening talks to the Guild Master, they show the
// page with those names, and yours under them. It happens once, gives and takes nothing, and a
// town from before the opening never sees it. This file holds its rules; the Explorers' Guild's
// page tells it where the Guild Master does not stand in the town (js/thirtyview.js), and the
// streets where they do (js/townwalk.js).
import { S, save } from './core.js';
import { t } from './text.js';

const LINES = 3;
/** A town that begins with the opening is owed the page (js/opening.js); owed false: it is not. */
export function thirtyOwe(owed = true) {
  if (owed) S.thirty = true;
  else delete S.thirty;
}
/**
 * What the Guild Master says to champion `name`, a line at a time; null once it was heard, and in
 * a town that is not owed it.
 * @param {string} name
 */
export const thirtyLines = name =>
  S.thirty ? Array.from({ length: LINES }, (_, i) => t('open.thirty.' + (i + 1), { name })) : null;
/** They have heard it to the end. (Whoever walks off before that hears it again.) */
export function thirtyTold() {
  if (!S.thirty) return;
  delete S.thirty;
  save();
}
