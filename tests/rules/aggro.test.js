// How angry each monster is with whom (its tally, g.threat: js/raidfight.js), whom it goes for, and
// what the tank reads from it (js/aggro.js), on the goblin town's own ground (level 1).
/* global T, H, A, foe, run -- made in the game by fightstage.js */
const { ok, eq } = require('./lib'),
  { fight } = require('./fightstage');

module.exports = {
  'a tank’s blow angers a monster four times as much as another’s, and a heal angers all awake':
    fight('tally', 3, async game => {
      const r = await game.evaluate(() => {
        const g = foe(450, 1700, { threat: new Map() }),
          far = foe(450, 1200, { threat: new Map() }),
          asleep = foe(450, 900, { threat: new Map(), aggro: false }),
          of = (g, u) => +(g.threat.get(u) || 0).toFixed(6);
        raidHurtGob(g, 10, A, 'spell');
        raidHurtGob(g, 10, A, 'spell');
        raidHurtGob(g, 10, T, 'spell');
        const blows = [of(g, A), of(g, T), of(far, A)];
        H.hp = H.max / 2;
        raidHealUnit(H, H, 50);
        const heal = [of(g, H), of(far, H), of(asleep, H)];
        T.mp = 100;
        T.scd = 0;
        Object.assign(T, { x: 450, y: 1750 });
        const was = of(g, T);
        raidTaunt(T, [g, far], true);
        return { blows, heal, taunt: [of(g, T) - was, g.taunt, of(far, T), far.taunt || 0] };
      });
      eq(r.blows, [20, 40, 0], 'twenty damage of the archer’s, ten of the tank’s, and one not hit');
      eq(r.heal, [15, 15, 0], 'fifty health healed: three in ten of it, for each that is awake');
      eq(r.taunt, [50, 6, 0, 0], 'a taunt: fifty more, and six seconds; not out of its reach');
    }),

  'a monster goes for whoever angered it most, but never for the fallen or the hidden': fight(
    'most',
    3,
    async game => {
      const r = await game.evaluate(() => {
        for (const u of [T, H, A]) Object.assign(u, { manual: true, hp: 1e6, max: 1e6 });
        const g = foe(450, 1700, { threat: new Map([[T, 50], [H, 40], [A, 49]]) }), // prettier-ignore
          name = u => ['T', 'H', 'A'][[T, H, A].indexOf(u)] || null,
          on = () => {
            raidStep(0.05);
            return name(g.tgt);
          },
          out = [on()];
        g.threat.set(A, 60);
        out.push(on());
        // Under a taunt it stays on the tank, whatever the others do; after it, no longer.
        Object.assign(g, { tgt: T, taunt: 1 });
        out.push(on());
        run(0.9);
        g.threat.set(T, 50);
        run(0.2);
        out.push(name(g.tgt));
        A.hid = 0.5;
        out.push(on());
        A.hid = 0;
        out.push(on());
        A.dead = true;
        out.push(on());
        return out;
      });
      eq(r, ['T', 'A', 'T', 'A', 'T', 'A', 'T'], 'whom it goes for');
    },
  ),

  'the bar: nobody fallen or hidden comes next, and it is full where nobody holds the monster':
    fight('next', 3, async game => {
      const r = await game.evaluate(() => {
        const bar = more => {
            const b = aggroBar(foe(450, 1700, more));
            return [b.on?.beh || null, b.next?.beh || null, +b.fill.toFixed(3)];
          },
          tally = (t, h, a) => ({ threat: new Map([[T, t], [H, h], [A, a]]) }), // prettier-ignore
          out = {};
        out.plain = bar(tally(100, 30, 60));
        out.over = bar(tally(100, 30, 400));
        A.hid = 2;
        out.hidden = bar(tally(100, 30, 60));
        A.hid = 0;
        out.none = bar({ tgt: null, ...tally(0, 30, 0) });
        out.empty = bar({ tgt: T, threat: new Map() });
        out.unknown = bar({ tgt: T, threat: new Map([[A, 5]]) });
        A.dead = true;
        out.dead = bar(tally(100, 30, 60));
        out.onDead = bar({ tgt: A, ...tally(10, 30, 60) });
        return out;
      });
      eq(
        r,
        {
          plain: ['tank', 'ranged', 0.6],
          over: ['tank', 'ranged', 1],
          hidden: ['tank', 'healer', 0.3],
          none: [null, 'healer', 1],
          empty: ['tank', null, 0],
          unknown: ['tank', 'ranged', 1],
          dead: ['tank', 'healer', 0.3],
          onDead: [null, 'healer', 1],
        },
        'whom it is on, who comes next, how full their bar is',
      );
    }),

  'the tank reads the aggro bars: whom it lost to whom, what is slipping, and what it holds': fight(
    'bars',
    3,
    async game => {
      const r = await game.evaluate(() => {
        Object.assign(T, { x: 450, y: 1800 });
        Object.assign(H, { x: 450, y: 1900 });
        Object.assign(A, { x: 520, y: 1900 });
        const held = foe(450, 1770, { threat: new Map([[T, 100], [A, 20]]) }), // prettier-ignore
          slips = foe(420, 1770, { threat: new Map([[T, 100], [A, 90]]) }), // prettier-ignore
          onArcher = foe(520, 1860, { tgt: A, threat: new Map([[T, 10], [A, 50]]) }), // prettier-ignore
          onHealer = foe(450, 1860, { tgt: H, threat: new Map([[H, 50]]) }),
          name = g => ['held', 'slips', 'onArcher', 'onHealer'][R.gobs.indexOf(g)],
          pick = (list, led) => {
            T.fights = null;
            const f = tankFoe(T, list, led);
            return f && [name(f.g), f.lost];
          },
          bar = g => {
            const b = aggroBar(g);
            return [b.on?.beh, b.next?.beh || null, +b.fill.toFixed(2)];
          };
        const out = {
          bars: [held, slips, onArcher, onHealer].map(bar),
          all: pick([held, slips, onArcher, onHealer], null),
          noHealer: pick([held, slips, onArcher], null),
          slipping: pick([held, slips], null),
          firm: pick([held], null),
        };
        // The healer comes first, but not by much: the champion the player leads, a little nearer
        // to being hit, comes before them.
        Object.assign(onHealer, { x: 380, y: 1840 });
        Object.assign(H, { x: 380, y: 1900 });
        out.led = [pick([onArcher, onHealer], null), pick([onArcher, onHealer], A)];
        // It keeps to the one it is on, unless another needs it clearly more.
        T.fights = onArcher;
        out.kept = name(tankFoe(T, [onArcher, onHealer], null).g);
        // And in the fight itself it goes for the one on the healer.
        Object.assign(onHealer, { x: 450, y: 1860 });
        Object.assign(H, { x: 450, y: 1900 });
        R.auto = true;
        T.cd = 1e6;
        run(2);
        out.went = [name(T.fights), T.state, rdist(T, onHealer) < 30];
        return out;
      });
      eq(
        r.bars,
        [
          ['tank', 'ranged', 0.2],
          ['tank', 'ranged', 0.9],
          ['ranged', 'tank', 0.2],
          ['healer', null, 0],
        ],
        'each bar: whom it is after, who is next, how full their bar is',
      );
      eq(r.all, ['onHealer', true], 'first the one on the healer');
      eq(r.noHealer, ['onArcher', true], 'then one lost to anyone else');
      eq(r.slipping, ['slips', false], 'then one that is about to turn away');
      eq(r.firm, null, 'and nothing to do about one it holds firmly');
      eq(r.led, [['onHealer', true], ['onArcher', true]], 'the champion the player leads counts for more than another'); // prettier-ignore
      eq(r.kept, 'onArcher', 'it does not change its mind for a little');
      eq(r.went, ['onHealer', 'peel', true], 'in the fight: to the healer’s rescue');
    },
  ),

  'what the tank leaves alone: the taunted, another tank’s, one after a shadow, and the dead':
    fight('leaves', 3, async game => {
      const r = await game.evaluate(() => {
        Object.assign(T, { x: 450, y: 1800, fights: null });
        Object.assign(H, { x: 450, y: 1900 });
        Object.assign(A, { x: 520, y: 1900 });
        const slips = () => new Map([[T, 100], [A, 95]]), // prettier-ignore
          one = (what, more) => {
            R.gobs = [];
            return [what, !!tankFoe(T, [foe(450, 1860, more)], null)];
          };
        const second = { ...T, name: 'Second', x: 460, y: 1880 };
        return Object.fromEntries([
          one('slipping', { threat: slips() }),
          one('slipping, but taunted', { threat: slips(), taunt: 3 }),
          one('slipping from another tank', { tgt: second, threat: new Map([[second, 100], [A, 95]]) }), // prettier-ignore
          one('on the archer', { tgt: A }),
          one('on the archer, dead', { tgt: A, dead: true }),
          one('on a shadow', { tgt: { ...A, clone: true } }),
          one('on one who has fallen', { tgt: { ...A, dead: true } }),
          one('on nobody', { tgt: null }),
        ]);
      });
      eq(
        r,
        {
          slipping: true,
          'slipping, but taunted': false,
          'slipping from another tank': false,
          'on the archer': true,
          'on the archer, dead': false,
          'on a shadow': false,
          'on one who has fallen': false,
          'on nobody': false,
        },
        'what it goes for',
      );
    }),

  'of two it has lost, the tank takes the one that hits a friend sooner, the badly hurt friend’s, the nearer':
    fight('sooner', 3, async game => {
      const r = await game.evaluate(() => {
        Object.assign(T, { x: 450, y: 1700, fights: null });
        const B = { ...A, name: 'B' };
        // The archer (A) and another like them (B), one to each side of the tank, each with a
        // monster after them: a is after A, b after B, so far from them and on their far side.
        const pick = ({
          a = 60,
          b = 60,
          left = 100,
          right = 100,
          hurt = false,
          shoots = false,
        }) => {
          R.gobs = [];
          Object.assign(A, { x: 450 - left, y: 1700, hp: hurt ? A.max * 0.4 : A.max });
          Object.assign(B, { x: 450 + right, y: 1700 });
          const one = foe(A.x, 1700 + a, { tgt: A }),
            two = foe(B.x, 1700 + b, { tgt: B, ...(shoots ? { rng: 200 } : {}) });
          // (Whichever stands first in the list: both ways round.)
          return [[one, two], [two, one]].map(l => (tankFoe(T, l, null).g === one ? 'A' : 'B')).join(''); // prettier-ignore
        };
        // Of two that are only slipping, also the nearer.
        const slip = far => {
          R.gobs = [];
          const more = { threat: new Map([[T, 100], [A, 95]]) }, // prettier-ignore
            one = foe(450, 1700 + far, more),
            two = foe(450, 1700 - 80, more);
          return [[one, two], [two, one]].map(l => tankFoe(T, l, null).g === one).join(); // prettier-ignore
        };
        return {
          slips: [slip(40), slip(120)],
          sooner: [pick({ a: 40 }), pick({ b: 40 })],
          hurt: pick({ a: 70, hurt: true }),
          nearer: [pick({ left: 40 }), pick({ right: 40 })],
          shoots: pick({ a: 40, b: 90, shoots: true }),
        };
      });
      eq(r.sooner, ['AA', 'BB'], 'the one that is there first');
      eq(r.hurt, 'AA', 'one after a friend below 45% health, though it is further from them');
      eq(r.nearer, ['AA', 'BB'], 'all else alike, the nearer to the tank');
      eq(r.slips, ['true,true', 'false,false'], 'the nearer of two that are slipping');
      eq(r.shoots, 'BB', 'one that shoots needs no steps to hit');
    }),

  'in a fight the tank takes back a monster that went for the healer, by its blows alone': fight(
    'back',
    3,
    async game => {
      const r = await game.evaluate(() => {
        R.auto = true;
        // A goblin runs at the healer, who has angered it; the tank has blows but no taunt.
        Object.assign(T, { x: 450, y: 1750, cd: 0 });
        Object.assign(H, { x: 450, y: 1900, hp: 1e6, max: 1e6, cd: 1e6 });
        Object.assign(A, { x: 700, y: 2100, cd: 1e6 });
        const g = foe(450, 1800, { tgt: H, threat: new Map([[H, T.atk * 6]]), spd: 40 });
        const states = new Set();
        let secs = 0;
        while (g.tgt !== T && secs < 20) {
          run(0.05);
          states.add(T.state);
          secs += 0.05;
        }
        const most = [...g.threat].sort((a, b) => b[1] - a[1])[0][0] === T;
        run(3);
        return { secs, most, states: [...states], stays: g.tgt === T, after: T.state };
      });
      ok(r.secs < 8, `it turns on the tank after ${r.secs.toFixed(1)} seconds`);
      eq([r.most, r.stays], [true, true], 'because the tank angered it most, and there it stays');
      ok(r.states.includes('peel'), 'it went to the rescue: ' + r.states);
      eq(r.after, 'hold', 'and then holds it');
    },
  ),
};
