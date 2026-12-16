// Town liberation raid: a real-time, top-down battle through a goblin-held, ruined town.
// Party 1 fights its way from the broken south gate to the town hall, camp by camp.
// Tuning lives in RAID (data.js). Outcomes use the same rules as the dungeon: the fallen never
// return, and survivors gain resolve, happiness and bonds through runResult().

let R = null; // the raid in progress, or null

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
const RCOL = {
  tank: '#5b7fb8',
  healer: '#3fa86a',
  damage: '#c4553c',
  enhancer: '#d9a43a',
  sabotager: '#8a5bb8',
};

// Goblin strength follows how far the party has climbed.
function raidLevel() {
  const f = S.champs.reduce((a, c) => a + floorOf(c), 0) / Math.max(1, S.champs.length);
  return rclamp(Math.round(f) + 1, 1, S.unlocked || 1);
}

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
  return { camps, road, houses, fires, rubble, patches };
}

// ---------- start ----------
function startRaid() {
  if (busy || S.champs.length !== 5) return;
  busy = true;
  S.report = '';
  // Goblins grow at the same rate per level as champions do (LV_BONUS), so a party's
  // stars, gear and buildings decide how hard the raid feels.
  const LS = raidLevel(),
    lf = 1 + LV_BONUS * (LS - 1),
    M = { hp: 18 * lf, atk: 3.2 * lf },
    gdef = Math.round(0.75 * lf),
    map = raidMap();
  const units = S.champs.map((c, i) => {
    const s = stats(c),
      b = raidBeh(c),
      bm = bondMul(c, S.champs);
    return {
      c,
      name: c.name,
      beh: b,
      x: RAID.w / 2 + (i - 2) * 26,
      y: RAID.h - 60 + (b === 'tank' ? -20 : b === 'healer' || b === 'ranged' ? 30 : 0),
      hp: s.hp,
      max: s.hp,
      mp: RAID.mana[b],
      mmax: RAID.mana[b],
      atk: s.atk * bm,
      def: s.def,
      spd: RAID.speed[b],
      cd: Math.random(),
      scd: 2 + Math.random() * 2,
      tag: '',
      dead: false,
      hitT: 0,
      face: -Math.PI / 2,
      rw: rangedOf(c),
      retreat: false,
      hcd: {},
    };
  });
  const gobs = [];
  map.camps.forEach(k => {
    for (let j = 0; j < k.n; j++) {
      const boss = k.boss && j === 0,
        a = (j / k.n) * Math.PI * 2,
        r = boss ? 0 : 30 + (j % 3) * 22;
      gobs.push({
        x: k.x + Math.cos(a) * r,
        y: k.y + Math.sin(a) * r,
        hx: k.x + Math.cos(a) * r,
        hy: k.y + Math.sin(a) * r,
        hp: M.hp * RAID.gobHp * (boss ? RAID.bossHp : 1),
        max: M.hp * RAID.gobHp * (boss ? RAID.bossHp : 1),
        atk: M.atk * RAID.gobAtk * (boss ? RAID.bossAtk : 1),
        def: gdef,
        spd: RAID.gobSpeed * (boss ? 0.8 : 0.9 + Math.random() * 0.2),
        camp: k.i,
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
    LS,
    map,
    units,
    gobs,
    fx: [],
    txt: [],
    t: 0,
    speed: 1,
    rally: 0,
    over: false,
    endT: 0,
    msg: '',
    msgT: 0,
    cam: { x: RAID.w / 2, y: RAID.h - 200 },
    last: 0,
    hudT: 0,
    killed: 0,
    clones: [],
  };
  raidOpen();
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
  g.hp -= d;
  g.hitT = 0.15;
  if (!g.aggro) raidWake(g.camp);
  g.threat.set(u, (g.threat.get(u) || 0) + d * (u.beh === 'tank' ? RAID.tankThreat : 1));
  if (d >= 1)
    R.txt.push({
      x: g.x,
      y: g.y - 14,
      s: Math.round(d) + '',
      col: kind === 'crit' ? '#ffd34d' : kind === 'bleed' ? '#ff4d5e' : '#fff',
      t: 0.8,
    });
  if (g.hp <= 0) {
    g.dead = true;
    R.killed++;
    R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.5 });
    const left = R.gobs.filter(x => !x.dead && x.camp === g.camp).length;
    if (!left) {
      const k = R.map.camps[g.camp];
      k.freed = true;
      k.cheer = 4;
      raidToast(`${k.name} liberated!`);
      sfx('win');
    }
  }
}
function raidHurtUnit(u, d) {
  if (u.dead) return;
  d = Math.max(1, Math.round(d * (u.wall > 0 ? 0.5 : 1) - u.def));
  u.hp -= d;
  u.hitT = 0.15;
  u.hits = (u.hits || 0) + 1;
  R.txt.push({ x: u.x, y: u.y - 16, s: '-' + d, col: '#ff8a7a', t: 0.8 });
  if (u.hp <= 0) {
    u.hp = 0;
    u.dead = true;
    u.diedAt = R.map.camps.findIndex(k => !k.freed);
    if (!u.clone) raidToast(`${u.name} has fallen!`);
    R.fx.push({ k: 'puff', x: u.x, y: u.y, t: 0.8 });
  }
}
function raidWake(camp) {
  R.gobs.forEach(g => {
    if (g.camp === camp && !g.dead && !g.aggro) {
      g.aggro = true;
      const near = raidAlive().reduce((a, u) => (!a || rdist(u, g) < rdist(a, g) ? u : a), null);
      if (near) g.threat.set(near, 5);
    }
  });
}
function raidMoveTo(o, tx, ty, spd, dt) {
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
// One attack from champion u against goblin g.
function raidStrike(u, g) {
  const crit =
    Math.random() < 0.1 + (u.c.cls === 'Assassin' ? 0.25 : 0) + ((u.rw && u.rw.crit) || 0);
  const cm = crit ? (u.c.cls === 'Assassin' ? 2.2 : 1.5) : 1,
    rm = (R.rally > 0 ? 1.3 : 1) * (u.c.el ? elMul(u.c.el, 'Goblins') : 1) * (u.ambush || 1),
    pierce = u.c.cls === 'Mage' || u.c.cls === 'Necromancer' || (u.rw && u.rw.pierce);
  const hit = s => Math.max(1, u.atk * s * cm * rm * RAID.heroDmg - (pierce ? 0 : g.def));
  u.ambush = 0;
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
function raidDps(u, aggro) {
  if (u.scd > 0) return false;
  const style = u.beh,
    reach = style === 'melee' ? 34 : RAID.shootRange;
  const ready = (u.c.dskills || [])
    .map(id => DPS_SKILLS[id] && { id, ...DPS_SKILLS[id] })
    .filter(k => k && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  const hit = (g, p) => raidHurtGob(g, Math.max(1, u.atk * p * RAID.heroDmg - g.def), u, 'crit');
  for (const k of ready) {
    if (k.type === 'cleave') {
      const near = aggro.filter(g => rdist(g, u) < k.range);
      if (near.length < 2) continue;
      near.forEach(g => hit(g, k.pow));
      R.fx.push({ k: 'ring', x: u.x, y: u.y, r: k.range, t: 0.3, col: '#ff6b5a' });
    } else if (k.type === 'volley') {
      const g = raidNearestGob(u, aggro, reach);
      if (!g || aggro.filter(o => rdist(o, g) < k.range).length < 3) continue;
      aggro.filter(o => rdist(o, g) < k.range).forEach(o => hit(o, k.pow));
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: k.range, t: 0.4, col: '#ff9a3c' });
    } else if (k.type === 'bleed') {
      const g = aggro
        .filter(
          o => rdist(o, u) < reach && !(o.dots || []).some(d => d.id === k.id) && o.hp > u.atk * 2,
        )
        .sort((a, b) => b.hp - a.hp)[0];
      if (!g) continue;
      raidStrike(u, g);
      g.dots = (g.dots || []).concat({
        id: k.id,
        amt: u.atk * k.pow * RAID.heroDmg,
        left: k.dur,
        next: 1,
        from: u,
      });
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.4, col: '#b3122a' });
    } else if (k.type === 'vanish') {
      const hunters = aggro.filter(g => g.tgt === u);
      if (hunters.length < 2 && u.hp / u.max > 0.5) continue;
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
      if (!g || rdist(g, u) < 60) continue;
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
      if (aggro.filter(g => rdist(g, u) < 150).length < 2) continue;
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
function raidMage(u, aggro) {
  if (u.scd > 0) return false;
  const el = u.c.el,
    em = el ? elMul(el, 'Goblins') : 1;
  const ready = magePath(u.c)
    .filter(sp => sp.known && (u.hcd[sp.n] || 0) <= 0 && u.mp >= sp.mp)
    .reverse();
  const hit = (g, p) => raidHurtGob(g, Math.max(1, u.atk * p * em * RAID.heroDmg), u, 'crit');
  const col =
    { fire: '#ff7b22', water: '#4fb3ff', earth: '#b08a5a', wind: '#bfe8d0', lightning: '#ffe14d' }[
      el
    ] || '#fff';
  for (const sp of ready) {
    const g = raidNearestGob(u, aggro, RAID.shootRange);
    if (!g) return false;
    const group = sp.range ? aggro.filter(o => rdist(o, g) < sp.range) : [g];
    if ((sp.type === 'volley' || sp.type === 'slow') && sp.range > 40 && group.length < 2) continue;
    if (sp.type === 'dot') {
      if ((g.dots || []).some(d => d.id === sp.n)) continue;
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
function raidSkill(u, aggro) {
  if (u.c.role === 'damage') return (u.c.cls === 'Mage' && raidMage(u, aggro)) || raidDps(u, aggro);
  if (u.scd > 0) return;
  const R2 = RAID.skill[u.beh];
  if (u.mp < R2.mp) return;
  if (u.beh === 'tank' && u.hp / u.max < RAID.wallAt && (u.wcd || 0) <= 0) {
    u.wall = RAID.wallTime;
    u.wcd = RAID.wallCd;
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 24, t: 0.6, col: '#9fc4ff' });
    u.tag = 'Shield Wall';
    u.tagT = 1.5;
    return;
  }
  if (u.beh === 'tank') {
    const loose = aggro.filter(g => rdist(g, u) < RAID.tauntR && g.tgt !== u);
    if (loose.length < 1) return;
    aggro.forEach(g => {
      if (rdist(g, u) < RAID.tauntR) {
        g.taunt = RAID.tauntTime;
        g.tgt = u;
        g.threat.set(u, (g.threat.get(u) || 0) + 50);
      }
    });
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: RAID.tauntR, t: 0.6, col: '#ffb347' });
    u.tag = 'Taunt!';
    u.tagT = 1.2;
  } else if (u.beh === 'melee') {
    const near = aggro.filter(g => rdist(g, u) < 45);
    if (near.length < 2) return;
    near.forEach(g => raidStrike(u, g));
    R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 45, t: 0.3, col: '#ff6b5a' });
    u.tag = 'Cleave';
    u.tagT = 1;
  } else if (u.beh === 'ranged') {
    if (u.c.role === 'enhancer') {
      R.rally = 6;
      R.fx.push({ k: 'ring', x: u.x, y: u.y, r: 120, t: 0.6, col: '#ffd34d' });
      u.tag = 'Rally';
    } else if (u.c.role === 'sabotager') {
      const g = raidNearestGob(u, aggro, 260);
      if (!g) return;
      aggro.forEach(o => {
        if (rdist(o, g) < 90) {
          o.slow = 6;
          o.weak = 6;
        }
      });
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 90, t: 0.6, col: '#a77be0' });
      u.tag = 'Hex';
    } else {
      const g = raidNearestGob(u, aggro, 260);
      if (!g) return;
      aggro.forEach(o => {
        if (rdist(o, g) < 60) raidHurtGob(o, Math.max(1, u.atk * 1.4 * RAID.heroDmg), u, 'crit');
      });
      R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 60, t: 0.4, col: '#ff9a3c' });
      u.tag = u.rw ? 'Volley' : 'Blast';
    }
    u.tagT = 1;
  } else return;
  u.mp -= R2.mp;
  u.scd = R2.cd;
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
// Chooses and uses one of this healer's own spells. Returns true if a spell was used.
function raidHeal(u, alive, aggro) {
  if (u.cd > 0) return false;
  const base = RAID.healBase + u.atk * RAID.healAtk,
    pct = o => o.hp / o.max,
    inR = alive.filter(o => rdist(o, u) < RAID.healRange).sort((a, b) => pct(a) - pct(b)),
    low = inR[0],
    safe = !aggro.some(g => rdist(g, u) < RAID.kiteAt * 1.6),
    tank = alive.find(o => o.beh === 'tank');
  const ready = (u.c.heals || ['mend'])
    .map(id => HEAL_SKILLS[id] && { id, ...HEAL_SKILLS[id] })
    .filter(k => k && (u.hcd[k.id] || 0) <= 0 && u.mp >= k.mp);
  const of = t => ready.find(k => k.type === t);
  let k = null,
    tgt = null;
  if (of('group') && inR.filter(o => pct(o) < 0.75 && rdist(o, u) < of('group').range).length >= 3)
    k = of('group');
  else if (low && pct(low) < 0.35 && of('instant')) [k, tgt] = [of('instant'), low];
  else if (low && pct(low) < 0.6 && safe && of('cast')) [k, tgt] = [of('cast'), low];
  else if (of('hot')) {
    const h = of('hot'),
      t = [tank]
        .concat(inR)
        .find(
          o =>
            o &&
            !o.dead &&
            pct(o) < 0.9 &&
            !(o.hots || []).some(x => x.id === h.id) &&
            rdist(o, u) < RAID.healRange,
        );
    if (t) [k, tgt] = [h, t];
  }
  if (!k && low && pct(low) < 0.8 && of('instant')) [k, tgt] = [of('instant'), low];
  if (!k && low && pct(low) < 0.5 && of('cast') && safe) [k, tgt] = [of('cast'), low];
  if (!k) return false;
  u.mp -= k.mp;
  u.hcd[k.id] = k.cd;
  u.cd = 0.5;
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
function raidStep(dt) {
  if (!R || R.over) return;
  R.t += dt;
  R.rally = Math.max(0, R.rally - dt);
  R.msgT = Math.max(0, R.msgT - dt);
  const alive = raidAlive(),
    aggro = raidAggro(),
    fighting = aggro.length > 0,
    tank = alive.find(u => u.beh === 'tank'),
    healers = alive.filter(u => u.beh === 'healer'),
    next = R.map.camps.find(k => !k.freed);
  if (!alive.length) return raidFinish(false);
  // Party anchor: the tank leads; the rest follow at role-based distances.
  const lead = tank || alive[0];
  const goal = next || R.map.camps[R.map.camps.length - 1];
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
    u.cd -= dt;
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
    if (!fighting) u.hp = Math.min(u.max, u.hp + u.max * RAID.restRegen * dt);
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
    raidSkill(u, aggro);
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
      if (u.cast) {
        if (nd < RAID.kiteAt || u.cast.tgt.dead) {
          u.tag = 'Interrupted';
          u.tagT = 1;
          u.cast = null;
        } else {
          u.cast.left -= dt;
          u.state = 'cast';
          if (u.cast.left <= 0) {
            raidHealUnit(u, u.cast.tgt, u.cast.amt);
            u.cast = null;
          }
          return;
        }
      }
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
        if (!raidHeal(u, alive, aggro) && u.cd <= 0 && nd < RAID.shootRange) {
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
    if (!g.dead && !g.aggro && alive.some(u => rdist(u, g) < RAID.aggroR)) raidWake(g.camp);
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
  // Goblins.
  R.gobs.forEach(g => {
    if (g.dead) return;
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
    if (!g.aggro) return;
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
    if (d > 22) raidMoveTo(g, t.x, t.y, g.spd * (g.slow > 0 ? 0.55 : 1), dt);
    else if (g.cd <= 0) {
      raidHurtUnit(t, g.atk * (g.weak > 0 ? 0.6 : 1) * (Math.random() < 0.2 ? 2 : 1));
      g.cd = g.boss ? 1.4 : RAID.gobCd;
      R.fx.push({ k: 'claw', x: t.x, y: t.y, t: 0.15 });
    }
  });
  // Keep bodies from stacking.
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
      if (m > 0 && d > 0.01) {
        const px = (dx / d) * m * 0.5,
          py = (dy / d) * m * 0.5;
        a.x -= px;
        a.y -= py;
        b.x += px;
        b.y += py;
      }
    }
  bodies.forEach(o => {
    o.x = rclamp(o.x, 20, RAID.w - 20);
    o.y = rclamp(o.y, 20, RAID.h - 20);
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
  if (R.killed >= R.gobs.length) {
    R.endT += dt;
    if (R.endT > 1.5) raidFinish(true);
  } else if (dead >= RAID.loseDead || !alive.length) raidFinish(false);
}

// ---------- results ----------
function raidFinish(win, retreat) {
  if (!R || R.over) return;
  R.over = true;
  const LS = R.LS,
    f = win ? RAID.lootWin : (RAID.lootWin * 0.25 * R.killed) / R.gobs.length,
    w = 1 + 0.1 * S.b.workshop;
  const g = {
    wood: Math.round((10 + 3 * LS) * f * w),
    stone: Math.round((4 + 2 * LS) * f * w),
    gold: Math.round((10 + 4 * LS) * f * w),
  };
  for (const r in g) S.res[r] += g[r];
  if (win) {
    for (let i = 0; i < RAID.drops; i++) drop(LS);
    S.liberated = (S.liberated || 0) + 1;
  }
  const team = R.units.map(u => ({ ...u.c, hp: u.dead ? 0 : u.hp }));
  const rm = runResult(win, team, LS);
  busy = false;
  S.last = win ? 'win' : 'loss';
  save();
  sfx(win ? 'win' : 'lose');
  R.result =
    (win
      ? `The town is free! All ${R.gobs.length} goblins were driven out. Your champions bring back 🪵${g.wood} 🪨${g.stone} 🪙${g.gold} and ${RAID.drops} pieces of gear.`
      : `${retreat ? 'The party retreated' : 'The party was beaten back'} after defeating ${R.killed} of ${R.gobs.length} goblins. They salvaged 🪵${g.wood} 🪨${g.stone} 🪙${g.gold}.`) +
    (rm ? ' ' + rm : '');
  raidHud(true);
}
function raidClose() {
  const o = document.getElementById('raid');
  if (o) o.hidden = true;
  if (R && R.raf) cancelAnimationFrame(R.raf);
  R = null;
  draw();
}

// ---------- screen ----------
function raidOpen() {
  let o = document.getElementById('raid');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raid';
    o.innerHTML = `<div class="rwrap"><canvas id="rcv" aria-label="Town liberation battle"></canvas><div class="rtop" id="rtop"></div><div class="rparty" id="rparty"></div><div class="rmsg" id="rmsg" aria-live="polite"></div><div class="rbar"><div class="rspd" role="group" aria-label="Battle speed">${[
      1, 2, 4,
    ]
      .map(s => `<button data-rs="${s}">${s}×</button>`)
      .join(
        '',
      )}</div><button id="rret">Retreat</button></div><div class="rres" id="rres" hidden></div></div>`;
    document.body.appendChild(o);
    o.querySelectorAll('[data-rs]').forEach(
      b => (b.onclick = () => R && (R.speed = +b.dataset.rs)),
    );
    o.querySelector('#rret').onclick = () => R && !R.over && raidFinish(false, true);
  }
  o.hidden = false;
  document.getElementById('rres').hidden = true;
  raidHud(true);
  R.last = performance.now();
  const loop = now => {
    if (!R) return;
    const dt = Math.min(0.05, (now - R.last) / 1000);
    R.last = now;
    for (let i = 0; i < R.speed; i++) raidStep(dt);
    raidDraw();
    R.hudT -= dt;
    if (R.hudT <= 0) {
      raidHud();
      R.hudT = 0.1;
    }
    R.raf = requestAnimationFrame(loop);
  };
  R.raf = requestAnimationFrame(loop);
}
function raidHud(full) {
  if (!R) return;
  const g = id => document.getElementById(id);
  const left = R.gobs.length - R.killed,
    fr = R.map.camps.filter(k => k.freed).length;
  g('rtop').innerHTML =
    `<b>🏚️ Goblin-held town</b><span>👺 ${left}/${R.gobs.length}</span><span>🚩 ${fr}/${R.map.camps.length} districts</span><span class="rlv">Goblin strength: level ${R.LS}</span>`;
  g('rparty').innerHTML = R.units
    .map(
      u =>
        `<div class="rpm ${u.dead ? 'dead' : ''}"><span class="rpi" style="background:${RCOL[u.c.role]}">${RI[u.c.role]}</span><div class="rpb"><div class="rpn"><b>${u.name}</b><small>${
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
  if (R.over && full) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${R.killed >= R.gobs.length ? '🚩 Town liberated!' : 'Retreat'}</h2><p>${R.result}</p><button class="pb" id="rdone">Return to town</button>`;
    g('rdone').onclick = raidClose;
  }
}

// ---------- drawing (all original, procedural art) ----------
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
  const x = cv.getContext('2d'),
    sc = (cw / RAID.view) * dpr,
    vh = (ch * dpr) / sc;
  // Camera follows the living party.
  const al = raidAlive().length ? raidAlive() : R.units;
  const tx = al.reduce((a, u) => a + u.x, 0) / al.length,
    ty = al.reduce((a, u) => a + u.y, 0) / al.length - vh * 0.12;
  R.cam.x += (tx - R.cam.x) * 0.08;
  R.cam.y += (ty - R.cam.y) * 0.08;
  R.cam.x = rclamp(R.cam.x, RAID.view / 2, RAID.w - RAID.view / 2);
  R.cam.y = rclamp(R.cam.y, vh / 2, RAID.h - vh / 2);
  const ox = R.cam.x - RAID.view / 2,
    oy = R.cam.y - vh / 2,
    vis = (px, py, m) => px > ox - m && px < ox + RAID.view + m && py > oy - m && py < oy + vh + m;
  x.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  // Scorched ground.
  x.fillStyle = '#4a3d31';
  x.fillRect(ox, oy, RAID.view, vh);
  R.map.patches.forEach(p => {
    if (!vis(p.x, p.y, p.r)) return;
    x.fillStyle = p.d < 0.5 ? 'rgba(30,24,20,.35)' : 'rgba(110,96,70,.25)';
    x.beginPath();
    x.ellipse(p.x, p.y, p.r, p.r * 0.6, 0, 0, 7);
    x.fill();
  });
  // Cobbled road through the districts.
  x.lineCap = 'round';
  x.lineJoin = 'round';
  [
    ['#2f2720', 64],
    ['#7b6d5c', 54],
  ].forEach(([c, w]) => {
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
  // Plazas.
  R.map.camps.forEach(k => {
    if (!vis(k.x, k.y, 120)) return;
    x.fillStyle = '#6d604f';
    x.beginPath();
    x.arc(k.x, k.y, 95, 0, 7);
    x.fill();
    x.strokeStyle = 'rgba(30,24,20,.4)';
    x.lineWidth = 3;
    x.stroke();
  });
  // Broken town wall and gate at the south edge.
  if (vis(RAID.w / 2, RAID.h - 20, 500)) {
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
  // Town hall at the north end.
  const th = R.map.camps[R.map.camps.length - 1];
  if (vis(th.x, th.y - 150, 200)) {
    x.fillStyle = th.freed ? '#7c6a55' : '#3a302a';
    x.fillRect(th.x - 130, th.y - 230, 260, 110);
    x.strokeStyle = '#a19582';
    x.lineWidth = 8;
    x.strokeRect(th.x - 130, th.y - 230, 260, 110);
    x.fillStyle = '#2a231e';
    x.fillRect(th.x - 25, th.y - 150, 50, 30);
  }
  // Fires in districts still held by goblins.
  R.map.fires.forEach(f => {
    if (R.map.camps[f.camp].freed || !vis(f.x, f.y, 40)) return;
    const fl = Math.sin(R.t * 9 + f.p) * 0.5 + 0.5;
    const g = x.createRadialGradient(f.x, f.y, 2, f.x, f.y, 34);
    g.addColorStop(0, 'rgba(255,190,80,.55)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(f.x, f.y, 34, 0, 7);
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
    if (!k.freed || !vis(k.x, k.y, 120)) return;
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
  // Fallen goblins.
  R.gobs.forEach(g => {
    if (!g.dead || !vis(g.x, g.y, 20)) return;
    x.fillStyle = 'rgba(40,60,30,.55)';
    x.beginPath();
    x.ellipse(g.x, g.y + 4, 9, 4, 0, 0, 7);
    x.fill();
  });
  // Goblins.
  R.gobs.forEach(g => {
    if (g.dead || !vis(g.x, g.y, 30)) return;
    const r = g.boss ? 17 : 10,
      bob = Math.sin(g.wob) * (g.aggro ? 1.5 : 0.6);
    x.fillStyle = 'rgba(0,0,0,.3)';
    x.beginPath();
    x.ellipse(g.x, g.y + r * 0.8, r, r * 0.4, 0, 0, 7);
    x.fill();
    x.fillStyle = g.hitT > 0.07 ? '#c8e89a' : g.boss ? '#4e7a2e' : '#6f9e3a';
    x.beginPath();
    x.moveTo(g.x - r * 0.8, g.y - r * 0.3 + bob);
    x.lineTo(g.x - r * 1.7, g.y - r * 0.9 + bob);
    x.lineTo(g.x - r * 0.5, g.y - r * 0.9 + bob);
    x.moveTo(g.x + r * 0.8, g.y - r * 0.3 + bob);
    x.lineTo(g.x + r * 1.7, g.y - r * 0.9 + bob);
    x.lineTo(g.x + r * 0.5, g.y - r * 0.9 + bob);
    x.fill();
    x.beginPath();
    x.arc(g.x, g.y + bob, r, 0, 7);
    x.fill();
    x.fillStyle = '#ffdf3a';
    x.fillRect(g.x - r * 0.45, g.y - r * 0.2 + bob, r * 0.25, r * 0.2);
    x.fillRect(g.x + r * 0.2, g.y - r * 0.2 + bob, r * 0.25, r * 0.2);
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
  });
  // Shadow clones.
  R.clones.forEach(k => {
    if (!vis(k.x, k.y, 30)) return;
    x.globalAlpha = 0.55;
    x.fillStyle = k.hitT > 0 ? '#fff' : '#3b2d52';
    x.beginPath();
    x.arc(k.x, k.y, 13, 0, 7);
    x.fill();
    x.strokeStyle = '#b69cff';
    x.lineWidth = 2;
    x.stroke();
    x.globalAlpha = 1;
  });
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
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.ellipse(u.x, u.y + 10, 12, 5, 0, 0, 7);
    x.fill();
    if (u.state === 'retreat') {
      x.strokeStyle = 'rgba(125,255,168,.6)';
      x.lineWidth = 2;
      x.beginPath();
      x.arc(u.x, u.y, 17, 0, 7);
      x.stroke();
    }
    x.globalAlpha = u.hid > 0 ? 0.3 : 1;
    x.fillStyle = u.hitT > 0 ? '#fff' : RCOL[u.c.role];
    x.beginPath();
    x.arc(u.x, u.y, 13, 0, 7);
    x.fill();
    x.strokeStyle = '#f5efe6';
    x.lineWidth = 2.5;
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
  });
  // Effects.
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
  x.font = 'bold 11px sans-serif';
  x.textAlign = 'center';
  R.txt.forEach(t => {
    x.globalAlpha = Math.min(1, t.t * 2);
    x.fillStyle = '#000';
    x.fillText(t.s, t.x + 1, t.y + 1);
    x.fillStyle = t.col;
    x.fillText(t.s, t.x, t.y);
  });
  x.globalAlpha = 1;
  // Rally glow over the whole party.
  if (R.rally > 0) {
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = 'rgba(255,211,77,.07)';
    x.fillRect(0, 0, cv.width, cv.height);
  }
}
