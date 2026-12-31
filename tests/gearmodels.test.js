// Gear with a 3D model of its own (js/gearmodels.js): in a champion's hands wherever they are drawn,
// and large in the inventory, where a finger turns it. The usual piece stands in until it has come.
/* global piece, slotOf, wearing, ownOn, usualPieces */
const { withPage, newGame, wait3d, ok, eq } = require('./lib'),
  { party } = require('./party');

const FIVE = {
    goblin_dagger: 'goblin-dagger',
    goblin_sword: 'goblin-sword',
    goblin_bow: 'goblin-bow',
    goblin_shield: 'goblin-shield',
    chief_cleaver: 'goblin-cleaver',
  },
  files = (...names) =>
    `window.SKYHOLD_PACKS = ${JSON.stringify(Object.fromEntries(names.map(n => [n, `/assets/packs/${n}.glb`])))}`,
  SIDEWAYS = { width: 640, height: 360 };
// In the page: a piece of gear; a champion with nothing on but it; the gear on a figure that has a
// model of its own, as [its kind, the bone it hangs on].
const helpers = () => {
  window.piece = b => ({ ...newItem(3), b, k: BASES[b].k, n: BASES[b].n, g: 'rare' });
  window.slotOf = b =>
    ({ shield: 'off', head: 'head', shoulder: 'shoulder', necklace: 'necklace' })[BASES[b].k] ||
    'main';
  window.wearing = (who, b) => ({
    ...{ name: 'Bram', star: 1, tier: 1, lv: 1, inv: [], ...who },
    eq: b ? { [slotOf(b)]: piece(b) } : {},
  });
  window.ownOn = root => {
    const out = [];
    root.traverse(x => {
      if (!x.name.startsWith('gear:')) return;
      let maps = 0;
      x.traverse(y => y.isMesh && y.material.map && maps++);
      if (maps) out.push([x.name.slice(5), x.parent.name]);
    });
    return out;
  };
  window.usualPieces = root => {
    let n = 0;
    root.traverse(x => x.userData.held && !x.name.startsWith('gear:') && n++);
    return n;
  };
};
// The inventory, open on the first champion with these pieces in their bag, once the 3D art is here.
const bag = async (page, ...pieces) => {
  await newGame(page, 1);
  await page.evaluate(() => {
    SET.town = 'map';
    t3Ensure();
  });
  await wait3d(page);
  await page.evaluate(helpers);
  await page.evaluate(pieces => {
    const [c] = allC();
    ensureInv(c);
    pieces.forEach((b, i) => (c.inv[i] = piece(b)));
    Object.assign(UI, { view: 'game', tab: 'inv', usel: 0, dbag: 'bag' });
    draw();
  }, pieces);
};
const hasRigs = (page, ...names) =>
  page.waitForFunction(names => names.every(n => T3.rigs?.[n]), names);

