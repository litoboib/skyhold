// Picture checks: key screens are photographed and compared with the saved pictures in
// tests/pictures/. A big change (a missing building, a black screen, a broken layout) fails; small
// ones (a rain streak, a pixel of text) do not. After a change you meant to make, save new
// pictures with `npm run pictures` and look at them before committing.
// A failing check saves the new picture next to the old one as <name>.new.png (not committed).
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, ok } = require('./lib');

const DIR = path.join(__dirname, 'pictures'),
  UPDATE = !!process.env.UPDATE_PICTURES,
  // The picture is cut into 10 × 10 pixel cells. A cell has changed when its average colour moved
  // by more than CELL (0-255); the check fails when more than SHARE of the cells changed. Runs
  // are steady (fixed clock and weather, repeating randomness), so even small changes count.
  // The pictures were taken on one machine; another (GitHub's, where CI is set) draws text,
  // emoji and 3D edges a little differently, so there only a broken screen fails.
  CELL = 20,
  SHARE = process.env.CI ? 0.1 : 0.002;

// Compares two PNGs in the browser (no image library needed): the share of cells that changed.
async function changed(page, a, b) {
  return page.evaluate(
    async ([a, b, CELL]) => {
      const load = src =>
        new Promise((ok, no) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = no;
          i.src = 'data:image/png;base64,' + src;
        });
      const [A, B] = await Promise.all([load(a), load(b)]);
      if (A.width !== B.width || A.height !== B.height) return { share: 1, map: 'sizes differ' };
      const w = Math.ceil(A.width / 10),
        h = Math.ceil(A.height / 10),
        px = img => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const g = c.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, w, h);
          return g.getImageData(0, 0, w, h).data;
        },
        pa = px(A),
        pb = px(B);
      let n = 0;
      const hit = [];
      for (let i = 0; i < pa.length; i += 4) {
        const d =
          (Math.abs(pa[i] - pb[i]) +
            Math.abs(pa[i + 1] - pb[i + 1]) +
            Math.abs(pa[i + 2] - pb[i + 2])) /
          3;
        if (d > CELL) {
          n++;
          hit[i / 4] = 1;
        }
      }
      // Where it changed: one character per 2 × 2 cells (20 × 20 pixels), # where any changed.
      const at = (x, y) => x < w && y < h && hit[y * w + x];
      let map = '';
      for (let y = 0; y < h; y += 2) {
        let row = '';
        for (let x = 0; x < w; x += 2)
          row += at(x, y) || at(x + 1, y) || at(x, y + 1) || at(x + 1, y + 1) ? '#' : '.';
        map += row + '\n';
      }
      return { share: n / (w * h), map };
    },
    [a.toString('base64'), b.toString('base64'), CELL],
  );
}

// Takes the picture and checks it against the saved one (or saves it, with UPDATE_PICTURES).
async function check(page, name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  // Page animations (the floating island and so on) stop for the shot, so timing cannot move them.
  const shot = await page.screenshot({ animations: 'disabled' }),
    file = path.join(DIR, name + '.png'),
    fresh = path.join(DIR, name + '.new.png');
  if (UPDATE || !fs.existsSync(file)) {
    fs.writeFileSync(file, shot);
    if (fs.existsSync(fresh)) fs.unlinkSync(fresh);
    return;
  }
  const { share, map } = await changed(page, fs.readFileSync(file), shot);
  if (process.env.PICTURES_SHOW) console.log(`      ${name}: ${(share * 100).toFixed(2)}%`);
  if (share > SHARE || process.env.PICTURES_SHOW) fs.writeFileSync(fresh, shot);
  else if (fs.existsSync(fresh)) fs.unlinkSync(fresh);
  ok(
    share <= SHARE,
    `${name}: ${(share * 100).toFixed(1)}% of the picture changed (see tests/pictures/${name}.new.png)` +
      '\n' +
      map,
  );
}

