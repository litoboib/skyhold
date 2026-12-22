// The rules shuffle with sort(() => rand() - 0.5): how often such a sort rolls the dice, and where
// each piece lands, is up to the browser, and Node's own sort does it another way. This puts in a
// sort that asks as Chromium's does (each piece is placed among those before it by halving), so a
// seed summons the same champions in Node as on the page. (An ordinary sort comes out the same
// whichever way it is done.) Runs inside the game, before the rules load: tests/rules/world.js,
// and tests/node.test.js on the page.
module.exports = function steadySort() {
  const own = Array.prototype.sort;
  Object.defineProperty(Array.prototype, 'sort', {
    configurable: true,
    writable: true,
    value: function (cmp) {
      if (!cmp || this.length > 64) return own.call(this, cmp);
      for (let i = 1; i < this.length; i++) {
        const x = this[i];
        let lo = 0,
          hi = i;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (cmp(x, this[mid]) < 0) hi = mid;
          else lo = mid + 1;
        }
        this.copyWithin(lo + 1, lo, i);
        this[lo] = x;
      }
      return this;
    },
  });
};
