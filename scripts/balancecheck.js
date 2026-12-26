// The --check of the balance reports (scripts/balance.js and scripts/balancemist.js): compares the
// results with the saved ones. A table (in GitHub's run summary too) and one warning for all big
// moves; it never fails.
const fs = require('fs'),
  path = require('path');

/**
 * now: the new results, row by row; file: where the old ones are kept; save: the command that keeps
 * new ones; move: how far each number may go before it is called out (secs: as a share of itself;
 * or a function of the old row and the new that gives the limit);
 * columns: [key, heading, how it is written]; brief: list only the rows that moved.
 */
module.exports = function compare({ title, file, save, now, named, move, columns, brief }) {
  const was = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {},
    rows = [],
    moved = [];
  for (const k in now) {
    const a = was[k],
      b = now[k],
      big =
        a &&
        Object.keys(move).some(
          f =>
            Math.abs(b[f] - a[f]) >
            (typeof move[f] === 'function'
              ? move[f](a, b)
              : f === 'secs'
                ? move.secs * a.secs
                : move[f]),
        );
    if (big) moved.push(named(k));
    if (brief && a && !big) continue;
    const cells = columns.map(([f, , fmt]) => (a ? `${fmt(a[f])} → ${fmt(b[f])}` : fmt(b[f])));
    rows.push(`| ${big ? '⚠️ ' : ''}${named(k)} | ${cells.join(' | ')} |`);
  }
  const table = rows.length
    ? [
        `| Case | ${columns.map(c => c[1]).join(' | ')} |`,
        `| --- |${' --- |'.repeat(columns.length)}`,
        ...rows,
        '',
      ]
    : [];
  const md = [
    `### ${title}`,
    moved.length
      ? `Numbers moved a lot on: ${moved.join('; ')}. If that was meant, run \`${save}\` and commit scripts/${path.basename(file)}.`
      : `No big moves since scripts/${path.basename(file)} was saved.`,
    '',
    ...table,
  ].join('\n');
  console.log('\n' + md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  if (moved.length) console.log(`::warning title=${title} moved::${moved.join('; ')}`);
};
