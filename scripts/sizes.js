// The lint rule that keeps the game's files small enough to stay one thing each (npm run lint,
// eslint.config.js; the plan for cutting the big ones is docs/MODULES.md). A file of js/ that is not a
// table of data may have LIMIT lines, not counting its imports. The ones that were already longer when the rule came (25
// December 2026) are listed here with the length they had: that is their ceiling. A ceiling only ever
// goes down: a file that has shrunk must have its number lowered to match (the message says to what),
// and at LIMIT or less its line is removed. Nobody raises a number or adds a line: cut the file.
const LIMIT = 600;
/** @type {Record<string, number>} */
const CEILINGS = {
  'raiddraw.js': 991,
  'raidfight.js': 937,
  'square3dplaces.js': 875,
  'delve3d.js': 867,
  'town3d.js': 780,
  'hitfx.js': 730,
  'delve3dframe.js': 724,
  'raid.js': 710,
};
// Tables may be as long as what they list: the data files of scripts/layers.js, and the tables of
// small drawings, one per skill or item.
const TABLES = [...require('./layers.js').data, 'skillart.js', 'itemart.js', 'classskillart.js'];

/** How many lines a file's text has (as `wc -l` counts them), its imports apart: a file that hands
 * part of itself to another must not be stopped for the line that names where it went.
 * @param {string} text */
const linesOf = text => {
  const rest = text.replace(/^import\b[^;]*;[^\n]*\n?/gm, '');
  return rest ? rest.split('\n').length - (rest.endsWith('\n') ? 1 : 0) : 0;
};
/**
 * What is wrong with the length of a file, or '' if nothing is.
 * @param {string} name the file's name, without its folder @param {number} lines
 * @param {{ limit?: number, ceilings?: Record<string, number>, tables?: string[] }} [by]
 */
function judge(name, lines, { limit = LIMIT, ceilings = CEILINGS, tables = TABLES } = {}) {
  if (tables.includes(name)) return '';
  const most = ceilings[name],
    plan = 'docs/MODULES.md says how it is to be cut';
  if (most === undefined)
    return lines > limit
      ? `${name} has ${lines} lines, more than the ${limit} a file may have: move part of it to a file of its own (${plan}).`
      : '';
  if (lines > most)
    return `${name} has grown to ${lines} lines, past its ceiling of ${most}: put the new part in a file of its own (${plan}).`;
  if (lines <= limit)
    return `${name} is down to ${lines} lines: remove its line from CEILINGS in scripts/sizes.js.`;
  if (lines < most)
    return `${name} is down to ${lines} lines: lower its ceiling in scripts/sizes.js from ${most} to ${lines}.`;
  return '';
}
/** The rule, for these numbers (the game's own unless a test gives others). @param {Parameters<typeof judge>[2]} [by] */
const ruleFor = by => ({
  meta: { type: 'problem', schema: [] },
  create(/** @type {any} */ context) {
    return {
      Program(/** @type {any} */ node) {
        const name = String(context.filename).split(/[\\/]/).pop() || '',
          message = judge(name, linesOf(context.sourceCode.text), by);
        if (message) context.report({ node, loc: { line: 1, column: 0 }, message });
      },
    };
  },
});

module.exports = { LIMIT, CEILINGS, TABLES, linesOf, judge, ruleFor, rule: ruleFor() };
