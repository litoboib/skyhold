// Inside today's game: a small town with a party of every kind, a player who tries everything, and the battle they
// have, told step by step. The check (battles.js) has Godot play the same battles (play.gd).
/** What the player may ask, by name; the names and what follows them are written down and given to Godot. */
const doIt = c => {
  const u = R?.units[c.u],
    g = R?.gobs[c.g];
  switch (c.k) {
    case 'cast':
      return raidCast(u, c.id, c.dir, c.to == null ? undefined : R.units[c.to], c.at);
    case 'tap':
      return delveTap(c.x, c.y, c.things);
    case 'dash': {
      const did = steerDash(u, c.dir);
      if (did === 'dash') marchOn(); // (dashNow, js/slidedash.js)
      return did;
    }
    case 'stick':
      return stickMarch(c.dir);
    case 'fire':
      return raidFire(c.on, c.a);
    case 'swing':
      return raidAttack(u, c.a);
    case 'gather':
      return raidGather();
    case 'rest':
      return raidRest();
    case 'item':
      return raidUseItem(u, c.i);
    case 'move':
      return raidOrderMove(u, c.x, c.y);
    case 'attack':
      u.order = { k: 'attack', g };
      return '';
    case 'stance':
      u.stance = c.to;
      return '';
    case 'manual':
      u.manual = c.on;
      return '';
    case 'lead':
      // (raidSelect, js/raidcontrol.js)
      if (R.ex && !R.auto) {
        if (R.lead !== u) raidToast(t('raid.leads', { name: u.name }));
        R.lead = u;
        u.order = u.home = u.post = null;
        R.sel = null;
      } else if (u === R.sel) u.order = R.sel = null;
      else R.sel = u;
      return '';
    case 'hurt':
      u.hp = Math.min(u.hp, 1);
      return '';
    case 'camp':
      return raidCamp();
    case 'look':
      return String(tripLook());
    case 'back':
      return tripLeave();
    case 'reopen': {
      // The game is closed and opened again; and what if somebody were missing from the town, or the trip damaged?
      emit('save:prepare');
      const said = fitting();
      recoverMist();
      return said;
    }
    case 'answer':
      return String(askChoose(R || trip(), c.to));
    case 'alone':
      return byItself(R, c.on);
    case 'far':
      return setFar(R || trip(), c.to);
    case 'craft':
      return craft(R, c.id, c.n);
    case 'pack':
      return packWait(R, c.on);
    case 'puton':
      return tripEquip(R, u, c.i);
    case 'takeoff':
      return tripUnequip(R, u, c.slot);
    case 'take':
      return takeFound(R, u, c.i, c.on);
    case 'leave':
      return leaveFound(R, u, c.i);
    case 'go': // the defense begins
      R.brief = '';
      R.speed = 1;
      return '';
  }
};
const fitting = () => {
  const s = JSON.parse(JSON.stringify(S)),
    names = () => s.champs.concat(s.bench || []).map(c => c.name),
    said = [tripFits(s)],
    gone = s.trip.team[0];
  s.champs = s.champs.filter(c => c.name !== gone);
  said.push(tripFits(s));
  mendTrip(s);
  said.push(names().join(), tripFits(s));
  s.mistRun = { id: 0, list: [] };
  said.push(tripFits(s));
  mendTrip(s);
  said.push(!s.trip && !s.mistRun, names().join());
  return said.join(' ');
};
/** A town with a party (and a few at home) made by the dice of the moment. */
const aTown = (seed, kind) => {
  setS(fresh());
  setWorld(1.7e12);
  S.wt = 1.7e12;
  S.started = 1;
  const roles = ['tank', 'healer', 'damage', 'damage', 'enhancer', 'sabotager'],
    n = [3, 3, 3, 2, 1][seed % 5],
    lvl = 1 + (seed % 7),
    // (Two parties in three are weak, so that champions fall too.)
    weak = kind !== 'home' && seed % 9 < 6;
  for (let i = 0; i < n + 2; i++) {
    // (Mostly a sensible party, sometimes anybody.)
    const c = {
      name: newName(),
      role: seed % 3 ? roles[(i + seed) % 6] : pick(roles),
      star: weak ? 1 + rnd(2) : 1 + rnd(5),
      tier: tierRoll(),
      v: vr(),
    };
    addCls(c);
    // (Now and then all three skills a class can have.)
    if (c.dskills && rnd(2)) c.dskills = skillsOf(c.cls);
    if (c.role === 'healer' && rnd(2)) c.heals = shuffle(Object.keys(HEAL_SKILLS)).slice(0, 5);
    if (c.sskills && rnd(2)) c.sskills = shuffle(Object.keys(SUPPORT_USE)).slice(0, 5);
    if (rnd(12) === 0) c.legend = 'emberlyn';
    ensureInv(c);
    for (let k = 0; k < (weak ? 2 : 9); k++) {
      const it = newItem(lvl);
      if (rnd(2)) it.r = pick(Object.keys(ELS));
      if (rnd(4) === 0) it.durability = rnd(100);
      c.inv[0] = it;
      equip(c, 0);
      c.inv[0] = null;
    }
    // (Now and then a goblin set, three pieces of it or all five, as far as they may wear it.)
    if (rnd(4) === 0) {
      const set = pick(Object.values(SETS));
      for (const b of set.pieces.slice(0, rnd(2) ? 5 : 3)) {
        c.inv[0] = newItem(lvl, b);
        equip(c, 0);
        c.inv[0] = null;
      }
    }
    for (const k of Object.keys(CONSUMABLE)) if (rnd(3)) bagAdd(c, k, 1 + rnd(2));
    // (A name with a rare letter, which JavaScript counts as two; a weapon about to earn its title.)
    if (i < 2 && seed % 4 === 1) c.name += '𠮷'.repeat(1 + i);
    if (i < 3 && c.eq?.main && seed % 2) c.eq.main.saga = { victories: 4, bearers: [] };
    c.hap = rnd(101);
    c.rs = rnd(101);
    if (rnd(9) === 0) c.recoveringUntil = 1.7e12 + 1e6;
    (i < n ? S.champs : (S.bench ||= [])).push(c);
  }
  // Guardians on a path (js/guardpath.js), by the seed alone, so that the dice fall as they did: each path, level, bar
  // and mastery in turn; one in four has none, and now and then the choice in the save is damaged.
  allC()
    .filter(c => c.role === 'tank')
    .forEach((c, i) => {
      // (Mixed, so that which path it is does not go with who plays the battle, both taken from the seed.)
      const n = (((seed * 40503) >>> 4) % 8192) + i;
      if (n % 4 === 0) return;
      const id = Object.keys(PATHS)[n % 3],
        lv = [15, 18, 22, 26, 30, 40][(n >> 2) % 6],
        slots = pathStart(id);
      c.lv = lv;
      pathSkills(id).forEach((k, j) => {
        const K = PATH_SKILLS[k],
          p = placesOf(k);
        if (K.lv <= lv && p.length && !slots.includes(k) && (n >> (4 + (j % 5))) & 1)
          slots[p[(n + j) % p.length] - 1] = k;
      });
      c.path = { id, slots };
      if (lv >= 40 && n % 5) c.path.mastery = Object.keys(PATHS[id].masteries)[(n >> 3) % 2];
      if (n % 23 === 22) c.path.slots = [slots[0], slots[1], slots[2], slots[2], slots[4]];
    });
  // Mages on a path, the same way (two in three of them).
  allC()
    .filter(c => c.cls === 'Mage')
    .forEach((c, i) => {
      const n = (((seed * 48271) >>> 4) % 8192) + i;
      if (n % 3 === 0) return;
      const id = Object.keys(PATHS).filter(k => PATHS[k].of === 'mage')[(n >> 1) % 3],
        lv = [15, 18, 22, 26, 30, 40][(n >> 2) % 6],
        slots = pathStart(id);
      c.lv = lv;
      pathSkills(id).forEach((k, j) => {
        const K = PATH_SKILLS[k],
          p = placesOf(k);
        if (K.lv <= lv && p.length && !slots.includes(k) && (n >> (4 + (j % 5))) & 1)
          slots[p[(n + j) % p.length] - 1] = k;
      });
      c.path = { id, slots };
      if (lv >= 40 && n % 5) c.path.mastery = Object.keys(PATHS[id].masteries)[(n >> 3) % 2];
    });
  // Healers on a path, the same way (two in three of them).
  allC()
    .filter(c => c.role === 'healer')
    .forEach((c, i) => {
      const n = (((seed * 69621) >>> 4) % 8192) + i;
      if (n % 3 === 0) return;
      const id = Object.keys(PATHS).filter(k => PATHS[k].of === 'healer')[(n >> 1) % 3],
        lv = [15, 18, 22, 26, 30, 40][(n >> 2) % 6],
        slots = pathStart(id);
      c.lv = lv;
      pathSkills(id).forEach((k, j) => {
        const K = PATH_SKILLS[k],
          p = placesOf(k);
        if (K.lv <= lv && p.length && !slots.includes(k) && (n >> (4 + (j % 5))) & 1)
          slots[p[(n + j) % p.length] - 1] = k;
      });
      c.path = { id, slots };
      if (lv >= 40 && n % 5) c.path.mastery = Object.keys(PATHS[id].masteries)[(n >> 3) % 2];
    });
  const all = allC();
  for (let i = 0; i < 6; i++) relAdd(pick(all).name, pick(all).name, rnd(140) - 30);
  S.formation = pick(['ranks', 'wedge', 'arc', 'none']);
  S.priority = pick(['assist', 'finish', 'guard']);
  if (rnd(2)) S.walker = pick(S.champs).name;
  S.manaCrystals = 500;
  // The town's mode (js/mode.js), by the seed alone, so that the dice fall as they did: two towns in five are Normal,
  // one has chosen Hardcore, and the rest have none, which is Hardcore too.
  const mode = ((seed * 31337) >>> 5) % 5;
  if (mode < 3) S.mode = mode < 2 ? 'normal' : 'hardcore';
  // (Now and then a new town's first journey, on which the goblins do not grow.)
  if (kind === 'town' && seed % 8 === 7) S.opening = { step: 'fight' };
  lodgeFix();
  defFix();
  calcB();
  if (kind === 'defense') {
    for (let i = 0; i < 4; i++) {
      const k = pick(['farm', 'forge', 'watch', 'smithy', 'workshop']);
      S.plots[i] = {
        k,
        l: 1 + rnd(3),
        hp: 20 + rnd(300),
        w: i === 1 && S.bench.length ? [S.bench[0].name] : [],
      };
    }
    calcB();
    S.pop = 5 + rnd(200);
    S.def.wall = rnd(4);
    S.def.guards = all.filter(() => rnd(3) === 0).map(c => ({ n: c.name, pat: !!rnd(2) }));
    defFix();
    S.breakQ = 1 + rnd(2);
    if (rnd(8) === 0) S.brokeIn = 1 + rnd(3);
  }
  if (kind === 'street') {
    S.champs[0].hero = 1;
    S.champs[0].star = 1 + (seed % 4);
    S.opening = { step: 'street' };
  }
  if (['mist', 'trip', 'home'].includes(kind)) {
    Object.assign(S.res, { food: 400, wood: 40 });
    S.watchtower = rnd(2);
    S.noticeRoll = rnd(4);
    S.scoutsSaved = rnd(3);
    S.quarter = { day: 0, homes: [] }; // (its own rules are the town's)
  }
};
/** What each kind of battle begins with: how many steps at most, how long each, how often the player looks. */
const KINDS = {
  stick: () => ({ most: 6000, dt: 0.05, every: 5, stick: true }),
  // (In a few Normal towns with a strong party the one in front is nearly down from the start: they fall, the others
  // win, and whoever fell shares in it, js/mode.js NORMAL.credit.)
  town: seed => ({
    most: 9000,
    dt: 0.05,
    every: 5,
    ...(((seed * 31337) >>> 5) % 5 < 2 && seed % 9 >= 6 && seed % 2
      ? { frail: true, one: true }
      : {}),
  }),
  defense: seed => ({ most: 6000, dt: 0.05, every: 5, frail: seed % 4 === 3 }),
  street: seed => ({ most: 4000, dt: 0.05, every: 5, frail: seed % 5 === 4 }),
  trip: seed => ({
    ...KINDS.mist(seed),
    most: 150 + rnd(250),
    clock: true,
  }),
  // (A strong party that goes no further than it must: most of them live to come home.)
  home: seed => {
    const how = KINDS.mist(seed);
    return { ...how, most: 110000, pack: { ...how.pack, far: 'near' } };
  },
  // (Longer steps: a trip lasts seven hours of play.)
  mist: seed => {
    const region = pick(['woods', 'frost']);
    const how = {
      most: seed % 4 === 1 ? 26000 : 16000 + rnd(14000),
      dt: 0.25,
      every: 8,
      pack: {
        kits: rnd(4),
        lantern: !!rnd(2),
        frame: !!rnd(2),
        region,
        fed: seed % 4 === 1 ? 1 : 1 + rnd(7), // (a hungry trip every time)
        far: pick(['near', 'half', 'far']),
        contract: rnd(8) ? pick(board(S, region)).kind : undefined,
      },
    };
    // (Less of everything until they can carry it.)
    while (how.pack.fed > 1 && shortage(S, expeditionPlan(S.champs.length, how.pack))) {
      how.pack.fed--;
      Object.assign(how.pack, { kits: 0, lantern: false, frame: true });
    }
    return how;
  },
};
const begin = (kind, how) =>
  kind === 'defense'
    ? startDefense()
    : kind === 'street'
      ? startStreet()
      : startDungeon(1, how.pack || false);
