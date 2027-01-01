// How the build writes the 3D art in fewer letters (scripts/artpack.js). The build itself checks that
// the real art unpacks the same; these are the shapes of bytes the real art may not have today.
const { eq, ok } = require('./lib');
const { compactArt } = require('../../scripts/artpack.js');

const b64 = bytes => Buffer.from(bytes).toString('base64');
// A model file: its description in words, then `tail`.
const model = (said, tail) => {
  const head = Buffer.from(JSON.stringify(said).padEnd(40)),
    b = Buffer.alloc(20);
  b.write('glTF');
  b.writeUInt32LE(head.length, 12);
  return b64(Buffer.concat([b, head, Buffer.from(tail)]));
};
const through = art => {
  const out = compactArt(`const A3D = ${JSON.stringify(art)};\n`);
  return { out, back: new Function(out + 'return A3D')() };
};
const all = Array.from({ length: 256 }, (_, i) => i);

module.exports = {
  'bytes of every value, every length and every kind of repeat come back': () => {
    const art = {
      kit: { a: model({ accessors: [1, 2] }, all), b: model({ accessors: [1, 3] }, []) },
      tex: { one: 'data:image/webp;base64,' + b64([...all, ...all]), none: 'data:,' },
      clips: {
        // (each length, so that the letters' last five hold one byte, two, three and four)
        ends: all.slice(3, 20).map(n => b64(all.slice(0, n))),
        // the same byte over and over: a repeat that reads what it has only just written
        same: b64(new Array(70000).fill(255)),
        zero: b64(new Array(301).fill(0)),
        // repeats that start anywhere, not at every third byte
        off: [1, 2, 3].map(n => b64([...new Array(n).fill(7), ...all.slice(40, 90)])),
      },
      words: ["it's", 'a \\ and a "', '', 'data:text', 12.5, null, true],
    };
    const { out, back } = through(art);
    eq(back, art);
    ok(!/[\n\r]|<\//.test(out), 'one line, and nothing that ends the script');
    ok(out.length < 6000, `repeats are written once: ${out.length} letters`);
  },
  'art without models packs too, and a word that looks packed stops the build': () => {
    eq(through({ tex: { a: b64(all) } }).back, { tex: { a: b64(all) } });
    let said = '';
    try {
      through({ a: '^12' });
    } catch (e) {
      said = e.message;
    }
    ok(/sign for packed bytes/.test(said), said);
  },
};
