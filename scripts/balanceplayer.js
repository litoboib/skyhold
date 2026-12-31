// The two players of the balance reports (scripts/balance.js, and scripts/balancemist.js for the
// Mist), sent as text into the game: run `person` in it once, then `party` and `battle`.
//   the computer: nobody steers. The party marches from pack to pack and never rests (window.skyAuto).
//   a person:     leads the tank by the same taps and stick a player has. They rest between packs,
//                 leave red circles and lines, walk round snares, use the leader's skills when it
//                 makes sense, break casts and bash shields aside, a little late like anyone.
//                 `careless` ones rest and use skills just the same, but do not look out for any of
//                 it: the two together show what looking out is worth.

/* global balancePerson -- put into the game by person() */
/**
 * A party of three at dungeon level L, all of the given star: a tank, second (a healer unless said)
 * and third, each a class or a role,
 * or an enhancer's or a sabotager's skill: one who knows only that; 'enhancer-1': only one, by chance.
 */
const party = ([L, star, third, second = 'healer']) => {
  const knows = who => Object.keys(SKILLS).find(r => SKILLS[r].includes(who));
  const mk = (role, cls, el, sskills) => {
    const c = { name: newName(), role, star, tier: 1, v: 1 };
    if (cls) c.cls = cls;
    if (el) c.el = el;
    if (sskills) c.sskills = sskills;
    addCls(c);
    // (Before they could know several, an enhancer or a sabotager was given one.)
    if (SKILLS[role] && !c.sskills && !c.skill) c.skill = pick(SKILLS[role]);
    ensureInv(c);
    setFloor(c, L - 1);
    c.rs = 60;
    c.hap = 60;
    return c;
  };
  const other = k => {
    const [who, few] = k.split('-');
    if (CLASSES.includes(who)) return mk('damage', who, who === 'Mage' ? 'fire' : '');
    const role = knows(who);
    if (!role && !few) return mk(who);
    return mk(role || who, '', '', [role ? who : pick(SKILLS[who])]);
  };
  S.champs = [mk('tank'), other(second), other(third)];
  // (npm run balance -- potions=1: five Regular healing potions between them.)
  if (globalThis.balancePotions)
    S.champs.forEach((c, i) => (c.inv[0] = { k: 'potion', q: i < 2 ? 2 : 1 }));
  S.bench = [];
  S.unlocked = L;
  S.started = true;
  RUN.busy = false;
};

/**
 * Puts the person into the game: balancePerson(looks, calm) gives what they do each time they look
 * at the battle in progress. looks: whether they look out; calm(leader): what they do when no
 * monster is awake.
 */