/** What the player of a trip does now: mostly nothing, as the party leads itself. */
const traveler = (own, careful) => {
  const m = R.mist,
    live = R.units.map((u, i) => i).filter(i => !R.units[i].dead),
    one = l => l[Math.floor(own() * l.length)],
    u = one(live);
  if (!live.length) return null;
  if (m.ask && own() < 0.15) {
    const can = askView(R).answers.map(a => a.k);
    return { k: 'answer', to: own() < 0.1 ? 'leave' : one(can) };
  }
  if (own() < (m.auto ? 0.002 : 0.02)) return { k: 'alone', on: !m.auto };
  if (own() < 0.0006) return { k: 'far', to: one(['near', 'half', 'far']) };
  if (own() < 0.002) return { k: 'camp' };
  if (own() < 0.004)
    return { k: 'craft', id: one(['kits', 'mend', 'torch', 'dropWood', 'dropStone']), n: 1 };
  if (R.packing ? own() < 0.05 : own() < 0.001) return { k: 'pack', on: !R.packing };
  if (own() < 0.006) {
    const c = R.units[u].c,
      i = Math.floor(own() * 9);
    return one([
      { k: 'puton', u, i },
      { k: 'takeoff', u, slot: one(['main', 'off', 'chest', 'feet', 'hands', 'ring1']) },
      { k: 'leave', u, i },
      { k: 'take', u, i: m.gear.length ? Math.floor(own() * m.gear.length) : 0, on: own() < 0.7 },
    ]);
  }
  const fight = raidAggro().length > 0;
  return fight ? (own() < 0.5 ? player(own, careful) : null) : m.auto ? null : player(own, careful);
};
/** What the player does now, or nothing. own: the player's own dice, which the game never sees. */
const player = (own, careful) => {
  const live = R.units.map((u, i) => i).filter(i => !R.units[i].dead);
  if (!live.length) return null;
  const roll = n => Math.floor(own() * n),
    one = l => l[roll(l.length)],
    L = R.ex ? R.lead : R.units[one(live)],
    me = R.units.indexOf(L),
    fight = raidAggro().length > 0,
    any = own() * 6.3,
    // (What Godot is told goes through a file: numbers of it stay as they are.)
    foes = R.gobs.map((g, i) => i).filter(i => !R.gobs[i].dead && delveShown(R.gobs[i])),
    near = foes.sort((a, b) => rdist(R.gobs[a], L) - rdist(R.gobs[b], L))[0];
  if (R.ex && !fight) {
    if (own() < 0.06) return { k: 'rest' };
    if (own() < 0.03) return { k: 'lead', u: one(live) };
    if (own() < 0.04) return { k: 'fire', on: own() < 0.6, a: own() < 0.5 ? any : undefined };
    if (R.rest && own() < 0.95) return null;
    if (canRest() && own() < (careful ? 0.5 : 0.1)) return { k: 'rest' };
    if (R.dest && own() < 0.9) return null;
    const left = R.gobs
        .filter(g => !g.dead)
        .concat(R.map.chests.filter(c => !c.open))
        .sort((a, b) => rdist(a, L) - rdist(b, L))[0],
      to = left && own() < 0.9 ? left : { x: own() * R.map.w, y: own() * R.map.h };
    return { k: 'tap', x: to.x, y: to.y, things: own() < 0.05 };
  }
  switch (roll(careful ? 9 : 12)) {
    case 0:
    case 1:
    case 2: {
      const i = own() < 0.6 ? me : one(live),
        u = R.units[i],
        l = raidAbilities(u);
      if (!l.length) return null;
      const a = one(l),
        c = { k: 'cast', u: i, id: a.id };
      if (own() < 0.3) c.dir = any;
      if (own() < 0.3) c.to = one(live);
      const at = near != null && own() < 0.7 ? R.gobs[near] : { x: L.x + 90, y: L.y - 90 };
      if (own() < 0.4) c.at = { x: at.x + own() * 20, y: at.y + own() * 20 };
      return c;
    }
    case 3:
      return own() < 0.4
        ? { k: 'dash', u: me, dir: own() < 0.5 ? null : [Math.cos(any), Math.sin(any)] }
        : null;
    case 4:
    case 5:
      return own() < 0.8
        ? { k: 'fire', on: own() < 0.7, a: own() < 0.5 ? any : undefined }
        : { k: 'swing', u: me, a: own() < 0.5 ? any : undefined };
    case 6:
      return near == null
        ? null
        : own() < 0.5
          ? { k: 'attack', u: one(live), g: near }
          : { k: 'tap', x: R.gobs[near].x, y: R.gobs[near].y };
    case 7: {
      const i = one(live),
        slots = R.units[i].c.inv.map((it, j) => (it && CONSUMABLE[it.k] ? j : -1)),
        own1 = slots.filter(j => j >= 0);
      return own1.length ? { k: 'item', u: i, i: one(own1) } : null;
    }
    case 8:
      return R.ex && own() < 0.3 ? { k: 'gather' } : null;
    case 9:
      return own() < 0.5
        ? { k: 'move', u: one(live), x: L.x + own() * 200 - 100, y: L.y + own() * 200 - 100 }
        : { k: 'tap', x: L.x + Math.cos(any) * 40, y: L.y + Math.sin(any) * 40 };
    case 10:
      return own() < 0.3
        ? { k: 'stance', u: one(live), to: own() < 0.5 ? 'engage' : 'hold' }
        : own() < 0.2
          ? { k: 'manual', u: one(live), on: own() < 0.3 }
          : { k: 'lead', u: one(live) };
    default:
      return R.ex && own() < 0.2 ? { k: 'rest' } : null;
  }
};
/** What there is to see of the battle now, as two numbers. */
const UNIT_CLOCKS = 'hitT calm hgcd wcd ccd bcd kcd rcd scd wall hid sh grit face'.split(' ');
const GOB_CLOCKS = 'cd hitT slow taunt daze mire feeble pin fury snared face'.split(' ');
const PATH_CLOCKS = 'bar barT bells reprise blows wins reckon'.split(' ');
const picture = () => {
  let a = 0,
    b = R.fx.length;
  // (With a tank's swing, the first, second or third, and what is left of its step: js/tankswings.js.)
  for (const u of R.units)
    a +=
      u.x +
      3 * u.y +
      7 * u.hp +
      11 * (u.calm || 0) +
      13 * u.cd +
      17 * (u.blow ? u.blow.i + 1 : 0) +
      19 * (u.step ? u.step.left : 0);
  for (const g of R.gobs) a += g.x + 3 * g.y + 7 * g.hp + (g.aggro ? 5 : 0);
  for (const k of R.clones) a += k.x + 3 * k.y + 7 * k.hp;
  for (const s of R.txt) b += s.y;
  if (R.mist)
    b += R.mist.fatigue + 3 * R.mist.crystals + 7 * R.mist.askIn + 11 * (R.mist.wood + R.mist.kits);
  // Everybody's clocks, and what works on all.
  let c = R.mist ? R.mist.rations + R.mist.hunt / 1e6 : 0;
  for (const u of R.units) for (const k of UNIT_CLOCKS) c += Number.isFinite(u[k]) ? u[k] : 0;
  for (const u of R.units) {
    if (R.mist) c += u.hunger ?? 100;
    for (const k in u.hcd) c += u.hcd[k];
  }
  for (const g of R.gobs) {
    for (const k of GOB_CLOCKS) c += g[k] || 0;
    c += (g.dots || []).length + (g.threat ? g.threat.size : 0);
  }
  for (const k of R.clones) c += k.cd + k.hitT;
  for (const all of [R.buff, R.debuff]) for (const k in all) c += all[k];
  // What a Guardian's path keeps (js/pathfight.js).
  for (const u of R.units) {
    for (const k of PATH_CLOCKS) c += +u[k] || 0;
    for (const x of u.debt || []) c += x.amt + x.left;
    for (const k of ['fort', 'firm', 'pact', 'refuse']) c += (u[k]?.left || 0) + (u[k]?.room || 0);
    c += u.brace ? u.brace.n + u.brace.primed : 0;
  }
  for (const g of R.gobs) c += (g.drag || 0) + (g.cowed || 0) + (g.marked || 0);
  for (const x of R.tolls || []) c += x.at;
  // A Mage's path: chains, the false name, hits towards crumbling, strikes to come (js/pathspells.js).
  for (const u of R.units) {
    c +=
      (u.shots || 0) +
      (u.chains ? u.chains.left + 3 * u.chains.on.length + 5 * u.chains.echoes : 0);
    c += u.lit ? u.lit.left + u.lit.at + 3 * u.lit.hit.length : 0;
  }
  for (const g of R.gobs) for (const n of g.crumbs?.values() || []) c += 7 * n;
  for (const x of R.strikes || []) c += x.at + x.pow;
  // A healer's path: the march, buds and flowers, veins, candles, bells and beats to come (js/pathheals.js).
  for (const u of R.units) {
    c += (u.march?.left || 0) + (u.growth || 0) + (u.bud ? 11 + u.bud.left : 0);
    c += u.bloom ? u.bloom.amt + 3 * u.bloom.ticks + u.bloom.next : 0;
  }
  for (const g of R.gobs) c += g.vein ? 13 + g.vein.left + g.vein.paid.size : 0;
  for (const x of R.candles || []) c += x.left + x.x;
  for (const x of R.peals || []) c += x.left + x.next;
  for (const x of R.hearts || []) c += x.left + x.next;
  return [a, b, c];
};
/** What a trip has gathered and noted. */
const trail = m => {
  const got = {};
  for (const k of 'crystals wood stone herbs ore rations kits fatigue region weather auto log gear boxes met last answered grief lantern far'.split(
    ' ',
  ))
    got[k] = m[k];
  got.finds = m.finds.length;
  got.job = m.contract && {
    title: m.contract.title,
    done: !!m.contract.done,
    reward: m.contract.reward,
  };
  return got;
};
/** What the screens ask of a battle now and then, and of a trip before it begins. */
const glance = () => {
  const out = [
    R.gobs.filter(g => delveShown(g)).length,
    ['near', 'half', 'far'].map((far, i) => {
      const odds = tripOdds(S.champs, far, [7, 5, 2][i]);
      return { ...odds, p: Math.round(odds.p * 1e6) };
    }),
    farStart(S),
    tripWhy(allC()),
    board(S, 'woods'),
    board(S, 'frost'),
    shortage(S, expeditionPlan(S.champs.length, { kits: 3, lantern: true, frame: true, fed: 7 })),
  ];
  if (!R.mist) return out;
  const { left, day, night, foodDays, rank } = mistStatus(R),
    ask = askView(R);
  return out.concat([
    { left, day, night, foodDays, rank },
    ask,
    contractView(R),
    fieldRecipes(R, 2),
    kitsMost(R),
    loadInfo(R),
    R.gobs.map(foeActivity).join(),
    R.units.map(u => changeWhy(R, u)),
    canBuildTower(S),
  ]);
};
/** Everybody, for finding out where two battles part (look= in battles.js). */
const everybody = () =>
  [...R.units, ...R.gobs, ...R.clones].map((o, i) => [
    o.name || o.k || 'shadow',
    i,
    ...[o.x, o.y, o.hp, o.calm || 0, o.cd, o.scd || 0, o.state || '', o.tag || '', o.aggro ? 1 : 0],
    o.tgt ? R.units.indexOf(o.tgt) : -9,
    o.fights ? R.gobs.indexOf(o.fights) : -9,
    ...[o.taunt || 0, o.slow || 0, o.hid || 0, (o.ails || []).length, (o.dots || []).length],
    ...[o.windup ? 1 : 0, o.lurk || 0, o.wall || 0, o.bub || 0, o.dead ? 1 : 0],
  ]);
