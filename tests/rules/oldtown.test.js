// Rich towns made by the version players had before the update of 25 December 2026 (tests/saves/, layout
// 6; how each was made is said below) must come through every later update unharmed: whatever is not on
// the list of what an update means to change (meant) is a fault. Add to that list with each new step.
//   ...-town    60 days old, 13 champions: homes, work, a full bag for each, one in jail, one in debt, a
//               bill due, one dead in the promotion rite, one fallen in a battle the app was closed in,
//               a wrecked Apothecary with work done ahead, work that waits for someone
//   ...-mist    the party on its last day in the Mist, the hero dead there
//   ...-day120  played by itself for 120 days
//   ...-mage    a small town whose mage knew three skills, all gone from the class, which has only two
//               of its own to learn instead
const fs = require('fs'),
  path = require('path');
const { withGame, eq, ok } = require('./lib');

const DIR = path.join(__dirname, '../saves'),
  TOWNS = fs
    .readdirSync(DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => ({ f, raw: fs.readFileSync(path.join(DIR, f), 'utf8') }))
    .filter(({ raw }) => JSON.parse(raw).v >= 6),
  people = s => [...s.champs, ...(s.bench || [])],
  names = s =>
    people(s)
      .map(c => c.name)
      .sort();

/** What the updates since mean to change, done to the old town s. now: the town as it was opened. */
function meant(s, now, classSkills) {
  if (s.v < 7) {
    // The healing potions and mana tonics of the stash are in the town's store, one for one.
    const potion = it => it.k === 'potion' || it.k === 'tonic';
    for (const it of s.stash.filter(potion)) s.res[it.k] = (s.res[it.k] || 0) + it.q;
    s.stash = s.stash.filter(it => !potion(it));
    // The Apothecary brews what is ordered: what it had done ahead is gone (nothing was paid for it).
    for (const p of s.plots) if (p?.k === 'apoth') delete p.prog;
  }
  const told = [];
  for (const c of people(s)) {
    const c2 = people(now).find(x => x.name === c.name);
    // A skill that left a champion's class has become another one of it; they know as many as before.
    if (s.v < 8 && c.dskills) {
      const own = classSkills[c.cls];
      c.dskills = c.dskills.map((id, i) => {
        if (own.includes(id)) return id;
        const got = c2?.dskills[i];
        // (Whose class has nothing left for them to learn keeps the old one, and nothing is said.)
        if (got === id && own.every(x => c2?.dskills.includes(x))) return id;
        ok(own.includes(got), `${c.name}, ${c.cls}: ${id} became ${got}`);
        told.push([c.name, id, got].join());
        return got;
      });
      eq(new Set(c.dskills).size, c.dskills.length, c.name + ' knows no skill twice');
    }
    // Those who strengthen or weaken others keep their one skill, in a list now.
    if (s.v < 9 && c.skill) {
      c.sskills = [c.skill];
      delete c.skill;
    }
    // Tanks of before have learned nothing more.
    if (s.v < 10 && c.role === 'tank') c.tskills = [];
    // Each has a shield, as the newly summoned do (the owner's word, 31 December 2026).
    if (s.v < 12 && c.role === 'tank' && c.eq.off?.k !== 'shield')
      c.eq.off = { k: 'shield', p: 2, n: 'Worn Buckler', b: 'buckler' };
  }
  const said = (now.relearned || []).map(r => [r.n, r.was, r.now].join());
  eq(said.sort(), told.sort(), 'the player is told of every skill that changed');
  if (now.relearned) s.relearned = now.relearned;
  if (s.v < 14) s.mode = 'hardcore'; // (every town there was: js/mode.js)
  // Mana potions went with mana, for their usual price (the owner's word, 2 January 2027; js/oldmana.js).
  // (These towns hold none but the regular one, at 400.)
  if (s.v < 16) {
    const bags = people(s).flatMap(c => c.inv || []),
      paid =
        400 *
        bags
          .filter(it => it?.k === 'tonic')
          .reduce((n, it) => n + (it.q ?? 1), Math.floor(s.res.tonic || 0));
    if (paid) Object.assign(s, { manaPaid: paid, manaCrystals: s.manaCrystals + paid });
    delete s.res.tonic;
    for (const c of people(s)) c.inv &&= c.inv.map(it => (it?.k === 'tonic' ? null : it));
  }
  s.v = now.v;
  delete s.mistRun; // (the trip has a case of its own)
  return s;
}
/** Every place where a and b differ. */
function differ(a, b, at = '') {
  if (a === b) return [];
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object')
    return [`${at}: ${JSON.stringify(a)} → ${JSON.stringify(b)}`];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap(k =>
    differ(a[k], b[k], `${at}.${a[k]?.name || k}`),
  );
}
// The town opened a minute after it was put away, by a player who then leaves it to itself.
const opened = ({ raw }) => ({
  seed: 'oldtown',
  storage: { skyhold: raw },
  init: `() => {
    let now = ${JSON.parse(raw).hapT + 60000};
    Date.now = () => now;
    window.halfMinute = () => {
      now += 30000;
      worldNow();
      if (!RUN.busy) hapTick();
      tripTick();
    };
  }`,
});

