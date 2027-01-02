// What a healer's, an enhancer's, a sabotager's and a tank's own skill would take (js/supportpick.js):
// what a held button shows is who gets it, and a button with nothing to do rests and says why. How
// it looks by touch is in tests/supporttouch.test.js.
/* global lead -- made in the game by `stage` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A battle on level 1 with a tank, a healer and an archer close together and three sturdy monsters
// that do nothing. lead(n, more) makes champion n the one led, with `more` on their card.
const stage = `(${party})(1, 6, [0, 1, 3]);
  globalThis.lead = (n, more, awake = true) => {
    Object.assign(S.champs[n], more);
    if (more.role) delete S.champs[n].cls;
    startDungeon(1);
    R.map.grid.fill(1); // (open ground: no house stands in these scenes)
    if (R.raf) cancelAnimationFrame(R.raf);
    const u = (R.lead = R.units[n]);
    R.units.forEach((o, i) =>
      Object.assign(o, { x: 450 + i * 30, y: 1800, cd: 1e6, scd: 0, hcd: {} }),
    );
    R.gobs = R.gobs.filter(g => !g.boss).slice(0, 3);
    R.gobs.forEach((g, i) => {
      Object.assign(g, { x: 520 + i * 20, y: 1740, hp: 1e6, max: 1e6, atk: 0, def: 0, spd: 0 });
      Object.assign(g, { spawnAt: 0, aggro: awake, tgt: u, rng: 0, cd: 1e6, windup: null });
    });
    return u;
  };`;
const inBattle = (seed, fn) =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

module.exports = {
  'a held heal shows who will get it: the most hurt in reach, or everyone a wave reaches': () =>
    inBattle('heals', async game => {
      const r = await game.evaluate(() => {
        const u = lead(1, { heals: ['mend', 'tide', 'bloom'] }),
          [tank, , archer] = R.units,
          ring = id => raidAbilities(u).find(a => a.id === 'h:' + id).ring,
          names = p => p && p.hit.map(o => o.name);
        tank.hp = tank.max * 0.3;
        archer.hp = archer.max * 0.6;
        const out = { mend: names(ring('mend').look()), bloom: names(ring('bloom').look()) };
        // (The archer walks off: out of the wave's reach, still in a single heal's.)
        archer.x = u.x + HEAL_SKILLS.tide.range + 20;
        out.tide = names(ring('tide').look()).sort();
        const was = [tank.hp, archer.hp];
        out.said = raidCast(u, 'h:mend');
        out.got = [tank.hp > was[0], archer.hp > was[1]];
        u.hgcd = 0;
        raidCast(u, 'h:tide');
        out.wave = [tank.hp > was[0], archer.hp > was[1]];
        return { ...out, tank: tank.name, me: u.name, idle: !!ring('mend').idle() };
      });
      eq(r.mend, [r.tank], 'Mending Light is for the most hurt');
      eq(r.bloom, [r.tank], 'Spring Bloom too');
      eq(r.tide, [r.me, r.tank].sort(), 'Gentle Tide: those close by');
      eq([r.said, r.got], ['', [true, false]], 'and that is who it heals');
      eq(r.wave, [true, false], 'the wave does not reach the archer');
      ok(!r.idle, 'a heal never rests');
    }),

  'Cleanse rests until someone ails, then shows and cures that one': () =>
    inBattle('cleanse', async game => {
      const r = await game.evaluate(() => {
        const u = lead(1, { heals: ['cleanse'] }),
          archer = R.units[2],
          ring = raidAbilities(u).find(a => a.id === 'h:cleanse').ring,
          out = { idle: !!ring.idle(), none: ring.look(), why: raidCast(u, 'h:cleanse') };
        R.units[0].hp = 1; // (the most hurt is not the one who ails)
        archer.ails = [{ id: 'poison', left: 6, next: 1, amt: 2 }];
        out.shown = ring.look().g === archer;
        out.ready = !ring.idle();
        out.said = raidCast(u, 'h:cleanse');
        return { ...out, left: archer.ails.length, no: t('skill.no.ailing') };
      });
      eq([r.idle, r.none, r.why], [true, null, r.no], 'nobody ails');
      eq([r.ready, r.shown, r.said, r.left], [true, true, '', 0], 'the poisoned archer');
    }),

  'an enhancer’s held skill shows the party, the banner those beside it; with no fight they rest':
    () =>
      inBattle('enhance', async game => {
        const r = await game.evaluate(() => {
          const u = lead(2, { role: 'enhancer', sskills: ['Fury', 'War Banner'] }, false),
            ring = k => raidAbilities(u).find(a => a.id === 's:' + k).ring,
            out = { rest: [!!ring('Fury').idle(), !!ring('War Banner').idle()] };
          out.why = raidCast(u, 's:Fury');
          R.gobs.forEach(g => (g.aggro = true));
          out.ready = [!!ring('Fury').idle(), !!ring('War Banner').idle()];
          out.fury = ring('Fury').look().hit.length;
          // (The tank goes off, further than a banner reaches.)
          R.units[0].x -= 200;
          const p = ring('War Banner').look();
          out.by = p.hit.map(o => o.name).sort();
          out.said = raidCast(u, 's:War Banner');
          out.beside = R.units
            .filter(o => bannerBy(o))
            .map(o => o.name)
            .sort();
          out.at = [R.laid[0].x === p.at.x, R.laid[0].y === p.at.y];
          return { ...out, no: t('skill.no.fight') };
        });
        eq([r.rest, r.why], [[true, true], r.no], 'no monster awake');
        eq([r.ready, r.fury], [[false, false], 3], 'Fury is for all three');
        eq([r.said, r.at, r.by], ['', [true, true], r.beside], 'the banner stands where it showed');
        eq(r.by.length, 2, 'the tank is too far from it');
      }),

  'a sabotager’s held skill shows every monster that fights, the snare the three it will hold':
    () =>
      inBattle('sabotage', async game => {
        const r = await game.evaluate(() => {
          const u = lead(2, { role: 'sabotager', sskills: ['Hex', 'Snare'] }),
            ring = k => raidAbilities(u).find(a => a.id === 's:' + k).ring;
          // (A fourth, alone and nearer: the snare goes where the three stand.)
          const lone = { ...R.gobs[0], x: u.x - 40, y: u.y, threat: new Map() };
          R.gobs.unshift(lone);
          const out = { hex: ring('Hex').look().hit.length },
            p = ring('Snare').look();
          out.shown = p.hit.map(g => R.gobs.indexOf(g));
          out.said = raidCast(u, 's:Snare');
          raidStep(0.05);
          out.held = R.gobs.map((g, i) => (g.snared > 0 ? i : -1)).filter(i => i >= 0);
          // (All are held: nobody is left for another.)
          u.hcd = {};
          u.scd = 0;
          R.gobs.forEach(g => (g.snared = 5));
          out.rest = !!ring('Snare').idle();
          return out;
        });
        eq(r.hex, 4, 'Hex is for all four');
        eq([r.said, r.shown], ['', [1, 2, 3]], 'the three together, not the one nearest');
        eq(r.held, r.shown, 'and those are held');
        ok(r.rest, 'with every monster held the Snare rests');
      }),

  'Second Wind rests while the tank is unhurt, and is not used up then': () =>
    inBattle('wind', async game => {
      const r = await game.evaluate(() => {
        const u = lead(0, { tskills: ['wind'] }),
          ring = raidAbilities(u).find(a => a.id === 'r:wind').ring,
          out = {
            idle: !!ring.idle(),
            none: ring.look(),
            why: raidCast(u, 'r:wind'),
            rcd: u.rcd || 0,
          };
        u.hp = u.max / 2;
        out.shown = ring.look().hit[0] === u;
        out.ready = !ring.idle();
        out.said = raidCast(u, 'r:wind');
        return { ...out, waits: u.rcd > 0, wind: !!u.wind, no: t('skill.no.unhurt') };
      });
      eq([r.idle, r.none, r.why, r.rcd], [true, null, r.no, 0], 'at full health');
      eq([r.ready, r.shown, r.said, r.waits, r.wind], [true, true, '', true, true], 'hurt');
    }),
};
