// Island map: building art, terrain, detail panels, build bar, map actions.
const PP = [
  [16, 36.7],
  [38, 36.7],
  [62, 36.7],
  [84, 36.7],
  [16, 55.8],
  [38, 55.8],
  [62, 55.8],
  [84, 55.8],
];
const PATCH =
  '<ellipse cx="50" cy="66" rx="46" ry="21" fill="#a8825a"/><ellipse cx="50" cy="64" rx="42" ry="18" fill="#c9a578"/>';
const ART = {
  forge:
    '<rect x="27" y="36" width="46" height="28" fill="#a3a3a8"/><rect x="27" y="56" width="46" height="8" fill="#7d7d85"/><polygon points="22,38 50,14 78,38" fill="#b3452f"/><rect x="63" y="12" width="8" height="20" fill="#6e6e76"/><circle cx="68" cy="8" r="4" fill="#d9d9de" opacity=".8"/><circle cx="74" cy="3" r="3" fill="#d9d9de" opacity=".6"/><rect x="42" y="46" width="16" height="18" rx="2" fill="#ffb84d"/><rect x="45" y="53" width="10" height="4" fill="#5b3a20"/>',
  barracks:
    '<rect x="20" y="38" width="60" height="26" fill="#a6784a"/><polygon points="14,40 50,20 86,40" fill="#4f7f9a"/><rect x="49" y="4" width="2.4" height="18" fill="#5b4430"/><polygon points="51.4,4 66,8.5 51.4,13" fill="#c0392b"/><rect x="42" y="46" width="16" height="18" rx="8" fill="#4a3322"/><rect x="26" y="46" width="9" height="9" fill="#e8d9b8"/><rect x="65" y="46" width="9" height="9" fill="#e8d9b8"/>',
  workshop:
    '<rect x="24" y="40" width="52" height="24" fill="#e3cf9f"/><rect x="24" y="40" width="52" height="5" fill="#8a6648"/><polygon points="17,42 50,19 83,42" fill="#c9962f"/><circle cx="50" cy="53" r="7" fill="none" stroke="#6a6784" stroke-width="3" stroke-dasharray="3 2.2"/><circle cx="50" cy="53" r="2.5" fill="#6a6784"/><rect x="29" y="50" width="9" height="14" fill="#7a5a3a"/><rect x="63" y="52" width="8" height="8" fill="#8fb8d9"/>',
  chamber:
    '<rect x="30" y="42" width="40" height="22" fill="#cfc9e0"/><path d="M26 44a24 24 0 0 1 48 0z" fill="#5a4bb5"/><circle cx="50" cy="15" r="9" fill="#d6ccff" opacity=".35"/><circle cx="50" cy="15" r="5.5" fill="#d6ccff"/><rect x="45" y="50" width="10" height="14" rx="5" fill="#2a2146"/><rect x="34" y="48" width="6" height="8" fill="#9d90f0"/><rect x="60" y="48" width="6" height="8" fill="#9d90f0"/>',
  synth:
    '<rect x="30" y="56" width="40" height="8" rx="2" fill="#6f6c80"/><rect x="30" y="26" width="7" height="32" fill="#8d8aa3"/><rect x="63" y="26" width="7" height="32" fill="#8d8aa3"/><rect x="27" y="22" width="46" height="6" rx="2" fill="#5a4bb5"/><circle cx="50" cy="44" r="15" fill="none" stroke="#6fe0c8" stroke-width="1.5" stroke-dasharray="3 3"/><polygon points="50,31 59,44 50,57 41,44" fill="#4fc9b0"/><polygon points="50,35 55,44 50,53 45,44" fill="#d9fff6" opacity=".85"/>',
  farm: '<rect x="14" y="48" width="44" height="16" fill="#7a5a3a"/><path d="M16 51h40M16 56h40M16 61h40" stroke="#9cc65f" stroke-width="2.5"/><rect x="60" y="36" width="24" height="28" fill="#b3452f"/><polygon points="57,38 72,24 87,38" fill="#7a2f22"/><rect x="68" y="50" width="8" height="14" fill="#5b2a1f"/><path d="M68 50l8 14M76 50l-8 14" stroke="#e8d9b8" stroke-width="1.2"/>',
  smithy:
    '<rect x="24" y="38" width="52" height="26" fill="#6e6e76"/><polygon points="20,40 50,22 80,40" fill="#3f3f46"/><rect x="30" y="46" width="14" height="12" rx="2" fill="#ff8a3d"/><rect x="33" y="49" width="8" height="6" fill="#ffd166"/><rect x="54" y="52" width="16" height="5" fill="#2e2e33"/><rect x="58" y="57" width="8" height="7" fill="#2e2e33"/><rect x="66" y="14" width="7" height="20" fill="#55555c"/><circle cx="70" cy="9" r="4" fill="#cfcfd6" opacity=".7"/>',
  apoth:
    '<rect x="32" y="30" width="36" height="34" fill="#cbb7e3"/><polygon points="28,32 50,10 72,32" fill="#4f7f5a"/><rect x="44" y="48" width="12" height="16" rx="6" fill="#4a3322"/><circle cx="40" cy="40" r="4" fill="#ffd98a"/><circle cx="60" cy="40" r="4" fill="#ffd98a"/><path d="M71 44h8v-6" stroke="#5b4430" stroke-width="1.5" fill="none"/><circle cx="79" cy="45" r="4.5" fill="#5fd17a"/><rect x="77.5" y="37" width="3" height="4" fill="#5fd17a"/>',
  tower:
    '<rect x="38" y="24" width="24" height="40" fill="#6d6a8f"/><rect x="38" y="56" width="24" height="8" fill="#55527a"/><polygon points="34,26 50,2 66,26" fill="#3d3a8a"/><circle cx="50" cy="8" r="3" fill="#bfe3ff"/><rect x="45" y="32" width="10" height="10" rx="5" fill="#9fd8ff"/><rect x="45" y="50" width="10" height="14" rx="5" fill="#2e2b45"/><circle cx="30" cy="20" r="1.6" fill="#e6d5ff"/><circle cx="72" cy="14" r="1.4" fill="#e6d5ff"/><circle cx="68" cy="34" r="1.2" fill="#bfe3ff"/>',
  watch:
    '<rect x="38" y="30" width="3" height="34" fill="#7a5a3a"/><rect x="59" y="30" width="3" height="34" fill="#7a5a3a"/><path d="M39 64L61 34M61 64L39 34" stroke="#8a6648" stroke-width="2"/><rect x="33" y="20" width="34" height="11" fill="#a6784a"/><polygon points="30,21 50,6 70,21" fill="#7a4b2c"/><rect x="45" y="22" width="10" height="6" fill="#2a2146"/>',
  guard:
    '<rect x="34" y="26" width="32" height="38" fill="#9a958a"/><rect x="31" y="20" width="38" height="8" fill="#8a857a"/><rect x="31" y="15" width="7" height="6" fill="#8a857a"/><rect x="46.5" y="15" width="7" height="6" fill="#8a857a"/><rect x="62" y="15" width="7" height="6" fill="#8a857a"/><rect x="44" y="48" width="12" height="16" rx="6" fill="#4a3322"/><path d="M44 32h12v7c0 4-6 7-6 7s-6-3-6-7z" fill="#4f7f9a"/><rect x="49.2" y="2" width="1.6" height="14" fill="#5b4430"/><polygon points="50.8,2 62,5.5 50.8,9" fill="#c0392b"/>',
  memorial:
    '<rect x="44" y="16" width="12" height="44" fill="#b8b3c7"/><polygon points="44,16 50,6 56,16" fill="#cfc9e0"/><rect x="36" y="58" width="28" height="6" fill="#8d8aa3"/><path d="M47 30h6M50 27v8" stroke="#6a6784" stroke-width="1.5"/><rect x="30" y="56" width="4" height="7" fill="#f3efff"/><circle cx="32" cy="54" r="1.8" fill="#ffd166"/><rect x="66" y="56" width="4" height="7" fill="#f3efff"/><circle cx="68" cy="54" r="1.8" fill="#ffd166"/>',
  portal:
    '<rect x="24" y="64" width="52" height="5" rx="2" fill="#6f6c80"/><ellipse cx="50" cy="40" rx="22" ry="28" fill="#2a2146" stroke="#8d8aa3" stroke-width="7"/><ellipse cx="50" cy="40" rx="15" ry="21" fill="#9d90f0" opacity=".85"/><ellipse cx="50" cy="40" rx="8" ry="13" fill="#e6e0ff" opacity=".7"/>',
};
const art = k =>
  `<svg viewBox="0 0 100 90" aria-hidden="true">${PATCH}${k === 'lodge' ? lodgeArt(S.lodge ? S.lodge.lv : 1) : k === 'wild' ? wildArt(wildNow()) : ART[k]}</svg>`;
