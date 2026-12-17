// Real-time, top-down battles: every dungeon level (level 1 is the goblin-held town) and town defense.
// The party fights its way from the entrance to the far end, one group of monsters at a time.
// Tuning lives in RAID, DUNGEON, MONSTER and SUPPORT (data.js). The fallen never return, and
// survivors gain resolve, happiness and bonds through runResult() (combat.js).

let R = null; // the battle in progress, or null

// Small seeded random generator so the town layout is the same every visit.
function raidRng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rclamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How each champion behaves in the raid.
function raidBeh(c) {
  if (c.role === 'tank') return 'tank';
  if (c.role === 'healer') return 'healer';
  if (c.role === 'damage' && (c.cls === 'Brawler' || c.cls === 'Assassin')) return 'melee';
  return 'ranged';
}
const RELEM = {
  fire: '#ff7b22',
  water: '#4fb3ff',
  earth: '#b08a5a',
  wind: '#bfe8d0',
  lightning: '#ffe14d',
};
const RCOL = {
  tank: '#5b7fb8',
  healer: '#3fa86a',
  damage: '#c4553c',
  enhancer: '#d9a43a',
  sabotager: '#8a5bb8',
};

// Goblin strength follows how far the party has climbed.

// ---------- town layout ----------
function raidMap() {
  const rnd2 = raidRng(7331),
    W = RAID.w,
    H = RAID.h;
  const camps = RAID.camps.map((k, i) => ({ ...k, i, freed: false, cheer: 0 }));
  const road = [{ x: W / 2, y: H + 40 }].concat(camps.map(k => ({ x: k.x, y: k.y })));
  const houses = [],
    fires = [],
    rubble = [],
    patches = [];
  camps.forEach(k => {
    const n = 3 + Math.floor(rnd2() * 2);
    for (let j = 0; j < n; j++) {
      const side = j % 2 ? 1 : -1,
        hx = rclamp(k.x + side * (120 + rnd2() * 110), 60, W - 60),
        hy = k.y + (rnd2() - 0.5) * 220,
        w = 70 + rnd2() * 50,
        h = 55 + rnd2() * 40;
      houses.push({ x: hx, y: hy, w, h, rot: (rnd2() - 0.5) * 0.3, camp: k.i, br: rnd2() });
      for (let f = 0; f < 2; f++)
        fires.push({
          x: hx + (rnd2() - 0.5) * w * 0.7,
          y: hy + (rnd2() - 0.5) * h * 0.7,
          camp: k.i,
          p: rnd2() * 6,
        });
      for (let r = 0; r < 10; r++)
        rubble.push({
          x: hx + (rnd2() - 0.5) * w * 1.6,
          y: hy + (rnd2() - 0.5) * h * 1.6,
          s: 2 + rnd2() * 4,
        });
    }
  });
  for (let i = 0; i < 90; i++)
    patches.push({ x: rnd2() * W, y: rnd2() * H, r: 30 + rnd2() * 70, d: rnd2() });
  // Valuables the goblins hoarded in a few of the ruins.
  const chests = houses
    .filter((h, i) => i % 5 === 2)
    .map(h => ({ x: rclamp(h.x, 40, W - 40), y: h.y + h.h / 2 + 16, open: false }));
  return { camps, road, houses, fires, rubble, patches, chests };
}

// Dungeon layout: rooms, corridors, doors and side rooms (delveMap in js/delve.js).
function dungeonMap(L, count) {
  return delveMap(L, count);
}

// ---------- start ----------
// Dungeon level 1 (RAID.level): the goblin-held town, liberated district by district. It counts
// as a dungeon level for climbing, unlocking and first-clear relics (dungeonFinish).
function startTown(L) {
  const M = mon(L),
    map = raidMap();
  map.w = RAID.w;
  map.h = RAID.h;
  map.theme = 'town';
  startBattle({
    mode: 'raid',
    L,
    map,
    mon: {
      name: 'Goblins',
      hp: M.hp * RAID.gobHp,
      atk: M.atk * RAID.gobAtk,
      def: Math.round(1.5 * Math.pow(1.1, L - 1) * DUNGEON.monDef),
      spd: RAID.gobSpeed,
      cd: RAID.gobCd,
    },
    boss: { hp: RAID.bossHp, atk: RAID.bossAtk },
    regen: RAID.restRegen,
  });
}
// A dungeon level, fought in real time. Monsters grow 10% per level (mon() in combat.js).
function startDungeon(L) {
  if (L === RAID.level) return startTown(L);
  const M = mon(L),
    T = famOf(M.name),
    map = dungeonMap(L, M.count);
  if (M.bn) {
    const k = map.camps.filter(c => !c.side).pop();
    k.boss = 1;
    k.name = MONSTER[T.boss].n + "'s lair";
  }
  startBattle({
    mode: 'dungeon',
    L,
    bn: M.bn,
    map,
    mon: {
      name: M.name,
      // mon() already makes bottleneck monsters tougher, so its plain values are used here.
      hp: (M.hp / (M.bn ? 1.7 : 1)) * DUNGEON.monHp * T.hp,
      atk: (M.atk / (M.bn ? 1.45 : 1)) * DUNGEON.monAtk * T.atk,
      def: Math.round(1.5 * Math.pow(1.1, L - 1) * DUNGEON.monDef),
      spd: T.spd,
      cd: T.cd,
    },
    boss: { hp: DUNGEON.bossHp, atk: DUNGEON.bossAtk },
    regen: DUNGEON.restRegen,
  });
}
function startBattle(cfg) {
  const team = cfg.team || S.champs;
  if (busy || (!cfg.team && S.champs.length > PARTY_MAX) || !team.length) return;
  busy = true;
  S.report = '';
  const { map, mon: M } = cfg,
    st = cfg.start || map.start || { x: map.w / 2, y: map.h - 60 };
  const units = team.map((c, i) => {
    ensureInv(c);
    const s = stats(c),
      b = raidBeh(c),
      bm = bondMul(c, team);
    return {
      c,
      name: c.name,
      beh: b,
      x: st.x + ((i % 6) - 2.5) * 26,
      y:
        st.y +
        Math.floor(i / 6) * 34 +
        (b === 'tank' ? -20 : b === 'healer' || b === 'ranged' ? 30 : 0),
      hp: Math.round(s.hp * bm),
      max: Math.round(s.hp * bm),
      sh: 0,
      mp: RAID.mana[b],
      mmax: RAID.mana[b],
      atk: s.atk * bm,
      def: s.def,
      spd: RAID.speed[b] * (1 + runeFx(c).spd),
      rune: runeFx(c),
      cd: Math.random(),
      scd: 2 + Math.random() * 2,
      sup: 3 + Math.random() * 3,
      tag: '',
      dead: false,
      hitT: 0,
      face: -Math.PI / 2,
      rw: rangedOf(c),
      retreat: false,
      hcd: {},
      bagCd: 0,
      manual: false, // true: the player casts this champion's abilities and items
      order: null, // the player's move / hold / attack order
    };
  });
  const gobs = [];
  map.camps.forEach(k => {
    for (let j = 0; j < k.n; j++) {
      const boss = k.boss && j === 0,
        a = (j / k.n) * Math.PI * 2,
        r = boss ? 0 : 30 + (j % 3) * 22,
        // Each monster is one kind from its family's roster (js/monsters.js), with its own
        // health, attack, armor, speed, attack rate and reach.
        kk = boss ? famOf(M.name).boss : rollKind(famOf(M.name)),
        K = MONSTER[kk] || {};
      gobs.push({
        k: kk,
        x: k.x + Math.cos(a) * r,
        y: k.y + Math.sin(a) * r,
        hx: k.x + Math.cos(a) * r,
        hy: k.y + Math.sin(a) * r,
        hp: M.hp * (boss ? cfg.boss.hp : 1) * (K.hp || 1),
        max: M.hp * (boss ? cfg.boss.hp : 1) * (K.hp || 1),
        atk: M.atk * (boss ? cfg.boss.atk : 1) * (K.atk || 1),
        def: Math.round(M.def * (K.def || 1)),
        spd: M.spd * (boss ? 0.8 : 0.9 + Math.random() * 0.2) * (K.spd || 1),
        mcd: M.cd * (K.cd || 1),
        rng: K.rng || 0,
        camp: k.i,
        spawnAt: k.at || 0,
        boss,
        aggro: false,
        tgt: null,
        taunt: 0,
        threat: new Map(),
        cd: Math.random(),
        dead: false,
        hitT: 0,
        slow: 0,
        weak: 0,
        wob: Math.random() * 6,
      });
    }
  });
  R = {
    mode: cfg.mode,
    LS: cfg.L,
    bn: cfg.bn,
    mon: M.name,
    mcd: M.cd,
    regen: cfg.regen,
    map,
    units,
    gobs,
    fx: [],
    txt: [],
    t: 0,
    speed: R0speed(),
    rally: 0,
    buff: {},
    debuff: {},
    used: {},
    sel: null,
    tab: 'skills',
    saves: [],
    over: false,
    endT: 0,
    msg: '',
    msgT: 0,
    cam: { x: map.w / 2, y: map.h - 200 },
    last: 0,
    hudT: 0,
    killed: 0,
    clones: [],
  };
  delveInit();
  raidOpen();
}
// Battles start at the speed the player last picked.
function R0speed() {
  return [1, 2, 4].includes(SET.bspeed) ? SET.bspeed : 1;
}

