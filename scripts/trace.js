// Makes a crash report from the built game readable: every place in it that points into
// skyhold.html (one long file) or the installed app's page (whose address is only its folder:
// https://.../skyhold/) is turned into the source file and line it came from.
//   npm run trace -- report.txt      (or paste the report: npm run trace, then Ctrl-D)
// It reads dist/skyhold.map.json, written by npm run build. Build from the same commit as the
// report (its "Version:" line names it) for the lines to match.
const fs = require('fs'),
  path = require('path');
const root = path.resolve(__dirname, '..');

// Base64 VLQ, the number format of source maps.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function vlq(str) {
  const out = [];
  let n = 0,
    shift = 0;
  for (const ch of str) {
    const d = B64.indexOf(ch);
    n += (d & 31) << shift;
    if (d & 32) shift += 5;
    else {
      out.push(n & 1 ? -(n >>> 1) : n >>> 1);
      n = 0;
      shift = 0;
    }
  }
  return out;
}
// Each generated line: a list of [column, source, line, column], sorted by column.
function decode(map) {
  const lines = [];
  let src = 0,
    sl = 0,
    sc = 0;
  for (const row of map.mappings.split(';')) {
    const segs = [];
    let gc = 0;
    for (const seg of row.split(',')) {
      if (!seg) continue;
      const v = vlq(seg);
      gc += v[0];
      if (v.length >= 4) {
        src += v[1];
        sl += v[2];
        sc += v[3];
        segs.push([gc, src, sl, sc]);
      }
    }
    lines.push(segs);
  }
  return lines;
}

// skyhold.html:line:col (1-based, as browsers print them) to "js/file.js:line:col".
function place(lines, map, first, line, col) {
  if (line < first) return 'three.js or the 3D art';
  const segs = lines[line - first];
  if (!segs || !segs.length) return null;
  let best = segs[0];
  for (const s of segs) if (s[0] <= col - 1) best = s;
  const file = path.relative(root, path.resolve(root, 'dist', map.sources[best[1]])),
    fn = around(file, best[2]);
  return `${file}:${best[2] + 1}:${best[3] + 1}` + (fn ? ` in ${fn}` : '');
}
// The name of the function a source line sits in: the built file's names are shortened, so the
// report's own "at xY" says little. Looks upward for the nearest function's first line.
const files = {};
function around(file, line) {
  if (!(file in files))
    try {
      files[file] = fs.readFileSync(path.join(root, file), 'utf8').split('\n');
    } catch (e) {
      files[file] = null;
    }
  const src = files[file];
  for (let i = Math.min(line, src ? src.length - 1 : -1); i >= 0; i--) {
    const m =
      /^(?:export )?(?:async )?function\*? ?(\w+)/.exec(src[i]) ||
      /^(?:export )?(?:const|let) (\w+) = (?:async )?(?:\([^)]*\)|\w+) =>/.exec(src[i]);
    if (m) return m[1];
  }
  return '';
}

// 'skyhold.html:12:34', or the app's page: '.../:12:34', '.../index.html:12:34', '.../?launch=x:12:34'.
const PLACE =
  /(skyhold\.html|https?:\/\/[^\s()]*?\/(?:index\.html)?(?:[?#][^\s():]*)?):(\d+):(\d+)/g;
function trace(report, mapData) {
  const lines = decode(mapData.map);
  return report.replace(PLACE, (all, page, l, c) => {
    const first = page === 'skyhold.html' ? mapData.line : mapData.app,
      p = place(lines, mapData.map, first, +l, +c);
    return p ? `${all} → ${p}` : all;
  });
}
module.exports = { trace };

if (require.main === module) {
  const mapPath = path.join(root, 'dist', 'skyhold.map.json');
  if (!fs.existsSync(mapPath)) {
    console.error('No dist/skyhold.map.json: run npm run build first.');
    process.exit(1);
  }
  const mapData = JSON.parse(fs.readFileSync(mapPath, 'utf8'));
  const report = fs.readFileSync(process.argv[2] || 0, 'utf8');
  const want = (report.match(/Version: \S+ \((\w+)/) || [])[1];
  if (want && mapData.build.commit && want !== mapData.build.commit)
    console.error(
      `Note: the report is from commit ${want}, the map from ${mapData.build.commit}. ` +
        `For exact lines: git checkout ${want} && npm run build, then trace again.\n`,
    );
  console.log(trace(report, mapData));
}
