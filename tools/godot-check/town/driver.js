// Plays a town by today's rules, inside the game (sent there as text by play.js), and writes down every
// step: what was asked, with which dice, what came of it and what it changed in the save. Its own choices
// come from dice of their own, so that each seed is another town.
/* global S, R, conversation, lifted, fights */
module.exports = ({ seed, days, start, whole }) => {
  const HOUR_ = 36e5,
    mine = seededRng(seed * 7919 + 17),
    rnd_ = n => Math.floor(mine() * n),
    any = l => l[rnd_(l.length)],
    may = p => mine() < p,
    steps = [];
  // ---------- the save as text ----------
  const box = new DataView(new ArrayBuffer(8));
  const exact = v => {
    if (typeof v === 'number') {
      if (Number.isSafeInteger(v)) return v;
      if (!Number.isFinite(v)) throw new Error('a number that is none');
      box.setFloat64(0, v, true);
      let hex = '~';
      for (let i = 0; i < 8; i++) hex += box.getUint8(i).toString(16).padStart(2, '0');
      return hex;
    }
    if (Array.isArray(v)) return v.map(x => (x === undefined ? null : exact(x)));
    if (v && typeof v === 'object') {
      const out = {};
      for (const k in v) if (v[k] !== undefined) out[k] = exact(v[k]);
      return out;
    }
    return v;
  };
  // (The trip's own record is the battle side's, and these two are of the web's save alone.)
  const SKIP = ['mistRun', 'climbV', 'v'];
  let was = {};
  const changes = () => {
    const delta = {},
      now = {};
    for (const k in S) {
      if (S[k] === undefined || SKIP.includes(k)) continue;
      try {
        now[k] = JSON.stringify(exact(S[k]));
      } catch (e) {
        const odd = JSON.stringify(S[k], (_, v) =>
          typeof v === 'number' && !Number.isFinite(v) ? '<<none>>' : v,
        );
        throw new Error(
          `${k}: ...${odd.slice(Math.max(0, odd.indexOf('<<none>>') - 300), odd.indexOf('<<none>>') + 20)}`,
        );
      }
      if (now[k] !== was[k]) delta[k] = JSON.parse(now[k]);
    }
    const gone = Object.keys(was).filter(k => !(k in now));
    was = now;
    return { delta, gone };
  };
  // ---------- what an argument stands for (real() in play.gd) ----------
  const one = n => allC().find(c => c.name === n);
  const real = a => {
    if (Array.isArray(a)) return a.map(real);
    if (!a || typeof a !== 'object') return a;
    if ('@c' in a) return one(a['@c']);
    if ('@stash' in a) return S.stash[a['@stash']];
    if ('@bag' in a) return one(a['@bag'][0]).inv[a['@bag'][1]];
    if ('@worn' in a) return one(a['@worn'][0]).eq[a['@worn'][1]];
    if ('@plot' in a) return S.plots[a['@plot']];
    if ('@guard' in a) return S.def.guards[a['@guard']];
    if ('@S' in a) return S;
    return a;
  };
  const C = c => ({ '@c': c.name });
  const TIDY = () => (relFix(), lodgeFix(), hpFix(), defFix(), jobFix(), calcB());
  /** One step. op: its name in Godot; args as real() reads them; fn: what today's game does. */
  const step = (op, args, fn, { tidy = false, about = null } = {}) => {
    changesOnly(); // (asking the game something here can write in the save too)
    const dice = 1 + rnd_(2 ** 31),
      busy = RUN.busy;
    let ret, last;
    withDice(dice, () => {
      try {
        ret = fn(...args.map(real));
      } catch (e) {
        throw new Error(`step ${steps.length} ${op} ${JSON.stringify(args)}: ${e.stack}`);
      }
      if (tidy) TIDY();
      last = rand();
    });
    let after;
    try {
      after = { ret: exact(ret ?? null), last, ...changes() };
    } catch (e) {
      throw new Error(`after step ${steps.length} ${op} ${JSON.stringify(args)}: ${e.message}`);
    }
    steps.push({ op, args: exact(args), dice, busy, tidy, about, ...after });
    return ret;
  };
  const snake = s => s.replace(/[A-Z]/g, x => '_' + x.toLowerCase());
  /** A step that is one rule, of the same name on both sides. */
  const rule = (name, ...args) => step(snake(name), args, globalThis[name]);
  /** A step that changes the town, after which the page would set right what no longer fits. */
  const deed = (op, args, fn) =>
    step(
      op,
      args,
      (...a) => {
        const got = fn(...a);
        save();
        return got;
      },
      { tidy: true },
    );

  // ---------- the start ----------
  Date.now = () => start;
  setS(fresh());
  clockHeld(() => true);
  setWorld(start);
  steps.push({ op: 'start', ...changes() });
  // The town's mode (js/mode.js), by the seed: every other town is Normal, one in four chooses Hardcore, and the
  // rest choose nothing, which is Hardcore too. Now and then the choice is taken back first.
  const MODE = seed % 2 ? 'normal' : seed % 4 === 2 ? 'hardcore' : '';
  function mode() {
    rule('modeOpen');
    if (!MODE) return;
    if (seed % 5 === 1) {
      rule('chooseMode', MODE === 'normal' ? 'hardcore' : 'normal');
      rule('unchooseMode');
    }
    rule('chooseMode', MODE);
  }
  // What the town says of its mode and of who is hurt.
  function askMode() {
    for (const n of ['isNormal', 'modeOpen', 'canHarden', 'hardenWhy', 'townDays']) rule(n);
    rule('towns', 'normal');
    rule('towns', 'hardcore');
    rule('tm', any(['hero.falls', 'map.mist.rules', 'odds.doomed', 'portal.raid', 'trip.fallen']), {
      ...{ name: 'Ann', names: 'Ann, Bo', days: 3, n: 2, star: 2, gear: '' },
    });
    const all = allC();
    if (!all.length) return;
    const hurt = all.filter(isHurt),
      c = hurt.length && may(0.7) ? any(hurt) : any(all);
    rule('isHurt', C(c));
    rule('hurtLeft', C(c));
    rule('inBed', c.name);
    rule(
      'hurtLine',
      [C(c), ...(may(0.5) ? [C(any(all))] : [])].filter(
        (x, i, l) => i === 0 || x['@c'] !== l[0]['@c'],
      ),
    );
    step('deeds.woke_names', [[C(c)]], l => woke(l).map(x => x.name));
  }
  function opening() {
    mode();
    if (seed % 3 === 0) {
      step('found_plain', ['Aria'], foundPlain, { tidy: true });
      return;
    }
    rule('openingStep');
    rule('openingChoose');
    if (may(0.5)) {
      // (rename() in js/openingview.js)
      // (The rare letters count twice in JavaScript.)
      const names = [
        '𠮷田',
        'Łucja',
        'Bo-Ri',
        'x1',
        '',
        'A name far too long for anyone',
        'Анна Ли',
      ];
      const i = rnd_(5);
      for (const name of ['𠮷' + 'a'.repeat(HERO.nameMax - 1), any(names)])
        step('opening_rename', [i, name], (i, name) => {
          const five = S.opening.five,
            c = five[i];
          name = name.trim();
          if (name === c.name) return '';
          let why = heroNameWhy_(name);
          if (!why && five.some(o => o !== c && o.name === name))
            why = t('hero.why.taken', { name });
          if (why) return why;
          S.used.push((c.name = name));
          save();
          return '';
        });
    }
    step('opening_take', [rnd_(5)], i => openingTake(i), { tidy: true });
    rule('openingGift');
    rule('openingOn', may(0.5));
    if (S.opening.step === 'street') battle('street');
    if (!allC().length || S.opening?.step === 'street') return;
    rule('openingFriends');
    const along = openingFriends()
      .slice(0, openingAlong())
      .map(c => c.name);
    step('opening_set_out', [along], names => {
      // (openingSetOut, but for the battle it starts.)
      const all = allC(),
        c = all.find(c => c.hero);
      S.champs = [c, ...all.filter(o => names.includes(o.name))];
      S.bench = all.filter(o => !S.champs.includes(o));
      S.opening.step = 'fight';
      save();
      return true;
    });
    battle('first');
    rule('openingStep');
    if (S.opening && S.opening.step === 'more') rule('openingWait');
  }
  function heroNameWhy_(n) {
    if (!n) return t('hero.why.name');
    if (n.length > HERO.nameMax) return t('hero.why.long', { max: HERO.nameMax });
    if (!/^\p{L}[\p{L}\p{M}]*(?:[ -]\p{L}[\p{L}\p{M}]*)*$/u.test(n)) return t('hero.why.letters');
    if (
      allC().some(c => c.name === n) ||
      (S.fallen || []).some(f => f.n === n) ||
      Object.values(LEG).some(l => l.name === n)
    )
      return t('hero.why.taken', { name: n });
    return '';
  }

  /** What changed between two steps belongs to neither: Godot is told of it before the next. */
  function changesOnly() {
    const c = changes();
    if (Object.keys(c.delta).length || c.gone.length) steps.push({ op: 'aside', ...c });
  }
  // ---------- battles ----------
  /** A battle from beginning to end in one step, with a player who tries everything (fights.js of the battles' own check). */
  function battle(kind) {
    const asked = [],
      most = kind === 'cut' ? 200 + rnd_(1500) : 12000,
      careful = may(0.6),
      // (In some of them somebody is nearly down all the time, so that they fall.)
      frail = kind !== 'first' && may(0.45);
    return step(
      'deeds.battle',
      [kind, asked, most],
      () =>
        fights.cut(() => {
          if (kind === 'street') startStreet();
          else if (kind === 'defense') startDefense();
          else if (kind === 'first') startDungeon(1);
          else fight(1);
          const r = R;
          if (!r) return null;
          const seen = [];
          for (let i = 0; i < most && !r.over; i++) {
            const c = i % 5 ? null : !i && r.brief ? { k: 'go' } : fights.player(mine, careful);
            if (c && (r.ex || c.k !== 'tap')) order(asked, i, c);
            if (frail && i % 9 === 8)
              order(asked, i, { k: 'hurt', u: ((i - 8) / 9) % r.units.length });
            raidStep(0.05);
            if (i % 200 === 199) seen.push(fights.picture());
          }
          // (Closed in the middle of it: whoever has fallen is written down already.)
          if (!r.over && kind !== 'cut') raidFinish(false);
          const told = tale(r, seen);
          raidForget();
          RUN.busy = false;
          return told;
        }),
      { tidy: true },
    );
  }
  function order(asked, i, c) {
    // (As in fights.js: numbers of few digits.)
    for (const o of [c, c.at, c.dir])
      for (const k in o || {}) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 1024) / 1024;
    asked.push([i, JSON.parse(JSON.stringify(c))]);
    fights.doIt(c);
  }
  /** Back in town a defense that waits begins at once: it is played in a step of its own. */
  function putAway() {
    raidForget();
    RUN.busy = false;
  }
  /** Who may go through the portal, and whose work waits (fight() in js/combat.js); the battle itself is put away. */
  function portal() {
    const all = allC(),
      home_ = all.filter(c => !isOut(c.name)),
      out = all.filter(c => isOut(c.name)),
      own = S.champs.map(c => c.name),
      kinds = {
        some: home_.slice(0, 1 + rnd_(PARTY_MAX)),
        many: all.length > PARTY_MAX && all,
        deep: home_.slice(0, 2),
        out: out.length && [...home_.slice(0, 2), ...out.slice(0, 2)],
        work: home_.filter(c => isWorker(c.name) || isGuard(c.name)).slice(0, PARTY_MAX),
        nobody: [],
        busy: home_.slice(0, 2),
      },
      // (Whoever could be out of the way is met rarely: take it when it is there.)
      kind =
        kinds.out && may(0.5)
          ? 'out'
          : any(Object.keys(kinds).filter(k => k !== 'out' && kinds[k])),
      team = kinds[kind];
    const names = team.map(c => c.name);
    // (The town is as it was afterwards, but for what the portal itself changed.)
    step('deeds.portal', [names, own, kind], (names, own, kind) => {
      const all = allC();
      S.champs = all.filter(c => names.includes(c.name));
      S.bench = all.filter(c => !names.includes(c.name));
      S.last = 'win';
      RUN.busy = kind === 'busy';
      fight(kind === 'deep' ? partyCap() + 1 : 1);
      const got = [!!R, S.last];
      putAway();
      S.champs = all.filter(c => own.includes(c.name));
      S.bench = all.filter(c => !own.includes(c.name));
      return got;
    });
  }
  /** What came of battle or trip r. */
  const tale = (r, seen) => ({
    seen,
    over: r.over,
    won: !!r.won,
    result: r.result || '',
    killed: r.killed,
    t: r.t,
    dead: r.units.filter(u => u.dead).map(u => [u.name, u.foe || '']),
  });
  let went = false; // (WHOLE=1: every town sets out as soon as it can, once.)
  function setOut() {
    if (whole) {
      // (A party that can live through all of it.)
      S.champs.forEach(c => {
        put(c, 'star', 5);
        step('deeds.climb', [C(c), 60], (c, f) => (setFloor(c, f), null));
      });
      step('deeds.gift', [{ food: 200, wood: 60 }], g => {
        for (const k in g) S.res[k] = (S.res[k] || 0) + g[k];
        return null;
      });
    }
    const o = {
      region: any(['woods', 'frost']),
      fed: whole ? 7 : any([2, 4, 7]),
      kits: rnd_(4),
      lantern: may(0.5),
      frame: may(0.5),
      far: whole ? 'near' : any(['half', 'far', 'near']),
      contract: may(0.7) ? any(board(S, any(['woods', 'frost']))).kind : undefined,
    };
    rule('tripWhy', S.champs.map(C));
    step('shortage', [{ '@S': 1 }, expeditionPlan(S.champs.length, o)], shortage);
    // (Over in a day, now and then two, by a clock set forward, unless WHOLE=1: a whole trip takes minutes to play.)
    step(
      'deeds.set_out',
      [o, whole ? TRIP.days : may(0.2) ? 2 : 1],
      (_, days) =>
        fights.cut(() => {
          fight(1, o);
          if (!R) return false;
          R.mist.duration = days * 24 * R.mist.hour;
          tripLeave();
          putAway();
          return (went = true);
        }),
      { tidy: true },
    );
  }
  /** The party in the Mist lives the time that has gone by in town; now and then the player looks in. */
  function onTrip() {
    if (!trip()) return;
    const asked = [],
      looks = may(0.3) ? 20 + rnd_(200) : 0;
    step(
      'deeds.trip_on',
      [asked, looks],
      () =>
        fights.cut(() => {
          const r = trip(),
            seen = [];
          const tick = () => {
            do tripTick();
            while (trip()?.mist.owed > 0.1);
          };
          tick();
          if (looks && !r.over) {
            order(asked, 0, { k: 'look' });
            for (let i = 1; i <= looks && !r.over; i++) {
              const c = R && mine() < 0.3 ? fights.traveler(mine, true) : null;
              if (c) order(asked, i, c);
              S.wt += 300 * CLOCK.speed;
              tripRun(true);
            }
            if (R && !r.over) order(asked, looks + 1, { k: 'back' });
          }
          withBattle(r, () => seen.push(fights.picture()));
          putAway();
          return tale(r, seen);
        }),
      { tidy: true },
    );
  }

  // ---------- questions that change nothing (or only what looking changes) ----------
  const NONE = [
    'portalPrice',
    'portalWaits',
    'townEmpty',
    'skipDays',
    'starOdds',
    'freeBeds',
    'lodgeReady',
    'chefCap',
    'innGuests',
    'gSlots',
    'dmul',
    'left',
    'defenders',
    'guardEligible',
    'jobEligible',
    'wxNow',
    'seasonNow',
    'debtors',
    'prisoners',
    'taxAsk',
    'homeSeekers',
    'potionsAll',
    'freeReserve',
    'freeChamps',
    'strollers',
    'wanderers',
    'shortHanded',
    'partyCap',
    'dayId',
    'visitor',
    'ledger',
    'bowlFor',
    'doorstopLines',
    'townMoney',
    'quarterOpen',
    'watchN',
    'freeChampions',
    'openingAlong',
    'allUnits',
    'twPlaces',
  ];
  const EACH = [
    'stats',
    'mood',
    'resolve',
    'magePath',
    'sleeps',
    'homeTxt',
    'wishes',
    'jobTxt',
    'jobNote',
    'leisureTxt',
    'taxNeed',
    'taxPace',
    'taxShort',
    'taxMark',
    'canHelp',
    'debt',
    'jailLeft',
    'purse',
    'keepForTax',
    'spare',
    'bedWhy',
    'homeMood',
    'homeText',
    'isHome',
    'potionsHeld',
    'noParty',
    'promoInfo',
    'essOf',
    'ambition',
    'restLeft',
    'elsewhere',
    'outTxt',
    'fearful',
    'resident',
    'eqBonus',
    'setBonus',
  ];
  // (A wish for a building names its plot, by number here and as text there.)
  const one_ = (n, c) =>
    n === 'wishes'
      ? step(n, [c], c => wishes(c).map(w => ('k' in w ? { ...w, k: String(w.k) } : w)))
      : rule(n, c);
  // What shows on Stonebridge itself, as it is and with some places in ruins.
  function looks() {
    step('townlooks.built', [], lifted.looks.built);
    step('townlooks.fronts', [], lifted.looks.fronts);
    // (A journal by itself: what was built in any order, a festival some days ago, a vigil by the hour.)
    const works = ['road', 'garden', 'fountain', 'banner'].filter(() => may(0.5));
    step('deeds.built_if', [works, rnd_(2), rnd_(3) - 1], (decor, ago, left) => {
      const was = S.journal;
      S.journal = { decor, festival: dayId() - ago, vigilUntil: worldNow() + left * HOUR_ };
      const out = lifted.looks.built();
      if (was) S.journal = was;
      else delete S.journal;
      return out;
    });
    const down = S.plots.map((p, i) => (p && may(0.5) ? i : -1)).filter(i => i >= 0);
    for (const [plots, inn] of [
      [[], false],
      [down, may(0.5)],
    ])
      step('deeds.dark_if', [plots, inn], (plots, inn) => {
        const all = [...plots.map(i => S.plots[i]), ...(inn && S.lodge ? [S.lodge] : [])],
          hp = all.map(o => o.hp);
        all.forEach(o => (o.hp = 0));
        const out = lifted.looks.dark();
        all.forEach((o, i) => (o.hp = hp[i]));
        return out;
      });
  }
  function ask() {
    looks();
    askMode();
    for (let i = 0; i < 4; i++) {
      const n = any(NONE);
      step(n === 'twPlaces' ? 'townplaces.places' : snake(n), [], () => {
        const got = globalThis[n]();
        // (Of a place only what both sides say alike: a plot's key is text there.)
        if (n === 'twPlaces')
          return got.map(p => ({
            ...p,
            key: String(p.key),
            ...('room' in p ? { room: String(p.room) } : {}),
          }));
        return got || (n === 'doorstopLines' ? [] : got);
      });
    }
    const all = allC();
    if (!all.length) return;
    for (let i = 0; i < 8; i++) one_(any(EACH), C(any(all)));
    const p = rnd_(8);
    if (S.plots[p]) {
      rule('maxHp', { '@plot': p });
      rule('slots', { '@plot': p });
    }
    const k = any(Object.keys(BLD));
    rule('bcost', k, 1 + rnd_(10));
    rule('bldLocked', k);
    rule('topLevel', k);
    rule('homeCost', rnd_(10));
    rule('winPays', 1 + rnd_(12));
    const g = any(goods);
    rule('priceLevel', g);
    rule('sellPays', g, 1 + rnd_(90));
    rule('buyCosts', g, 1 + rnd_(90));
    rule('lodgeCost', 2 + rnd_(4));
    rule('wallCost', 1 + rnd_(5));
    step('board', [{ '@S': 1 }, any(['woods', 'frost'])], board);
    step('far_start', [{ '@S': 1 }], farStart);
    step('party_plan', [{ '@S': 1 }], partyPlan);
    const c = any(all);
    rule('sipAlone', C(c), any([0.1, 0.2, 0.4, 0.6, 0.9]));
    rule('potionReady', C(c), any(['', 'potion', 'mana']));
    rule('potionsMost', C(c), any(POTIONS));
    rule('brewCost', any(POTIONS), 1 + rnd_(5));
    if (c.eq?.main) rule('enchCost', { '@worn': [c.name, 'main'] });
    // (Where in the lane someone stands before the inn, by the first letter of their name: townsfolk.js.)
    step('deeds.lane', [C(c)], c => ((c.name.charCodeAt(0) % 7) - 3) * 0.6);
    step('repair_cost', [Object.keys(c.eq || {}).map(s => ({ '@worn': [c.name, s] }))], repairCost);
    step('expedition_plan', [1 + rnd_(5), plan_()], expeditionPlan);
    step('deeds.preview_load', [expeditionPlan(3, plan_())], p => previewLoad(S, p));
    step('at_spot', [any(Object.keys(LEISURE.spots))], atSpot);
    rule('relicOf', 1 + rnd_(99));
    {
      const spots = placeSpots(S.plots);
      step('place_spots', [S.plots], () => spots);
      step('place_door', [any(Object.values(spots))], placeDoor);
    }
    rule(
      'ingFind',
      any(['farm', 'herb', 'cook', 'mine']),
      any(['woods', 'frost', '']),
      seasonNow(),
      1 + rnd_(3),
    );
  }
  const plan_ = () => ({
    region: any(['woods', 'frost']),
    fed: any([0, 2, 4, 7]),
    kits: rnd_(5),
    lantern: may(0.5),
    frame: may(0.5),
    far: any(['half', 'far', 'near', undefined]),
  });

  // ---------- what a player does ----------
  const free = () => jobEligible().map(c => c.name),
    home = () => allC().filter(c => !isOut(c.name));
  /** A Magic Tower high enough to enchant in, given: no test goes as deep as building one asks. */
  const tower = () => {
    const i = S.plots.findIndex(p => !p),
      mages = free().slice(0, 2);
    if (i >= 0)
      step(
        'deeds.tower',
        [i, 7, mages],
        (i, l, w) => {
          S.plots[i] = { k: 'tower', l, hp: 100 + 40 * (l - 1), w };
          return null;
        },
        { tidy: true },
      );
    return i;
  };
  /** Builds one of a kind on an empty lot, if the town can; gives the lot, or -1. */
  const raise = k => {
    const i = S.plots.findIndex(p => !p);
    if (i >= 0) deed('build_or_raise', [i, k], buildOrRaise);
    return i >= 0 && S.plots[i] ? i : -1;
  };
  /** Sets something in a champion's life (or of the champion, in the town) to try what comes of it. */
  const put = (c, at, v) =>
    step('deeds.put', [c ? C(c) : null, at, v], (c, at, v) => {
      const keys = at.split('.'),
        last = keys.pop();
      if (c) resident(c);
      const o = keys.reduce((o, k) => (o[k] ||= {}), c || S);
      if (v === null) delete o[last];
      else o[last] = v;
      return null;
    });
  const act = (what, a, b, key = '', n = 1) =>
    deed('town_action', [what, a ? C(a) : null, b ? C(b) : null, key, n], townAction);
  const larder = () =>
    step('deeds.gift', [{ wood: 60, stone: 60, food: 60, herbs: 10 }], g => {
      for (const k in g) S.res[k] = (S.res[k] || 0) + g[k];
      return null;
    });
  const DEEDS = {
    promise() {
      // A wish asked, kept in its own way, and paid.
      const all = home().filter(c => !c.jail),
        a = any(all),
        b = any(all.filter(c => c !== a));
      if (!a || !b) return;
      if (resident(a).quest) put(a, 'life.quest', null);
      if (may(0.2) && S.fallen?.length) put(a, 'grief', { n: any(S.fallen).n, h: 9 });
      else if (may(0.2)) put(a, 'missedRuns', 3);
      else if (may(0.3)) put(a, 'memories', [{ kind: 'rescue', who: b.name }]);
      if (may(0.3)) return act('decline', a, b);
      larder();
      act('accept', a, b);
      const q = a.life.quest;
      if (!q) return;
      if (improvements[q.kind]) act('build', a, b, q.kind);
      else if (q.kind === 'honor') act('honor', a, b, q.who);
      else if (q.kind === 'meal') deed('town_meal', [C(a), C(q.who ? one(q.who) : b)], townMeal);
      else act(q.kind, a, b);
      act('claim', a, b);
    },
    care() {
      const all = home().filter(c => !c.jail),
        a = any(all),
        b = any(all.filter(c => c !== a));
      if (!a || !b) return;
      larder();
      const what = any([
        'treat',
        'peace',
        'court',
        'vows',
        'visit',
        'room',
        'festival',
        'train',
        'left',
        'honor',
        'build',
      ]);
      if (what === 'treat')
        put(a, may(0.5) ? 'recoveringUntil' : 'life.illUntil', S.wt + 9 * HOUR_);
      if (what === 'room') put(a, 'life.room', null);
      if (['peace', 'court', 'vows', 'left'].includes(what)) {
        rule('relAdd', a.name, b.name, what === 'peace' ? -200 : 200);
        put(a, 'life.partner', null);
        put(a, 'life.married', null);
      }
      if (what === 'left') {
        const m = any(all.filter(c => c !== a && c !== b));
        if (m) put(b, 'life.partner', m.name);
        deed('town_meal', [C(a), C(b)], townMeal);
      } else if (what === 'vows') {
        put(b, 'life.partner', null);
        act('court', a, b);
        put(a, 'life.since', dayId() - 3);
        act('vows', a, b);
      } else
        act(
          what,
          a,
          b,
          what === 'honor' ? any(S.fallen || [])?.n || '' : any(Object.keys(improvements)),
        );
      if (what === 'visit') all.forEach(c => act('cache', c, b));
    },
    jailed() {
      // A bill nobody can pay, the month in jail, and the debt after it.
      const c = any(home().filter(c => c.tax && !c.jail && !c.owes));
      if (!c || R) return;
      const due = () =>
        step('deeds.due', [[C(c)], 1], (l, h) => {
          for (const c of l) {
            resident(c).coin = 0;
            if (c.tax) c.tax.at = S.wt + h * HOUR_;
            if (c.jail) c.jail.at = S.wt + h * HOUR_;
          }
          return null;
        });
      const pass = h =>
        step('deeds.tick', [h], h => (setWorld(S.wt + h * HOUR_), [checkBreak(), hapTick()]), {
          tidy: true,
        });
      due();
      if (may(0.2)) put(c, 'life.coin', 3000); // (they can pay it themselves)
      const asked = taxAsk();
      if (asked.length) deed('tax_told', [asked.map(C)], taxTold);
      pass(any([26, 26, 100])); // (of more than three days away only the last three are lived)
      if (!one(c.name)?.jail) return;
      if (may(0.4)) {
        rule('townGain', 1500);
        deed('debt_pay', [C(c)], debtPay);
        return;
      }
      due();
      pass(3);
      if (!one(c.name)?.owes) return;
      if (may(0.5)) put(c, 'owes', any([2, 40, 90])); // (nearly worked off)
      const open = S.plots.findIndex(p => p && JOB[p.k] && (p.w || []).length < slots(p)),
        at = open < 0 ? raise('farm') : open;
      if (at >= 0 && S.plots[at].hp <= 0) return;
      if (at >= 0 && free().includes(c.name))
        deed('hire', [at, c.name, (S.plots[at].w || []).length], (i, n) => {
          const p = S.plots[i];
          dropPost(waiting('plot', i)[0]?.n);
          p.w = (p.w || []).concat(n);
          return true;
        });
      pass(30);
      rule('townGain', 1500);
      if (c.owes) deed('debt_pay', [C(c)], debtPay);
    },
    lastHour() {
      // Jail on the hour: a bill nobody can pay, the question answered, then up to its very last hour one by
      // one, or away for more than the three days a town lives of it.
      const c = any(home().filter(c => c.tax && !c.jail && !c.owes && !hasJob(c.name)));
      if (!c || R) return;
      const pass = h =>
        step('deeds.tick', [h], h => (setWorld(S.wt + h * HOUR_), [checkBreak(), hapTick()]), {
          tidy: true,
        });
      pass(1); // (nothing is asked while the town has hours to catch up on)
      step('deeds.bill', [C(c), any([0, 1, 23, 24])], (c, h) => {
        resident(c).coin = 0;
        c.tax = { at: S.wt + h * HOUR_ };
        return null;
      });
      const asked = taxAsk();
      if (!asked.length) return;
      deed('tax_told', [asked.map(C)], taxTold);
      if (may(0.5)) pass(any([73, 90, 95, 96, 97, 98, 120]));
      else pass(any([21, 21.5, 22]));
      for (let n = 0; n < 5 && one(c.name)?.tax; n++) {
        rule('taxMark', C(c));
        pass(1);
      }
    },
    newlyweds() {
      // A home given to one, who then marries someone with a home of their own, or with none.
      const [a, b] = home().filter(c => !c.jail && !resident(c).partner && !isHome(c));
      if (!a || !b) return;
      if (!S.quarter) put(null, 'quarter', { day: dayId(), homes: Array(HOMES.count).fill(null) });
      rule('townGain', 2 * HOMES.price);
      const empty = () => S.quarter.homes.findIndex(h => !h || !h.who.length);
      if (empty() >= 0) deed('give_home', [empty(), C(a)], giveHome);
      if (may(0.5) && empty() >= 0) deed('give_home', [empty(), C(b)], giveHome);
      for (const [c, o] of [
        [a, b],
        [b, a],
      ]) {
        put(c, 'life.partner', o.name);
        put(c, 'life.married', true);
        put(c, 'life.since', dayId());
      }
      step('deeds.tick', [2], h => (setWorld(S.wt + h * HOUR_), [checkBreak(), hapTick()]), {
        tidy: true,
      });
      if (may(0.3) && !a.hero) {
        put(null, 'slain', [{ n: a.name, L: 1, by: 'fight', at: S.wt }]);
        step('bury_left', [], buryLeft, { tidy: true });
      }
    },
    bag() {
      const c = any(home());
      if (!c) return;
      const k = any(POTIONS);
      step('deeds.gift', [{ [k]: 3 }], g => {
        for (const k in g) S.res[k] = (S.res[k] || 0) + g[k];
        return null;
      });
      deed('pack_potion', [C(c), 1 + rnd_(2), k], packPotion);
      const i = c.inv.findIndex(isPotion);
      if (i >= 0) deed('return_potion', [C(c), i], returnPotion);
    },
    nobody() {
      // Everyone is gone, once in a while: the town stands empty until the portal brings someone.
      if (may(0.8) || R || trip()) return;
      put(
        null,
        'slain',
        allC().map(c => ({ n: c.name, L: 1, by: 'defence', town: 1, at: S.wt })),
      );
      step('bury_left', [], buryLeft, { tidy: true });
      put(null, 'heroGone', null);
      step('hero_news', [], () => {
        const was = S.heroGone;
        lifted.heroNews();
        return S.heroGone !== was;
      });
      for (let n = 0; n < 40 && townEmpty(); n++) {
        step('skip_days', [], skipDays);
        step('deeds.tick', [0], h => (setWorld(S.wt + h * HOUR_), [checkBreak(), hapTick()]), {
          tidy: true,
        });
      }
    },
    rites() {
      // The altar takes some of those who try for a high star.
      const c = any(home().filter(c => !c.hero && c.star < 6));
      if (!c) return;
      put(c, 'star', 5);
      step('deeds.climb', [C(c), 99], (c, f) => (setFloor(c, f), null));
      step('deeds.gift', [{ essence: 5000, herbs: 500, ore: 500, wood: 500, stone: 500 }], g => {
        for (const k in g) S.res[k] = (S.res[k] || 0) + g[k];
        return null;
      });
      rule('townGain', 90000);
      for (let n = 0; n < 4 && one(c.name)?.star === 5; n++)
        deed('try_promote', [C(c)], tryPromote);
    },
    loaf() {
      put(null, 'loaf', 1);
      rule('doorstopTold');
    },
    smithy() {
      const have_ = S.plots.findIndex(p => p?.k === 'smithy'),
        i = have_ < 0 ? raise('smithy') : have_,
        who = any(free());
      if (i < 0 || !who || (S.plots[i].w || []).length >= slots(S.plots[i])) return;
      deed('hire', [i, who, (S.plots[i].w || []).length], (i, n) => {
        const p = S.plots[i];
        dropPost(waiting('plot', i)[0]?.n);
        p.w = (p.w || []).concat(n);
        return true;
      });
      step('deeds.gift', [{ wood: 200, stone: 200, ore: 100, food: 60 }], g => {
        for (const k in g) S.res[k] = (S.res[k] || 0) + g[k];
        return null;
      });
      step('deeds.tick', [40], h => (setWorld(S.wt + h * HOUR_), [checkBreak(), hapTick()]), {
        tidy: true,
      });
    },
    odd() {
      // What only comes up once in a long while.
      const all = home().filter(c => !c.jail),
        a = any(all),
        b = any(all.filter(c => c !== a));
      if (!a || !b) return;
      const what = rnd_(5);
      if (what === 0) {
        put(a, 'rs', any([3, 97]));
        rule('resolve', C(a));
        rule('noParty', C(a));
      } else if (what === 1) {
        // A promise of a meal with someone who then dies, or leaves by the altar.
        put(a, 'life.quest', { kind: 'meal', goal: 'A meal', who: may(0.3) ? 'Nobody' : b.name });
        rule('ambition', C(a));
        if (may(0.5) && !b.hero) {
          put(null, 'slain', [{ n: b.name, L: 1, by: 'fight', at: S.wt }]);
          step('bury_left', [], buryLeft, { tidy: true });
        }
      } else if (what === 2 && S.fallen?.length && S.journal) {
        put(null, 'journal.honors', []);
        act('honor', a, b, any(S.fallen).n);
      } else if (what === 3) {
        // (Tournaments are switched off in the game; their rule is kept.)
        step('deeds.duel', [C(a), C(b)], (a, b) => {
          TOURNAMENT.on = true;
          const got = townAction('duel', a, b);
          TOURNAMENT.on = false;
          return got;
        });
      } else if (what === 4 && !S.opening) {
        // The opening where the first trip into the Mist is part of it.
        put(null, 'opening', { step: any(['more', 'wait', 'after', 'bells']), wins: 1 });
        rule('openingWait');
        rule('openingStep');
        if (S.opening) put(null, 'opening', null);
      }
    },
    cut() {
      // The game was closed in the middle of a battle: whoever had fallen in it is buried at the start.
      if (R || allC().length < 5 || !home().length) return;
      const a = any(home()),
        b = any(home());
      put(null, 'slain', [
        { n: a.name, L: 1, by: 'fight', with: [b.name], at: S.wt },
        ...(may(0.3) ? [{ n: b.name, L: 1, by: 'defence', town: 1, at: S.wt }] : []),
        ...(may(0.3) ? [{ n: 'Nobody', L: 1 }] : []),
      ]);
      step('bury_left', [], buryLeft, { tidy: true });
    },
    rooms() {
      const plots = S.plots.map((p, i) => (p ? i : -1)).filter(i => i >= 0),
        key = any([...plots, 'lodge', 'guard']),
        k = String(key),
        F = any(Object.keys(FURNITURE)),
        L = lifted,
        IN = L.IN;
      const enter = () => {
        Object.assign(IN, {
          key,
          room: { props: L.roomProps(key) },
          men: [],
          pick: null,
          bsel: null,
          bmsg: '',
        });
      };
      if (may(0.7)) larder();
      step('room_people', [k], () => L.roomPeople(key).map(o => ({ c: o.c, r: o.r })));
      for (let n = 0; n < 4; n++) {
        const x = 5 + rnd_(350),
          y = 95 + rnd_(380);
        step('furnish', [k, F, x, y], (_, f, x, y) => {
          enter();
          IN.pick = f;
          // (A tap on a piece that is there does the same: it is being placed.)
          L.buildTap(x, y);
          return IN.bmsg;
        });
      }
      const list = S.decor?.[key] || [];
      if (list.length) {
        const i = rnd_(list.length);
        step('deeds.move_piece', [k, i, 5 + rnd_(350), 95 + rnd_(380)], (_, i, x, y) => {
          enter();
          const d = (IN.bsel = S.decor[key][i]);
          const props = IN.room.props;
          // (Where another piece stands a tap picks that one up instead.)
          if (props.some(q => q.decor && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h))
            return '*';
          L.buildTap(x, y);
          return d && IN.bmsg;
        });
        if (may(0.4))
          step('deeds.store_piece', [k, rnd_(list.length)], (_, i) => {
            enter();
            IN.bsel = S.decor[key][i];
            L.buildAct('bstore');
            return null;
          });
      }
      const xy = () => [10 + rnd_(340), 100 + rnd_(370)];
      step('deeds.room_path', [k, xy(), xy()], (_, a, b) => {
        enter();
        return L.iPath({ x: a[0], y: a[1] }, { x: b[0], y: b[1] }).map(p => [p.x, p.y]);
      });
    },
    folkDay() {
      // (Everyone who can be out, each through a day and the end of the one before.)
      if (S.plots.every(p => !p || !JOB[p.k])) raise('farm');
      DEEDS.hire();
      DEEDS.guard();
      DEEDS.guard();
      DEEDS.patrol();
      const n = () => 1 + rnd_(4);
      for (const c of allC()) {
        const day = ['dawn', 'day', 'dusk', 'night'].flatMap(p => Array(n()).fill(p));
        step('deeds.folk_day', [C(c), [...day.slice(rnd_(4)), ...day]], lifted.folkDay);
      }
    },
    small() {
      const c = any(allC());
      if (!c) return;
      rule('outline', ...any(PLACES.placed.map(([n, ...m]) => [n, m])));
      step('no_change', [C(c)], lifted.noChange);
      if (may(0.2)) deed('wear_skin', [C(c), any(SKINS).id], (c, id) => ((c.skin = id), null));
      if (may(0.2))
        deed('set_look', [C(c), { hair: rnd_(5), cut: rnd_(4) }], (c, l) => ((c.look = l), null));
      if (may(0.2)) deed('walk_as', [C(c)], c => ((S.walker = c.name), null));
      if (may(0.2)) deed('hero_later', [], () => ((S.heroAsked = true), null));
      if (may(0.3) && S.heroName) {
        // (Their name goes from the living, as if they had fallen.)
        for (const h of allC().filter(c => c.hero)) put(h, 'hero', null);
        if (may(0.7)) put(null, 'heroGone', null);
        step('hero_news', [], () => {
          const was = S.heroGone;
          lifted.heroNews();
          return S.heroGone !== was;
        });
      }
    },
    folk() {
      const all = allC(),
        you = one(S.walker) || all[0];
      if (!you) return;
      step('deeds.folk', [C(you)], you => {
        lifted.TW.you = { c: you };
        lifted.TW.men = [];
        lifted.folkPeople();
        return {
          out: lifted.TW.men
            .slice(1)
            .map(m => m.c.name)
            .sort(),
          roles: allC().map(c => {
            const { r, work } = lifted.folkRole(c);
            return work ? { r, at: work[0], side: work[1] } : { r };
          }),
        };
      });
    },
    due() {
      // Empty purses with the bill at the door: jail, and what comes after it.
      const all = home().filter(() => may(0.5));
      if (all.length)
        step('deeds.due', [all.map(C), 1 + rnd_(30)], (l, h) => {
          for (const c of l) {
            resident(c).coin = 0;
            if (c.tax) c.tax.at = S.wt + h * HOUR_;
            if (c.jail) c.jail.at = S.wt + h * HOUR_;
          }
          return null;
        });
    },
    hearts() {
      // Two who are close; married, or about to be.
      const [a, b] = home().filter(c => !resident(c).partner);
      if (a && b)
        step('deeds.hearts', [C(a), C(b), may(0.5)], (a, b, wed) => {
          relAdd(a.name, b.name, 90);
          if (wed) {
            Object.assign(resident(a), { partner: b.name, married: true, since: dayId() });
            Object.assign(resident(b), { partner: a.name, married: true, since: dayId() });
          }
          return null;
        });
    },
    build() {
      const i = rnd_(8),
        p = S.plots[i];
      deed('build_or_raise', [i, p ? p.k : any(Object.keys(BLD))], buildOrRaise);
    },
    repair() {
      if (may(0.4)) deed('repair_lodge', [], repairLodge);
      else deed('repair_plot', [rnd_(8)], i => (S.plots[i] ? repairPlot(i) : false));
    },
    lodge() {
      if (may(0.5)) step('deeds.trips', [], () => ((S.tripsHome = (S.tripsHome || 0) + 2), null));
      deed('lodge_raise', [], lodgeRaise);
    },
    tower: () => deed('build_watchtower', [], buildWatchtower),
    wall: () =>
      deed('raise_wall', [], () => {
        const n = S.def.wall + 1;
        if (n > 5 || !spend(wallCost(n))) return false;
        S.def.wall = n;
        return true;
      }),
    hire() {
      const at = S.plots.map((p, i) => [p, i]).filter(([p]) => p && JOB[p.k]),
        who = any(free());
      if (!at.length || !who) return;
      const [p, i] = any(at);
      deed('hire', [i, who, (p.w || []).length], (i, n) => {
        const p = S.plots[i];
        if ((p.w || []).length >= slots(p)) return false;
        dropPost(waiting('plot', i)[0]?.n);
        p.w = (p.w || []).concat(n);
        return true;
      });
    },
    fire() {
      const at = S.plots.map((p, i) => [p, i]).filter(([p]) => p?.w?.length);
      if (!at.length) return;
      const [p, i] = any(at);
      deed('relieve', [i, any(p.w)], (i, n) => {
        S.plots[i].w = S.plots[i].w.filter(x => x !== n);
        return null;
      });
    },
    cook() {
      const L = S.lodge,
        who = any(free());
      if (!L || !who) return;
      deed('hire_cook', [rnd_(L.chefs.length), who], (i, n) => {
        const r = S.lodge.rooms.indexOf(n);
        if (r >= 0) S.lodge.rooms[r] = null;
        S.lodge.chefs[i] = n;
        return true;
      });
    },
    uncook: () => {
      if (S.lodge)
        deed('relieve_cook', [rnd_(S.lodge.chefs.length)], i => ((S.lodge.chefs[i] = null), null));
    },
    guard() {
      const who = any(free());
      if (!who) return;
      const n = S.def.guards.length;
      deed('hire_guard', [who, n], who => {
        if (S.def.guards.length >= gSlots()) return false;
        dropPost(waiting('guard')[0]?.n);
        S.def.guards.push({ n: who, pat: false });
        return true;
      });
    },
    unguard: () => {
      if (S.def.guards.length)
        deed('relieve_guard', [rnd_(S.def.guards.length)], i => (S.def.guards.splice(i, 1), null));
    },
    patrol: () => {
      if (S.def.guards.length)
        deed('patrol', [rnd_(S.def.guards.length)], i => {
          const g = S.def.guards[i];
          return (g.pat = !g.pat);
        });
    },
    join() {
      const c = any(S.bench || []);
      if (!c || S.champs.length >= PARTY_MAX) return;
      deed('join_party', [C(c)], c => {
        const why = noParty(c);
        if (why) return why;
        S.bench.splice(S.bench.indexOf(c), 1);
        S.champs.push(c);
        return '';
      });
    },
    swap() {
      const a = any(S.champs),
        b = any(S.bench || []);
      if (!a || !b || isOut(a.name)) return;
      deed('swap_party', [C(a), C(b)], (a, b) => {
        const why = noParty(b, a);
        if (why) return why;
        const i = S.champs.indexOf(a),
          j = S.bench.indexOf(b);
        S.champs[i] = b;
        S.bench[j] = a;
        return '';
      });
    },
    stepDown() {
      const i = rnd_(S.champs.length);
      if (S.champs.length > 1 && !isOut(S.champs[i].name))
        deed('deeds.rest', [i], i => (S.bench.push(S.champs.splice(i, 1)[0]), null));
    },
    promote() {
      const c = any(home());
      if (!c) return;
      if (may(0.5) && c.star < 6) step('deeds.climb', [C(c), 60], (c, f) => (setFloor(c, f), null));
      deed('try_promote', [C(c)], tryPromote);
    },
    synth() {
      if (!S.bench?.length) return;
      const who = [any(S.bench).name, may(0.3) ? any(S.bench).name : '-'];
      deed('synth', [who], synth);
    },
    gear() {
      const c = any(home());
      if (!c) return;
      for (let n = 0; n < 6; n++) {
        const k = rnd_(4);
        if (k === 0 && S.stash.length)
          deed('gear', ['give', C(c), rnd_(S.stash.length)], (_, c, i) => fromStash(c, i));
        else if (k === 1) deed('gear', ['equip', C(c), rnd_(10)], (_, c, i) => equip(c, i));
        else if (k === 2) deed('gear', ['stash', C(c), rnd_(10)], (_, c, i) => toStash(c, i));
        else if (Object.keys(c.eq).length)
          deed('gear', ['unequip', C(c), any(Object.keys(c.eq))], (_, c, s) => unequip(c, s));
      }
    },
    mend() {
      const c = any(home());
      if (!c) return;
      const own = Object.keys(c.eq).map(s => ({ '@worn': [c.name, s] }));
      deed('deeds.wear', [own, 5 + rnd_(70)], (l, n) => {
        l.forEach(it => it && (it.durability = n));
        return null;
      });
      for (let n = own.length; n > 0; n -= 1 + rnd_(3))
        step('repair_cost', [own.slice(0, n)], repairCost);
      deed('town_repair', [own], townRepair);
    },
    enchant() {
      const at = S.plots.findIndex(p => p?.k === 'tower' && p.hp > 0),
        i = at < 0 ? tower() : at,
        j = S.stash.findIndex(it => !isCon(it));
      if (i < 0 || j < 0) return;
      const r = any(Object.keys(ELS));
      step('ench_chance', [(S.plots[i].w || []).map(n => ({ '@c': n })), r], enchChance);
      deed('enchant', [{ '@plot': i }, { '@stash': j }, r], enchant);
    },
    brew() {
      const at = S.plots.findIndex(p => p?.k === 'apoth'),
        i = at < 0 ? raise('apoth') : at;
      if (i < 0) return;
      deed('brew_start', [{ '@plot': i }, any(POTIONS), 1 + rnd_(4)], brewStart);
      if (may(0.2)) deed('brew_stop', [{ '@plot': i }], brewStop);
    },
    potions() {
      const c = any(home());
      if (!c) return;
      deed('pack_potion', [C(c), 1 + rnd_(3), any(POTIONS)], packPotion);
      const i = c.inv.findIndex(isPotion);
      if (i >= 0 && may(0.5)) deed('return_potion', [C(c), i], returnPotion);
    },
    // What the journal's buttons ask, with just enough and just too little of it.
    edges() {
      const all = home();
      if (all.length < 2) return;
      const a = any(all),
        b = any(all.filter(c => c !== a)),
        near = n => (may(0.5) ? n : n - 0.5),
        fond = n => rule('relAdd', a.name, b.name, n - relV(a.name, b.name)),
        single = () => {
          for (const c of [a, b]) for (const k of ['partner', 'married']) put(c, 'life.' + k, null);
        };
      put(null, 'res.wood', near(3));
      put(a, 'life.room', null);
      act('room', a);
      put(null, 'res.herbs', near(2));
      put(a, 'life.illUntil', S.wt + 9 * HOUR_);
      act('treat', a);
      put(null, 'res.food', near(6));
      put(null, 'journal.festival', 0);
      act('festival', a);
      fond(-20);
      put(null, 'res.food', near(2));
      for (const c of [a, b]) put(c, 'life.peace', 0);
      act('peace', a, b);
      for (const n of [59.5, 60]) {
        single();
        fond(n);
        act('court', a, b);
      }
      single();
      fond(80);
      act('court', a, b);
      for (const [n, days] of [
        [74.5, 2],
        [75, 1],
        [75, 2],
      ]) {
        fond(n);
        put(a, 'life.since', dayId() - days);
        act('vows', a, b);
      }
      // (And an hour of work in a workshop above its first level.)
      const p = S.plots.findIndex(p => p?.k === 'farm' && p.hp > 0 && p.w?.length);
      if (p < 0) return;
      step('deeds.level', [p, 2 + rnd_(4)], (p, l) => ((S.plots[p].l = l), null));
      step('prod_hour', [], () => void prodHour(), { tidy: true });
    },
    market() {
      const g = any(goods);
      if (may(0.6)) deed('sell', [g, 1 + rnd_(80)], sell);
      else deed('buy', [g, 1 + rnd_(40)], buy);
    },
    tax() {
      for (const c of allC()) {
        if (canHelp(c) && may(0.5)) deed('tax_help', [C(c)], taxHelp);
        if (c.jail && may(0.5)) deed('debt_pay', [C(c)], debtPay);
      }
      const l = taxAsk();
      if (l.length) deed('tax_told', [l.map(C)], taxTold);
    },
    home() {
      const c = any(home());
      if (c && S.quarter) deed('give_home', [rnd_(12), C(c)], giveHome);
    },
    honor() {
      const all = home();
      if (all.length < 2) return;
      const a = any(all),
        b = any(all.filter(c => c !== a));
      const what = any([
        'accept',
        'claim',
        'decline',
        'visit',
        'cache',
        'train',
        'room',
        'treat',
        'festival',
        'court',
        'vows',
        'peace',
        'duel',
        'buy',
        'sell',
        'build',
        'honor',
      ]);
      deed(
        'town_action',
        [
          what,
          C(a),
          C(b),
          any([...Object.keys(improvements), ...goods, ...(S.fallen || []).map(f => f.n)]),
          1 + rnd_(9),
        ],
        townAction,
      );
    },
    talk() {
      const hero = one(S.walker) || S.champs[0],
        c = any(home().filter(c => c !== hero));
      if (!hero || !c || isOut(hero.name)) return;
      for (let n = 1 + rnd_(4); n > 0; n--) {
        const what = any([
            'chat',
            'plans',
            'feel',
            'meal',
            'recall',
            'askquest',
            'promise',
            'rumor',
          ]),
          r = any(['wander', 'work', 'patrol', 'post', '']);
        deed('deeds.talk', [talked, C(hero), C(c), what, r], (seen, hero, c, what, r) => {
          const scene = {
            sel: { m: { c, r }, cursor: seen.cursor },
            you: { c: hero },
            chats: { ...seen.chats },
          };
          const had = (c.memories || []).length;
          conversation(scene, what, 'x');
          const { line = '', note = '' } = scene.talk || {},
            idle = [...ROOMTALK.warm, ...ROOMTALK.clash].includes(line);
          talked = { chats: scene.chats, cursor: scene.sel.cursor || 0 };
          return {
            line: idle ? '*' : line,
            note,
            icon: what === 'recall' && !had ? '💬' : scene.sel.m.say.s,
            talk: talked,
          };
        });
      }
    },
    hero() {
      // (heroMake() in js/hero.js)
      const role = any(['tank', 'healer', 'damage', 'enhancer', 'sabotager']),
        cls = role === 'damage' ? any([...CLASSES, '']) : '',
        h = {
          name: any(['Ola', 'Zoë Bright', 'x2', 'Kestik', S.heroName || 'Una']),
          role,
          cls,
          el: cls === 'Mage' ? any(Object.keys(ELS)) : '',
          skills: SKILLS[role] && may(0.7) ? SKILLS[role].slice(0, SUPPORT_LEARN[HERO.star]) : [],
          pers: 'Kind',
          crest: HERO.crests[1],
          col: HERO.colors[2],
        };
      deed('make_hero', [h], h => {
        const why =
          heroNameWhy_(h.name) ||
          (h.role === 'damage' && !h.cls && t('hero.why.class')) ||
          (h.cls === 'Mage' && !h.el && t('hero.why.element')) ||
          (SKILLS[h.role] && h.skills.length < SUPPORT_LEARN[HERO.star]
            ? t('hero.why.skill', { n: SUPPORT_LEARN[HERO.star] })
            : '') ||
          (S.champs.length >= PARTY_MAX && (S.bench || []).length >= 10 && t('hero.why.full')) ||
          '';
        if (why) return why;
        const c = {
          name: h.name,
          role: h.role,
          star: HERO.star,
          tier: HERO.tier,
          v: 1,
          fl: 0,
          lv: 1,
          hero: true,
          crest: h.crest,
          col: h.col,
          pers: h.pers,
        };
        if (h.cls) c.cls = h.cls;
        if (h.el) c.el = h.el;
        if (h.skills.length) c.sskills = [...h.skills];
        addCls(c);
        S.used = S.used || [];
        S.used.push(c.name);
        S.walker = S.heroName = c.name;
        S.heroAsked = true;
        ensureInv(c);
        if (S.champs.length < PARTY_MAX) S.champs.push(c);
        else (S.bench = S.bench || []).push(c);
        return '';
      });
    },
    plan: () =>
      deed('set_plan', ['formation', any(['ranks', 'wedge', 'arc', 'none'])], (k, v) => {
        if (!FORMATIONS.includes(v) || partyPlan(S)[k] === v) return false;
        S[k] = v;
        return true;
      }),
    retrain() {
      const c = any(home());
      if (c)
        deed('retrain', [C(c), any(Object.keys(ELS))], (c, el) => {
          if (!townPay(RETRAIN)) return false;
          c.el = el;
          return true;
        });
    },
    odds() {
      // How deep the dungeon is opened up only matters here for whom the portal calls.
      step('deeds.odds', [1 + rnd_(99)], n => {
        const own = S.unlocked;
        S.unlocked = n;
        const got = starOdds();
        S.unlocked = own;
        return got;
      });
    },
    skin() {
      const k = any(SKINS);
      deed('buy_skin', [k.id], id => {
        const k = SKINS.find(x => x.id === id);
        if ((S.skins || []).includes(id) || !townPay(k.p)) return false;
        (S.skins ||= []).push(id);
        return true;
      });
    },
    moments() {
      if (S.thirty !== undefined) rule('thirtyTold');
      if (bowlFor()) {
        step('bowl_lines', [bowlFor()], n => bowlLines(n) || []);
        rule('bowlTold');
      }
      if (doorstopLines()) rule('doorstopTold');
    },
  };
  let talked = { chats: {}, cursor: 0 };
  const names = Object.keys(DEEDS);
  // The page: every hour or so the clock is read; in between the player does things.
  let count = 0;
  opening();
  const end = S.wt + days * 24 * HOUR_;
  while (S.wt < end && count++ < 5000) {
    const h = any([1, 1, 2, 3, 5, 9]) + (may(0.3) ? 0.37 : 0);
    step(
      'deeds.tick',
      [h],
      h => {
        setWorld(S.wt + h * HOUR_);
        return [checkBreak(), hapTick()];
      },
      { tidy: true },
    );
    if (may(0.25))
      step(
        'deeds.gift',
        [
          seed % 2
            ? { wood: 300, stone: 300, food: 60, herbs: 30, ore: 30, essence: 200 }
            : { wood: 60, stone: 60, food: 20, herbs: 6, ore: 6, essence: 5 },
        ],
        g => {
          for (const k in g) S.res[k] = (S.res[k] || 0) + g[k];
          return null;
        },
      );
    // (Every other town is rich, so that what costs much is tried too.)
    if (may(0.35)) rule('townGain', rnd_(seed % 2 ? 9000 : 1500));
    onTrip();
    if (S.breakQ > 0) battle('defense');
    if (may(0.5)) deed('back_to_work', [], () => backToWork());
    for (let n = rnd_(4); n > 0; n--) DEEDS[any(names)]();
    if (S.portal?.held >= 1e4) S.portal.held = 0;
    if (may(0.12)) portal();
    if (may(0.15)) DEEDS.folkDay();
    if (may(0.06)) DEEDS.lastHour();
    if (may(0.06)) DEEDS.jailed(); // (it takes many steps to come to anything: often)
    if (may(0.4)) ask();
    // (One Normal town in two becomes Hardcore in its second half; before that it is asked in vain now and then.)
    if (
      MODE === 'normal' &&
      (seed % 4 === 3 ? S.wt > end - (days * 12 + 5) * HOUR_ : may(0.03) && !!hardenWhy()) &&
      S.mode === 'normal'
    )
      step('harden', [], harden, { tidy: true });
    if (
      !trip() &&
      S.champs.length &&
      S.champs.length <= PARTY_MAX &&
      !S.champs.some(c => isOut(c.name))
    ) {
      if (may(0.08)) {
        if (battle(may(0.8) ? 'dungeon' : 'cut') && S.slain)
          step('bury_left', [], buryLeft, { tidy: true });
      } else if (whole ? !went : may(0.08)) setOut();
    }
    changesOnly();
  }
  // Everyone is gone and the town given up: a new one, which remembers it. (Only an older save can say `fell`.)
  rule('townLost');
  if (seed % 3) put(null, 'fell', true);
  rule('townLost');
  if (R) return steps;
  put(null, 'champs', []);
  put(null, 'bench', []);
  rule('townLost');
  step('found_town', [], () => (foundTown(), worldNow(), null), { tidy: true });
  rule('townLost');
  return steps;
};
