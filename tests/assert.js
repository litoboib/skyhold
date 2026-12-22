// The tests' tiny assert, shared by the browser tests (lib.js) and the rules tests (rules/lib.js).
class Fail extends Error {}
function ok(cond, msg) {
  if (!cond) throw new Fail(msg);
}
function eq(a, b, msg) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw new Fail(`${msg}: got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`);
}
module.exports = { Fail, ok, eq };