// ---------- dungeon break: defend the town ----------
// The field between the broken dungeon portal (top) and the town wall (bottom). Invaders come
// out of the portal in waves (each wave is a "camp") and march on the gate.
function defenseMap(count) {
  const rnd2 = raidRng(4242),
    W = 900,
    H = 1500,
    portal = { x: W / 2, y: 170 },
    gate = { x: W / 2, y: H - 250 },
    camps = [];
  const n = Math.max(1, Math.ceil(count / BREAK.wave));
  let left = count;
  for (let i = 0; i < n; i++) {
    const k = Math.round(left / (n - i));
    left -= k;
    camps.push({
      name: `Wave ${i + 1}`,
      x: portal.x + (rnd2() - 0.5) * 120,
      y: portal.y + 40,
      n: k,
      i,
      at: i * BREAK.waveGap,
      freed: false,
      cheer: 0,
    });
  }
  const houses = [],
    patches = [],
    rubble = [];
  for (let i = 0; i < 9; i++)
    houses.push({
      x: 70 + i * 95 + (rnd2() - 0.5) * 20,
      y: H - 150 + (i % 2) * 70 + (rnd2() - 0.5) * 20,
      w: 60 + rnd2() * 20,
      h: 46 + rnd2() * 14,
      c: rnd2(),
    });
  for (let i = 0; i < 70; i++)
    patches.push({ x: rnd2() * W, y: rnd2() * H, r: 30 + rnd2() * 70, d: rnd2() });
  for (let i = 0; i < 40; i++)
    rubble.push({ x: rnd2() * W, y: 300 + rnd2() * (H - 650), s: 3 + rnd2() * 6 });
  const road = [
    { x: W / 2, y: H + 40 },
    gate,
    { x: W / 2 - 70, y: H * 0.55 },
    { x: W / 2 + 50, y: H * 0.3 },
    portal,
  ];
  return {
    w: W,
    h: H,
    theme: 'defense',
    camps,
    road,
    portal,
    gate,
    hold: { x: W / 2, y: gate.y - 170 },
    town: houses,
    houses: [],
    fires: [],
    rubble,
    patches,
    pillars: [],
  };
}
// Starts the fight against a dungeon break. The battle opens paused, with a briefing.
function startDefense() {
  if (busy || R || !(S.breakQ > 0)) return;
  const L = S.unlocked || 1,
    M = mon(L),
    T = famOf(M.name),
    n = Math.max(1, Math.ceil(M.count * BREAK.share)),
    team = defenders();
  if (!team.length) {
    // Nobody home: every invader gets through.
    S.breakQ--;
    S.report = `The dungeon broke open and ${n} ${M.name.toLowerCase()} swarmed the island with no one to stop them. ${breakDamage(1)}`;
    save();
    draw();
    return;
  }
  const map = defenseMap(n);
  startBattle({
    mode: 'defense',
    L,
    map,
    team,
    start: map.hold,
    mon: {
      name: M.name,
      hp: (M.hp / (M.bn ? 1.7 : 1)) * DUNGEON.monHp * T.hp,
      atk: (M.atk / (M.bn ? 1.45 : 1)) * DUNGEON.monAtk * T.atk,
      def: Math.round(1.5 * Math.pow(1.1, L - 1) * DUNGEON.monDef),
      spd: T.spd,
      cd: T.cd,
    },
    boss: { hp: 1, atk: 1 },
    regen: DUNGEON.restRegen,
  });
  // Guards fight harder than the other defenders.
  R.units.forEach(u => {
    const g = S.def && S.def.guards.find(x => x.n === u.name);
    if (!g) return;
    const m = 1 + gBonus(u.c, g);
    u.max = u.hp = Math.round(u.max * m);
    u.atk *= m;
    u.guard = 1;
  });
  R.breached = 0;
  R.speed = 0;
  R.brief = `The dungeon has broken open! ${n} ${M.name.toLowerCase()} are climbing out and marching on the town in ${map.camps.length} wave${map.camps.length > 1 ? 's' : ''}. ${team.length} champion${team.length > 1 ? 's' : ''} in town will defend it. Every monster that reaches the gate kills residents and damages buildings. These monsters give no levels, loot or drops.`;
  raidHud(true);
}
// Opens the next waiting break battle, if any (called when nothing else is going on).
function maybeDefend() {
  if (S.breakQ > 0 && !busy && !R && S.started) startDefense();
}
// A monster that reached the gate.
function raidBreach(g) {
  g.dead = true;
  g.breach = true;
  R.breached++;
  if (!R.gobs.some(o => !o.dead && o.camp === g.camp)) R.map.camps[g.camp].freed = true;
  R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.6 });
  raidToast(`${R.breached} ${R.breached > 1 ? 'have' : 'has'} broken into town!`);
}
function defenseFinish(retreat) {
  R.gobs.forEach(g => !g.dead && raidBreach(g));
  const N = R.gobs.length,
    B = R.breached,
    dmg = breakDamage(B / N);
  // Champions who fall defending the town are gone, but their gear is safe at home.
  const dead = R.units.filter(u => u.dead).map(u => u.c),
    dn = new Set(dead.map(c => c.name));
  if (dead.length) {
    S.fallen = (S.fallen || []).concat(
      dead.map(c => ({ n: c.name, r: c.cls || ROLE[c.role], L: R.LS, town: 1 })),
    );
    S.champs = S.champs.filter(c => !dn.has(c.name));
    S.bench = (S.bench || []).filter(c => !dn.has(c.name));
    dead.forEach(c =>
      Object.values(c.eq || {})
        .concat(c.inv || [])
        .filter(Boolean)
        .forEach(stashAdd),
    );
  }
  const grief = [].concat(...dead.map(c => griefFor(c.name, 1)));
  // Guards who held their post gain courage.
  R.units.forEach(u => {
    if (!u.dead && isGuard(u.name)) u.c.rs = Math.min(100, (u.c.rs ?? 50) + 5);
  });
  lodgeFix();
  defFix();
  S.breakQ = Math.max(0, (S.breakQ || 0) - 1);
  const head = !B
    ? `Your champions held the line: all ${N} ${R.mon.toLowerCase()} were stopped before the gate.`
    : `${retreat ? 'The defenders fell back and ' : ''}${B} of ${N} ${R.mon.toLowerCase()} broke into town. ${dmg}`;
  R.result = [
    head,
    raidUsedLine(),
    dead.length
      ? `Fallen defending the town: ${dead.map(c => c.name).join(', ')}. Their gear was saved to your stash.`
      : '',
    grief.slice(0, 3).join(' '),
    S.breakQ ? 'The dungeon is still breaking: another wave of invaders is coming.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  S.report = 'The dungeon broke open. ' + head;
  busy = false;
  save();
  sfx(B ? 'lose' : 'win');
  raidHud(true);
}

// ---------- simulation ----------
function raidAlive() {
  return R.units.filter(u => !u.dead);
}
function raidAggro() {
  return R.gobs.filter(g => !g.dead && g.aggro);
}
function raidToast(m) {
  R.msg = m;
  R.msgT = 3;
}
function raidHurtGob(g, d, u, kind) {
  if (g.dead) return;
  if (R.debuff.Wither > 0) d *= SUPPORT.Wither;
  if (u && u.rune && u.rune.els.includes(famOf(R.mon).weak)) d *= 1 + ENCHANT.weak;
  if (u && u.c && u.c.legend === 'emberlyn' && !u.clone) d *= 2 - u.hp / u.max;
  g.hp -= d;
  g.hitT = 0.15;
  if (kind !== 'bleed') fxHit(g, u, FXCOL[R.mon] || '#d0453a', kind === 'crit');
  if (!g.aggro) raidWake(g.camp);
  g.threat.set(u, (g.threat.get(u) || 0) + d * (u.beh === 'tank' ? RAID.tankThreat : 1));
  if (d >= 1)
    R.txt.push({
      x: g.x,
      y: g.y - 14,
      s: Math.round(d) + '',
      col: kind === 'crit' ? '#ffd34d' : kind === 'bleed' ? '#ff4d5e' : '#fff',
      big: kind === 'crit',
      t: 0.8,
    });
  if (g.hp <= 0) {
    g.dead = true;
    R.killed++;
    // Necromancers raise some of the fallen to fight for the party.
    if (
      u &&
      u.c &&
      u.c.cls === 'Necromancer' &&
      !u.clone &&
      R.clones.filter(k => k.minion && !k.dead).length < 3 &&
      Math.random() < 0.3
    ) {
      R.clones.push({
        clone: true,
        minion: true,
        c: u.c,
        name: 'Risen ' + (kindOf(g).n || 'monster').toLowerCase(),
        beh: 'melee',
        x: g.x,
        y: g.y,
        hp: g.max * 0.6,
        max: g.max * 0.6,
        atk: Math.max(2, u.atk * 0.35),
        def: 0,
        life: 1e9,
        cd: 0.5,
        face: 0,
        hitT: 0,
        dead: false,
      });
    }
    R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
    fxBurst(g.x, g.y, FXCOL[R.mon] || '#d0453a', g.boss ? 26 : 9, g.boss ? 120 : 70);
    if (g.boss) fxShake(7);
    const left = R.gobs.filter(x => !x.dead && x.camp === g.camp).length;
    if (!left) {
      const k = R.map.camps[g.camp];
      k.freed = true;
      k.cheer = 4;
      raidToast(
        R.mode === 'raid'
          ? `${k.name} liberated!`
          : R.mode === 'defense'
            ? `${k.name} stopped`
            : `${k.name} cleared`,
      );
      sfx('win');
    }
  }
}
function raidHurtUnit(u, d, from) {
  if (u.dead) return;
  d = Math.max(
    1,
    Math.round(
      d *
        (u.wall > 0 ? 0.5 : 1) *
        (R.buff.Ward > 0 ? SUPPORT.Ward : 1) *
        (u.c && u.c.legend === 'emberlyn' && !u.clone ? 0.75 : 1) -
        u.def,
    ),
  );
  // A close friend may throw themselves in front of a killing blow, once per battle.
  if (!u.clone && u.hp + (u.sh || 0) - d <= 0 && !u.saved) {
    const bf = raidAlive().find(
      o => o !== u && relV(o.name, u.name) >= 60 && o.hp > d && rdist(o, u) < 150,
    );
    if (bf && Math.random() < 0.35) {
      u.saved = 1;
      bf.hp -= Math.round(d * 0.6);
      R.saves.push(`${bf.name} threw themselves in front of ${u.name}!`);
      raidToast(`${bf.name} shields ${u.name}!`);
      relAdd(bf.name, u.name, 10);
      return;
    }
  }
  const ab = Math.min(u.sh || 0, d);
  if (ab) u.sh -= ab;
  d -= ab;
  u.hp -= d;
  u.hitT = 0.15;
  fxHit(u, from, '#e04a3a', d > u.max * 0.18 || (from && from.boss));
  u.hits = (u.hits || 0) + 1;
  R.txt.push({ x: u.x, y: u.y - 16, s: '-' + d, col: '#ff8a7a', t: 0.8 });
  if (u.hp <= 0) {
    u.hp = 0;
    u.dead = true;
    u.diedAt = R.map.camps.findIndex(k => !k.freed);
    if (!u.clone) raidToast(`${u.name} has fallen!`);
    else if (u.minion) raidToast(`${u.name} crumbles`);
    fxBurst(u.x, u.y, '#9a948c', 14, 60);
    fxShake(5);
    R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.8 });
  }
}
function raidWake(camp) {
  R.gobs.forEach(g => {
    if (g.camp === camp && !g.dead && !g.aggro && R.t >= g.spawnAt) {
      g.aggro = true;
      const near = raidAlive().reduce((a, u) => (!a || rdist(u, g) < rdist(a, g) ? u : a), null);
      if (near) g.threat.set(near, 5);
    }
  });
}
function raidMoveTo(o, tx, ty, spd, dt) {
  if (R && R.map.grid) return dMoveTo(o, tx, ty, spd, dt);
  const dx = tx - o.x,
    dy = ty - o.y,
    d = Math.hypot(dx, dy);
  if (d < 2) return true;
  const s = Math.min(d, spd * dt);
  o.x += (dx / d) * s;
  o.y += (dy / d) * s;
  o.face = Math.atan2(dy, dx);
  return false;
}
function raidNearestGob(p, list, maxD = Infinity) {
  let b = null,
    bd = maxD;
  list.forEach(g => {
    const d = rdist(p, g);
    if (d < bd) {
      bd = d;
      b = g;
    }
  });
  return b;
}
// Damage bonus from the enhancers' active skills.
function raidBuffMul() {
  return (R.buff.Fury > 0 ? SUPPORT.Fury : 1) * (R.buff.Focus > 0 ? SUPPORT.Focus : 1);
}
// One attack from champion u against monster g.
function raidStrike(u, g) {
  const B = R.buff,
    crit =
      Math.random() <
      0.1 +
        (u.c.cls === 'Assassin' ? 0.25 : 0) +
        ((u.rw && u.rw.crit) || 0) +
        ((u.rune && u.rune.crit) || 0) +
        (B.Edge > 0 ? SUPPORT.Edge : 0);
  const cm = crit ? (u.c.cls === 'Assassin' ? 2.2 : 1.5) + (B.Edge > 0 ? 0.5 : 0) : 1,
    rm = raidBuffMul() * (u.c.el ? elMul(u.c.el, R.mon) : 1) * (u.ambush || 1),
    pierce =
      B.Pierce > 0 || u.c.cls === 'Mage' || u.c.cls === 'Necromancer' || (u.rw && u.rw.pierce);
  const hit = s => Math.max(1, u.atk * s * cm * rm * RAID.heroDmg - (pierce ? 0 : g.def));
  u.ambush = 0;
  fxLunge(u, g);
  if (u.rw) {
    for (let i = 0; i < u.rw.shots; i++) raidHurtGob(g, hit(u.rw.hit), u, crit ? 'crit' : '');
    R.fx.push({ k: 'arrow', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.18, n: u.rw.shots });
  } else if (u.beh === 'ranged' || u.beh === 'healer') {
    raidHurtGob(g, hit(1), u, crit ? 'crit' : '');
    if (u.c.cls === 'Mage')
      R.gobs.forEach(o => {
        if (o !== g && !o.dead && rdist(o, g) < 45) raidHurtGob(o, hit(0.4), u, '');
      });
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.22, col: RCOL[u.c.role] });
  } else {
    raidHurtGob(g, hit(1), u, crit ? 'crit' : '');
    R.fx.push({ k: 'slash', x: g.x, y: g.y, a: u.face, t: 0.2 });
  }
}
// Skills that spend mana.
// A damage dealer uses one of their own random skills (DPS_SKILLS). Returns true if used.
function raidDps(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const style = u.beh,
    reach = style === 'melee' ? 34 : RAID.shootRange;
  const ready = (u.c.dskills || [])
    .map(id => DPS_SKILLS[id] && { id, ...DPS_SKILLS[id] })
    .filter(k => k && (!only || k.id === only) && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  const em = (u.c.el ? elMul(u.c.el, R.mon) : 1) * raidBuffMul(),
    hit = (g, p) =>
      raidHurtGob(
        g,
        Math.max(1, u.atk * p * em * RAID.heroDmg - (R.buff.Pierce > 0 ? 0 : g.def)),
        u,
        'crit',
      );
  for (const k of ready) {
    if (k.type === 'cleave') {
      const near = aggro.filter(g => rdist(g, u) < k.range);
      if (near.length < (force ? 1 : 2)) continue;
      near.forEach(g => hit(g, k.pow));
      R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.3, col: '#ff6b5a' });
    } else if (k.type === 'volley') {
      const g = raidNearestGob(u, aggro, reach);
      if (!g || aggro.filter(o => rdist(o, g) < k.range).length < (force ? 1 : 3)) continue;
      aggro.filter(o => rdist(o, g) < k.range).forEach(o => hit(o, k.pow));
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.4, col: '#ff9a3c' });
    } else if (k.type === 'bleed') {
      const g = aggro
        .filter(
          o =>
            rdist(o, u) < reach &&
            (force || (!(o.dots || []).some(d => d.id === k.id) && o.hp > u.atk * 2)),
        )
        .sort((a, b) => b.hp - a.hp)[0];
      if (!g) continue;
      raidStrike(u, g);
      g.dots = (g.dots || []).concat({
        id: k.id,
        amt: u.atk * k.pow * em * RAID.heroDmg,
        left: k.dur,
        next: 1,
        from: u,
      });
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.4, col: '#b3122a' });
    } else if (k.type === 'vanish') {
      const hunters = aggro.filter(g => g.tgt === u);
      if (!force && hunters.length < 2 && u.hp / u.max > 0.5) continue;
      u.hid = k.dur;
      u.ambush = k.pow;
      hunters.forEach(g => {
        g.threat.delete(u);
        g.tgt = null;
      });
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.6 });
    } else if (k.type === 'step') {
      const g =
        aggro.find(o => o.tgt && o.tgt !== u && o.tgt.beh !== 'tank' && rdist(o, u) < 320) ||
        aggro.filter(o => rdist(o, u) < 260).sort((a, b) => rdist(b, u) - rdist(a, u))[0];
      if (!g || (!force && rdist(g, u) < 60)) continue;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      const tg = g.tgt || u,
        dx = g.x - tg.x,
        dy = g.y - tg.y,
        dd = Math.hypot(dx, dy) || 1;
      u.x = g.x + (dx / dd) * 18;
      u.y = g.y + (dy / dd) * 18;
      R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.4 });
      hit(g, k.pow);
    } else if (k.type === 'clone') {
      if (aggro.filter(g => rdist(g, u) < 150).length < (force ? 1 : 2)) continue;
      R.clones.push({
        clone: true,
        c: u.c,
        name: u.name + '’s shadow',
        beh: 'melee',
        x: u.x + 16,
        y: u.y + 6,
        hp: u.max * k.pow,
        max: u.max * k.pow,
        atk: u.atk * k.pow,
        def: u.def,
        life: k.dur,
        cd: 0,
        face: u.face,
        hitT: 0,
        dead: false,
      });
      aggro.forEach(g => {
        if (rdist(g, u) < 150 && Math.random() < 0.5)
          g.threat.set(R.clones[R.clones.length - 1], 30);
      });
      R.fx.push({ k: 'puff', x: u.x + 16, y: u.y + 6, t: 0.5 });
    } else continue;
    u.mp -= k.mp;
    u.hcd[k.id] = k.cd;
    u.scd = 1;
    u.tag = k.n;
    u.tagT = 1;
    R.casts = R.casts || {};
    R.casts[k.type] = (R.casts[k.type] || 0) + 1;
    return true;
  }
  return false;
}
// A mage casts the strongest ready spell from their elemental path that fits the fight.
function raidMage(u, aggro, only) {
  if (u.scd > 0) return false;
  const force = !!only;
  const el = u.c.el,
    em = (el ? elMul(el, R.mon) : 1) * raidBuffMul() * arcMul(u.c);
  const ready = magePath(u.c)
    .filter(sp => sp.known && (!only || sp.n === only) && (u.hcd[sp.n] || 0) <= 0 && u.mp >= sp.mp)
    .reverse();
  const hit = (g, p) => raidHurtGob(g, Math.max(1, u.atk * p * em * RAID.heroDmg), u, 'crit');
  const col = RELEM[el] || '#fff';
  for (const sp of ready) {
    const g = raidNearestGob(u, aggro, RAID.shootRange);
    if (!g) return false;
    const group = sp.range ? aggro.filter(o => rdist(o, g) < sp.range) : [g];
    if (!force && (sp.type === 'volley' || sp.type === 'slow') && sp.range > 40 && group.length < 2)
      continue;
    if (sp.type === 'dot') {
      if (!force && (g.dots || []).some(d => d.id === sp.n)) continue;
      hit(g, 1);
      g.dots = (g.dots || []).concat({
        id: sp.n,
        amt: u.atk * sp.pow * em * RAID.heroDmg,
        left: sp.dur,
        next: 1,
        from: u,
      });
    } else if (sp.type === 'volley' || sp.type === 'slow') {
      group.forEach(o => {
        hit(o, sp.pow);
        if (sp.type === 'slow') o.slow = Math.max(o.slow, sp.dur);
      });
    } else if (sp.type === 'chain') {
      const hitList = [g];
      let cur = g;
      for (let j = 0; j < sp.jumps; j++) {
        const nx = raidNearestGob(
          cur,
          aggro.filter(o => !hitList.includes(o)),
          90,
        );
        if (!nx) break;
        hitList.push(nx);
        R.fx.push({ k: 'bolt', x: cur.x, y: cur.y, x2: nx.x, y2: nx.y, t: 0.25, col });
        cur = nx;
      }
      hitList.forEach(o => hit(o, sp.pow));
    } else continue;
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: Math.max(20, sp.range || 20), t: 0.45, col });
    u.mp -= sp.mp;
    u.hcd[sp.n] = sp.cd;
    u.scd = 1;
    u.tag = sp.n;
    u.tagT = 1;
    R.casts = R.casts || {};
    R.casts['spell:' + sp.type] = (R.casts['spell:' + sp.type] || 0) + 1;
    return true;
  }
  return false;
}
// Enhancers and sabotagers use their own skill (SUPPORT in data.js) on the whole fight.
function raidSupport(u, aggro) {
  const k = u.c.skill;
  if (!k || !aggro.length) return false;
  if (u.c.role === 'enhancer') {
    if (k === 'Vigor')
      raidAlive().forEach(o => {
        o.sh = Math.max(o.sh || 0, Math.ceil(o.max * SUPPORT.Vigor));
        R.fx.push({ k: 'ring', x: o.x, y: o.y, r: 18, t: 0.6, col: '#9fc4ff' });
      });
    else R.buff[k] = SUPPORT.time;
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 120, t: 0.6, col: '#ffd34d' });
  } else {
    R.debuff[k] = SUPPORT.time;
    const g = raidNearestGob(u, aggro) || u;
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 140, t: 0.6, col: '#a77be0' });
  }
  u.tag = k;
  return true;
}
function raidSkill(u, aggro) {
  if (u.c.role === 'damage') return (u.c.cls === 'Mage' && raidMage(u, aggro)) || raidDps(u, aggro);
  if (u.beh === 'tank') {
    if (u.scd > 0 || u.mp < RAID.skill.tank.mp) return false;
    return raidWall(u) || raidTaunt(u, aggro);
  }
  if (u.c.role === 'enhancer' || u.c.role === 'sabotager') return raidSupportCast(u, aggro);
  return false;
}
// Tank: Shield Wall halves damage taken for a while. force: the player asked for it.
function raidWall(u, force) {
  if ((u.wcd || 0) > 0 || (!force && u.hp / u.max >= RAID.wallAt)) return false;
  u.wall = RAID.wallTime;
  u.wcd = RAID.wallCd;
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#9fc4ff' });
  u.tag = 'Shield Wall';
  u.tagT = 1.5;
  return true;
}
// Tank: pulls every monster nearby onto themselves.
function raidTaunt(u, aggro, force) {
  const R2 = RAID.skill.tank;
  if (u.scd > 0 || u.mp < R2.mp) return false;
  const near = aggro.filter(g => rdist(g, u) < RAID.tauntR);
  if (!near.length || (!force && !near.some(g => g.tgt !== u))) return false;
  near.forEach(g => {
    g.taunt = RAID.tauntTime;
    g.tgt = u;
    g.threat.set(u, (g.threat.get(u) || 0) + 50);
  });
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: RAID.tauntR, t: 0.6, col: '#ffb347' });
  u.tag = 'Taunt!';
  u.tagT = 1.2;
  u.mp -= R2.mp;
  u.scd = R2.cd;
  return true;
}
function raidSupportCast(u, aggro) {
  const R2 = RAID.skill.ranged;
  if (u.scd > 0 || u.mp < R2.mp || !raidSupport(u, aggro)) return false;
  u.tagT = 1;
  u.mp -= R2.mp;
  u.scd = SUPPORT.every;
  return true;
}
function raidHealUnit(u, t, amt, quiet) {
  if (t.dead) return;
  t.hp = Math.min(t.max, t.hp + amt);
  if (!quiet) {
    R.fx.push({ k: 'heal', x: t.x, y: t.y, t: 0.6 });
    R.fx.push({ k: 'beam', x: u.x, y: u.y, x2: t.x, y2: t.y, t: 0.25 });
  }
  R.txt.push({ x: t.x, y: t.y - 18, s: '+' + Math.round(amt), col: '#7dffa8', t: 0.9 });
  R.healed = (R.healed || 0) + amt;
  raidAggro().forEach(g => g.threat.set(u, (g.threat.get(u) || 0) + amt * RAID.healThreat));
}
const healReach = k => k.range || RAID.healRange;
// Chooses and uses one of this healer's own spells. Returns true if a spell was used.
function raidHeal(u, alive, aggro, only) {
  // A spell the player picks only waits for the short pause between spells, not for attacks.
  if (only ? (u.hgcd || 0) > 0 : u.cd > 0) return false;
  const base = RAID.healBase + u.atk * RAID.healAtk,
    pct = o => o.hp / o.max,
    // Each spell reaches its own distance (HEAL_SKILLS range).
    inReach = k => alive.filter(o => rdist(o, u) < healReach(k)).sort((a, b) => pct(a) - pct(b)),
    lowIn = k => k && inReach(k)[0],
    safe = !aggro.some(g => rdist(g, u) < RAID.kiteAt * 1.6),
    tank = alive.find(o => o.beh === 'tank');
  const ready = (u.c.heals || ['mend'])
    .map(id => HEAL_SKILLS[id] && { id, ...HEAL_SKILLS[id] })
    .filter(k => k && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  const of = t => ready.find(k => k.type === t),
    ins = of('instant'),
    cst = of('cast'),
    hot = of('hot'),
    grp = of('group'),
    li = lowIn(ins),
    lc = lowIn(cst);
  let k = null,
    tgt = null;
  if (grp && inReach(grp).filter(o => pct(o) < 0.75).length >= 3) k = grp;
  else if (li && pct(li) < 0.35) [k, tgt] = [ins, li];
  else if (lc && pct(lc) < 0.6 && safe) [k, tgt] = [cst, lc];
  else if (hot) {
    const t = [tank]
      .concat(inReach(hot))
      .find(
        o =>
          o &&
          !o.dead &&
          pct(o) < 0.9 &&
          !(o.hots || []).some(x => x.id === hot.id) &&
          rdist(o, u) < healReach(hot),
      );
    if (t) [k, tgt] = [hot, t];
  }
  if (!k && li && pct(li) < 0.8) [k, tgt] = [ins, li];
  if (!k && lc && pct(lc) < 0.5 && safe) [k, tgt] = [cst, lc];
  // The player picked the spell: it goes to whoever in its reach is most hurt.
  if (only) {
    k = ready.find(x => x.id === only);
    tgt = lowIn(k);
    if (!k || (!tgt && k.type !== 'group')) return false;
  }
  if (!k) return false;
  u.mp -= k.mp;
  u.hcd[k.id] = k.cd;
  u.cd = 0.5;
  u.hgcd = 0.5;
  u.tag = k.n;
  u.tagT = 1.2;
  R.casts = R.casts || {};
  R.casts[k.type] = (R.casts[k.type] || 0) + 1;
  if (k.type === 'instant') raidHealUnit(u, tgt, base * k.pow);
  else if (k.type === 'cast') {
    u.cast = { tgt, amt: base * k.pow, left: k.cast, n: k.n, full: k.cast };
    u.tag = 'Casting ' + k.n;
    u.tagT = k.cast;
  } else if (k.type === 'hot') {
    tgt.hots = (tgt.hots || []).concat({
      id: k.id,
      amt: base * k.pow,
      left: k.dur,
      next: 1,
      from: u,
    });
    R.fx.push({ k: 'ring', x: tgt.x, y: tgt.y, r: 22, t: 0.5, col: '#7dffa8' });
  } else if (k.type === 'group') {
    alive.forEach(o => {
      if (rdist(o, u) < k.range) raidHealUnit(u, o, base * k.pow, true);
    });
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.7, col: '#7dffa8' });
  }
  return true;
}
// ---------- player control ----------
// A healer's long heal: keeps casting, or is interrupted by a monster in reach.
function raidCastTick(u, nd, dt) {
  if (!u.cast) return false;
  if (nd < RAID.kiteAt || u.cast.tgt.dead) {
    u.tag = 'Interrupted';
    u.tagT = 1;
    u.cast = null;
    return false;
  }
  u.cast.left -= dt;
  u.state = 'cast';
  if (u.cast.left <= 0) {
    raidHealUnit(u, u.cast.tgt, u.cast.amt);
    u.cast = null;
  }
  return true;
}
// Carries out a player's order. Returns false when the champion should act on their own.
function raidOrder(u, aggro, alive, fighting, dt) {
  const o = u.order,
    reach = u.beh === 'tank' || u.beh === 'melee' ? 26 : RAID.shootRange;
  if (o.k === 'attack') {
    if (o.g.dead) {
      u.order = null;
      return false;
    }
    u.cast = null;
    if (!u.manual && fighting) raidSkill(u, aggro);
    if (rdist(u, o.g) > reach * 0.9) raidMoveTo(u, o.g.x, o.g.y, u.spd, dt);
    else if (u.cd <= 0) {
      raidStrike(u, o.g);
      u.cd = RAID.atkCd[u.beh];
    }
    u.state = 'attack';
    return true;
  }
  if (o.k === 'move') {
    u.cast = null;
    if (raidMoveTo(u, o.x, o.y, u.spd * 1.05, dt)) {
      o.k = 'hold';
      o.idle = 0;
    }
    u.state = 'move';
    return true;
  }
  // Hold: fight from this spot without chasing; let go once the area is quiet for a while.
  o.idle = fighting ? 0 : (o.idle || 0) + dt;
  // While exploring, a champion holds where you put them until the party moves on.
  if (o.idle > 3 && !(R.ex && !R.auto)) {
    u.order = null;
    return false;
  }
  if (rdist(u, o) > 12) raidMoveTo(u, o.x, o.y, u.spd, dt);
  u.state = 'holdpos';
  if (!fighting) return true;
  const near = raidNearestGob(u, aggro),
    nd = near ? rdist(u, near) : Infinity;
  if (raidCastTick(u, nd, dt)) return true;
  if (!u.manual) raidSkill(u, aggro);
  if (u.beh === 'healer' && !u.manual && raidHeal(u, alive, aggro)) return true;
  if (u.cd <= 0 && near && nd <= reach) {
    raidStrike(u, near);
    u.cd = RAID.atkCd[u.beh];
  }
  return true;
}
// Uses the consumable in bag slot i. Returns '' or why it could not be used.
function raidUseItem(u, i) {
  const it = u.c.inv[i],
    k = it && CONSUMABLE[it.k];
  if (!k || u.dead || R.over) return '';
  if (u.bagCd > 0) return `${u.name} needs a moment`;
  if (k.heal && u.hp >= u.max) return `${u.name} is at full health`;
  if (k.mana && u.mp >= u.mmax) return `${u.name}’s mana is full`;
  if (k.bomb) {
    const g = raidNearestGob(
      u,
      R.gobs.filter(o => !o.dead),
      RAID.shootRange,
    );
    if (!g) return 'No monster in range';
    R.gobs
      .filter(o => !o.dead && rdist(o, g) < k.range)
      .forEach(o => raidHurtGob(o, u.atk * k.bomb * RAID.heroDmg, u, 'crit'));
    R.fx.push({ k: 'bolt', x: u.x, y: u.y, x2: g.x, y2: g.y, t: 0.25, col: '#ff7b22' });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.5, col: '#ff7b22' });
  }
  if (k.heal) {
    const a = Math.round(u.max * k.heal);
    u.hp = Math.min(u.max, u.hp + a);
    R.txt.push({ x: u.x, y: u.y - 18, s: '+' + a, col: '#7dffa8', t: 0.9 });
    R.fx.push({ k: 'heal', x: u.x, y: u.y, t: 0.6 });
  }
  if (k.mana) u.mp = Math.min(u.mmax, u.mp + k.mana);
  if (k.ward) {
    u.wall = Math.max(u.wall || 0, k.ward);
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#c9b48a' });
  }
  R.used[it.k] = (R.used[it.k] || 0) + 1;
  it.q--;
  if (it.q <= 0) u.c.inv[i] = null;
  u.bagCd = BAG.cd;
  u.tag = k.n;
  u.tagT = 1.2;
  return '';
}
// Where a damage skill reaches (r, around the champion) and the area it hits (area, around
// its target), for the ring shown on the ground.
function raidDpsRing(u, k) {
  const reach = u.beh === 'melee' ? 34 : RAID.shootRange,
    col = '#ff8a5a';
  if (k.type === 'cleave') return { r: k.range, col };
  if (k.type === 'volley') return { r: reach, area: k.range, col };
  if (k.type === 'bleed') return { r: reach, col };
  if (k.type === 'step') return { r: 320, col: '#b69cff' };
  if (k.type === 'clone') return { r: 150, col: '#b69cff' };
  return null;
}
// The ring shown under a selected champion when no ability is being previewed.
function raidBaseRing(u) {
  if (u.beh === 'healer') {
    const r = Math.max(...(u.c.heals || ['mend']).map(id => healReach(HEAL_SKILLS[id] || {})));
    return { r, col: '#7dffa8', heal: 1 };
  }
  if (u.beh === 'ranged') return { r: RAID.shootRange, col: '#ffe9a8' };
  return null;
}
function raidItemRing(u, i) {
  const it = u.c.inv[i],
    k = it && CONSUMABLE[it.k];
  return k && k.bomb ? { r: RAID.shootRange, area: k.range, col: '#ff7b22' } : null;
}
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
// Range rings on the ground under the selected champion. A pressed-and-held (or hovered)
// ability shows its own reach brightly, plus the area it would hit around its target.
function raidDrawRings(x) {
  const u = R.sel;
  if (!u || u.dead || R.over) return;
  const pv = R.pv && R.pv.u === u ? R.pv.ring : null,
    g = pv || raidBaseRing(u);
  if (!g || !g.r) return;
  x.fillStyle = rgba(g.col, pv ? 0.12 : 0.05);
  x.strokeStyle = rgba(g.col, pv ? 0.9 : 0.35);
  x.lineWidth = pv ? 2.5 : 1.5;
  x.setLineDash(pv ? [] : [8, 6]);
  x.beginPath();
  x.arc(u.x, u.y, g.r, 0, 7);
  x.fill();
  x.stroke();
  x.setLineDash([]);
  if (pv && pv.area) {
    const t = raidNearestGob(
      u,
      R.gobs.filter(o => !o.dead),
      g.r,
    );
    if (t) {
      x.strokeStyle = rgba(g.col, 0.9);
      x.fillStyle = rgba(g.col, 0.18);
      x.setLineDash([5, 4]);
      x.beginPath();
      x.arc(t.x, t.y, pv.area, 0, 7);
      x.fill();
      x.stroke();
      x.setLineDash([]);
    }
  }
}
// Every ability this champion can cast by hand. wait(): seconds until it can be used.
function raidAbilities(u) {
  const c = u.c,
    out = [];
  if (c.role === 'healer')
    (c.heals || ['mend']).forEach(id => {
      const k = HEAL_SKILLS[id];
      if (k)
        out.push({
          id: 'h:' + id,
          e: '💚',
          n: k.n,
          d: k.d,
          mp: k.mp,
          cd: k.cd,
          ring: { r: healReach(k), col: '#7dffa8', heal: 1 },
          wait: () => Math.max(u.hcd[id] || 0, u.hgcd || 0),
        });
    });
  if (c.role === 'damage')
    magePath(c)
      .filter(sp => sp.known)
      .forEach(sp =>
        out.push({
          id: 'm:' + sp.n,
          e: (ELS[c.el] && ELS[c.el].e) || '✨',
          n: sp.n,
          d: sp.d,
          mp: sp.mp,
          cd: sp.cd,
          ring: {
            r: RAID.shootRange,
            area: sp.type === 'chain' ? 90 : sp.range,
            col: RELEM[c.el] || '#ffffff',
          },
          wait: () => Math.max(u.hcd[sp.n] || 0, u.scd),
        }),
      );
  if (c.role === 'damage')
    (c.dskills || []).forEach(id => {
      const k = DPS_SKILLS[id];
      if (k)
        out.push({
          id: 'd:' + id,
          e: '⚔️',
          n: k.n,
          d: k.d,
          mp: k.mp,
          cd: k.cd,
          ring: raidDpsRing(u, k),
          wait: () => Math.max(u.hcd[id] || 0, u.scd),
        });
    });
  if (c.role === 'tank')
    out.push(
      {
        id: 't:taunt',
        e: '📣',
        n: 'Taunt',
        d: 'Pulls every monster nearby onto this tank.',
        ring: { r: RAID.tauntR, col: '#ffb347' },
        mp: RAID.skill.tank.mp,
        cd: RAID.skill.tank.cd,
        wait: () => Math.max(0, u.scd),
      },
      {
        id: 'w:wall',
        e: '🛡️',
        n: 'Shield Wall',
        d: 'Halves damage taken for a few seconds.',
        mp: 0,
        cd: RAID.wallCd,
        wait: () => u.wcd || 0,
      },
    );
  if ((c.role === 'enhancer' || c.role === 'sabotager') && c.skill)
    out.push({
      id: 's:' + c.skill,
      e: c.role === 'enhancer' ? '✨' : '🌀',
      n: c.skill,
      d: DESC[c.skill],
      mp: RAID.skill.ranged.mp,
      cd: SUPPORT.every,
      wait: () => Math.max(0, u.scd),
    });
  return out;
}
// Casts an ability the player tapped. Returns '' or why it could not be cast.
function raidCast(u, id) {
  const a = raidAbilities(u).find(x => x.id === id);
  if (!a || u.dead || R.over) return '';
  if (u.cast) return `${u.name} is already casting`;
  if (a.wait() > 0.05) return `${a.n} is not ready yet`;
  if (u.mp < a.mp) return 'Not enough mana';
  const aggro = raidAggro(),
    k = id.slice(2),
    ok = {
      h: () => raidHeal(u, raidAlive(), aggro, k),
      m: () => raidMage(u, aggro, k),
      d: () => raidDps(u, aggro, k),
      w: () => raidWall(u, true),
      t: () => raidTaunt(u, aggro, true),
      s: () => raidSupportCast(u, aggro),
    }[id[0]]();
  return ok ? '' : id[0] === 'h' ? 'No ally in range' : 'No monster in range';
}
function raidSelect(u) {
  R.sel = u;
  raidHud();
}
// A tap on the battlefield: select a champion, or order the selected one to move or attack.
function raidTap(x, y) {
  if (!R || R.over) return;
  const p = { x, y },
    u = raidAlive().sort((a, b) => rdist(a, p) - rdist(b, p))[0];
  if (u && rdist(u, p) < 26) return raidSelect(R.sel === u ? null : u);
  const s = R.sel;
  if (R.ex && (!s || s.dead)) {
    if (!R.lead || R.lead.dead) R.lead = delveLeadPick();
    return delveTap(x, y);
  }
  if (!s || s.dead) return raidToast('Tap a champion to command them');
  const g = raidNearestGob(
    p,
    R.gobs.filter(o => !o.dead && delveShown(o)),
    24,
  );
  s.retreat = false;
  s.cast = null;
  if (g) {
    s.order = { k: 'attack', g };
    s.tag = 'Attacking';
  } else {
    const to = dSnap(x, y, true);
    if (!to) return raidToast('There is no way there');
    s.order = { k: 'move', x: to.x, y: to.y };
    s.tag = 'Moving';
    R.fx.push({ k: 'ring', x, y, r: 14, t: 0.5, col: '#ffe9a8' });
  }
  s.tagT = 0.8;
}
// The selected champion's panel: Abilities and Bag tabs.
function raidSelHud() {
  const box = document.getElementById('rsel'),
    u = R && R.sel;
  if (!box) return;
  if (!u || u.dead || R.over) {
    if (u && u.dead) R.sel = null;
    box.hidden = true;
    box.dataset.sig = '';
    return;
  }
  box.hidden = false;
  const ab = raidAbilities(u),
    inv = u.c.inv,
    nItems = inv.filter(isCon).reduce((a, it) => a + it.q, 0),
    sig = [
      u.name,
      R.tab,
      u.manual,
      !!u.order,
      u.stance,
      R.lead === u,
      ab.map(a => a.id).join(),
      inv.map(it => (it ? it.k + (it.q || '') : '')).join(),
    ].join('|');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    const list =
      R.tab === 'skills'
        ? ab.length
          ? ab
              .map(
                a =>
                  `<button class="rab" data-ra="${a.id}" title="${a.d || ''}"><span>${a.e}</span><b>${a.n}</b><em></em><i class="rcd"></i></button>`,
              )
              .join('')
          : `<p class="rhint">${u.name} has no abilities to cast.</p>`
        : inv.some(Boolean)
          ? inv
              .map((it, i) =>
                !it
                  ? ''
                  : isCon(it)
                    ? `<button class="rab" data-rb="${i}" title="${CONSUMABLE[it.k].d}"><span>${itemIcon(it)}</span><b>${itemName(it)}</b><em>×${it.q}</em></button>`
                    : `<button class="rab gear" disabled title="Gear is changed in the Units screen"><span>${itemIcon(it)}</span><b>${itemName(it)}</b><em>+${it.p}</em></button>`,
              )
              .join('')
          : `<p class="rhint">Bag is empty. Pack potions in the Units screen before a run.</p>`;
    box.innerHTML = `<div class="rsh"><span class="rpi" style="background:${RCOL[u.c.role]}">${RI[u.c.role]}</span><div class="rsn"><b>${u.name}</b><small></small></div><button class="rtg ${u.manual ? '' : 'on'}" data-rx="auto" title="On auto, ${u.name} uses abilities and potions without you">${u.manual ? '🎮 Manual' : '🤖 Auto'}</button><button data-rx="close" aria-label="Deselect">✕</button></div>${
      R.ex && !R.auto
        ? `<div class="rst"><button class="rtg ${u.stance === 'engage' ? 'on' : ''}" data-rx="stance" title="Hold: stay in formation and strike only what comes close. Engage: go after monsters on their own.">${u.stance === 'engage' ? '⚔️ Engage' : '🛡️ Hold'}</button>${R.lead === u ? '<span class="rld">👣 Leading the party</span>' : '<button class="rtg" data-rx="lead" title="The party follows whoever leads">👣 Lead the party</button>'}</div>`
        : ''
    }<div class="rtabs"><button data-rt="skills" class="${R.tab === 'skills' ? 'on' : ''}">Abilities</button><button data-rt="bag" class="${R.tab === 'bag' ? 'on' : ''}">Bag${nItems ? ' (' + nItems + ')' : ''}</button></div><div class="rlist">${list}</div>${u.order ? `<button class="rfree" data-rx="free">${R.ex && !R.auto ? 'Back to the party' : 'Stop holding: move on their own'}</button>` : `<p class="rhint">Tap the ground to move ${u.name} there, or a monster to attack it.${R.ex && !R.auto ? ' Tap ✕ to lead the whole party again.' : ''}</p>`}`;
  }
  box.querySelector('.rsn small').textContent =
    `❤️ ${Math.ceil(u.hp)}/${u.max} · 🔷 ${Math.floor(u.mp)}/${u.mmax}`;
  if (R.tab === 'skills')
    ab.forEach(a => {
      const b = box.querySelector(`[data-ra="${a.id}"]`);
      if (!b) return;
      const w = a.wait();
      b.classList.toggle('off', w > 0.05 || u.mp < a.mp || !!u.cast);
      b.querySelector('.rcd').style.height = (w > 0.05 ? Math.min(100, (100 * w) / a.cd) : 0) + '%';
      b.querySelector('em').textContent =
        w > 0.05 ? w.toFixed(1) + 's' : a.mp ? a.mp + ' mana' : 'free';
    });
}
function raidStep(dt) {
  if (!R || R.over) return;
  R.t += dt;
  for (const k in R.buff) R.buff[k] = Math.max(0, R.buff[k] - dt);
  for (const k in R.debuff) R.debuff[k] = Math.max(0, R.debuff[k] - dt);
  R.msgT = Math.max(0, R.msgT - dt);
  const alive = raidAlive(),
    aggro = raidAggro(),
    fighting = aggro.length > 0,
    tank = alive.find(u => u.beh === 'tank'),
    healers = alive.filter(u => u.beh === 'healer'),
    next = R.map.camps.find(k => !k.freed && !k.side);
  if (!alive.length) return raidFinish(R.won);
  if (R.ex) delveStep(dt);
  // Party anchor: the tank leads; the rest follow at role-based distances.
  const lead = tank || alive[0];
  const goal = R.mode === 'defense' ? R.map.hold : next || R.map.camps[R.map.camps.length - 1];
  // Enemy centre, used to decide what "behind the tank" means.
  const ec = fighting
    ? {
        x: aggro.reduce((a, g) => a + g.x, 0) / aggro.length,
        y: aggro.reduce((a, g) => a + g.y, 0) / aggro.length,
      }
    : goal;
  const away = (() => {
    const dx = lead.x - ec.x,
      dy = lead.y - ec.y,
      d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  })();
  alive.forEach((u, idx) => {
    u.cd -= dt / (R.buff.Haste > 0 ? SUPPORT.Haste : 1);
    u.scd -= dt;
    u.hitT = Math.max(0, u.hitT - dt);
    if (u.tagT) u.tagT = Math.max(0, u.tagT - dt);
    if (!u.tagT) u.tag = '';
    u.mp = Math.min(u.mmax, u.mp + RAID.manaRegen[u.beh] * dt);
    u.hid = Math.max(0, (u.hid || 0) - dt);
    u.wall = Math.max(0, (u.wall || 0) - dt);
    u.wcd = Math.max(0, (u.wcd || 0) - dt);
    for (const id in u.hcd) u.hcd[id] -= dt;
    (u.hots || []).forEach(h => {
      h.left -= dt;
      h.next -= dt;
      if (h.next <= 0) {
        h.next += 1;
        raidHealUnit(h.from, u, h.amt, true);
      }
    });
    u.hots = (u.hots || []).filter(h => h.left > 0);
    if (!fighting) u.hp = Math.min(u.max, u.hp + u.max * R.regen * dt);
    u.bagCd = Math.max(0, u.bagCd - dt);
    u.hgcd = Math.max(0, (u.hgcd || 0) - dt);
    // On auto, champions drink a potion from their own bag when close to falling.
    if (fighting && !u.manual && u.hp / u.max < BAG.autoAt && u.bagCd <= 0) {
      const i = u.c.inv.findIndex(it => it && CONSUMABLE[it.k] && CONSUMABLE[it.k].heal);
      if (i >= 0) raidUseItem(u, i);
    }
    if (u.order && raidOrder(u, aggro, alive, fighting, dt)) return;
    // Exploring: the party goes only where you send it (js/delve.js).
    if (R.ex && !R.auto && delveUnit(u, aggro, alive, fighting, dt)) return;
    const side = ((idx % 3) - 1) * 34;
    const near = raidNearestGob(u, aggro);
    const nd = near ? rdist(u, near) : Infinity;
    if (!fighting) {
      // March in formation toward the next camp.
      if (u === lead) {
        const d = rdist(u, goal);
        if (d > 40) raidMoveTo(u, goal.x, goal.y, u.spd * 0.9, dt);
      } else {
        const back = u.beh === 'melee' ? 40 : u.beh === 'tank' ? 20 : 80;
        raidMoveTo(
          u,
          lead.x + away.x * back - away.y * side,
          lead.y + away.y * back + away.x * side,
          u.spd,
          dt,
        );
      }
      u.state = 'march';
      return;
    }
    if (!u.manual) raidSkill(u, aggro);
    if (u.beh === 'tank') {
      // Peel: go for goblins chasing anyone else first.
      const peel = aggro
        .filter(g => g.tgt && g.tgt !== u && !g.tgt.dead)
        .sort((a, b) => rdist(a, a.tgt) - rdist(b, b.tgt))[0];
      const t = peel || near;
      u.state = peel ? 'peel' : 'hold';
      if (rdist(u, t) > 26) raidMoveTo(u, t.x, t.y, u.spd, dt);
      else if (u.cd <= 0) {
        raidStrike(u, t);
        u.cd = RAID.atkCd.tank;
      }
    } else if (u.beh === 'melee') {
      if (u.retreat && (u.hp / u.max >= RAID.returnAt || !healers.length)) u.retreat = false;
      if (!u.retreat && u.hp / u.max < RAID.retreatAt && healers.length) {
        u.retreat = true;
        u.tag = 'Falling back';
        u.tagT = 1.5;
      }
      if (u.retreat) {
        const h = healers[0];
        raidMoveTo(u, h.x + away.x * 20 + side * 0.3, h.y + away.y * 20, u.spd * 1.1, dt);
        u.state = 'retreat';
        return;
      }
      const t =
        (tank && aggro.filter(g => g.tgt === tank).sort((a, b) => rdist(a, u) - rdist(b, u))[0]) ||
        near;
      u.state = 'fight';
      if (rdist(u, t) > 24) raidMoveTo(u, t.x, t.y, u.spd, dt);
      else if (u.cd <= 0) {
        raidStrike(u, t);
        u.cd = RAID.atkCd.melee;
      }
    } else {
      // Ranged and healers stay back and kite anything that gets into melee range.
      if (raidCastTick(u, nd, dt)) return;
      const want = u.beh === 'healer' ? RAID.healerBack : RAID.rangedBack;
      if (nd < RAID.kiteAt) {
        const dx = u.x - near.x,
          dy = u.y - near.y,
          d = Math.hypot(dx, dy) || 1;
        raidMoveTo(
          u,
          u.x + (dx / d) * 60 + away.x * 30,
          u.y + (dy / d) * 60 + away.y * 30,
          u.spd * 1.15,
          dt,
        );
        u.state = 'kite';
        u.kites = (u.kites || 0) + dt;
      } else {
        const px = lead.x + away.x * want - away.y * side,
          py = lead.y + away.y * want + away.x * side;
        if (rdist(u, { x: px, y: py }) > 12) raidMoveTo(u, px, py, u.spd, dt);
        u.state = 'back';
      }
      if (u.beh === 'healer') {
        if (!(!u.manual && raidHeal(u, alive, aggro)) && u.cd <= 0 && nd < RAID.shootRange) {
          raidStrike(u, near);
          u.cd = RAID.atkCd.ranged;
        }
      } else if (u.cd <= 0) {
        const t =
          (tank && aggro.filter(g => g.tgt === tank && rdist(g, u) < RAID.shootRange)[0]) ||
          raidNearestGob(u, aggro, RAID.shootRange);
        if (t) {
          raidStrike(u, t);
          u.cd = RAID.atkCd.ranged;
        } else if (near) raidMoveTo(u, near.x, near.y, u.spd, dt);
      }
    }
  });
  // Wake camps the party walks into.
  R.gobs.forEach(g => {
    if (
      !g.dead &&
      !g.aggro &&
      R.t >= g.spawnAt &&
      alive.some(u => rdist(u, g) < RAID.aggroR && dClear(u, g))
    )
      raidWake(g.camp);
  });
  // Shadow clones fight the nearest goblin until they fade.
  R.clones.forEach(k => {
    if (k.dead) return;
    k.life -= dt;
    k.cd -= dt;
    k.hitT = Math.max(0, k.hitT - dt);
    if (k.life <= 0) {
      k.dead = true;
      R.fx.push({ k: 'puff', x: k.x, y: k.y, t: 0.5 });
      return;
    }
    const g = raidNearestGob(k, aggro);
    if (!g) return;
    if (rdist(k, g) > 24) raidMoveTo(k, g.x, g.y, 110, dt);
    else if (k.cd <= 0) {
      raidHurtGob(g, Math.max(1, k.atk * RAID.heroDmg - g.def), k, '');
      R.fx.push({ k: 'slash', x: g.x, y: g.y, a: k.face, t: 0.2 });
      k.cd = RAID.atkCd.melee;
    }
  });
  R.clones = R.clones.filter(k => !k.dead);
  // In a dungeon break, the next wave comes early once the field is clear.
  if (R.mode === 'defense' && !R.gobs.some(g => !g.dead && R.t >= g.spawnAt)) {
    const nx = R.gobs.filter(g => !g.dead).reduce((a, g) => Math.min(a, g.spawnAt), Infinity);
    if (nx < Infinity) R.gobs.forEach(g => g.spawnAt === nx && (g.spawnAt = R.t));
  }
  // Goblins.
  R.gobs.forEach(g => {
    if (g.dead || R.t < g.spawnAt) return;
    g.hitT = Math.max(0, g.hitT - dt);
    g.cd -= dt;
    g.slow = Math.max(0, g.slow - dt);
    g.weak = Math.max(0, g.weak - dt);
    g.wob += dt * 6;
    if (g.dots && g.dots.length) {
      g.dots.forEach(d => {
        d.left -= dt;
        d.next -= dt;
        if (d.next <= 0 && !g.dead) {
          d.next += 1;
          raidHurtGob(g, d.amt, d.from, 'bleed');
        }
      });
      g.dots = g.dots.filter(d => d.left > 0);
    }
    if (!g.aggro) {
      // Invaders march on the town gate until someone stops them.
      if (R.mode === 'defense') {
        const gt = R.map.gate,
          tx = gt.x + ((g.wob * 7) % 80) - 40;
        if (raidMoveTo(g, tx, gt.y + 30, g.spd * BREAK.march * (g.slow > 0 ? 0.55 : 1), dt))
          raidBreach(g);
      }
      return;
    }
    if (R.mode === 'defense' && g.y > R.map.gate.y + 20) return raidBreach(g);
    g.taunt = Math.max(0, g.taunt - dt);
    if (g.taunt > 0 && g.tgt && !g.tgt.dead) {
      // stay on the taunting tank
    } else {
      let best = null,
        bv = -1;
      g.threat.forEach((v, u) => {
        if (!u.dead && !(u.hid > 0) && v > bv) {
          bv = v;
          best = u;
        }
      });
      g.tgt =
        best ||
        raidNearestGob(g, alive.filter(u => !(u.hid > 0)).concat(R.clones.filter(k => !k.dead)));
      if (g.tgt && !g.threat.size) g.threat.set(g.tgt, 1);
    }
    const t = g.tgt;
    if (!t || t.dead) return;
    const d = rdist(g, t);
    const DB = R.debuff,
      slow = g.slow > 0 || DB.Slow > 0 ? SUPPORT.Slow : 1;
    // Melee monsters close in; archers and casters attack from their range.
    if (d > (g.rng || 22)) raidMoveTo(g, t.x, t.y, g.spd * slow, dt);
    else if (g.cd <= 0) {
      const K = kindOf(g);
      if (g.rng)
        R.fx.push(
          K.shot === 'bolt'
            ? { k: 'bolt', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.22, col: K.sc || '#b07cff' }
            : { k: 'arrow', x: g.x, y: g.y, x2: t.x, y2: t.y, t: 0.18, n: 1 },
        );
      else fxLunge(g, t);
      raidHurtUnit(
        t,
        g.atk *
          (g.weak > 0 || DB.Hex > 0 ? SUPPORT.Hex : 1) *
          (!(DB.Silence > 0) && Math.random() < 0.2 ? 2 : 1),
        g,
      );
      g.cd = ((g.mcd || R.mcd) * (g.boss ? 1.3 : 1)) / slow;
      if (!g.rng) R.fx.push({ k: 'claw', x: t.x, y: t.y, t: 0.15 });
    }
  });
  // Keep bodies from stacking.
  const marching = R.ex && !R.auto && (R.dest || !fighting);
  const bodies = alive.concat(
    R.clones,
    R.gobs.filter(g => !g.dead && g.aggro),
  );
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i],
        b = bodies[j],
        dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy),
        m = (a.boss || b.boss ? 26 : 18) - d;
      // On the march, champions slip past each other in narrow corridors.
      if (marching && a.c && b.c) continue;
      if (m > 0 && d > 0.01) {
        const px = (dx / d) * m * 0.5,
          py = (dy / d) * m * 0.5;
        // Never into a wall.
        if (dWalk(a.x - px, a.y - py, !!a.c)) {
          a.x -= px;
          a.y -= py;
        }
        if (dWalk(b.x + px, b.y + py, !!b.c)) {
          b.x += px;
          b.y += py;
        }
      }
    }
  bodies.forEach(o => {
    o.x = rclamp(o.x, 20, R.map.w - 20);
    o.y = rclamp(o.y, 20, R.map.h - 20);
  });
  R.fx.forEach(f => (f.t -= dt));
  R.fx = R.fx.filter(f => f.t > 0);
  R.txt.forEach(f => {
    f.t -= dt;
    f.y -= 22 * dt;
  });
  R.txt = R.txt.filter(f => f.t > 0).slice(-60);
  R.map.camps.forEach(k => (k.cheer = Math.max(0, k.cheer - dt)));
  // End conditions.
  const dead = R.units.filter(u => u.dead).length;
  if (R.mode === 'defense') {
    if (R.gobs.every(g => g.dead)) {
      R.endT += dt;
      if (R.endT > 1.5) raidFinish(true);
    } else if (!alive.length) raidFinish(false);
    return;
  }
  // Won once every room on the way is cleared; side rooms are up to you.
  if (!R.won && R.map.camps.every(k => k.freed || k.side)) {
    R.won = true;
    if (R.ex && !R.auto && !delveDone())
      raidToast('Level cleared! Explore what is left, or tap Leave.');
  }
  if (R.won && (!R.ex || R.auto || delveDone())) {
    R.endT += dt;
    if (R.endT > 1.5) raidFinish(true);
  } else if (dead >= RAID.loseDead || !alive.length) raidFinish(R.won);
}

