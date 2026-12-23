// The six visual doorsteps follow the quarter's house order. Test the street routine
// directly with the regular town grid and no optional model downloads.
const { withPage, inStreets, eq, ok } = require('./lib');

module.exports = {
  'returning from the map leaves no walk running without a Stop button': () =>
    withPage(
      {
        seed: 'mapwalk',
        calm: true,
        viewport: { width: 640, height: 360 },
        init: () => (window.SKYHOLD_PACKS = {}),
      },
      async page => {
        await page.evaluate(() => {
          SET.town = 'walk';
          S.heroAsked = true;
          summon();
          byId('town').click();
        });
        await inStreets(page);
        const got = await page.evaluate(() => {
          document.querySelector('[data-ta="places"]').click();
          document.querySelector('[data-tv="place-lodge"]').click();
          sqStep(0.05);
          const walking = SQ.arrive && SQ.path.length > 0 && !!byId('sqTime');
          document.querySelector('[data-ta="map"]').click();
          document.querySelector('[data-act="walk"]').click();
          const x = SQ.x,
            z = SQ.z;
          sqStep(0.05);
          return [walking, SET.town, SQ.arrive, SQ.path.length, x === SQ.x && z === SQ.z];
        });
        eq(got, [true, 'walk', false, 0, true], 'stays where the map was opened');
      },
    ),
  'a conversation keeps only the person being greeted outside at bedtime': () =>
    withPage(
      {
        seed: 'bedtime',
        calm: true,
        viewport: { width: 640, height: 360 },
        init: () => (window.SKYHOLD_PACKS = {}),
      },
      async page => {
        await page.evaluate(() => {
          SET.town = 'walk';
          S.heroAsked = true;
          summon();
          byId('town').click();
        });
        await inStreets(page);
        const got = await page.evaluate(() => {
          const guests = allC().filter(c => c !== TW.you.c);
          S.manaCrystals = 3000;
          quarterTrip(true, 168);
          guests.forEach((c, i) => giveHome(i, c));
          const atHour = h => {
            setWorld(new Date(2026, 5, 12, h).getTime());
            socialHour(worldNow());
            draw();
          };
          atHour(18);
          const before = TW.men.length,
            friend = TW.men[1];
          sqStand(friend.x, friend.z);
          sqMeet(friend);
          document.querySelector('[data-ta="chat"]').click();
          atHour(22);
          const during = TW.men.length,
            talking = TW.sel?.m === friend;
          document.querySelector('[data-ta="bye"]').click();
          draw();
          const after = TW.men.length;
          const walkAs = c => {
            document.querySelector('[data-ta="pick"]').click();
            Array.from(document.querySelectorAll('[data-ta="who"]'))
              .find(b => b.dataset.tv === c.name)
              .click();
          };
          const hero = TW.you.c;
          walkAs(friend.c);
          walkAs(hero);
          draw();
          return [before, during, talking, after, TW.men.length];
        });
        eq(got, [3, 2, true, 1, 1], 'only the player stays out after goodbye or changing walkers');
      },
    ),
  'a worker and spouse meet at their own doorstep, then head out again at dawn': () =>
    withPage(
      {
        seed: 'homeward',
        calm: true,
        viewport: { width: 640, height: 360 },
        init: () => (window.SKYHOLD_PACKS = {}),
      },
      async page => {
        await page.evaluate(() => {
          SET.town = 'walk';
          S.heroAsked = true;
          summon();
          S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [S.champs[1].name] };
          byId('town').click();
        });
        await inStreets(page);
        const got = await page.evaluate(() => {
          cancelAnimationFrame(TW.raf);
          const [worker, walker] = allC().filter(c => c !== TW.you.c);
          walker.idle = { k: 'wander', h: 3 };
          Object.assign(resident(worker), { partner: walker.name, married: true });
          Object.assign(resident(walker), { partner: worker.name, married: true });
          S.manaCrystals = 1500;
          quarterTrip(true, 168);
          giveHome(0, worker);
          setWorld(new Date(2026, 5, 12, 18).getTime());
          socialHour(worldNow());
          draw();
          const supperGuests = TW.men.length;
          const pair = S.quarter.homes[0],
            results = [],
            step = phase => {
              TW.phase = phase;
              TW.second = Math.floor(Date.now() / 1000);
              folkStep(0.05);
            };
          let blockedSteps = 0;
          for (let i = 0; i < ROWS.length; i++) {
            S.quarter.homes.fill(null);
            S.quarter.homes[i] = pair;
            TW.men = [TW.you];
            folkPeople();
            const people = TW.men.filter(m => !m.mine),
              [a, b] = people;
            for (const m of people) Object.assign(m, { x: 0, z: 11 });
            step('dusk');
            step('dusk');
            const left = people.every(m => m.duty === 'toHome' && m.path.length);
            for (let j = 0; j < 1500 && (a.path.length || b.path.length); j++) {
              step('dusk');
              if (people.some(m => blocked(m.x, m.z))) blockedSteps++;
            }
            step('dusk');
            const [x, z] = ROWS[i],
              home = people.every(m => Math.hypot(m.x - x, m.z - z) < 2.5 && m.pose === 'Eat'),
              together =
                Math.hypot(a.x - b.x, a.z - b.z) > 0.8 &&
                a.face?.[0] === b.x &&
                b.face?.[0] === a.x;
            step('night');
            const resting = people.every(m => m.pose === 'Sit' && !m.path.length);
            step('dawn');
            step('dawn');
            results.push([left, home, together, resting, people.every(m => m.path.length > 0)]);
          }
          setWorld(new Date(2026, 5, 12, 22).getTime());
          socialHour(worldNow());
          draw();
          const asleep = TW.men.length;
          setWorld(new Date(2026, 5, 13, 18).getTime());
          socialHour(worldNow());
          draw();
          const nextEvening = TW.men.length;
          worker.jail = { at: worldNow() + 864e5, debt: 500 };
          S.trip = { team: [walker.name] };
          folkPeople();
          return {
            results,
            blockedSteps,
            remaining: TW.men.length,
            counts: [supperGuests, asleep, nextEvening],
          };
        });
        ok(got.results.length === 6, 'all six homes');
        got.results.forEach((r, i) => eq(r, [true, true, true, true, true], 'home ' + i));
        eq(got.blockedSteps, 0, 'no walls crossed');
        eq(got.counts, [3, 1, 3], 'homeowners come outside for supper each evening');
        eq(got.remaining, 1, 'only the player left on the street');
      },
    ),
};
