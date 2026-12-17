// Startup: reset button, save migration, tab buttons, the 30-second game tick.
document.getElementById('reset').onclick = e => {
  const b = e.target;
  if (b.dataset.c !== '1') {
    b.dataset.c = '1';
    b.textContent = 'Tap again to erase your island';
    return;
  }
  b.dataset.c = '';
  b.textContent = 'Start over';
  setS(fresh());
  UI.sel = 1;
  UI.msel = null;
  UI.bk = null;
  save();
  draw();
};
applyText();
setS(load() || fresh());
// The 3D art loads while the player is still in the lobby, so the town opens in 3D at once.
if (S.started || S.champs.length)
  (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => t3Ensure(), { timeout: 2000 });
// Tell the player when their save could not be used as it is (see load() in core.js).
if (saveProblem) {
  const n = document.getElementById('lnote');
  n.textContent = t(
    { newer: 'save.newer', broken: 'save.broken', restored: 'save.restored' }[saveProblem],
  );
  n.hidden = false;
}
if (!S.plots) {
  S.plots = Array(8).fill(null);
  let i = 0;
  for (const k in S.b || {}) {
    if (S.b[k] > 0 && i < 8) S.plots[i++] = { k, l: Math.min(10, S.b[k]) };
  }
}
S.pop = S.pop ?? 10;
S.bench = S.bench || [];
S.stash = S.stash || [];
S.champs.concat(S.bench).forEach(c => {
  addCls(c);
  ensureInv(c);
});
S.report = S.report || '';
S.clearedAt = S.clearedAt || (S.champs.length ? Date.now() : 0);
document.getElementById('tt').onclick = () => {
  UI.tab = 'town';
  draw();
};
document.getElementById('town').onclick = () => {
  UI.view = 'game';
  UI.tab = 'town';
  draw();
};
document.getElementById('tl').onclick = () => {
  UI.view = 'lobby';
  draw();
};
document.getElementById('tu').onclick = () => {
  UI.tab = 'units';
  draw();
};
document.getElementById('ts').onclick = () => {
  UI.tab = 'store';
  UI.scf = null;
  UI.smsg = '';
  draw();
};
S.started = S.started || S.champs.length > 0;
(S.plots || []).forEach(p => {
  if (p && p.w && JSK[p.k])
    p.w.forEach(n => {
      const c = (S.bench || []).find(x => x.name === n);
      if (c && c.wx && !(c.sk && c.sk[JSK[p.k]])) {
        c.sk = c.sk || {};
        c.sk[JSK[p.k]] = c.wx;
      }
    });
});
S.seen = S.seen || {};
for (let q = 1; q < (S.unlocked || 1); q++) S.seen[q] = 1;
if (!S.firstDone) {
  S.firstDone = [];
  for (let L = 1; L < (S.unlocked || 1); L++) claimRelic(L);
}
checkBreak();
S.res.food = S.res.food ?? 40;
S.res.herbs = S.res.herbs || 0;
S.res.ore = S.res.ore || 0;
S.res.potion = S.res.potion || 0;
lodgeFix();
hpFix();
defFix();
jobFix();
hapTick();
expTick();
climbFix();
UI.sel = partyCap();
draw();
maybeDefend();
setInterval(() => {
  if (UI.busy) return;
  const cb = checkBreak(),
    ht = hapTick(),
    et = expTick();
  const wq = wxNow(),
    wkey = wq.k + wq.phase;
  if (cb || ht || et || UI.tab === 'wild' || wkey !== window._wk) {
    window._wk = wkey;
    draw();
    maybeDefend();
  } else
    document.querySelectorAll('.cdv').forEach(c => {
      c.textContent = left();
    });
}, 30000);