const EMPTY =
  '<svg viewBox="0 0 100 90" aria-hidden="true"><ellipse cx="50" cy="66" rx="44" ry="20" fill="#caa67c" stroke="#8f6a43" stroke-width="2" stroke-dasharray="6 4"/><text x="50" y="75" text-anchor="middle" font-size="26" font-weight="700" fill="#7b5a3a">+</text></svg>';
const tree = (x, y) =>
  `<rect x="${x - 0.8}" y="${y}" width="1.6" height="3.4" fill="#6b4a2f"/><circle cx="${x}" cy="${y - 1}" r="4.2" fill="#4f8f3f"/><circle cx="${x - 1.3}" cy="${y - 2.4}" r="2.3" fill="#72b457"/>`;
const RD = 'M0 40H100M0 69.4H100M50 24V150M24 24V40M76 24V40';
const TERRAIN = `<svg class="vsvg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="150" class="dr"/><ellipse cx="27" cy="76" rx="5" ry="2" class="dr2"/><ellipse cx="73" cy="47" rx="5" ry="2" class="dr2"/><ellipse cx="14" cy="96" rx="7" ry="2.4" class="dr2"/><ellipse cx="86" cy="98" rx="6" ry="2.2" class="dr2"/><path d="M0 0H100V27C88 32 76 25 62 29S34 35 20 29S6 27 0 30Z" class="gd"/><ellipse cx="20" cy="14" rx="20" ry="8" class="gd2"/><ellipse cx="82" cy="12" rx="17" ry="7" class="gd2"/><path d="${RD}" class="rl" stroke-width="6.6"/><path d="${RD}" class="rd" stroke-width="5"/>${tree(5, 24)}${tree(95, 24)}</svg>`;
function matsHtml(c) {
  return (
    '<div class="mh">Required materials</div>' +
    Object.keys(c)
      .filter(r => c[r] > 0)
      .map(r => {
        const h = Math.floor(S.res[r] || 0),
          n = c[r];
        return `<div class="mr"><span class="mi" aria-hidden="true">${RESI[r]}</span><span class="mb ${h >= n ? 'ok' : ''}"><i style="width:${Math.min(100, (100 * h) / n)}%"></i><em>${RESN[r]} ${h}/${n}</em></span></div>`;
      })
      .join('')
  );
}
function panelHtml(side) {
  if (msel === null) return '';
  const has = !!S.started,
    full = S.champs.length > 0, // any party can enter; PARTY_MAX is the most
    bn = (S.bench || []).length;
  let t = '',
    d = '',
    body = '',
    btn = '';
  if (msel === 'chamber') {
    t = 'Summoning chamber';
    if (!has) {
      d =
        'Create your hero, and four champions answer their call. The party always includes a tank, a healer and a damage dealer.';
      btn = '<button class="pb" data-act="summon5">👑 Create your hero</button>';
    } else {
      const sc = SUMMON_GOLD;
      d =
        'Call another champion. Any role can appear. New champions wait in your reserve.' +
        (legendFree('emberlyn')
          ? ' Featured legend: Emberlyn, the Cinder Bastion (6★, very rare).'
          : '');
      body =
        matsHtml({ gold: sc }) +
        `<p class="pn">Odds: ${starOdds()
          .map(([s, p]) => `${s}★ ${+p.toFixed(1)}%`)
          .join(' · ')}</p><p class="pn">Reserve ${bn}/10</p>`;
      btn = `<button class="pb" data-act="summon1" ${S.res.gold < sc || bn >= 10 || busy ? 'disabled' : ''}>${bn >= 10 ? 'Reserve full' : 'Summon a champion'}</button>`;
      if (shortHanded()) {
        body += `<p class="pn">⚠️ Too few champions to fill a party, and not enough gold to summon the rest. You can still fight short-handed, wait for wanderers and patrols to turn up gold, or let this town go.</p>`;
        btn += `<button class="pb" data-act="found">${abandon ? 'Tap again: abandon this town' : '🏚️ Found a new town'}</button>`;
      }
    }
  } else if (msel === 'weather') {
    const x = wxNow(),
      ci = Math.floor(x.h / 4);
    t = x.w.e + ' ' + x.w.n;
    d = x.w.d + (x.phase === 'night' ? ' It is nighttime.' : '');
    body =
      '<div class="mh">Today’s forecast</div>' +
      x.f
        .map(
          (k, i) =>
            `<div class="pn" style="margin:3px 0;${i === ci ? 'color:var(--hudt);font-weight:700' : ''}">${WX[k].e} ${WXL[i]}: ${WX[k].n}${i === ci ? ' (now)' : ''}</div>`,
        )
        .join('') +
      '<p class="pn">The weather follows a 24-hour schedule that changes with the season.</p>';
  } else if (typeof msel === 'string' && msel.startsWith('w:')) {
    const w = wanderPanel(msel.slice(2));
    if (!w) return '';
    ({ t, d, body } = w);
  } else if (msel === 'guard') {
    const D = S.def;
    t = 'Guardhouse';
    d = 'Post guards and build walls to protect the island from dungeon breaks.';
    body = `<p class="pn">Guards: ${D.guards.length}/${gSlots()}, ${D.guards.filter(g => g.pat).length} on patrol<br>Walls: Lv ${D.wall}<br>Break damage: −${Math.round((1 - dmul()) * 100)}%</p>`;
    btn =
      '<button class="pb" data-act="opendef">Open defenses</button><button class="pb" data-act="inside">🚪 Enter</button>';
  } else if (msel === 'wild') {
    const w = wildNow();
    t = 'Wildgate';
    d = w.open
      ? `Open now: ${w.z.e} ${w.z.n}. Closes in ${dur(w.left)}.`
      : `Closed. Next opening: ${w.nz.e} ${w.nz.n} in ${dur(w.left)}.`;
    body = S.exp ? `<p class="pn">Gatherers out: back in ${dur(S.exp.end - Date.now())}.</p>` : '';
    btn = '<button class="pb" data-act="openwild">Open Wildgate</button>';
  } else if (msel === 'lodge') {
    const L = S.lodge,
      rs = L.rooms.filter(Boolean).length,
      ch = L.chefs.filter(Boolean).length;
    t = 'Champion lodge · Lv ' + L.lv;
    d = 'Home for champions who have proven themselves in the dungeon.';
    const rx = L.hp > 0 ? atSpot('lodge') : [];
    body = `<p class="pn">Rooms filled: ${rs}/${5 * L.lv}<br>Chefs: ${ch}/${L.lv}<br>Menu: ${MEALS[L.lv - 1]}</p><p class="pn">🛋️ Relaxing here: ${rx.length ? rx.map(c => c.name).join(', ') : 'nobody right now'}</p>`;
    btn =
      '<button class="pb" data-act="openlg">Open lodge</button>' +
      (L.hp > 0 ? '<button class="pb" data-act="inside">🚪 Enter</button>' : '');
    {
      const mh = lodgeMax(L);
      body = hpBarHtml(L.hp, mh) + body;
      if (L.hp < mh) {
        const rc = repCost(lodgeBase(L), L.hp, mh);
        body +=
          (L.hp <= 0
            ? '<p class="pn"><b>Wrecked:</b> residents have no beds and the kitchen is closed.</p>'
            : '') + matsHtml(rc).replace('Required materials', 'Repair cost');
        btn += `<button class="pb" data-act="repair" ${afford(rc) && !busy ? '' : 'disabled'}>Repair</button>`;
      }
    }
  } else if (msel === 'synth') {
    t = 'Unit synthesizer';
    d = 'Dissolve spare champions into star essence.';
    body = `<p class="pn">Reserve champions: ${bn}</p>`;
    btn = `<button class="pb" data-act="opensy" ${!has || busy ? 'disabled' : ''}>Open synthesizer</button>`;
  } else if (msel === 'portal') {
    t = 'Dungeon portal';
    sel = Math.max(1, Math.min(sel, partyCap()));
    const L = mon(sel),
      cap = partyCap(),
      low = S.champs.length ? S.champs.reduce((a, c) => (floorOf(c) < floorOf(a) ? c : a)) : null;
    const short =
      full && S.champs.length < PARTY_MAX
        ? ` <b>Party 1 has ${S.champs.length} of ${PARTY_MAX} champions:</b> you can go in short-handed, but every empty spot makes it harder.`
        : '';
    d = !has
      ? 'Create your hero and call your champions before you enter.'
      : !full
        ? 'Party 1 is empty. Add champions from the Units tab.'
        : sel === RAID.level
          ? `Level ${sel} of 100: 🏚️ The goblin-held town. A goblin warband holds the ruined town beyond the portal, ${RAID.camps.length} districts deep with their warchief at the town hall. Free it district by district. Fallen champions never return.`
          : !seenL(sel)
            ? `Level ${sel} of 100: ❔ Unknown. No scout has returned from this floor. Its monsters, their numbers and any bosses are a mystery until your first attempt.`
            : `Level ${sel} of 100: ${L.count} ${L.name.toLowerCase()} block the way. Fallen champions never return.` +
              (L.bn ? ' <b>⚠️ Bottleneck:</b> stronger, armored foes. +50% loot.' : '');
    d += short;
    if (full)
      body = `${seenL(sel) ? matchupHtml(L.name) : ''}<div class="lvr"><button data-act="lvm" aria-label="Previous level">−</button><span>Level ${sel}</span><button data-act="lvp" aria-label="Next level">+</button></div><p class="pn">${(S.firstDone || []).includes(sel) ? '✓ First-clear relic claimed. Repeat runs still bring back materials.' : `First-clear reward: ${seenL(sel) ? relicOf(sel)[1] + ' ' + relicOf(sel)[2] + ' ×' + relicAmt(sel) : '❔ an unknown relic'}`}</p>${cap < S.unlocked ? `<p class="pn">This party can go up to level ${cap}: ${low.name} has ${floorOf(low) ? 'cleared level ' + floorOf(low) : 'not cleared any levels yet'}.</p>` : ''}<p class="pn">Champions gain a level each time they win on their next uncleared level.</p><p class="pn">Dungeon breaks in <b class="cdv">${left()}</b></p>`;
    btn = `<button class="pb" data-act="enter" ${!full || busy ? 'disabled' : ''}>${busy ? 'Champions are fighting' : sel === RAID.level ? '🏚️ Liberate the town' : !seenL(sel) ? 'Enter the unknown' : L.bn ? 'Attempt breakthrough' : 'Enter portal'}</button>`;
  } else {
    const p = S.plots[msel];
    if (p) {
      t = BLD[p.k].n + ' · Lv ' + p.l;
      d = BLD[p.k].d + '.';
      if (p.l >= 10) body = '<p class="pn">Fully upgraded.</p>';
      else {
        const c = bcost(p.k, p.l);
        body = matsHtml(c);
        btn = `<button class="pb" data-act="up" ${afford(c) && !busy ? '' : 'disabled'}>Upgrade to Lv ${p.l + 1}</button>`;
      }
      if (JOB[p.k]) {
        body = `<p class="pn">Workers: ${(p.w || []).length}/${slots(p)}</p>` + body;
        btn = `<button class="pb" data-act="openwk">Manage workers</button>` + btn;
      }
      if (p.k === 'memorial') {
        const gN = allC().filter(c => c.grief).length,
          fl = (S.fallen || []).slice(-4).reverse();
        body =
          `<p class="pn">Grieving now: ${gN}${fl.length ? '<br>Remembered: ' + fl.map(x => x.n).join(', ') : ''}</p>` +
          body;
      }
      if (p.hp > 0 && ROOMS[p.k]) btn += '<button class="pb" data-act="inside">🚪 Enter</button>';
      const mh = maxHp(p);
      if (p.hp < mh) {
        const rc = repCost(bcost(p.k, p.l - 1), p.hp, mh);
        body =
          hpBarHtml(p.hp, mh) +
          (p.hp <= 0
            ? '<p class="pn"><b>Wrecked:</b> no bonuses or production until it is repaired.</p>'
            : '<p class="pn">Repair it before upgrading.</p>') +
          matsHtml(rc).replace('Required materials', 'Repair cost');
        btn =
          (JOB[p.k] ? '<button class="pb" data-act="openwk">Manage workers</button>' : '') +
          `<button class="pb" data-act="repair" ${afford(rc) && !busy ? '' : 'disabled'}>Repair</button>`;
      } else body = hpBarHtml(p.hp, mh) + body;
    } else if (bk) {
      const c = bcost(bk, 0),
        lk = bldLocked(bk);
      t = BLD[bk].n;
      d = BLD[bk].d + '.';
      body = (lk ? `<p class="pn">🔒 ${lk}</p>` : '') + matsHtml(c);
      btn = `<button class="pb" data-act="build" ${afford(c) && !busy && !lk ? '' : 'disabled'}>Build</button>`;
    } else return '';
  }
  return `<div class="ip ${side}" role="region" aria-label="Details"><button class="x" data-act="close" aria-label="Close">✕</button><h3>${t}</h3><p class="pd">${d}</p>${body}${btn}</div>`;
}
function barHtml() {
  if (typeof msel === 'number' && !S.plots[msel])
    return `<div class="bb"><div class="bs">${Object.keys(BLD)
      // Grouped by category, in BLD_CAT's order.
      .sort(
        (a, b) =>
          Object.keys(BLD_CAT).indexOf(BLD[a].cat) - Object.keys(BLD_CAT).indexOf(BLD[b].cat),
      )
      .map(
        k =>
          `<button class="bc ${bk === k ? 'on' : ''} ${afford(bcost(k, 0)) && !bldLocked(k) ? '' : 'dim'}" data-bk="${k}" aria-label="${BLD[k].n}">${art(k)}<span>${BLD[k].n}</span></button>`,
      )
      .join('')}</div></div>`;
  return `<div class="bb slim"><button class="wx" data-sel="weather" aria-label="Weather forecast">${wxNow().w.e} ${wxNow().w.n}</button>${S.started && S.clearedAt ? `⏳ Break in <b class="cdv">${left()}</b>` : 'Tap a plot to build.'}${S.started && allC().length && !busy ? '<button class="wx walk" data-act="walk">🚶 Back to the streets</button>' : ''}</div>`;
}
const hudHtml = () =>
  `<div class="hud">${['wood', 'stone', 'gold', 'food', 'herbs', 'ore', 'potion'].map(r => `<span class="hc" title="${RESN[r]}">${RESI[r]}<b>${Math.floor(S.res[r] || 0)}</b></span>`).join('')}</div>`;