const person = () => {
  // (An older game has no dash, casts, snares, shields or Gather: nothing there to answer.)
  const none = {
    dangerZones: () => R.gobs.filter(g => !g.dead && g.windup),
    steerDash: () => '',
    wayRound: (u, x, y) => ({ x, y }),
    shielded: () => false,
    gathering: () => true,
    raidGather: () => {},
    raidForget: () => {},
    sipAlone: () => -1,
  };
  for (const k in none) if (!(k in globalThis)) globalThis[k] = none[k];
  globalThis.balancePerson = (looks, calm) => {
    const LATE = 0.45, // seconds before a person has seen a warning and moved their thumb
      share = (u, k) => u[k] / (k === 'hp' ? u.max : u.mmax),
      can = (u, id) => {
        const a = raidAbilities(u).find(x => x.id === id);
        return !!a && raidCantCast(u, a) === '';
      },
      // A warning seen: long enough ago for a person to act on it.
      seen = at => R.t - at >= LATE;
    let leaving = 0,
      post = null; // where this fight began
    const circles = u => {
      const zones = dangerZones().map(g => g.windup),
        into = p => zones.some(z => rdist(p, z) < z.radius + 4),
        z = zones.find(z => rdist(u, z) < z.radius && seen(z.from ?? z.end - 1.25));
      if (!z) return false;
      const a = rdist(u, z) > 1 ? Math.atan2(u.y - z.y, u.x - z.x) : Math.PI / 2;
      // To the side nearest where the fight began. (Always straight out, step after step, the leader
      // drifted among sleeping packs and woke them: a 1★ party then won fewer fights deep in the Mist
      // than one that stood still.)
      const ways = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI].map(turn => ({
        x: z.x + Math.cos(a + turn) * (z.radius + 12),
        y: z.y + Math.sin(a + turn) * (z.radius + 12),
      }));
      for (const p of ways.sort((p, q) => rdist(p, post) - rdist(q, post))) {
        if (into(p) || p.x < 20 || p.y < 20 || p.x > R.map.w - 20 || p.y > R.map.h - 20) continue;
        // They slide to dash out of it (js/dash.js) or, too soon after the last one, walk.
        const far = Math.max(1, rdist(u, p));
        if (steerDash(u, [(p.x - u.x) / far, (p.y - u.y) / far]) !== 'dash') delveTap(p.x, p.y);
        leaving = z.end;
        return true;
      }
      return false;
    };
    // A monster casting, seen: break it if this leader can, else send everyone at it. And everyone
    // shoots a powder goblin that has lit its fuse, while it is still far off.
    const casts = (u, foes) => {
      const g = raidNearestGob(
        u,
        foes.filter(g => g.cast && seen(g.cast.from)),
      );
      if (g) {
        const a = raidAbilities(u).find(a => a.breaks && can(u, a.id));
        if (a && rdist(g, u) < RAID.bash.seek) {
          if (!u.order?.bash) raidCast(u, a.id);
        } else if (u.order?.g !== g) delveTap(g.x, g.y, true);
        return;
      }
      const keg = raidNearestGob(
        u,
        foes.filter(g => g.fuse && !g.windup && rdist(g, u) > 60),
      );
      if (keg && u.order?.g !== keg) delveTap(keg.x, keg.y, true);
    };
    // The other goblins' tricks: walk round a snare on the way to a foe, bash a knight's shield aside,
    // and, once the healer has been chased (as the game's own line teaches), keep everyone close from then on.
    const tricks = (u, foes) => {
      const g = u.order?.k === 'attack' && !u.order.bash && u.order.g;
      if (g && R.snares?.length) {
        const p = wayRound(u, g.x, g.y);
        if (rdist(p, g) > 34) delveTap(p.x, p.y);
      }
      const knight = foes.find(g => shielded(g, u) && rdist(g, u) < RAID.bash.r);
      if (knight && can(u, 'k:bash')) {
        u.order = { k: 'attack', g: knight };
        raidCast(u, 'k:bash');
      }
      const chased = foes.find(g => g.tgt?.beh === 'healer' && g.tgt !== u && rdist(g, g.tgt) < 50);
      if (chased && rdist(chased, u) > 90 && !R.close) raidGather();
    };
    // A Guardian on a path (npm run paths) uses its skills at the moments of the plain ones below.
    const onPath = (u, foes) => {
      const use = job => {
          const a = raidAbilities(u).find(
            a => (PATH_SKILLS[a.id.slice(2)]?.job ?? (a.id === 'r:wind' && 'last')) === job,
          );
          if (a && can(u, a.id)) raidCast(u, a.id);
        },
        loose = foes.some(g => g.tgt && g.tgt !== u && rdist(g, u) < RAID.tauntR),
        near = raidNearestGob(u, foes, RAID.sweep.r);
      if (share(u, 'hp') < 0.5) use('guard');
      if (share(u, 'hp') < 0.55 && foes.length > 1) use('last');
      if (loose) use('taunt');
      if (near) use('area');
      if (near && u.mp > 90) use('break');
    };
    const skills = (u, foes) => {
      if (u.beh === 'tank' && u.c.path) return void onPath(u, foes);
      if (u.beh === 'tank') {
        if (share(u, 'hp') < 0.5 && can(u, 'w:wall')) raidCast(u, 'w:wall');
        // Badly hurt with a real fight still on: a deep breath.
        if (share(u, 'hp') < 0.55 && foes.length > 1 && can(u, 'r:wind')) raidCast(u, 'r:wind');
        const loose = foes.filter(g => g.tgt && g.tgt !== u && rdist(g, u) < RAID.tauntR);
        if (loose.length && can(u, 't:taunt')) raidCast(u, 't:taunt');
        const near = raidNearestGob(u, foes, RAID.sweep.r);
        if (near && can(u, 'c:sweep')) raidCast(u, 'c:sweep');
        // With mana to spare, Shield Bash is a good blow too.
        if (near && u.mp > 90 && can(u, 'k:bash')) raidCast(u, 'k:bash');
        return;
      }
      // Whoever leads once the tank has fallen: heal the hurt, else the first skill that finds a use.
      const low = raidAlive().sort((a, b) => share(a, 'hp') - share(b, 'hp'))[0];
      for (const a of raidAbilities(u)) {
        if (u.beh === 'healer' && share(low, 'hp') > 0.6) break;
        if (can(u, a.id) && !raidCast(u, a.id)) break;
      }
    };
    return () => {
      const u = R.lead;
      if (!u || u.dead) return;
      const foes = raidAggro();
      if (!foes.length) {
        post = null;
        globalThis.raidFire?.(false);
        calm(u);
        return;
      }
      post ??= { x: u.x, y: u.y };
      // Close to falling, anyone drinks a potion they carry, as companions do by themselves.
      if (u.hp / u.max < BAG.autoAt && u.bagCd <= 0) {
        const i = sipAlone(u.c, u.hp / u.max);
        if (i >= 0) raidUseItem(u, i);
      }
      if (looks && (circles(u) || R.t < leaving)) return void skills(u, foes);
      if (looks) {
        casts(u, foes);
        if (globalThis.balanceOff !== 'tricks') tricks(u, foes);
      }
      skills(u, foes);
      // Who shoots aims for themselves (js/freeshot.js): they turn to the nearest monster in reach and
      // hold the button, or walk nearer.
      if (globalThis.aimsOwn?.(u)) {
        const g = raidNearestGob(u, foes),
          far = g ? rdist(u, g) : 0;
        if (g && far < RAID.shootRange * 0.9 && dClear(u, g))
          raidFire(true, Math.atan2(g.y - u.y, g.x - u.x));
        else if (g && !R.dest) {
          raidFire(false);
          delveTap(g.x + ((u.x - g.x) / far) * 60, g.y + ((u.y - g.y) / far) * 60);
        }
        // (Anyone else steers into the nearest and strikes: the stick is what sends a leader at a monster.)
      } else if (!u.order && !R.dest) {
        const g = raidNearestGob(u, R.gobs.filter(delveShown), 400);
        if (g) Object.assign(u, { order: { k: 'attack', g }, cast: null, retreat: false });
      }
    };
  };
};

