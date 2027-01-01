// Whole towns played by today's rules and by godot/rules/town/, step by step on the same dice:
//   GODOT=... node tools/godot-check/town/play.js [towns] [days] [first seed]
// Two ways: "sync" sets the Godot town to today's after every step (every step is judged alone, so one
// difference does not hide the next); "run" sets it once, so that a whole game must stay the same.
// WHOLE=1: trips into the Mist last all their seven days (minutes), not mostly one.
// ZONE=America/New_York: the same in another time zone, each town founded just before its clocks change.
process.env.TZ = process.env.ZONE || 'UTC';
const { openGame } = require('../../../tests/rules/lib');
const path = require('path');
const { ROOT, project, godot, atOnce, put, get, parted } = require('./lib');
const driver = require('./driver');
const lifted = require('./lifted');
const { FIGHTS } = require('../battle/fights');
const { cutMath } = require('../battle/lib');

// Numbers that go through exp() or pow() may differ in the last digits.
const NEAR = 1e-12;
// (In a battle, sines and the like are cut to ten digits on both sides, and thousands of them add up.)
const FOUGHT = 1e-8;
const BATTLES = new Set(['deeds.battle', 'deeds.set_out', 'deeds.trip_on']);
// A thing's own number is the device's dice; the save's version is each game's own.
const SKIP = ['id'];
// The answer is only for the check, or is worded for a web page.
const UNSAID = new Set(['town_gain', 'found_plain']);

/** When the clocks change here, and to what: [[moment, ms from UTC], ...]. */
const START = 1780304400000,
  HOUR = 3600000,
  ZONE = (() => {
    const off = at => -new Date(at).getTimezoneOffset() * 60000,
      list = [[START - 4000 * HOUR, off(START - 4000 * HOUR)]];
    for (let at = START - 4000 * HOUR; at < START + 12000 * HOUR; at += HOUR / 2)
      if (off(at) !== list[list.length - 1][1]) list.push([at, off(at)]);
    return list;
  })();
/** The moment a town is founded. */
const startOf = seed => {
  const turns = ZONE.slice(1).filter(z => z[0] > START);
  return turns.length ? turns[seed % turns.length][0] - (20 + ((seed * 37) % 90)) * HOUR : START;
};

const exact = v =>
  typeof v === 'string' && /^~[0-9a-f]{16}$/.test(v)
    ? Buffer.from(v.slice(1), 'hex').readDoubleLE(0)
    : Array.isArray(v)
      ? v.map(exact)
      : v && typeof v === 'object'
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, exact(x)]))
        : v;

/** The town after a step: what it changed, and what it took away. */
const after = (town, { delta = {}, gone = [] }) => {
  const now = { ...town, ...exact(delta) };
  gone.forEach(k => delete now[k]);
  return now;
};

/** How the battles and trips went, for the last line but one. */
const count = (all, { op, args: [kind, , names], ret }) => {
  if (!ret || op === 'deeds.set_out') return;
  // (Who may go through the portal: how often each was tried, and how often they went.)
  if (op === 'deeds.portal') {
    const n = (all.portal ||= {}),
      [went, tried] = n[names] || [0, 0];
    n[names] = [went + +ret[0], tried + 1];
    return;
  }
  const what = op === 'deeds.battle' ? kind : 'trip';
  if (what === 'trip' && !ret.over) return;
  const n = (all[what] ||= { over: 0, won: 0, dead: 0 });
  n.over++;
  n.won += +ret.won;
  n.dead += ret.dead.length;
};