// Waits until a camera that eases after you has stopped: at() gives its position, which must
// stay (almost) the same for 5 frames in a row.
const camStill = (page, at) =>
  page.waitForFunction(
    at =>
      new Promise(done => {
        const pos = () => eval(at)();
        let n = 0,
          last = pos();
        const step = () => {
          const now = pos();
          n = now.every((v, i) => Math.abs(v - last[i]) < 1e-4) ? n + 1 : 0;
          last = now;
          if (n >= 5) done(true);
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    at.toString(),
    { timeout: 30000 },
  );
const sqCam = () => (SQ.look ? [SQ.look.x, SQ.look.z] : [0, 0]);
// Stonebridge, the town in 3D, built and still: your champion stands where they start, or in
// front of a place (its key), and the camera has caught up.
async function inTown(page, key) {
  await page.waitForFunction(() => SQ.open && SQ.scene && SQ.fig, null, { timeout: 60000 });
  await page.evaluate(key => {
    const p = key === null ? null : SBP.list.find(p => p.q && p.q.key === key);
    [SQ.x, SQ.z] = p ? p.door : [0, 11];
    SQ.path = [];
    SQ.yaw = Math.PI;
    // The camera straight there (it would glide after them over many frames).
    SQ.look.set(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
  }, key);
  await camStill(page, sqCam);
  await page.waitForTimeout(1500);
}

// Models kept as separate files (assets/packs) are switched off, so the game run from source and
// the single file (which has none) take the same pictures; tests/packs.test.js checks those.
const shoot = (name, go) => () =>
  withPage(
    {
      calm: true,
      seed: 'pictures',
      // A phone held sideways (the game is played sideways only).
      viewport: { width: 844, height: 390 },
      init: () => (window.SKYHOLD_PACKS = {}),
    },
    async page => {
      // The game's fonts first, so text drawn on canvases uses them too.
      await page.evaluate(() =>
        Promise.all(
          ['16px "Nunito Sans"', '700 16px "Nunito Sans"', '16px MedievalSharp'].map(f =>
            document.fonts.load(f),
          ),
        ),
      );
      await go(page);
      await check(page, name);
    },
  );

module.exports = {
  'start screen': shoot('start', async () => {}),
  settings: shoot('settings', async page => {
    await page.click('#lset');
    // The built file names its commit and date here, which change: the picture shows 'dev'.
    await page.evaluate(() => (document.getElementById('sver').textContent = 'Version dev'));
  }),
  'town in 3D': shoot('town-3d', async page => {
    await newGame(page);
    await page.evaluate(() => {
      S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
      S.plots[7] = { k: 'tower', l: 1, hp: 140, w: [] };
      SET.town = 'walk';
      save();
      draw();
    });
    await inTown(page, null);
  }),
  'town buildings in 3D': shoot('town-buildings', async page => {
    await newGame(page);
    await page.evaluate(() => {
      S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
      S.plots[7] = { k: 'tower', l: 1, hp: 140, w: [] };
      SET.town = 'walk';
      save();
      draw();
    });
    // In front of the Magic Tower, on the lot by the Tavern.
    await inTown(page, 7);
  }),
  'town map': shoot('town-map', async page => {
    await newGame(page);
    await page.evaluate(() => {
      S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [] };
      SET.town = 'map';
      SET.anim = false; // the champions strolling on the island stay put
      save();
      draw();
    });
  }),
  'champion gear': shoot('gear', async page => {
    await newGame(page);
    await page.evaluate(() => {
      UI.tab = 'units';
      UI.usel = 0;
      UI.ugrid = false;
      UI.utab = 'gear';
      SET.anim = false; // the champion's figure stands still
      draw();
    });
    await page.waitForSelector('.cfig canvas', { timeout: 30000 });
    // The figure drawn (a busy page can take a while after its canvas is placed).
    await page.waitForFunction(() => FIG_SHOWN.n >= 2, null, { timeout: 30000 });
    await page.waitForTimeout(300);
  }),
  'dungeon in 3D': shoot('dungeon-3d', async page => {
    await newGame(page);
    await page.evaluate(() => {
      UI.busy = false;
      startDungeon(1);
      R.speed = 0;
    });
    await page.waitForFunction(() => D3 && D3.R === R && T3.ready, null, { timeout: 30000 });
    // The party fills in one portrait per frame after the map opens.
    await page.waitForFunction(() => document.querySelectorAll('#rparty .pfc').length === 3);
  }),
  'room in 3D': shoot('room-3d', async page => {
    await newGame(page);
    await page.evaluate(() => {
      S.plots[0] = { k: 'smithy', l: 2, hp: 140, w: [S.champs[1].name] };
      save();
      // Where people stand in the room is a visual roll, and three.js rolls too, for every object
      // the town outside it is made of: the same rolls from here, whatever the town has.
      let n = 7;
      Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      enterRoom(0);
    });
    await page.waitForFunction(() => I3 && T3 && T3.ready, null, { timeout: 30000 });
    // the picture waits until you have walked in and the camera has caught up with you
    await page.waitForFunction(() => IN && IN.you && !IN.you.path.length, null, { timeout: 30000 });
    // Less motion asked for: glows that pulse with time hold still, so the shot cannot catch them
    // at another moment.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // the camera eases after you: wait until it has stopped
    await camStill(page, () => (I3 && I3.look ? [I3.look.x, I3.look.z, I3.look.d] : [0, 0, 0]));
    await page.waitForTimeout(500);
  }),
};
