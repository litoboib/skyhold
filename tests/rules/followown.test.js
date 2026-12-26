// What each follower keeps to themselves while the party walks (js/follow.js): on the goblin town's
// own ground (level 1), with no house in the way.
const { withGame, eq, ok } = require('./lib');

// Three champions behind a tank, standing in their places; `then` runs in the game with
// go(way, seconds, each): the leader walks that way by the stick, each() after every step.
const scene = async then => {
  let got;
  await withGame({ seed: 'own' }, async game => {
    await game.found(2);
    got = await game.evaluate(`() => {
      const mk = (name, role, cls) => {
        const c = { name, role, star: 1, tier: 1, v: 1 };
        if (cls) c.cls = cls;
        addCls(c);
        ensureInv(c);
        return c;
      };
      S.champs = [mk('Bran', 'tank'), mk('Ilse', 'healer'), mk('Wren', 'damage', 'Archer')];
      S.bench = [];
      S.formation = 'ranks';
      S.walker = 'Bran';
      RUN.busy = false;
      startDungeon(1);
      R.map.grid.fill(1);
      R.gobs = [];
      R.map.chests = [{ x: 20, y: 20 }];
      const L = R.lead;
      for (const u of R.units) {
        u.x = 450 + u.slot.side - L.slot.side;
        u.y = 1400 + u.slot.depth - L.slot.depth;
      }
      const go = (way, secs, each) => {
        for (let i = 0; i < secs * 60; i++) {
          if (!way) R.dest = null;
          else if (i % 12 === 0) delveTap(L.x + way[0] * 48, L.y + way[1] * 48);
          raidStep(1 / 60);
          each?.();
        }
      };
      return (${then})(go, R.units.filter(u => u !== L));
    }`);
  });
  return got;
};

module.exports = {
  'a walk leaves alone the way out a shooter kept from their last fight': async () => {
    // (js/fightstand.js keeps it in u.way, and favours it the next time they are pressed.)
    const r = await scene((go, rest) => {
      rest.forEach((u, i) => (u.way = 0.4 + i));
      go([1, 0], 2);
      go([0, -1], 2);
      go(null, 2);
      go([-1, 0], 2);
      return rest.map(u => u.way);
    });
    eq(r, [0.4, 1.4], 'the ways they had kept');
  },

  'the corner a follower was cutting is forgotten once their place is in front of the leader':
    async () => {
      const r = await scene((go, rest) => {
        go([0, -1], 3);
        let most = 0;
        // Round a corner, until someone cuts it; then that one is sent to walk in front.
        go([1, 0], 0.5, () => (most = Math.max(most, ...rest.map(u => u.cut || 0))));
        const u = rest.find(u => u.cut > 0);
        if (!u) return { most };
        u.slot = { ...u.slot, depth: R.lead.slot.depth - 40 };
        go([1, 0], 0.2);
        return { most, cut: u.cut };
      });
      ok(r.most > 5, `someone cut the corner, by ${r.most.toFixed(1)}`);
      eq(r.cut, 0, 'what is left of it in front');
    },

  // (The owner, 25 December 2026. Many parties, as how soon one turns is a matter of who they are.)
  'a sharp turn of the leader’s reaches each follower in their own time, and no two together':
    async () => {
      const turns = await scene((go, rest) => {
        const home = R.units.map(u => ({ u, x: u.x, y: u.y })),
          names = ['Bran', 'Wren', 'Mara', 'Kesten', 'Ashel', 'Edda', 'Rook', 'Lys'],
          got = [];
        names.forEach((name, n) => {
          rest[0].name = name;
          rest[1].name = names[(n + 3) % names.length] + 'a';
          for (const h of home) Object.assign(h.u, { x: h.x, y: h.y, go: 0, side: undefined });
          R.trail = null;
          go(null, 1);
          for (const [was, now] of [
            [
              [0, -1],
              [1, 0],
            ],
            [
              [1, 0],
              [0, -1],
            ],
          ]) {
            go(was, 3);
            // Seconds until each is 15 degrees off the way they went, and until they go the new way.
            const at = rest.map(u => ({ x: u.x, y: u.y })),
              r = rest.map(() => ({ bent: 9, round: 9 }));
            let t = 0;
            go(now, 2.5, () => {
              t += 1 / 60;
              rest.forEach((u, i) => {
                const dx = u.x - at[i].x,
                  dy = u.y - at[i].y,
                  d = Math.hypot(dx, dy);
                Object.assign(at[i], { x: u.x, y: u.y });
                if (d < 0.1) return;
                if ((dx * was[0] + dy * was[1]) / d < Math.cos(0.26))
                  r[i].bent = Math.min(r[i].bent, t);
                if ((dx * now[0] + dy * now[1]) / d > Math.cos(0.4))
                  r[i].round = Math.min(r[i].round, t);
              });
            });
            got.push(r);
          }
        });
        return got;
      });
      const bent = turns.flat().map(r => r.bent),
        gaps = turns.map(([a, b]) => Math.abs(a.bent - b.bent)),
        mean = list => list.reduce((a, b) => a + b, 0) / list.length;
      ok(
        Math.min(...bent) >= 0.15,
        `nobody at once: the first after ${Math.min(...bent).toFixed(2)} s`,
      );
      ok(mean(gaps) > 0.15, `the two of them ${mean(gaps).toFixed(2)} s apart, taken together`);
      ok(gaps.filter(g => g < 0.05).length <= turns.length / 4, 'seldom in the same moment');
      ok(Math.max(...turns.flat().map(r => r.round)) < 2.5, 'and all come round');
    },

  'no two followers can be given the same moment to set off': async () => {
    const r = await scene(() => {
      const all = [];
      for (const name of ['Bran', 'Ilse', 'Wren', 'Mara', 'Kesten', 'Ashel'])
        for (let n = 0; n < 400; n++) all.push(whim({ name }, n));
      return { least: Math.min(...all), most: Math.max(...all), kinds: new Set(all).size };
    });
    // (At 1, one follower's part of the wait would end where the next one's begins.)
    ok(r.least >= 0 && r.most < 1, `a whim is from 0 up to, never, 1: ${r.least} to ${r.most}`);
    ok(r.most > 0.98 && r.kinds > 90, `and takes every value between: ${r.kinds} of them`);
  },
};
