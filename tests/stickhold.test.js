const { withPage, newGame, restThumb, eq, ok } = require('./lib');
// A battle moves at most 0.05 s for each picture drawn, and a very slow machine draws only one or two a
// second: whatever waits for a cast or a walk gets this long.
const LONG = 90000;
const phone = { seed: 'steady-thumb', viewport: { width: 640, height: 360 }, touch: true };

function start() {
  SET.t3d = false;
  S.heroAsked = true;
  summon();
  fight(1);
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  R.speed = 1;
  raidSelect(R.units.find(u => u.beh === 'healer'));
  // Notes the leader on every drawn frame, in window.seen.
  window.watchLead = () => {
    window.seen = [];
    const look = () => {
      const u = R.lead;
      window.seen.push({
        t: R.t,
        y: u.y,
        cast: !!u.cast,
        mp: u.mp,
        evade: u.evadeUntil || 0,
        dest: !!R.dest,
      });
      requestAnimationFrame(look);
    };
    look();
  };
}

async function hold(page) {
  await page.mouse.move(90, 200);
  await page.mouse.down();
  await page.mouse.move(90, 150);
  ok(await page.evaluate(() => !!R.dest), 'first step');
}

// Two fingers on the screen: the thumb, and another that taps.
async function fingers(page) {
  const input = await page.context().newCDPSession(page);
  return {
    thumb: [90, 150, 0],
    touch: (type, ...at) =>
      input.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: at.map(([x, y, id]) => ({ x, y, id })),
      }),
    middle: q =>
      page.evaluate(q => {
        const r = document.querySelector(q).getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      }, q),
  };
}

