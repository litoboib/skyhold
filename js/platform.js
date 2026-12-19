// What the game's rules need from the device they run on, and nothing else: keeping things
// between visits (the save, settings) and the switches tests set before the game loads. The
// rules reach the browser only through this file, so moving the game to another engine (see
// docs/PORTING.md) means writing this one small file again (Godot: FileAccess / ConfigFile;
// Unity: PlayerPrefs or a file) instead of hunting through the rules.

// Keeping text between visits, by name. Never throws: a phone that refuses storage (private
// browsing, a full disk) just keeps nothing.
export const store = {
  /** @param {string} k @returns {string | null} */
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  /** @param {string} k @param {string} v */
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
};
// A switch the page set before the game loaded (tests only: SKYHOLD_SEED for repeatable dice,
// skyAuto for battles that fight themselves). Players never set them.
/** @param {string} name */
export const flag = name =>
  typeof window !== 'undefined' ? /** @type {any} */ (window)[name] : undefined;
