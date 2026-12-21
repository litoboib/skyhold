const { withPage, started, eq, ok } = require('./lib');
const phone = { seed: 'new-hold', viewport: { width: 360, height: 640 } };
function setup() {
  S.heroAsked = true;
  SET.t3d = false;
  SET.town = 'map';
  summon();
  Object.assign(S.res, { gold: 40, wood: 40, stone: 40, herbs: 10 });
  S.champs[0].pers = 'Stubborn';
}
module.exports = {
  'journal promises, furniture, market stock and marriage persist on a phone': () =>
    withPage(phone, async page => {
      await page.evaluate(setup);
      const press = sel => page.click(sel, { timeout: 4000 });
      await press('#journal-open');
      for (const tab of ['Gazette', 'Heroes', 'Square', 'Bonds', 'Market', 'Quests']) {
        await press('[data-j=tab][data-value=' + tab + ']');
        ok(
          await page.evaluate(() => {
            const m = byId('journal').querySelector('main');
            return m.scrollWidth <= m.clientWidth && m.clientHeight > 150;
          }),
          'fits ' + tab,
        );
      }
      for (const key of ['accept', 'train', 'claim', 'room']) await press('[data-j=' + key + ']');
      await press('[data-value=Market]');
      await press('[data-j=buy][data-value=wood]');
      await press('[data-value=Square]');
      await press('[data-j=build][data-value=garden]');
      await page.evaluate(() => {
        const [a, b] = S.champs;
        relAdd(a.name, b.name, 90);
        townAction('claim', a);
      });
      await press('[data-value=Bonds]');
      await press('[data-j=court]');
      ok(
        await page.evaluate(() => {
          const [a, b] = S.champs;
          a.life.since = b.life.since = dayId() - 2;
          townAction('vows', a, b);
          return save();
        }),
        'save',
      );
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => {
          const [a, b] = S.champs;
          return [
            a.life.coin,
            ledger().rep,
            quote('wood').supply,
            a.life.married,
            b.life.married,
            ledger().decor,
            Object.values(S.furn).reduce((a, b) => a + b, 0),
          ];
        }),
        [4, 3, 7, true, true, ['garden'], 1],
        'journal reload',
      );
    }),
  'level one warnings lock on, dodges move, linked strikes cool down and wounds heal': () =>
    withPage(phone, async page => {
      await page.evaluate(setup);
      const result = await page.evaluate(() => {
        fight(1);
        cancelAnimationFrame(R.raf);
        R.units.forEach((u, i) =>
          Object.assign(u, { x: 450 + i * 40, y: 1800, manual: true, cd: 9 }),
        );
        const [a, b] = R.units,
          g = R.gobs[0];
        // Isolate the captain so unrelated attacks cannot mask a successful dodge.
        R.gobs = [g];
        Object.assign(g, { x: 460, y: 1800, captain: true, rng: 0, aggro: true, cd: 0, hp: 9999 });
        R.sel = a;
        g.threat.set(a, 100);
        raidStep(0.05);
        const zone = g.windup,
          hp = a.hp;
        if (!zone) return ['no warning'];
        raidDodge();
        const dest = a.dash;
        raidDodge();
        const locked = !!dest && dest === a.dash;
        for (let i = 0; i < 26; i++) raidStep(0.05);
        const dodged = rdist(a, zone) > zone.radius && hp === a.hp && !g.windup;
        relAdd(a.name, b.name, 90);
        g.lastHit = null;
        g.comboAt = 0;
        raidHurtGob(g, 10, a, '');
        raidHurtGob(g, 10, b, '');
        const cd = g.comboAt;
        raidHurtGob(g, 10, a, '');
        const linked = cd > R.t && cd === g.comboAt;
        a.hp = 1;
        raidFinish(false, true);
        const injured = a.c.recoveringUntil > worldNow();
        townAction('treat', a.c);
        return [locked, dodged, linked, injured, !a.c.recoveringUntil];
      });
      eq(result, [true, true, true, true, true], 'combat');
    }),
  'five Goblin Town wins name a weapon and a funeral never restores its bearer': () =>
    withPage(phone, async page => {
      await page.evaluate(setup);
      const name = await page.evaluate(() => {
        const c = S.champs[0];
        c.eq ||= {};
        c.eq.main = { k: 'weapon1h', b: 'sword', p: 1, n: 'Old blade' };
        for (let i = 0; i < 5; i++)
          runResult(
            true,
            S.champs.map(x => ({ ...x, hp: 20 })),
            1,
          );
        if (!c.eq.main.saga.title) throw Error('no title');
        runResult(
          false,
          S.champs.map(x => ({ ...x, hp: x === c ? 0 : 20 })),
          1,
        );
        townAction('honor', null, null, c.name);
        townAction('honor', null, null, c.name);
        save();
        return c.name;
      });
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(
          n => [
            allC().some(c => c.name === n),
            ledger().honors.filter(h => h.held && h.weapon.includes('Old blade')).length,
          ],
          name,
        ),
        [false, 1],
        'hall',
      );
    }),
};
module.exports['class equipment renders, activity poses reset, and reduced motion holds still'] =
  () =>
    withPage(phone, async page => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.evaluate(() => {
        SET.anim = true;
        SET.t3d = true;
        S.heroAsked = true;
        summon();
        t3Ensure();
      });
      await require('./lib').wait3d(page);
      const result = await page.evaluate(() => {
        const checks = [];
        for (const role of Object.keys(WIELD)) {
          const key = WIELD[role].start;
          const c = {
            ...S.champs[0],
            role: CLASSES.includes(role) ? 'damage' : role,
            cls: CLASSES.includes(role) ? role : null,
            eq: { main: { b: key, k: BASES[key]?.k || key } },
          };
          const m = { c, x: 10, y: 20 },
            f = t3Man(m);
          let held = 0;
          f.o.traverse(o => {
            if (o.userData.held) held++;
          });
          if (!held) checks.push(role);
          for (const pose of ['Sit', 'Work', 'Sleep', 'Eat']) {
            m.pose = pose;
            townMotion(f, m, 1, 0.4, true);
            if (!f.undoPose) checks.push(pose);
          }
          SET.anim = false;
          townMotion(f, m, 1, 0.1, true);
          if (f.undoPose || f.o.position.y !== 0) checks.push('reset');
          SET.anim = true;
          T3.scene.remove(f.g);
          t3Free(f.g);
        }
        return checks;
      });
      eq(result, [], 'rig checks');
    });
module.exports['workers earn wages, buy furniture once, and illness pauses their shift'] = () =>
  withPage(phone, async page => {
    await page.evaluate(setup);
    const counts = await page.evaluate(() => {
      const c = S.champs[0],
        at = h => new Date(2026, 0, 2, h).getTime();
      S.lodge ||= { rooms: [], chefs: [], hp: 10 };
      S.lodge.chefs = [c.name];
      socialHour(at(12));
      const a = resident(c);
      a.illUntil = at(18);
      socialHour(at(17));
      const wage = a.coin;
      S.lodge.chefs = [];
      a.illUntil = 0;
      a.coin = 8;
      socialHour(at(14));
      socialHour(at(14));
      return [wage, a.coin, !!a.room, Object.values(S.furn).reduce((a, b) => a + b, 0)];
    });
    eq(counts, [2, 4, true, 1], 'wallet');
  });
