// Which lines of the wording table (js/text.js) the code and the page ask for, for the tests of it.
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '..');

// Keys written in the code ('tip.hurry', ...) and in index.html (data-t, data-t-label). A key
// ending in a dot ('walk.why.' + kind) stands for the family of lines that start with it.
const PREFIX =
  /^(ask|tip|lobby|tab|set|save|crash|load|map|bar|panel|mats|bld|portal|wx|wild|units|skill|skin|skills|synth|promo|lost|say|hero|walk|raid|in|lodge|work|ench|def|inv|row|soc|rel|store|wander|duty|sbm|mon|near|look|sq|field|job|board|packtown|packui|wear|trip|guild|gate|homes|tax|jail|debt|room|hold|journal|prop|mood|brew|potion|open|find|far|odds|paths|mode|hurt)\.[\w.]*$/;
function keysUsed() {
  const code = fs
    .readdirSync(path.join(ROOT, 'js'))
    .filter(f => f !== 'text.js' && f !== 'assets3d.js')
    .flatMap(f => {
      const js = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'),
        quoted = (/** @type {string} */ s) => [...s.matchAll(/'([\w.]+)'/g)].map(m => m[1]);
      // (tm() in js/mode.js asks for the line's '.normal' twin too, in a Normal town.)
      const twins = [...js.matchAll(/\btm\(([^,)]*)/g)]
        .flatMap(m => quoted(m[1]))
        .filter(k => !k.endsWith('.'))
        .map(k => k + '.normal');
      return [...quoted(js), ...twins];
    })
    .filter(k => PREFIX.test(k));
  const page = [
    ...fs
      .readFileSync(path.join(ROOT, 'index.html'), 'utf8')
      .matchAll(/data-t(?:-label)?="([^"]+)"/g),
  ].map(m => m[1]);
  return [...new Set([...code, ...page])];
}

module.exports = { PREFIX, keysUsed };
