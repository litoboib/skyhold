// What the game's rules need from the device they run on, and nothing else: keeping things
// between visits (the save, settings) and the switches tests set before the game loads. The
// rules reach the browser only through this file, so moving the game to another engine (see
// docs/PORTING.md) means writing this one small file again (Godot: FileAccess / ConfigFile;
// Unity: PlayerPrefs or a file) instead of hunting through the rules.

// Keeping text between visits, by name. Never throws: a phone that refuses storage (private
// browsing, a full disk) can report the failure without interrupting play.
export const store = {
  /** @param {string} k @returns {string | null} */
  get(k) {
    return store.read(k) ?? null;
  },
  /** Missing is null, unreadable is undefined. @param {string} k */
  read(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return undefined;
    }
  },
  /** @param {string} k */
  remove(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      // Storage permission can be revoked while playing.
    }
  },
  /** @param {string} k @param {string} v */
  set(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch (e) {
      return false;
    }
  },
};
// Optional web previews. The engine and the rules never need to know about URLs.
export const previewOption = name => new URLSearchParams(flag('location')?.search).get(name);
// A switch the page set before the game loaded (tests only: SKYHOLD_SEED for repeatable dice,
// skyAuto for battles that fight themselves). Players never set them.
/** @param {string} name */
export const flag = name =>
  typeof window !== 'undefined' ? /** @type {any} */ (window)[name] : undefined;
// A number never given before (for a town, a champion), from the device's own dice: not the
// game's (rand() in js/core.js), and not a count, which an older save would give out again.
export function newNumber() {
  const n = crypto.getRandomValues(new Uint32Array(2));
  return Date.now().toString(36) + n[0].toString(36) + n[1].toString(36);
}
// A second place for a few short lines by name, away from the save. It answers a moment later,
// but only once the line is really on the disk: the first place may be a minute late (Chrome).
// Never fails: without such a place, or with one that does not answer, nothing is kept and it
// says so. (Godot: FileAccess.flush.)
const DB = 'skyhold-notes',
  ANSWER = 3000; // the longest wait for it to keep a line (ms)
/** @param {IDBTransactionMode} mode @param {(s: IDBObjectStore) => IDBRequest} ask */
const inDb = (mode, ask) =>
  new Promise((yes, no) => {
    const o = indexedDB.open(DB, 1);
    o.onupgradeneeded = () => o.result.createObjectStore('lines');
    o.onerror = o.onblocked = no;
    o.onsuccess = () => {
      const db = o.result;
      try {
        const tx = db.transaction('lines', mode, { durability: 'strict' }),
          q = ask(tx.objectStore('lines'));
        tx.oncomplete = () => (db.close(), yes(q.result));
        tx.onabort = tx.onerror = e => (db.close(), no(e));
      } catch (e) {
        db.close();
        no(e);
      }
    };
  });
export const second = {
  /** Every line kept there. @returns {Promise<string[]>} */
  lines: () =>
    inDb('readonly', s => s.getAll()).then(
      xs => xs.filter((/** @type {unknown} */ x) => typeof x === 'string'),
      () => [],
    ),
  /** Whether the line is safely kept. @param {string} k @param {string} line */
  set: (k, line) =>
    Promise.race([
      inDb('readwrite', s => s.put(line, k)).then(
        () => true,
        () => false,
      ),
      new Promise(no => setTimeout(no, ANSWER, false)),
    ]),
  /** @param {string} k @returns {Promise<boolean>} */
  remove: k =>
    inDb('readwrite', s => s.delete(k)).then(
      () => true,
      () => false,
    ),
};
