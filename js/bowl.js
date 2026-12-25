// The bowl nobody eats (docs/proposals/STORY_LINES.md, 4 B): a small moment of the story. On an
// evening after the first champion of a town has died, the innkeeper of the Budget Inn has set a
// bowl for them without thinking. It happens once, gives and takes nothing, and a town from
// before the opening never sees it. This file holds its rules; the inn's page shows it
// (js/bowlview.js).
import { S, save } from './core.js';
import { t } from './text.js';
import { wxNow } from './weather.js';

const LINES = 3,
  EVENING = ['dusk', 'night']; // (the times of day of js/weather.js: from 6 in the evening to 5)
/**
 * A town that begins with the opening is owed it (js/opening.js): the mark is how many graves it
 * had then, so the bowl is for the first to fall after that. owed false: it is not.
 */
export function bowlOwe(owed = true) {
  if (owed) S.bowl = (S.fallen || []).length;
  else delete S.bowl;
}
/** Whom the bowl is set for, by name; '' while nobody has died, and where it is not owed. */
export const bowlFor = () => (S.bowl === undefined ? '' : S.fallen?.[S.bowl]?.n || '');
/**
 * What the innkeeper says to champion `name`, in the evening; null by day, while nobody has died,
 * once it was heard, and in a town that is not owed it.
 * @param {string} name
 */
export function bowlLines(name) {
  const fallen = bowlFor();
  if (!fallen || !EVENING.includes(wxNow().phase)) return null;
  return Array.from({ length: LINES }, (_, i) => t('lodge.bowl.' + (i + 1), { name, fallen }));
}
/** They have heard it. */
export function bowlTold() {
  if (S.bowl === undefined) return;
  delete S.bowl;
  save();
}
