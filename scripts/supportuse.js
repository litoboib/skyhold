// How often the computer uses each support skill in the goblin town, and what it brought
// (docs/proposals/SUPPORT_USE.md). Whole battles by the rules alone, with the parties and the dice of
// `npm run balance` (a tank, a healer and a third who knows one enhancer's or sabotager's skill, all
// 1★, nobody steering). Nothing is changed: every step is only looked at.
// Usage: node scripts/supportuse.js        40 battles for each skill
//        node scripts/supportuse.js 100    100 each
const { withGame } = require('../tests/rules/lib'),
  { party } = require('./balanceplayer');
const N = +process.argv[2] || 40,
  CHUNK = 20; // battles to one set of dice, as in scripts/balance.js

// One battle, nobody steering. For each skill: uses, and what came of it.
const watch = () => {
  const STEP = 0.05,
    use = {},
    row = k =>
      (use[k] ||= {
        uses: 0,
        health: 0,
        spared: 0,
        more: 0,
        lifted: 0,
        held: 0,
        broken: 0,
        secs: 0,
      }),
    out = { use, fights: 0, secs: 0, taken: 0, dealt: 0 },
    told = (globalThis.told ||= []);
  if (!told.on) {
    told.on = true;
    on('fx', (kind, u, t) => kind === 'restore' && told.push([u, t]));
  }
  window.skyAuto = true;
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  const landing = new Map(); // a long heal on its way: whose, which spell
  let steps = 0;
  while (!R.over && steps < 36000) {
    const U = R.units,
      was = U.map(u => ({
        ...{ hp: u.hp, sh: u.sh || 0, dead: u.dead, cast: u.cast, calm: u.calm || 0 },
        ...{ ails: (u.ails || []).length, hcd: { ...u.hcd }, hots: (u.hots || []).map(h => h.id) },
      })),
      foes = R.gobs.map(g => ({ hp: g.hp, snared: g.snared > 0 })),
      awake = raidAggro().length,
      buff = { ...R.buff },
      debuff = { ...R.debuff },
      broken = R.broken || 0;
    told.length = 0;
    raidStep(STEP);
    steps++;
    if (R.over) break;
    if (awake) out.secs += STEP;
    if (awake && !raidAggro().length) out.fights++;
    const used = [];
    U.forEach((u, i) => {
      if (was[i].dead) return;
      for (const k in u.hcd)
        if ((u.hcd[k] || 0) > (was[i].hcd[k] || 0) && (HEAL_SKILLS[k] || SUPPORT_USE[k])) {
          row(k).uses++;
          used.push(k);
          if (u.cast && !was[i].cast) landing.set(u, k);
        }
    });
    // Health that came back, to the skill it came from: a heal told in this step, else a heal
    // over time still on them. (Rest, Second Wind and gear are not counted.)
    U.forEach((u, i) => {
      const got = u.hp - was[i].hp;
      if (was[i].dead || u.dead || !(got > 0) || was[i].calm >= RAID.calm) return;
      const by = told.find(h => h[1] === u || h[0] === h[1]),
        k = by ? used.find(x => HEAL_SKILLS[x]) || landing.get(by[0]) : was[i].hots[0];
      if (k && HEAL_SKILLS[k]) row(k).health += got / u.max;
    });
    U.forEach((u, i) => {
      if ((u.ails || []).length < was[i].ails && used.includes('cleanse')) row('cleanse').lifted++;
    });
    // Damage the party took, and what Ward and Hex took off it; what Vigor's shield took.
    let taken = 0;
    U.forEach((u, i) => {
      if (was[i].dead) return;
      taken += Math.max(0, was[i].hp - u.hp) / u.max;
      if (was[i].sh > (u.sh || 0) && !used.includes('Vigor'))
        row('Vigor').spared += (was[i].sh - (u.sh || 0)) / u.max;
    });
    out.taken += taken;
    const ward = buff.Ward > 0 ? SUPPORT.Ward : 1,
      hex = debuff.Hex > 0 ? SUPPORT.Hex : 1,
      whole = taken / (ward * hex);
    if (ward < 1) row('Ward').spared += whole * (1 - ward);
    if (hex < 1) row('Hex').spared += whole * ward * (1 - hex);
    // Damage the party dealt, and the share that was the skill's (each as its own amount says).
    let dealt = 0;
    R.gobs.forEach((g, j) => (dealt += Math.max(0, foes[j].hp - Math.max(0, g.hp)) / g.max));
    out.dealt += dealt;
    let base = dealt;
    for (const [k, on] of [
      ['Fury', buff.Fury > 0],
      ['Focus', buff.Focus > 0],
      ['Pierce', buff.Pierce > 0],
      ['Wither', debuff.Wither > 0],
    ])
      if (on) {
        row(k).more += base * (1 - 1 / SUPPORT[k]);
        base /= SUPPORT[k];
      }
    if (awake)
      for (const k of Object.keys(SUPPORT_USE))
        if (buff[k] > 0 || debuff[k] > 0 || R.laid.some(l => l.k === k)) row(k).secs += STEP;
    R.gobs.forEach((g, j) => g.snared > 0 && !foes[j].snared && row('Snare').held++);
    if ((R.broken || 0) > broken && used.includes('Silence'))
      row('Silence').broken += R.broken - broken;
  }
  out.won = !!R.won;
  out.names = Object.fromEntries(Object.entries(HEAL_SKILLS).map(([k, h]) => [k, [h.n, h.type]]));
  raidForget();
  return out;
};

