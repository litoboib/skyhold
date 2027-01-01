// A tank's three swings on a sideways phone, in 3D: one thumb on the stick, one on the attack button.
// Each is a move of its own on the figure, and on the move each takes them a short step. (The rules:
// tests/rules/tankswings.test.js.)
/* global T */ // (the case makes it, inside the game)
const { withPage, newGame, eq, ok } = require('./lib');

const field = () => {
  UI.busy = false;
  S.heroAsked = true;
  fight(1);
  const m = R.map;
  m.grid.fill(1);
  m.dcell.fill(-1);
  m.doors = [];
  R.gobs = R.gobs.slice(0, 1);
  Object.assign(R.gobs[0], { x: 60, y: 60, spd: 0, atk: 0, aggro: false, boss: false });
  const T = R.units.find(u => u.beh === 'tank');
  Object.assign(globalThis, { T, cuts: [] });
  R.units.forEach(u => u !== T && Object.assign(u, { dead: true, hp: 0, x: 100, y: 100 }));
  Object.assign(T, { x: m.w / 2, y: m.h / 2, face: 0, cd: 0, readyStep: 0 });
  R.speed = 1;
  raidSelect(T);
  on('fx', (k, u, at, cut) => k === 'lunge' && u === T && globalThis.cuts.push([cut, !!R.dest]));
  raidHud(true);
};

module.exports = {
  'stick and button held: right, left and over the head, each with a step the way of the stick':
    async () => {
      for (const [width, height] of [
        [640, 360],
        [844, 390],
      ])
        await withPage({ seed: 'cuts', viewport: { width, height }, touch: true }, async page => {
          const size = width + 'x' + height;
          await newGame(page, 4);
          await page.evaluate(field);
          await page.waitForFunction(() => D3 && D3.R === R && D3.figs.get(T));
          const input = await page.context().newCDPSession(page),
            touch = (type, ...touchPoints) =>
              input.send('Input.dispatchTouchEvent', { type, touchPoints }),
            at = async (q, id) => {
              await page.waitForSelector(q, { state: 'attached' });
              const r = await page.evaluate(q => {
                const b = document.querySelector(q).getBoundingClientRect();
                return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
              }, q);
              return { ...r, id };
            };
          const big = await at('#rwheel .rwb.big', 0),
            thumb = await at('#raid .stick-home', 1),
            up = { ...thumb, y: thumb.y - 40 };
          await touch('touchStart', thumb);
          await touch('touchMove', up);
          await page.waitForFunction(() => !!R.dest);
          // (Every step of theirs while their feet are planted for a swing, and how the figure looks.)
          await page.evaluate(() => {
            const seen = (globalThis.seen = []);
            let last = null;
            const look = () => {
              const f = D3.figs.get(T);
              if (T.step && R.t < T.stand) {
                if (last !== T.step) seen.push({ y: T.y, cut: f.cut });
                last = T.step;
                Object.assign(seen[seen.length - 1], { to: T.y, cut: f.cut });
              }
              requestAnimationFrame(look);
            };
            look();
          });
          await touch('touchStart', up, big);
          await page.waitForFunction(() => globalThis.cuts.length >= 5);
          await touch('touchEnd', big);
          await touch('touchEnd', up);
          const { cuts, seen } = await page.evaluate(() => ({
            cuts: globalThis.cuts.slice(0, 4),
            seen: globalThis.seen.slice(0, 4),
          }));
          eq(
            cuts.map(c => c[0]),
            ['right', 'left', 'over', 'right'],
            size + ': one after another',
          );
          eq(
            seen.map(s => s.cut),
            ['right', 'left', 'over', 'right'],
            size + ': and so on the figure',
          );
          // (The first look may come a little into the step.)
          ok(
            seen.every(s => s.to <= s.y && s.y - s.to <= 10.1) && seen.some(s => s.y - s.to > 4),
            size + ': north, a short step each: ' + JSON.stringify(seen),
          );
        });
    },

  'the three are three different moves: the sword hand goes left, goes right, comes down': () =>
    withPage({ seed: 'cuts', viewport: { width: 844, height: 390 }, touch: true }, async page => {
      await newGame(page, 4);
      await page.evaluate(field);
      await page.waitForFunction(() => D3 && D3.R === R && D3.figs.get(T));
      const r = await page.evaluate(() => {
        cancelAnimationFrame(R.raf);
        const f = D3.figs.get(T),
          out = {};
        let hand = null;
        f.g.traverse(o => (hand ||= /hand_r$|RightHand$/i.test(o.name) ? o : null));
        if (!hand) throw new Error('no right hand');
        // Towards the viewer: their left is the right of the picture.
        for (const { k } of TANK_SWINGS.swings) {
          for (let i = 0; i < 30; i++) {
            R.t += 0.05;
            d3Pose(T, f, 0.05, 0.05);
          }
          // (They face the blow already, and do not turn to it meanwhile.)
          f.yaw = f.o.rotation.y = 0;
          fxLunge(T, { x: T.x, y: T.y + 30 }, k);
          const way = [];
          for (let i = 0; i < 12; i++) {
            d3Pose(T, f, 0.05, 0.05);
            f.g.updateMatrixWorld(true);
            const p = hand.getWorldPosition(new THREE.Vector3());
            way.push([p.x - f.g.position.x, p.y, f.g.rotation.x]);
            R.t += 0.05;
          }
          out[k] = way;
        }
        return out;
      });
      const side = (k, from, to) => r[k].slice(from, to).map(p => p[0]),
        rightCut = Math.max(...side('right', 2, 5)) - Math.min(...side('right', 0, 3)),
        leftCut = Math.min(...side('left', 2, 5)) - Math.max(...side('left', 0, 3));
      ok(rightCut > 0.3, 'from their right: ' + r.right.slice(0, 6));
      ok(leftCut < -0.3, 'from their left: ' + r.left.slice(0, 6));
      ok(side('left', 0, 12).indexOf(Math.max(...side('left', 0, 12))) < 3, 'it starts there');
      const over = r.over.map(p => p[1]),
        lean = r.over.map(p => p[2]);
      ok(Math.max(...over.slice(0, 3)) - over[4] > 0.12, 'down from over the head: ' + over);
      ok(Math.min(...lean) < -0.1 && Math.max(...lean) > 0.3, 'back, then the whole body: ' + lean);
      for (const k of ['right', 'left'])
        ok(Math.max(...r[k].map(p => p[2])) < 0.2, k + ': the third is the heavy one');
    }),
};
