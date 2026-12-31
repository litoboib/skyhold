// The long play test: the game plays itself for days of game time (seeded, so a failure repeats)
// and checks after every step that nothing impossible has happened. In the normal test run it
// plays a few days; `npm run soak` plays many more (SOAK_DAYS=300 npm run soak for longer, and
// SOAK_MODE=normal for a town where the fallen come back (or hardcore: with a mode named, somebody is
// struck down every third day and the whole party every tenth), and
// SOAK_SEED=anything for a different game; a failure names the day, and the same seed repeats it).
// Each day: the town is given some money (half of it fills the portal, which summons by itself
// while the inn has a bed), then build or upgrade, promote, fight dungeon level 1 (only
// level 1 is tested for now, the owner's choice: deeper levels are not tuned yet), then let a day
// pass (happiness, jobs, the tax and breaks catch up) and answer what the game asks about the tax.
const { withPage, newGame, ok } = require('./lib');

const DAYS = +process.env.SOAK_DAYS || 4,
  HOUR = 3600e3;

// Everything that must always be true about a save. Returns what is wrong.
const broken = () => {
  const b = [],
    all = allC(),
    names = all.map(c => c.name);
  const warning = document.getElementById('save-warning');
  if (!warning.hidden) b.push(warning.textContent.trim());
  if (localStorage.getItem('skyhold') !== localStorage.getItem('skyhold-good'))
    b.push('recovery copy is out of date');
  for (const [k, v] of Object.entries(S.res))
    if (typeof v !== 'number' || !isFinite(v) || v < 0) b.push(`resource ${k} is ${v}`);
  // Money: the town and every purse hold whole crystals; the portal fills by parts of one.
  if (!(Number.isSafeInteger(S.manaCrystals || 0) && (S.manaCrystals || 0) >= 0))
    b.push(`the town holds ${S.manaCrystals} crystals`);
  if (!(isFinite(portal().held) && portal().held >= 0))
    b.push(`the portal holds ${portal().held} crystals`);
  for (const c of all)
    if (!(Number.isSafeInteger(purse(c)) && purse(c) >= 0))
      b.push(`${c.name} carries ${purse(c)} crystals`);
  if ('gold' in S.res) b.push('there is gold in the town');
  if (S.fell) b.push('the town has fallen');
  if (new Set(names).size !== names.length) b.push('a champion is in two places: ' + names);
  if (S.champs.length > PARTY_MAX) b.push(`${S.champs.length} in the party`);
  for (const c of all) {
    if (c.owes !== undefined && !(Number.isSafeInteger(c.owes) && c.owes > 0 && c.owes <= TAX.due))
      b.push(`${c.name} owes ${c.owes}`);
    if (c.owes && (c.tax || c.jail)) b.push(c.name + ' is billed or in jail while in debt');
    if (!c.jail) continue;
    if (c.tax) b.push(c.name + ' is billed in jail');
    if (S.champs.includes(c) || hasJob(c.name)) b.push(c.name + ' is in jail and out of it');
  }
  // Hurt (js/hurt.js): only in a Normal town, in bed, for three days at the most.
  for (const c of all) {
    if (!c.hurtUntil) continue;
    if (!isNormal()) b.push(c.name + ' is hurt in a Hardcore town');
    if (isHurt(c) && (S.champs.includes(c) || hasJob(c.name) || c.jail))
      b.push(c.name + ' is hurt and out of bed');
    if (c.hurtUntil - S.wt > NORMAL.hurt * 864e5) b.push(c.name + ' is hurt for too long');
  }
  if (isNormal() && S.fallen?.length) b.push('somebody died in a Normal town');
  const fallen = new Set((S.fallen || []).map(f => f.n));
  for (const c of all) {
    if (fallen.has(c.name)) b.push(c.name + ' fell but is still here');
    const st = stats(c);
    for (const k of ['hp', 'atk', 'def'])
      if (!isFinite(st[k]) || st[k] < 0) b.push(`${c.name} ${k} is ${st[k]}`);
    if (!(st.hp > 0)) b.push(c.name + ' has no health');
    if (!(c.lv >= 1 && c.lv <= MAX_LV)) b.push(`${c.name} level ${c.lv}`);
    if (!(c.eq && c.eq.main)) b.push(c.name + ' holds no weapon');
    if (c.hap !== undefined && !(c.hap >= 0 && c.hap <= 100)) b.push(`${c.name} mood ${c.hap}`);
  }
  S.plots.forEach((p, i) => {
    if (!p) return;
    if (!BLD[p.k]) b.push(`plot ${i} holds unknown ${p.k}`);
    if (!(p.l >= 1)) b.push(`plot ${i} level ${p.l}`);
    if (!(p.hp >= 0 && p.hp <= maxHp(p))) b.push(`plot ${i} health ${p.hp} of ${maxHp(p)}`);
  });
  if (!(S.unlocked >= 1 && S.unlocked <= 100)) b.push('unlocked level ' + S.unlocked);
  // Browsers keep about 5 MB per site; a save that keeps growing with play would one day stop
  // saving. 500 KB is far beyond what a long game needs.
  try {
    const kb = JSON.stringify(S).length / 1024;
    if (kb > 500) b.push(`the save is ${Math.round(kb)} KB`);
  } catch (e) {
    b.push('the save cannot be written: ' + e.message);
  }
  return b;
};

