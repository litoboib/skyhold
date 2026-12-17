// Dungeon combat: monsters, elemental matchups, battle results, relics and level climbs.
// The battles themselves run in raid.js.
function mon(L) {
  const g = Math.pow(1.1, L - 1),
    bn = L % 5 === 0;
  return {
    bn,
    name: MON[Math.floor((L - 1) / 10) % 5],
    count: 30 + 2 * (L - 1) + (bn ? 10 : 0),
    hp: Math.round(18 * g * (bn ? 1.7 : 1)),
    atk: 3.2 * g * (bn ? 1.45 : 1),
  };
}
const seenL = L => !!(S.seen && S.seen[L]);
const elMul = (el, mn) => (MWEAK[mn][0] === el ? 1.5 : MWEAK[mn][1] === el ? 0.6 : 1);
const elInfo = el => ({
  good: Object.keys(MWEAK).filter(m => MWEAK[m][0] === el),
  bad: Object.keys(MWEAK).filter(m => MWEAK[m][1] === el),
});
function matchupHtml(mn) {
  const [w, r] = MWEAK[mn],
    mg = S.champs.filter(c => c.el);
  return `<p class="pn">${mn} are weak to ${ELS[w].e} ${ELS[w].n} and resist ${ELS[r].e} ${ELS[r].n}.${mg.length ? ' Your mages: ' + mg.map(c => ELS[c.el].e + (elMul(c.el, mn) > 1 ? '✓' : elMul(c.el, mn) < 1 ? '✗' : '')).join(' ') : ''}</p>`;
}
function runResult(w, team, L) {
  const dead = team.filter(t => t.hp <= 0),
    k = dead.length,
    cl = v => Math.max(0, Math.min(100, v));
  if (k) {
    S.fallen = (S.fallen || []).concat(dead.map(t => ({ n: t.name, r: t.cls || ROLE[t.role], L })));
    const dn = new Set(dead.map(t => t.name));
    S.champs = S.champs.filter(c => !dn.has(c.name));
  }
  const rec = [];
  let had = false;
  S.stash = S.stash || [];
  dead.forEach(t => {
    const it = Object.values(t.eq || {})
      .concat(t.inv || [])
      .filter(Boolean);
    if (!it.length) return;
    had = true;
    if (Math.random() >= 0.25) return;
    const got = it.sort(() => Math.random() - 0.5).slice(0, 1 + rnd(it.length));
    S.stash.push(...got);
    rec.push(
      got.length === it.length && it.length > 1
        ? `all of ${t.name}'s gear`
        : `${got.length} of ${t.name}'s ${it.length} item${it.length > 1 ? 's' : ''}`,
    );
  });
  const grief = [].concat(...dead.map(t => griefFor(t.name, 1)));
  bondPairs(S.champs, w ? 6 : 3);
  S.champs.forEach(c => {
    if (w) c.wins = (c.wins || 0) + 1;
    c.hap = cl((c.hap ?? 50) + (w ? 5 : -8) - 4 * k);
    c.rs = cl((c.rs ?? 50) + (w ? (k ? 2 : 6) : -4) - 5 * k);
  });
  (S.bench || []).forEach(c => {
    const f = k * 8 * Math.max(0.4, 1 - 0.1 * (c.star - 1) - 0.01 * ((c.lv || 1) - 1));
    c.rs = cl((c.rs ?? 50) - f + (w && !k ? 2 : 0));
  });
  allC().forEach(c => {
    if (c.legend === 'emberlyn') c.rs = Math.max(40, c.rs ?? 50);
  });
  const sc = S.champs.filter(fearful);
  if (sc.length) {
    S.champs = S.champs.filter(c => !fearful(c));
    S.bench = (S.bench || []).concat(sc);
  }
  const lv = [];
  S.champs.forEach(a =>
    S.champs.forEach(b => {
      if (a.name < b.name && relV(a.name, b.name) <= -30) {
        const l = (a.wins || 0) <= (b.wins || 0) ? a : b;
        if (!lv.some(x => x[0] === l)) lv.push([l, l === a ? b : a]);
      }
    }),
  );
  if (lv.length) {
    const ls = new Set(lv.map(x => x[0]));
    S.champs = S.champs.filter(c => !ls.has(c));
    S.bench = (S.bench || []).concat([...ls]);
  }
  let m = '';
  if (k)
    m += `Fallen: ${dead.map(t => t.name).join(', ')}. They will not return. ${rec.length ? `Survivors recovered ${rec.join(' and ')}; it's in your stash. ` : had ? 'Their gear was lost with them. ' : ''}Champions in town grow afraid.`;
  if (sc.length)
    m += ` ${sc.map(c => c.name).join(', ')} ${sc.length > 1 ? 'are' : 'is'} too afraid to keep fighting and left the party.`;
  if (grief.length) m += ' ' + grief.slice(0, 3).join(' ');
  if (lv.length)
    m +=
      ' ' +
      lv
        .map(
          x =>
            `${x[0].name} refuses to keep fighting beside their rival ${x[1].name} and left the party.`,
        )
        .join(' ');
  return m.trim();
}
const relicOf = L => RELICS[Math.min(9, Math.floor((L - 1) / 10))],
  relicAmt = L => (L % 10 === 0 ? 2 : 1);
function claimRelic(L) {
  S.relics = S.relics || {};
  S.firstDone = S.firstDone || [];
  if (S.firstDone.includes(L)) return '';
  S.firstDone.push(L);
  const r = relicOf(L),
    n = relicAmt(L);
  S.relics[r[0]] = (S.relics[r[0]] || 0) + n;
  return `First clear! Special reward: ${r[1]} ${r[2]} ×${n}.`;
}
function relicLine() {
  const o = S.relics || {},
    k = RELICS.filter(r => o[r[0]]);
  return k.length
    ? `<p style="font-size:14px;color:var(--mute);margin:6px 0 0">Dungeon relics: ${k.map(r => `<span title="${r[2]}">${r[1]} ${o[r[0]]}</span>`).join(' · ')}</p>`
    : '';
}
// Highest dungeon level the party can enter: one past what its least-climbed member has cleared.
function partyCap() {
  if (!S.champs.length) return S.unlocked || 1;
  return Math.min(S.unlocked || 1, Math.min(...S.champs.map(floorOf)) + 1);
}
// After a victory on level L, surviving members for whom L was their next level climb to it.
function climbFloor(team, L) {
  const up = [];
  team.forEach(t => {
    const c = t.hp > 0 && S.champs.find(x => x.name === t.name);
    if (c && floorOf(c) === L - 1 && (c.lv || 1) < MAX_LV) {
      setFloor(c, L);
      up.push(c);
    }
  });
  return up.length ? '⬆️ ' + up.map(c => `${c.name} reached Lv ${c.lv}`).join(', ') + '.' : '';
}
// Every dungeon level is fought in real time on the battle map (raid.js).
function fight(L) {
  if (busy || !S.champs.length || S.champs.length > PARTY_MAX || L > partyCap()) return;
  S.last = '';
  startDungeon(L);
}
