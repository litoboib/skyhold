// Persistent town life. Outcomes use the local calendar and roster, never the battle dice.
import { S, allC, RUN } from './core.js';
import { relAdd, relV, clash } from './relationships.js';
import { isOut, seasonNow } from './wildgate.js';
import { playMs, worldNow } from './clock.js';
import { COST, PAY, TOURNAMENT } from './economy.js';
import { keepForTax, spare } from './lodge.js';
import { buy, goods, sell } from './market.js';
import { pays, townGain } from './money.js';
import { homeLoss } from './homes.js';
import { t } from './text.js';
import { jailed, wage } from './jail.js';

// Each personality: where they come from, what they would like, and the kind of thing it is.
export const origins = {
  Cheerful: [t('hold.past.Cheerful'), t('hold.goal.festival'), 'festival'],
  Brave: [t('hold.past.Brave'), t('hold.goal.victory'), 'victory'],
  Shy: [t('hold.past.Shy'), t('hold.goal.meal'), 'meal'],
  'Hot-headed': [t('hold.past.HotHeaded'), t('hold.goal.train'), 'train'],
  Calm: [t('hold.past.Calm'), t('hold.goal.garden'), 'garden'],
  Proud: [t('hold.past.Proud'), t('hold.goal.banner'), 'banner'],
  Kind: [t('hold.past.Kind'), t('hold.goal.meal'), 'meal'],
  Loner: [t('hold.past.Loner'), t('hold.goal.room'), 'room'],
  Curious: [t('hold.past.Curious'), t('hold.goal.visit'), 'visit'],
  Stubborn: [t('hold.past.Stubborn'), t('hold.goal.train'), 'train'],
};
export const dayId = (time = worldNow()) => {
  const d = new Date(time);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
export const daySeason = () => seasonNow();
export const guests = [
  [t('hold.guest.herbs'), t('hold.says.herbs'), 'herbs'],
  [t('hold.guest.stone'), t('hold.says.stone'), 'stone'],
  [t('hold.guest.wood'), t('hold.says.wood'), 'wood'],
  [t('hold.guest.food'), t('hold.says.food'), 'food'],
];
export const visitor = () => guests[dayId() % guests.length];
export function ledger() {
  return (S.journal ||= { rep: 0, news: [], decor: [], honors: [] });
}
export function resident(c) {
  return (c.life ||= { coin: 0, trust: 0, training: 0 });
}
export function reportTown(line, when = worldNow()) {
  const j = ledger();
  j.news.unshift({ day: dayId(when), line });
  j.news.length = Math.min(j.news.length, 50);
  return line;
}
function favor(c, value) {
  const j = ledger(),
    p = resident(c);
  j.rep = Math.min(100, Math.max(-100, j.rep + value));
  p.trust = Math.min(20, Math.max(-20, p.trust + value));
}
// A promise nobody can keep any more: a meal with, or a service for, someone who was dissolved.
// (A companion who fell is honoured instead: recordLoss.)
function outOfReach(q) {
  if (!q || q.done || !q.who) return false;
  return q.kind === 'meal'
    ? !allC().some(x => x.name === q.who)
    : q.kind === 'honor' && !S.fallen?.some(f => f.n === q.who);
}
export function ambition(c) {
  const [past, goal, kind] = origins[c.pers] || origins.Curious;
  const p = resident(c);
  if (outOfReach(p.quest)) delete p.quest;
  if (p.quest) return { past, ...p.quest };
  if (c.grief && S.fallen?.some(f => f.n === c.grief.n))
    return {
      past,
      kind: 'honor',
      goal: t('hold.goal.honorFor', { name: c.grief.n }),
      who: c.grief.n,
    };
  if (c.missedRuns >= 3) return { past, kind: 'victory', goal: t('hold.goal.run') };
  const rescue = c.memories?.find(m => m.kind === 'rescue');
  if (rescue && allC().some(x => x.name === rescue.who))
    return {
      past,
      kind: 'meal',
      goal: t('hold.goal.mealWith', { name: rescue.who }),
      who: rescue.who,
    };
  return { past, kind, goal };
}
export function progress(c, kind, who = '') {
  const p = resident(c),
    q = p.quest;
  if (!q || q.done || q.kind !== kind || (q.who && q.who !== who)) return;
  q.done = true;
  reportTown(t('hold.news.promise', { name: c.name, goal: q.goal }));
}
export function townMeal(a, b) {
  progress(a, 'meal', b.name);
  progress(b, 'meal', a.name);
  if (resident(b).partner && b.life.partner !== a.name && relV(a.name, b.name) >= 30) {
    const mate = allC().find(c => c.name === b.life.partner);
    if (mate && mate !== a) {
      relAdd(a.name, mate.name, -2);
      reportTown(t('hold.news.left', { mate: mate.name, a: a.name, b: b.name }));
    }
  }
}
// Champion c has left the town for good: whoever they were courting or married to is single.
export function partWays(c) {
  homeLoss(c); // (their husband or wife keeps their home: before the marriage is struck off)
  const life = allC().find(x => x !== c && x.name === c.life?.partner)?.life;
  if (!life || life.partner !== c.name) return;
  delete life.partner;
  delete life.married;
}
export function recordLoss(c) {
  const j = ledger(),
    p = resident(c);
  partWays(c);
  for (const other of allC()) {
    const q = other.life?.quest;
    if (q && q.who === c.name && q.kind === 'meal' && !q.done) {
      q.kind = 'honor';
      q.goal = t('hold.goal.memorial', { name: c.name });
    }
  }
  j.honors.push({
    name: c.name,
    wins: c.wins || 0,
    weapon: c.eq?.main?.n || '',
    deed: p.quest?.claimed ? p.quest.goal : '',
  });
  reportTown(t('hold.news.fallen', { name: c.name }));
}
export function legendAfter(c, win) {
  if (win) progress(c, 'victory');
  const w = c.eq?.main;
  if (w?.saga?.title && w.saga.victories === 5 && win)
    reportTown(t('hold.news.five', { name: c.name, weapon: w.n }));
}
// A piece of furniture (FURNITURE in js/buildings.js) for their room, which goes to storage.
function furnish(p, key) {
  p.room = t('hold.nook.' + key);
  const stock = (S.furn ||= {});
  stock[key] = (stock[key] || 0) + 1;
}
const ILL_EVERY = 6; // days from one chill in town to the next
export function socialHour(time) {
  const list = allC().filter(c => !isOut(c.name));
  if (!list.length || RUN.busy) return;
  const hr = new Date(time).getHours(),
    day = dayId(time);
  const byName = new Map(list.map(c => [c.name, c]));
  const onDuty = new Set([
    ...(S.def?.guards || []).map(g => g.n),
    ...(S.lodge?.chefs || []),
    ...S.plots.flatMap(p => p?.w || []),
  ]);
  for (const c of list) {
    const p = resident(c);
    if (p.partner && !byName.has(p.partner) && !isOut(p.partner)) {
      delete p.partner;
      delete p.married;
    }
    const shift = onDuty.has(c.name);
    if (p.illUntil > time) {
      p.activity = 'Resting';
      continue;
    }
    if (shift && hr >= 7 && hr < 18) {
      p.activity = 'Working';
      // Wages come from local customers, never silently spend the town's crystals.
      if (PAY.at.includes(hr)) wage(c, PAY.day / PAY.at.length, time);
    } else if (hr < 6 || hr >= 22) p.activity = 'Sleeping';
    else if (hr === 7 || hr === 18) {
      // Nothing to pay: a bed at the inn comes with its meals (innNight in js/lodge.js).
      p.activity = 'Eating';
    } else if (hr === 10 || hr === 16) {
      p.activity = 'Training';
      p.training = Math.min(100, p.training + 1);
    } else if (
      hr === 14 &&
      spare(c, keepForTax(c, time)) >= COST.nook &&
      !p.room &&
      pays(c, COST.nook)
    ) {
      p.activity = 'Shopping';
      furnish(p, ['lamp', 'plant', 'rug'][c.name.length % 3]);
      progress(c, 'room');
      reportTown(t('hold.news.bought', { name: c.name, thing: p.room.toLowerCase() }), time);
    }
    // (A key, saved with them: 'journal.doing.' in js/text.js.)
    // eslint-disable-next-line skyhold/words
    else p.activity = 'Visiting friends';
  }
  // One pair gets a scene each hour, bounded even for a large reserve.
  const i = (day + hr) % list.length,
    a = list[i],
    b = list[(i + 1) % list.length];
  if (hr === 8 && day % ILL_EVERY === 0) {
    // Each in turn. (By the day alone it was the same champion every time in a town of 2, 3 or 6.)
    const ill = list[(day / ILL_EVERY) % list.length],
      p = resident(ill);
    if ((p.illUntil || 0) < time) {
      p.illUntil = time + 4 * 3600000;
      p.activity = 'Resting';
      reportTown(t('hold.news.ill', { name: ill.name }), time);
    }
  }
  if (a === b || hr < 7 || hr > 21) return;
  const pa = resident(a),
    pb = resident(b),
    bond = relV(a.name, b.name);
  if (hr === 19 && bond >= 60 && !pa.partner && !pb.partner && !clash(a, b)) {
    pa.partner = b.name;
    pb.partner = a.name;
    pa.since = pb.since = day;
    reportTown(t('hold.news.court', { a: a.name, b: b.name }), time);
  } else if (hr === 20 && pa.partner && pa.married !== true) {
    const mate = byName.get(pa.partner);
    if (
      mate &&
      mate.life?.partner === a.name &&
      day - pa.since >= 2 &&
      relV(a.name, mate.name) >= 75
    ) {
      pa.married = mate.life.married = true;
      reportTown(t('hold.news.vows', { a: a.name, b: mate.name }), time);
    }
  } else if (hr === 17 && clash(a, b)) {
    relAdd(a.name, b.name, -3);
    reportTown(t('hold.news.argued', { a: a.name, b: b.name }), time);
  } else if (hr === 13 || hr === 20) {
    relAdd(a.name, b.name, 1);
    const story = ledger().news[0];
    if (story) {
      pa.rumor = pb.rumor = story.line;
    }
  }
}
export const improvements = {
  garden: [t('hold.build.garden'), 4, 2],
  banner: [t('hold.build.banner'), 4, 0],
  road: [t('hold.build.road'), 2, 6],
  fountain: [t('hold.build.fountain'), 2, 8],
};
/**
 * What a button of the journal does, told in a line. key: what it is about; n: how many of it.
 */
export function townAction(action, c, b, key = '', n = 0) {
  if (RUN.busy || !S.started) return t('hold.no.battle');
  const people = allC(),
    j = ledger(),
    d = dayId(),
    r = S.res;
  if (action === 'buy' || action === 'sell') {
    if (!goods.includes(key)) return t('hold.no.item');
    if (action === 'buy')
      return t(buy(key, n) ? 'store.trade.bought' : 'store.trade.short', { n, goods: key });
    // (The town may have eaten some of it since the button was drawn.)
    const lot = Math.min(n, Math.floor(r[key] || 0)),
      pay = sell(key, lot);
    return t(pay ? 'store.trade.sold' : 'store.trade.none', { n: lot, goods: key, pay });
  }
  if (action === 'build' && Object.hasOwn(improvements, key)) {
    const [name, w, s] = improvements[key];
    if (j.decor.includes(key) || r.wood < w || r.stone < s) return t('hold.no.build');
    r.wood -= w;
    r.stone -= s;
    j.decor.push(key);
    for (const member of people) progress(member, key);
    return reportTown(t('hold.news.built', { name }));
  }
  if (action === 'honor') {
    const f = S.fallen?.find(f => f.n === key);
    if (!f) return t('hold.no.memorial');
    let h = j.honors.find(h => h.name === key);
    if (!h) {
      h = { name: key, wins: 0, weapon: '', deed: '' };
      j.honors.push(h);
    }
    if (h.held) return t('hold.no.service');
    h.held = true;
    j.vigilUntil = worldNow() + playMs(600000);
    // (A service is held once: those away keep their promise by it too.)
    for (const member of people) progress(member, 'honor', key);
    const guests = people.filter(x => !isOut(x.name));
    for (const member of guests) {
      if (member.grief?.n === key) member.rs = Math.min(100, (member.rs ?? 50) + 3);
    }
    return reportTown(
      t('hold.news.candles', {
        names: guests
          .map(x => x.name)
          .slice(0, 4)
          .join(', '),
        name: key,
      }),
    );
  }
  if (!c || !people.includes(c)) return t('hold.no.champion');
  if (jailed(c)) return t('jail.isIn', { name: c.name });
  const p = resident(c);
  if (action === 'accept' && !p.quest) {
    const { kind, goal, who } = ambition(c);
    p.quest = { kind, goal, who };
    if (
      j.decor.includes(kind) ||
      (kind === 'room' && p.room) ||
      (kind === 'honor' && j.honors.some(h => h.name === who && h.held))
    )
      progress(c, kind, who);
    return reportTown(t('hold.news.asked', { name: c.name, goal }));
  }
  if (action === 'claim' && p.quest?.done && !p.quest.claimed) {
    p.quest.claimed = true;
    p.coin += PAY.promise;
    favor(c, 3);
    c.rs = Math.min(100, (c.rs ?? 50) + 5);
    return reportTown(t('hold.news.earned', { name: c.name, n: PAY.promise }));
  }
  if (action === 'decline' && !p.quest && p.declined !== d) {
    p.declined = d;
    favor(c, -1);
    return reportTown(t('hold.news.away', { name: c.name }));
  }
  if (isOut(c.name)) return t('trip.isOut', { name: c.name });
  if (action === 'visit' && p.visited !== d) {
    p.visited = d;
    progress(c, 'visit');
    if (visitor()[2] === 'wood') j.cache = d;
    return reportTown(
      t('hold.news.met', { name: c.name, guest: visitor()[0].split(' · ')[0], says: visitor()[1] }),
    );
  }
  if (action === 'cache' && j.cache === d && j.found !== d) {
    delete j.cache;
    j.found = d;
    townGain(PAY.well);
    return reportTown(t('hold.news.well', { name: c.name, n: PAY.well }));
  }
  if (action === 'train' && p.trained !== d) {
    p.trained = d;
    p.training = Math.min(100, p.training + 1);
    progress(c, 'train');
    return reportTown(t('hold.news.bout', { name: c.name }));
  }
  if (action === 'room' && !p.room && r.wood >= 3) {
    r.wood -= 3;
    furnish(p, ['lamp', 'plant', 'rug', 'chair'][c.name.length % 4]);
    progress(c, 'room');
    return reportTown(t('hold.news.picked', { name: c.name, thing: p.room.toLowerCase() }));
  }
  if (
    action === 'treat' &&
    (c.recoveringUntil > worldNow() || p.illUntil > worldNow()) &&
    r.herbs >= 2
  ) {
    r.herbs -= 2;
    delete c.recoveringUntil;
    delete p.illUntil;
    return reportTown(t('hold.news.treated', { name: c.name }));
  }
  if (action === 'festival' && j.festival !== d && r.food >= 6) {
    j.festival = d;
    r.food -= 6;
    for (const member of people.filter(x => !isOut(x.name))) {
      member.hap = Math.min(100, (member.hap ?? 50) + 4);
      progress(member, 'festival');
    }
    favor(c, 1);
    return reportTown(t('hold.news.feast', { name: c.name, season: daySeason() }));
  }
  if (b && jailed(b)) return t('jail.isIn', { name: b.name });
  if (!b || c === b || !people.includes(b) || isOut(b.name)) return t('hold.no.now');
  const other = resident(b),
    v = relV(c.name, b.name);
  if (action === 'court' && !p.partner && !other.partner && v >= 60) {
    p.partner = b.name;
    other.partner = c.name;
    p.since = other.since = d;
    return reportTown(t('hold.news.date', { a: c.name, b: b.name }));
  }
  if (
    action === 'vows' &&
    p.partner === b.name &&
    other.partner === c.name &&
    !p.married &&
    v >= 75 &&
    d - p.since >= 2
  ) {
    p.married = other.married = true;
    return reportTown(t('hold.news.married', { a: c.name, b: b.name }));
  }
  if (action === 'peace' && v < 0 && r.food >= 2 && p.peace !== d && other.peace !== d) {
    r.food -= 2;
    p.peace = other.peace = d;
    relAdd(c.name, b.name, 10);
    favor(c, 1);
    return reportTown(t('hold.news.peace', { a: c.name, b: b.name }));
  }
  if (action === 'duel' && TOURNAMENT.on && p.duel !== d && other.duel !== d) {
    p.duel = other.duel = d;
    const winner = p.training + (c.rs || 50) / 10 >= other.training + (b.rs || 50) / 10 ? c : b;
    resident(winner).coin += PAY.tournament;
    relAdd(c.name, b.name, clash(c, b) ? -2 : 3);
    progress(c, 'train');
    progress(b, 'train');
    return reportTown(
      t('hold.news.won', { a: winner.name, b: winner === c ? b.name : c.name, n: PAY.tournament }),
    );
  }
  return t('hold.no.now');
}
