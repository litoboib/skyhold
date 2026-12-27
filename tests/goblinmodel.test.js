// The ordinary goblin's own model (assets/packs/goblin.glb): it takes the place of the body all
// goblins share, stands smaller than a champion, and steps, strikes and falls (js/ownmoves.js).
/* global gob, other, tick */
const { withPage, ok, eq } = require('./lib'),
  { party } = require('./party');

// (Each battle stands still from its first moment, R.speed = 0: while a slow machine loads the models,
// the goblins would fight on, and turn on someone the test has sent away.)
// (Seeded: which goblins live in the town is thrown anew each time, and one battle in thirty has no
// knight, or no powder goblin.)
module.exports = {
  'a goblin has its own model, a smaller one than a champion; the other kinds keep their body':
    () =>
      withPage(
        { init: () => (window.SKYHOLD_PACKS = { goblin: '/assets/packs/goblin.glb' }) },
        async page => {
          await page.evaluate(p => {
            eval(`(${p})(1, 1)`);
            startDungeon(1);
            R.speed = 0;
          }, String(party));
          await page.waitForFunction(() => D3 && D3.R === R && T3.rigs?.goblin);
          const r = await page.evaluate(() => {
            cancelAnimationFrame(R.raf);
            window.gob = R.gobs.find(g => g.k === 'goblin');
            window.other = R.gobs.find(g => g.k === 'goblin_archer');
            R.gobs = [gob, other];
            const [u] = R.units;
            Object.assign(gob, { x: u.x + 60, y: u.y - 40, aggro: true, spawnAt: 0 });
            Object.assign(other, { x: u.x - 60, y: u.y - 40, aggro: true, spawnAt: 0 });
            R.fog.vis.fill(1);
            // The battle's clock and the goblin's steps, by hand: dt seconds on, `by` level units along.
            window.tick = (n, by = 0) => {
              for (let i = 0; i < n; i++) {
                R.t += 0.05;
                gob.x += by;
                d3Pose(gob, D3.figs.get(gob), 0.05, 0.05);
              }
              const f = D3.figs.get(gob);
              f.g.updateMatrixWorld(true);
              const box = new THREE.Box3();
              f.g.traverse(m => {
                if (!m.isSkinnedMesh) return;
                m.computeBoundingBox();
                box.union(m.boundingBox.clone().applyMatrix4(m.matrixWorld));
              });
              return { clip: f.cur, tall: box.max.y - box.min.y };
            };
            d3Draw();
            const stand = tick(4),
              own = [gob, other].map(g => !!D3.figs.get(g).own),
              walk = tick(8, 1.5).clip,
              run = tick(12, 3.5).clip;
            Object.assign(gob, { lgAt: R.t, lgA: 0 });
            const hit = tick(4).clip,
              after = tick(12).clip;
            gob.dead = true;
            const falls = tick(30);
            return { stand, own, walk, run, hit, after, falls };
          });
          eq(r.own, [true, false], 'the goblin, the archer');
          ok(
            r.stand.tall > 0.8 && r.stand.tall < 1.05,
            `${r.stand.tall.toFixed(2)} tall (a champion: 1.15)`,
          );
          eq(
            [r.stand.clip, r.walk, r.run, r.hit, r.after],
            ['idle', 'walk', 'run', 'attack', 'idle'],
          );
          ok(
            r.falls.clip === 'death' && r.falls.tall < 0.5,
            `it lies flat: ${r.falls.tall.toFixed(2)}`,
          );
        },
      ),

  'the goblin archer has its own model with a bow: it holds it up as it aims down its line, and as it shoots':
    () =>
      withPage(
        {
          seed: 'goblins',
          init: () =>
            (window.SKYHOLD_PACKS = { 'goblin-archer': '/assets/packs/goblin-archer.glb' }),
        },
        async page => {
          await page.evaluate(p => {
            eval(`(${p})(1, 1)`);
            startDungeon(1);
            R.speed = 0;
          }, String(party));
          await page.waitForFunction(() => D3 && D3.R === R && T3.rigs?.['goblin-archer']);
          const r = await page.evaluate(() => {
            cancelAnimationFrame(R.raf);
            const g = R.gobs.find(o => o.k === 'goblin_archer'),
              [u] = R.units;
            R.gobs = [g];
            R.units = [u];
            Object.assign(u, { hp: 1e5, max: 1e5 });
            Object.assign(g, {
              x: u.x + 100,
              y: u.y - 60,
              aggro: true,
              spawnAt: 0,
              tgt: u,
              cd: 99,
            });
            R.fog.vis.fill(1);
            d3Draw();
            const f = D3.figs.get(g),
              hand = f.o.getObjectByName('mixamorigLeftHand'),
              pose = n => {
                for (let i = 0; i < n; i++) {
                  R.t += 0.05;
                  d3Pose(g, f, 0.05, 0.05);
                }
                return f.cur;
              },
              toward = Math.atan2(u.x - g.x, u.y - g.y),
              off = () => Math.abs(Math.atan2(Math.sin(f.yaw - toward), Math.cos(f.yaw - toward)));
            const bow = !!hand.getObjectByName('bow'),
              idle = pose(3);
            // Its line, by the rules themselves, and what they say as it lets go.
            g.aimAt = 0;
            monsterStep(g, [u], 0.05);
            const line = !!g.aim,
              aims = [pose(8), off() < 0.05];
            R.t = g.aim.end;
            monsterStep(g, [u], 0.05);
            const loosed = [!g.aim, pose(3)],
              after = pose(12);
            // An ordinary arrow (this one leads a camp: its first blow, warned of with a circle, is behind it).
            Object.assign(g, { cd: 0, aimAt: 1e9, warned: true });
            f.yaw = toward + 2;
            monsterStep(g, [u], 0.05);
            return { bow, idle, line, aims, loosed, after, shot: [pose(3), off() < 0.05] };
          });
          eq(r, {
            ...{
              bow: true,
              idle: 'idle',
              line: true,
              aims: ['shoot', true],
              loosed: [true, 'shoot'],
            },
            ...{ after: 'idle', shot: ['shoot', true] },
          });
        },
      ),

  'the powder goblin curls up under its own barrel on its circle; a weapon’s model takes the place of the made one when it comes':
    () =>
      withPage(
        {
          seed: 'goblins',
          init: () =>
            (window.SKYHOLD_PACKS = Object.fromEntries(
              ['goblin', 'goblin-knight', 'goblin-powder', 'goblin-dagger', 'goblin-shield'].map(
                k => [k, `/assets/packs/${k}.glb`],
              ),
            )),
        },
        async page => {
          await page.evaluate(p => {
            eval(`(${p})(1, 1)`);
            startDungeon(1);
            R.speed = 0;
          }, String(party));
          await page.waitForFunction(
            () =>
              D3 &&
              D3.R === R &&
              ['goblin', 'goblin-knight', 'goblin-powder', 'goblin-dagger', 'goblin-shield'].every(
                k => T3.rigs?.[k],
              ),
          );
          const r = await page.evaluate(() => {
            cancelAnimationFrame(R.raf);
            const [u] = R.units,
              late = {},
              [gob, knight, powder] = ['goblin', 'goblin_knight', 'powder_goblin'].map((k, i) =>
                Object.assign(
                  R.gobs.find(o => o.k === k),
                  { x: u.x - 70 + i * 70, y: u.y - 60, aggro: true, spawnAt: 0, tgt: u },
                ),
              ),
              pose = g => {
                const f = D3.figs.get(g);
                for (let i = 0; i < 4; i++) {
                  R.t += 0.05;
                  d3Pose(g, f, 0.05, 0.05);
                }
                return f.cur;
              },
              // How many of what it holds or stands behind wear a picture, as a model does.
              drawn = o => {
                let n = 0;
                o?.traverse(m => m.isMesh && m.material.map && n++);
                return n;
              },
              dagger = () => D3.figs.get(gob).o.getObjectByName('dagger');
            R.gobs = [gob, knight, powder];
            R.fog.vis.fill(1);
            // The weapons come after those who carry them.
            for (const k of ['goblin-dagger', 'goblin-shield']) {
              late[k] = T3.rigs[k];
              delete T3.rigs[k];
            }
            D3.figs.forEach(
              (f, g) => R.gobs.includes(g) && (f.g.removeFromParent(), D3.figs.delete(g)),
            );
            d3Draw();
            R.gobs.forEach(pose);
            const made = [!!dagger(), drawn(dagger()), drawn(D3.figs.get(knight).shield)];
            Object.assign(T3.rigs, late);
            R.gobs.forEach(pose);
            const own = [drawn(dagger()), drawn(D3.figs.get(knight).shield)],
              one = [];
            D3.figs.get(gob).o.traverse(o => o.name === 'dagger' && one.push(o));
            powder.fuse = { stop: R.t };
            powder.windup = { x: powder.x, y: powder.y, radius: 42, from: R.t, end: R.t + 1.25 };
            const curls = pose(powder);
            return { made, own, one: one.length, curls };
          });
          eq(r, { made: [true, 0, 0], own: [1, 1], one: 1, curls: 'crouch' });
        },
      ),

  'the shaman, the knight and the warchief have their own models: chant, shield and sword, and each of his moves':
    () =>
      withPage(
        {
          seed: 'goblins',
          init: () =>
            (window.SKYHOLD_PACKS = Object.fromEntries(
              ['shaman', 'knight', 'warchief', 'bow'].map(k => [
                'goblin-' + k,
                `/assets/packs/goblin-${k}.glb`,
              ]),
            )),
        },
        async page => {
          await page.evaluate(p => {
            eval(`(${p})(1, 1)`);
            startDungeon(1);
            R.speed = 0;
          }, String(party));
          await page.waitForFunction(
            () =>
              D3 &&
              D3.R === R &&
              ['shaman', 'knight', 'warchief', 'bow'].every(k => T3.rigs?.['goblin-' + k]),
          );
          const r = await page.evaluate(() => {
            cancelAnimationFrame(R.raf);
            const [u] = R.units,
              [shaman, knight, chief] = ['shaman', 'knight', 'warchief'].map((k, i) => {
                const g = R.gobs.find(o => o.k === 'goblin_' + k);
                Object.assign(g, { x: u.x - 70 + i * 70, y: u.y - 60, aggro: true, spawnAt: 0 });
                return Object.assign(g, { tgt: u, cd: 99, dead: false });
              });
            R.gobs = [shaman, knight, chief];
            R.fog.vis.fill(1);
            d3Draw();
            const pose = (g, n = 1) => {
                const f = D3.figs.get(g);
                for (let i = 0; i < n; i++) {
                  R.t += 0.05;
                  d3Pose(g, f, 0.05, 0.05);
                }
                return f.cur;
              },
              has = (g, id) => {
                const all = [];
                D3.figs.get(g).o.traverse(o => o.name === id && all.push(o.visible));
                return all;
              },
              soon = more => ({
                from: R.t,
                end: R.t + 1.5,
                x: chief.x,
                y: chief.y,
                radius: 40,
                ...more,
              }),
              out = { own: R.gobs.map(g => !!D3.figs.get(g).own) };
            out.stand = R.gobs.map(g => pose(g, 3));
            shaman.cast = { from: R.t, end: R.t + 3 };
            out.chant = pose(shaman, 5);
            shaman.cast = null;
            out.knight = [!!D3.figs.get(knight).shield, has(knight, 'sword')];
            {
              const f = D3.figs.get(knight),
                at = o => o.getWorldPosition(new THREE.Vector3());
              pose(knight, 2);
              f.g.updateMatrixWorld(true);
              out.held =
                at(f.shield).distanceTo(at(f.o.getObjectByName('mixamorigLeftHand'))) < 0.2;
            }
            Object.assign(knight, { lgAt: R.t, lgA: 0 });
            out.strikes = pose(knight, 3);
            out.cleaver = has(chief, 'cleaver');
            chief.windup = soon({ y: chief.y + 20 });
            out.chop = pose(chief, 5);
            chief.windup = soon({ half: 0 });
            out.sweep = pose(chief, 5);
            chief.windup = null;
            R.t = D3.figs.get(chief).blowEnd + 0.1;
            out.through = pose(chief);
            out.after = pose(chief, 20);
            chief.cast = { from: R.t, end: R.t + 3, horn: true };
            out.horn = [pose(chief, 5), has(chief, 'cleaver'), has(chief, 'horn')];
            chief.cast = null;
            out.down = [pose(chief, 5), has(chief, 'horn')];
            return out;
          });
          eq(r, {
            ...{ own: [true, true, true], stand: ['idle', 'idle', 'idle'], chant: 'chant' },
            ...{ knight: [true, [true]], held: true, strikes: 'attack' },
            ...{ cleaver: [false, true], chop: 'attack', sweep: 'sweep' },
            ...{ through: 'sweep', after: 'idle' },
            ...{ horn: ['horn', [true, false], [true]], down: ['idle', [false]] },
          });
        },
      ),
};
