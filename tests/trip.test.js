// A trip into the Mist lasts a game week, with the player in the field or in the town
// (js/trip.js, js/tripmind.js, js/tripview.js).
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, reloadWith, eq, ok } = require('./lib');

const phone = seed => ({ seed, viewport: { width: 640, height: 360 }, touch: true });
// Sends the party out with this pack and goes back to the town, the world standing still but for
// what each test adds to its clock.
const sendOut = (page, pack = {}) =>
  page.evaluate(pack => {
    S.res.food = 60;
    S.res.wood = 60;
    S.manaCrystals = 250;
    fight(1, pack);
    tripLeave();
    return trip().units.map(u => u.name);
  }, pack);

module.exports = {
  'The town stays open while a party is out, and the trip carries on by itself': () =>
    withPage(phone('away'), async page => {
      await newGame(page, 3);
      const names = await sendOut(page);
      const r = await page.evaluate(() => {
        const c = S.champs[0],
          weapon = c.eq.main,
          t0 = trip().t;
        // An hour of the world's time is two and a half minutes of the party's.
        S.wt += 36e5;
        while (trip().mist.owed > 0.1 || trip().t === t0) tripTick(); // (so many steps at a time)
        const passed = trip().t - t0;
        // Nobody else can go into the Mist, or fight with someone who is out there.
        const why = tripWhy();
        fight(1, true);
        fight(1);
        // Their gear is out there with them.
        UI.view = 'game';
        UI.tab = 'units';
        UI.usel = 0;
        UI.isel = null;
        UI.utab = 'gear';
        UI.ugrid = UI.usw = false;
        draw();
        const slot = document.querySelector('#units [data-q="main"]');
        slot?.click();
        return {
          passed: Math.abs(passed - 150) < 20,
          doing: !!trip().mist.doing,
          why: !!why,
          free: !R && !UI.busy,
          armed: !!slot && c.eq.main === weapon,
          works: freeReserve().length > 0 && freeReserve().every(x => !isOut(x.name)),
          resting: freeChamps().every(x => !S.trip.team.includes(x.name)),
        };
      });
      eq(
        r,
        {
          passed: true,
          doing: true,
          why: true,
          free: true,
          armed: true,
          works: true,
          resting: true,
        },
        'in town',
      );
      // The Mist button opens the trip's page; Look in opens the very same trip.
      await page.click('#tripchip');
      for (const n of names) ok((await page.textContent('#tripdlg')).includes(n), n + ' is listed');
      await page.click('[data-trip="look"]');
      eq(
        await page.evaluate(() => [R === trip(), UI.busy, watching()]),
        [true, true, true],
        'in the field',
      );
    }),
  'The party’s time is the world’s, whoever is looking, and runs four times faster asleep': () =>
    withPage(phone('clock'), async page => {
      await newGame(page, 0);
      await sendOut(page, { kits: 1 });
      const r = await page.evaluate(() => {
        const real = Date.now;
        // The world's clock stands still but for what is added here.
        const now = real();
        Date.now = () => now;
        const run = trip(),
          m = run.mist;
        // No fights: only the clock is measured.
        for (const g of run.gobs) if (!g.dead) Object.assign(g, { dead: true, downAt: 1e9 });
        m.rollAt = 1e9;
        const step = () => {
          const t0 = run.t;
          S.wt += 20 * 1000 * 24;
          if (R) tripRun(true);
          else tripTick();
          return Math.round(run.t - t0);
        };
        step();
        const away = step();
        tripLook();
        const field = step();
        run.speed = 1;
        byItself(run, false);
        run.lead.cast = null;
        toggleCamp(run);
        const asleep = [!!m.sleepUntil, step()];
        tripLeave();
        const asleepAway = step();
        // Pausing the field holds the whole world.
        tripLook();
        R.speed = 0;
        Date.now = () => now + 5000;
        const w = S.wt;
        worldNow();
        Date.now = real;
        return [away, field, ...asleep, asleepAway, S.wt - w];
      });
      eq(r, [20, 20, true, 80, 80, 0], 'seconds');
    }),
  'With nothing left to eat they grow hungry, and starve': () =>
    withPage(phone('hunger'), async page => {
      await newGame(page, 0);
      await sendOut(page, { fed: 1 });
      const r = await page.evaluate(() => {
        tripLook();
        R.speed = 0;
        const m = R.mist,
          n = R.units.length,
          bars = () => R.units.map(u => Math.round(u.hunger ?? 100)),
          out = [m.rations === n];
        for (const g of R.gobs) if (!g.dead) Object.assign(g, { dead: true, downAt: 1e9 });
        for (const c of R.map.chests) c.open = true;
        m.rollAt = 1e9;
        // The first day's meal is eaten; the second day's is missed.
        R.t = 12 * m.hour;
        raidStep(0.05);
        out.push(
          m.rations,
          bars().every(b => b === 100),
        );
        R.t = 36 * m.hour;
        raidStep(0.05);
        out.push(
          R.units.every(u => u.unfed),
          foodDays(R),
        );
        for (let i = 0; i < m.hour; i++) raidStep(1);
        out.push(bars());
        // The last of it, one of them first.
        R.units[0].hunger = 0.001;
        raidStep(0.05);
        out.push(R.units[0].dead, S.champs.length === n - 1, S.trip.team.length === n - 1);
        for (const u of R.units) u.hunger = 0.001;
        raidStep(0.05);
        out.push(R.over, R.won, S.champs.length, S.fallen.length === n);
        return out;
      });
      eq(
        r,
        [true, 0, true, true, 0, r[5], true, true, true, true, false, 0, true],
        'food and hunger',
      );
      // Three of a hundred each hour.
      ok(
        r[5].every(b => b === 97),
        'the bar after an hour: ' + r[5],
      );
      ok(await page.locator('#rres').isVisible(), 'the report is shown');
    }),
  'The trip’s page says how the job stands, and the report in the field can be read': () =>
    withPage(phone('jobline'), async page => {
      await newGame(page, 0);
      await page.evaluate(() => (S.noticeRoll = 3));
      await sendOut(page, { contract: 'defend' });
      const line = () =>
        page.evaluate(() => {
          tripLeave();
          openTrip();
          const text = document.querySelector('#tripdlg main').textContent;
          document.querySelector('#tripdlg [data-trip="look"]').click();
          R.speed = 0;
          byItself(R, false);
          return ['trip.jobOpen', 'trip.jobChoice', 'trip.jobDone']
            .filter(k => text.includes(t(k)))
            .concat(text.includes(t('job.hold', { n: 9 })) ? ['job.hold'] : [])
            .join();
        });
      await page.evaluate(() => {
        tripLook();
        for (const g of R.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
      });
      const said = [await line()];
      // The player leads them there, chooses, and holds the place.
      await page.evaluate(() => Object.assign(R.mist.contract, { x: R.lead.x, y: R.lead.y }));
      said.push(await line());
      await page.evaluate(() => (R.mist.contract.hold = 8.5));
      said.push(await line());
      await page.evaluate(() => Object.assign(R.mist.contract, { hold: 0, done: true }));
      said.push(await line());
      eq(said, ['trip.jobOpen', 'trip.jobChoice', 'job.hold', 'trip.jobDone'], 'the job');
      const weak = await page.evaluate(() => {
        S.fallen = [];
        raidFall(R.units[0], 'x');
        raidFinish(R.units.length > 1);
        const light = c => {
            const [r, g, b] = c.match(/[\d.]+/g).map(n => {
              const v = Number(n) / 255;
              return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          },
          box = document.querySelector('#rres'),
          weak = [];
        for (const theme of ['light', 'dark']) {
          document.documentElement.dataset.theme = theme;
          const back = light(getComputedStyle(box).backgroundColor);
          for (const e of box.querySelectorAll('h2, p')) {
            const ink = light(getComputedStyle(e).color),
              ratio = (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05);
            if (ratio < 4.5) weak.push([theme, e.textContent.slice(0, 20), ratio.toFixed(1)]);
          }
        }
        return [box.querySelectorAll('p.bad').length > 0, weak];
      });
      eq(weak, [true, []], 'lines too pale to read');
    }),
  'Whoever starves takes no further part, not even in the step they die': () =>
    withPage(phone('starved'), async page => {
      await newGame(page, 0);
      await sendOut(page);
      const r = await page.evaluate(() => {
        tripLook();
        R.speed = 0;
        const lead = R.lead,
          g = R.gobs.find(g => !g.boss && !g.dead);
        for (const x of R.gobs) if (x !== g) Object.assign(x, { dead: true, downAt: 1e9 });
        R.mist.rollAt = 1e9;
        // At rest, with a heal over time, beside a monster set on them: every way to act or heal.
        Object.assign(lead, { calm: 100, hp: 5, unfed: true, hunger: 0.001, cd: 0 });
        lead.hots = [{ from: lead, amt: 50, left: 5, next: 0 }];
        for (const u of R.units) if (u !== lead) u.hp = u.max = 1e6;
        Object.assign(g, { x: lead.x + 20, y: lead.y, aggro: true, hp: 1e6, max: 1e6, cd: 0 });
        // (on a slow machine the party may have met some already: one still alive, not mid-blow)
        Object.assign(g, { windup: null, taunt: 0 });
        g.threat.set(lead, 1e6);
        g.tgt = lead;
        const at = [lead.x, lead.y];
        raidStep(0.05);
        const first = [lead.dead, lead.hp, R.lead !== lead && !R.lead.dead, g.tgt !== lead];
        for (let i = 0; i < 100; i++) raidStep(0.05);
        return [
          ...first,
          lead.hp,
          lead.x === at[0] && lead.y === at[1],
          !g.lastHit || g.lastHit.u !== lead,
          allC().some(c => c.name === lead.name),
        ];
      });
      eq(r, [true, 0, true, true, 0, true, true, false], 'the starved stay dead');
    }),
  'Pausing spends no owed time, and an ambush ends the fast sleep at once': () =>
    withPage(phone('pause'), async page => {
      await newGame(page, 0);
      await sendOut(page, { kits: 1 });
      const r = await page.evaluate(() => {
        const now = Date.now(),
          real = Date.now;
        Date.now = () => now;
        const run = trip(),
          m = run.mist;
        tripRun();
        byItself(run, false);
        // Nothing near them and nobody after them: on a slow machine the trip has gone on for a
        // while by now, and they may have met monsters.
        for (const g of run.gobs) {
          if (!g.boss) g.y = 300;
          g.aggro = null;
        }
        for (const u of run.units)
          Object.assign(u, { cast: null, dash: null, order: null, ails: [] });
        tripLook();
        R.speed = 0;
        m.owed = 5;
        const t0 = R.t;
        tripRun(true);
        const paused = [R.t - t0, m.owed];
        R.speed = 1;
        m.owed = 0;
        m.rollAt = 1e9;
        toggleCamp(R);
        const asleep = !!m.sleepUntil;
        // The hunters come in the second of the four steps.
        m.hunt = R.t + 0.08;
        m.owed = 0.05;
        const t1 = R.t;
        tripRun(true);
        const woke = [!m.sleepUntil, Math.round((R.t - t1) * 100)];
        // The last kit is spent, but tonight's camp is still theirs.
        raidHud();
        const button = !document.getElementById('rcamp').disabled;
        Date.now = real;
        return [...paused, asleep, ...woke, m.kits, button];
      });
      eq(r, [0, 5, true, true, 10, 0, true], 'pause and ambush');
    }),
  'A site too full to carry from is left alone, and a trip that ended leaves the town open': () =>
    withPage({ ...phone('site'), clock: true }, async page => {
      await newGame(page, 0);
      await sendOut(page);
      await page.evaluate(() => {
        const r = trip(),
          site = r.map.chests[0];
        for (const g of r.gobs) g.dead = true;
        for (const c of r.map.chests) c.open = c !== site;
        window.before = nextGoal(r)?.of === site;
        site.blocked = true;
        window.after = nextGoal(r)?.of === site;
        tripLook();
        raidFinish(true);
      });
      eq(await page.evaluate(() => [window.before, window.after]), [true, false], 'the site');
      // The town's hours pass while the report is still open (js/main.js, every 30 seconds).
      await page.clock.fastForward(31000);
      eq(await page.evaluate(() => [watching(), UI.busy]), [true, false], 'the town is open');
    }),
  'Those who come home wait thirty days; everyone else can go': () =>
    withPage(phone('rest'), async page => {
      await newGame(page, 3);
      const names = await sendOut(page);
      await page.evaluate(() => {
        for (const u of trip().units) u.hp = u.max = 1e6;
        trip().t = trip().mist.duration;
        UI.view = 'game';
        UI.tab = 'party';
        draw();
        S.wt += 1e4;
        tripTick();
      });
      // The report comes to the player in the town.
      await page.waitForSelector('#tripdlg[open]');
      const report = await page.textContent('#tripdlg');
      for (const n of names) ok(report.includes(n), n + ' is in the report');
      await page.click('[data-trip="close"]');
      const r = await page.evaluate(() => {
        const out = [!!S.tripReport, S.champs.length, S.champs.map(c => restLeft(c))];
        const again = tripWhy();
        const shown = document.querySelector('#game .ccw')?.textContent || '';
        S.res.food = 60;
        fight(1, true);
        out.push(!!again, !!shown, !!R);
        // The reserve can go.
        const party = S.champs;
        S.champs = S.bench.splice(0, 2);
        S.bench.push(...party);
        out.push(tripWhy());
        fight(1, true);
        out.push(!!R?.mist);
        raidFinish(true);
        raidClose();
        S.wt += 30 * 864e5;
        out.push(party.map(c => restLeft(c)).join(''));
        return out;
      });
      eq(r[2], r[2].filter(Boolean), 'they rest');
      ok(
        r[2].every(x => /^(29|30)/.test(x)),
        'for thirty days: ' + r[2],
      );
      eq([r[0], ...r.slice(3)], [false, true, true, false, '', true, ''], 'who can go');
    }),
  'A death out there is saved at once, and closing the game does not take it back': () =>
    withPage(phone('close'), async page => {
      await newGame(page, 1);
      const names = await sendOut(page);
      await page.evaluate(() => {
        const r = trip();
        S.wt += 36e5;
        tripTick();
        withBattle(r, () => {
          raidHurtUnit(r.units[1], 1e9, r.gobs[0], '');
          raidStep(0.05);
        });
      });
      // The save written the moment they fell is the one that loads.
      const raw = await page.evaluate(() => localStorage.getItem('skyhold'));
      await reloadWith(page, raw);
      await page.waitForFunction(() => window.trip?.(), {}, { timeout: 60000 });
      eq(
        await page.evaluate(() => [
          trip().units.map(u => !!u.dead),
          S.trip.team,
          S.fallen.map(f => f.n),
          allC().length,
        ]),
        [names.map((_, i) => i === 1), names.filter((_, i) => i !== 1), [names[1]], 3],
        'after closing',
      );
    }),
  'A ninety-second trip under way in an older save finishes by its own rules': () =>
    withPage(phone('older'), async page => {
      const raw = fs.readFileSync(path.join(__dirname, 'saves', '2026-12-22-a8d28f7-trip.json'));
      const old = JSON.parse(String(raw));
      await reloadWith(page, String(raw));
      await page.waitForFunction(() => window.trip?.(), {}, { timeout: 60000 });
      const r = await page.evaluate(() => {
        const run = trip(),
          m = run.mist,
          before = [m.duration, run.t >= 39.9 && run.t < 80, S.trip.team.length, m.crystals];
        tripLook();
        raidHud(true);
        const clock = document.getElementById('rtop').textContent;
        for (const u of R.units) u.hp = u.max = 1e6;
        R.t = 90;
        raidStep(0.05);
        return {
          before,
          clock,
          end: [R.over, R.won, S.champs.length, S.champs.some(c => c.restUntil)],
          // Crystals from before they were the only money do not carry over.
          crystals: before[3] === 0 && S.tripReport.crystals === m.crystals,
          gone: !S.trip && !S.mistRun,
        };
      });
      eq(r.before, [90, true, old.champs.length, r.before[3]], 'as it was');
      ok(/0:[0-5]\d/.test(r.clock), 'it counts down its seconds: ' + r.clock);
      eq([r.end, r.crystals, r.gone], [[true, true, 3, false], true, true], 'home in time');
    }),
};
for (const [w, h] of [
  [640, 360],
  [844, 390],
])
  module.exports[`The trip’s button, page, field and report fit ${w}x${h} and work by touch`] =
    () =>
      withPage({ seed: 'fit', viewport: { width: w, height: h }, touch: true }, async page => {
        await newGame(page, 1);
        const fits = async (sel, what) => {
          const bad = await page.evaluate(sel => {
            const out = [];
            for (const e of document.querySelectorAll(sel)) {
              const b = e.getBoundingClientRect();
              if (!b.width) continue;
              if (b.left < 0 || b.top < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
                out.push((e.id || e.className) + ' is off the screen');
              if (e.tagName === 'BUTTON') {
                if (b.height < 36) out.push((e.id || e.textContent) + ' is too small');
                const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
                if (top !== e && !e.contains(top))
                  out.push((e.id || e.textContent) + ' is covered');
              }
            }
            return out;
          }, sel);
          eq(bad, [], what);
          const raw = await page.evaluate(() =>
            /\b(trip|raid|map|field)\.[a-z]+\.?[a-z]*\b/i.exec(document.body.innerText),
          );
          eq(raw, null, what + ': no raw wording keys');
        };
        await page.evaluate(() => {
          S.res.food = 60;
          fight(1, true);
        });
        await page.waitForFunction(() => document.getElementById('rtop')?.textContent);
        await fits('#raid .rbar button, #raid .rtop', 'the field');
        await page.click('#rauto');
        eq(await page.evaluate(() => !!R.mist.auto), false, 'by hand');
        await page.click('#rauto');
        await page.click('#rret');
        for (const view of ['lobby', 'game']) {
          await page.evaluate(view => {
            SET.town = 'map';
            UI.view = view;
            UI.tab = 'town';
            draw();
          }, view);
          await page.waitForSelector('#tripchip:not([hidden])');
          await fits('#tripchip', 'the button in the ' + view);
        }
        await page.click('#tripchip');
        await fits('#tripdlg, #tripdlg footer button', 'the page');
        await page.click('#tripdlg [data-trip="close"]');
        await page.evaluate(() => {
          for (const u of trip().units) u.hp = u.max = 1e6;
          trip().t = trip().mist.duration;
          S.wt += 1e4;
          tripTick();
        });
        await page.waitForSelector('#tripdlg[data-kind="report"][open]');
        await fits('#tripdlg, #tripdlg footer button', 'the report');
        await page.click('#tripdlg [data-trip="close"]');
        ok(await page.locator('#tripchip').isHidden(), 'the button goes with the trip');
      });
