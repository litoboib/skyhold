// Screen switching, lobby, banner, fairy tips, and the main draw().
function lobbyDraw() {
  const g = id => document.getElementById(id);
  g('lres').innerHTML = [
    ['🪵', S.res.wood],
    ['🪨', S.res.stone],
    ['🪙', S.res.gold],
    ['👥', S.pop],
  ]
    .map(([i, v]) => `<span>${i} <b>${v}</b></span>`)
    .join('');
  g('lsay').textContent = tip();
  g('ldot').hidden = !(
    Object.keys(BLD).some(k => afford(bcost(k, 0)) && !bldLocked(k)) || S.report
  );
  g('lbreak').textContent =
    wxNow().w.e +
    ' ' +
    wxNow().w.n +
    ' · ' +
    (S.started && S.clearedAt ? 'Dungeon break in ' + left() : 'Create your hero to begin');
}
function tabs() {
  const t = tab === 'units',
    g = id => document.getElementById(id);
  g('lobby').hidden = view !== 'lobby';
  g('game').hidden = view === 'lobby';
  lobbyDraw();
  const tw = tab === 'town';
  g('island').hidden = !tw;
  g('main').hidden = !tw;
  g('units').hidden = !t;
  g('store').hidden = tab !== 'store';
  g('synth').hidden = tab !== 'synth';
  g('lodge').hidden = tab !== 'lodge';
  g('work').hidden = tab !== 'work';
  g('wild').hidden = tab !== 'wild';
  g('def').hidden = tab !== 'def';
  g('tt').classList.toggle('on', tw || ['synth', 'lodge', 'work', 'wild', 'def'].includes(tab));
  g('tu').classList.toggle('on', t);
  g('ts').classList.toggle('on', tab === 'store');
  if (tab === 'store') {
    g('store').innerHTML = storeHtml();
    bindStore(g('store'));
  }
  if (tab === 'synth') {
    g('synth').innerHTML = synthHtml();
    bindSynth(g('synth'));
  }
  if (tab === 'lodge') {
    g('lodge').innerHTML = lodgeHtml();
    bindLodge(g('lodge'));
  }
  if (tab === 'work') {
    g('work').innerHTML = workHtml();
    bindWork(g('work'));
  }
  if (tab === 'def') {
    g('def').innerHTML = defHtml();
    bindDef(g('def'));
  }
  if (tab === 'wild') {
    S.expNew = false;
    g('wild').innerHTML = wildHtml();
    bindWild(g('wild'));
  }
  if (t) {
    S.legendNew = false;
    S.evNew = '';
    g('units').innerHTML = unitsHtml() + fallenHtml() + codexHtml();
    g('units')
      .querySelectorAll('[data-u]')
      .forEach(
        b =>
          (b.onclick = () => {
            const u = allUnits(),
              j = +b.dataset.u;
            if (
              usw &&
              !busy &&
              u[j].loc !== u[usel].loc &&
              noParty(
                (u[usel].loc === 'Reserve' ? u[usel] : u[j]).c,
                (u[usel].loc === 'Reserve' ? u[j] : u[usel]).c,
              )
            ) {
              usw = false;
              imsg = noParty(
                (u[usel].loc === 'Reserve' ? u[usel] : u[j]).c,
                (u[usel].loc === 'Reserve' ? u[j] : u[usel]).c,
              );
            } else if (usw && !busy && u[j].loc !== u[usel].loc) {
              const a = u[usel],
                o = u[j],
                pi = a.loc === 'Party' ? a.i : o.i,
                bi = a.loc === 'Reserve' ? a.i : o.i,
                t = S.champs[pi];
              S.champs[pi] = S.bench[bi];
              S.bench[bi] = t;
              usel = a.loc === 'Reserve' ? pi : S.champs.length + bi;
              usw = false;
              save();
            } else {
              usw = false;
              usel = j;
              isel = null;
              imsg = '';
              promoArm = false;
              promoMsg = '';
            }
            draw();
          }),
      );
    const pr = g('promo');
    if (pr)
      pr.onclick = () => {
        const c = allUnits()[usel] && allUnits()[usel].c;
        if (!c) return;
        if (!promoArm) {
          promoArm = true;
          draw();
          return;
        }
        promoArm = false;
        tryPromote(c);
        draw();
      };
    const sw = g('sw');
    if (sw)
      sw.onclick = () => {
        const u = allUnits()[usel];
        if (u && u.loc === 'Reserve' && S.champs.length < PARTY_MAX && !usw) {
          if (noParty(u.c)) {
            imsg = noParty(u.c);
            draw();
            return;
          }
          S.bench.splice(u.i, 1);
          S.champs.push(u.c);
          usel = S.champs.length - 1;
          imsg = '';
          save();
          draw();
          return;
        }
        usw = !usw;
        draw();
      };
    g('units')
      .querySelectorAll('[data-ut]')
      .forEach(
        b =>
          (b.onclick = () => {
            utab = b.dataset.ut;
            draw();
          }),
      );
    g('units')
      .querySelectorAll('[data-el]')
      .forEach(
        b =>
          (b.onclick = () => {
            const u = allUnits()[usel];
            if (!u || busy || S.res.gold < 80) return;
            S.res.gold -= 80;
            u.c.el = b.dataset.el;
            save();
            draw();
          }),
      );
    g('units')
      .querySelectorAll('[data-skin]')
      .forEach(
        b =>
          (b.onclick = () => {
            const u = allUnits()[usel];
            if (u) {
              u.c.skin = b.dataset.skin;
              save();
              draw();
            }
          }),
      );
    g('units')
      .querySelectorAll('[data-gostore]')
      .forEach(
        b =>
          (b.onclick = () => {
            const u = allUnits()[usel];
            tab = 'store';
            sf = u ? u.c.role : 'all';
            scf = null;
            smsg = '';
            draw();
          }),
      );
    bindInv();
  }
}
function banner() {
  if (!S.started) return '';
  return (
    (S.report
      ? `<p style="background:var(--panel);border:1px solid var(--bad);border-radius:10px;padding:8px 10px;font-size:calc(14px*var(--ts,1))">${S.report}</p>`
      : '') +
    `<p style="font-size:calc(14px*var(--ts,1));color:var(--mute);margin:10px 0 0">Clear level ${S.unlocked} within <b class="cdv">${left()}</b> or the dungeon breaks.</p>` +
    relicLine()
  );
}
// The fairy's tip for right now (its wording is in js/text.js, under tip.).
function tip() {
  if (busy) return t('tip.fighting');
  if (!S.started) return t('tip.welcome', { max: PARTY_MAX });
  if (S.legendNew) return t('tip.legend');
  if (S.evNew) return '💞 ' + S.evNew;
  if (shortHanded()) return t('tip.shortHanded');
  if (!busy && S.champs.length < PARTY_MAX)
    return t('tip.smallParty', { n: S.champs.length, max: PARTY_MAX });
  if (S.report)
    return t(/stopped before the gate/.test(S.report) ? 'tip.breakHeld' : 'tip.breakLost');
  if (S.last === 'loss') return t('tip.lost');
  if (S.unlocked === 1 && !S.gear) return t('tip.firstFloor');
  if (LIMIT - (Date.now() - S.clearedAt) < DAY)
    return t('tip.hurry', { left: left(), level: S.unlocked });
  if (S.plots.some(p => p && p.hp <= 0) || (S.lodge && S.lodge.hp <= 0)) return t('tip.wrecked');
  if (S.expNew) return t('tip.gatherersBack');
  if (S.lodge && S.lodge.fedOK === false) return t('tip.hungry');
  if (S.started && wildNow().open && !S.exp && expEligible().length)
    return t('tip.wildgate', { zone: wildNow().z.n });
  if (canFill()) return t('tip.rooms');
  if (S.lodge && S.lodge.rooms.some(Boolean) && !S.lodge.chefs.some(Boolean)) return t('tip.chef');
  for (const k in BLD) {
    if (afford(bcost(k, 0)) && !bldLocked(k)) return t('tip.build', { building: BLD[k].n });
  }
  if (S.res.gold >= 60 && !(S.bench || []).length) return t('tip.summon');
  if (!S.plots.some(p => p)) return t('tip.firstBuild');
  return t('tip.keepSealed', { level: S.unlocked, left: left() });
}
function fairy() {
  const e = document.getElementById('fsay');
  if (e) e.textContent = tip();
}
function draw() {
  lostCheck();
  relFix();
  lodgeFix();
  hpFix();
  defFix();
  jobFix();
  calcB();
  fairy();
  tabs();
  if (tab === 'town') {
    const isl = document.getElementById('island');
    // Sent to the map from the streets: once nothing is selected there, go back to the streets.
    if (twBack && msel === null) {
      twBack = false;
      SET.town = 'walk';
      saveSet();
    }
    if (townView() === 'walk') twMount(isl);
    else {
      isl.innerHTML = mapHtml();
      bindMap(isl);
    }
    isl.style.boxShadow = S.def.wall
      ? `inset 0 0 0 ${2 + 3 * S.def.wall}px #9a958a,inset 0 0 0 ${3 + 3 * S.def.wall}px #6f6a60`
      : '';
    document.getElementById('main').innerHTML = banner();
  }
  heroCheck();
}
