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
  'stick and button held: a cut, the shield and one from over the head, each with a step the way of the stick':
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
          // Five swings are some 90 frames, for no frame moves a battle on more than a twentieth of a
          // second; GitHub's machines paint the goblin town less than twice a second. This case never
          // looks at the picture: all goes on as ever, every figure is posed, and only the painting is
          // left out.
          await page.evaluate(() => {
            T3.ren.render = (scene, cam) => {
              scene.updateMatrixWorld();
              cam.updateMatrixWorld();
            };
          });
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
            ['right', 'shield', 'over', 'right'],
            size + ': one after another',
          );
          eq(
            seen.map(s => s.cut),
            ['right', 'shield', 'over', 'right'],
            size + ': and so on the figure',
          );
          // (The first look may come a little into the step.)
          ok(
            seen.every(s => s.to <= s.y && s.y - s.to <= 10.1) && seen.some(s => s.y - s.to > 4),
            size + ': north, a short step each: ' + JSON.stringify(seen),
          );
        });
    },

  'three moves in one: a cut, the shield out in front, the sword down; each goes on from the last':
    () =>
      withPage({ seed: 'cuts', viewport: { width: 844, height: 390 }, touch: true }, async page => {
        await newGame(page, 4);
        await page.evaluate(field);
        await page.waitForFunction(() => D3 && D3.R === R && D3.figs.get(T));
        const r = await page.evaluate(() => {
          cancelAnimationFrame(R.raf);
          R.speed = 0;
          const f = D3.figs.get(T),
            bone = re => {
              let b = null;
              f.g.traverse(o => (b ||= re.test(o.name) ? o : null));
              if (!b) throw new Error('no bone ' + re);
              return b;
            },
            hands = [bone(/hand_r$|RightHand$/i), bone(/hand_l$|LeftHand$/i)],
            // One swing after another at their usual pace, as [left, high, ahead] of each hand.
            play = cuts => {
              for (let i = 0; i < 40; i++) {
                R.t += 0.05;
                d3Pose(T, f, 0.05, 0.05);
              }
              const out = {};
              for (const k of cuts) {
                // (They face the blow already, towards the viewer: their left is the picture's right.)
                if (k === cuts[0]) f.yaw = f.o.rotation.y = 0;
                fxLunge(T, { x: T.x, y: T.y + 30 }, k);
                out[k] = [];
                for (let i = 0; i < 22; i++) {
                  d3Pose(T, f, 0.05, 0.05);
                  f.g.updateMatrixWorld(true);
                  const [r, l] = hands.map(h => {
                    const p = h.getWorldPosition(new THREE.Vector3()).sub(f.g.position);
                    return [p.x, p.y, p.z].map(n => +n.toFixed(3));
                  });
                  out[k].push({ r, l, turn: f.g.rotation.y, lean: f.g.rotation.x });
                  R.t += 0.05;
                }
              }
              return out;
            },
            combo = play(['right', 'shield', 'over']),
            bare = play(['right', 'left', 'over']);
          // Left alone they stand as ever, every bone back with the clip.
          for (let i = 0; i < 60; i++) {
            R.t += 0.05;
            d3Pose(T, f, 0.05, 0.05);
          }
          return { combo, bare, rest: [f.cur, f.body, f.armWas, f.g.rotation.y, f.g.rotation.x] };
        });
        const { right, shield, over } = r.combo,
          max = l => Math.max(...l),
          say = l => JSON.stringify(l.slice(0, 7));
        ok(right[4].turn - right[0].turn > 0.6, 'the cut: the body turns into it ' + say(right));
        ok(shield[4].l[2] > 0.3, 'the shield out in front: ' + say(shield));
        ok(shield[4].l[2] - shield[0].l[2] > 0.3, 'from behind: ' + say(shield));
        ok(shield[4].l[2] > shield[4].r[2] + 0.2, 'the sword drawn back: ' + say(shield));
        ok(max(over.slice(0, 4).map(p => p.r[1])) - over[5].r[1] > 0.12, 'down: ' + say(over));
        ok(max(over.map(p => p.lean)) > max(right.map(p => p.lean)) + 0.15, 'the finish: ' + say(over)); // prettier-ignore
        // Each starts as the one before it was left.
        for (const [a, b] of [
          [right, shield],
          [shield, over],
        ])
          ok(
            Math.abs(b[0].turn - a[21].turn) < 0.15,
            'on from there: ' + a[21].turn + ', ' + b[0].turn,
          );
        ok(r.bare.left[4].turn - r.bare.left[0].turn < -0.6, 'no shield: back from the left');
        eq(r.rest, ['idle', null, null, 0, 0], 'and then they stand');
      }),
};