/** One battle from start to end. who: 'computer', 'person' or 'careless'. */
const battle = ([L, who]) => {
  const STEP = 0.05;
  window.skyAuto = who === 'computer';
  startDungeon(L);
  if (R.raf) cancelAnimationFrame(R.raf);
  // (npm run paths: the same goblins, stronger.)
  const more = globalThis.balanceFoes;
  if (more) for (const g of R.gobs) for (const k of ['hp', 'max', 'atk']) g[k] *= more;
  // (npm run balance -- lead=ranged: the player leads the one who shoots, if there is one.)
  const shoots = globalThis.balanceLead && R.units.find(u => u.beh === 'ranged');
  if (shoots && who !== 'computer') raidSelect(shoots);
  const think = balancePerson(who === 'person', u => {
    // Rest until everyone is close to full, then walk to the nearest pack of the next camp.
    const tired = raidAlive().some(o => o.hp / o.max < 0.97 || o.mp / o.mmax < 0.9);
    if (tired) return void (R.dest = null);
    const camp = R.map.camps.find(k => !k.freed && !k.side),
      g =
        camp &&
        raidNearestGob(
          u,
          R.gobs.filter(o => o.camp === camp.i),
        );
    if (g && (!R.dest || rdist(R.dest, g) > 30)) delveTap(g.x, g.y);
  });
  let steps = 0,
    hurt = 0; // full health bars the party lost in all
  while (!R.over && steps < 36000) {
    if (who !== 'computer') {
      if (steps % 5 === 0) think();
      if (R.won) raidFinish(true);
    }
    const was = R.units.map(u => u.hp);
    raidStep(STEP);
    R.units.forEach((u, i) => (hurt += Math.max(0, was[i] - u.hp) / u.max));
    steps++;
  }
  const out = {
    won: !!R.won,
    deaths: R.units.filter(u => u.dead).length,
    secs: steps * STEP,
    cleared: R.killed / R.gobs.length,
    hurt,
  };
  // (Played by the rules alone there is no screen to put away: npm run balance -- rules=1.)
  if (typeof byId === 'function') byId('raid').hidden = true;
  raidForget();
  RUN.busy = false;
  return out;
};

module.exports = { person, party, battle };
