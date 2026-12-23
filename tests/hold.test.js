const { withPage, started, eq, ok } = require('./lib');
const phone = { seed: 'new-hold', viewport: { width: 640, height: 360 } };
function setup() {
  S.heroAsked = true;
  SET.t3d = false;
  SET.town = 'map';
  summon();
  S.manaCrystals = 200;
  Object.assign(S.res, { wood: 40, stone: 40, herbs: 10 });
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
      await press('[data-j=buy][data-value="wood 2"]');
      await press('[data-j=sell][data-value="stone 10"]');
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
            [S.res.wood, S.res.stone, S.market.stone.level < 1],
            a.life.married,
            b.life.married,
            ledger().decor,
            Object.values(S.furn).reduce((a, b) => a + b, 0),
          ];
        }),
        [75, 3, [35, 28, true], true, true, ['garden'], 1],
        'journal reload',
      );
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