module.exports = {
  'a stationary thumb keeps the chosen leader and party walking until release': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const y = await page.evaluate(() => R.units.map(u => u.y));
      await hold(page);
      // The battle moves at most 0.05 s per drawn frame, so a slow machine that draws few frames
      // walks the party slower in real time: give it room.
      await page.waitForFunction(
        orig => R.lead.beh === 'healer' && R.units.every((u, i) => u.y < orig[i] - 90),
        y,
        { timeout: LONG },
      );
      await page.mouse.up();
      const stop = await page.evaluate(() => [R.lead.y, R.t]);
      await page.waitForFunction(t => R.t > t + 0.8, stop[1]);
      eq(
        await page.evaluate(() => [R.lead.y, !R.dest]),
        [stop[0], true],
        'release stops the march',
      );
    }),
  'held movement yields to another command, and waits out a cast, a dodge or the start of a fight':
    () =>
      withPage(phone, async page => {
        await page.evaluate(start);
        // Advance just the battle clock so normal AI cannot complete an order during the check.
        await page.evaluate(() => cancelAnimationFrame(R.raf));
        for (const action of ['order', 'cast', 'dodge', 'ambush', 'destination', 'blur', 'scene']) {
          await hold(page);
          const result = await page.evaluate(async action => {
            const u = R.units.find(u => u !== R.lead);
            const token = { x: 300, y: 1500 };
            if (action === 'order') u.order = token;
            if (action === 'cast') u.cast = token;
            if (action === 'dodge') u.dash = token;
            if (action === 'ambush') {
              R.gobs[0].aggro = true;
              delveStep(0.02);
              R.gobs[0].aggro = false;
            }
            if (action === 'destination') R.dest = token;
            if (action === 'blur') window.dispatchEvent(new Event('blur'));
            if (action === 'scene') byId('raid').hidden = true;
            R.t += 0.3;
            await new Promise(requestAnimationFrame);
            const waits = ['cast', 'dodge', 'ambush'].includes(action),
              order = u.order,
              stopped = action === 'destination' ? R.dest === token : !R.dest,
              kept =
                action === 'order'
                  ? order === token
                  : action === 'cast'
                    ? u.cast === token
                    : action === 'dodge'
                      ? u.dash === token
                      : true;
            byId('raid').hidden = false;
            u.cast = u.order = u.dash = null;
            R.dest = null;
            // Once it is over the thumb, still down, walks again after a cast, a dodge or a fight's start only.
            R.t += 0.3;
            await new Promise(requestAnimationFrame);
            const again = !!R.dest === waits;
            R.dest = null;
            return kept && stopped && again;
          }, action);
          await page.mouse.up();
          ok(result, action);
        }
      }),
  'in a fight the thumb steps the leader aside while a friend casts or gathers': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const r = await page.evaluate(async () => {
        cancelAnimationFrame(R.raf);
        const L = R.lead,
          u = R.units.find(u => u !== L),
          g = R.gobs[0];
        Object.assign(g, { x: L.x, y: L.y + 60, spawnAt: 0, aggro: true });
        R.fightWas = true;
        // The thumb goes up; what each picture and a third of a second of the battle do then.
        const held = async how => {
          const was = { cast: (u.cast = how.cast || null) };
          u.order = null;
          stickMarch(null);
          R.dest = null;
          stickMarch([0, -1]);
          if (how.order) u.order = how.order;
          for (let i = 0; i < 3; i++) {
            R.t += 0.25;
            await new Promise(requestAnimationFrame);
          }
          return [!!R.dest, u.cast === was.cast];
        };
        const out = {
          cast: await held({ cast: { end: 1e9 } }),
          gather: await held({ order: { k: 'attack', g, gather: true } }),
          order: await held({ order: { k: 'attack', g } }),
        };
        stickMarch(null);
        return out;
      });
      eq(r.cast, [true, true], 'the leader walks, the friend casts on');
      eq(r.gather, [true, true], 'Gather leaves the leader to the thumb');
      eq(r.order, [false, true], 'an order the player gave ends the walk, as ever');
    }),
  'the leader falls: the next one walks on under a thumb that stays down': () =>
    withPage(phone, async page => {
      await newGame(page);
      await page.evaluate(start);
      await hold(page);
      await page.waitForFunction(() => R.t > 0.6);
      // (As a blow would: the fight finds them with no health left.)
      await page.evaluate(() => {
        window.fell = R.lead;
        Object.assign(window.fell, { hp: 0, dead: true });
      });
      await page.waitForFunction(() => R.lead !== window.fell);
      const from = await page.evaluate(() => R.lead.y);
      await page.waitForFunction(y => R.lead.y < y - 60, from, { timeout: LONG });
      eq(await page.evaluate(() => !R.lead.dead && !!R.dest), true, 'still on their way');
      await page.mouse.up();
      await page.waitForFunction(() => !R.dest);
    }),

  'a new leader walks at once under a thumb that stays down': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const { touch, middle, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      const n = await page.evaluate(() => R.units.findIndex(u => u !== R.lead)),
        face = [...(await middle(`[data-ru="${n}"]`)), 1];
      await touch('touchStart', thumb, face);
      await touch('touchEnd', face);
      await page.waitForFunction(n => R.lead === R.units[n], n);
      const y = await page.evaluate(() => R.lead.y);
      await page.waitForFunction(y => R.dest && R.lead.y < y - 90, y, { timeout: LONG });
      await touch('touchEnd', thumb);
      await page.waitForFunction(() => !R.dest);
    }),
  'a long heal is cast in full under a held thumb, and then the party walks on': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      await page.evaluate(() => {
        const u = R.lead;
        u.c.heals = ['grace'];
        u.mp = u.mmax = 200;
        R.units.find(o => o !== u).hp = 1;
        raidHud();
        window.watchLead();
        // (A slow phone, that gets round to the lifted finger late: still a quick tap.)
        byId('rwheel').addEventListener('pointerup', () => {
          const end = performance.now() + 700;
          while (performance.now() < end);
        });
      });
      const { touch, middle, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      const spell = [...(await middle('[data-ra="h:grace"]')), 1];
      // (Sent together: on a slow machine a pause between them would make it a long press.)
      await Promise.all([touch('touchStart', thumb, spell), touch('touchEnd', spell)]);
      await page.waitForFunction(() => R.lead.cast);
      // A thumb is never quite still.
      for (let i = 0; i < 6; i++) await touch('touchMove', [90 + (i % 2), 150, 0]);
      await page.waitForFunction(() => R.healed > 0 && !R.lead.cast, null, { timeout: LONG });
      const y = await page.evaluate(() => R.lead.y);
      await page.waitForFunction(y => R.lead.y < y - 90, y, { timeout: LONG });
      await touch('touchEnd', thumb);
      const r = await page.evaluate(() => {
        const c = window.seen.filter(s => s.cast),
          k = HEAL_SKILLS.grace,
          // (The mana as the cast ended: walking on in peace, it slowly comes back.)
          done = window.seen[window.seen.indexOf(c[c.length - 1]) + 1];
        return {
          full: c[c.length - 1].t - c[0].t > k.cast - 0.3,
          stood: c.slice(1).every(s => s.y === c[1].y && !s.dest),
          mana: Math.round(200 - done.mp) === k.mp,
          once: R.casts.cast,
        };
      });
      eq(r, { full: true, stood: true, mana: true, once: 1 }, 'the cast');
    }),
  'on a trip into the Mist too, a held thumb waits for a cast and then leads on': () =>
    withPage(phone, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        R.mist.hunt = R.mist.rollAt = 1e9;
        const u = R.units.find(u => u.beh === 'healer');
        raidSelect(u);
        u.c.heals = ['grace'];
        u.mp = u.mmax = 200;
        R.units.find(o => o !== u).hp = 1;
      });
      const { touch, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest && !R.mist.auto);
      eq(await page.evaluate(() => raidCast(R.lead, 'h:grace')), '', 'cast');
      await page.waitForFunction(() => R.healed > 0 && !R.lead.cast, null, { timeout: LONG });
      const at = await page.evaluate(() => [R.lead.x, R.lead.y]);
      await page.waitForFunction(
        ([x, y]) => R.dest && Math.hypot(R.lead.x - x, R.lead.y - y) > 60,
        at,
        { timeout: LONG },
      );
      await touch('touchEnd', thumb);
      await page.waitForFunction(() => !R.dest);
    }),
  'a dodge runs its course under a held thumb, and then the party walks on': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      await page.evaluate(() => {
        // A monster awake close by, that never reaches anyone.
        const g = R.gobs[0];
        R.fightWas = true;
        Object.assign(g, { x: R.lead.x, y: R.lead.y + 60, spd: 0, spawnAt: 0, aggro: true });
        g.atk = 0;
        window.watchLead();
      });
      const { touch, middle, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      // The other thumb slides down on the big attack button.
      const [x, y0] = await middle('#rwheel .rwb.big');
      await touch('touchStart', thumb, [x, y0, 1]);
      for (const d of [15, 30, 45]) await touch('touchMove', thumb, [x, y0 + d, 1]);
      await touch('touchEnd', [x, y0 + 45, 1]);
      await page.waitForFunction(() => R.lead.evadeUntil > 0);
      const y = await page.evaluate(() => R.lead.y);
      await page.waitForFunction(y => R.dest && R.lead.y < y - 90, y, { timeout: LONG });
      await touch('touchEnd', thumb);
      const r = await page.evaluate(() => {
        const until = R.lead.evadeUntil,
          during = window.seen.filter(s => s.evade > s.t);
        return [
          during.length > 0 && during.slice(1).every(s => !s.dest),
          R.lead.readyStep - until > 3.7, // (4 seconds from its start, as ever)
        ];
      });
      eq(r, [true, true], 'nobody marches during it, and its wait is the same');
    }),
  'a held thumb still leads after the phone hangs for a moment on a trip': () =>
    withPage(phone, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        R.mist.hunt = R.mist.rollAt = 1e9;
      });
      const { touch, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest && !R.mist.auto);
      // A trip keeps real time, so the short step a thumb renews is long over by the next picture.
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          const t = performance.now();
          while (performance.now() - t < 2500);
        });
        const at = await page.evaluate(() => [R.lead.x, R.lead.y]);
        await page.waitForFunction(
          ([x, y]) => R.dest && Math.hypot(R.lead.x - x, R.lead.y - y) > 60,
          at,
          { timeout: LONG },
        );
      }
      await touch('touchEnd', thumb);
      await page.waitForFunction(() => !R.dest);
    }),
  'held arrow keys wait for a cast too, then walk on; the new leader walks at once': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      await page.evaluate(() => {
        R.lead.c.heals = ['grace'];
        R.lead.mp = R.lead.mmax = 200;
        R.units.find(o => o !== R.lead).hp = 1;
        window.watchLead();
      });
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(() => !!R.dest);
      eq(await page.evaluate(() => raidCast(R.lead, 'h:grace')), '', 'cast');
      await page.keyboard.down('ArrowUp'); // (the key repeats while it is held)
      await page.waitForFunction(() => R.healed > 0 && !R.lead.cast, null, { timeout: LONG });
      ok(
        await page.evaluate(() => {
          const c = window.seen.filter(s => s.cast);
          return c[c.length - 1].t - c[0].t > HEAL_SKILLS.grace.cast - 0.3;
        }),
        'the whole cast',
      );
      const walks = async why => {
        const y = await page.evaluate(() => R.lead.y);
        await page
          .waitForFunction(y => R.lead.y < y - 90, y, { timeout: LONG })
          .catch(() => ok(false, why));
      };
      await walks('after the cast');
      const n = await page.evaluate(() => R.units.findIndex(u => u !== R.lead));
      await page.keyboard.press(String(n + 1));
      eq(await page.evaluate(n => R.lead === R.units[n], n), true, 'a new leader');
      await walks('after changing leader');
      await page.keyboard.up('ArrowUp');
      await page.waitForFunction(() => !R.dest);
    }),
  'a cancelled touch drops the held movement': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const input = await page.context().newCDPSession(page);
      const touch = (type, y) =>
        input.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 90, y }] : [] });
      await touch('touchStart', 200);
      await touch('touchMove', 150);
      ok(await page.evaluate(() => !!R.dest), 'touch started');
      await touch('touchCancel');
      // A slow machine may handle the cancel a frame later: wait for it rather than look once.
      ok(
        await page
          .waitForFunction(() => !R.dest && !document.querySelector('.stick:not([hidden])'))
          .then(() => true)
          .catch(() => false),
        'touch cancelled',
      );
    }),
  'the first tap after walking counts, and so does a second finger while the thumb walks': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const input = await page.context().newCDPSession(page),
        touch = (type, ...at) =>
          input.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: at.map(([x, y, id]) => ({ x, y, id })),
          }),
        middle = q =>
          page.evaluate(q => {
            const r = document.querySelector(q).getBoundingClientRect();
            return [r.x + r.width / 2, r.y + r.height / 2];
          }, q),
        thumb = [90, 150, 0],
        walk = async () => {
          await touch('touchStart', [90, 200, 0]);
          await touch('touchMove', thumb);
          await page.waitForFunction(() => !!R.dest);
          // The thumb rests before it lets go: the browser takes a quick flick for a throw, and
          // the next tap for the finger that stops it, with no click.
          await restThumb(page, () => touch('touchMove', thumb));
        };
      await page.evaluate(() => {
        raidHud();
        window.clicks = 0;
        byId('rmapb').addEventListener('click', () => window.clicks++);
      });
      await walk();
      await touch('touchEnd', thumb);
      await page.tap('#rmapb');
      // (A tap's click comes a moment after the finger is up: wait for it.)
      const opens = why =>
        page
          .waitForFunction(() => !byId('rmini').hidden)
          .catch(() => {
            throw new Error('the map did not open: ' + why);
          });
      await opens('the first tap after walking');
      await page.tap('#rmapx');
      await page.waitForFunction(() => byId('rmini').hidden);
      // The thumb stays down; another finger taps.
      await walk();
      const map = [...(await middle('#rmapb')), 1];
      await touch('touchStart', thumb, map);
      await touch('touchEnd', map);
      await opens('a second finger');
      eq(await page.evaluate(() => window.clicks), 2, 'one tap, one click');
      await touch('touchEnd', thumb);
      await page.tap('#rmapx');
      await page.waitForFunction(() => byId('rmini').hidden);
      await walk();
      const n = await page.evaluate(() => R.units.findIndex(u => u !== R.lead)),
        face = [...(await middle(`[data-ru="${n}"]`)), 1];
      await touch('touchStart', thumb, face);
      await touch('touchEnd', face);
      await page.waitForFunction(n => R.lead === R.units[n], n);
      await touch('touchEnd', thumb);
    }),
  "a slide that starts on a monster's card works the stick, and a tap on it closes it": () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const { touch, middle } = await fingers(page);
      await page.evaluate(() => infoShow(R.gobs[0]));
      const [x, y] = await middle('#rinfo');
      await touch('touchStart', [x, y, 0]);
      await touch('touchMove', [x, y - 20, 0]);
      await touch('touchMove', [x, y - 45, 0]);
      await page.waitForFunction(() => !!R.dest);
      await page.waitForTimeout(300);
      await touch('touchEnd', [x, y - 45, 0]);
      await page.waitForFunction(() => !R.dest);
      ok(await page.evaluate(() => !byId('rinfo').hidden), 'the card stays after a slide');
      await page.tap('#rinfo');
      await page.waitForFunction(() => byId('rinfo').hidden);
    }),
  'opening the pack puts the stick away, though the thumb stays down': () =>
    withPage(phone, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        R.mist.hunt = R.mist.rollAt = 1e9;
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        byItself(R, false);
      });
      const { touch, middle, thumb } = await fingers(page),
        stick = () =>
          page.evaluate(() => !!document.querySelector('.stick')?.getClientRects().length);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      ok(await stick(), 'the stick shows');
      const pack = [...(await middle('#rpack')), 1];
      await touch('touchStart', thumb, pack);
      await touch('touchEnd', pack);
      await page.waitForFunction(() => packIsOpen());
      await page.waitForFunction(() => document.querySelector('.stick').hidden);
      await touch('touchEnd', thumb);
      await page.tap('#rpackx');
      await page.waitForFunction(() => !packIsOpen());
    }),
  "in a town's defense a steady thumb keeps the picked champion walking, until another order": () =>
    withPage(phone, async page => {
      await newGame(page, 1);
      await page.evaluate(() => {
        SET.t3d = false;
        S.breakQ = 1;
        startDefense();
        byId('rgo').click();
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        R.speed = 1;
        window.one = R.units[0];
        Object.assign(window.one, { x: R.map.w / 2, y: R.map.h / 2 });
        raidSelect(window.one);
      });
      const y = await page.evaluate(() => window.one.y),
        { touch, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      // (One step is 48.)
      await page.waitForFunction(y => window.one.y < y - 120, y);
      const kept = await page.evaluate(async () => {
        const order = (window.one.order = { k: 'attack', g: R.gobs[0] });
        cancelAnimationFrame(R.raf);
        await new Promise(ok => setTimeout(ok, 600));
        return window.one.order === order;
      });
      ok(kept, 'an order to attack stays');
      await touch('touchEnd', thumb);
    }),
  'every button takes a tap while the other thumb is on the stick, and a disabled one none': () =>
    withPage(phone, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        S.heroAsked = true;
        summon();
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        R.mist.hunt = R.mist.rollAt = 1e9;
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        byItself(R, false);
        const c = R.lead;
        R.mist.contract = { kind: 'rescue', title: 'x', reward: 1, x: c.x, y: c.y, done: false };
        // (They walk at a crawl under the held thumb: whoever walks away from the party's
        // question passes it by, and on a slow machine the taps below come seconds apart.)
        for (const u of R.units) u.spd = 1;
        R.mist.kits = 0;
        raidHud();
        window.camps = 0;
        byId('rcamp').addEventListener('click', () => window.camps++);
      });
      const { touch, middle, thumb } = await fingers(page),
        tap = async q => {
          const at = [...(await middle(q)), 1];
          await touch('touchStart', thumb, at);
          await touch('touchEnd', at);
        };
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      await tap('#rcamp');
      // (They ask as they set off from the job's place: js/finds.js.)
      await page.waitForSelector('#finddlg.field [data-ans="escort"]:not(:disabled)');
      await tap('#finddlg [data-ans="escort"]');
      await page.waitForFunction(() => R.mist.contract.done);
      eq(await page.evaluate(() => window.camps), 0, 'camping with no kit');
      await tap('#rauto');
      await page.waitForFunction(() => R.mist.auto);
      await tap('#rret');
      await page.waitForFunction(() => !R);
      await touch('touchEnd', thumb);
    }),
  'a potion is chosen and drunk while the other thumb walks': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      await page.evaluate(() => {
        const c = R.lead.c;
        c.inv = Array(10).fill(null);
        c.inv[0] = { k: 'potionS', q: 2 };
        c.inv[1] = { k: 'potion', q: 2 };
        R.lead.hp = 5;
        raidHud(true);
      });
      const { touch, middle, thumb } = await fingers(page),
        tap = async q => {
          const at = [...(await middle(q)), 1];
          // (Sent together: held 0.4 s, a potion's button would only show what it does.)
          await Promise.all([touch('touchStart', thumb, at), touch('touchEnd', at)]);
        },
        left = () => page.evaluate(() => R.lead.c.inv.slice(0, 2).map(it => it?.q || 0));
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      await tap('.rwb.pot[data-rb]');
      await page.waitForFunction(() => R.lead.c.inv[0].q === 1, null, { timeout: LONG });
      await tap('.potx');
      await tap('[data-pot=potion]');
      eq(await left(), [1, 2], 'choosing drinks nothing');
      await page.evaluate(() => {
        R.lead.hp = 5;
        R.lead.bagCd = 0;
      });
      await tap('.rwb.pot[data-rb]');
      await page.waitForFunction(() => R.lead.c.inv[1].q === 1, null, { timeout: LONG });
      ok(await page.evaluate(() => !!R.dest), 'the walk was never broken off');
      await touch('touchEnd', thumb);
    }),
  'calling everyone together does not stop a leader who is being steered': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      // One monster after them, off to the side, that neither falls nor walks.
      await page.evaluate(() => {
        const g = R.gobs[0],
          { x, y } = R.lead;
        Object.assign(g, { x: x + 90, y, spd: 0, atk: 0, hp: 1e6, max: 1e6, spawnAt: 0 });
        g.aggro = true;
        R.units.forEach(u => (u.hp = u.max = 1e6));
        // (Awake already: what they set out in is no ambush.)
        raidStep(0.01);
        raidHud();
      });
      const { touch, middle, thumb } = await fingers(page);
      await touch('touchStart', [90, 200, 0]);
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      const tap = [...(await middle('#rgather')), 1];
      await touch('touchStart', thumb, tap);
      await touch('touchEnd', tap);
      const from = await page.waitForFunction(
          () => R.units.some(u => u.order?.gather) && [R.lead.y, R.t],
          null,
          { timeout: LONG },
        ),
        [y, since] = await from.jsonValue();
      // Two seconds on, still walking.
      const at = await page.waitForFunction(t => R.t > t && [R.lead.y, !!R.dest], since + 2, {
        timeout: LONG,
      });
      const [now, going] = await at.jsonValue();
      ok(going && now < y - 60, `on the way: ${y} to ${now}`);
      await touch('touchEnd', thumb);
    }),
};