module.exports = {
  'each weapon and the shield won from goblins is its own model in the hand, on the usual body and on a tank’s':
    () =>
      withPage({ init: files('tank-meshy', ...Object.values(FIVE)) }, async page => {
        await newGame(page, 1);
        await page.evaluate(() => t3Ensure());
        await wait3d(page);
        await hasRigs(page, 'tank-meshy', ...Object.values(FIVE));
        await page.evaluate(helpers);
        const r = await page.evaluate(kinds => {
          const out = {};
          for (const [body, who] of [
            ['usual', { role: 'damage', cls: 'Assassin' }],
            ['tank', { role: 'tank' }],
          ])
            for (const b of [...kinds, '']) {
              const f = t3Man({ c: wearing(who, b), x: 0, y: 0 });
              out[body + ' ' + b] = [!!f.own, ownOn(f.g), usualPieces(f.g)];
              f.g.removeFromParent();
              t3Free(f.g);
            }
          return out;
        }, Object.keys(FIVE));
        const want = {};
        for (const [body, right, left] of [
          ['usual', 'hand_r', 'hand_l'],
          ['tank', 'mixamorigRightHand', 'mixamorigLeftHand'],
        ]) {
          for (const b in FIVE)
            want[`${body} ${b}`] = [
              body === 'tank',
              [[b, /bow|shield/.test(b) ? left : right]],
              0, // (and no usual piece beside it)
            ];
          want[body + ' '] = [body === 'tank', [], 0];
        }
        eq(r, want, 'what they hold');
      }),

  'without its model every kind won from goblins still shows as a usual piece': () =>
    withPage({ init: files() }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => t3Ensure());
      await wait3d(page);
      await page.evaluate(helpers);
      const r = await page.evaluate(() => {
        // How much there is of a figure: its points, all together.
        const points = b => {
          const f = t3Man({ c: wearing({ role: 'damage', cls: 'Assassin' }, b), x: 0, y: 0 });
          let n = 0;
          f.g.traverse(x => x.isMesh && (n += x.geometry.attributes.position.count));
          const own = ownOn(f.g).length;
          f.g.removeFromParent();
          t3Free(f.g);
          return [n, own];
        };
        const [bare] = points(''),
          won = new Set(
            Object.values(MONSTER)
              .flatMap(m => m.loot || [])
              .flatMap(l => (l.set ? SETS[l.set].pieces : [l.b])),
          ),
          // (Legs, boots and belts have no usual piece: only a model of their own will show.)
          kinds = [...won].filter(b => !['pants', 'boots', 'belt'].includes(BASES[b].k));
        return {
          listed: kinds.filter(b => !GEAR3D[b]),
          count: kinds.length,
          bare: kinds.filter(b => points(b)[0] <= bare),
          own: kinds.filter(b => points(b)[1]),
        };
      });
      eq(r, { listed: [], count: 15, bare: [], own: [] }, 'kinds that show nothing');
    }),

  'put on in the inventory it is in their hand, and taken off it is gone': () =>
    withPage(
      {
        init: files('tank-meshy', 'goblin-sword'),
        viewport: SIDEWAYS,
        touch: true,
      },
      async page => {
        await bag(page, 'goblin_sword');
        await hasRigs(page, 'goblin-sword');
        const held = () => page.evaluate(() => ownOn(figNow().fig.g).map(x => x[0]));
        eq(await held(), [], 'before');
        await page.tap('#stashv [data-v="0"]');
        await page.tap('#stashv #eq');
        eq(await held(), ['goblin_sword'], 'worn');
        await page.tap('#stashv [data-q="main"]');
        eq(await held(), [], 'taken off');
      },
    ),

  'a model that comes late takes the usual piece’s place by itself, on the page and in a battle':
    () =>
      withPage({ init: files('goblin-sword', 'goblin-dagger'), viewport: SIDEWAYS }, async page => {
        /** @type {Record<string, () => void>} */
        const go = {};
        for (const n of ['goblin-sword', 'goblin-dagger']) {
          const wait = new Promise(r => (go[n] = () => r()));
          await page.route(`**/${n}.glb`, async route => {
            await wait;
            await route.continue();
          });
        }
        await bag(page);
        await page.evaluate(() => {
          allC()[0].eq.main = piece('goblin_sword');
          allC()[0].eq.off = null; // (a tank’s shield is a usual piece too)
          draw();
        });
        const seen = () =>
          page.evaluate(() => [ownOn(figNow().fig.g).length, usualPieces(figNow().fig.g)]);
        const [own, usual] = await seen();
        ok(own === 0 && usual > 0, 'a usual sword at first: ' + [own, usual]);
        go['goblin-sword']();
        await page.waitForFunction(() => ownOn(figNow().fig.g).length === 1);
        eq(await seen(), [1, 0], 'its own once it is here');
        await page.evaluate(p => {
          eval(`(${p})(1, 1, [2])`);
          S.champs[0].eq = { main: piece('goblin_dagger') };
          startDungeon(1);
          R.speed = 0;
        }, String(party));
        await page.waitForFunction(() => D3 && D3.R === R && D3.figs.get(R.units[0]));
        eq(
          await page.evaluate(() => ownOn(D3.figs.get(R.units[0]).g)),
          [],
          'not yet in the battle',
        );
        go['goblin-dagger']();
        await page.waitForFunction(() => ownOn(D3.figs.get(R.units[0]).g).length === 1);
        // Changing what they wear there shows at once, and leaves one figure of them.
        const after = await page.evaluate(() => {
          const [u] = R.units,
            was = D3.figs.get(u);
          u.c.eq.main = piece('goblin_sword');
          d3Draw();
          const f = D3.figs.get(u);
          return [ownOn(f.g).map(x => x[0]), was.g.parent === null, f.g.parent === D3.scene];
        });
        eq(after, [['goblin_sword'], true, true], 'the other weapon');
      }),

  'a picked piece is shown large: its model turns under a finger, one without keeps its picture':
    () =>
      withPage(
        { init: files('tank-meshy', 'goblin-cleaver'), viewport: SIDEWAYS, touch: true },
        async page => {
          await bag(page, 'chief_cleaver', 'chief_helm');
          await hasRigs(page, 'goblin-cleaver');
          for (const [width, height] of [
            [640, 360],
            [844, 390],
            [840, 640],
          ]) {
            await page.setViewportSize({ width, height });
            await page.evaluate(() => {
              UI.isel = null;
              draw();
            });
            await page.tap('#stashv [data-v="0"]');
            const r = await page.evaluate(() => {
              const cv = document.querySelector('.dbig canvas').getBoundingClientRect(),
                eqb = document.querySelector('#stashv #eq').getBoundingClientRect(),
                { fig } = figNow();
              return {
                key: fig.key,
                inside: cv.top >= 0 && cv.bottom <= innerHeight && eqb.bottom <= innerHeight,
                large: cv.height / innerHeight > 0.6,
                picture: !!document.querySelector('.dbig .cfb'),
              };
            });
            eq(r, { key: 'item|chief_cleaver', inside: true, large: true, picture: false }, width);
          }
          // All of it is in the picture however far it is turned.
          const cut = await page.evaluate(async () => {
            const cv = document.querySelector('.dbig canvas'),
              flat = document.createElement('canvas'),
              g = flat.getContext('2d', { willReadFrequently: true });
            Object.assign(flat, { width: cv.width, height: cv.height });
            const { g: item } = figNow().fig,
              edges = [];
            for (let i = 0; i < 6; i++) {
              const n = FIG_SHOWN.n;
              item.children[0].rotation.y = i * 0.55;
              while (FIG_SHOWN.n < n + 2) await new Promise(r => requestAnimationFrame(r));
              g.clearRect(0, 0, flat.width, flat.height);
              g.drawImage(cv, 0, 0);
              const { data } = g.getImageData(0, 0, flat.width, flat.height),
                solid = (x, y) => data[(y * flat.width + x) * 4 + 3] > 40;
              let some = 0;
              for (let x = 0; x < flat.width; x++)
                edges.push(solid(x, 0), solid(x, flat.height - 1));
              for (let y = 0; y < flat.height; y++) {
                edges.push(solid(0, y), solid(flat.width - 1, y));
                for (let x = 0; x < flat.width; x += 4) some += +solid(x, y);
              }
              if (!some) edges.push(true);
            }
            return edges.filter(Boolean).length;
          });
          eq(cut, 0, 'cut off, or nothing drawn');
          const box = await (await page.$('.dbig canvas')).boundingBox(),
            yaw = () => page.evaluate(() => figNow().yaw),
            was = await yaw();
          await page.mouse.move(box.x + 40, box.y + 150);
          await page.mouse.down();
          await page.mouse.move(box.x + 140, box.y + 150, { steps: 4 });
          await page.mouse.up();
          ok(Math.abs((await yaw()) - was) > 1, 'it turned with the finger');
          // Closing it brings the champion back and frees what was made for it.
          await page.evaluate(() => {
            window.freed = 0;
            window.kept = 0;
            figNow().fig.g.traverse(x => {
              if (!x.isMesh) return;
              x.material.addEventListener('dispose', () => window.freed++);
              x.geometry.addEventListener('dispose', () => window.kept--);
              window.kept++;
            });
          });
          const meshes = await page.evaluate(() => window.kept);
          await page.tap('.dbig [data-big]');
          const shut = await page.evaluate(() => [
            window.freed,
            window.kept,
            figNow().fig.key.startsWith('item|'),
            !!document.querySelector('.dbig'),
            !!document.querySelector('.dfig canvas'),
          ]);
          // (The shape is the pack's own, which others use.)
          eq(shut, [meshes, meshes, false, false, true], 'after closing it');
          await page.tap('#stashv [data-v="1"]');
          const helm = await page.evaluate(() => [
            document.querySelector('.dbig .cfb img').getBoundingClientRect().height > 200,
            !!document.querySelector('.dbig canvas'),
          ]);
          eq(helm, [true, false], 'a drawn picture, large');
          // Leaving the page with a piece open frees it too.
          await page.tap('#stashv [data-v="0"]');
          await page.evaluate(() => {
            UI.view = 'lobby';
            draw();
          });
          await page.waitForFunction(() => !figNow().fig && !figNow().live);
        },
      ),

  'in the pack on a trip a found piece is shown large, and put on it is in their hand out there':
    () =>
      withPage(
        {
          seed: 'pack',
          init: files('tank-meshy', 'goblin-sword'),
          viewport: SIDEWAYS,
          touch: true,
        },
        async page => {
          await newGame(page, 0);
          await page.evaluate(() => t3Ensure());
          await wait3d(page);
          await page.evaluate(helpers);
          await page.evaluate(() => {
            S.res.food = 50;
            fight(1, {});
            R.speed = 0;
            R.gobs = [];
            R.mist.gear.push(piece('goblin_sword'));
          });
          await page.waitForFunction(() => D3 && D3.R === R && D3.figs.get(R.units[0]));
          await hasRigs(page, 'goblin-sword');
          await page.evaluate(() => {
            raidHud(true);
            byId('rpack').click();
          });
          await page.tap('[data-ptab="found"]');
          await page.tap('[data-pi="0"]');
          const seen = () =>
            page.evaluate(() => [
              figNow().fig.key.split('|')[0] === 'item',
              !!document.querySelector('#rrecipes .dbig canvas'),
            ]);
          eq(await seen(), [true, true], 'the sword, large');
          await page.tap('#rrecipes [data-big]');
          eq(await seen(), [false, false], 'the champion again');
          await page.tap('[data-pi="0"]');
          await page.tap('[data-pdo="wear"]');
          eq(
            await page.evaluate(() => ownOn(figNow().fig.g).length),
            1,
            'on their figure in the pack',
          );
          await page.tap('#rpackx');
          await page.waitForFunction(() => ownOn(D3.figs.get(R.units[0]).g).length === 1);
        },
      ),

  'every usual body has its arms whole, from the sleeve to the hand': () =>
    withPage({ init: files() }, async page => {
      await newGame(page, 1);
      await page.evaluate(() => t3Ensure());
      await wait3d(page);
      // Along each forearm, in ten parts from elbow to wrist, there is something to see in each.
      const gaps = await page.evaluate(() => {
        const out = [];
        for (const body of ['q-male-peasant', 'q-female-peasant'])
          for (const side of ['l', 'r']) {
            const o = T3.chars[body],
              seen = new Set();
            o.traverse(x => {
              if (!x.isSkinnedMesh) return;
              const { bones, boneInverses } = x.skeleton,
                home = name =>
                  new THREE.Vector3().setFromMatrixPosition(
                    boneInverses[bones.findIndex(b => b.name === name + side)].clone().invert(),
                  ),
                a = home('lowerarm_'),
                d = home('hand_').sub(a),
                ps = x.geometry.attributes.position,
                ix = x.geometry.index,
                at = i =>
                  new THREE.Vector3()
                    .fromBufferAttribute(ps, ix.getX(i))
                    .applyMatrix4(x.bindMatrix)
                    .sub(a);
              for (let i = 0; i < ix.count; i += 3) {
                const t = [at(i), at(i + 1), at(i + 2)].map(v => [
                  v.dot(d) / d.lengthSq(),
                  v.length() / d.length(),
                ]);
                if (t.some(([, far]) => far > 1.3)) continue;
                const lo = Math.min(...t.map(v => v[0])),
                  hi = Math.max(...t.map(v => v[0]));
                for (let k = 0; k < 10; k++)
                  if (lo <= (k + 0.5) / 10 && hi >= (k + 0.5) / 10) seen.add(k);
              }
            });
            if (seen.size < 10) out.push(`${body} ${side}: ${[...seen].sort()}`);
          }
        return out;
      });
      eq(gaps, [], 'gaps in an arm');
    }),
};
