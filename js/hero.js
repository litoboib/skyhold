// The character creator: your hero, the main character. Made when a town is founded (and offered
// once to towns founded before heroes existed). The hero is a champion like any other: they
// fight, level and can fall for good. They walk the town as you and lead the party in dungeons.
// Settings live in HERO (js/data.js).

let HD = null; // the hero being made: { name, role, cls, el, skill, pers, crest, col }
let heroSkip = false; // "Not now" for this session
let heroMode = 'new'; // 'new': first champion of a town; 'join': joins a town that has champions

const HROLE = {
  tank: 'Stands in front and draws the monsters onto themselves.',
  healer: 'Keeps the party alive with heals.',
  damage: 'Brings the monsters down. Choose how they fight below.',
  enhancer: 'Strengthens the whole party with a support skill.',
  sabotager: 'Weakens the monsters with a curse.',
};
const heroOf = () => allC().find(c => c.hero);
const heroTag = c =>
  c && c.hero
    ? `<span class="hcr" style="color:${c.col}" title="Your hero">${c.crest}</span> `
    : '';
// The first hero of a town is free. Each one after a hero falls costs more, and starts weaker.
const heir = () => heroMode !== 'new' && !!S.heroFell;
const heirPrice = () =>
  Math.round(HERO.reraise * HERO.reraiseGrow ** Math.max(0, (S.heroDeaths || 1) - 1));
