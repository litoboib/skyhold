// Shared by the scripts here that write down a battle of today's game for Godot's battle view.
const fs = require('fs'),
  path = require('path'),
  ROOT = path.join(__dirname, '../../..'),
  lib = require(path.join(ROOT, 'tests/lib.js'));

/** A page of today's game, with a party of three on dungeon level 1 (the goblin town) that stands still.
 * mist: what they packed, for a trip into the Mist instead. place: another place, only to be looked at
 * (halls.js): a deeper level by its number, or 'defense'. */
async function fightPage(mist = false, place = 1) {
  const page = await lib.open({ viewport: { width: 844, height: 390 }, touch: true, seed: 11 });
  await lib.newGame(page, 1);
  await lib.inStreets(page);
  await page.waitForFunction(() => Object.keys(T3.rigs).length > 3);
  await page.evaluate(writer);
  await page.evaluate(
    async ([mist, place]) => {
      SET.gfx = 'medium';
      gfxApply();
      const kit = {
          tank: {
            main: { b: 'sword' },
            off: { k: 'shield' },
            chest: { b: 'chain_shirt', wt: 'heavy' },
          },
          healer: { main: { b: 'mace' } },
          Mage: { main: { b: 'staff' } },
        },
        who = [
          ['Aldric', 'tank', ''],
          ['Brenna', 'healer', ''],
          ['Dara', 'damage', 'Mage'],
        ],
        like = S.champs[0];
      S.champs = who.map(([name, role, cls]) => {
        const c = { ...structuredClone(like), name, role, cls, hero: false, star: 3, lv: 12 },
          eq = kit[cls] || kit[role];
        if (cls === 'Mage') c.el = 'fire';
        for (const k in eq) c.eq = { ...c.eq, [k]: { p: 9, n: k, k, ...c.eq[k], ...eq[k] } };
        return c;
      });
      S.bench = [];
      S.unlocked = 5;
      RUN.busy = 0;
      if (mist) Object.assign(S.res, { food: 200, wood: 50 });
      if (place === 'defense') {
        S.breakQ = 1;
        startDefense();
      } else {
        S.champs.forEach(c => setFloor(c, place - 1));
        fight(place, mist);
      }
      if (!R) throw new Error('No fight');
      cancelAnimationFrame(R.raf);
      d3Draw();
      // (its stone, wood and skins load after the first picture)
      await new Promise(done => setTimeout(done, 1500));
    },
    [mist, place],
  );
  return page;
}

// In the page. writeDown() starts a record (of the battle, or of top): { root, whole } is everything of it once, every object by
// number ({ "&": n } points at one); now(list) is what has changed since, in those objects and in new ones.
function writer() {
  const skip = new Set(['raf', 'last', 'parts', 'motes', 'loot', 'shake', 'fxX', 'fxY', 'fxW']);
  window.writeDown = (top = R) => {
    const ids = new Map(),
      whole = [],
      flat = v => {
        if (v === undefined || typeof v === 'function') return null;
        if (typeof v === 'number') return Number.isFinite(v) ? +v.toFixed(3) : null;
        if (v === null || typeof v !== 'object') return v;
        if (ArrayBuffer.isView(v)) return { '#': Array.from(v, n => +!!n).join('') };
        if (Array.isArray(v)) return v.map(flat);
        if (v instanceof Set) return [...v].map(flat);
        if (v instanceof Map) return null;
        if (!ids.has(v)) {
          ids.set(v, whole.length);
          whole.push(null);
          whole[ids.get(v)] = fields(v);
        }
        return { '&': ids.get(v) };
      },
      fields = o => {
        const out = {};
        for (const k in o) if (!skip.has(k)) out[k] = flat(o[k]);
        return out;
      },
      root = flat(top),
      was = whole.map(o =>
        Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])),
      ),
      start = structuredClone(whole),
      now = live => {
        const change = {},
          list = new Set(live.map(o => flat(o)['&']));
        // (An object met here for the first time joins the end of this very walk.)
        for (const [o, n] of ids)
          if (list.has(n) || !was[n]) {
            const is = fields(o);
            was[n] ||= {};
            for (const k in is) {
              const text = JSON.stringify(is[k]);
              if (was[n][k] === text) continue;
              was[n][k] = text;
              (change[n] ||= {})[k] = is[k];
            }
          }
        return change;
      };
    return { root, whole: start, now, flat, count: () => whole.length };
  };
  // Draws the battle as it stands, dt seconds later. still: the camera is at rest, and it returns the picture, the
  // 3D alone and with what is drawn over it.
  window.photo = (dt, still) => {
    if (still) D3.look = null;
    D3.clock = performance.now() / 1000 - dt;
    d3Draw();
    if (!still) return;
    const both = document.createElement('canvas');
    both.width = 844;
    both.height = 390;
    const x = both.getContext('2d');
    x.drawImage(T3.ren.domElement, 0, 0, 844, 390);
    const bare = both.toDataURL();
    x.drawImage(byId('rcv'), 0, 0, 844, 390);
    return [bare, both.toDataURL(), T3.ren.info.render.calls, T3.ren.info.render.triangles];
  };
}

/** Saves the pictures ([name, bare, with everything, draws, triangles] of each) and the record. */
function keep(name, got, folder) {
  for (const [n, bare, both, calls, tris] of got.shots) {
    const put = (kind, url) =>
      fs.writeFileSync(
        path.join(folder, `${name}${n}-${kind}.png`),
        Buffer.from(url.split(',')[1], 'base64'),
      );
    put('bare', bare);
    put('now', both);
    console.log(`${name} ${n}: ${calls} draws, ${Math.round(tris / 1000)} thousand triangles`);
  }
  delete got.shots;
  const to = path.join(ROOT, `godot/assets/made/battle/${name}.json`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, JSON.stringify(got));
  console.log((fs.statSync(to).size / 1e6).toFixed(1) + ' MB', got.frames.length, 'moments');
}

/** Runs one of the scripts and stops, whatever happens. */
const run = main =>
  main()
    .then(() => lib.closeBrowser())
    .then(() => process.exit(0))
    .catch(e => {
      console.error(e);
      process.exit(1);
    });
module.exports = { fightPage, keep, run, writer };
