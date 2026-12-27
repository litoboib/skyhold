// Champion screens whose rules live in units.js: dissolving into essence, star promotion and the
// "all lost" screen.
const { withPage, newGame, started, ok, eq } = require('./lib');
const PHONE = { viewport: { width: 640, height: 360 }, touch: true, seed: 'units' };
// Opens a champion's page as the player finds it, with everyone ready for promotion.
const ready = () => {
  S.manaCrystals = 5000;
  S.res.essence = 5000;
  allC().forEach(c => Object.assign(c, { star: 1, fl: 30 }));
  UI.view = 'game';
};

// Answers the question on screen (js/ask.js), once it takes taps.
async function answer(page, what) {
  await page.waitForSelector('#ask[open]');
  await page.waitForTimeout(600); // it ignores taps meant for the button underneath
  await page.click(`#ask [data-ask=${what}]`);
}
module.exports = {
  'the Skills page shows each skill with its own picture': () =>
    withPage(async page => {
      await newGame(page);
      const n = await page.evaluate(async () => {
        const c = S.champs[0],
          pics = [];
        c.heals = Object.keys(HEAL_SKILLS);
        c.dskills = Object.keys(DPS_SKILLS);
        Object.assign(c, { cls: 'Mage', lv: 100 });
        Object.assign(UI, { tab: 'units', ugrid: false, usel: 0, utab: 'skills' });
        const look = set => {
          Object.assign(c, set);
          draw();
          document
            .querySelectorAll('#units td .iart')
            .forEach(i => pics.push(i.getAttribute('src')));
        };
        for (const el of Object.keys(MAGE_SPELLS)) look({ role: 'damage', el });
        look({ role: 'healer' });
        look({ role: 'tank', tskills: Object.keys(TANK_SKILLS) });
        for (const role of ['enhancer', 'sabotager']) look({ role, sskills: SKILLS[role] });
        // (a drawing with a slip in it does not load, and this stops with an error)
        for (const src of pics) await Object.assign(new Image(), { src }).decode();
        return [
          new Set(pics).size,
          // (5: the healer's Shield Bubble and the tank's four)
          5 +
            c.heals.length +
            c.dskills.length +
            Object.keys(TANK_SKILLS).length +
            Object.values(MAGE_SPELLS).flat().length +
            Object.values(SKILLS).flat().length,
        ];
      });
      eq(n[0], n[1], 'different pictures');
    }),
  'dissolving a reserve champion gives essence and tells the player': () =>
    withPage(async page => {
      await newGame(page, 4);
      const had = await page.evaluate(() => {
        const c = (window.who = S.bench[0]);
        UI.tab = 'synth';
        UI.syF = [];
        draw();
        document.querySelector(`[data-syf="${c.name}"]`).click();
        byId('sygo').click();
        return S.res.essence || 0;
      });
      await answer(page, 'yes');
      const r = await page.evaluate(ess0 => {
        const c = window.who;
        return {
          gone: !S.bench.includes(c),
          gain: (S.res.essence || 0) - ess0,
          msg: UI.sym,
          picks: UI.syF.length,
        };
      }, had);
      ok(r.gone, 'the champion is still in the reserve');
      ok(r.gain > 0, 'no essence gained');
      ok(/essence/i.test(r.msg), 'no message: ' + r.msg);
      eq(r.picks, 0, 'picks cleared');
    }),
  'the promotion rite ends in a told result': () =>
    withPage(async page => {
      await newGame(page, 4);
      await page.evaluate(() => {
        const c = S.champs[0];
        c.star = 1;
        c.fl = 20;
        S.res.essence = 1000;
        S.manaCrystals = 5000;
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
        window.who = c;
      });
      await page.click('#promo');
      await answer(page, 'yes');
      const r = await page.evaluate(() => {
        const c = window.who,
          alive = allC().includes(c);
        return { msg: UI.promoMsg, star: c.star, alive, usel: UI.usel, paid: S.res.essence < 1000 };
      });
      ok(r.paid, 'the rite cost nothing');
      ok(r.msg && !/promo\./.test(r.msg), 'no message: ' + r.msg);
      ok(r.alive ? r.star >= 1 : r.usel === 0, 'a result that does not fit: ' + JSON.stringify(r));
    }),
  'the list of the fallen says where each of them died, also in the Mist': () =>
    withPage({ seed: 'graves' }, async page => {
      await newGame(page, 2);
      const said = await page.evaluate(() => {
        const how = [
          { L: 1 },
          { L: 1, by: 'fight' },
          { L: 1, town: 1, by: 'defence' },
          { L: 1, by: 'trip' },
          { L: 1, by: 'hunger' },
          { L: 1, by: 'rite' },
        ];
        S.fallen = how.map((d, i) => ({ n: 'N' + i, r: 'Tank', ...d }));
        const el = document.createElement('div');
        el.innerHTML = fallenHtml();
        return el
          .querySelector('p')
          .innerHTML.split('<br>')
          .map(x => x.split('Tank, ')[1])
          .reverse();
      });
      eq(said, [
        'fell on level 1',
        'fell on level 1',
        'fell defending the town',
        'fell in the Mist',
        'starved in the Mist',
        'died in the promotion rite',
      ]);
    }),
  'a fallen town shows the lost screen, and founding a new town starts over': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.champs = [];
        S.bench = [];
        S.fell = true; // it had fallen before towns stopped falling
        UI.tab = 'units';
        draw();
        const lost = document.getElementById('lost'),
          shown = !!lost && !lost.hidden;
        document.getElementById('found').click();
        return {
          shown,
          towns: (S.towns || []).length,
          tab: UI.tab,
          hidden: document.getElementById('lost').hidden,
        };
      });
      ok(r.shown, 'no lost screen');
      eq([r.towns, r.tab, r.hidden], [1, 'town', true], 'a new town, on the town screen');
    }),
  // (What the rules make of it is in tests/rules/empty.test.js.)
  'when the last one dies in battle or in the rite the empty town shows, until someone comes':
    async () => {
      const shown = page =>
        page.evaluate(() => {
          const o = document.getElementById('lost');
          return [
            !!o && !o.hidden && o.textContent.includes(t('lost.empty')),
            !!document.getElementById('found'),
            byId('main').textContent.includes('Your champions carry on without them'),
          ];
        });
      // In a battle: the empty town shows once the player has read how it ended.
      await withPage({ ...PHONE, clock: true }, async page => {
        await newGame(page, 0);
        await page.evaluate(() => {
          // (The last ten seconds of the minute are enough.)
          S.portal = { held: (SUMMON.least * 5) / 6 };
          fight(1);
          if (R.raf) cancelAnimationFrame(R.raf);
          for (const u of R.units) {
            u.saved = 1;
            raidHurtUnit(u, 1e9, R.gobs[0], '');
          }
          raidStep(0.05);
          raidHud(true);
        });
        eq((await shown(page))[0], false, 'the battle’s end comes first');
        await page.click('#rdone');
        eq(await shown(page), [true, false, false], 'after a battle');
        // The hero was among them: their death is not told as if others carried on.
        // (The page's clock is moved on second by second, so that each brings its own hours.)
        for (let i = 0; i < 40 && !(await page.evaluate(() => allC().length)); i++)
          await page.clock.fastForward(1000);
        eq(await page.evaluate(() => allC().length), 1, 'someone comes');
        await page.waitForFunction(() => document.getElementById('lost').hidden);
        eq((await shown(page))[2], false, 'nor once someone new is here');
      });
      // In the promotion rite, from a champion's page.
      await withPage(PHONE, async page => {
        await newGame(page, 0);
        await page.evaluate(ready);
        await page.evaluate(() => {
          S.champs = S.champs.slice(0, 1);
          PROMOTE[1].death = 100;
          UI.tab = 'units';
          UI.ugrid = false;
          UI.usel = 0;
          draw();
          byId('promo').click();
        });
        await answer(page, 'yes');
        eq(await shown(page), [true, false, false], 'after the rite');
      });
    },
  'the empty town shows after a trip nobody came home from, and after a battle the app was closed in':
    async () => {
      const empty = page =>
        page.waitForFunction(() => {
          const o = document.getElementById('lost');
          return !allC().length && o && !o.hidden && o.textContent.includes(t('lost.empty'));
        });
      await withPage(PHONE, async page => {
        await newGame(page, 0);
        await page.evaluate(() => {
          S.res.food = 60;
          fight(1, {});
          tripLeave();
          for (const u of trip().units) Object.assign(u, { hp: 0, dead: true });
        });
        await empty(page);
        eq(await page.evaluate(() => [S.fallen.length, S.tripReport?.win]), [3, false], 'the trip');
      });
      await withPage(PHONE, async page => {
        await newGame(page, 0);
        await page.evaluate(() => {
          fight(1);
          if (R.raf) cancelAnimationFrame(R.raf);
          for (const u of R.units) {
            u.saved = 1;
            raidHurtUnit(u, 1e9, R.gobs[0], '');
          }
          fellInBattle(R); // saved; the app is closed before the battle's end
        });
        await page.reload();
        await started(page);
        await empty(page);
        eq(await page.evaluate(() => [S.fallen.length, S.slain ?? null]), [3, null], 'the battle');
      });
    },
  'the champion whose page was open last is dissolved: the Units screen still opens': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      await page.evaluate(() => {
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = allUnits().length - 1;
        draw();
        UI.tab = 'synth';
        draw();
        [...document.querySelectorAll('[data-syf]')].pop().click();
        byId('sygo').click();
      });
      await answer(page, 'yes');
      const n = await page.evaluate(() => {
        byId('tu').click();
        return [document.querySelectorAll('#units [data-u]').length, allC().length];
      });
      eq(n, [6, 6], 'cards, champions');
    }),
  'a risky promotion or a dissolve asks first, and a double tap never answers yes': () =>
    withPage(PHONE, async page => {
      await newGame(page, 5);
      await page.evaluate(ready);
      const at = () =>
          page.evaluate(() => [allC().length, S.champs[0].star, Math.round(S.res.essence)]),
        both = () =>
          page.evaluate(() =>
            ['no', 'yes'].map(k => {
              const b = document.querySelector(`#ask [data-ask=${k}]`).getBoundingClientRect();
              return {
                x: b.x + b.width / 2,
                y: b.y + b.height / 2,
                l: b.left,
                r: b.right,
                b: b.bottom,
              };
            }),
          );
      await page.evaluate(() => {
        SET.ts = 1.3; // the largest text
        applyTextSize();
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
      });
      const before = await at();
      // A second tap as fast as it comes, on the yes that has just appeared.
      await page.locator('#promo').scrollIntoViewIfNeeded();
      await page.evaluate(() => {
        byId('promo').click();
        // (Here, at once: a tap sent from outside may take a slow machine longer than the wait.)
        document.querySelector('#ask [data-ask=yes]').click();
      });
      const [no, yes] = await both();
      eq(await at(), before, 'a second tap at once does nothing');
      ok(no.r + 20 < yes.l && yes.b <= 360 && yes.r <= 640, 'both answers fit, well apart');
      await answer(page, 'no');
      eq(await at(), before, 'no changes nothing');
      await page.evaluate(() => {
        byId('promo').click();
      });
      await page.keyboard.press('Escape');
      eq(await page.evaluate(() => byId('ask').open), false, 'Escape is a no');
      eq(await at(), before, 'and changes nothing');
      await page.evaluate(() => byId('promo').click());
      await answer(page, 'yes');
      ok((await at())[2] < before[2], 'yes attempts it');
      // Dissolving: named in the question, gone only after a yes.
      const who = await page.evaluate(() => {
        UI.tab = 'synth';
        draw();
        const b = document.querySelector('[data-syf]');
        b.click();
        byId('sygo').click();
        return b.dataset.syf;
      });
      ok((await page.textContent('#askq')).includes(who), 'the question names them');
      const has = () => page.evaluate(n => allC().some(c => c.name === n), who);
      await answer(page, 'no');
      eq(await has(), true, 'still here after a no');
      await page.click('#sygo');
      await answer(page, 'yes');
      eq(await has(), false, 'dissolved after a yes');
    }),
  'a tap that waits to be confirmed never carries over to another champion or screen': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      await page.evaluate(ready);
      const r = await page.evaluate(() => {
        const asking = () => byId('ask').open,
          nav = go => document.querySelector(`.lnav [data-go=${go}]`).click();
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
        byId('promo').click();
        const armed = asking();
        nav('party');
        document.querySelectorAll('#partyv .pbar [data-pu]')[1].click();
        const out = [armed, UI.usel, asking()];
        // Choosing someone to swap with, then leaving: Units opens as usual.
        byId('sw').click();
        byId('ts').click();
        document.querySelector('[data-buy]').click();
        out.push(!!UI.scf);
        byId('tu').click();
        out.push(UI.usw);
        UI.tab = 'store';
        draw();
        out.push(UI.scf);
        UI.tab = 'synth';
        draw();
        document.querySelector('[data-syf]').click();
        byId('sygo').click();
        byId('tt').click();
        UI.tab = 'synth';
        draw();
        return [...out, asking()];
      });
      eq(r, [true, 1, false, true, false, null, false], 'what waits after each move');
    }),
  'someone out of the town cannot be promoted, and the screen says why': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      await page.evaluate(ready);
      const r = await page.evaluate(() => {
        const c = S.bench[0],
          say = () => byId('units').textContent;
        S.trip = { team: [c.name] };
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = S.champs.length;
        draw();
        const out = [byId('promo').disabled, say().includes(t('trip.isOut', c))];
        UI.utab = 'gear';
        draw();
        document.querySelector('#units [data-q=main]').click();
        return [...out, UI.imsg.includes('Mist'), !!c.eq.main];
      });
      eq(r, [true, true, true, true], 'button off, why, and their weapon stays');
    }),
  'a refused swap says why where it was asked for': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      const seen = () => {
        const e = document.querySelector('#units .swno'),
          r = e?.getBoundingClientRect();
        return [/afraid/.test(e?.textContent || ''), !!r && r.top >= 0 && r.bottom <= innerHeight];
      };
      await page.evaluate(() => {
        S.bench[0].rs = 5;
        UI.view = 'game';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.utab = 'combat';
        UI.usel = 0;
        draw();
        byId('sw').click();
        document.querySelectorAll('#units [data-u]')[S.champs.length].click();
      });
      eq(await page.evaluate(seen), [true, true], 'swapping: why, and on the screen');
      await page.evaluate(() => {
        S.bench.push(S.champs.pop());
        UI.usel = S.champs.length;
        UI.utab = 'gear';
        draw();
        byId('sw').click();
      });
      eq(await page.evaluate(seen), [true, true], 'joining: why, and on the screen');
      await page.evaluate(() => document.querySelector('#units [data-ugrid]').click());
      await page.evaluate(() => document.querySelectorAll('#units [data-u]')[0].click());
      eq(await page.evaluate(seen), [false, false], "gone on another champion's page");
    }),
  "a champion's page stays theirs when someone above them falls on a trip": () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      await page.evaluate(ready);
      const name = await page.evaluate(() => {
        S.res.food = 60;
        S.champs.forEach(c => (c.rs = 60));
        fight(1, {});
        tripLeave();
        UI.view = 'game';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = S.champs.length;
        draw();
        byId('promo').click();
        const u = trip().units[0];
        u.hp = 0;
        u.dead = true; // the trip's own clock buries them
        return S.bench[0].name;
      });
      await page.waitForFunction(() => S.champs.length === 2);
      const r = await page.evaluate(() => [
        allUnits()[UI.usel].c.name,
        document.querySelector('#units .cname b').textContent,
        document.querySelector('#ask[open] #askq').textContent.includes(allUnits()[UI.usel].c.name),
        [...document.querySelectorAll('#units .cname')].length,
      ]);
      eq(r, [name, name, true, 1], 'the same champion, and the question is still about them');
    }),
  'a promise about a dissolved companion makes way for one that can be kept': () =>
    withPage(PHONE, async page => {
      await newGame(page, 5);
      await page.evaluate(() => {
        const [a, b, c] = S.bench;
        for (const x of [a, c]) {
          x.memories = [];
          x.missedRuns = 0;
          relAdd(x.name, b.name, 70 - relV(x.name, b.name));
        }
        resident(a).quest = { kind: 'meal', goal: 'Share a meal with ' + b.name, who: b.name };
        resident(a).partner = b.name;
        resident(b).partner = a.name;
        UI.view = 'game';
        UI.tab = 'synth';
        UI.syF = [b.name];
        draw();
        byId('sygo').click();
        window.friends = [a, c];
      });
      await answer(page, 'yes');
      const r = await page.evaluate(() => {
        const [a, c] = window.friends;
        return [!!c.grief, ambition(a).who || '', ambition(c).who || '', a.life.partner || ''];
      });
      eq(r, [true, '', '', ''], 'they grieve; no goal needs the one who is gone; single');
    }),
  'who dies in the promotion the player agreed to stays dead, even when the phone will not save it':
    () =>
      withPage(PHONE, async page => {
        await newGame(page, 4);
        await page.evaluate(ready);
        const name = await page.evaluate(() => {
          SET.t3d = false;
          saveSet();
          save();
          PROMOTE[1].death = 100;
          UI.tab = 'units';
          UI.ugrid = false;
          UI.usel = allUnits().findIndex(u => u.c.hero);
          draw();
          byId('promo').click();
          // From now on the town itself cannot be written.
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) {
            if (/^skyhold(-good)?$/.test(k)) throw new DOMException('full', 'QuotaExceededError');
            set.call(this, k, v);
          };
          return allUnits()[UI.usel].c.name;
        });
        ok(
          /dies in 100 of 100/.test(await page.textContent('#askd')),
          'the question gives the odds',
        );
        await answer(page, 'yes');
        const r = await page.evaluate(n => {
          UI.tab = 'town';
          draw();
          const f = S.fallen.at(-1);
          return [allC().some(c => c.name === n), f.n, f.by, byId('main').textContent];
        }, name);
        eq(r.slice(0, 3), [false, name, 'rite'], 'buried');
        ok(r[3].includes(name + ', your hero, has fallen'), 'the town hears of its hero');
        ok(
          await page.evaluate(
            n => JSON.parse(localStorage.getItem('skyhold')).champs.some(c => c.name === n),
            name,
          ),
          'alive in the saved town',
        );
        await page.reload();
        await started(page);
        const again = await page.evaluate(n => {
          UI.view = 'game';
          UI.tab = 'town';
          draw();
          return [
            allC().some(c => c.name === n),
            S.fallen.map(f => f.n + ' ' + f.by),
            byId('main').textContent.split(n + ', your hero, has fallen').length - 1,
          ];
        }, name);
        eq(again, [false, [name + ' rite'], 1], 'dead after the app is opened again, told once');
      }),
  "the hero's death is told at once, and is no dungeon break": () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.champs = S.champs.filter(c => !c.hero);
        S.champs.push(...S.bench.splice(0, 1));
        UI.view = 'game';
        UI.tab = 'town';
        draw();
        const first = byId('main').textContent.includes('your hero, has fallen'),
          tip = byId('fsay').textContent;
        return [first, tip === t('tip.breakLost')];
      });
      eq(r, [true, false], 'told in the first picture; the guide speaks of no break');
    }),
  'after a dungeon break the guide knows whether the line was held': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        UI.view = 'game';
        UI.tab = 'town';
        const tip = report => {
          S.report = report;
          draw();
          const said = byId('fsay').textContent;
          return ['tip.breakHeld', 'tip.breakLost'].filter(k => said === t(k)).join();
        };
        return [
          tip(t('raid.held', { n: 8, mon: 'goblins' }) + ' Two of them are hurt.'),
          tip(t('raid.unguarded', { n: 8, mon: 'goblins', dmg: 30 })),
        ];
      });
      eq(r, ['tip.breakHeld', 'tip.breakLost'], 'held, and not');
    }),
  'the hero creator keeps what was typed, and no hero takes the name of the dead or a legend': () =>
    withPage(PHONE, async page => {
      await newGame(page, 0);
      const r = await page.evaluate(() => {
        S.fallen = [{ n: 'Doran', r: 'Tank', L: 1 }];
        heroOpen('join');
        const type = name => {
          const i = byId('hname');
          i.value = name;
          i.dispatchEvent(new Event('input', { bubbles: true }));
          document.querySelector('[data-h=role][data-v=tank]').click();
          return [byId('hname').value, document.querySelector('#hero .herr').textContent];
        };
        return ['Bo"b', '<i>Bo', 'Doran', 'Emberlyn', 'Berit'].map(type);
      });
      eq(
        r.map(x => x[0]),
        ['Bo"b', '<i>Bo', 'Doran', 'Emberlyn', 'Berit'],
        'the name field',
      );
      ok(/already/.test(r[2][1]) && /already/.test(r[3][1]), 'taken: ' + JSON.stringify(r));
      ok(!/already/.test(r[4][1]), 'free: ' + r[4][1]);
    }),
  'long names, the stash pager and the fallen all read in full, at the largest text too': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      const bad = await page.evaluate(() => {
        const out = [];
        S.champs[0].name = S.heroName = 'Maximiliananna';
        S.bench[0].name = 'Caelwyn 213';
        S.fallen = [{ n: 'Doran', r: 'Tank', L: 1 }];
        for (let i = 0; i < 70; i++) S.stash.push(newItem(3));
        UI.view = 'game';
        const look = (where, q) => {
          draw();
          for (const e of document.querySelectorAll(q)) {
            const box = e.closest('.ccard, .cname, .dfig, .dright, .slots, .doll') || e,
              r = e.getBoundingClientRect(),
              b = box.getBoundingClientRect();
            if (e.scrollWidth > e.clientWidth + 1 || r.right > b.right + 1 || r.top < b.top)
              out.push(where + ': ' + e.textContent);
          }
        };
        for (const ts of ['1', '1.3']) {
          document.documentElement.style.setProperty('--ts', ts);
          UI.usel = 0;
          UI.tab = 'units';
          UI.ugrid = true;
          look('cards ' + ts, '#units .ccf b');
          const syp = document.querySelector('#units > .syp'),
            [red] = getComputedStyle(syp).color.match(/[0-9]+/g);
          if (+red < 150) out.push('the fallen are dark on dark');
          UI.ugrid = false;
          look('page ' + ts, '#units .cname b');
          UI.tab = 'party';
          look('party ' + ts, '#partyv .ccf b');
          UI.tab = 'inv';
          UI.dbag = 'stash';
          look('inventory ' + ts, '#stashv .dname b, #stashv .stash-pages > *');
        }
        return out;
      });
      eq(bad, [], 'cut short');
    }),
  'a long name is never broken inside a word, at any text size or level': () =>
    withPage(PHONE, async page => {
      await newGame(page, 4);
      const bad = await page.evaluate(async () => {
        await document.fonts.ready;
        const out = [];
        // Words of name e that run over more than one line, or out of their place.
        const look = (where, q) => {
          draw();
          for (const e of document.querySelectorAll(q)) {
            const text = [...e.childNodes].find(n => n.nodeType === 3 && n.data.trim()),
              box = e.parentElement.getBoundingClientRect(),
              r = document.createRange();
            for (const m of text.data.matchAll(/[^\s-]+-?/g)) {
              r.setStart(text, m.index);
              r.setEnd(text, m.index + m[0].length);
              const lines = [...r.getClientRects()];
              if (lines.length !== 1 || lines[0].left < box.left || lines[0].right > box.right)
                out.push(`${where}: ${m[0]}`);
            }
            if (parseFloat(getComputedStyle(e).fontSize) < 9) out.push(where + ': too small');
          }
        };
        UI.view = 'game';
        S.bench[0].name = 'Fennwyn 213';
        for (const name of ['Maximiliananna', 'Jean-Bartholom', 'Wilhelmina Mae'])
          for (const ts of ['1', '1.3'])
            for (const lv of [1, 100]) {
              const as = [name, ts, lv].join(' ');
              S.champs[0].name = S.heroName = name;
              allC().forEach(c => (c.lv = lv));
              document.documentElement.style.setProperty('--ts', ts);
              UI.usel = 0;
              UI.tab = 'units';
              UI.ugrid = true;
              look('cards ' + as, '#units .ccf b');
              UI.ugrid = false;
              look('page ' + as, '#units .cname b');
              UI.tab = 'party';
              look('party ' + as, '#partyv .ccf b');
              UI.tab = 'inv';
              look('inventory ' + as, '#stashv .dname b');
            }
        return out;
      });
      eq(bad, [], 'broken names');
    }),
  'a picked piece shows its buttons at once, on the Gear page and in the Inventory': () =>
    withPage(PHONE, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        // (As long a description as there is: worn, runed, and one of a set.)
        const long = { ...newItem(5, 'chief_belt'), g: 'legendary', r: 'fire', durability: 20 };
        S.champs[0].inv[0] = long;
        S.stash = [newItem(3), { ...long }];
        UI.view = 'game';
        UI.usel = 0;
        UI.utab = 'gear';
      });
      // Taps a piece where a thumb finds it, then says which of its buttons take a tap.
      const pick = async (tab, cell, ids) => {
        await page.evaluate(tab => {
          UI.isel = null;
          UI.tab = tab;
          UI.ugrid = false;
          UI.dbag = 'bag';
          draw();
        }, tab);
        const root = tab === 'units' ? '#units' : '#stashv';
        if (tab === 'inv' && cell.includes('data-h')) await page.tap(root + ' [data-db=stash]');
        await page.tap(`${root} ${cell}`);
        return page.evaluate(
          ([root, ids]) =>
            ids.filter(id => {
              const b = document.querySelector(`${root} #${id}`),
                r = b.getBoundingClientRect(),
                hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              return r.top < 0 || r.bottom > innerHeight || !b.contains(hit);
            }),
          [root, ids],
        );
      };
      for (const ts of [1, 1.3]) {
        await page.evaluate(ts => {
          SET.ts = ts;
          applyTextSize();
        }, ts);
        for (const tab of ['units', 'inv']) {
          eq(await pick(tab, '[data-v="0"]', ['eq', 'st2']), [], `${tab}, bag, text ${ts}`);
          eq(await pick(tab, '[data-h="1"]', ['gv']), [], `${tab}, stash, text ${ts}`);
        }
      }
    }),
};