// ---------- results ----------
function raidFinish(win, retreat) {
  if (!R || R.over) return;
  R.over = true;
  R.retreated = !!retreat;
  if (R.mode === 'defense') return defenseFinish(retreat);
  return dungeonFinish(win, retreat);
}
function raidUsedLine() {
  const k = Object.keys(R.used);
  return k.length
    ? 'Items used: ' + k.map(i => CONSUMABLE[i].e + '×' + R.used[i]).join(' ') + '.'
    : '';
}
// Consumables found on the way, into the stash.
function raidLoot(n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    const it = newConsumable();
    stashAdd(it);
    got.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
  }
  return `Found: ${got.join(', ')} (in your stash).`;
}
// The same rewards and consequences as the old turn-based dungeon fight.
function dungeonFinish(win, retreat) {
  const L = R.LS,
    town = R.mode === 'raid',
    f = (win ? 1 : 0.25) * (L % 5 === 0 ? 1.5 : 1) * (town ? RAID.lootWin : 1),
    w = 1 + 0.1 * S.b.workshop;
  const g = {
    wood: Math.round((10 + 3 * L) * f * w),
    stone: Math.round((4 + 2 * L) * f * w),
    gold: Math.round((10 + 4 * L) * f * w),
  };
  for (const r in g) S.res[r] += g[r];
  S.seen = S.seen || {};
  S.seen[L] = 1;
  const team = R.units.map(u => ({ ...u.c, hp: u.dead ? 0 : u.hp }));
  let fc = '',
    up = '';
  let loot = [];
  if (win) {
    S.gear++;
    S.pop += 2;
    for (let i = 0; i < (town ? RAID.drops : 1); i++) loot = loot.concat(drop(L));
    if (town) S.liberated = (S.liberated || 0) + 1;
    fc = claimRelic(L);
    up = climbFloor(team, L);
    if (L === S.unlocked) {
      S.clearedAt = Date.now();
      if (L < 100) S.unlocked++;
    }
  }
  const rm = runResult(win, team, L);
  busy = false;
  S.last = win ? 'win' : 'loss';
  save();
  sfx(win ? 'win' : 'lose');
  R.result = [
    win && town
      ? `Level ${L} cleared: the town is free! All ${R.gobs.length} goblins were driven out. The champions return with 🪵${g.wood} 🪨${g.stone} 🪙${g.gold} and ${RAID.drops} pieces of gear.`
      : win
        ? `Level ${L} cleared! The champions return with 🪵${g.wood} 🪨${g.stone} 🪙${g.gold} and a new piece of gear.`
        : `${retreat ? 'The party retreated' : 'The party was beaten back'} after defeating ${R.killed} of ${R.gobs.length} ${R.mon.toLowerCase()}. They bring home a quarter of the loot: 🪵${g.wood} 🪨${g.stone} 🪙${g.gold}.`,
    loot.length
      ? 'Gear found: ' + loot.map(it => itemIcon(it) + ' ' + gradeName(it)).join(', ') + '.'
      : '',
    up,
    fc,
    raidUsedLine(),
    delveLootLine(),
    win && Math.random() < BAG.drop ? raidLoot(1) : '',
    R.saves.length ? 'Heroic moments: ' + R.saves.slice(0, 3).join(' ') : '',
    rm,
  ]
    .filter(Boolean)
    .join(' ');
  raidHud(true);
}
function raidClose() {
  const o = document.getElementById('raid');
  if (o) o.hidden = true;
  if (R && R.raf) cancelAnimationFrame(R.raf);
  R = null;
  d3Dispose();
  draw();
  maybeDefend();
}

