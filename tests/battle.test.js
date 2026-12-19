// Battles, run headless with the party playing itself (window.skyAuto).
const { withPage, newGame, ok, eq } = require('./lib');

// A party of five at dungeon level L, all of the given star.
const party = (L, star) => {
  const mk = (role, cls, el) => {
    const c = { name: newName(), role, star, tier: 1, v: 1 };
    if (cls) c.cls = cls;
    if (el) c.el = el;
    addCls(c);
    ensureInv(c);
    setFloor(c, L - 1);
    c.rs = 60;
    c.hap = 60;
    return c;
  };
  S.champs = [
    mk('tank'),
    mk('healer'),
    mk('damage', 'Assassin'),
    mk('damage', 'Archer'),
    mk('damage', 'Mage', 'fire'),
  ];
  S.bench = [];
  S.unlocked = L;
  S.started = true;
  UI.busy = false;
};
const runOut = () => {
  if (R.raf) cancelAnimationFrame(R.raf);
  let n = 0;
  while (!R.over && n < 40000) {
    raidStep(0.05);
    n++;
  }
};

module.exports = {
  'the goblin town (level 1) can be won': () =>
    // Seeded: the same fight every run (unseeded, a rare unlucky one can be lost).
    withPage({ seed: 'goblin-town' }, async page => {
      await newGame(page, 0);
      const r = await page.evaluate(runOut => {
        window.skyAuto = true;
        fight(1);
        eval('(' + runOut + ')')();
        return [R.killed === R.gobs.length, S.unlocked, S.last];
      }, runOut.toString());
      eq(r, [true, 2, 'win'], 'town cleared');
    }),
  'a dungeon level mixes monster kinds and can be won': () =>
    withPage(async page => {
      const r = await page.evaluate(
        ([party, runOut]) => {
          eval('(' + party + ')')(3, 2);
          window.skyAuto = true;
          startDungeon(3);
          const kinds = new Set(R.gobs.map(g => g.k)),
            ranged = R.gobs.filter(g => g.rng).length;
          eval('(' + runOut + ')')();
          return {
            kinds: kinds.size,
            allGoblins: [...kinds].every(
              k => FAMILY.Goblins.roster.some(r => r[0] === k) || k === FAMILY.Goblins.boss,
            ),
            ranged,
            won: R.won,
            gear: /Gear found/.test(R.result),
          };
        },
        [party.toString(), runOut.toString()],
      );
      ok(r.kinds >= 3, 'only ' + r.kinds + ' monster kinds');
      ok(r.allGoblins, 'a non-goblin on a goblin level');
      ok(r.ranged > 0, 'no archers or shamans');
      ok(r.won && r.gear, 'level 3 not won, or no gear reported');
    }),
  'a dungeon break can be held off': () =>
    withPage(async page => {
      const r = await page.evaluate(
        ([party, runOut]) => {
          eval('(' + party + ')')(5, 2);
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
  'leading the party room by room clears a level': () =>
    withPage(async page => {
      const r = await page.evaluate(party => {
        eval('(' + party + ')')(2, 2);
        S.walker = S.champs[2].name;
        startDungeon(2);
        if (R.raf) cancelAnimationFrame(R.raf);
        const run = s => {
          for (let i = 0; i < s / 0.05 && !R.over; i++) raidStep(0.05);
        };
        // Nothing moves without orders (after the party steps into formation).
        run(3);
        const p = R.units.map(u => [u.x, u.y]);
        run(5);
        const still = R.units.every((u, i) => Math.hypot(u.x - p[i][0], u.y - p[i][1]) < 30);
        // Room by room (twice, for any monster left behind): up to the door into the room (from
        // outside it), then tap each monster still standing, one pack at a time.
        for (let pass = 0; pass < 2 && !R.over; pass++)
          for (const k of R.map.camps.filter(k => !k.side)) {
            const room = R.map.rooms.find(r => r.camp === k.i),
              d = R.map.doors[room.door],
              out = (v, lo, hi) => (v > hi ? 40 : v < lo ? -40 : 0);
            if (R.over || R.gobs.every(g => g.camp !== k.i || g.dead)) continue;
            delveTap(
              d.x + out(d.x, room.x, room.x + room.w),
              d.y + out(d.y, room.y, room.y + room.h),
            );
            run(25);
            for (const g of R.gobs.filter(g => g.camp === k.i)) {
              if (g.dead || R.over) continue;
              delveTap(g.x, g.y);
              run(40);
            }
          }
        const left = R.gobs.filter(g => !g.dead),
          why = `over ${!!R.over}, ${R.units.filter(u => !u.dead).length} alive, ${left.length} monsters left (${left.filter(g => g.aggro).length} awake) in camps ${[...new Set(left.map(g => g.camp))]}`;
        return { still, won: R.won, why };
      }, party.toString());
      ok(r.still, 'the party moved without orders');
      ok(r.won, `the led party did not win level 2: ${r.why}`);
    }),
  'a healing badge shows on a portrait while heal over time works': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(2);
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
        startDungeon(2);
        R.speed = 0;
        const u = R.units[0],
          badge = () => qs(byId('rparty').children[0], '.pail'),
          was = badge().hidden,
          g = R.gobs[0];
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
  'party skills, a Vigor shield and Shield Wall show on the green badge': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(2);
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
  'chill slows a champion, weakness softens their hits, and both wear off without hurting': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(2);
        R.speed = 0;
        const u = R.units[0],
          g = R.gobs[0],
          grid = R.map.grid;
        R.map.grid = null; // measure on open ground, with no walls in the way
        u.x = 0;
        u.y = 0;
        raidMoveTo(u, 1000, 0, 100, 0.1);
        const free = u.x;
        raidAfflict(u, g, 'chill');
        raidAfflict(u, g, 'weakness');
        u.x = 0;
        raidMoveTo(u, 1000, 0, 100, 0.1);
        R.map.grid = grid;
        const slowed = u.x / free,
          hp0 = g.hp;
        raidHurtGob(g, 100, u, '');
        const dealt = hp0 - g.hp,
          uhp = u.hp,
          left = u.ails.length;
        for (let i = 0; i < 140; i++) raidStep(0.05); // past both
        return [
          Math.abs(slowed - (1 - AILMENTS.chill.pow)) < 0.01,
          Math.abs(dealt - 100 * (1 - AILMENTS.weakness.pow)) < 0.5,
          left,
          u.hp >= uhp,
          u.ails.length,
        ];
      });
      eq(r, [true, true, 2, true, 0], 'slower, weaker, both on, no health lost, both gone');
    }),
  'monsters stand in packs, and one pack can be pulled without the whole room': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(3);
        R.speed = 0;
        // Pack sizes are random (1 to 6): count each pack, then take the room with the most.
        const size = {};
        R.gobs
          .filter(g => !g.boss)
          .forEach(g => {
            const id = g.camp + ':' + g.pack;
            size[id] = (size[id] || 0) + 1;
          });
        const packsIn = k => Object.keys(size).filter(id => id.startsWith(k.i + ':')).length,
          k = R.map.camps.slice().sort((a, b) => packsIn(b) - packsIn(a))[0],
          room = R.gobs.filter(g => g.camp === k.i && !g.boss);
        // A champion shoots the first monster from afar: its pack wakes, the room sleeps on.
        raidHurtGob(room[0], 1, R.units[0]);
        return {
          packs: packsIn(k),
          woke: room.filter(g => g.aggro).length,
          n: room.length,
          sizes: Object.values(size),
        };
      });
      ok(r.packs >= 2, `the room's monsters stand in ${r.packs} packs`);
      ok(r.woke >= 1 && r.woke < r.n, `${r.woke} of ${r.n} woke`);
      ok(new Set(r.sizes).size >= 2, `pack sizes across the level: ${r.sizes}`);
    }),
  'the healer saves mana for allies who are really hurt': () =>
    withPage(async page => {
      const r = await page.evaluate(party => {
        eval('(' + party + ')')(2, 2);
        startDungeon(2);
        R.speed = 0;
        const h = R.units.find(u => u.beh === 'healer'),
          ally = R.units.find(u => u.beh === 'tank'),
          alive = R.units.filter(u => !u.dead),
          tryAt = share => {
            alive.forEach(u => {
              u.hp = u.max;
              u.hots = [];
            });
            ally.x = h.x + 40;
            ally.y = h.y;
            ally.hp = ally.max * share;
            h.mp = h.mmax || 300;
            h.cd = 0;
            h.hcd = {};
            return raidHeal(h, alive, []);
          };
        return [tryAt(0.95), tryAt(0.85), tryAt(0.45)];
      }, party.toString());
      eq(r, [false, false, true], 'no spell on 95% or 85% health; a heal at 45%');
    }),
  'a champion pushed into a pillar can walk back out': () =>
    withPage(async page => {
      await newGame(page);
      const r = await page.evaluate(() => {
        startDungeon(2);
        if (R.raf) cancelAnimationFrame(R.raf);
        const p = R.map.pillars[0],
          u = R.lead,
          room = R.map.rooms.find(
            r => r.x < p.x && p.x < r.x + r.w && r.y < p.y && p.y < r.y + r.h,
          );
        // A quiet room: its monsters gone, the party standing just below the pillar.
        R.gobs.forEach(g => {
          if (g.camp === room.camp) g.dead = true;
        });
        R.units.forEach((o, i) => {
          o.x = p.x - 40 + i * 20;
          o.y = p.y + 60;
        });
        u.x = p.x + 3;
        u.y = p.y + 1;
        const was = dWalk(u.x, u.y, true);
        R.dest = null;
        delveTap(p.x, p.y + 120);
        for (let i = 0; i < 100; i++) raidStep(0.05);
        return { was, out: dWalk(u.x, u.y, true), moved: Math.hypot(u.x - p.x, u.y - p.y) };
      });
      ok(!r.was, 'the champion starts inside the pillar');
      ok(r.out && r.moved > 15, `the champion walked out (${Math.round(r.moved)} away)`);
    }),
  'no drag to look around: the camera stays on the selected champion, and walking leaves no marks':
    () =>
      withPage(async page => {
        await newGame(page);
        await page.evaluate(() => startDungeon(2));
        await page.waitForFunction(() => window.R && R.t > 0.5);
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
          return { u: { x: u.x, y: u.y }, L: { x: L.x, y: L.y } };
        });
        await page.waitForTimeout(2500);
        const c = await cam();
        ok(
          Math.abs(c.x - at.u.x) < Math.abs(c.x - at.L.x) || Math.abs(at.u.x - at.L.x) < 40,
          `the camera follows the selected champion (camera ${Math.round(c.x)}, them ${Math.round(at.u.x)}, leader ${Math.round(at.L.x)})`,
        );
        // Walking leaves no rings or flags on the ground.
        ok(
          await page.evaluate(() => {
            R.fx = [];
            raidOrderMove(R.sel, R.lead.x, R.lead.y);
            return !R.fx.some(f => f.k === 'ring');
          }),
          'a walk order leaves no ring on the ground',
        );
      }),
  'ranged shots and spells can miss nimble monsters; melee blows always land': () =>
    withPage(async page => {
      const r = await page.evaluate(party => {
        eval('(' + party + ')')(2, 2);
        startDungeon(2);
        R.speed = 0;
        const by = cls => R.units.find(u => u.c.cls === cls),
          archer = by('Archer'),
          mage = by('Mage'),
          tank = R.units.find(u => u.beh === 'tank'),
          g = R.gobs.find(g => !g.boss),
          rate = (u, n = 400) => {
            let hits = 0;
            for (let i = 0; i < n; i++) hits += raidShotLands(u, g) ? 1 : 0;
            return hits / n;
          },
          hard = () => {
            g.hp = g.max = 1e9;
          };
        hard();
        g.agi = 0;
        const sure = rate(archer); // archers: 100 accuracy
        g.agi = 40;
        const mageRate = rate(mage), // 90 - 40: about half
          missText = R.txt.some(x => x.s === t('raid.miss'));
        g.agi = 200;
        const floor = rate(mage); // never below RAID.hitMin
        // Spells dodge the same way: 30 casts at the very nimble monster.
        const sp = magePath(mage.c).find(x => x.known),
          before = R.missed || 0;
        let spellHurt = 0;
        g.aggro = true;
        g.x = mage.x + 60;
        g.y = mage.y;
        for (let i = 0; i < 30; i++) {
          mage.mp = 999;
          mage.hcd = {};
          mage.scd = 0;
          const hp0 = g.hp;
          raidMage(mage, [g], sp.n);
          if (g.hp < hp0) spellHurt++;
        }
        const spellMissed = (R.missed || 0) - before;
        // Melee: a tank's blows never miss, however nimble.
        const was = R.missed || 0,
          hp = g.hp;
        for (let i = 0; i < 50; i++) raidStrike(tank, g);
        return {
          sure,
          mageRate,
          floor,
          missText,
          spellMissed,
          spellHurt,
          meleeMissed: (R.missed || 0) - was,
          meleeHurt: g.hp < hp,
          hitMin: RAID.hitMin / 100,
          agis: new Set(R.gobs.map(g => g.agi)).size,
        };
      }, party.toString());
      eq(r.sure, 1, 'an archer never misses a monster with no agility');
      ok(r.mageRate > 0.38 && r.mageRate < 0.62, `90 accuracy against 40 agility: ${r.mageRate}`);
      ok(Math.abs(r.floor - r.hitMin) < 0.08, `never below the minimum: ${r.floor}`);
      ok(r.missText, 'a miss shows "Miss"');
      ok(r.meleeMissed === 0 && r.meleeHurt, 'melee blows always land');
      ok(
        r.spellMissed > 5 && r.spellHurt > 2,
        `spells: ${r.spellHurt} hit, ${r.spellMissed} missed`,
      );
    }),
  'holding or tapping a monster shows its card': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => startDungeon(2));
      await page.waitForFunction(() => window.R && R.t > 1);
      // A monster in sight just ahead of the party, kept still.
      await page.evaluate(() => {
        R.speed = 0;
        const g = R.gobs.find(g => !g.boss);
        g.x = g.hx = R.lead.x + 20;
        g.y = g.hy = R.lead.y - 90;
        window.testMon = g;
      });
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
  'the button wheel: the big button attacks the nearest monster, a bubble casts': () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        startDungeon(2);
        R.speed = 0;
        const u = R.units.find(u => u.c.role === 'tank');
        // Stand the tank next to a monster the party can see.
        const g = R.gobs.find(o => !o.dead);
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
        await page.evaluate(() => R.sel.order && R.sel.order.k === 'attack' && !!R.sel.order.g),
        'the big button orders an attack',
      );
      eq(
        await page.locator('#rwheel [data-ra]').count(),
        await page.evaluate(() => Math.min(4, raidAbilities(R.sel).length)),
        'up to four abilities on the wheel',
      );
      const wcd = await page.evaluate(() => R.sel.wcd || 0);
      await page.click('#rwheel [data-ra="w:wall"]');
      ok((await page.evaluate(() => R.sel.wcd || 0)) > wcd, 'a bubble casts (Shield Wall)');
    }),
  "the tank's Sweeping Slash: hold to aim a half circle, let go to hit what is inside": () =>
    withPage(async page => {
      await newGame(page);
      await page.evaluate(() => {
        startDungeon(2);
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
        cd: R.sel.ccd,
        front: window.front.hp < window.front.max,
        frontOnTank: window.front.tgt === R.sel,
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
        R.sel.ccd = 0;
        R.sel.x = window.spots.u.x;
        R.sel.y = window.spots.u.y;
        window.back.x = window.spots.a.x;
        window.back.y = window.spots.a.y;
        // Every other monster out of reach, so the back one is the nearest.
        R.gobs.forEach(g => {
          if (g !== window.back) g.x = R.sel.x - 600;
        });
        const hp = window.back.hp;
        return raidCast(R.sel, 'c:sweep') === '' && window.back.hp < hp;
      });
      ok(k, 'without aiming it swings at the nearest monster');
      ok(
        await page.evaluate(() => raidCast(R.sel, 'c:sweep') !== ''),
        'it cannot swing again during its cooldown',
      );
    }),
  "the healer's Shield Bubble: tap it, a ring shows, tap an ally inside to shield them for 5 seconds":
    () =>
      withPage(async page => {
        await newGame(page);
        const ids = await page.evaluate(() => {
          startDungeon(2);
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
            h = R.sel,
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
};
