// Gear: item drops, equipping, inventory and stash.
function newItem(L) {
  // Ranged variants share the bow's drop chance, so other gear drops as often as before.
  let k = pick(Object.keys(KIND).filter(x => x === 'bow' || !RANGED[x]));
  if (k === 'bow') k = pick(Object.keys(RANGED));
  const a = rnd(5);
  return { k, p: 2 + L + a, n: ADJ[a] + ' ' + KIND[k][1] };
}
function drop(L) {
  S.stash = S.stash || [];
  const n = L >= 20 ? 2 : 1;
  for (let i = 0; i < n; i++) S.stash.push(newItem(L));
}
function ensureInv(c) {
  if (c.hap == null) c.hap = 50;
  if (!c.lv) c.lv = 1;
  if (c.xp == null) c.xp = 0;
  if (!c.inv) c.inv = Array(10).fill(null);
  if (!c.eq) c.eq = {};
  if (!c.skin) c.skin = 'default';
}
function canUse(c, k) {
  if (!['weapon1h', 'weapon2h', 'shield'].includes(k) && !RANGED[k]) return true;
  const r = c.role,
    cl = c.cls;
  if (r === 'damage') {
    if (cl === 'Archer') return !!RANGED[k];
    if (cl === 'Mage' || cl === 'Necromancer') return k === 'weapon2h';
    if (cl === 'Brawler') return k === 'weapon1h' || k === 'weapon2h';
    return k === 'weapon1h';
  }
  if (r === 'tank' || r === 'healer') return !RANGED[k];
  return k === 'weapon1h' || k === 'weapon2h';
}
// The ranged weapon profile an Archer fights with (a plain bow when none is equipped).
const rangedOf = c =>
  c.cls === 'Archer'
    ? RANGED[c.eq && c.eq.main && RANGED[c.eq.main.k] ? c.eq.main.k : 'bow']
    : null;
