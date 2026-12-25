// A dungeon break, part of the game's rules (docs/PORTING.md): the town's own ground with its gate and
// walls, the waves that come at it, who defends, what a monster that gets through does, and how the
// defense ends. An ordinary battle starts in js/raid.js and ends in js/raidresults.js.
import { t } from './text.js';
import { BREAK, DUNGEON } from './dungeons.js';
import { SUPPORT } from './skills.js';
import { R, fewer, raidRng, rclamp, startBattle } from './raid.js';
import { emit } from './hooks.js';
import { RUN, S, save } from './core.js';
import { breakDamage, defFix, defenders, gBonus, isGuard } from './defenses.js';
import { backToWork, leaveJobs } from './posts.js';
import { famOf, mon } from './combat.js';
import { raidFinish, raidUsedLine } from './raidresults.js';
import { raidToast } from './raidfight.js';
import { raidMoveTo } from './raidmove.js';
import { griefFor } from './relationships.js';
import { lodgeFix } from './lodge.js';
import { bury, fellHow, gearHome } from './burial.js';

// ---------- dungeon break: defend the town ----------
// The field between the broken dungeon portal (top) and the town wall (bottom). Invaders come
// out of the portal in waves (each wave is a "camp") and march on the gate.
function defenseMap(count) {
  const rnd2 = raidRng(4242),
    W = 900,
    H = 1500,
    portal = { x: W / 2, y: 170 },
    gate = { x: W / 2, y: H - 250, half: 26, clearance: 24 },
    camps = [];
  const n = Math.max(1, Math.ceil(count / BREAK.wave));
  let left = count;
  for (let i = 0; i < n; i++) {
    const k = Math.round(left / (n - i));
    left -= k;
    camps.push({
      name: t('raid.wave', { n: i + 1 }),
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
export function startDefense() {
  if (RUN.busy || R || !S.breakQ || S.breakQ <= 0) return;
  const L = S.unlocked || 1,
    M = mon(L),
    T = famOf(M.name),
    map = defenseMap(Math.max(1, Math.ceil(M.count * BREAK.share))),
    team = defenders();
  if (!team.length) {
    // Nobody home: every invader gets through, as many as defenders would have met.
    const n = map.camps.reduce((all, k) => all + fewer(k.n), 0);
    S.breakQ--;
    delete S.brokeIn;
    S.report = t('raid.unguarded', { n, mon: M.name.toLowerCase(), dmg: breakDamage(1) });
    save();
    emit('redraw');
    return;
  }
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
  // Guards keep their post, for this is their work; a cook's or worker's waits for them.
  leaveJobs(team.filter(c => !isGuard(c.name)).map(c => c.name));
  // Whoever broke in before the game was closed is in: they are not fought again.
  const inside = R.gobs.slice(0, S.brokeIn || 0);
  inside.forEach(g => (g.dead = g.breach = true));
  R.map.camps.forEach(k => (k.freed = !R.gobs.some(g => !g.dead && g.camp === k.i)));
  R.breached = inside.length;
  R.speed = 0;
  if (inside.length === R.gobs.length) return raidFinish(true); // (nobody left to stop)
  R.brief = t('raid.brief', {
    n: R.gobs.length - inside.length,
    mon: M.name.toLowerCase(),
    seconds: BREAK.atGate,
  });
  emit('raid:hud', true);
}
// Opens the next waiting break battle, if any (called when nothing else is going on).
export function maybeDefend() {
  if ((S.breakQ ?? 0) > 0 && !RUN.busy && !R && S.started) startDefense();
}
// Unopposed invaders head for the nearest part of the closed doors. Hitting stone never counts.
export function raidAtGate(g, front, dt) {
  const gate = R.map.gate;
  if (g.y < front - 2 || Math.abs(g.x - gate.x) > gate.half) {
    // Stay inside the jamb by more than the two-pixel movement tolerance.
    const tx = rclamp(g.x, gate.x - gate.half + 3, gate.x + gate.half - 3);
    g.gateT = 0;
    raidMoveTo(g, tx, front, g.spd * BREAK.march * (g.slow > 0 ? SUPPORT.Slow : 1), dt);
    return;
  }
  const before = g.gateT || 0;
  g.face = Math.PI / 2;
  g.gateT = before + dt;
  if (g.gateT >= BREAK.atGate) raidBreach(g);
  else if (!before || Math.floor(before) < Math.floor(g.gateT))
    R.fx.push({ k: 'claw', x: g.x, y: front + 10, t: 0.15 });
}
// A monster that broke through the gate. It is written down at once (S.brokeIn), so that closing the game
// does not put it back outside; what they do to the town follows when the battle ends.
export function raidBreach(g) {
  g.dead = true;
  g.breach = true;
  R.breached++;
  if (!R.over) {
    S.brokeIn = R.breached;
    save();
  }
  if (!R.gobs.some(o => !o.dead && o.camp === g.camp)) R.map.camps[g.camp].freed = true;
  R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.6 });
  raidToast(t(R.breached > 1 ? 'raid.breachedMany' : 'raid.breachedOne', { n: R.breached }));
}
export function defenseFinish(retreat) {
  R.gobs.forEach(g => !g.dead && raidBreach(g));
  const N = R.gobs.length,
    B = R.breached,
    dmg = breakDamage(B / N);
  // Champions who fall defending the town are gone, but their gear is safe at home.
  const dead = bury(
    R.units.filter(u => u.dead).map(u => u.c),
    fellHow(R),
  );
  dead.forEach(gearHome);
  const grief = dead.flatMap(c => griefFor(c.name, 1));
  // Guards who held their post gain courage.
  R.units.forEach(u => {
    if (!u.dead && isGuard(u.name)) u.c.rs = Math.min(100, (u.c.rs ?? 50) + 5);
  });
  lodgeFix();
  defFix();
  S.breakQ = Math.max(0, (S.breakQ || 0) - 1);
  delete S.brokeIn;
  const head = !B
    ? t('raid.held', { n: N, mon: R.mon.toLowerCase() })
    : t(retreat ? 'raid.brokeInBack' : 'raid.brokeIn', {
        b: B,
        n: N,
        mon: R.mon.toLowerCase(),
        dmg,
      });
  R.result = [
    head,
    raidUsedLine(),
    dead.length ? t('raid.fallenDefending', { names: dead.map(c => c.name).join(', ') }) : '',
    grief.slice(0, 3).join(' '),
    S.breakQ ? t('raid.anotherWave') : '',
  ]
    .filter(Boolean)
    .join(' ');
  S.report = t('raid.brokeOpen', { head });
  RUN.busy = false;
  backToWork();
  save();
  emit('sound', B ? 'lose' : 'win');
  emit('raid:hud', true);
}