// One day of play, inside the page. Returns a line for the log.
const playDay = (/** @type {number} */ falls) => {
  const did = [];
  // Fight to the end any battle in progress, and the town's defense when a break comes.
  const finishBattle = () => {
    window.skyAuto = true;
    if (R.raf) cancelAnimationFrame(R.raf);
    let steps = 0;
    while (!R.over && steps < 36000) {
      raidStep(0.05);
      steps++;
    }
    const line = `${R.mode === 'defense' ? 'defended the town' : 'level ' + R.LS} ${R.won ? 'won' : 'lost'}`;
    document.getElementById('raid').hidden = true;
    raidForget();
    UI.busy = false;
    return line;
  };
  if (R && !R.over) did.push(finishBattle());
  townGain(4000);
  S.res.wood += 150;
  S.res.stone += 150;
  if (S.portal.came) {
    did.push(S.portal.came + ' came through the portal');
    delete S.portal.came;
  }
  // Fill the party from the reserve, the way the player does (the units tab's swap button).
  UI.tab = 'units';
  for (let tries = 0; S.champs.length < PARTY_MAX && tries < PARTY_MAX; tries++) {
    const j = allUnits().findIndex(u => u.loc === 'Reserve' && !noParty(u.c));
    if (j < 0) break;
    UI.usel = j;
    UI.usw = false;
    UI.ugrid = false;
    draw();
    const sw = document.getElementById('sw');
    if (!sw) break;
    sw.click();
    did.push('moved ' + S.champs[S.champs.length - 1].name + ' to the party');
  }
  UI.tab = 'town';
  // Repair what breaks wrecked, then build on an empty plot or upgrade the lowest building.
  S.plots.forEach((p, i) => {
    if (p && p.hp < maxHp(p)) {
      UI.msel = i;
      act('repair');
      did.push('repaired ' + p.k);
    }
  });
  // (A wrecked inn has no bed for whom the portal calls.)
  if (S.lodge.hp < lodgeMax(S.lodge)) {
    UI.msel = 'lodge';
    act('repair');
    did.push('repaired the inn');
  }
  const empty = S.plots.findIndex(p => !p),
    kinds = Object.keys(BLD).filter(k => !bldLocked(k));
  if (empty >= 0 && kinds.length) {
    UI.msel = empty;
    UI.bk = kinds[rnd(kinds.length)];
    act('build');
    did.push('built ' + (S.plots[empty] ? S.plots[empty].k : 'nothing'));
  } else {
    const i = S.plots.reduce(
      (m, p, j) => (p && p.l < topLevel(p.k) && (m < 0 || p.l < S.plots[m].l) ? j : m),
      -1,
    );
    if (i >= 0) {
      const l = S.plots[i].l;
      UI.msel = i;
      act('up');
      if (S.plots[i].l > l) did.push('upgraded ' + S.plots[i].k + ' to ' + S.plots[i].l);
    }
  }
  for (const c of allC()) tryPromote(c);
  // Fight level 1 (the goblin town) with whoever is in the party.
  if (S.champs.length && !UI.busy) {
    // Only level 1 (the owner's choice for now), through the same entry check as the portal.
    fight(1);
    if (!R || R.LS !== 1) throw new Error('could not enter level 1');
    // (The party is good enough that hardly anyone falls by themselves: struck down for the test.)
    const down = R.units.slice(0, falls).map(u => (raidHurtUnit(u, 1e6, null, 'slam'), u.name));
    did.push(finishBattle());
    if (down.length) did.push('fell: ' + down.join(' and '));
  }
  UI.msel = null;
  UI.bk = null;
  draw();
  return did.join(', ');
};