// ---------- screen ----------
function raidOpen() {
  let o = document.getElementById('raid');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raid';
    o.innerHTML = `<div class="rwrap"><canvas id="rcv" aria-label="Battle map"></canvas><div class="rtop" id="rtop"></div><div class="rparty" id="rparty"></div><div class="rmsg" id="rmsg" aria-live="polite"></div><div class="rsel" id="rsel" hidden></div><div class="rbar"><div class="rspd" role="group" aria-label="Battle speed">${[
      0, 1, 2, 4,
    ]
      .map(
        s =>
          `<button data-rs="${s}" ${s ? '' : 'aria-label="Pause"'}>${s ? s + '×' : '❚❚'}</button>`,
      )
      .join(
        '',
      )}</div><button id="rret">Retreat</button></div><div class="rres" id="rres" hidden></div></div>`;
    document.body.appendChild(o);
    o.querySelectorAll('[data-rs]').forEach(
      b =>
        (b.onclick = () => {
          if (!R) return;
          R.speed = +b.dataset.rs;
          if (R.speed) {
            SET.bspeed = R.speed;
            saveSet();
          }
          raidHud();
        }),
    );
    o.querySelector('#rret').onclick = () =>
      R && !R.over && (R.won ? raidFinish(true) : raidFinish(false, true));
    const cv = o.querySelector('#rcv');
    cv.addEventListener('click', e => {
      if (!R) return;
      const r = cv.getBoundingClientRect();
      if (D3 && D3.R === R && d3Want()) {
        const p = d3Pick(e.clientX - r.left, e.clientY - r.top);
        if (p) raidTap(p.x, p.y);
        return;
      }
      if (!R.vp) return;
      const v = R.vp;
      raidTap(
        v.ox + ((e.clientX - r.left) * v.dpr) / v.sc,
        v.oy + ((e.clientY - r.top) * v.dpr) / v.sc,
      );
    });
    o.querySelector('#rparty').addEventListener('click', e => {
      const p = e.target.closest('[data-ru]'),
        u = p && R && R.units[+p.dataset.ru];
      if (u && !u.dead && !R.over) raidSelect(R.sel === u ? null : u);
    });
    const rsel = o.querySelector('#rsel'),
      ringFor = b => {
        const u = R && R.sel;
        if (!u || !b) return null;
        if (b.dataset.ra) {
          const a = raidAbilities(u).find(x => x.id === b.dataset.ra);
          return a && a.ring;
        }
        return b.dataset.rb ? raidItemRing(u, +b.dataset.rb) : null;
      },
      preview = b => {
        if (!R) return;
        const ring = ringFor(b);
        R.pv = ring ? { u: R.sel, ring } : null;
      };
    // Press and hold (or hover with a mouse) an ability to see its range on the ground.
    rsel.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-ra],[data-rb]');
      if (!R || !b) return;
      R.press = { t: performance.now(), mouse: e.pointerType === 'mouse' };
      preview(b);
    });
    rsel.addEventListener('pointerover', e => {
      if (e.pointerType === 'mouse') preview(e.target.closest('[data-ra],[data-rb]'));
    });
    const endPress = e => {
      if (R && (e.pointerType !== 'mouse' || e.type === 'pointerout')) R.pv = null;
    };
    ['pointerup', 'pointercancel', 'pointerout'].forEach(t => rsel.addEventListener(t, endPress));
    rsel.addEventListener('contextmenu', e => e.preventDefault());
    rsel.addEventListener('click', e => {
      const b = e.target.closest('button'),
        u = R && R.sel;
      if (!b || !u) return;
      const d = b.dataset;
      // A long press on a touch screen only shows the range; a quick tap casts.
      const peek = R.press && !R.press.mouse && performance.now() - R.press.t > 400;
      R.press = null;
      if (peek && (d.ra || d.rb)) return;
      let m = '';
      if (d.rt) R.tab = d.rt;
      else if (d.rx === 'close') R.sel = null;
      else if (d.rx === 'auto') u.manual = !u.manual;
      else if (d.rx === 'free') u.order = null;
      else if (d.rx === 'stance') u.stance = u.stance === 'engage' ? 'hold' : 'engage';
      else if (d.rx === 'lead') {
        R.lead = u;
        u.home = null;
        R.sel = null;
        raidToast(`${u.name} leads the party`);
      } else if (d.ra) m = raidCast(u, d.ra);
      else if (d.rb) m = raidUseItem(u, +d.rb);
      if (m) raidToast(m);
      raidHud();
    });
  }
  o.hidden = false;
  document.getElementById('rres').hidden = true;
  if ((R.ex || R.mode === 'defense') && !R.auto) t3Ensure();
  raidHud(true);
  R.last = performance.now();
  const loop = now => {
    if (!R) return;
    // Asked for first, so one bad frame cannot freeze the battle (closing it cancels this).
    R.raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - R.last) / 1000);
    R.last = now;
    for (let i = 0; i < R.speed; i++) raidStep(dt);
    // In 3D when it can be (js/delve3d.js), else the flat map.
    if (!(d3Want() && t3Safe(d3Draw))) {
      if (D3 && T3 && T3.ren.domElement.parentNode === o.querySelector('.rwrap'))
        T3.ren.domElement.remove();
      raidDraw();
    }
    R.hudT -= dt;
    if (R.hudT <= 0) {
      raidHud();
      R.hudT = 0.1;
    }
  };
  R.raf = requestAnimationFrame(loop);
}
function raidHud(full) {
  if (!R) return;
  const g = id => document.getElementById(id);
  const left = R.gobs.length - R.killed,
    fr = R.map.camps.filter(k => k.freed).length;
  const fx = Object.keys(R.buff)
    .filter(k => R.buff[k] > 0)
    .concat(Object.keys(R.debuff).filter(k => R.debuff[k] > 0));
  const mi = famOf(R.mon).e;
  g('rtop').innerHTML =
    R.mode === 'defense'
      ? `<b>🏰 Dungeon break</b><span title="${R.mon} still coming">${mi} ${R.gobs.filter(x => !x.dead).length}/${R.gobs.length}</span><span title="Broke into town">🏚️ ${R.breached}</span><span title="Waves stopped">🌊 ${fr}/${R.map.camps.length}</span>${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`
      : R.mode === 'raid'
        ? `<b>🏚️ Level ${R.LS}: Goblin town</b><span>👺 ${left}/${R.gobs.length}</span><span title="Districts freed">🚩 ${fr}/${R.map.camps.length}</span>${R.map.chests && R.map.chests.length ? `<span title="Chests opened">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}`
        : `<b>🕳️ Level ${R.LS}${R.bn ? ' ⚠️' : ''}</b><span title="${R.mon} left">${mi} ${left}/${R.gobs.length}</span><span title="Rooms cleared">🚪 ${R.map.camps.filter(k => k.freed && !k.side).length}/${R.map.camps.filter(k => !k.side).length}</span>${R.map.chests && R.map.chests.length ? `<span title="Chests opened">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`;
  g('rparty').innerHTML = R.units
    .map(
      u =>
        `<div class="rpm ${u.dead ? 'dead' : ''} ${R.sel === u ? 'sel' : ''}" data-ru="${R.units.indexOf(u)}"><span class="rpi" style="background:${RCOL[u.c.role]}">${RI[u.c.role]}</span><div class="rpb"><div class="rpn"><b>${R.lead === u && R.ex && !R.auto ? '👣 ' : ''}${heroTag(u.c)}${u.name}</b><small>${
          u.dead
            ? 'Fallen'
            : u.tag ||
              {
                march: '',
                hold: 'Holding',
                peel: 'Protecting',
                fight: 'Fighting',
                retreat: 'Falling back',
                kite: 'Evading',
                back: u.beh === 'healer' ? 'Healing' : 'Shooting',
                cast: 'Casting',
                move: 'Moving',
                holdpos: 'Holding',
                attack: 'Attacking',
                lead: 'Leading',
                shoot: u.beh === 'healer' ? 'Healing' : 'Shooting',
                idle: '',
              }[u.state] ||
              ''
        }</small></div><i class="rhp"><i style="width:${(100 * u.hp) / u.max}%"></i></i><i class="rmp"><i style="width:${(100 * u.mp) / u.mmax}%"></i></i>${u.cast ? `<i class="rcast"><i style="width:${100 * (1 - u.cast.left / u.cast.full)}%"></i></i>` : ''}</div></div>`,
    )
    .join('');
  g('rmsg').textContent = R.msgT > 0 ? R.msg : '';
  g('rmsg').classList.toggle('on', R.msgT > 0);
  document
    .querySelectorAll('[data-rs]')
    .forEach(b => b.classList.toggle('on', +b.dataset.rs === R.speed));
  g('rret').disabled = R.over;
  g('rret').textContent = R.mode === 'defense' ? 'Fall back' : R.won ? '🏁 Leave' : 'Retreat';
  g('rret').classList.toggle('on', !!R.won);
  raidSelHud();
  if (R.brief && full && !R.over) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>🏰 The dungeon broke!</h2><p>${R.brief}</p><p class="syp">The battle is paused: tap champions to place them first if you like.</p><button class="pb" id="rgo">Defend the town</button>`;
    g('rgo').onclick = () => {
      R.brief = '';
      g('rres').hidden = true;
      R.speed = R0speed();
      raidHud();
    };
  }
  if (R.over && full) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${R.mode === 'defense' ? (R.breached ? '🏚️ The town was hit' : '🏰 Town defended') : R.won ? (R.mode === 'raid' ? '🚩 Town liberated!' : '🏆 Victory') : R.retreated ? 'Retreat' : '☠️ Defeat'}</h2><p>${R.result}</p><button class="pb" id="rdone">Return to town</button>`;
    g('rdone').onclick = raidClose;
  }
}