const heroCost = () => (heir() ? heirPrice() : 0);
const heroStar = () => (heir() ? HERO.heirStar : HERO.star);
const heroName = () => pick(SYL1) + pick(SYL2);
function heroWhy() {
  const n = (HD.name || '').trim();
  if (!n) return 'Give your hero a name.';
  if (n.length > HERO.nameMax) return `Keep the name to ${HERO.nameMax} letters.`;
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[ -][A-Za-zÀ-ÖØ-öø-ÿ]+)*$/.test(n))
    return 'Use letters only (a space or hyphen between words is fine).';
  if (allC().some(c => c.name === n)) return `There is already a champion called ${n}.`;
  if (HD.role === 'damage' && !HD.cls) return 'Choose a fighting class.';
  if (HD.cls === 'Mage' && !HD.el) return 'Choose an element.';
  if (SKILLS[HD.role] && !HD.skill) return 'Choose a skill.';
  if (heroMode === 'join' && S.champs.length >= 5 && (S.bench || []).length >= 10)
    return 'Your party and reserve are full. Make room first.';
  if (S.res.gold < heroCost()) return `A new hero needs 🪙${heroCost()}.`;
  return '';
}
function heroOpen(mode) {
  heroMode = mode || (S.started ? 'join' : 'new');
  HD = {
    name: heroName(),
    role: 'tank',
    cls: '',
    el: '',
    skill: '',
    pers: 'Brave',
    crest: pick(HERO.crests),
    col: pick(HERO.colors),
  };
  let o = document.getElementById('hero');
  if (!o) {
    o = document.createElement('div');
    o.id = 'hero';
    document.body.appendChild(o);
    o.addEventListener('click', heroClick);
    o.addEventListener('input', e => {
      if (e.target.id !== 'hname') return;
      HD.name = e.target.value;
      heroPrev();
    });
  }
  o.hidden = false;
  heroDraw();
  o.querySelector('.hcard').scrollTop = 0;
}
function heroClose() {
  const o = document.getElementById('hero');
  if (o) o.hidden = true;
}
function heroPrev() {
  const p = document.querySelector('#hero .hprev'),
    e = document.querySelector('#hero .herr');
  if (!p) return;
  const sub = HD.role === 'damage' ? HD.cls : SKILLS[HD.role] ? HD.skill : '';
  p.innerHTML = `<span class="hav" style="border-color:${HD.col}"><span>${RI[HD.role]}</span><i style="background:${HD.col}">${HD.crest}</i></span><div><b>${(HD.name || '').trim() || 'Your hero'}</b><small>${'★'.repeat(heroStar())} ${ROLE[HD.role]}${sub ? ' · ' + (HD.el ? ELS[HD.el].e + ' ' : '') + sub : ''} · ${HD.pers}</small></div>`;
  e.textContent = heroWhy();
  document.querySelector('#hero [data-h="go"]').disabled = !!heroWhy();
}
function heroDraw() {
  const o = document.getElementById('hero'),
    opt = (k, v, on, inner, title) =>
      `<button class="hop ${on ? 'on' : ''}" data-h="${k}" data-v="${v}" aria-pressed="${on}" ${title ? `title="${title}"` : ''}>${inner}</button>`,
    sec = (t, body, note) =>
      `<h3>${t}</h3><div class="hops">${body}</div>${note ? `<p class="hnote">${note}</p>` : ''}`,
    cost = heroCost();
  const roles = Object.keys(ROLE)
      .map(r => opt('role', r, HD.role === r, `<span>${RI[r]}</span><b>${ROLE[r]}</b>`))
      .join(''),
    cls =
      HD.role === 'damage'
        ? sec(
            'Class',
            CLASSES.map(k => opt('cls', k, HD.cls === k, `<b>${k}</b>`)).join(''),
            HD.cls ? DESC[HD.cls] : 'How your hero fights.',
          ) +
          (HD.cls === 'Mage'
            ? sec(
                'Element',
                Object.keys(ELS)
                  .map(k => opt('el', k, HD.el === k, `<span>${ELS[k].e}</span><b>${ELS[k].n}</b>`))
                  .join(''),
                'Their spells follow this element as they grow.',
              )
            : '')
        : SKILLS[HD.role]
          ? sec(
              'Skill',
              SKILLS[HD.role].map(k => opt('skill', k, HD.skill === k, `<b>${k}</b>`)).join(''),
              HD.skill ? DESC[HD.skill] : 'Their gift to the party.',
            )
          : '';
  o.innerHTML = `<div class="hcard" role="dialog" aria-modal="true" aria-labelledby="hh"><h2 id="hh">${heroMode === 'new' ? 'Create your hero' : 'Your hero'}</h2><p class="hsub">${
    heroMode === 'new'
      ? 'Every town is founded by someone. Your hero is the champion you walk as in town and the one who leads the party underground. Four champions will answer their call.'
      : `${S.heroFell ? 'Your hero has fallen. Someone must take their place.' : 'Your town has no hero yet.'} Your hero is the champion you walk as in town and the one who leads the party underground.`
  } Heroes can fall like any champion.</p><div class="hprev"></div><h3><label for="hname">Name</label></h3><div class="hname"><input id="hname" maxlength="${HERO.nameMax}" autocomplete="off" spellcheck="false" value="${HD.name}"><button data-h="dice" aria-label="Random name">🎲</button></div>${sec('Role', roles, HROLE[HD.role])}${cls}${sec(
    'Personality',
    Object.keys(PERS)
      .map(k => opt('pers', k, HD.pers === k, `<b>${k}</b>`))
      .join(''),
    PERS[HD.pers] + ' It shapes how they get along with others.',
  )}${sec(
    'Crest',
    HERO.crests.map(k => opt('crest', k, HD.crest === k, `<span>${k}</span>`)).join(''),
  )}${sec(
    'Colour',
    HERO.colors
      .map(k =>
        opt('col', k, HD.col === k, `<i class="hsw" style="background:${k}"></i>`, 'Colour'),
      )
      .join(''),
  )}<p class="hnote">${heir() ? `A new hero starts at ${HERO.heirStar}★ with ordinary potential, and costs 🪙${cost} (the price doubles with every hero this town loses). You have 🪙${Math.floor(S.res.gold)}.` : `Your hero starts at ${HERO.star}★ with above-average potential.`}</p><p class="herr" aria-live="polite"></p><button class="cta" data-h="go">${heroMode === 'new' ? 'Found the town' : 'Raise this hero'}</button><button class="hlater" data-h="later">Not now</button></div>`;
  heroPrev();
}
function heroClick(e) {
  const b = e.target.closest('[data-h]');
  if (!b) return;
  const k = b.dataset.h,
    v = b.dataset.v,
    inp = document.getElementById('hname');
  if (inp) HD.name = inp.value;
  if (k === 'later') {
    heroSkip = true;
    if (heroMode === 'join') S.heroAsked = true;
    save();
    return heroClose();
  }
  if (k === 'go') return heroMake();
  if (k === 'dice') HD.name = heroName();
  else if (k === 'role') {
    HD.role = v;
    HD.cls = HD.el = HD.skill = '';
  } else if (k === 'cls') {
    HD.cls = v;
    if (v !== 'Mage') HD.el = '';
  } else HD[k] = v;
  const sc = document.querySelector('#hero .hcard').scrollTop;
  heroDraw();
  document.querySelector('#hero .hcard').scrollTop = sc;
}
function heroMake() {
  if (heroWhy()) return heroPrev();
  const c = {
    name: HD.name.trim(),
    role: HD.role,
    star: heroStar(),
    tier: heir() ? HERO.heirTier : HERO.tier,
    v: 1,
    fl: 0,
    lv: 1,
    hero: true,
    crest: HD.crest,
    col: HD.col,
    pers: HD.pers,
  };
  if (HD.cls) c.cls = HD.cls;
  if (HD.el) c.el = HD.el;
  if (HD.skill) c.skill = HD.skill;
  addCls(c);
  S.used = S.used || [];
  S.used.push(c.name);
  S.walker = c.name;
  S.heroName = c.name;
  S.heroAsked = true;
  S.res.gold -= heroCost();
  heroClose();
  if (heroMode === 'new') return summon(c);
  ensureInv(c);
  if (S.champs.length < 5) S.champs.push(c);
  else (S.bench = S.bench || []).push(c);
  save();
  draw();
}
// Called from draw(): opens the creator when a town has no hero yet.
function heroCheck() {
  const o = document.getElementById('hero');
  // A hero who fell is gone like any champion; the town is asked once to raise another.
  if (S.heroName && !heroOf()) {
    // The whole town mourns.
    const M = HERO.mourn;
    allC().forEach(c => {
      c.hap = Math.max(0, (c.hap ?? 50) - M.hap);
      c.rs = Math.max(0, (c.rs ?? 50) - M.rs);
      c.grief = { n: S.heroName, h: Math.max((c.grief && c.grief.h) || 0, M.h) };
    });
    S.report = `${S.heroName}, your hero, has fallen. The whole town mourns.`;
    S.heroDeaths = (S.heroDeaths || 0) + 1;
    S.heroFell = true;
    S.heroName = null;
    S.heroAsked = false;
    heroSkip = false;
    save();
  }
  if ((o && !o.hidden) || view !== 'game' || busy || R || heroSkip || townLost()) return;
  if (!S.started) heroOpen('new');
  else if (!S.heroAsked && !heroOf() && allC().length) heroOpen('join');
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-mkhero]')) heroOpen(S.started ? 'join' : 'new');
});
