// Formations and who a fighter goes for (js/tactics.js, js/raidfight.js). All battle fixtures use
// Goblin Town. Choosing a plan on the Party screen is in tests/tactics.test.js.
const { withGame, eq, ok } = require('./lib');

const town = { seed: 'tactics' };
function setup() {
  SET.t3d = false;
  SET.town = 'map';
  saveSet();
  S.heroAsked = true;
  summon();
  return S.champs.map(c => c.name);
}

module.exports = {
  'when the leader falls, the message says so as well as who leads now': () =>
    withGame({ seed: 'leader' }, async game => {
      const [msg, was, now] = await game.evaluate(() => {
        S.heroAsked = true;
        SET.t3d = false;
        summon();
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        R.speed = 1;
        const u = R.lead;
        u.sh = u.bub = u.wall = 0;
        // (No monster begins a blow in these four steps: a red circle's warning would take the
        // message's place.)
        for (const g of R.gobs) g.cd = 99;
        raidHurtUnit(u, 1e9, R.gobs[0], '');
        for (let i = 0; i < 4; i++) raidStep(0.05);
        return [R.msg, u.name, R.lead.name];
      });
      ok(was !== now && msg.includes(was) && msg.includes(now), msg);
    }),
  'each formation fits short parties and shelters the healer': () =>
    withGame(town, async game => {
      const issues = await game.evaluate(() => {
        const party = [
          { role: 'healer' },
          { role: 'tank' },
          { role: 'damage', cls: 'Archer' },
          { role: 'damage', cls: 'Assassin' },
          { role: 'damage', cls: 'Mage' },
        ];
        const errors = [];
        for (const shape of FORMATIONS)
          for (let n = 1; n <= 5; n++) {
            const slots = formationSlots(party.slice(0, n), shape);
            if (
              slots.length !== n ||
              slots.some((s, i) =>
                slots.slice(0, i).some(p => Math.hypot(p.side - s.side, p.depth - s.depth) < 30),
              ) ||
              (n > 1 && slots[1].depth !== 0) ||
              slots[0].depth !== Math.max(...slots.map(s => s.depth))
            )
              errors.push([shape, n, slots]);
          }
        return errors;
      });
      eq(issues, [], 'party layouts');
    }),

  'a healer can lead an arc and survivors regroup without teleporting': () =>
    withGame(town, async game => {
      await game.evaluate(setup);
      const result = await game.evaluate(() => {
        S.walker = S.champs.find(c => c.role === 'healer').name;
        S.formation = 'arc';
        fight(1);
        R.map.grid.fill(1); // (open ground: no house stands in these scenes)
        if (R.raf) cancelAnimationFrame(R.raf);
        const L = R.lead,
          alive = raidAlive();
        const entrance = alive.every(
          u => u.x === R.map.w / 2 + u.slot.side && u.y === R.map.h - 88 + u.slot.depth,
        );
        S.formation = 'ranks';
        R.dir = { x: 1, y: 0 };
        Object.assign(L, { x: 450, y: 1800, home: null });
        for (let i = 0; i < 220; i++) for (const u of alive) delveUnit(u, [], alive, false, 0.05);
        // Round the leader again, each on their side of them: in front, behind or level, as the
        // formation leans (nobody is held to an exact place: js/follow.js).
        const rotated = alive.every(u => {
          const front = L.slot.depth - u.slot.depth,
            ahead = u.x - L.x;
          return (
            Math.hypot(u.x - L.x, u.y - L.y) <= 110 &&
            (front > 0 ? ahead > 0 : front < 0 ? ahead < 0 : true)
          );
        });
        L.dead = true;
        const positions = () => raidAlive().map(u => [u.x, u.y]);
        const before = positions();
        delveStep(0.05);
        return [
          R.LS,
          L.beh,
          R.plan.formation,
          entrance,
          rotated,
          R.lead.beh,
          R.formed,
          JSON.stringify(before) === JSON.stringify(positions()),
          raidAlive()
            .map(u => u.slot.depth)
            .sort((a, b) => a - b),
        ];
      });
      eq(result, [1, 'healer', 'arc', true, true, 'tank', 2, true, [0, 32]], 'formation');
    }),

  'targeting ignores the dead, sleeping and out-of-reach': () =>
    withGame(town, async game => {
      await game.evaluate(setup);
      const picks = await game.evaluate(() => {
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const tank = { beh: 'tank' },
          healer = { beh: 'healer' },
          archer = { beh: 'ranged' };
        const enemy = (x, hp, tgt) => ({ x, y: 100, hp, tgt, aggro: true });
        const enemies = [
          enemy(20, 30, tank),
          enemy(10, 4, null),
          enemy(30, 22, healer),
          enemy(8, 40, archer),
          { ...enemy(1, 1, healer), dead: true },
          { ...enemy(2, 1, tank), aggro: false },
          enemy(120, 1, tank),
        ];
        const pick = priority =>
          raidPriorityTarget({ x: 0, y: 100 }, enemies, tank, priority, 50)?.x;
        const first = [pick('assist'), pick('finish'), pick('guard')];
        healer.dead = true;
        return [...first, pick('guard')];
      });
      eq(picks, [20, 10, 30, 8], 'attack priorities');
    }),

  'a direct order wins and the next fighter switches after a kill': () =>
    withGame(town, async game => {
      await game.evaluate(setup);
      const hits = await game.evaluate(() => {
        window.skyAuto = true;
        S.priority = 'finish';
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        // Two fighters share a position and attack in roster order.
        R.units.forEach((u, i) =>
          Object.assign(u, {
            x: 450,
            y: 1800,
            beh: 'melee',
            manual: true,
            cd: i < 2 ? 0 : 5,
            atk: 9999,
            rw: null,
          }),
        );
        // (Only these four: another of the town's, near by, would be a target too.)
        R.gobs.slice(4).forEach(g => (g.dead = true));
        const [weak, ordered, other] = R.gobs;
        [weak, ordered, other].forEach((g, i) =>
          Object.assign(g, {
            x: 460 + i,
            y: 1800,
            aggro: true,
            hp: [1, 20, 5][i],
            cd: 5,
          }),
        );
        R.units[0].order = { k: 'attack', g: ordered };
        raidStep(0.05);
        const first = [R.units[0].state, !!ordered.dead, !!weak.dead, !!other.dead];
        // Allow both fighters to act again with just two live targets.
        const fresh = R.gobs.find(g => !g.dead && !g.aggro);
        Object.assign(fresh, { x: 461, y: 1800, hp: 7, aggro: true, cd: 5 });
        R.units[0].cd = R.units[1].cd = 0;
        raidStep(0.05);
        return [...first, !!other.dead, !!fresh.dead];
      });
      eq(hits, ['attack', true, true, false, true, true], 'direct and automatic attacks');
    }),

  'a goblin killed by a bleed cannot take a final swing': () =>
    withGame(town, async game => {
      await game.evaluate(setup);
      const result = await game.evaluate(() => {
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const [u] = R.units,
          [g] = R.gobs;
        const hp = u.hp;
        R.units.forEach(c => Object.assign(c, { cd: 5, manual: true }));
        Object.assign(g, {
          x: u.x + 4,
          y: u.y,
          aggro: true,
          hp: 1,
          cd: 0,
          tgt: u,
          taunt: 5,
          atk: 9999,
          // (A captain's first blow is only a warning: this one has given his, so he would swing.)
          warned: true,
          dots: [{ left: 2, next: 0, amt: 2, from: u }],
        });
        raidStep(0.05);
        return [g.dead, u.hp === hp];
      });
      eq(result, [true, true], 'fatal bleed');
    }),
};
