// Proof that a change to the fight's code changed nothing: 99 seeded battles of level 1 in plain Node,
// where every champion knows every skill of their class and a player with dice of their own taps,
// aims, dashes and switches at random (a third each: that player, the balance reports' person, nobody).
// Each line ends in a fingerprint of every position, health and mana at every step. Run it before
// and after, and compare:
//   node --no-warnings scripts/balanceprint.js > before.txt   (about a minute and a half)
// The same lines: the same fights, to the last digit. (A changed number in a table changes them.)
/* global balancePerson */
const N = +(process.argv[2] || 3);
const { openGame } = require('../tests/rules/lib'),
  { party, person } = require('./balanceplayer');
const TH = [
  'Archer',
  'Assassin',
  'Brawler',
  'Mage:fire',
  'Mage:water',
  'Mage:earth',
  'Mage:wind',
  'Mage:lightning',
  'Necromancer',
  'enhancer',
  'sabotager',
];
const jobs = [];
for (const th of TH)
  for (let i = 0; i < N; i++)
    for (const mode of ['random', 'person', 'auto']) jobs.push([th, i, mode]);
const out = {};
let k = 0,
  cover = {};
async function one([th, i, mode]) {
  const g = await openGame({ seed: 'fp' + i + th });
  await g.evaluate(party, [1, 1 + (i % 3), th.split(':')[0]]);
  if (mode === 'person') await g.evaluate(person);
  out[[th, i, mode]] = await g.evaluate(
    ([th, i, mode]) => {
      const c = S.champs[2],
        cls = c.cls;
      if (th.includes(':')) {
        c.el = th.split(':')[1];
      }
      if (c.role === 'damage')
        c.dskills = Object.keys(DPS_SKILLS).filter(k =>
          DPS_SKILLS[k].for.some(
            f => f === cls || f === (['Brawler', 'Assassin'].includes(cls) ? 'melee' : 'ranged'),
          ),
        );
      if (SKILLS[c.role]) c.sskills = SKILLS[c.role].slice();
      S.champs[1].heals = Object.keys(HEAL_SKILLS);
      if (cls === 'Mage') {
        c.lv = 60;
      }
      S.champs.forEach(c => ensureInv(c));
      window.skyAuto = mode === 'auto';
      startDungeon(1);
      let h = 2166136261;
      const f = new Float64Array(1),
        b = new Uint8Array(f.buffer);
      const mix = v => {
        f[0] = +v || 0;
        for (let j = 0; j < 8; j++) {
          h = Math.imul(h ^ b[j], 16777619);
        }
      };
      let s = 12345 + i * 77;
      const rnd = () =>
        ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + i) | 0), (s >>> 0) % 1e6) / 1e6;
      const think =
        mode === 'person'
          ? balancePerson(true, u => {
              const g = raidNearestGob(u, R.gobs);
              if (g && !R.dest) delveTap(g.x, g.y);
            })
          : null;
      const used = {};
      let st = 0;
      while (!R.over && st < 6000) {
        if (mode === 'person' && st % 5 === 0) think();
        if (mode === 'random') {
          if (st % 400 === 0)
            R.units.forEach(u => {
              if (!u.dead) {
                u.hp = Math.max(u.hp, u.max * 0.7);
                u.mp = u.mmax;
              }
            });
          if (st % 8 === 0) {
            if (st % 240 === 0) {
              const al = raidAlive();
              R.lead = al[Math.floor(rnd() * al.length)] || R.lead;
            }
            const u = R.lead,
              foes = raidAggro();
            if (!foes.length) {
              const g = raidNearestGob(u, R.gobs);
              if (g) delveTap(g.x, g.y);
            } else {
              const r = rnd(),
                ab = raidAbilities(u),
                a = ab[Math.floor(rnd() * ab.length)];
              const g = raidNearestGob(u, foes);
              if (a && r < 0.6) {
                const at =
                  a.ring?.spot && rnd() < 0.6
                    ? { x: g.x + rnd() * 60 - 30, y: g.y + rnd() * 60 - 30 }
                    : undefined;
                const why = raidCast(
                  u,
                  a.id,
                  a.ring?.arc ? rnd() * 6 - 3 : undefined,
                  undefined,
                  at,
                );
                used[a.id + (at ? '@' : '') + (why ? '-' : '+')] = 1;
                for (const ch of String(why)) mix(ch.charCodeAt(0));
              } else if (r < 0.7) steerDash(u, [Math.cos(r * 90), Math.sin(r * 90)]);
              else if (r < 0.73) raidGather();
              else if (r < 0.85) raidHitNearest(u);
              else if (r < 0.9) raidOrderMove(u, u.x + rnd() * 160 - 80, u.y + rnd() * 160 - 80);
            }
          }
        }
        if (R.won && mode !== 'auto') raidFinish(true);
        raidStep(0.05);
        st++;
        if (!R) break;
        for (const o of [...R.units, ...R.gobs, ...R.clones]) {
          mix(o.x);
          mix(o.y);
          mix(o.hp);
          mix(o.mp);
          mix(o.daze);
          mix(o.face);
          mix(o.sh);
        }
        mix(R.fx.length);
        for (const x of R.fx) {
          mix(x.x);
          mix(x.y);
          mix(x.r);
          mix(x.t);
        }
        for (const x of R.txt) {
          mix(x.x);
          for (const ch of x.s) mix(ch.charCodeAt(0));
        }
        mix(R.msg ? R.msg.length : 0);
      }
      return { h: h >>> 0, st, k: R.killed, used: Object.keys(used) };
    },
    [th, i, mode],
  );
  const e = await g.close();
  if (e.length) out[[th, i, mode]].err = e[0];
}
(async () => {
  await Promise.all(
    [0, 1].map(async () => {
      while (k < jobs.length) await one(jobs[k++]);
    }),
  );
  for (const j of jobs) {
    const r = out[j];
    (r.used || []).forEach(x => (cover[x] = 1));
    console.log(j.join(' '), r.h, r.st, r.k, r.err || '');
  }
  if (process.argv.includes('--used')) console.error(Object.keys(cover).sort().join(' '));
})();
