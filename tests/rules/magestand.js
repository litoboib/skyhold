// A Mage (or, cls, another class) on a path and the monsters round them, for the tests of the Mage's and the Archer's paths (pathspells.test.js,
// hellbinder.test.js, veilweaver.test.js, stormthief.test.js, rainwright.test.js, gatekite.test.js, stillstring.test.js). Run inside the game: stand({ at, path, lv, slots, mastery }), at: where the
// monsters stand, seen from the Mage. It puts there u (the Mage), foes, go(seconds), lost(f) (what each monster
// loses while f runs, in the Mage's own attack), cast(name of a skill, spot) and near(number).
/* global u, foes, near */
const stand = ({ at, path, lv = 40, slots, mastery, cls = 'Mage', weapon, def = 50 }) => {
  const who = (name, role, cls) => {
    const c = { name, role, cls, star: 1, tier: 1, v: 1, lv };
    addCls(c);
    ensureInv(c);
    return c;
  };
  S.champs = [who('Aria', 'damage', cls), who('Bram', 'tank')];
  if (weapon) S.champs[0].eq.main = { k: weapon, b: weapon, p: 1, n: weapon };
  S.champs[0].path = { id: path, slots: slots || pathStart(path), ...(mastery && { mastery }) };
  S.bench = [];
  S.started = true;
  RUN.busy = false;
  window.skyAuto = false;
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf); // (in a browser: the test makes the steps)
  // Open ground in full sight, and the party well inside the map: they begin at its lower edge, and
  // a monster put beyond that edge would be moved back onto it, beside the others.
  R.map.grid.fill(1);
  R.map.lit = true;
  R.fog.vis.fill(1); // (at once: the game looks again only every so often)
  for (const w of R.units) w.y -= 300;
  const [me] = R.units;
  R.gobs = R.gobs.filter(g => !g.boss).slice(0, at.length);
  R.gobs.forEach((g, i) => {
    Object.assign(g, {
      x: me.x + at[i][0],
      y: me.y + at[i][1],
      hp: 1e6,
      max: 1e6,
      def,
      atk: 0,
    });
    Object.assign(g, {
      aggro: true,
      k: 'goblin',
      captain: false,
      rng: 0,
      tgt: me,
      cd: 1e9,
      spd: 0,
    });
    Object.assign(g, { family: undefined, spawnAt: 0 });
  });
  for (const w of R.units) Object.assign(w, { scd: 0, cd: 1e9, manual: true });
  if (weapon === null) me.rw = null; // (bare hands: one plain shot)
  RAID.crit.chance = -1;
  RAID.acc = 1000; // (no shot misses)
  RAID.combo.within = -1;
  R.sel = null;
  window.u = me;
  window.foes = R.gobs;
  window.near = x => Math.round(x * 100) / 100;
  window.go = s => {
    for (let i = 0; i < Math.round(s / 0.05); i++) raidStep(0.05);
  };
  // What each monster loses meanwhile, in the Mage's own attack.
  window.lost = f => {
    const was = foes.map(g => g.hp);
    f();
    return foes.map((g, i) =>
      near((was[i] - g.hp) / (u.atk * (u.c.el ? elMul(u.c.el, R.mon) : 1))),
    );
  };
  window.cast = (id, at) => raidCast(u, 'p:' + path + '_' + id, undefined, undefined, at);
};
module.exports = { stand };
