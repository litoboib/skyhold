// The developer panel: shortcuts for trying things out while working on the game. It exists only
// when the game runs from source (npm start) with ?dev in the address, or after
// localStorage['skyhold-dev'] = '1'. The built game (npm run build) sets __DEV__ to false, so
// all of this is dropped from it: players never see it, and it cannot undo a loss.
// Its wording is for developers, so it stays here rather than in js/text.js.
import { on } from './hooks.js';
import { store } from './platform.js';
import { S, save } from './core.js';
import { UI } from './dom.js';
import { summonOne } from './units.js';
import { R, maybeDefend, raidFinish } from './raid.js';
import { T3 } from './town3d.js';
import { draw } from './ui.js';
import { worldNow } from './clock.js';
import { townGain } from './money.js';
import { gatherTrial, howlTrial } from './devhowl.js';

function devPanel() {
  // Each shortcut: a label and what it does. Returns a line saying what happened.
  const ACTS = {
    'Resources +500': () => {
      for (const k of Object.keys(S.res)) S.res[k] += 500;
      townGain(20000); // half of it fills the portal
      return 'Every resource +500.';
    },
    'Summon a champion': () => {
      if (!S.started) return 'Start a town first.';
      summonOne();
      return 'Summoned.';
    },
    'Win this battle': () => {
      if (!R || R.over) return 'No battle is running.';
      R.gobs.forEach(g => (g.dead = true));
      raidFinish(R.mode !== 'defense', false);
      return 'Battle won.';
    },
    'Unlock next level': () => {
      S.unlocked = Math.min(100, (S.unlocked || 1) + 1);
      S.clearedAt = worldNow();
      return 'Deepest level is now ' + S.unlocked + '.';
    },
    'Dungeon break now': () => {
      if (!S.started) return 'Start a town first.';
      S.breakQ = (S.breakQ || 0) + 1;
      save();
      maybeDefend();
      return 'The dungeon breaks.';
    },
    'Trial: wolves howl': howlTrial,
    'Trial: gather': gatherTrial,
  };
  const box = document.createElement('div');
  box.id = 'devp';
  box.style.cssText =
    'position:fixed;left:6px;bottom:6px;z-index:99;font:12px system-ui,sans-serif;' +
    'background:rgba(20,16,30,.88);color:#fff;border-radius:8px;padding:4px 6px;max-width:220px';
  box.innerHTML =
    '<button data-dv="open" style="all:unset;cursor:pointer">🛠 dev</button>' +
    '<div data-dv="body" hidden>' +
    Object.keys(ACTS)
      .map(
        k =>
          `<button data-dv="${k}" style="display:block;width:100%;margin:3px 0;padding:4px;border-radius:5px;border:0;cursor:pointer">${k}</button>`,
      )
      .join('') +
    '<div data-dv="info" style="opacity:.8"></div><div data-dv="msg" aria-live="polite"></div></div>';
  document.body.appendChild(box);
  const body = /** @type {HTMLElement} */ (box.querySelector('[data-dv="body"]')),
    info = /** @type {HTMLElement} */ (box.querySelector('[data-dv="info"]')),
    msg = /** @type {HTMLElement} */ (box.querySelector('[data-dv="msg"]'));
  box.addEventListener('click', e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('[data-dv]');
    if (!b) return;
    const k = /** @type {HTMLElement} */ (b).dataset.dv;
    if (k === 'open') body.hidden = !body.hidden;
    else if (ACTS[k]) {
      msg.textContent = ACTS[k]();
      save();
      if (!UI.busy) draw();
    }
  });
  // What the graphics chip is asked to do each frame (fewer draw calls is better on phones).
  setInterval(() => {
    if (body.hidden) return;
    const r = T3 && T3.ren && T3.ren.info.render;
    info.textContent = r ? `${r.calls} draw calls · ${r.triangles} triangles` : 'No 3D view yet.';
  }, 1000);
}
// Written out in full here (not kept in a name) so the build can see it is never true and drop
// the panel.
if (
  (typeof __DEV__ === 'undefined' || __DEV__) &&
  (/[?&]dev\b/.test(location.search) || store.get('skyhold-dev') === '1')
)
  devPanel();

// ?land=big: the trial of a much bigger land (js/bigland3d.js), once the game has started. &seed=2
// is another land.
// (The owner's trial file, npm run build:bigland, is that and nothing else; __BIGLAND__ is false in
// every other build.)
if (typeof __BIGLAND__ === 'undefined' ? /[?&]land=big\b/.test(location.search) : __BIGLAND__)
  addEventListener('load', () =>
    import('./bigland3d.js').then(m => {
      m.openBigLand(+(/[?&]seed=(\d+)/.exec(location.search)?.[1] || 1));
      // The trial file has no town to go back to: when a trip is over, another begins.
      if (typeof __BIGLAND__ !== 'undefined') on('raid:close', () => location.reload());
    }),
  );
