// Champions: summoning, stats, classes, XP, the Units screen, skins, synthesizer, resolve, fallen, legends.
const vr = () => Math.round((0.9 + Math.random() * 0.2) * 100) / 100;
function newName() {
  S.used = S.used || [];
  let n,
    i = 0;
  do {
    n = pick(SYL1) + pick(SYL2);
    i++;
  } while (S.used.includes(n) && i < 500);
  if (S.used.includes(n)) n += ' ' + (S.used.length + 1);
  S.used.push(n);
  return n;
}
function tierRoll() {
  const w = [40, 28, 18, 10, 4];
  let r = rnd(100),
    i = 0;
  while (r >= w[i]) {
    r -= w[i];
    i++;
  }
  return i;
}
// The first party of a town: the hero (js/hero.js) and four champions who answer their call.
// The party always holds a tank, a healer and a damage dealer.
function summon(hero) {
  const roles = [
    'tank',
    'healer',
    'damage',
    pick(['tank', 'healer', 'damage']),
    pick(['tank', 'healer', 'damage']),
  ];
  if (hero) {
    const i = roles.indexOf(hero.role);
    roles.splice(i >= 0 ? i : roles.length - 1, 1);
  }
  roles.sort(() => Math.random() - 0.5);
  const big = rnd(roles.length);
  S.champs = roles.map((role, i) =>
    i === big
      ? { name: newName(), role, star: 3, tier: 3, v: vr() }
      : { name: newName(), role, star: 1 + rnd(2), tier: tierRoll(), v: vr() },
  );
  S.champs.forEach(addCls);
  if (hero) S.champs.unshift(hero);
  S.started = true;
  S.clearedAt = Date.now();
  save();
  draw();
}
// Base stat multiplier from stars. Promoted champions (c.born = star they were summoned at)
// get only PROMO_SHARE of the gain, so a summoned champion of the same star is stronger.
function starMul(c) {
  const b = c.born ?? c.star;
  return STAR[b] + PROMO_SHARE * (STAR[c.star] - STAR[b]);
}
function stats(c) {
  const m =
      starMul(c) *
      MULT[c.tier] *
      (c.v || 1) *
      (1 + LV_BONUS * ((c.lv || 1) - 1)) *
      mood(c).m *
      ((c.rs ?? 50) >= 70 ? 1.05 : 1),
    b = BASE[c.role];
  const k = CLS[c.cls] || { hp: 1, atk: 1, def: 0 };
  const q = eqBonus(c);
  return {
    hp: Math.round(b.hp * m * k.hp * (1 + 0.06 * S.b.barracks)) + q.hp,
    atk: Math.round(b.atk * m * k.atk * (1 + 0.06 * S.b.forge)) + q.atk,
    def: Math.round(b.def * m) + k.def + q.def,
  };
}
// Picks a healer's own set of spells: always at least one that heals a single ally quickly.
function pickHeals(c) {
  const ids = Object.keys(HEAL_SKILLS).sort(() => Math.random() - 0.5),
    n = Math.min(ids.length, HEAL_LEARN[c.star] || 2),
    out = ids.slice(0, n);
  if (!out.some(id => ['instant', 'cast'].includes(HEAL_SKILLS[id].type))) {
    const q = ids.find(id => HEAL_SKILLS[id].type === 'instant');
    if (q) out[n - 1] = q;
  }
  return out;
}
function addCls(c) {
  if (c.role === 'healer' && !c.heals) c.heals = pickHeals(c);
  if (!c.pers) c.pers = pick(Object.keys(PERS));
  if (c.soc == null)
    c.soc = Math.max(
      5,
      Math.min(
        95,
        30 +
          rnd(41) +
          (c.pers === 'Cheerful' || c.pers === 'Kind'
            ? 15
            : c.pers === 'Loner' || c.pers === 'Shy'
              ? -20
              : 0),
      ),
    );
  if (c.role === 'damage' && !c.cls) c.cls = pick(CLASSES);
  if (c.cls === 'Mage' && !c.el) c.el = pick(Object.keys(ELS));
  if (c.rs == null) c.rs = 35 + rnd(31) + c.star * 3;
  if (c.role === 'damage' && !c.dskills) c.dskills = pickDps(c);
}
// A mage's elemental path, with which spells they know right now.
function magePath(c) {
  const path = c.cls === 'Mage' && c.el && MAGE_SPELLS[c.el];
  if (!path) return [];
  const eff = (c.lv || 1) + (c.star - 1) * MAGE_HEADSTART;
  return path.map(sp => ({ ...sp, known: eff >= sp.lv }));
}
// Picks a damage dealer's own random skills, from those that suit melee or ranged fighters.
function pickDps(c) {
  const style = c.cls === 'Brawler' || c.cls === 'Assassin' ? 'melee' : 'ranged',
    ids = Object.keys(DPS_SKILLS)
      .filter(id => DPS_SKILLS[id].for.includes(style) || DPS_SKILLS[id].for.includes(c.cls))
      .sort(() => Math.random() - 0.5);
  return ids.slice(0, Math.min(ids.length, DPS_LEARN[c.star] || 1));
}
function summonOne() {
  S.bench = S.bench || [];
  const cost = SUMMON_GOLD;
  if (busy || S.res.gold < cost || S.bench.length >= 10) return;
  S.res.gold -= cost;
  if (legendFree('emberlyn') && Math.random() < 0.015) {
    S.bench.push(makeLegend('emberlyn'));
    S.legendNew = true;
    save();
    draw();
    return;
  }
  const role = pick(['tank', 'healer', 'damage', 'enhancer', 'sabotager']);
  const c = { name: newName(), role, star: rollStar(), tier: tierRoll(), v: vr(), fl: 0, lv: 1 };
  if (SKILLS[role]) c.skill = pick(SKILLS[role]);
  addCls(c);
  S.bench.push(c);
  save();
  draw();
}
// Current summon odds as [[stars, percent], ...], given how deep the dungeon is unlocked.
function starOdds() {
  const hi = SUMMON_ODDS.high.filter(h => (S.unlocked || 1) >= h.at).map(h => [h.star, h.pct]),
    rest = 100 - hi.reduce((a, h) => a + h[1], 0),
    tot = SUMMON_ODDS.base.reduce((a, b) => a + b[1], 0);
  return SUMMON_ODDS.base.map(([s, p]) => [s, (p * rest) / tot]).concat(hi);
}
function rollStar() {
  let r = Math.random() * 100;
  for (const [s, p] of starOdds()) {
    if (r < p) return s;
    r -= p;
  }
  return 1;
}
// Dungeon climb: c.fl is the highest dungeon level this champion has cleared themselves.
const floorOf = c => c.fl || 0;
function setFloor(c, f) {
  c.fl = f;
  c.lv = Math.min(MAX_LV, f + 1);
}
// One-time upgrade of saves from before personal climbs. Party 1 members get credit for the
// levels already cleared; reserve champions keep their current level.
function climbFix() {
  if (S.climbV) return;
  allC().forEach(c => {
    const party = S.champs.includes(c) ? (S.unlocked || 1) - 1 : 0;
    setFloor(c, Math.min(MAX_LV - 1, Math.max((c.lv || 1) - 1, party)));
    delete c.xp;
  });
  S.climbV = 1;
}
function allUnits() {
  return S.champs
    .map((c, i) => ({ c, loc: 'Party', i }))
    .concat((S.bench || []).map((c, i) => ({ c, loc: 'Reserve', i })));
}
function unitsHtml() {
  const u = allUnits();
  if (!u.length) return '<p>No champions yet. Summon your first 5 from the Town tab.</p>';
  if (usel >= u.length) usel = 0;
  const x = u[usel],
    c = x.c,
    s = stats(c),
    k = c.cls,
    sub = c.cls || c.skill;
  const crit = 10 + (k === 'Assassin' ? 25 : 0) + Math.round(100 * ((rangedOf(c) || {}).crit || 0)),
    acc = 90 + (k === 'Archer' ? 10 : 0),
    d = DESC[sub] || ROLED[c.role] || '';
  const row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`;
  const uc = (y, j) =>
    `<button class="ch ${j === usel ? 'on' : ''} ${usw && y.loc !== x.loc ? 'tg' : ''}" data-u="${j}"><div class="ic">${ico(y.c)}</div><b>${heroTag(y.c)}${y.c.name}</b><div class="st">${'★'.repeat(y.c.star)}</div><small>${fearful(y.c) ? '😨 ' : ''}${y.c.grief ? '🖤 ' : ''}Lv ${y.c.lv || 1} · ${y.c.el ? ELS[y.c.el].e + ' ' : ''}${y.c.cls || y.c.skill || ROLE[y.c.role]}</small></button>`;
  return `${S.started && !heroOf() && !S.heroName ? '<button class="cta hmk" data-mkhero="1">👑 Create your hero</button>' : ''}<h2 style="margin:0 0 6px">Party 1 · main party</h2><div class="party">${u.map((y, j) => (y.loc === 'Party' ? uc(y, j) : '')).join('')}${'<div class="ch rm empty"><div class="ic">➕</div><small>Empty</small></div>'.repeat(Math.max(0, 5 - S.champs.length))}</div><h2 style="margin:12px 0 6px">Reserve</h2>${u.some(y => y.loc === 'Reserve') ? `<div class="party">${u.map((y, j) => (y.loc === 'Reserve' ? uc(y, j) : '')).join('')}</div>` : '<p style="color:var(--mute);font-size:14px;margin:0">No reserve champions yet. Summon more from the Town tab.</p>'}
 <div class="dt">${c.legend ? `<div class="splw"><img class="splash" src="${LEG[c.legend].img}" alt="${c.name} splash art"></div>` : ''}<h2 style="margin:0 0 2px">${ico(c)} ${heroTag(c)}${c.name}</h2><div style="color:var(--mute);font-size:14px;margin-bottom:8px">${c.hero ? '<b class="hyou">Your hero</b> · ' : ''}${'★'.repeat(c.star)} · ${ROLE[c.role]}${sub ? ' · ' + (c.el ? ELS[c.el].e + ' ' + ELS[c.el].n + ' ' + sub : sub) : ''} · ${x.loc}</div>
 <div class="stb" role="tablist">${[
   ['combat', 'Combat'],
   ['social', 'Social'],
   ['skills', 'Skills'],
   ['gear', 'Gear'],
   ['skins', 'Skins'],
 ]
   .map(
     ([q, l]) =>
       `<button role="tab" aria-selected="${utab === q}" data-ut="${q}" class="${utab === q ? 'on' : ''}">${l}</button>`,
   )
   .join(
     '',
   )}</div>${utab === 'skins' ? skinsHtml(c) : utab === 'skills' ? skillsHtml(c) : utab === 'gear' ? invHtml(c) : utab === 'social' ? socialHtml(c, row) : combatHtml(c, s, row, crit, acc, d) + promoHtml(c)}<button class="cta" id="sw" ${busy || !(S.bench || []).length ? 'disabled' : ''}>${usw ? 'Cancel swap' : x.loc === 'Reserve' ? (S.champs.length < 5 ? 'Add to Party 1' : 'Swap into Party 1') : 'Swap out of Party 1'}</button>
 <p style="font-size:12.5px;color:var(--mute);margin:8px 0 0">${usw ? 'Now tap a ' + (x.loc === 'Party' ? 'reserve' : 'party') + ' champion.' : 'Stats include Forge, Barracks and gear bonuses.'}</p></div>`;
}
function ico(c) {
  const k = SKINS.find(x => x.id === c.skin);
  if (c.legend && !k) return avatar(c, `<img class="pic" src="${LEG[c.legend].img}" alt="">`);
  return avatar(c, k ? k.e : RI[c.role]);
}
function skinsHtml(c) {
  const own = SKINS.filter(k => k.r === c.role && (S.skins || []).includes(k.id));
  const sc = (id, e, n, bg) => {
    const on = (c.skin || 'default') === id;
    return `<button class="skc ${on ? 'on' : ''}" data-skin="${id}" aria-pressed="${on}"><span class="skb" style="background:${bg}" aria-hidden="true">${e}</span><b>${n}</b><small>${on ? 'Equipped' : 'Tap to equip'}</small></button>`;
  };
  return `<div class="skg">${sc('default', RI[c.role], 'Default', 'var(--line)')}${own.map(k => sc(k.id, k.e, k.n, k.c)).join('')}<button class="skc lk" data-gostore="1"><span class="ski" aria-hidden="true">🛒</span><b>Get more skins</b><small>Open the store</small></button></div>`;
}
const maxLv = () => MAX_LV;
// Star essence a champion dissolves into: more for higher stars, better tiers and deeper climbs.
function essOf(f) {
  return Math.round(20 * f.star * f.star * (1 + 0.25 * (f.tier || 0)) + floorOf(f) * 5);
}
function synthHtml() {
  const u = allUnits(),
    byN = n => u.find(y => y.c.name === n);
  syF = syF.filter(n => byN(n) && byN(n).loc === 'Reserve' && !isOut(n));
  const card = (y, a, on) =>
    `<button class="ch ${on ? 'on' : ''}" ${a} aria-pressed="${on}"><div class="ic">${ico(y.c)}</div><b>${y.c.name}</b><div class="st">${'★'.repeat(y.c.star)}</div><small>Lv ${y.c.lv || 1} · ✨${essOf(y.c)}</small></button>`;
  let h = `<div class="sth"><h2 style="margin:0">Unit synthesizer</h2><button class="chip" id="syb">‹ Back to town</button></div><p class="syp">Dissolve spare champions into ✨ star essence. Higher stars, better tiers and deeper climbs give more. Star essence will be used to promote champions in a later update.</p>${sym ? `<div class="dt" style="margin:0 0 8px">${sym}</div>` : ''}<p class="syp">You have <b>✨ ${Math.floor(S.res.essence || 0)}</b> star essence.</p>`;
  // Never the hero: the town would fall with them.
  const rs = u.filter(y => y.loc === 'Reserve' && !isOut(y.c.name) && !y.c.hero);
  h +=
    '<h2>Champions to dissolve</h2>' +
    (rs.length
      ? `<div class="party">${rs.map(y => card(y, `data-syf="${y.c.name}"`, syF.includes(y.c.name))).join('')}</div>`
      : '<p class="syp">Only reserve champions can be dissolved. Summon more from the summoning chamber.</p>');
  const gain = syF.reduce((a, n) => a + essOf(byN(n).c), 0);
  h += `<div class="dt"><b>Essence gained: ✨ ${gain}</b><button class="cta" id="sygo" ${!syF.length || busy ? 'disabled' : ''}>${syc ? `Tap again to dissolve ${syF.length} champion${syF.length > 1 ? 's' : ''}` : 'Synthesize'}</button><p class="syp">Dissolved champions are gone for good. Their gear moves to your stash.</p></div>`;
  return h;
}
function bindSynth(el) {
  el.querySelector('#syb').onclick = () => {
    tab = 'town';
    syc = false;
    sym = '';
    draw();
  };
  el.querySelectorAll('[data-syf]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.syf;
        syF = syF.includes(n) ? syF.filter(x => x !== n) : syF.concat(n);
        syc = false;
        sym = '';
        draw();
      }),
  );
  const go = el.querySelector('#sygo');
  if (go)
    go.onclick = () => {
      if (!syc) {
        syc = true;
        draw();
        return;
      }
      synth();
    };
}
function synth() {
  if (busy || !syF.length) return;
  let gain = 0;
  S.stash = S.stash || [];
  const n = syF.length,
    gm = [];
  syF.forEach(nm => {
    const i = S.bench.findIndex(c => c.name === nm);
    if (i < 0) return;
    const f = S.bench[i];
    gm.push(...griefFor(nm, 0.5));
    gain += essOf(f);
    Object.values(f.eq || {}).forEach(it => {
      if (it) S.stash.push(it);
    });
    (f.inv || []).forEach(it => {
      if (it) S.stash.push(it);
    });
    S.bench.splice(i, 1);
  });
  S.res.essence = (S.res.essence || 0) + gain;
  sym =
    `${n} champion${n > 1 ? 's' : ''} dissolved into ✨ ${gain} star essence.` +
    (gm.length ? ' ' + gm.slice(0, 2).join(' ') : '');
  syF = [];
  syc = false;
  save();
  draw();
}
function resolve(c) {
  const r = Math.max(c.legend === 'emberlyn' ? 40 : 0, c.rs ?? 50);
  return r >= 70
    ? { e: '🔥', n: 'Determined' }
    : r >= 40
      ? { e: '🛡️', n: 'Steady' }
      : r >= 20
        ? { e: '😟', n: 'Shaken' }
        : { e: '😨', n: 'Fearful' };
}
const fearful = c => c.legend !== 'emberlyn' && (c.rs ?? 50) < 20;
function resolveTxt(c) {
  const r = resolve(c);
  return r.e + ' ' + Math.round(c.rs ?? 50) + ' · ' + r.n;
}
function fallenHtml() {
  const f = S.fallen || [];
  if (!f.length) return '';
  return `<h2>Fallen champions</h2><p class="syp">${f
    .slice(-20)
    .reverse()
    .map(x => `🪦 ${x.n}, ${x.r}, ${x.town ? 'fell defending the town' : 'fell on level ' + x.L}`)
    .join('<br>')}</p>`;
}
function skillsHtml(c) {
  const bar = (h, per, l) =>
    `<div class="hb" style="height:6px;margin-top:3px"><i style="width:${l >= 10 ? 100 : Math.round((100 * (h % per)) / per)}%;background:var(--acc)"></i></div>`;
  const gr = Object.keys(SKI)
    .map(k => {
      const h = (c.gs || {})[k] || 0,
        l = gLv(c, k);
      return `<tr><td>${SKI[k]} ${SKN[k]}${aff(c, k) > 1 ? ' <span style="color:var(--mute);font-weight:400">· talent</span>' : ''}${bar(h, 6, l)}</td><td>Lv ${l}</td></tr>`;
    })
    .join('');
  const wr = Object.keys(SKL)
    .filter(k => k !== 'arcane' || TOWER.classes.includes(c.cls))
    .map(k => {
      const h = (c.sk || {})[k] || 0,
        l = jLv(c, k);
      return `<tr><td>${SKL[k].e} ${SKL[k].n}${bar(h, 24, l)}</td><td>Lv ${l}</td></tr>`;
    })
    .join('');
  const hs = (c.heals || []).filter(id => HEAL_SKILLS[id]);
  const mp = magePath(c);
  const mage = mp.length
    ? `<h2 style="margin:4px 0 6px">${ELS[c.el].e} ${ELS[c.el].n} path</h2><table>${mp.map(sp => `<tr style="${sp.known ? '' : 'opacity:.55'}"><td>${sp.known ? '🔮' : '🔒'} ${sp.n}</td><td>${sp.d} <span style="color:var(--mute)">${sp.known ? sp.mp + ' mana' : 'Unlocks at Lv ' + Math.max(1, sp.lv - (c.star - 1) * MAGE_HEADSTART)}</span></td></tr>`).join('')}</table>`
    : '';
  const ds = (c.dskills || []).filter(id => DPS_SKILLS[id]);
  const dps = ds.length
    ? `<h2 style="margin:4px 0 6px">Combat skills</h2><table>${ds.map(id => `<tr><td>⚔️ ${DPS_SKILLS[id].n}</td><td>${DPS_SKILLS[id].d} <span style="color:var(--mute)">${DPS_SKILLS[id].mp} mana</span></td></tr>`).join('')}</table>`
    : '';
  const heal = hs.length
    ? `<h2 style="margin:4px 0 6px">Healing spells</h2><table>${hs.map(id => `<tr><td>💚 ${HEAL_SKILLS[id].n}</td><td>${HEAL_SKILLS[id].d} <span style="color:var(--mute)">${HEAL_SKILLS[id].mp} mana · ${HEAL_SKILLS[id].type === 'group' ? 'radius' : 'reach'} ${HEAL_SKILLS[id].range || RAID.healRange}</span></td></tr>`).join('')}</table>`
    : '';
  return (
    heal +
    mage +
    dps +
    `<h2 style="margin:4px 0 6px">Gathering</h2><table>${gr}</table><p class="syp">Trained on Wildgate expeditions, about a level per 6 hours gathered. Higher levels bring back more.</p><h2 style="margin:12px 0 6px">Crafts and duties</h2><table>${wr}</table><p class="syp">Trained on the job: a level per 24 hours worked, up to level 10. Current job: <b>${jobTxt(c)}</b>.</p><p class="syp">${Object.values(
      SKL,
    )
      .map(x => x.e + ' ' + x.fx)
      .join('<br>')}</p>`
  );
}
function makeLegend(id) {
  const L = LEG[id],
    c = {
      name: L.name,
      legend: id,
      role: L.role,
      star: 6,
      tier: 4,
      v: 1.05,
      rs: 75,
      hap: 60,
      pers: 'Hot-headed',
      soc: 55,
    };
  S.used = S.used || [];
  S.used.push(L.name);
  addCls(c);
  ensureInv(c);
  return c;
}
const legendFree = id =>
  !allC().some(x => x.legend === id) && !(S.fallen || []).some(f => f.n === LEG[id].name);
function codexHtml() {
  return `<details class="codex"><summary>📜 Legends codex</summary>${Object.entries(LEG)
    .map(([id, L]) => {
      const own = allC().some(x => x.legend === id),
        gone = (S.fallen || []).some(f => f.n === L.name);
      return `<div class="lgc"><div class="splw"><img class="splash" src="${L.img}" alt="${L.name}, ${L.title}, splash art"></div><h2 style="margin:0">${L.name}</h2><div class="syp" style="margin:2px 0 6px"><span class="st" style="color:#c58a14">${'★'.repeat(6)}</span> · ${ROLE[L.role]} · ${L.title} · <b>${own ? 'In your roster' : gone ? 'Fallen' : 'Not yet summoned'}</b></div><p style="font-size:14px;margin:0 0 6px">${L.bio}</p><b style="font-size:14px">Abilities</b><ul>${L.kit.map(k => `<li><b>${k[0]}:</b> ${k[1]}</li>`).join('')}</ul><b style="font-size:14px">Voice lines</b><ul>${L.lines.map(x => `<li>${x}</li>`).join('')}</ul>${own || gone ? '' : '<p class="syp">Has a small chance to answer any single summon at the summoning chamber.</p>'}</div>`;
    })
    .join('')}</details>`;
}
function combatHtml(c, s, row, crit, acc, d) {
  const k = c.cls,
    m = mood(c),
    cd = k === 'Assassin' ? 220 : 150,
    mx = (c.lv || 1) >= MAX_LV;
  return `<table>${c.born ? row('Stars', c.star + '★ · promoted from ' + c.born + '★') : ''}${row('Level', (c.lv || 1) + ' / ' + MAX_LV + (mx ? ' (max)' : ''))}${row('Dungeon climb', floorOf(c) ? 'Cleared level ' + floorOf(c) : 'Not started') + (mx ? '' : ` · next level: clear dungeon level ${floorOf(c) + 1}`)}${row('Health', s.hp)}${row('Damage', s.atk)}${row('Defense', s.def)}${row('Accuracy', acc + '%')}${row('Crit chance', crit + '%')}${row('Crit damage', cd + '%')}${row('Attacks per turn', rangedOf(c) ? rangedOf(c).shots + (rangedOf(c).shots > 1 ? ' shots' : ' shot') : '1')}${row('Armor piercing', k === 'Mage' || k === 'Necromancer' || (rangedOf(c) || {}).pierce ? 'Yes' : 'No')}${k === 'Necromancer' ? row('Special', 'Raises up to 3 skeleton minions') : ''}${c.el ? row('Element', ELS[c.el].e + ' ' + ELS[c.el].n) : ''}${row('Mood effect', m.m === 1 ? 'None' : (m.m > 1 ? '+' : '') + Math.round((m.m - 1) * 100) + '% stats')}${row('Resolve effect', (c.rs ?? 50) >= 70 ? '+5% stats' : 'None')}${
    S.champs.includes(c)
      ? row(
          'Party bonds',
          (() => {
            const b = Math.round((bondMul(c, S.champs) - 1) * 100);
            return b ? (b > 0 ? '+' : '') + b + '% health and damage' : 'None';
          })(),
        )
      : ''
  }${row('Dungeon wins', c.wins || 0)}</table>${d ? `<p style="font-size:14px;margin:10px 0 0">${d}</p>` : ''}${
    c.el
      ? (() => {
          const i = elInfo(c.el);
          return `<p class="syp" style="margin-top:10px">${ELS[c.el].e} ${ELS[c.el].n} spells deal 50% more damage to ${i.good.join(', ')} and 40% less to ${i.bad.join(', ')}. Retrain to plan for the floors ahead (🪙80):</p><div class="chips">${Object.keys(
            ELS,
          )
            .map(
              q =>
                `<button class="chip ${c.el === q ? 'on' : ''}" data-el="${q}" ${c.el === q || S.res.gold < 80 || busy ? 'disabled' : ''}>${ELS[q].e} ${ELS[q].n}</button>`,
            )
            .join('')}</div>`;
        })()
      : ''
  }${c.legend ? `<p class="syp">${LEG[c.legend].kit.map(x => `<b>${x[0]}:</b> ${x[1]}`).join('<br>')}</p>` : ''}`;
}
function socialHtml(c, row) {
  return socialBase(c, row) + wishHtml(c);
}
function socialBase(c, row) {
  const so = c.soc ?? 50,
    sl = so >= 70 ? 'Very social' : so >= 45 ? 'Friendly' : so >= 25 ? 'Reserved' : 'Loner';
  return `<table>${row('Personality', c.pers || '—')}${row('Sociability', so + ' · ' + sl)}${row('Happiness', mood(c).e + ' ' + Math.round(c.hap ?? 50) + ' · ' + mood(c).n)}${row('Resolve', resolveTxt(c))}${c.grief ? row('Grieving', '🖤 for ' + c.grief.n + ' · about ' + Math.ceil(c.grief.h) + 'h') : ''}${row('Home', homeTxt(c))}${row('Job', jobTxt(c))}${row('Dungeon wins', c.wins || 0)}</table><p class="syp">${PERS[c.pers] || ''} ${so >= 60 ? 'Enjoys a busy lodge and gets happier with company around.' : so < 40 ? 'A crowded lodge wears on them a little.' : ''}</p>${relHtml(c)}`;
}

// ---------- star promotion ----------
let promoArm = false,
  promoMsg = '';
function promoInfo(c) {
  const p = !c.legend && PROMOTE[c.star];
  return p ? { ...p, ready: floorOf(c) >= p.at, paid: afford(p.cost) } : null;
}
function promoHtml(c) {
  const p = promoInfo(c);
  const head = '<h2 style="margin:12px 0 6px">Star promotion</h2>';
  const note = promoMsg ? `<div class="dt" style="margin:0 0 8px">${promoMsg}</div>` : '';
  if (!p) return head + note + '<p class="syp">This champion is at the highest star tier.</p>';
  const can = p.ready && p.paid && !busy,
    ok = 100 - p.fail - p.death;
  return (
    head +
    note +
    `<p class="syp">${c.star}★ → ${c.star + 1}★. Needs dungeon level ${p.at} cleared by ${c.name} (${floorOf(c) >= p.at ? '✓ done' : 'now ' + floorOf(c)}). A promoted champion gains half the stat boost a summoned ${c.star + 1}★ has.</p>` +
    matsHtml(p.cost).replace('Required materials', 'Cost per attempt') +
    `<p class="syp">Chances: ✨ ${ok}% success · ${p.fail}% failure (cost lost) · 💀 ${p.death}% the champion dies</p>` +
    `<button class="cta" id="promo" ${can ? '' : 'disabled'}>${promoArm ? `Tap again: risk ${c.name}'s life` : 'Attempt promotion'}</button>`
  );
}
function tryPromote(c) {
  const p = promoInfo(c);
  if (!p || !p.ready || !p.paid || busy) return;
  for (const r in p.cost) S.res[r] -= p.cost[r];
  const roll = Math.random() * 100;
  if (roll < p.death) {
    const inParty = S.champs.includes(c);
    S.champs = S.champs.filter(x => x !== c);
    S.bench = (S.bench || []).filter(x => x !== c);
    S.stash = S.stash || [];
    Object.values(c.eq || {})
      .concat(c.inv || [])
      .forEach(it => it && S.stash.push(it));
    S.fallen = (S.fallen || []).concat({ n: c.name, r: c.cls || ROLE[c.role], L: floorOf(c) });
    const gm = griefFor(c.name, 1);
    promoMsg = `💀 The promotion rite overwhelmed ${c.name}. They did not survive. Their gear was moved to your stash.${gm.length ? ' ' + gm.slice(0, 2).join(' ') : ''}`;
    usel = 0;
    if (inParty) S.report = S.report || '';
  } else if (roll < p.death + p.fail) {
    promoMsg = `The rite failed. ${c.name} stays ${c.star}★, and the materials are spent.`;
  } else {
    c.born = c.born ?? c.star;
    c.star++;
    c.rs = Math.min(100, (c.rs ?? 50) + 10);
    promoMsg = `✨ Success! ${c.name} rose to ${c.star}★.`;
  }
  save();
}

// ---------- A fallen town ----------
// Fallen: no champions left and not enough gold to summon one. Short-handed: even spending all
// the gold, the town can't put 5 champions in a party.
// A town falls when its hero dies, or when no champions are left and no gold to call more.
const townLost = () =>
  !!S.started && !busy && (heroLost() || (allC().length === 0 && S.res.gold < SUMMON_GOLD));
const shortHanded = () =>
  !!S.started && !busy && allC().length + Math.floor(S.res.gold / SUMMON_GOLD) < 5;
// Starts over on a fresh island, remembering the towns that came before.
function foundTown() {
  const past = (S.towns || []).concat({
    lv: S.unlocked || 1,
    fallen: (S.fallen || []).length,
    hero: S.heroName || '',
    at: Date.now(),
  });
  S = fresh();
  S.towns = past;
  sel = 1;
  msel = null;
  bk = null;
  tab = 'town';
  save();
  draw();
}
function lostCheck() {
  let o = document.getElementById('lost');
  if (!townLost()) {
    if (o) o.hidden = true;
    return;
  }
  if (!o) {
    o = document.createElement('div');
    o.id = 'lost';
    document.body.appendChild(o);
    o.addEventListener('click', e => e.target.closest('#found') && foundTown());
  }
  const n = (S.fallen || []).length,
    past = S.towns || [];
  o.hidden = false;
  o.innerHTML = `<div class="lostc"><div class="lostp" aria-hidden="true">🏚️</div><h2>The town has fallen</h2><p>${heroLost() ? `${S.heroName}, your hero, is dead. Without them the town cannot go on.` : 'Your last champion is gone, and there is not enough gold to call another.'} ${n} champion${n === 1 ? '' : 's'} died for this town, which reached dungeon level ${S.unlocked || 1}.</p>${past.length ? `<p class="lostm">Towns before this one: ${past.length}. Deepest level ever reached: ${Math.max(S.unlocked || 1, ...past.map(t => t.lv))}.</p>` : ''}<button class="cta" id="found">Found a new town</button></div>`;
}
