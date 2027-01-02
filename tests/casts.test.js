// What the player taps in a fight where watching pays (docs/proposals/FIGHTS_NEXT.md, section 5):
// Shield Bash against a chanting shaman, the leader's own skills and the Setting for them, and the
// Rest button. The rules themselves are in tests/rules/casts.test.js.
const { withPage, eq, ok } = require('./lib');
// (A battle moves at most 0.05 s for each picture drawn: a slow machine gets this long.)
const LONG = 90000;
const SIZES = [
  [640, 360],
  [844, 390],
  [840, 640],
];
const phone = ([width, height] = SIZES[0]) => ({
  seed: 'casts',
  viewport: { width, height },
  touch: true,
});

// A tank leads, on open ground, with only the monsters a case asks for.
function start() {
  S.heroAsked = true;
  while (S.champs.length < 3) summon();
  S.champs[0].role = 'tank';
  S.champs[0].eq.off = { k: 'shield', b: 'buckler', p: 2, n: 'Worn Buckler' }; // (Shield Bash needs one)
  fight(1);
  R.gobs.length = 2;
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  R.speed = 1;
  R.lead = R.units.find(u => u.beh === 'tank');
}
// A shaman beside the leader, chanting so long that only a skill can end it.
function chant() {
  const u = R.lead,
    g = R.gobs[0];
  Object.assign(g, { k: 'goblin_shaman', x: u.x + 50, y: u.y, spawnAt: 0, aggro: true });
  Object.assign(g, { hp: 1e6, max: 1e6, atk: 0, tgt: u });
  g.cast = { from: R.t, end: Infinity };
}
// Whether every button in the battle is on the screen, clear of the others and big enough.
const clash = () => {
  const all = [...document.querySelectorAll('#raid .rbar button, #rwheel button, #rparty > *')]
    .filter(b => b instanceof HTMLElement && b.checkVisibility())
    .map(b => ({
      n: b.id || b.getAttribute('data-ra') || b.className,
      r: b.getBoundingClientRect(),
    }));
  const out = all
    .filter(a => a.r.left < 0 || a.r.top < 0 || a.r.right > innerWidth || a.r.bottom > innerHeight)
    .map(a => 'off the screen: ' + a.n);
  const rest = all.find(a => a.n === 'rrest');
  if (!rest) return [...out, 'no Rest button'];
  if (rest.r.height < 28 || rest.r.width < 28) out.push('small Rest button');
  for (const a of all)
    if (
      a !== rest &&
      a.r.left < rest.r.right - 1 &&
      a.r.right > rest.r.left + 1 &&
      a.r.top < rest.r.bottom - 1 &&
      a.r.bottom > rest.r.top + 1
    )
      out.push('Rest lies on ' + a.n);
  return out;
};