module.exports = {};
for (const town of TOWNS) {
  const of = town.f.replace('.json', '') + ': ';
  module.exports[of + 'an update changes nothing in it but what it means to'] = () =>
    withGame(async game => {
      const [now, problem, skills] = await game.evaluate(raw => {
        localStorage.setItem('skyhold', raw);
        const s = load();
        return [
          JSON.parse(JSON.stringify(s)),
          saveProblem,
          Object.fromEntries(Object.keys(CLS).map(k => [k, skillsOf(k)])),
        ];
      }, town.raw);
      eq(problem, null, 'the town is sound');
      const { mistRun, ...rest } = now;
      eq(!!mistRun, !!JSON.parse(town.raw).mistRun, 'the trip is there');
      const odd = differ(meant(JSON.parse(town.raw), now, skills), rest);
      eq(odd, [], 'nothing else is different');
    });
  module.exports[of + 'everyone alive is there, the dead stay dead, and ten days go by soundly'] =
    () =>
      withGame(opened(town), async game => {
        const old = JSON.parse(town.raw),
          fell = (old.slain || []).map(d => d.n),
          alive = names(old).filter(n => !fell.includes(n)),
          dead = [...(old.fallen || []).map(d => d.n), ...fell].sort();
        const see = () =>
          game.evaluate(() => {
            const all = allC(),
              wrong = [];
            for (const c of all) {
              const st = stats(c),
                beds = S.lodge.rooms.filter(n => n === c.name).length + (isHome(c) ? 1 : 0);
              if (!(st.hp > 0 && st.atk > 0 && st.def >= 0)) wrong.push(c.name + ' ' + st.hp);
              if (!c.eq?.main) wrong.push(c.name + ' holds no weapon');
              if (beds > 1) wrong.push(c.name + ' has two beds');
              if (!(Number.isSafeInteger(purse(c)) && purse(c) >= 0)) wrong.push(c.name + ' purse');
              if (c.jail && (hasJob(c.name) || c.tax || S.champs.includes(c)))
                wrong.push(c.name + ' is in jail and out of it');
              const own = skillsOf(c.cls),
                all = own.every(id => c.dskills?.includes(id)); // (nothing left to learn)
              if (c.skill || (c.dskills || []).some(id => !own.includes(id) && !all))
                wrong.push(c.name + ' knows ' + (c.skill || c.dskills));
              if (SKILLS[c.role] && !c.sskills?.length) wrong.push(c.name + ' knows nothing');
            }
            for (const [k, n] of Object.entries(S.res)) if (!(n >= 0)) wrong.push(k + ' ' + n);
            const money = S.manaCrystals ?? 0; // (not there until the town has some)
            if (!(Number.isSafeInteger(money) && money >= 0)) wrong.push('crystals ' + money);
            if (S.stash.some(it => !it || isPotion(it))) wrong.push('a potion in the stash');
            for (const p of S.plots) if (p && !(p.hp >= 0 && p.hp <= maxHp(p))) wrong.push(p.k);
            return {
              homes: (S.quarter?.homes || []).map(h => h && h.who.filter(n => isHome({ name: n }))),
              alive: all.map(c => c.name).sort(),
              dead: (S.fallen || []).map(d => d.n).sort(),
              wrong,
            };
          });
        const first = await see(),
          homes = (old.quarter?.homes || []).map(h => h && h.who.filter(n => alive.includes(n)));
        eq(first, { homes, alive, dead, wrong: [] }, 'as it opens');
        let was = first;
        for (let day = 1; day <= 10; day++) {
          await game.evaluate(() => {
            // (The player feeds the town and answers for the tax, and fights off what breaks out.)
            S.res.food += 40;
            if (R?.mode === 'defense') {
              R.auto = true;
              for (let i = 0; i < 12000 && !R.over; i++) raidStep(0.05);
              raidForget();
              RUN.busy = false;
            }
            for (let i = 0; i < 120; i++) {
              window.halfMinute();
              for (const c of askNow(allC().map(c => ({ c, b: c.tax }))))
                if (!taxHelp(c)) answered(c.tax);
            }
            save();
          });
          const now = await see(),
            all = [...now.alive, ...now.dead];
          eq(now.wrong, [], 'day ' + day);
          eq(new Set(all).size, all.length, `day ${day}: nobody is both, or twice`);
          for (const n of was.dead) ok(now.dead.includes(n), `day ${day}: ${n} is still dead`);
          for (const n of was.alive) ok(all.includes(n), `day ${day}: ${n} is somewhere`);
          was = now;
        }
      });
  if (JSON.parse(town.raw).mistRun)
    module.exports[of + 'the party in the Mist goes on as it was'] = () =>
      withGame(opened(town), async game => {
        const [was, now] = await game.evaluate(raw => {
          const of = r => ({
            at: r.t,
            found: ['crystals', 'wood', 'stone', 'herbs', 'ore', 'kits', 'food'].map(
              k => r.mist[k],
            ),
            monsters: r.gobs.map(g => [g.k, Math.round(g.hp), !!g.dead]),
            party: r.units.map(u => ({
              ...{ name: u.name, hp: u.hp, max: u.max, dead: !!u.dead },
              ...{
                hunger: u.hunger,
                bag: u.c.inv.map(it => (/^tonic/.test(it?.k) ? null : it)),
                worn: u.c.eq,
              },
            })),
          });
          return [of(unpackTrip(JSON.parse(raw).mistRun)), of(trip())];
        }, town.raw);
        ok(was.party.length === 3 && was.monsters.length > 50, 'a real trip');
        eq(now, was, 'health, bags, monsters and what they found');
        eq(
          await game.evaluate(() => trip().units.map(u => [!!u.dead, allC().includes(u.c)])),
          was.party.map(u => [u.dead, !u.dead]),
          'the living are the town’s own champions',
        );
      });
}
