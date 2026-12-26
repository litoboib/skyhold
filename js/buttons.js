// Which function answers which button. A screen whose buttons carry the name of what they do (the
// Map's data-act, the town walk's data-ta) keeps a table here, and each system's own file puts its
// answers in as it loads: `MAP_BUTTONS.on('trip', openTrip)`. So a new button is its picture and its
// answer in one file, its system's; the screen only looks the name up (act in js/map.js, twAct in
// js/townwalk.js, inAct in js/interior.js). This file imports nothing, so any file may fill a table while it loads.

/**
 * What answers a button: given what follows the name (the rest of a name that only starts as
 * asked, or the button's own value) and the whole name.
 * @typedef {(rest: any, name: string) => unknown} Answer
 */
function table() {
  /** @type {Map<string, { answer: Answer, note: string }>} */
  const whole = new Map();
  /** @type {{ start: string, answer: Answer, note: string }[]} */
  const starts = [];
  const free = (/** @type {string} */ name) => {
    if (whole.has(name) || starts.some(s => s.start === name)) throw new Error(name + ' twice');
  };
  return {
    /**
     * These buttons (names with a blank between) are answered by this function. The note is the
     * screen's own to read (the town walk: 'guide' for a button that leaves the list of places open).
     * @param {string} names @param {Answer} answer
     */
    on(names, answer, note = '') {
      for (const name of names.split(' ')) {
        free(name);
        whole.set(name, { answer, note });
      }
    },
    /**
     * Every button whose name starts so is answered by this function, which is given the rest.
     * @param {string} start @param {Answer} answer
     */
    starting(start, answer, note = '') {
      free(start);
      starts.push({ start, answer, note });
    },
    /**
     * Who answers the button named so, or undefined: `go()` asks them, `note` is what they said of it.
     * @param {unknown} name @param {unknown} [value] the button's own value, for a whole name
     */
    of(name, value) {
      if (typeof name !== 'string') return undefined;
      const by = starts.find(s => name.startsWith(s.start)),
        found = by || whole.get(name);
      if (!found) return undefined;
      const rest = by ? name.slice(by.start.length) : value;
      return { note: found.note, go: () => found.answer(rest, name) };
    },
  };
}

/** The Map's buttons (data-act), also the Explorers' Guild's and a building's from inside it.
 * An answer that gives false has left nothing to draw again; after any other the Map is drawn. */
export const MAP_BUTTONS = table();
/** The buttons of the town you walk (data-ta, with data-tv as their value). */
export const WALK_BUTTONS = table();
/** The buttons of a room you are in (data-ia; those of its furniture, starting with b, are
 * js/interiorbuild.js's). One noted 'thing' is for a piece of furniture picked, and comes before
 * anything said to a person; the others after. */
export const ROOM_BUTTONS = table();

/** The place a button's value names: a lot by its number, anything else by its word.
 * @param {string | undefined} value */
export const placeKey = value =>
  value === undefined || value === '' || isNaN(+value) ? value : +value;