// ---------- drawing (all original, procedural art) ----------
// Dungeon break scenery: the broken portal, the town wall and gate, and the houses behind it.
function raidDrawDefense(x, vis) {
  const m = R.map,
    p = m.portal,
    gt = m.gate;
  if (vis(p.x, p.y, 120)) {
    const pulse = Math.sin(R.t * 3) * 0.5 + 0.5;
    x.fillStyle = '#2a2622';
    x.beginPath();
    x.ellipse(p.x, p.y, 110, 70, 0, 0, 7);
    x.fill();
    const g = x.createRadialGradient(p.x, p.y, 4, p.x, p.y, 80);
    g.addColorStop(0, `rgba(190,90,255,${0.6 + 0.3 * pulse})`);
    g.addColorStop(1, 'rgba(60,20,90,0)');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(p.x, p.y, 90, 56, 0, 0, 7);
    x.fill();
    x.strokeStyle = '#6a635b';
    x.lineWidth = 6;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      x.beginPath();
      x.moveTo(p.x + Math.cos(a) * 95, p.y + Math.sin(a) * 60);
      x.lineTo(p.x + Math.cos(a + 0.4) * 118, p.y + Math.sin(a + 0.4) * 76);
      x.stroke();
    }
  }
  if (vis(gt.x, gt.y, 500)) {
    // Town wall with an open gate.
    x.fillStyle = '#6d665e';
    x.fillRect(0, gt.y - 12, gt.x - 60, 24);
    x.fillRect(gt.x + 60, gt.y - 12, m.w - gt.x - 60, 24);
    x.fillStyle = '#4e4842';
    for (let i = 0; i < m.w; i += 60)
      if (Math.abs(i + 7 - gt.x) > 70) x.fillRect(i, gt.y - 20, 14, 10);
    x.fillStyle = '#7a5a3a';
    x.fillRect(gt.x - 64, gt.y - 18, 10, 36);
    x.fillRect(gt.x + 54, gt.y - 18, 10, 36);
  }
  m.town.forEach(h => {
    if (!vis(h.x, h.y, 80)) return;
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.fillRect(h.x - h.w / 2 + 4, h.y - h.h / 2 + 6, h.w, h.h);
    x.fillStyle = '#8a7058';
    x.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    x.fillStyle = h.c < 0.5 ? '#9b4a3a' : '#5c6a8a';
    x.beginPath();
    x.moveTo(h.x - h.w / 2 - 4, h.y - h.h / 2 + 4);
    x.lineTo(h.x, h.y - h.h / 2 - 16);
    x.lineTo(h.x + h.w / 2 + 4, h.y - h.h / 2 + 4);
    x.fill();
    x.fillStyle = '#ffd98a';
    x.fillRect(h.x - 6, h.y - 4, 12, 10);
  });
}
function raidShade(hex) {
  const n = parseInt(hex.slice(1), 16),
    f = v => Math.round(v * 0.72);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
// One monster, drawn by kind. c is its body colour.
function raidMonster(x, g, r, bob, c) {
  // The drawing style: the kind's own, else its family's (see FAMILY in js/monsters.js).
  const m = kindOf(g).draw || famOf(R.mon).draw,
    y = g.y + bob;
  x.fillStyle = c;
  if (m === 'wolf') {
    // Long body facing its target, pointed ears, tail.
    const a = g.tgt ? Math.atan2(g.tgt.y - g.y, g.tgt.x - g.x) : Math.PI / 2;
    x.save();
    x.translate(g.x, y);
    x.rotate(a);
    x.beginPath();
    x.ellipse(0, 0, r * 1.4, r * 0.7, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(r * 1.3, 0, r * 0.62, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(r * 1.1, -r * 0.4);
    x.lineTo(r * 1.2, -r * 1.05);
    x.lineTo(r * 1.5, -r * 0.45);
    x.moveTo(r * 1.1, r * 0.4);
    x.lineTo(r * 1.2, r * 1.05);
    x.lineTo(r * 1.5, r * 0.45);
    x.fill();
    x.strokeStyle = c;
    x.lineWidth = r * 0.35;
    x.beginPath();
    x.moveTo(-r * 1.3, 0);
    x.lineTo(-r * 2, Math.sin(g.wob) * r * 0.5);
    x.stroke();
    x.fillStyle = '#ffd34d';
    x.fillRect(r * 1.45, -r * 0.3, r * 0.2, r * 0.18);
    x.fillRect(r * 1.45, r * 0.12, r * 0.2, r * 0.18);
    x.restore();
  } else if (m === 'bones') {
    // Skull with dark sockets over a ribcage.
    x.fillRect(g.x - r * 0.55, y + r * 0.35, r * 1.1, r * 0.9);
    x.fillStyle = '#3a342c';
    for (let i = 0; i < 3; i++)
      x.fillRect(g.x - r * 0.45, y + r * 0.5 + i * r * 0.26, r * 0.9, r * 0.09);
    x.fillStyle = c;
    x.beginPath();
    x.arc(g.x, y - r * 0.1, r * 0.8, 0, 7);
    x.fill();
    x.fillStyle = '#1a1612';
    x.beginPath();
    x.arc(g.x - r * 0.3, y - r * 0.15, r * 0.22, 0, 7);
    x.arc(g.x + r * 0.3, y - r * 0.15, r * 0.22, 0, 7);
    x.fill();
    x.fillRect(g.x - r * 0.3, y + r * 0.3, r * 0.6, r * 0.1);
  } else if (m === 'ghost') {
    // Hooded, see-through shape with a ragged hem.
    x.globalAlpha = 0.75;
    x.beginPath();
    x.moveTo(g.x - r, y + r);
    x.quadraticCurveTo(g.x - r * 1.1, y - r * 1.3, g.x, y - r * 1.2);
    x.quadraticCurveTo(g.x + r * 1.1, y - r * 1.3, g.x + r, y + r);
    for (let i = 4; i >= 0; i--)
      x.lineTo(g.x - r + (i * r) / 2, y + r + (i % 2 ? 0 : -r * 0.35) + Math.sin(g.wob + i) * 2);
    x.fill();
    x.globalAlpha = 1;
    x.fillStyle = '#0c0e1c';
    x.beginPath();
    x.ellipse(g.x, y - r * 0.35, r * 0.55, r * 0.45, 0, 0, 7);
    x.fill();
    x.fillStyle = '#8ff0ff';
    x.fillRect(g.x - r * 0.3, y - r * 0.45, r * 0.18, r * 0.14);
    x.fillRect(g.x + r * 0.12, y - r * 0.45, r * 0.18, r * 0.14);
  } else {
    // Goblins and orcs: round head with ears; orcs get tusks.
    const ear = m === 'tusks' ? 1.25 : 1.7;
    x.beginPath();
    x.moveTo(g.x - r * 0.8, y - r * 0.3);
    x.lineTo(g.x - r * ear, y - r * 0.9);
    x.lineTo(g.x - r * 0.5, y - r * 0.9);
    x.moveTo(g.x + r * 0.8, y - r * 0.3);
    x.lineTo(g.x + r * ear, y - r * 0.9);
    x.lineTo(g.x + r * 0.5, y - r * 0.9);
    x.fill();
    x.beginPath();
    x.arc(g.x, y, r, 0, 7);
    x.fill();
    x.fillStyle = m === 'tusks' ? '#ff5a3a' : '#ffdf3a';
    x.fillRect(g.x - r * 0.45, y - r * 0.2, r * 0.25, r * 0.2);
    x.fillRect(g.x + r * 0.2, y - r * 0.2, r * 0.25, r * 0.2);
    if (m === 'tusks') {
      x.fillStyle = '#f1ead8';
      x.beginPath();
      x.moveTo(g.x - r * 0.4, y + r * 0.35);
      x.lineTo(g.x - r * 0.3, y + r * 0.05);
      x.lineTo(g.x - r * 0.2, y + r * 0.35);
      x.moveTo(g.x + r * 0.2, y + r * 0.35);
      x.lineTo(g.x + r * 0.3, y + r * 0.05);
      x.lineTo(g.x + r * 0.4, y + r * 0.35);
      x.fill();
    }
  }
}
// Open ground: the scorched town (or old bare-rock levels) with its road and plazas.
function raidGround(x, ox, oy, V, vh, vis) {
  const dun = R.map.theme === 'dungeon',
    dfn = R.map.theme === 'defense';
  // Scorched ground, or bare rock underground.
  x.fillStyle = dun ? '#1d1b19' : dfn ? '#3b4430' : '#4a3d31';
  x.fillRect(ox, oy, V, vh);
  R.map.patches.forEach(p => {
    if (!vis(p.x, p.y, p.r)) return;
    x.fillStyle = dun
      ? p.d < 0.5
        ? 'rgba(0,0,0,.35)'
        : 'rgba(70,64,58,.25)'
      : p.d < 0.5
        ? 'rgba(30,24,20,.35)'
        : 'rgba(110,96,70,.25)';
    x.beginPath();
    x.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, 7);
    x.fill();
  });
  // Cobbled road through the districts.
  x.lineCap = 'round';
  x.lineJoin = 'round';
  (dun
    ? [
        ['#0e0d0c', 92],
        ['#3a3530', 76],
      ]
    : [
        ['#2f2720', 64],
        ['#7b6d5c', 54],
      ]
  ).forEach(([c, w]) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.beginPath();
    R.map.road.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
    x.stroke();
  });
  x.setLineDash([3, 9]);
  x.strokeStyle = 'rgba(40,32,26,.5)';
  x.lineWidth = 40;
  x.beginPath();
  R.map.road.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y)));
  x.stroke();
  x.setLineDash([]);
  // Plazas, or underground chambers.
  R.map.camps.forEach(k => {
    if (dfn || !vis(k.x, k.y, 180)) return;
    if (dun) {
      x.fillStyle = '#0e0d0c';
      x.beginPath();
      x.ellipse(k.x, k.y, 166, 132, 0, 0, 7);
      x.fill();
      x.fillStyle = k.freed ? '#4a443d' : '#3a3530';
      x.beginPath();
      x.ellipse(k.x, k.y, 154, 120, 0, 0, 7);
      x.fill();
      x.strokeStyle = 'rgba(0,0,0,.25)';
      x.lineWidth = 1.5;
      for (let i = -3; i <= 3; i++) {
        x.beginPath();
        x.moveTo(k.x - 136, k.y + i * 30);
        x.lineTo(k.x + 136, k.y + i * 30);
        x.stroke();
      }
      return;
    }
    x.fillStyle = '#6d604f';
    x.beginPath();
    x.arc(k.x, k.y, 95, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(30,24,20,.4)';
    x.lineWidth = 3;
    x.stroke();
  });
}
// The marks on the ground around champion u: retreating, selected, their order, a shield, and
// whether a previewed heal reaches them (returned). Shared by the 2D and 3D views.
function raidUnitMarks(x, u, hv) {
  if (u.state === 'retreat') {
    x.strokeStyle = 'rgba(125,255,168,.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(u.x, u.y, 17, 0, 7);
    x.stroke();
  }
  if (R.sel === u) {
    x.strokeStyle = '#ffd34d';
    x.lineWidth = 2.5;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.arc(u.x, u.y, 20, R.t * 2, R.t * 2 + 7);
    x.stroke();
    x.setLineDash([]);
  }
  if (u.order) {
    const o = u.order,
      tx = o.k === 'attack' ? o.g.x : o.x,
      ty = o.k === 'attack' ? o.g.y : o.y;
    x.strokeStyle = o.k === 'attack' ? 'rgba(255,110,90,.7)' : 'rgba(255,233,168,.55)';
    x.lineWidth = 1.5;
    x.setLineDash([4, 5]);
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.lineTo(tx, ty);
    x.stroke();
    x.setLineDash([]);
    if (o.k !== 'attack') {
      x.fillStyle = '#ffe9a8';
      x.fillRect(tx - 1, ty - 14, 2, 14);
      x.beginPath();
      x.moveTo(tx + 1, ty - 14);
      x.lineTo(tx + 10, ty - 10);
      x.lineTo(tx + 1, ty - 6);
      x.fill();
    }
  }
  if (u.sh > 0) {
    x.strokeStyle = 'rgba(159,196,255,.8)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(u.x, u.y, 16, 0, 7);
    x.stroke();
  }
  // While a heal is previewed: allies it can reach glow, the rest fade.
  const reach = hv && rdist(u, R.sel) < hv.r;
  if (reach) {
    x.strokeStyle = 'rgba(125,255,168,.95)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(u.x, u.y, 17, 0, 7);
    x.stroke();
  }
  return reach;
}
// Arrows, bolts, beams, slashes, claws, rings, heals and puffs, in level coordinates.
function raidDrawFx(x) {
  R.fx.forEach(f => {
    if (f.k === 'arrow' || f.k === 'bolt' || f.k === 'beam') {
      const p = f.k === 'beam' ? 1 : 1 - f.t / (f.k === 'arrow' ? 0.18 : 0.22);
      const hx = f.x + (f.x2 - f.x) * p,
        hy = f.y + (f.y2 - f.y) * p;
      x.strokeStyle = f.k === 'beam' ? 'rgba(125,255,168,.7)' : f.k === 'arrow' ? '#e8dcc0' : f.col;
      x.lineWidth = f.k === 'bolt' ? 4 : 2;
      x.beginPath();
      if (f.k === 'beam') {
        x.moveTo(f.x, f.y);
        x.lineTo(f.x2, f.y2);
      } else {
        const a = Math.atan2(f.y2 - f.y, f.x2 - f.x);
        x.moveTo(hx - Math.cos(a) * 12, hy - Math.sin(a) * 12);
        x.lineTo(hx, hy);
      }
      x.stroke();
    } else if (f.k === 'slash') {
      x.strokeStyle = 'rgba(255,255,255,.85)';
      x.lineWidth = 3;
      x.beginPath();
      x.arc(f.x, f.y, 14, f.a - 1, f.a + 1);
      x.stroke();
    } else if (f.k === 'claw') {
      x.strokeStyle = 'rgba(255,90,70,.8)';
      x.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        x.beginPath();
        x.moveTo(f.x - 8 + i * 4, f.y - 8);
        x.lineTo(f.x + 4 + i * 4, f.y + 6);
        x.stroke();
      }
    } else if (f.k === 'ring') {
      x.strokeStyle = f.col;
      x.globalAlpha = Math.min(1, f.t * 2);
      x.lineWidth = 3;
      x.beginPath();
      x.arc(f.x, f.y, f.r * (1.2 - f.t), 0, 7);
      x.stroke();
      x.globalAlpha = 1;
    } else if (f.k === 'heal') {
      x.fillStyle = 'rgba(125,255,168,.8)';
      x.font = 'bold 12px sans-serif';
      x.fillText('+', f.x - 8, f.y - 10 - (0.6 - f.t) * 20);
      x.fillText('+', f.x + 8, f.y - 4 - (0.6 - f.t) * 26);
    } else if (f.k === 'puff') {
      x.fillStyle = `rgba(200,200,190,${f.t})`;
      x.beginPath();
      x.arc(f.x, f.y, 18 * (1 - f.t), 0, 7);
      x.fill();
    }
  });
}
function raidDraw() {
  const cv = document.getElementById('rcv');
  if (!cv || !R) return;
  const dpr = window.devicePixelRatio || 1,
    cw = cv.clientWidth,
    ch = cv.clientHeight;
  if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
  }
  // Exploring, the camera stays close on the leader; otherwise it frames the whole party.
  const V = R.ex && !R.auto ? DELVE.view : RAID.view,
    x = cv.getContext('2d'),
    sc = (cw / V) * dpr,
    vh = (ch * dpr) / sc;
  const al = R.ex && R.lead && !R.lead.dead ? [R.lead] : raidAlive().length ? raidAlive() : R.units;
  const tx = al.reduce((a, u) => a + u.x, 0) / al.length,
    // With a champion's panel open, keep the party above it.
    ty = al.reduce((a, u) => a + u.y, 0) / al.length + (R.sel ? vh * 0.14 : -vh * 0.12);
  if (!R.camSet) {
    R.camSet = true;
    R.cam = { x: tx, y: ty };
  }
  R.cam.x += (tx - R.cam.x) * 0.08;
  R.cam.y += (ty - R.cam.y) * 0.08;
  R.cam.x = rclamp(R.cam.x, V / 2, R.map.w - V / 2);
  // The camera may look a little past the bottom edge, so the party never sits under the buttons.
  R.cam.y = rclamp(R.cam.y, vh / 2, R.map.h - vh / 2 + 90 + (R.sel ? vh * 0.3 : 0));
  const now = performance.now();
  fxTick(Math.min(0.05, (now - (R.fxLast || now)) / 1000));
  R.fxLast = now;
  const jolt = fxJolt(),
    ox = R.cam.x - V / 2 + jolt.x,
    oy = R.cam.y - vh / 2 + jolt.y,
    vis = (px, py, m) => px > ox - m && px < ox + V + m && py > oy - m && py < oy + vh + m;
  R.vp = { sc, ox, oy, dpr };
  x.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  const dun = R.map.theme === 'dungeon',
    dfn = R.map.theme === 'defense',
    town = R.map.theme === 'town';
  // Stone halls (js/delve.js), or the open ground of the town and the old dungeon.
  if (R.map.rooms) delveFloor(x, ox, oy, V, vh);
  else raidGround(x, ox, oy, V, vh, vis);
  // Broken town wall and gate at the south edge.
  if (dun && !R.map.rooms && vis(R.map.w / 2, R.map.h - 20, 300)) {
    // Stairs down from the portal.
    for (let i = 0; i < 5; i++) {
      x.fillStyle = i % 2 ? '#4f4943' : '#5c564f';
      x.fillRect(R.map.w / 2 - 50, R.map.h - 12 - i * 9, 100, 9);
    }
  }
  if (dfn) raidDrawDefense(x, vis);
  if (town && vis(RAID.w / 2, RAID.h - 20, 500)) {
    x.fillStyle = '#5d5650';
    x.fillRect(0, RAID.h - 30, RAID.w / 2 - 60, 18);
    x.fillRect(RAID.w / 2 + 60, RAID.h - 30, RAID.w / 2 - 60, 18);
    x.fillStyle = '#3a3531';
    for (let i = 0; i < RAID.w; i += 70)
      if (Math.abs(i - RAID.w / 2) > 70) x.fillRect(i, RAID.h - 36, 14, 8);
  }
  // Ruined houses.
  R.map.rubble.forEach(r => {
    if (!vis(r.x, r.y, 10)) return;
    x.fillStyle = '#6e665e';
    x.fillRect(r.x, r.y, r.s, r.s * 0.7);
  });
  R.map.houses.forEach(h => {
    if (!vis(h.x, h.y, 140)) return;
    const freed = R.map.camps[h.camp].freed;
    x.save();
    x.translate(h.x, h.y);
    x.rotate(h.rot);
    x.fillStyle = '#2b2420';
    x.fillRect(-h.w / 2 + 4, -h.h / 2 + 6, h.w, h.h);
    x.fillStyle = freed ? '#6b5a48' : '#3d332b';
    x.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    x.strokeStyle = '#8f8478';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(-h.w / 2, -h.h / 2 + h.h * h.br * 0.6);
    x.lineTo(-h.w / 2, -h.h / 2);
    x.lineTo(h.w / 2 - h.w * 0.3 * h.br, -h.h / 2);
    x.moveTo(h.w / 2, -h.h / 2 + h.h * 0.3);
    x.lineTo(h.w / 2, h.h / 2);
    x.lineTo(-h.w / 2 + h.w * 0.4, h.h / 2);
    x.stroke();
    x.strokeStyle = '#1e1915';
    x.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      x.beginPath();
      x.moveTo(i * h.w * 0.25 - 10, -h.h / 2 + 8);
      x.lineTo(i * h.w * 0.25 + 12, h.h / 2 - 8);
      x.stroke();
    }
    x.restore();
  });
  // Stone pillars in the chambers.
  (R.map.pillars || []).forEach(p => {
    if (!vis(p.x, p.y, 30)) return;
    x.fillStyle = 'rgba(0,0,0,.4)';
    x.beginPath();
    x.ellipse(p.x + 4, p.y + 6, p.r, p.r * 0.7, 0, 0, 7);
    x.fill();
    x.fillStyle = '#6a635b';
    x.beginPath();
    x.arc(p.x, p.y, p.r, 0, 7);
    x.fill();
    x.fillStyle = '#857d73';
    x.beginPath();
    x.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.55, 0, 7);
    x.fill();
  });
  if (R.ex) delveProps(x, vis);
  // Town hall at the north end.
  const th = R.map.camps[R.map.camps.length - 1];
  if (town && vis(th.x, th.y - 150, 200)) {
    x.fillStyle = th.freed ? '#7c6a55' : '#3a302a';
    x.fillRect(th.x - 130, th.y - 230, 260, 110);
    x.strokeStyle = '#a19582';
    x.lineWidth = 8;
    x.strokeRect(th.x - 130, th.y - 230, 260, 110);
    x.fillStyle = '#2a231e';
    x.fillRect(th.x - 25, th.y - 150, 50, 30);
  }
  // Fires in districts still held by goblins.
  // Underground, wall torches stay lit.
  R.map.fires.forEach(f => {
    if ((!dun && R.map.camps[f.camp].freed) || !vis(f.x, f.y, 40)) return;
    const fl = Math.sin(R.t * 9 + f.p) * 0.5 + 0.5;
    if (dun) {
      x.fillStyle = '#4a3a2a';
      x.fillRect(f.x - 2, f.y, 4, 14);
    }
    const g = x.createRadialGradient(f.x, f.y, 2, f.x, f.y, dun ? 70 : 34);
    g.addColorStop(0, 'rgba(255,190,80,.55)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(f.x, f.y, dun ? 70 : 34, 0, 7);
    x.fill();
    x.fillStyle = '#ff7b22';
    x.beginPath();
    x.ellipse(f.x, f.y, 6 + fl * 3, 9 + fl * 4, 0, 0, 7);
    x.fill();
    x.fillStyle = '#ffd35a';
    x.beginPath();
    x.ellipse(f.x, f.y + 2, 3 + fl * 2, 5 + fl * 2, 0, 0, 7);
    x.fill();
  });
  // Liberated plazas: a raised banner and cheering townsfolk.
  R.map.camps.forEach(k => {
    if (!town || !k.freed || !vis(k.x, k.y, 120)) return;
    x.fillStyle = '#5a4a3a';
    x.fillRect(k.x + 50, k.y - 70, 4, 60);
    x.fillStyle = '#4f7fd9';
    x.beginPath();
    x.moveTo(k.x + 54, k.y - 70);
    x.lineTo(k.x + 84, k.y - 62 + Math.sin(R.t * 4) * 3);
    x.lineTo(k.x + 54, k.y - 52);
    x.fill();
    for (let i = 0; i < 4; i++) {
      const vx = k.x - 60 + i * 18,
        vy = k.y + 60 - Math.abs(Math.sin(R.t * 5 + i)) * (k.cheer > 0 ? 6 : 1.5);
      x.fillStyle = ['#c98f5e', '#8c5a3c', '#e0b48a', '#a8724e'][i];
      x.beginPath();
      x.arc(vx, vy, 5, 0, 7);
      x.fill();
      x.fillStyle = ['#7a9cc6', '#c6a47a', '#8fbf7a', '#c67a8f'][i];
      x.fillRect(vx - 4, vy + 4, 8, 9);
    }
  });
  // Fallen monsters.
  const mcol = famOf(R.mon).col;
  R.gobs.forEach(g => {
    const dw = kindOf(g).draw || famOf(R.mon).draw;
    if (!g.dead || g.breach || !vis(g.x, g.y, 20) || dw === 'ghost') return;
    x.fillStyle = dw === 'bones' ? 'rgba(220,214,196,.45)' : 'rgba(40,30,25,.55)';
    x.beginPath();
    x.ellipse(g.x, g.y + 4, 9, 4, 0, 0, 7);
    x.fill();
  });
  // Monsters.
  R.gobs.forEach(g => {
    if (g.dead || R.t < g.spawnAt || !vis(g.x, g.y, 30) || !delveShown(g)) return;
    const fo = fxOffset(g);
    x.save();
    x.translate(fo.x, fo.y);
    const K = kindOf(g),
      kc = K.col || mcol,
      r = (g.boss ? 17 : 10) * (famOf(R.mon).size || 1) * (K.size || 1),
      bob = Math.sin(g.wob) * (g.aggro ? 1.5 : 0.6);
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.beginPath();
    x.ellipse(g.x, g.y + r * 0.8, r, r * 0.4, 0, 0, 7);
    x.fill();
    raidMonster(x, g, r, bob, g.hitT > 0.07 ? '#f2f2d8' : g.boss ? raidShade(kc) : kc);
    if (g.boss) {
      x.fillStyle = '#c9a227';
      x.beginPath();
      x.moveTo(g.x - 10, g.y - r + bob);
      x.lineTo(g.x - 10, g.y - r - 10 + bob);
      x.lineTo(g.x - 4, g.y - r - 4 + bob);
      x.lineTo(g.x, g.y - r - 12 + bob);
      x.lineTo(g.x + 4, g.y - r - 4 + bob);
      x.lineTo(g.x + 10, g.y - r - 10 + bob);
      x.lineTo(g.x + 10, g.y - r + bob);
      x.fill();
    }
    if (g.taunt > 0) {
      x.fillStyle = '#ffb347';
      x.font = 'bold 12px sans-serif';
      x.textAlign = 'center';
      x.fillText('!', g.x, g.y - r - 6);
    }
    if (g.aggro && g.hp < g.max) {
      x.fillStyle = '#300';
      x.fillRect(g.x - 11, g.y - r - 6, 22, 3);
      x.fillStyle = '#d33';
      x.fillRect(g.x - 11, g.y - r - 6, (22 * g.hp) / g.max, 3);
    }
    x.restore();
  });
  // Shadow clones.
  R.clones.forEach(k => {
    if (!vis(k.x, k.y, 30)) return;
    x.globalAlpha = k.minion ? 0.85 : 0.55;
    x.fillStyle = k.hitT > 0 ? '#fff' : k.minion ? '#4a5a48' : '#3b2d52';
    x.beginPath();
    x.arc(k.x, k.y, k.minion ? 10 : 13, 0, 7);
    x.fill();
    x.strokeStyle = k.minion ? '#9dff9a' : '#b69cff';
    x.lineWidth = 2;
    x.stroke();
    x.globalAlpha = 1;
  });
  raidDrawRings(x);
  const hv = R.sel && R.pv && R.pv.u === R.sel && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  // Champions.
  R.units.forEach(u => {
    if (!vis(u.x, u.y, 30)) return;
    if (u.dead) {
      x.fillStyle = 'rgba(120,120,130,.6)';
      x.beginPath();
      x.ellipse(u.x, u.y + 4, 11, 5, 0, 0, 7);
      x.fill();
      return;
    }
    const fo = fxOffset(u, true);
    x.save();
    x.translate(fo.x, fo.y);
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.ellipse(u.x, u.y + 10, 12, 5, 0, 0, 7);
    x.fill();
    const reach = raidUnitMarks(x, u, hv);
    x.globalAlpha = u.hid > 0 ? 0.3 : hv && !reach ? 0.4 : 1;
    x.fillStyle = u.hitT > 0 ? '#fff' : RCOL[u.c.role];
    x.beginPath();
    x.arc(u.x, u.y, 13, 0, 7);
    x.fill();
    x.strokeStyle = u.c.hero ? u.c.col : '#f5efe6';
    x.lineWidth = u.c.hero ? 3.5 : 2.5;
    x.stroke();
    x.font = '13px sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(RI[u.c.role], u.x, u.y + 1);
    x.fillStyle = '#111';
    x.fillRect(u.x - 14, u.y - 22, 28, 4);
    x.fillStyle = u.hp / u.max > 0.35 ? '#4fd17a' : '#e0402a';
    x.fillRect(u.x - 14, u.y - 22, (28 * u.hp) / u.max, 4);
    x.globalAlpha = 1;
    x.restore();
  });
  if (R.ex && !R.auto) delveMarks(x);
  raidDrawFx(x);
  fxDraw(x);
  fxMotes(x, ox, oy, V, vh);
  if (R.ex && !R.auto) delveDark(x, cv, ox, oy, sc, V, vh);
  x.textAlign = 'center';
  R.txt.forEach(t => {
    // Crits pop in large, then settle.
    x.font = t.big
      ? `900 ${Math.round(15 + Math.max(0, t.t - 0.6) * 30)}px sans-serif`
      : 'bold 11px sans-serif';
    x.globalAlpha = Math.min(1, t.t * 2);
    x.fillStyle = '#000';
    x.fillText(t.s, t.x + 1, t.y + 1);
    x.fillStyle = t.col;
    x.fillText(t.s, t.x, t.y);
  });
  x.globalAlpha = 1;
  // Rally glow over the whole party.
  if (Object.values(R.buff).some(v => v > 0)) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = 'rgba(255,211,77,.07)';
    x.fillRect(0, 0, cv.width, cv.height);
  }
}