// The question of the tax, which stops the world until it is answered. The player pays for whoever
// the town can; every third question they leave it to them.
let asked = 0;
const answer = leave => {
  const d = document.getElementById('taxdlg'),
    is = s => d.querySelector(s + ':not([disabled])'),
    b = (!leave && (is('[data-tax=all]') || is('[data-taxpay]'))) || is('[data-tax=leave]');
  b.click();
  return 'tax: ' + (b.dataset.tax || 'paid for one');
};
async function answers(page) {
  const did = [],
    open = () => document.getElementById('taxdlg')?.open || false;
  await page.clock.runFor(2000); // (it asks within a second)
  for (let taps = 0, leave = false; await page.evaluate(open); taps++) {
    ok(taps < 40, 'the question never ends: ' + did.join(', '));
    if (!did.length || /leave/.test(did[did.length - 1])) leave = ++asked % 3 === 0;
    did.push(await page.evaluate(answer, leave));
    await page.clock.runFor(2000);
  }
  return did;
}

module.exports = {
  'the game plays itself for days and stays sound': () =>
    withPage({ seed: process.env.SOAK_SEED || 'soak', clock: true }, async page => {
      if (process.env.SOAK_2D)
        await page.evaluate(() => {
          SET.t3d = false;
          SET.town = 'map';
        });
      await page.evaluate(m => void (S.mode = m), process.env.SOAK_MODE || 'hardcore');
      // The founding three: the inn's two spare beds are for whom the portal calls.
      await newGame(page, 0);
      let came = 0;
      asked = 0;
      for (let day = 1; day <= DAYS; day++) {
        // (With a mode named: one falls every third day, and everyone every tenth.)
        const falls = !process.env.SOAK_MODE ? 0 : day % 10 === 0 ? 9 : day % 3 === 0 ? 1 : 0,
          did = await page.evaluate(playDay, falls);
        if (did.includes('came through the portal')) came++;
        let bad = await page.evaluate(broken);
        ok(!bad.length, `day ${day} after "${did}": ${bad.join('; ')}`);
        // A full day passes on the world clock (js/clock.js), and the game's half-minute timer
        // catches up on everything at once.
        await page.evaluate(day => setWorld(worldNow() + day), 24 * HOUR);
        await page.clock.fastForward(31e3);
        const said = await answers(page);
        bad = await page.evaluate(broken);
        ok(!bad.length, `day ${day}, hours later: ${bad.join('; ')}`);
        if (process.env.SOAK_DAYS) {
          const kb = await page.evaluate(() => Math.round(JSON.stringify(S).length / 1024));
          console.log(
            `    day ${day} (save ${kb} KB): ${did}${said.length ? '; ' + said.join(', ') : ''}`,
          );
        }
      }
      ok(came > 0, 'the portal called champions by itself');
    }),
};