const dual = c => c.role === 'damage' && (c.cls === 'Assassin' || c.cls === 'Brawler');
const two = it => !!it && (it.k === 'weapon2h' || !!RANGED[it.k]);
function eqBonus(c) {
  const q = { hp: 0, atk: 0, def: 0 };
  for (const s in c.eq || {}) {
    const it = c.eq[s];
    if (!it) continue;
    const p = it.p,
      k = it.k;
    if (k === 'weapon1h') q.atk += p;
    else if (k === 'weapon2h') q.atk += Math.round(p * 1.6);
    else if (RANGED[k]) q.atk += Math.round(p * RANGED[k].atk);
    else if (k === 'shield') {
      q.def += Math.ceil(p / 2);
      q.hp += p * 3;
    } else if (k === 'necklace' || k === 'ring' || k === 'bracelet') {
      q.atk += Math.ceil(p / 2);
      q.hp += p * 2;
    } else {
      q.hp += p * 4;
      q.def += Math.ceil(p / 3);
    }
  }
  return q;
}
function equip(c, idx) {
  const it = c.inv[idx];
  if (!it) return '';
  if (!canUse(c, it.k)) return c.name + ' cannot use that.';
  const eq = c.eq,
    cand = {
      weapon1h: dual(c) ? ['main', 'off'] : ['main'],
      weapon2h: ['main'],
      bow: ['main'],
      shield: ['off'],
      chest: ['chest'],
      pants: ['pants'],
      shoulder: ['shoulder'],
      boots: ['boots'],
      gloves: ['gloves'],
      head: ['head'],
      necklace: ['necklace'],
      ring: ['ring1', 'ring2'],
      bracelet: ['brace1', 'brace2'],
      belt: ['belt'],
    }[it.k];
  let s;
  if (two(it)) {
    if (eq.off) return 'Free the off hand first.';
    s = 'main';
  } else {
    s = cand.find(x => !eq[x]) || cand[0];
    if (s === 'off' && two(eq.main)) return 'A two-handed weapon is equipped.';
  }
  c.inv[idx] = eq[s] || null;
  eq[s] = it;
  return '';
}
function unequip(c, s) {
  const it = c.eq[s];
  if (!it) return '';
  const f = c.inv.indexOf(null);
  if (f < 0) return 'Inventory is full.';
  c.inv[f] = it;
  delete c.eq[s];
  return '';
}
function invHtml(c) {
  ensureInv(c);
  S.stash = S.stash || [];
  const it = isel ? (isel.src === 'inv' ? c.inv[isel.i] : S.stash[isel.i]) : null,
    blk = s => s === 'off' && two(c.eq.main);
  const hint = t => `<p style="font-size:13px;color:var(--mute);margin:6px 0 0">${t}</p>`;
  return `<h2 style="margin:14px 0 6px">Equipment</h2><div class="slots">${SLOTS.map(([s, l]) => {
    const e = c.eq[s];
    return `<button class="sl" data-q="${s}" aria-label="${l}"><b>${e ? KIND[e.k][0] : blk(s) ? '⛔' : '·'}</b><small>${e ? '+' + e.p : l}</small></button>`;
  }).join('')}</div>
 <h2 style="margin:14px 0 6px">Inventory (${c.inv.filter(Boolean).length}/10)</h2><div class="slots five">${c.inv.map((e, i) => `<button class="sl ${isel && isel.src === 'inv' && isel.i === i ? 'on' : ''}" data-v="${i}"><b>${e ? KIND[e.k][0] : '·'}</b><small>${e ? '+' + e.p : ''}</small></button>`).join('')}</div>
 <h2 style="margin:14px 0 6px">Stash (${S.stash.length})</h2>${
   S.stash.length
     ? `<div class="slots five">${S.stash
         .slice(0, 30)
         .map(
           (e, i) =>
             `<button class="sl ${isel && isel.src === 'st' && isel.i === i ? 'on' : ''}" data-h="${i}"><b>${KIND[e.k][0]}</b><small>+${e.p}</small></button>`,
         )
         .join('')}</div>`
     : hint('Empty. Dungeon wins drop gear here.')
 }
 ${it ? `<div style="margin-top:8px;font-size:14px"><b>${KIND[it.k][0]} ${it.n}</b> · power +${it.p}${RANGED[it.k] ? ' · ' + RANGED[it.k].d : ''}${canUse(c, it.k) ? '' : ' · ' + c.name + ' cannot use this'}</div>` + (isel.src === 'inv' ? '<button class="cta" id="eq" style="margin-top:6px">Equip</button><button class="cta" id="st2" style="margin-top:6px">Send to stash</button>' : `<button class="cta" id="gv" style="margin-top:6px">Give to ${c.name}</button>`) : ''}
 ${imsg ? hint(imsg) : ''}`;
}
function bindInv() {
  const us = allUnits();
  if (!us.length) return;
  const c = us[usel].c,
    g = id => document.getElementById(id),
    U = g('units'),
    go = () => {
      save();
      draw();
    };
  U.querySelectorAll('[data-v]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.v;
        isel = c.inv[i] && !(isel && isel.src === 'inv' && isel.i === i) ? { src: 'inv', i } : null;
        imsg = '';
        draw();
      }),
  );
  U.querySelectorAll('[data-h]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.h;
        isel = isel && isel.src === 'st' && isel.i === i ? null : { src: 'st', i };
        imsg = '';
        draw();
      }),
  );
  U.querySelectorAll('[data-q]').forEach(
    b =>
      (b.onclick = () => {
        imsg = unequip(c, b.dataset.q);
        isel = null;
        go();
      }),
  );
  const eb = g('eq'),
    sb = g('st2'),
    gb = g('gv');
  if (eb)
    eb.onclick = () => {
      imsg = equip(c, isel.i);
      isel = null;
      go();
    };
  if (sb)
    sb.onclick = () => {
      S.stash.push(c.inv[isel.i]);
      c.inv[isel.i] = null;
      isel = null;
      imsg = '';
      go();
    };
  if (gb)
    gb.onclick = () => {
      const f = c.inv.indexOf(null);
      if (f < 0) imsg = 'Inventory is full.';
      else {
        c.inv[f] = S.stash.splice(isel.i, 1)[0];
        imsg = '';
      }
      isel = null;
      go();
    };
}
