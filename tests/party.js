// Fighting helpers for the battle tests, sent as text into the page or the game (evaluate()).

// A party at dungeon level L, all of the given star: three (PARTY_MAX) of the five below, by
// default a tank, a healer and a fire mage.
const party = (L, star, take = [0, 1, 4]) => {
  const mk = (role, cls, el) => {
    const c = { name: newName(), role, star, tier: 1, v: 1 };
    if (cls) c.cls = cls;
    if (el) c.el = el;
    addCls(c);
    ensureInv(c);
    setFloor(c, L - 1);
    c.rs = 60;
    c.hap = 60;
    return c;
  };
  S.champs = [
    mk('tank'),
    mk('healer'),
    mk('damage', 'Assassin'),
    mk('damage', 'Archer'),
    mk('damage', 'Mage', 'fire'),
  ].filter((c, i) => take.includes(i));
  S.bench = [];
  S.unlocked = L;
  S.started = true;
  RUN.busy = false;
};
const runOut = () => {
  if (R.raf) cancelAnimationFrame(R.raf);
  let n = 0;
  while (!R.over && n < 40000) {
    raidStep(0.05);
    n++;
  }
};

module.exports = { party, runOut };