/** What is left of the town that a battle may change (the Gazette and the like are the town's own check). */
const town = () => {
  const { mistRun, ...all } = S;
  return JSON.parse(JSON.stringify(all));
};
/** Plays the battle that `begin` starts, and tells of it. */
/** The same for a trip that runs on the world's clock, as in the game: the player is mostly in town, looks in now and
 * then, and now and then closes the game and opens it again. */
const traveling = (own, careful) => {
  if (R) return own() < 0.02 ? { k: 'back' } : own() < 0.2 ? traveler(own, careful) : null;
  const r = trip();
  if (own() < 0.01) return { k: 'look' };
  if (own() < 0.01) return { k: 'reopen' };
  if (r.mist.ask && own() < 0.3) {
    const can = askView(r).answers.map(a => a.k);
    return { k: 'answer', to: can[Math.floor(own() * can.length)] };
  }
  return own() < 0.002 ? { k: 'far', to: ['near', 'half', 'far'][Math.floor(own() * 3)] } : null;
};
/** Some time goes by: a few pictures in the field, five seconds in town. */
const onTheClock = i => {
  // (Now and then the phone was away for a while: hundreds of steps are owed at once.)
  if (i % 25 === 24) S.wt += 30000 * CLOCK.speed;
  if (R) {
    S.wt += 300 * CLOCK.speed;
    return tripRun(true);
  }
  S.wt += 5000 * CLOCK.speed;
  do tripTick();
  while (trip()?.mist.owed > 0.1);
};
const played = (seed, kind, how, look = -9) => {
  const own = seededRng(seed + 9e6),
    careful = seed % 2 === 0,
    asked = [],
    steps = [],
    said = [],
    shown = [],
    heard = {},
    before = JSON.parse(JSON.stringify(S)),
    set = JSON.parse(JSON.stringify(SET)),
    note = name => (at, gear) => {
      const key = name + ':' + (name === 'gear' ? gear.n : at);
      heard[key] = (heard[key] || 0) + 1;
    },
    quiet = ['sound', 'fx', 'gear'].map(n => {
      const fn = note(n);
      on(n, fn);
      return fn;
    });
  // (How often the Granary Troll and the warchief did what, so that the check can say what it has seen.)
  const troll = {},
    big = { act: null, daze: 0, hp: 0 },
    lord = { act: null, rage: false, dead: false },
    did = k => (troll[k] = (troll[k] || 0) + 1);
  const met = [],
    marks = new WeakSet();
  let last = 0;
  let msg = '',
    r = null;
  const order = (i, c) => {
    // (Godot reads a number of many digits from a file with the last one off now and then.)
    for (const o of [c, c.at, c.dir])
      for (const k in o || {}) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 1024) / 1024;
    const why = doIt(c);
    asked.push([i, JSON.parse(JSON.stringify(c)), typeof why === 'string' ? why : null]);
  };
  stickMarch(null);
  withDice(seed + 5e6, () => {
    begin(kind, how);
    r = R;
    for (let i = 0; i < how.most && !r.over; i++) {
      if (how.clock) {
        const c = traveling(own, careful);
        if (c) order(i, c);
        r = trip() || r;
        if (!r.over) onTheClock(i);
      } else {
        // (In some of them somebody is nearly down all the time, so that they fall.)
        if (how.frail && i % 9 === 8)
          order(i, { k: 'hurt', u: how.one ? 0 : Math.floor(i / 9) % R.units.length });
        if (i % how.every === 0 && !R.auto) {
          const c =
            !i && R.brief ? { k: 'go' } : R.mist ? traveler(own, careful) : player(own, careful);
          // (A defense has no champion to walk as.)
          if (c && (R.ex || c.k !== 'tap')) order(i, c);
        }
        if (how.stick) {
          if (i % 7 === 3 && own() < (stickDir ? 0.12 : 0.4)) {
            const a = own() * 7;
            // (Mostly up the street, where the goblins are.)
            const up = own() < 0.6 ? -1.57 + (a - 3.5) / 5 : a;
            order(i, {
              k: 'stick',
              dir: stickDir && own() < 0.5 ? null : [Math.cos(up), Math.sin(up)],
            });
          }
          const draw = nextPicture;
          nextPicture = null;
          draw?.();
        }
        raidStep(how.dt);
      }
      if (r.mist?.met > last) {
        last = r.mist.met;
        met.push(r.mist.last);
      }
      withBattle(r, () => {
        // (Which marks came up: the view chooses their drawing by these words.)
        for (const f of r.fx)
          if (!marks.has(f)) {
            marks.add(f);
            note('mark')([f.k, f.as, f.col, f.el, f.foe ? 'foe' : ''].map(v => v || '').join());
          }
        const g = r.gobs.find(isTroll);
        if (g) {
          const act = g.charge ? 'run' : g.aim ? 'charge' : g.windup ? g.act : null,
            daze = g.daze || 0;
          if (act !== big.act && act) did(act);
          if (daze > big.daze) did(big.act === 'run' ? 'crash' : 'stuck');
          if (daze && g.hp < big.hp) did('blow while down');
          if (g.dead && big.hp > 0) did('fell');
          Object.assign(big, { act, daze, hp: g.hp });
        }
        const b = r.gobs.find(isChief);
        if (b) {
          const act = b.cast
            ? 'horn'
            : b.windup
              ? b.windup.half == null
                ? 'chop'
                : 'sweep'
              : null;
          if (act !== lord.act && act) did('warchief ' + act);
          if (b.rage && !lord.rage) did('warchief rage');
          if (b.dead && !lord.dead) did('warchief fell');
          Object.assign(lord, { act, rage: b.rage, dead: b.dead });
          troll['goblins called'] = Math.max(
            troll['goblins called'] || 0,
            r.gobs.filter(o => o.called).length,
          );
        }
        steps.push(picture());
        if (i % (how.clock ? 20 : 250) === 0) said.push([i, JSON.parse(JSON.stringify(glance()))]);
        if (Math.abs(i - look) < 3) shown.push([i, everybody()]);
      });
      if (r.msg !== msg) said.push([i, (msg = r.msg)]);
    }
    // (The dice stand where they should: nothing threw one more or less.)
    steps.push([rand(), 0, 0]);
  });
  void quiet;
  const tale = {
    ...{ kind, how, before, set, asked, steps, said, heard, shown, look, seed, troll },
    end: {
      over: r.over,
      won: !!r.won,
      t: r.t,
      result: r.result || '',
      killed: r.killed,
      healed: r.healed || 0,
      regained: r.regained || 0,
      missed: r.missed || 0,
      broken: r.broken || 0,
      breached: r.breached || 0,
      casts: r.casts || {},
      used: r.used,
      saves: r.saves,
      met,
      mist: r.mist && trail(r.mist),
      seen: r.fog ? [...r.fog.seen].reduce((a, v) => a + v, 0) : 0,
      dead: r.units.filter(u => u.dead).map(u => [u.name, u.foe || '', u.diedAt]),
      town: town(),
    },
  };
  // The game was closed in a battle where two of the living had fallen, and opens again.
  if (!trip()) {
    const left = allC().slice(0, 2);
    S.slain = left.map((c, i) => ({
      n: c.name,
      L: 1,
      by: i ? 'defence' : 'fight',
      at: 1,
      with: [],
      // (In a Normal town every other save knows only that they were hurt: js/burial.js.)
      ...(S.mode === 'normal' && seed % 2 ? { soft: 1 } : {}),
    }));
    tale.end.left = withDice(seed + 7e6, () => buryLeft());
    tale.end.after = town();
  }
  raidForget();
  RUN.busy = false;
  return JSON.parse(JSON.stringify(tale));
};
module.exports = {
  /** All of it as text, to stand before what is run inside the game. */
  FIGHTS: Object.entries({
    ...{
      doIt,
      aTown,
      fitting,
      begin,
      player,
      traveler,
      traveling,
      onTheClock,
      glance,
      picture,
      everybody,
      trail,
      town,
      played,
    },
  })
    .map(([k, f]) => `const ${k} = ${f};`)
    .concat(
      `const UNIT_CLOCKS = ${JSON.stringify(UNIT_CLOCKS)}, GOB_CLOCKS = ${JSON.stringify(GOB_CLOCKS)}, PATH_CLOCKS = ${JSON.stringify(PATH_CLOCKS)};`,
      `const KINDS = {${Object.entries(KINDS)
        .map(([k, f]) => `${k}: ${f}`)
        .join(',')}};`,
    )
    .join('\n'),
};