module.exports = {
  'a tap on Shield Bash breaks a chant, and its button calls for it': () =>
    withPage(phone(), async page => {
      await page.evaluate(start);
      await page.evaluate(chant);
      const bash = page.locator('#rwheel [data-ra="k:bash"]');
      await page.waitForSelector('#rwheel [data-ra="k:bash"].now', { timeout: LONG });
      const box = await bash.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction(() => !R.gobs[0].cast, null, { timeout: LONG });
      const r = await page.evaluate(() => [R.broken, R.lead.kcd > 0]);
      eq(r, [1, true], 'broken once, and the skill has its wait');
      await page.waitForSelector('#rwheel [data-ra="k:bash"].off:not(.now)', { timeout: LONG });
    }),

  'the bar of a chant stands just over the shaman’s head in 3D': () =>
    withPage(phone(), async page => {
      await page.evaluate(start);
      await page.evaluate(chant);
      await page.waitForFunction(() => D3?.R === R && D3.figs.get(R.gobs[0]) && D3.scr, null, {
        timeout: LONG,
      });
      await page.waitForFunction(() => D3.scr.some(s => s.o === R.gobs[0]), null, {
        timeout: LONG,
      });
      const [over, tall] = await page.evaluate(() => {
        // The highest point of the figure as it stands now, on the screen.
        const f = D3.figs.get(R.gobs[0]),
          v = new THREE.Vector3();
        let top = 1e9;
        f.g.updateMatrixWorld(true);
        f.g.traverse(m => {
          const at = m.geometry?.attributes.position;
          for (let i = 0; at && i < at.count; i++) {
            v.fromBufferAttribute(at, i);
            if (m.isSkinnedMesh) m.applyBoneTransform(i, v);
            v.applyMatrix4(m.matrixWorld).project(D3.cam);
            top = Math.min(top, ((1 - v.y) / 2) * byId('rcv').clientHeight);
          }
        });
        const s = D3.scr.find(s => s.o === R.gobs[0]);
        return [top - s.p.y, s.foot.y - top];
      });
      ok(tall > 10, 'the shaman is drawn: ' + tall);
      ok(over > -4 && over < tall * 0.7, `the mark is ${over} over a figure ${tall} tall`);
    }),

  'the leader’s skills wait for a tap until Settings say otherwise': () =>
    withPage(phone(), async page => {
      const pick = async how => {
        await page.evaluate(() => openSet(true));
        await page.selectOption('#slead', how);
        await page.evaluate(() => byId('sclose').click());
      };
      const taunts = async () => {
        await page.evaluate(() => {
          // A goblin after the healer: a tank left alone taunts it.
          const g = R.gobs[1];
          Object.assign(g, { spawnAt: 0, x: R.lead.x + 60, y: R.lead.y, aggro: true, hp: 1e6 });
          Object.assign(g, { atk: 0, tgt: R.units.find(u => u !== R.lead), taunt: 0 });
          g.threat.clear();
          g.threat.set(g.tgt, 1e6);
          Object.assign(R.lead, { scd: 0, kcd: 0 });
          window.from = R.t;
        });
        await page.waitForFunction(
          () => R.lead.scd > 0 || R.lead.kcd > 0 || R.t > window.from + 2,
          null,
          {
            timeout: LONG,
          },
        );
        return page.evaluate(() => R.lead.scd > 0 || R.lead.kcd > 0);
      };
      eq(await page.evaluate(() => byId('slead').value), 'tap', 'to begin with');
      await page.evaluate(start);
      eq(await taunts(), false, 'waits');
      await page.evaluate(() => {
        SET.lead = undefined;
        raidFinish(false);
        raidClose();
      });
      await pick('self');
      eq(await page.evaluate(() => SET.lead), 'self', 'kept');
      await page.evaluate(start);
      eq(await taunts(), true, 'by themselves');
    }),

  'Rest shows the seconds after a fight; a tap sits the party down, another gets them up': () =>
    withPage(phone(), async page => {
      await page.evaluate(start);
      await page.waitForFunction(() => R.t > 0.2, null, { timeout: LONG });
      eq(await page.locator('#rrest').isVisible(), false, 'nobody is hurt');
      await page.evaluate(() => R.units.forEach(u => (u.hp = u.max * 0.3)));
      const tap = async () => {
        const b = await page.locator('#rrest').boundingBox();
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      };
      await page.waitForSelector('#rrest:not([hidden])', { timeout: LONG });
      const said = await page.evaluate(() => [
        +byId('rrest').textContent.replace(/\D/g, ''),
        restSecs(),
      ]);
      ok(Math.abs(said[0] - said[1]) < 2, 'the seconds: ' + said);
      await tap();
      await page.waitForFunction(() => R.rest && byId('rrest').classList.contains('on'));
      await tap();
      await page.waitForFunction(() => !R.rest);
      await tap();
      await page.waitForFunction(() => R.rest);
      // Something wakes: everyone is up, and the button is gone.
      await page.evaluate(() => {
        Object.assign(R.gobs[1], { spawnAt: 0, x: R.lead.x + 90, y: R.lead.y, atk: 0, hp: 1e6 });
        R.gobs[1].aggro = true;
      });
      await page.waitForFunction(() => !R.rest && byId('rrest').hidden, null, { timeout: LONG });
    }),

  'the Rest button stands clear of every other, on each phone and with the largest text':
    async () => {
      for (const size of SIZES)
        await withPage(phone(size), async page => {
          await page.evaluate(start);
          await page.evaluate(() => R.units.forEach(u => (u.hp = u.max * 0.3)));
          await page.waitForSelector('#rrest:not([hidden])', { timeout: LONG });
          for (const text of [1, 1.3]) {
            await page.evaluate(k => {
              SET.text = k;
              document.documentElement.style.setProperty('--ts', String(k));
              raidHud();
            }, text);
            eq(await page.evaluate(clash), [], size + ' text ' + text);
          }
        });
    },
};