function mapHtml() {
  const side =
    msel === 'chamber' || msel === 'synth' || msel === 'lodge' || msel === 'guard'
      ? 'r'
      : msel === 'portal' || msel === 'wild' || msel === 'weather'
        ? 'l'
        : typeof msel === 'string' && msel.startsWith('w:')
          ? (WALK[msel.slice(2)] || { x: 0 }).x < 50
            ? 'r'
            : 'l'
          : typeof msel === 'number'
            ? PP[msel][0] < 50
              ? 'r'
              : 'l'
            : '';
  const hud = hudHtml();
  const plots = S.plots
    .map(
      (p, i) =>
        `<button class="mp ${msel === i ? 'on' : ''} ${p && p.hp <= 0 ? 'wreck' : ''}" style="left:${PP[i][0]}%;top:${PP[i][1]}%" data-sel="${i}" aria-label="${p ? BLD[p.k].n + ', level ' + p.l : 'Empty plot. Build here'}">${p ? art(p.k) : EMPTY}${p ? `<b class="lvb">${p.hp <= 0 ? '💥 Wrecked' : 'Lv ' + p.l}</b>${hpMini(p.hp, maxHp(p))}` : ''}</button>`,
    )
    .join('');
  const fx = [
    ['chamber', 24, 15.8, 'Summoning chamber', 'big'],
    ['synth', 50, 15.8, 'Unit synthesizer', 'mid'],
    ['portal', 76, 15.8, 'Dungeon portal', 'big'],
    ['lodge', 50, 72, 'Champion lodge', 'wide'],
    ['wild', 85, 72, 'Wildgate', 'mid'],
    ['guard', 15, 72, 'Guardhouse', 'mid'],
  ]
    .map(
      ([k, x, y, n, z]) =>
        `<button class="mp ${z} ${msel === k ? 'on' : ''} ${k === 'wild' && wildNow().open ? 'gopen' : ''} ${k === 'lodge' && S.lodge.hp <= 0 ? 'wreck' : ''}" style="left:${x}%;top:${y}%" data-sel="${k}" aria-label="${n}">${art(k)}${k === 'lodge' ? `<b class="lvb">${S.lodge.hp <= 0 ? '💥 Wrecked' : 'Lv ' + S.lodge.lv}</b>${hpMini(S.lodge.hp, lodgeMax(S.lodge))}` : ''}</button>`,
    )
    .join('');
  const wq = wxNow(),
    ov = `<div class="wxo ${wq.phase}"></div><div class="wxp ${wq.k}"></div>`;
  const pts = S.def.guards
    .filter(g => g.pat)
    .slice(0, 3)
    .map((g, i) => `<span class="pt pt${i}" aria-hidden="true">💂</span>`)
    .join('');
  return TERRAIN + fx + plots + pts + walkersHtml() + ov + hud + panelHtml(side) + barHtml();
}
let abandon = false;
function act(a) {
  if (a !== 'found') abandon = false;
  if (a === 'close') {
    msel = null;
    bk = null;
  } else if (a === 'found') {
    if (!abandon) {
      abandon = true;
      draw();
      return;
    }
    abandon = false;
    foundTown();
    return;
  } else if (a === 'summon5') {
    heroOpen('new');
    return;
  } else if (a === 'summon1') {
    summonOne();
    return;
  } else if (a === 'lvm') sel = Math.max(1, sel - 1);
  else if (a === 'lvp') sel = Math.min(partyCap(), sel + 1);
  else if (a === 'enter') {
    fight(sel);
    return;
  } else if (a === 'repair') {
    if (busy) return;
    if (msel === 'lodge') {
      const L = S.lodge,
        m = lodgeMax(L),
        rc = repCost(lodgeBase(L), L.hp, m);
      if (!afford(rc)) return;
      for (const r in rc) S.res[r] -= rc[r];
      L.hp = m;
    } else {
      const p = S.plots[msel];
      if (!p) return;
      const m = maxHp(p),
        rc = repCost(bcost(p.k, p.l - 1), p.hp, m);
      if (!afford(rc)) return;
      for (const r in rc) S.res[r] -= rc[r];
      p.hp = m;
    }
    save();
  } else if (a === 'openwk') {
    tab = 'work';
    wk = msel;
    msel = null;
    wsel = null;
    esel = erune = null;
    emsg = '';
    wmsg = '';
    window.scrollTo(0, 0);
  } else if (a === 'walk') {
    msel = null;
    bk = null;
    twBack = false;
    SET.town = 'walk';
    saveSet();
  } else if (a === 'inside') {
    const k = msel;
    msel = null;
    bk = null;
    draw();
    enterRoom(k);
    return;
  } else if (a === 'opendef') {
    tab = 'def';
    msel = null;
    dsel = null;
    dmsg = '';
    window.scrollTo(0, 0);
  } else if (a === 'openwild') {
    tab = 'wild';
    msel = null;
    window.scrollTo(0, 0);
  } else if (a === 'openlg') {
    tab = 'lodge';
    msel = null;
    lsel = null;
    lmsg = '';
    window.scrollTo(0, 0);
  } else if (a === 'opensy') {
    tab = 'synth';
    msel = null;
    syc = false;
    sym = '';
    window.scrollTo(0, 0);
  } else if (a === 'build' || a === 'up') {
    const p = S.plots[msel],
      k = a === 'up' ? p && p.k : bk;
    if (!k || busy || (p && p.hp < maxHp(p)) || (!p && bldLocked(k))) return;
    const c = bcost(k, p ? p.l : 0);
    if (!afford(c)) return;
    for (const r in c) S.res[r] -= c[r];
    if (p) {
      p.l++;
      p.hp = (p.hp ?? 0) + 40;
    } else {
      S.plots[msel] = { k, l: 1, hp: 100 };
      bk = null;
    }
    save();
  }
  draw();
}
function bindMap(el) {
  el.querySelectorAll('[data-sel]').forEach(
    b =>
      (b.onclick = () => {
        const v = b.dataset.sel,
          n = isNaN(+v) ? v : +v;
        msel = msel === n ? null : n;
        bk = null;
        draw();
      }),
  );
  el.querySelectorAll('[data-bk]').forEach(
    b =>
      (b.onclick = () => {
        bk = bk === b.dataset.bk ? null : b.dataset.bk;
        draw();
      }),
  );
  el.querySelectorAll('[data-act]').forEach(b => (b.onclick = () => act(b.dataset.act)));
}