(async () => {
  const [towns = 6, days = 12, first = 0] = process.argv.slice(2).map(Number);
  project();
  const total = { steps: 0, bad: 0, ints: new Map() },
    kinds = new Map(),
    ran = new Map(),
    fought = {};
  const seeds = Array.from({ length: towns }, (_, i) => first + i);
  await atOnce(seeds, async seed => {
    const game = await openGame({
      seed: 'play' + seed,
      init: `() => void (Date.now = () => ${startOf(seed)})`,
    });
    const steps = await game.evaluate(
        `async a => { try { globalThis.conversation = (await import(a.talk)).conversation; new Function('a', a.lifted)({ rows: (await import(a.town)).ROWS }); new Function(a.fights)(); return (${driver})(a); } catch (e) { throw new Error(e.stack); } }`,
        {
          seed,
          days,
          whole: !!process.env.WHOLE,
          start: startOf(seed),
          talk: 'file://' + path.join(ROOT, 'js/interiortalk.js'),
          town: 'file://' + path.join(ROOT, 'js/stonebridge.js'),
          lifted: lifted(),
          // (Nobody holds the stick here: there is no march to go on with.)
          fights: `const marchOn = () => {};
            ${FIGHTS}
            const cut = fn => {
              const { sin, cos, atan2, pow, hypot } = Math;
              (${cutMath})();
              try { return fn(); } finally { Object.assign(Math, { sin, cos, atan2, pow, hypot }); }
            };
            globalThis.fights = { doIt, player, traveler, picture, cut };`,
        },
      ),
      errors = await game.close();
    if (errors.length) throw new Error(errors[0]);
    const name = 'play' + (process.env.ZONE || '').replace(/\W/g, '') + seed;
    // (What the two modes came to, js/mode.js: counted from what today's game wrote down.)
    const text = steps.map(s => JSON.stringify(s)),
      times = re => text.filter(x => re.test(x)).length,
      m = (fought.modes ||= {
        normal: 0,
        chosen: 0,
        none: 0,
        fell: 0,
        well: 0,
        soft: 0,
        hard: 0,
        rite: 0,
        shares: 0,
      }),
      chose = text.filter(x => /"op":"choose_mode"/.test(x)).pop();
    m[chose ? (/"args":\["normal"\]/.test(chose) ? 'normal' : 'chosen') : 'none']++;
    m.fell += times(/"line":"[^"]* fell and woke at the inn/);
    m.well += times(/"line":"[^"]* is well again/);
    m.soft += times(/"soft":1/);
    m.hard += times(/"op":"harden"[^]*"ret":true/);
    m.rite += times(/"op":"try_promote"[^]*"hurt":true/);
    m.shares += times(/"shares":\d/);
    put(name + '.steps', steps);
    put(name + '.world', [{ start: startOf(seed), zone: ZONE }]);
    const both = ['sync', 'run'].map(way => godot('play', name, way));
    for (const [w, way] of ['sync', 'run'].entries()) {
      const said = await both[w],
        got = get(`${name}.${way}`),
        wrong = said.split('\n').filter(l => /ERROR|leaked/.test(l));
      if (wrong.length) {
        console.log(`${name} ${way}: Godot says`);
        console.log(
          [...new Set(said.split('\n').filter(l => /ERROR|at:|\[\d\]/.test(l)))]
            .slice(0, 40)
            .join('\n'),
        );
      }
      if (got.length !== steps.length)
        console.log(`${name} ${way}: Godot stopped after ${got.length} of ${steps.length} steps`);
      let bad = 0;
      // (The whole town on either side: what a step wrote anew without changing it is no difference.)
      let js = {},
        gd = {};
      for (const [i, g] of got.entries()) {
        const s = steps[i];
        if (way === 'sync') gd = { ...js };
        const apart = s.op === 'start' || s.op === 'aside',
          was = way === 'run' ? {} : js;
        js = after(js, s);
        gd = after(gd, apart ? s : g);
        if (apart) continue;
        const keys = Object.keys({ ...js, ...gd }).filter(
            k => k !== 'v' && k !== 'mistRun' && (js[k] !== was[k] || gd[k] !== was[k]),
          ),
          of = town => Object.fromEntries(keys.map(k => [k, town[k]]));
        if (way === 'sync') {
          total.steps++;
          const r = ran.get(s.op) || [0, 0];
          if (BATTLES.has(s.op) || s.op === 'deeds.portal') count(fought, s);
          ran.set(s.op, [r[0] + 1, r[1] + (Object.keys(s.delta).length ? 1 : 0)]);
        }
        const look = { near: BATTLES.has(s.op) ? FOUGHT : NEAR, skip: SKIP },
          out = [
            ...(g.why ? [g.why] : []),
            ...parted(of(js), of(gd), look),
            ...(UNSAID.has(s.op) ? [] : parted(exact(s.ret), g.ret, look, 'said')),
            ...parted(s.last, g.last, {}, 'dice'),
          ];
        for (const at of g.ints || []) {
          const k = at.replace(/\.\d+(?=\.|$)/g, '.*');
          if (!total.ints.has(k)) total.ints.set(k, `${s.op} (step ${i} of ${name})`);
        }
        if (!out.length) continue;
        bad++;
        total.bad++;
        if (way === 'run') {
          console.log(
            `${name} run: parts at step ${i} of ${steps.length} (${s.op})\n  ${out.join('\n  ')}`,
          );
          break;
        }
        const k = s.op + ' · ' + out[0].replace(/[\d.]+/g, '#').slice(0, 60);
        if (!kinds.has(k))
          kinds.set(k, {
            n: 0,
            text: `${name} step ${i} ${s.op} ${JSON.stringify(s.args)?.slice(0, 200)}\n  ${out.join('\n  ')}`,
          });
        kinds.get(k).n++;
      }
      if (way === 'run' && !bad && got.length === steps.length)
        console.log(`${name}: ${steps.length} steps in one go, the same save at every one`);
    }
  });
  for (const { n, text } of [...kinds.values()].slice(0, 25)) console.log(`×${n} ${text}`);
  if (total.ints.size)
    console.log(
      'whole numbers where floats belong:',
      [...total.ints]
        .slice(0, 40)
        .map(x => x.join(' in '))
        .join('\n  '),
    );
  console.log(`${total.steps} steps of ${ran.size} kinds judged alone; ${total.bad} parted`);
  console.log(
    `real battles: ${Object.entries(fought)
      .filter(([k]) => k !== 'portal' && k !== 'modes')
      .map(([k, n]) => `${k} ${n.over} (${n.won} won, ${n.dead} fell)`)
      .join(', ')}`,
  );
  const m = fought.modes;
  console.log(
    `modes: ${m.normal} Normal towns, ${m.chosen} chosen Hardcore, ${m.none} with no choice; steps with news of someone hurt ${m.fell}, well again ${m.well}, fell in a battle cut short ${m.soft}; became Hardcore ${m.hard}; hurt by the rite ${m.rite}; a trip shared with the fallen ${m.shares}`,
  );
  console.log(
    `through the portal: ${Object.entries(fought.portal || {})
      .map(([k, [went, tried]]) => `${k} ${went} of ${tried}`)
      .join(', ')}`,
  );
  if (process.env.KINDS)
    console.log(
      [...ran]
        .sort((a, b) => b[1][0] - a[1][0])
        .map(([k, [n, m]]) => `${k} ${n}${m ? ` (${m} changed the town)` : ''}`)
        .join(', '),
    );
  if (total.bad || total.ints.size) process.exitCode = 1;
})().catch(e => {
  console.error(e);
  process.exit(1);
});