const KIND = {
  instant: 'at once',
  cast: 'after a prayer',
  hot: 'over time',
  group: 'everyone near',
  cleanse: 'lifts an ailment',
};
const SKILLS = [
  ...['Vigor', 'Fury', 'Haste', 'Ward', 'Focus', 'Edge', 'Pierce', 'War Banner'],
  ...['Slow', 'Hex', 'Silence', 'Wither', 'Snare'],
];
(async () => {
  const sum = {},
    heals = {},
    names = {};
  let allFights = 0;
  for (const skill of SKILLS) {
    const s = (sum[skill] = { n: 0, won: 0, fights: 0, secs: 0, taken: 0, dealt: 0, use: null });
    for (let chunk = 0; chunk * CHUNK < N; chunk++)
      await withGame({ seed: 'balance' + (chunk || '') }, async game => {
        for (let i = 0; i < Math.min(CHUNK, N - chunk * CHUNK); i++) {
          await game.evaluate(
            ([party, who]) => eval(`(${party})`)(who),
            [party.toString(), [1, 1, skill]],
          );
          const r = await game.evaluate(watch);
          s.n++;
          s.won += r.won;
          for (const k of ['fights', 'secs', 'taken', 'dealt']) s[k] += r[k];
          allFights += r.fights;
          Object.assign(names, r.names);
          for (const [k, u] of Object.entries(r.use)) {
            const to = k === skill ? (s.use ||= {}) : (heals[k] ||= {});
            for (const f in u) to[f] = (to[f] || 0) + u[f];
          }
        }
      });
  }
  const f1 = x => (Math.round(x * 10) / 10).toFixed(1),
    pc = x => Math.round(x * 100) + '%';
  console.log(`${N} battles for each skill, ${allFights} fights in all.\n`);
  console.log(
    '| Skill | Wins | Uses a fight | Seconds of a fight it works | What it brought, for each use |',
  );
  console.log('| --- | --- | --- | --- | --- |');
  for (const skill of SKILLS) {
    const s = sum[skill],
      u = s.use || { uses: 0 },
      each = x => (u.uses ? x / u.uses : 0),
      what = [
        u.spared &&
          `${pc(each(u.spared))} of a health bar not lost (${pc(u.spared / (u.spared + s.taken))} of all damage)`,
        u.more &&
          `${pc(each(u.more))} of a monster's health more (${pc(u.more / s.dealt)} of all damage dealt)`,
        u.held && `${f1(each(u.held))} monsters held`,
        skill === 'Silence' && `${f1(each(u.broken || 0))} casts broken`,
      ].filter(Boolean);
    console.log(
      `| ${skill} | ${s.won}/${s.n} | ${f1(u.uses / s.fights)} | ${u.secs ? pc(u.secs / s.secs) : ''} | ${what.join('; ') || 'not counted as an amount'} |`,
    );
  }
  console.log('\n| Heal | Kind | Uses a fight | Health given, for each use | Ailments lifted |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const [k, u] of Object.entries(heals).sort((a, b) => b[1].uses - a[1].uses))
    console.log(
      `| ${names[k][0]} | ${KIND[names[k][1]]} | ${f1(u.uses / allFights)} | ${names[k][1] === 'cleanse' ? '' : pc(u.uses ? u.health / u.uses : 0) + ' of a health bar'} | ${u.lifted || ''} |`,
    );
})().catch(e => {
  console.error(e);
  process.exit(1);
});
