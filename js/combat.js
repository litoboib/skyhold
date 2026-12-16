// Dungeon combat: monsters, elemental matchups, battle results, relics, the fight loop.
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
    if (c && floorOf(c) === L - 1 && c.lv < MAX_LV) {
      setFloor(c, L);
      up.push(c);
    }
  });
  return up.length ? '⬆️ ' + up.map(c => `${c.name} reached Lv ${c.lv}`).join(', ') + '.' : '';
}
function fight(L) {
  if (busy || S.champs.length !== 5 || L > partyCap()) return;
  S.report = '';
  S.last = '';
  busy = true;
  draw();
  const M = mon(L),
    dfe = Math.round(1.5 * Math.pow(1.1, L - 1) * (M.bn ? 1.5 : 1));
  const team = S.champs.map(c => {
    const s = stats(c),
      bm = bondMul(c, S.champs);
    return {
      ...c,
      ...s,
      hp: Math.round(s.hp * bm),
      atk: Math.round(s.atk * bm),
      max: Math.round(s.hp * bm),
      sh: 0,
    };
  });
  let queue = M.count,
    act = [],
    kills = 0,
    rounds = 0,
    pu = 0,
    saves = [],
    mins = [];
  const bf = { Fury: 0, Haste: 0, Ward: 0, Focus: 0, Edge: 0, Pierce: 0 },
    db = { Slow: 0, Hex: 0, Silence: 0, Wither: 0 };
  document.getElementById('battle').hidden = false;
  document.getElementById('bp').classList.remove('won');
  document.getElementById('battle').scrollIntoView({ block: 'nearest' });
  const log = t => (document.getElementById('log').textContent = t);
  function paint() {
    document.getElementById('bt').innerHTML =
      `<b>Level ${L}${M.bn ? ' · ⚠️ Bottleneck' : ''}</b> · weak to ${ELS[MWEAK[M.name][0]].e} · ${M.count - kills} ${M.name.toLowerCase()} left`;
    document.getElementById('eb').style.width = (100 * (M.count - kills)) / M.count + '%';
    document.getElementById('bp').innerHTML = team
      .map(
        c =>
          `<div class="ch" style="${c.hp <= 0 ? 'opacity:.4' : ''}"><div class="ic">${battleAvatar(c, RI[c.role])}</div><div class="bar"><i style="width:${Math.max(0, (100 * c.hp) / c.max)}%"></i></div></div>`,
      )
      .join('');
  }
  function end(win) {
    clearInterval(timer);
    document.getElementById('bp').classList.toggle('won', win);
    const f = (win ? 1 : 0.25) * (L % 5 === 0 ? 1.5 : 1),
      w = 1 + 0.1 * S.b.workshop;
    const g = {
      wood: Math.round((10 + 3 * L) * f * w),
      stone: Math.round((4 + 2 * L) * f * w),
      gold: Math.round((10 + 4 * L) * f * w),
    };
    for (const r in g) S.res[r] += g[r];
    if (win) {
      S.gear++;
      S.pop += 2;
      if (L === S.unlocked) {
        S.clearedAt = Date.now();
        if (L < 100) S.unlocked++;
      }
    }
    S.last = win ? 'win' : 'loss';
    save();
    busy = false;
    log(
      win
        ? `Victory. The champions return with 🪵${g.wood} 🪨${g.stone} 🪙${g.gold} and a new piece of gear.`
        : `Defeat. The champions retreat home with a quarter of the loot: 🪵${g.wood} 🪨${g.stone} 🪙${g.gold}.`,
    );
    draw();
  }
  {
    const e0 = end;
    end = function (w) {
      S.seen = S.seen || {};
      S.seen[L] = 1;
      if (w) drop(L);
      const fc = w ? claimRelic(L) : '';
      const up = w ? climbFloor(team, L) : '';
      const rm = runResult(w, team, L);
      e0(w);
      sfx(w ? 'win' : 'lose');
      document.getElementById('retreat').hidden = true;
      const xm = [up, fc, saves.length ? 'Heroic moments: ' + saves.slice(0, 3).join(' ') : '', rm]
        .filter(Boolean)
        .join(' ');
      if (xm) {
        const lg = document.getElementById('log');
        lg.textContent += ' ' + xm;
      }
    };
    document.getElementById('retreat').hidden = false;
    document.getElementById('retreat').onclick = () => {
      if (busy) end(false);
    };
  }
  const alive = () => team.filter(c => c.hp > 0);
  timer = setInterval(() => {
    rounds++;
    for (const k in bf) if (bf[k] > 0) bf[k]--;
    for (const k in db) if (db[k] > 0) db[k]--;
    if (rounds % 4 === 1)
      alive().forEach(u => {
        if (u.role === 'enhancer') {
          if (u.skill === 'Vigor')
            team.forEach(c => {
              if (c.hp > 0) c.sh = Math.max(c.sh, Math.ceil(c.max * 0.2));
            });
          else bf[u.skill] = 3;
        }
        if (u.role === 'sabotager') db[u.skill] = 3;
      });
    while (act.length < 5 && queue > 0) {
      act.push(M.hp);
      queue--;
    }
    if (!db.Wither) act = act.map(h => Math.min(M.hp, h + M.hp * 0.06));
    alive().forEach(c => {
      const n = 1 + (bf.Haste > 0 && Math.random() < 0.4 ? 1 : 0),
        cl = c.cls,
        rw = rangedOf(c);
      for (let j = 0; j < n && act.length; j++) {
        const shots = rw ? rw.shots : 1;
        for (let s = 0; s < shots && act.length; s++) {
          if (
            Math.random() >
            Math.min(1, 0.9 + (bf.Focus > 0 ? 0.1 : 0) + (cl === 'Archer' ? 0.1 : 0))
          )
            continue;
          let d =
            c.atk *
            (c.el ? elMul(c.el, M.name) : 1) *
            (bf.Fury > 0 ? 1.3 : 1) *
            (rw ? rw.hit : 1) *
            (c.legend === 'emberlyn' ? 2 - c.hp / c.max : 1);
          if (
            Math.random() <
            0.1 + (bf.Edge > 0 ? 0.2 : 0) + (cl === 'Assassin' ? 0.25 : 0) + ((rw && rw.crit) || 0)
          )
            d *= (cl === 'Assassin' ? 2.2 : 1.5) + (bf.Edge > 0 ? 0.5 : 0);
          let i = rnd(act.length);
          if (cl === 'Assassin') i = act.indexOf(Math.min(...act));
          act[i] -= Math.max(
            1,
            Math.round(
              d -
                (bf.Pierce > 0 || cl === 'Mage' || cl === 'Necromancer' || (rw && rw.pierce)
                  ? 0
                  : dfe),
            ),
          );
          if (cl === 'Mage')
            for (let q = 0; q < 2; q++) {
              const o = rnd(act.length);
              if (o !== i) act[o] -= Math.max(1, Math.round(d * 0.4));
            }
        }
      }
      const b4 = act.length;
      act = act.filter(h => h > 0);
      kills += b4 - act.length;
      if (cl === 'Necromancer')
        for (let q = 0; q < b4 - act.length; q++)
          if (mins.length < 3 && Math.random() < 0.3)
            mins.push({ hp: Math.round(M.hp * 0.6), atk: Math.max(2, Math.round(c.atk * 0.35)) });
    });
    mins.forEach(m => {
      if (!act.length) return;
      const i = rnd(act.length);
      act[i] -= m.atk;
    });
    {
      const b5 = act.length;
      act = act.filter(h => h > 0);
      kills += b5 - act.length;
    }
    act.forEach(() => {
      const a = alive();
      if (!a.length) return;
      if (Math.random() < (db.Slow > 0 ? 0.35 : 0)) return;
      if (Math.random() > (db.Hex > 0 ? 0.65 : 0.95)) return;
      if (mins.length && Math.random() < 0.4) {
        const m = mins[0];
        m.hp -= Math.max(1, Math.round(M.atk));
        if (m.hp <= 0) mins.shift();
        return;
      }
      const em = a.find(c => c.legend === 'emberlyn'),
        tk = em || a.find(c => c.role === 'tank'),
        t = tk && Math.random() < (em ? 0.7 : 0.5) ? tk : pick(a);
      let d = Math.max(1, Math.round(M.atk - t.def));
      if (t.legend === 'emberlyn') d = Math.max(1, Math.round(d * 0.75));
      if (db.Silence <= 0 && Math.random() < 0.2) d *= 2;
      if (bf.Ward > 0) d = Math.max(1, Math.round(d * 0.7));
      const ab = Math.min(t.sh, d);
      if (t.hp - (d - ab) <= 0 && !t.saved) {
        const bf = alive().find(o => o !== t && relV(o.name, t.name) >= 60 && o.hp > d);
        if (bf && Math.random() < 0.35) {
          t.saved = 1;
          bf.hp -= Math.round(d * 0.6);
          saves.push(`${bf.name} threw themselves in front of ${t.name}!`);
          relAdd(bf.name, t.name, 10);
          return;
        }
      }
      t.sh -= ab;
      t.hp -= d - ab;
    });
    const hl = alive().find(c => c.role === 'healer');
    if (hl) {
      const a = alive().sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
      a.hp = Math.min(a.max, a.hp + Math.round(hl.atk * 2.2));
    }
    if ((S.res.potion || 0) > 0 && pu < 3) {
      const t = alive().find(c => c.hp / c.max < 0.3);
      if (t) {
        t.hp = Math.min(t.max, t.hp + Math.round(t.max * 0.4));
        S.res.potion--;
        pu++;
      }
    }
    const fx = [
      ...Object.keys(bf).filter(k => bf[k] > 0),
      ...Object.keys(db).filter(k => db[k] > 0),
    ];
    log(
      'Round ' +
        rounds +
        ': ' +
        kills +
        ' of ' +
        M.count +
        ' defeated.' +
        (fx.length ? ' Active: ' + fx.join(', ') + '.' : '') +
        (pu ? ' Potions used: ' + pu + '.' : '') +
        (mins.length ? ' 💀 Minions: ' + mins.length + '.' : ''),
    );
    paint();
    if (!act.length && queue === 0) end(true);
    else if (!alive().length || team.filter(c => c.hp <= 0).length >= 3) end(false);
  }, 260);
  paint();
}
