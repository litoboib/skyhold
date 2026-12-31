// Battles on their screen: the camera, the party's bars and badges, the buttons and the aiming.
// The fighting itself is checked in tests/rules/battle.test.js.
const { withPage, newGame, camStill, restThumb, ok, eq, noErrors } = require('./lib'),
  { party, runOut } = require('./party');

// The battle's 3D camera has come to rest (the battle paused first).
const lookStill = page => camStill(page, () => (D3?.look ? [D3.look.x, D3.look.z] : null));

module.exports = {
  'the big attack button shows the weapon in the leader’s hand, also after another is put on; the Guardian’s is painted':
    () =>
      withPage(
        { viewport: { width: 640, height: 360 }, touch: true, seed: 'weapon' },
        async page => {
          await newGame(page);
          const shown = b =>
            page.evaluate(b => {
              if (!R) {
                SET.t3d = false;
                startDungeon(1);
                R.speed = 0;
                // (The Guardian's button has a painted picture of its own, below.)
                R.lead = R.units.find(u => u.c.role !== 'tank');
              }
              const m = R.lead.c.eq.main;
              Object.assign(m, { k: 'weapon2h', b });
              raidHud(true);
              const pic = document.querySelector('#rwheel .big img');
              return (
                pic?.src === new DOMParser().parseFromString(itemPic(m), 'text/html').images[0].src
              );
            }, b);
          eq([await shown('staff'), await shown('warhammer')], [true, true], 'its own picture');
          const painted = await page.evaluate(() => {
            R.lead = R.units.find(u => u.c.role === 'tank');
            raidHud(true);
            return (
              document.querySelector('#rwheel .big img')?.getAttribute('src') ===
              PAINTED['hit:tank']
            );
          });
          ok(painted, 'the Guardian leads: the painted sword in a fist');
        },
      ),

  // A phone that was busy opening the battle gives its first frame a time from before that.
  'a first frame from before the battle opened does not turn its clock back': () =>
    withPage({ seed: 'late-frame' }, async page => {
      await newGame(page, 2);
      const r = await page.evaluate(() => {
        SET.t3d = false;
        const raf = window.requestAnimationFrame;
        let frame = null;
        window.requestAnimationFrame = f => ((frame = f), 0);
        fight(1);
        window.requestAnimationFrame = raf;
        const u = R.units[1];
        u.saved = 1;
        raidHurtUnit(u, 1e9, R.gobs[0], ''); // a puff of dust, drawn by its age
        const age = Math.max(...R.fx.map(f => f.t));
        frame(R.last - 900);
        return [R.t >= 0, Math.max(...R.fx.map(f => f.t)) <= age];
      });
      eq(r, [true, true], 'the fight and its effects do not run backwards');
    }),
  'a dungeon break can be held off': () =>
    withPage(async page => {
      const r = await page.evaluate(
        ([party, runOut]) => {
          eval('(' + party + ')')(1, 2);
          S.breakQ = 1;
          startDefense();
          R.brief = '';
          eval('(' + runOut + ')')();
          raidDraw();
          return [R.mode, R.over, R.gobs.filter(g => g.dead).length === R.gobs.length];
        },
        [party.toString(), runOut.toString()],
      );
      eq(r, ['defense', true, true], 'defense');
    }),
  'nothing pauses or speeds up a dungeon; a town defense has its speeds, and no pause': () =>
    withPage(async page => {
      await newGame(page);
      const shown = () =>
        page.evaluate(() => [
          R.speed,
          ...[...document.querySelectorAll('[data-rs]')]
            .filter(b => !b.hidden)
            .map(b => b.dataset.rs),
        ]);
      await page.evaluate(() => {
        SET.bspeed = 4; // chosen in a town defense: never carried into a dungeon
        startDungeon(1);
      });
      eq(await shown(), [1], 'a dungeon');
      await page.evaluate(() => {
        raidFinish(false);
        raidClose();
        S.breakQ = 1;
        startDefense();
      });
      eq((await shown()).includes('0'), false, 'no pause in a town defense');
      await page.click('#rgo');
      eq((await shown())[0], 4, 'it starts at the chosen speed');
    }),
  'the party shows its faces in battle, each their own, also when the 3D art comes late': () =>
    withPage(async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        UI.busy = false;
        startDungeon(1);
      });
      await page.waitForFunction(() => figReady(), null, { timeout: 60000 });
      const faces = await page.evaluate(() => {
        R.speed = 0;
        const all = () =>
          [...document.querySelectorAll('#rparty .por')].map(
            p => p.querySelector('.pfc')?.style.backgroundImage || '',
          );
        // As it was before the art came: a battle under way with empty circles.
        T3.ready = false;
        raidHud();
        const before = all();
        T3.ready = true;
        raidHud();
        const immediate = all();
        return { before, immediate };
      });
      eq(faces.before, ['', '', ''], 'empty circles while the art loads');
      eq(faces.immediate.filter(Boolean).length, 0, 'the HUD never draws 3D faces synchronously');
      await page.waitForFunction(() => document.querySelectorAll('#rparty .pfc').length === 3);
      // (The pictures themselves: each has an address of its own, whatever it shows.)
      const now = await page.evaluate(() =>
        Promise.all(
          [...document.querySelectorAll('#rparty .pfc')].map(async p => {
            const url = p.style.backgroundImage.slice(5, -2),
              bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
            return bytes.join();
          }),
        ),
      );
      eq(new Set(now.filter(Boolean)).size, 3, 'three different faces');
      noErrors(page);
    }),

  'a healing badge shows on a portrait while heal over time works': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units[0],
          badge = () => qs(byId('rparty').children[0], '.phot'),
          was = badge().hidden;
        u.hots = [{ id: 'renew', amt: 1, left: 5, next: 1, from: R.units[1] }];
        raidHud();
        const on = !badge().hidden && !badge().classList.contains('ending');
        // Near its end it flashes.
        for (let i = 0; i < 2; i++) raidStep(0.05);
        u.hots[0].left = 2;
        raidHud();
        const flash = badge().classList.contains('ending');
        // Once the spell runs out, the badge goes.
        for (let i = 0; i < 40; i++) raidStep(0.05);
        raidHud();
        return [was, on, flash, badge().hidden];
      });
      eq(r, [true, true, true, true], 'hidden, shown while healing, flashing at the end, hidden');
    }),
  'a bleed takes health every second, ignoring armor, and shows a red badge on the left': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units[0],
          badge = () => qs(byId('rparty').children[0], '.pail'),
          was = badge().hidden,
          far = o => Math.hypot(o.x - u.x, o.y - u.y),
          g = R.gobs.reduce((a, b) => (far(b) > far(a) ? b : a));
        // Level 1 can put goblins beside the entrance: the bleeder is the farthest one, and the
        // others never arrive, so only the bleed hurts.
        R.gobs.forEach(o => o !== g && (o.spawnAt = Infinity));
        u.def = 999; // armor does not lessen a bleed
        raidAfflict(u, g, 'bleed');
        raidHud();
        const on = !badge().hidden && /Bleed/.test(badge().title),
          hp0 = u.hp;
        for (let i = 0; i < 22; i++) raidStep(0.05); // just over a second
        const lost = hp0 - u.hp;
        // Bleeding again starts it over instead of stacking.
        raidAfflict(u, g, 'bleed');
        raidAfflict(u, g, 'bleed');
        const one = u.ails.length === 1;
        for (let i = 0; i < 100; i++) raidStep(0.05); // past its 4 seconds
        raidHud();
        return [
          was,
          on,
          lost === Math.max(1, Math.round(g.atk * AILMENTS.bleed.pow)),
          one,
          badge().hidden,
        ];
      });
      eq(
        r,
        [true, true, true, true, true],
        'hidden, shown, lost health through armor, one at a time, gone',
      );
    }),
  'Second Wind and Blood Thirst: a tap on the wheel, a sign by the portrait, a glow, green numbers':
    () =>
      withPage({ seed: 'ownhealth', viewport: { width: 640, height: 360 } }, async page => {
        await newGame(page);
        await page.evaluate(() => {
          const mk = (role, cls) => {
            const c = { name: newName(), role, cls, star: 2, tier: 1, v: 1 };
            addCls(c);
            ensureInv(c);
            return c;
          };
          S.champs = [mk('tank'), mk('damage', 'Brawler')];
          S.champs[1].dskills = ['thirst'];
          startDungeon(1);
          R.speed = 0;
          const [a, b] = R.units,
            g = R.gobs.find(g => !g.boss);
          R.gobs = [g];
          Object.assign(g, { x: a.x + 15, y: a.y - 20, hp: 1e5, max: 1e5, atk: 0, aggro: true });
          Object.assign(b, { x: a.x + 35, y: a.y - 20 });
          // (Nobody acts by themselves: only the taps count.)
          for (const u of R.units)
            Object.assign(u, { hp: u.max / 2, scd: 0, cd: 1e9, manual: true });
        });
        const glowing = i =>
            page.evaluate(i => {
              const u = R.units[i],
                x = document.createElement('canvas').getContext('2d');
              R.t = Math.floor(R.t);
              selfHealGlow(x, u, { x: 50, y: 50 });
              return x.getImageData(50, 50, 1, 1).data[3] > 0;
            }, i),
          sign = i =>
            page.evaluate(i => {
              const el = qs(byId('rparty').children[i], '.phot');
              return el.hidden ? '' : [el.title, qs(el, 'img').getAttribute('src')];
            }, i);
        for (const [i, id, n, icon] of [
          [0, 'r:wind', 'Second Wind', 'second-wind'],
          [1, 'd:thirst', 'Blood Thirst', 'blood-thirst'],
        ]) {
          await page.evaluate(i => {
            R.lead = R.units[i];
            raidSelect(null);
          }, i);
          ok(!(await glowing(i)) && !(await sign(i)), n + ': nothing shows before');
          await page.click(`#rwheel [data-ra="${id}"]`);
          await page.waitForFunction(i => !!(R.units[i].wind || R.units[i].leech), i);
          const wait = await page.evaluate(id => {
            raidHud();
            raidSelHud();
            return qs(byId('rwheel'), `[data-ra="${id}"] em`).textContent;
          }, id);
          ok(/^\d+\.\ds$/.test(wait), n + ' waits: ' + wait);
          const [title, src] = await sign(i);
          ok(title.includes(n), 'the sign by the portrait: ' + title);
          eq(src, await page.evaluate(k => ICONS.buffs[k], icon), 'its picture');
          ok(await glowing(i), n + ' glows');
        }
        const green = await page.evaluate(() => {
          for (let i = 0; i < 25; i++) raidStep(0.05);
          return R.txt.filter(x => x.col === '#7dffa8' && /^\+\d+$/.test(x.s)).length;
        });
        ok(green >= 2, 'green numbers over both: ' + green);
      }),
  'party skills, a Vigor shield and Shield Wall show on the green badge': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units[0],
          badge = () => qs(byId('rparty').children[0], '.phot'),
          other = () => qs(byId('rparty').children[1], '.phot');
        raidHud();
        const was = badge().hidden;
        R.buff.Fury = 5;
        u.wall = 2;
        u.sh = 40;
        raidHud();
        const all = badge().title,
          count = qs(badge(), 'b').textContent,
          shared = !other().hidden && /Fury/.test(other().title),
          pic = /** @type {HTMLImageElement} */ (qs(badge(), 'img')).getAttribute('src');
        R.buff.Fury = 0;
        u.wall = 0;
        raidHud();
        const shieldOnly = !badge().hidden && !badge().classList.contains('ending');
        u.sh = 0;
        raidHud();
        return [
          was,
          /Fury/.test(all) && /Shield Wall/.test(all) && /Vigor shield/.test(all),
          count,
          shared,
          pic === ICONS.buffs.fury,
          shieldOnly,
          badge().hidden,
        ];
      });
      eq(
        r,
        [true, true, '3', true, true, true, true],
        'hidden, all three listed, counted, party-wide, longest shown, shield alone, gone',
      );
    }),
  'no drag to look around: the camera stays on the selected champion, and walking leaves no marks':
    () =>
      withPage(async page => {
        await newGame(page);
        await page.evaluate(() => startDungeon(1));
        await page.waitForFunction(() => window.R && R.t > 0.5);
        // Paused, so a slow drag on a busy test machine is not mistaken for the party walking.
        await page.evaluate(() => (R.speed = 0));
        await lookStill(page);
        // Where the camera looks, in map units (the 3D view's target, else the flat map's centre).
        const cam = () =>
          page.evaluate(() =>
            D3 && D3.R === R && D3.look
              ? { x: D3.look.x / T3S, y: D3.look.z / T3S }
              : { x: R.cam.x, y: R.cam.y },
          );
        const box = await page.locator('#rcv').boundingBox(),
          cx = box.x + (box.width * 3) / 4,
          cy = box.y + box.height / 2;
        const before = await cam();
        // A drag on the right half moves neither the camera nor anyone.
        await page.mouse.move(cx, cy - 100);
        await page.mouse.down();
        for (let i = 1; i <= 10; i++) await page.mouse.move(cx, cy - 100 + i * 20);
        await page.mouse.up();
        await page.waitForTimeout(300);
        const after = await cam();
        ok(
          Math.hypot(after.x - before.x, after.y - before.y) < 20,
          'a drag does not move the camera',
        );
        ok(
          await page.evaluate(() => !R.dest && !R.units.some(u => u.order)),
          'the drag gave no order',
        );
        ok(!(await page.$('#rlookb')), 'no "back to the party" button');
        // Select a champion standing apart: the camera goes to them.
        const at = await page.evaluate(() => {
          const L = R.lead,
            u = R.units.find(o => o !== L);
          let p = null;
          for (let d = 260; d > 80 && !p; d -= 20)
            for (let a = 0; a < 6.3 && !p; a += 0.4) {
              const q = dSnap(L.x + Math.cos(a) * d, L.y + Math.sin(a) * d, true);
              if (q && Math.hypot(q.x - L.x, q.y - L.y) > 80) p = q;
            }
          R.speed = 0;
          u.x = p.x;
          u.y = p.y;
          raidSelect(u);
          if (R.lead !== u || R.sel) throw new Error('the champion picked did not take the lead');
          return { u: { x: u.x, y: u.y }, L: { x: L.x, y: L.y } };
        });
        await lookStill(page);
        const c = await cam();
        ok(
          Math.abs(c.x - at.u.x) < Math.abs(c.x - at.L.x) || Math.abs(at.u.x - at.L.x) < 40,
          `the camera follows the selected champion (camera ${Math.round(c.x)}, them ${Math.round(at.u.x)}, leader ${Math.round(at.L.x)})`,
        );
        // Walking leaves no rings or flags on the ground.
        ok(
          await page.evaluate(() => {
            R.fx = [];
            raidOrderMove(R.lead, R.units[1].x, R.units[1].y);
            return !R.fx.some(f => f.k === 'ring');
          }),
          'a walk order leaves no ring on the ground',
        );
      }),
  // (a trip into the Mist: the same view as every battle; the sizes are phones held sideways and a
  // folding phone's nearly square screen)
  'the champion the camera follows stands in the middle of the screen, in 3D and on the flat map':
    () =>
      withPage({ viewport: { width: 640, height: 360 } }, async page => {
        await newGame(page);
        await page.evaluate(() => {
          S.res.food = S.res.wood = 60;
          S.manaCrystals = 1000;
          fight(1, { kits: 2, lantern: true });
          // Held still, away from the map's edges, with the others off to a side.
          R.speed = 0;
          R.units.forEach((u, i) => {
            u.x = R.map.w / 2 + i * 60;
            u.y = R.map.h / 2 + i * 30;
          });
        });
        const check = async (/** @type {boolean} */ flat, /** @type {number} */ pick) => {
          // As in the owner's reference: the middle of the 3D picture is a third of the way up them
          // (CAM3.body, js/town3dcam.js), so the middle of their body is a little above it.
          const middle = flat ? 0.5 : 0.477;
          const sizes = [
            [640, 360],
            [844, 390],
            [900, 600],
          ];
          for (const [width, height] of pick ? sizes.slice(2) : sizes) {
            await page.setViewportSize({ width, height });
            await page.evaluate(i => {
              raidSelect(R.units[i]);
              // The camera starts over on them, as when a battle opens: no easing to wait for.
              R.vp = null;
              R.camSet = false;
              if (D3) D3.look = D3.scr = null;
            }, pick);
            await page.waitForFunction(
              flat => (flat ? R.vp : D3 && D3.R === R && D3.look && D3.scr),
              flat,
              { timeout: 60000 },
            );
            const at = await page.evaluate(flat => {
              const u = R.lead,
                box = byId('rcv').getBoundingClientRect(),
                s = flat ? null : D3.scr.find(s => s.o === u),
                v = R.vp,
                p = s
                  ? { x: (s.foot.x + s.p.x) / 2, y: s.mid.y }
                  : { x: ((u.x - v.ox) * v.sc) / v.dpr, y: ((u.y - v.oy) * v.sc) / v.dpr };
              return [(box.left + p.x) / innerWidth, (box.top + p.y) / innerHeight];
            }, flat);
            ok(
              Math.abs(at[0] - 0.5) < 0.02 && Math.abs(at[1] - middle) < 0.02,
              `${flat ? 'flat map' : '3D'} at ${width}x${height}, ${pick ? 'picked' : 'leader'}: ` +
                at.map(v => Math.round(v * 100) + '%').join(' across, ') +
                ' down',
            );
          }
        };
        await page.waitForFunction(() => D3 && D3.R === R && D3.look, null, { timeout: 60000 });
        await check(false, 0);
        await check(false, 2);
        await page.evaluate(() => (SET.t3d = false));
        await check(true, 0);
        await check(true, 2);
      }),
  "exploring, the button wheel shows the leader's skills with no one picked": () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(1);
        const wheel = !byId('rwheel').hidden,
          hit = !!byId('rwheel').querySelector('[data-rx="hit"]');
        // A tap on another champion's portrait: they lead, and the wheel is theirs. No box opens.
        const next = R.units.find(u => u !== R.lead);
        qs(document, `#rparty [data-ru="${R.units.indexOf(next)}"]`).click();
        const first = byId('rwheel').querySelector('[data-ra]')?.getAttribute('data-ra');
        return [wheel, hit, R.lead === next, first === raidAbilities(next)[0]?.id, !!byId('rsel')];
      });
      eq(r, [true, true, true, true, false], 'the leader, then the one tapped');
      // Always four circles: black ones where no skill has been learned. A fifth only for a skill.
      const circles = await page.evaluate(() =>
        R.units.map(u => {
          raidSelect(u);
          const n = raidAbilities(u).length,
            all = [0, 1, 2, 3].map(k => qs(document, `#rwheel > .rwb.s${k}`)),
            more = document.querySelectorAll('#rwheel .rmore [data-ra]').length;
          return (
            all.every((b, k) => b.classList.contains('none') === k >= n) &&
            !!document.querySelector('#rwheel > .rwb.s4') === n > 4 &&
            more === Math.max(0, n - 5)
          );
        }),
      );
      ok(circles.length > 1 && circles.every(Boolean), 'four circles for everyone: ' + circles);
    }),
  'every skill has a picture of its own on its skill circle': () =>
    withPage(async page => {
      await newGame(page);
      const [spells, pictures] = await page.evaluate(async () => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units[0],
          pics = [];
        const look = () => {
          R.sel = u;
          raidSelHud();
          document
            .querySelectorAll('#rwheel [data-ra] img.iart')
            .forEach(i => pics.push(i.getAttribute('src')));
        };
        Object.assign(u.c, { role: 'healer', heals: Object.keys(HEAL_SKILLS) });
        look();
        Object.assign(u.c, { role: 'damage', cls: 'Assassin', dskills: Object.keys(DPS_SKILLS) });
        look();
        Object.assign(u.c, { cls: 'Mage', dskills: [], lv: 100 });
        for (const el of Object.keys(MAGE_SPELLS)) {
          u.c.el = el;
          look();
        }
        for (const role of ['enhancer', 'sabotager']) {
          Object.assign(u.c, { role, sskills: SKILLS[role] });
          look();
        }
        Object.assign(u.c, { role: 'tank', tskills: Object.keys(TANK_SKILLS) });
        look();
        // (a drawing with a slip in it does not load, and this stops with an error)
        for (const src of pics) await Object.assign(new Image(), { src }).decode();
        // Those from the tables, the healer's Shield Bubble and the tank's four.
        return [
          5 +
            Object.values(SKILLS).flat().length +
            Object.keys({ ...HEAL_SKILLS, ...DPS_SKILLS, ...TANK_SKILLS }).length +
            Object.values(MAGE_SPELLS).flat().length,
          new Set(pics).size,
        ];
      });
      eq(pictures, spells, 'different pictures');
    }),
  'holding or tapping a monster shows its card': () =>
    withPage(async page => {
      await newGame(page);
      // A second of battle, stepped here: a slow test machine draws few frames, and game time
      // only moves a little each frame.
      await page.evaluate(() => {
        startDungeon(1);
        for (let i = 0; i < 21; i++) raidStep(0.05);
        R.speed = 0;
      });
      // A monster in sight just ahead of the party, kept still.
      await page.evaluate(() => {
        // (One still standing: in that second the party may have felled the first.)
        const g = R.gobs.find(g => !g.boss && !g.dead);
        g.x = g.hx = R.lead.x + 20;
        g.y = g.hy = R.lead.y - 90;
        window.testMon = g;
        // and no other monster close enough to be the one under the finger
        R.gobs.forEach(o => {
          if (o !== g && Math.hypot(o.x - g.x, o.y - g.y) < 80) {
            o.x = o.hx = g.x + 400;
            o.y = o.hy = g.y - 400;
          }
        });
      });
      await lookStill(page);
      await page.waitForFunction(() => (D3.scr || []).some(s => s.o === window.testMon));
      const at = await page.evaluate(() => {
          const s = D3.scr.find(s => s.o === window.testMon),
            r = byId('rcv').getBoundingClientRect();
          return { x: r.left + (s.foot.x + s.p.x) / 2, y: r.top + (s.foot.y + s.p.y) / 2 };
        }),
        state = () =>
          page.evaluate(() => ({
            shown: !byId('rinfo').hidden,
            name: byId('rinfo').innerText.split('\n')[0],
            agi: byId('rinfo').innerText.includes(String(window.testMon.agi)),
            orders: R.units.filter(u => u.order).length,
          }));
      ok(!(await state()).shown, 'no card at the start');
      // Hold: the card, and no order.
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      await page.waitForTimeout(700);
      await page.mouse.up();
      const a = await state(),
        kind = await page.evaluate(() => kindOf(window.testMon).n);
      ok(a.shown && a.name.includes(kind), `the card shows the ${kind}: ${a.name}`);
      ok(a.agi, 'the card shows its agility');
      eq(a.orders, 0, 'holding gave no order');
      // Tapping the card closes it.
      await page.click('#rinfo');
      ok(!(await state()).shown, 'tapping the card closes it');
      // A tap on the monster: the party attacks it, and the card shows.
      await page.mouse.click(at.x, at.y);
      const b = await state();
      ok(b.shown && b.orders > 0, 'a tap orders an attack and shows the card');
      // When the monster falls, the card closes.
      await page.evaluate(() => {
        raidHurtGob(window.testMon, 1e9, R.units[0]);
        raidHud();
      });
      ok(!(await state()).shown, 'the card closes when the monster falls');
    }),
  'the button wheel: the big button swings from where they stand, a bubble casts': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units.find(u => u.c.role === 'tank');
        // Stand the tank next to a monster the party can see, on open ground with nobody else there:
        // two in one place are pushed apart, and that is no step of theirs.
        const g = R.gobs.find(
          o =>
            !o.dead &&
            dClear({ x: o.x - 60, y: o.y }, o) &&
            R.gobs.every(q => q === o || Math.hypot(q.x - o.x + 30, q.y - o.y) > 45),
        );
        u.x = g.x - 30;
        u.y = g.y;
        u.scd = 0;
        u.mp = u.mmax;
        raidStep(0.02); // the party's light now shows the monster
        raidSelect(u);
      });
      await page.waitForSelector('#rwheel:not([hidden]) .rwb.big');
      await page.click('#rwheel .rwb.big');
      ok(
        await page.evaluate(() => {
          const u = R.lead,
            x = u.x;
          u.cd = 0;
          raidStep(0.02);
          return u.cd > 0 && !u.order && Math.abs(u.x - x) < 1;
        }),
        'the big button is a swing, and no order to go anywhere',
      );
      eq(
        await page.locator('#rwheel > [data-ra]').count(),
        await page.evaluate(() => Math.min(5, raidAbilities(R.lead).length)),
        'up to five abilities on the wheel',
      );
      const wcd = await page.evaluate(() => R.lead.wcd || 0);
      await page.click('#rwheel [data-ra="w:wall"]');
      ok((await page.evaluate(() => R.lead.wcd || 0)) > wcd, 'a bubble casts (Shield Wall)');
    }),
  // How long a finger was down is not how long the game took to notice: on a slow phone one frame
  // can take half a second, and a tap waits for it.
  'a quick tap on a skill casts on a slow phone too, and a long press still only shows its range':
    () =>
      withPage({ seed: 'taps', viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page);
        await page.evaluate(() => {
          startDungeon(1);
          cancelAnimationFrame(R.raf); // (no frames of its own: the delays below are the only ones)
          const u = R.units.find(u => u.c.role === 'tank'),
            g = R.gobs.find(o => !o.dead && !o.boss);
          u.x = g.x - 30;
          u.y = g.y;
          u.mp = u.mmax;
          g.max = g.hp = 1e6;
          raidStep(0.02);
          raidSelect(u);
          raidHud();
          // The game is busy for this long after it hears of a finger going down, or up.
          window.busy = { pointerdown: 0, pointerup: 0 };
          for (const k of ['pointerdown', 'pointerup'])
            byId('rwheel').addEventListener(k, () => {
              const end = performance.now() + window.busy[k];
              while (performance.now() < end);
            });
          window.clicks = 0;
          byId('rwheel').addEventListener('click', () => window.clicks++);
        });
        const cdp = await page.context().newCDPSession(page);
        // Touches a skill for `held` ms, whatever the game is doing meanwhile.
        const touch = async (id, held, busy) => {
          await page.evaluate(b => {
            Object.assign(window.busy, { pointerdown: 0, pointerup: 0 }, b);
            Object.assign(R.lead, { wcd: 0, ccd: 0 });
            R.msg = '';
            window.clicks = 0;
          }, busy);
          const b = await page.locator(`#rwheel [data-ra="${id}"]`).boundingBox(),
            at = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }],
            // (Each carries its own time: on a busy machine the finger is let go later than `held`.)
            timestamp = Date.now() / 1000,
            lifted = timestamp + held / 1000,
            finger = (type, touchPoints, timestamp) =>
              cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp }),
            down = finger('touchStart', at, timestamp);
          await page.waitForTimeout(held);
          await finger('touchEnd', [], lifted);
          await down;
          // (A tap's click comes a moment after the finger is up; a long press gives none.)
          if (held < 500) await page.waitForFunction(() => window.clicks > 0);
          else await page.waitForTimeout(100);
          return page.evaluate(() => ({
            wall: R.lead.wcd > 0,
            sweep: R.lead.ccd > 0,
            msg: R.msg || '',
            clicks: window.clicks,
          }));
        };
        const quick = await touch('w:wall', 60, { pointerdown: 700 });
        eq(quick.clicks, 1, 'the tap reached the button');
        ok(quick.wall, 'a quick tap casts, though the game heard of it 0.7 seconds late');
        ok(!(await touch('w:wall', 700, {})).wall, 'a long press only shows the range');
        // An aimed skill swings when the thumb lets go; the click that follows is the same tap.
        const aimed = await touch('c:sweep', 60, { pointerup: 1000 });
        eq(aimed.clicks, 1, 'the click came after the swing');
        ok(aimed.sweep, 'letting go swings');
        eq(aimed.msg, '', 'and it is not cast a second time (no "not ready")');
      }),
  "the tank's Sweeping Slash: hold to aim a half circle, let go to hit what is inside": () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units.find(u => u.c.role === 'tank'),
          [a, b] = R.gobs.filter(o => !o.dead && !o.boss);
        // One monster in front of the tank (east), one behind (west).
        u.x = a.x - 30;
        u.y = a.y;
        b.x = u.x - 35;
        b.y = u.y;
        R.units.forEach(o => {
          if (o !== u) {
            o.x = u.x;
            o.y = u.y + 300;
          }
        });
        window.front = a;
        window.back = b;
        // Floor spots known to be open (a monster stood there): the tank's and the front one's.
        window.spots = { u: { x: u.x, y: u.y }, a: { x: a.x, y: a.y } };
        a.max = a.hp = b.max = b.hp = 1e6;
        raidStep(0.02);
        raidSelect(u);
      });
      const btn = page.locator('#rwheel [data-ra="c:sweep"]');
      await btn.waitFor();
      const box = await btn.boundingBox();
      const cx = box.x + box.width / 2,
        cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - 40, cy, { steps: 4 });
      ok(
        await page.evaluate(
          () => !!R.pv && R.pv.ring.arc > 0 && Math.abs(Math.abs(R.pv.dir) - Math.PI) < 0.2,
        ),
        'holding and sliding left aims the half circle behind',
      );
      await page.mouse.move(cx + 40, cy, { steps: 8 });
      ok(
        await page.evaluate(() => Math.abs(R.pv.dir) < 0.2),
        'sliding right turns it to the front',
      );
      await page.evaluate(() => (R.msg = ''));
      await page.mouse.up();
      const r = await page.evaluate(() => ({
        cd: R.lead.ccd,
        front: window.front.hp < window.front.max,
        frontOnTank: window.front.tgt === R.lead,
        back: window.back.hp < window.back.max,
        msg: R.msg || '',
        pv: !!R.pv,
        fx: R.fx.some(f => f.k === 'sweep'),
      }));
      eq(r.cd, 1.5, 'letting go swings, with a 1.5 second cooldown');
      ok(r.front && r.frontOnTank, 'the monster in front is hit and turns on the tank');
      ok(!r.back, 'the monster behind is not hit');
      ok(r.fx && !r.pv, 'the slash shows and the aim goes away');
      eq(r.msg, '', 'the swing is not cast twice (no "not ready")');
      // A cast with no aim (keyboard, or a quick tap) goes for the nearest monster.
      const k = await page.evaluate(() => {
        R.lead.ccd = 0;
        R.lead.x = window.spots.u.x;
        R.lead.y = window.spots.u.y;
        window.back.x = window.spots.a.x;
        window.back.y = window.spots.a.y;
        // Every other monster out of reach, so the back one is the nearest.
        R.gobs.forEach(g => {
          if (g !== window.back) g.x = R.lead.x - 600;
        });
        const hp = window.back.hp;
        return raidCast(R.lead, 'c:sweep') === '' && window.back.hp < hp;
      });
      ok(k, 'without aiming it swings at the nearest monster');
      ok(
        await page.evaluate(() => raidCast(R.lead, 'c:sweep') !== ''),
        'it cannot swing again during its cooldown',
      );
    }),
  "the healer's Shield Bubble: tap it, a ring shows, tap an ally inside to shield them for 5 seconds":
    () =>
      withPage(async page => {
        await newGame(page);
        const ids = await page.evaluate(() => {
          startDungeon(1);
          R.speed = 0;
          const h = R.units.find(u => u.c.role === 'healer'),
            near = R.units.find(u => u.c.role === 'tank'),
            far = R.units.find(u => u !== h && u !== near);
          R.units.forEach(u => {
            u.x = h.x;
            u.y = h.y;
          });
          near.x = h.x + 60;
          far.x = h.x + RAID.bubble.r + 80;
          h.mp = h.mmax;
          raidSelect(h);
          return { near: R.units.indexOf(near), far: R.units.indexOf(far) };
        });
        await page.click('#rwheel [data-ra="b:bubble"]');
        ok(
          await page.evaluate(() => !!R.pv && !!R.pv.pick && R.pv.ring.r === RAID.bubble.r),
          'tapping the bubble shows its ring and waits for an ally',
        );
        const far = await page.evaluate(i => {
          const o = R.units[i];
          raidTap(o.x, o.y);
          return { bub: o.bubT || 0, still: !!(R.pv && R.pv.pick) };
        }, ids.far);
        ok(!far.bub && far.still, 'an ally outside the ring cannot be picked');
        await page.click(`#rparty [data-ru="${ids.near}"]`);
        const r = await page.evaluate(i => {
          const o = R.units[i],
            h = R.lead,
            hp = o.hp;
          const got = { t: o.bubT, bub: o.bub, cd: h.bcd, mpUsed: h.mmax - h.mp, pv: !!R.pv };
          raidHurtUnit(o, Math.floor(o.bub / 2) + o.def, null, 'ail');
          got.soaked = o.hp === hp;
          return got;
        }, ids.near);
        eq(r.t, 5, 'tapping an ally inside the ring shields them for 5 seconds');
        ok(r.bub > 0 && r.soaked, 'the bubble soaks damage');
        eq(r.cd, 10, 'a 10 second cooldown');
        eq(r.mpUsed, 25, 'it costs mana');
        ok(!r.pv, 'the ring goes away');
        // It shows round them, and is gone after 5 seconds.
        ok(
          await page.evaluate(() => {
            const o = R.units.find(u => u.bubT > 0);
            for (let i = 0; i < 260; i++) raidStep(0.02);
            return !o.bub && !o.bubT;
          }),
          'the bubble wears off after 5 seconds',
        );
      }),
  'a leader who falls while choosing an ally leaves no tap waiting: the next portrait leads': () =>
    withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page);
      await page.evaluate(() => {
        SET.t3d = false;
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        const u = R.lead;
        R.pv = { u, ring: { r: 5, col: '#ffffff', pick: true }, pick: 'b:bubble' };
        u.hp = 0;
        u.dead = true;
      });
      await page.waitForFunction(() => !R.lead.dead);
      await page.evaluate(() => raidHud());
      const n = await page.evaluate(() => R.units.findIndex(u => !u.dead && u !== R.lead));
      await page.tap(`[data-ru="${n}"]`);
      eq(await page.evaluate(n => R.lead === R.units[n], n), true, 'the one tapped leads');
    }),
  ...Object.fromEntries(
    [
      [640, 360],
      [844, 390],
      [840, 640],
      [640, 360, 1.3], // the largest text
    ].map(([width, height, text = 1]) => [
      `before a town's defense the champions can be seen and placed by touch (${width}x${height}${text > 1 ? ', large text' : ''})`,
      () =>
        withPage({ viewport: { width, height }, touch: true }, async page => {
          await newGame(page, 7);
          await page.selectOption('#sts', String(text), { force: true });
          await page.evaluate(() => {
            SET.t3d = false;
            SET.bspeed = 1;
            S.breakQ = 1;
            startDefense();
          });
          await page.waitForFunction(() => R.vp);
          const r = await page.evaluate(() => {
            const bar = byId('rres').getBoundingClientRect(),
              dpr = R.vp.dpr,
              at = R.units.map(u => ({
                x: ((u.x - R.vp.ox) * R.vp.sc) / dpr,
                y: ((u.y - R.vp.oy) * R.vp.sc) / dpr,
              }));
            // The one whose feet are clearest of everyone else's.
            const gap = i =>
                Math.min(
                  ...at.map((p, j) => (j === i ? 1e9 : Math.hypot(p.x - at[i].x, p.y - at[i].y))),
                ),
              free = at
                .map((p, i) => i)
                .filter(i => document.elementFromPoint(at[i].x, at[i].y)?.closest('#raid canvas')),
              n = free.sort((a, b) => gap(b) - gap(a))[0];
            return {
              height: bar.height,
              under: at.filter(p => p.y < bar.bottom).length,
              n,
              at: at[n],
              start: byId('rgo').getBoundingClientRect().height,
            };
          });
          ok(r.height < 70, 'a slim bar: ' + r.height);
          ok(r.start >= 36, 'a button big enough to tap: ' + r.start);
          eq(r.under, 0, 'champions under the bar');
          await page.touchscreen.tap(r.at.x, r.at.y);
          await page.waitForFunction(n => R.sel === R.units[n], r.n);
          // Slide the thumb down from the stick's outline, twice.
          await page.waitForSelector('#raid .stick-home', { state: 'visible' });
          const home = await page.evaluate(() => {
              const b = qs(byId('raid'), '.stick-home').getBoundingClientRect();
              return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
            }),
            input = await page.context().newCDPSession(page),
            touch = (type, down = -1) =>
              input.send('Input.dispatchTouchEvent', {
                type,
                touchPoints: down < 0 ? [] : [{ x: home.x, y: home.y + down }],
              });
          for (let i = 0; i < 2; i++) {
            await touch('touchStart', 0);
            await touch('touchMove', 50);
            await page.waitForFunction(i => R.sel.order?.y > R.sel.y + 40 + 48 * i, i);
            // (It rests before it lets go: the tap after a quick flick gives no click.)
            await restThumb(page, () => touch('touchMove', 50));
            await touch('touchEnd');
          }
          const name = await page.evaluate(() => R.sel.name);
          await page.waitForFunction(n => byId('rhint').textContent.includes(n), name);
          // No skills, no speed button and no time starts it: only its own button does.
          eq(await page.locator('#rwheel').isVisible(), false, 'no skills yet');
          await page.tap('[data-rs="2"]');
          await page.waitForTimeout(300);
          eq(
            await page.evaluate(() => [R.speed, R.t, byId('rres').hidden, SET.bspeed]),
            [0, 0, false, 2],
            'still waiting',
          );
          const y = await page.evaluate(() => R.sel.y);
          await page.tap('#rgo');
          await page.waitForFunction(() => R.t > 0 && byId('rres').hidden && R.speed === 2);
          await page.waitForFunction(y => R.sel.y > y + 60, y);
        }),
    ]),
  ),
  'ten defenders on a small phone: every skill circle stays on the screen, clear of the party':
    () =>
      withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page, 7);
        await page.evaluate(() => {
          SET.t3d = false;
          S.breakQ = 1;
          startDefense();
          byId('rgo').click();
        });
        await page.tap('[data-ru="1"]');
        await page.waitForFunction(() => !byId('rwheel').hidden);
        eq(
          await page.evaluate(() => {
            const box = q => [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect()),
              top = box('#rtop')[0].bottom,
              faces = box('#rparty .rpm');
            return [
              R.units.length,
              box('#rwheel .rwb').filter(
                b =>
                  b.top < top ||
                  b.right > innerWidth ||
                  faces.some(
                    f =>
                      f.left < b.right && b.left < f.right && f.top < b.bottom && b.top < f.bottom,
                  ),
              ).length,
            ];
          }),
          [10, 0],
          'defenders, and circles out of reach',
        );
      }),
  // The browser works a page's looks out anew for whatever is written to it, the same or not.
  'the battle bars write to the page only what has changed': () =>
    withPage({ seed: 'bars' }, async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        SET.t3d = false;
        UI.busy = false;
        fight(1);
        cancelAnimationFrame(R.raf);
        raidHud();
        const eye = new MutationObserver(() => {}),
          writes = () => {
            raidHud();
            return eye
              .takeRecords()
              .map(m => m.type + ' ' + (m.target.id || m.target.className || m.target.nodeName));
          };
        eye.observe(byId('raid'), {
          childList: true,
          characterData: true,
          attributes: true,
          subtree: true,
        });
        const same = writes();
        raidToast('Something new');
        return { same, changed: writes(), says: byId('rmsg').textContent };
      });
      eq(r.same, [], 'written though nothing changed');
      ok(r.changed.length > 0 && r.says === 'Something new', JSON.stringify(r));
    }),
  'a message fades away with its words, not as an empty box, and is gone in the next battle': () =>
    withPage({ seed: 'fades' }, async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        SET.t3d = false;
        const box = () => [byId('rmsg').textContent, byId('rmsg').classList.contains('on')],
          begin = () => {
            UI.busy = false;
            fight(1);
            cancelAnimationFrame(R.raf);
          };
        begin();
        raidToast('Well struck');
        raidHud();
        const shown = box();
        R.msgT = 0;
        raidHud();
        const over = box();
        raidClose();
        begin();
        R.msgT = 0;
        raidHud();
        return { shown, over, next: box() };
      });
      eq(r.shown, ['Well struck', true], 'shown');
      eq(r.over, ['Well struck', false], 'fading');
      ok(!r.next[0].includes('Well struck') && !r.next[1], 'the next battle: ' + r.next);
    }),
};
