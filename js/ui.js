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
function tip() {
  if (busy) return 'Your champions are fighting. Watch their health bars.';
  if (!S.started)
    return `Welcome to Skyhold! Create your hero at the summoning chamber, and four champions answer their call. Up to ${PARTY_MAX} champions enter the portal together.`;
  if (S.legendNew)
    return '🔥 A legend answered your call! Emberlyn, the Cinder Bastion, joined your reserve. Meet her in the Units tab.';
  if (S.evNew) return '💞 ' + S.evNew;
  if (shortHanded())
    return 'Your champions are too few to fill a party, and gold is short. You can fight on short-handed, scrape together gold for summons, or found a new town from the summoning chamber.';
  if (!busy && S.champs.length < PARTY_MAX)
    return `Party 1 has ${S.champs.length} of ${PARTY_MAX} champions. You can still enter the portal, but it's harder short-handed. Add reserve champions from the Units tab, or summon new ones.`;
  if (S.report)
    return /stopped before the gate/.test(S.report)
      ? 'Your champions held off the dungeon break. Clear the next level before the dungeon breaks again.'
      : 'Oh no, monsters broke into town! Repair your damaged buildings and clear the next level before another break.';
  if (S.last === 'loss')
    return 'That was a tough fight. Upgrade the Forge or Barracks, or replay an easier level, then try again.';
  if (S.unlocked === 1 && !S.gear)
    return 'Tap the dungeon portal on your island and step inside. No one knows what waits on the first floor.';
  if (LIMIT - (Date.now() - S.clearedAt) < DAY)
    return 'Hurry! The dungeon breaks in ' + left() + '. Clear level ' + S.unlocked + ' now.';
  if (S.plots.some(p => p && p.hp <= 0) || (S.lodge && S.lodge.hp <= 0))
    return 'Some buildings were wrecked and stopped working. Tap them on the map to repair them.';
  if (S.expNew)
    return 'Your gatherers are back from the wilds. Open the Wildgate to see what they found.';
  if (S.lodge && S.lodge.fedOK === false)
    return 'The lodge pantry is empty and residents are hungry. Build a farm and hire a farmer.';
  if (S.started && wildNow().open && !S.exp && expEligible().length)
    return `The Wildgate is open! Send reserve champions to gather in the ${wildNow().z.n}.`;
  if (canFill()) return 'Your champions earned rooms in the lodge. Tap the lodge to move them in.';
  if (S.lodge && S.lodge.rooms.some(Boolean) && !S.lodge.chefs.some(Boolean))
    return 'Your lodge residents need a chef. Assign a reserve champion to the lodge kitchen.';
  for (const k in BLD) {
    if (afford(bcost(k, 0)) && !bldLocked(k))
      return (
        'You have enough loot to build or upgrade a ' + BLD[k].n + '. Tap a plot on the island.'
      );
  }
  if (S.res.gold >= 60 && !(S.bench || []).length)
    return 'You have enough gold to summon another champion. Enhancers and sabotagers can turn a fight around.';
  if (!S.plots.some(p => p))
    return 'Win battles for wood, stone and gold, then tap an empty plot to build.';
  return 'Clear level ' + S.unlocked + ' within ' + left() + ' to keep the dungeon sealed.';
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
