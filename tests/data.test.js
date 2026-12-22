// The packed 3D art (js/assets3d.js): every piece the code names is there, and none is unused or
// too big. The data tables are checked in tests/rules/data.test.js.
const fs = require('fs'),
  path = require('path');
const { withPage, ok } = require('./lib');

// Kit piece names written in the 3D code ('wall-door', 'roof-high-side', ...).
const KIT_WORD =
  /^(wall|roof|tower|battlement|column|structure|detail|fence|floor|barrels|bricks|ladder|overhang|stairs|tree)(-[a-z]+)*$/;
// Names of the kit's materials, which the code also writes, not pieces.
const MATERIALS = ['tree', 'fence'];
const kitNames = () => [
  ...new Set(
    fs
      .readdirSync(path.join(__dirname, '..', 'js'))
      .filter(f => /3d/.test(f) && f !== 'assets3d.js')
      .flatMap(f =>
        [...fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').matchAll(/'([a-z-]+)'/g)]
          .map(m => m[1])
          .filter(n => KIT_WORD.test(n) && !MATERIALS.includes(n))
          // and the village kit's and the furniture's ('v:Wall_Plaster_Straight', 'p:Bench', ...)
          .concat(
            [
              ...fs
                .readFileSync(path.join(__dirname, '..', 'js', f), 'utf8')
                .matchAll(/'([vp]:[A-Za-z0-9_]+)'/g),
            ].map(m => m[1]),
          ),
      ),
  ),
];

module.exports = {
  // A missing kit piece draws nothing, without an error: this catches a misspelled one.
  'every 3D kit piece the code builds with is packed': () =>
    withPage(async page => {
      // Stonebridge's own models (js/stonebridgeplaces.js) are town packs, not kit pieces.
      const { PLACES } = await import(path.join(__dirname, '..', 'js', 'stonebridgeplaces.js')),
        town = Object.keys(PLACES.models);
      const missing = await page.evaluate(
        ([names, town]) => names.filter(n => !A3D.kit[n] && !town.includes(n)),
        [[...new Set(kitNames())], town],
      );
      ok(!missing.length, 'not in js/assets3d.js: ' + missing.join(', '));
    }),
  // Art stays lean: each packed piece is used by the code and none is outsized. A limit here is
  // about half again the biggest such piece now; a model or picture past it was likely added
  // at full size by mistake (pack it with scripts/pack3d.mjs, which squeezes it).
  'packed art is all used and each piece stays small': () =>
    withPage(async page => {
      const KB = 1024,
        LIMIT = { kit: 110 * KB, chars: 120 * KB, skins: 40 * KB, tex: 30 * KB, picture: 160 * KB };
      const r = await page.evaluate(names => {
        const used = new Set(names);
        const sizes = {};
        for (const sec of ['kit', 'chars', 'skins', 'tex'])
          for (const [k, v] of Object.entries(A3D[sec]))
            sizes[sec + ':' + k] = Math.round((v.length * 3) / 4); // base64 to bytes
        return { unused: Object.keys(A3D.kit).filter(k => !used.has(k)), sizes };
      }, kitNames());
      ok(!r.unused.length, 'packed but never built: ' + r.unused.join(', '));
      const big = Object.entries(r.sizes).filter(([k, n]) => n > LIMIT[k.split(':')[0]]);
      for (const f of fs
        .readdirSync(path.join(__dirname, '../assets'))
        .filter(f => /\.(webp|png)$/.test(f))) {
        const n = fs.statSync(path.join(__dirname, '../assets', f)).size;
        if (n > LIMIT.picture) big.push(['assets/' + f, n]);
      }
      ok(
        !big.length,
        'too big: ' + big.map(([k, n]) => `${k} ${Math.round(n / KB)} KB`).join(', '),
      );
    }),
};
