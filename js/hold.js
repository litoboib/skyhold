// Persistent town life. Outcomes use the local calendar and roster, never the battle dice.
import { S, allC, RUN } from './core.js';
import { relAdd, relV, clash } from './relationships.js';
import { isOut, seasonAt } from './wildgate.js';
import { playMs, worldNow } from './clock.js';
import { price, townGain, townPay } from './money.js';
import { t } from './text.js';
import { jailed } from './jail.js';
import { taxSpare } from './tax.js';

export const origins = {
  Cheerful: [
    'I learned my first songs on a ferry. The last one sank in a storm.',
    'Host a feast for the town',
    'festival',
  ],
  Brave: [
    'I carried a lantern for the gate watch before I could lift a sword.',
    'Win a battle with the party',
    'victory',
  ],
  Shy: [
    'I used to sew sails alone. My hands still shake in a crowd.',
    'Share a meal with a companion',
    'meal',
  ],
  'Hot-headed': [
    'I left the arena after a match went too far. I want a clean rematch.',
    'Finish a practice bout',
    'train',
  ],
  Calm: [
    'I tended the monastery garden. I kept three seeds when I left.',
    'Plant a garden in town',
    'garden',
  ],
  Proud: [
    'My family gave up its colours to pay a debt. I want to fly them again.',
    'Raise a banner in town',
    'banner',
  ],
  Kind: [
    'I grew up carrying soup to the night watch. No one ought to eat alone.',
    'Share a meal with a companion',
    'meal',
  ],
  Loner: [
    'I kept the last lighthouse on the rim. I still like a quiet corner.',
    'Furnish a private nook',
    'room',
  ],
  Curious: [
    'I copied maps for a trader who swore the islands move at night.',
    'Meet a visiting traveler',
    'visit',
  ],
  Stubborn: [
    'My first blade broke on a training post. I kept the hilt.',
    'Finish a practice bout',
    'train',
  ],
};
export const dayId = (time = worldNow()) => {
  const d = new Date(time);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};
export const daySeason = () => seasonAt(Math.floor(worldNow() / 3600000)).n;
export const guests = [
  ['Nell · Seed merchant', 'The roots hold better if you mix stone dust into the soil.', 'herbs'],
  ['Bram · Retired duelist', 'My left shoulder dips before I swing. Watch for it.', 'stone'],
  ['Iri · Cartographer', 'There’s a cache near the old well. Look under the third stone.', 'wood'],
  ['Orrin · Baker', 'A loaf for the road? The night watch bought half my stall.', 'food'],
];
export const visitor = () => guests[dayId() % guests.length];
export function ledger() {
  return (S.journal ||= { rep: 0, news: [], stock: {}, decor: [], honors: [] });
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
    return { past, kind: 'honor', goal: 'Hold a remembrance for ' + c.grief.n, who: c.grief.n };
  if (c.missedRuns >= 3) return { past, kind: 'victory', goal: 'Take me along on a winning run' };
  const rescue = c.memories?.find(m => m.kind === 'rescue');
  if (rescue && allC().some(x => x.name === rescue.who))
    return { past, kind: 'meal', goal: 'Share a meal with ' + rescue.who, who: rescue.who };
  return { past, kind, goal };
}
export function progress(c, kind, who = '') {
  const p = resident(c),
    q = p.quest;
  if (!q || q.done || q.kind !== kind || (q.who && q.who !== who)) return;
  q.done = true;
  reportTown(c.name + ' fulfilled a promise. ' + q.goal + '.');
}
export function townMeal(a, b) {
  progress(a, 'meal', b.name);
  progress(b, 'meal', a.name);
  if (resident(b).partner && b.life.partner !== a.name && relV(a.name, b.name) >= 30) {
    const mate = allC().find(c => c.name === b.life.partner);
    if (mate && mate !== a) {
      relAdd(a.name, mate.name, -2);
      reportTown(
        mate.name + ' felt left out when ' + a.name + ' and ' + b.name + ' shared supper.',
      );
    }
  }
}
// Champion c has left the town for good: whoever they were courting or married to is single.
export function partWays(c) {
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
      q.goal = 'Honor ' + c.name + ' at the memorial';
    }
  }
  j.honors.push({
    name: c.name,
    wins: c.wins || 0,
    weapon: c.eq?.main?.n || '',
    deed: p.quest?.claimed ? p.quest.goal : '',
  });
  reportTown(c.name + ' has fallen. The hall will keep their story.');
}
export function legendAfter(c, win) {
  if (win) progress(c, 'victory');
  const w = c.eq?.main;
  if (w?.saga?.title && w.saga.victories === 5 && win)
    reportTown(c.name + ' carried ' + w.n + ' to five victories.');
}
function furnish(p, name) {
  p.room = name;
  const key = {
    'Reading lamp': 'lamp',
    Fern: 'plant',
    'Woven rug': 'rug',
    'Carved stool': 'chair',
  }[name];
  const stock = (S.furn ||= {});
  stock[key] = (stock[key] || 0) + 1;
}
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
      if (hr === 12 || hr === 17) p.coin += 2;
    } else if (hr < 6 || hr >= 22) p.activity = 'Sleeping';
    else if (hr === 7 || hr === 18) {
      p.activity = 'Eating';
      // (Nobody spends what they should have put aside for their tax: js/tax.js.)
      if (p.coin > 0 && taxSpare(c, time) >= 1) {
        p.coin--;
        c.hap = Math.min(100, (c.hap ?? 50) + 1);
      }
    } else if (hr === 10 || hr === 16) {
      p.activity = 'Training';
      p.training = Math.min(100, p.training + 1);
    } else if (hr === 14 && p.coin >= 4 && !p.room && taxSpare(c, time) >= 4) {
      p.activity = 'Shopping';
      p.coin -= 4;
      furnish(p, ['Reading lamp', 'Fern', 'Woven rug'][c.name.length % 3]);
      progress(c, 'room');
      reportTown(c.name + ' bought a ' + p.room.toLowerCase() + ' for their room.', time);
    } else p.activity = 'Visiting friends';
  }
  // One pair gets a scene each hour, bounded even for a large reserve.
  const i = (day + hr) % list.length,
    a = list[i],
    b = list[(i + 1) % list.length];
  if (hr === 8 && day % 6 === 0 && (resident(a).illUntil || 0) < time) {
    resident(a).illUntil = time + 4 * 3600000;
    resident(a).activity = 'Resting';
    reportTown(a.name + ' caught a chill and will rest for four hours.', time);
  }
  if (a === b || hr < 7 || hr > 21) return;
  const pa = resident(a),
    pb = resident(b),
    bond = relV(a.name, b.name);
  if (hr === 19 && bond >= 60 && !pa.partner && !pb.partner && !clash(a, b)) {
    pa.partner = b.name;
    pb.partner = a.name;
    pa.since = pb.since = day;
    reportTown(a.name + ' and ' + b.name + ' began courting after a walk around the square.', time);
  } else if (hr === 20 && pa.partner && pa.married !== true) {
    const mate = byName.get(pa.partner);
    if (
      mate &&
      mate.life?.partner === a.name &&
      day - pa.since >= 2 &&
      relV(a.name, mate.name) >= 75
    ) {
      pa.married = mate.life.married = true;
      reportTown(a.name + ' and ' + mate.name + ' exchanged vows under the lanterns.', time);
    }
  } else if (hr === 17 && clash(a, b)) {
    relAdd(a.name, b.name, -3);
    reportTown(a.name + ' and ' + b.name + ' argued over training time.', time);
  } else if (hr === 13 || hr === 20) {
    relAdd(a.name, b.name, 1);
    const story = ledger().news[0];
    if (story) {
      pa.rumor = pb.rumor = story.line;
    }
  }
}
export const goods = ['food', 'wood', 'stone', 'herbs'];
export function quote(key) {
  const j = ledger(),
    d = dayId();
  const market = j.stock[key];
  const supply = market?.day === d ? market.left : 8;
  // A pair's worth, in fifths of a crystal.
  const worth = Math.max(
    3,
    4 +
      ((d + goods.indexOf(key)) % 3) +
      Math.floor((8 - supply) / 3) -
      (visitor()[2] === key ? 1 : 0),
  );
  // The trader sells a pair for that, rounded up, and buys five pairs at once for a little less
  // than they are worth: whole crystals, with nothing gained by rounding.
  return { price: price(worth / 5), pays: worth - 2, supply };
}
export const SELL = 5; // pairs the trader buys at once
export const improvements = {
  garden: ['Herb garden', 4, 2],
  banner: ['Festival pennant', 4, 0],
  road: ['Paved market lane', 2, 6],
  fountain: ['Stone fountain', 2, 8],
};
export function townAction(action, c, b, key = '') {
  if (RUN.busy || !S.started) return 'Finish the battle first.';
  const people = allC(),
    j = ledger(),
    d = dayId(),
    r = S.res;
  if (action === 'buy' || action === 'sell') {
    if (!goods.includes(key)) return 'Choose an item.';
    const { price, pays, supply } = quote(key),
      lot = 2 * SELL;
    if (action === 'buy') {
      if (!supply || !townPay(price)) return t('store.trade.short');
      r[key] = (r[key] || 0) + 2;
      j.stock[key] = { day: d, left: supply - 1 };
      return t('store.trade.bought', { goods: key });
    }
    if (!(r[key] >= lot) || supply + SELL > 16) return t('store.trade.full', { n: lot });
    r[key] -= lot;
    townGain(pays);
    j.stock[key] = { day: d, left: supply + SELL };
    return t('store.trade.sold', { n: lot, goods: key, pay: pays });
  }
  if (action === 'build' && Object.hasOwn(improvements, key)) {
    const [name, w, s] = improvements[key];
    if (j.decor.includes(key) || r.wood < w || r.stone < s)
      return 'Already built or short of materials.';
    r.wood -= w;
    r.stone -= s;
    j.decor.push(key);
    for (const member of people) progress(member, key);
    return reportTown(name + ' completed in the market square.');
  }
  if (action === 'honor') {
    const f = S.fallen?.find(f => f.n === key);
    if (!f) return 'No memorial found.';
    let h = j.honors.find(h => h.name === key);
    if (!h) {
      h = { name: key, wins: 0, weapon: '', deed: '' };
      j.honors.push(h);
    }
    if (h.held) return 'This service has already been held.';
    h.held = true;
    j.vigilUntil = worldNow() + playMs(600000);
    // (A service is held once: those away keep their promise by it too.)
    for (const member of people) progress(member, 'honor', key);
    const guests = people.filter(x => !isOut(x.name));
    for (const member of guests) {
      if (member.grief?.n === key) member.rs = Math.min(100, (member.rs ?? 50) + 3);
    }
    return reportTown(
      guests
        .map(x => x.name)
        .slice(0, 4)
        .join(', ') +
        ' lit candles for ' +
        key +
        '.',
    );
  }
  if (!c || !people.includes(c)) return 'Choose a champion.';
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
    return reportTown(c.name + ' asked for help. ' + goal + '.');
  }
  if (action === 'claim' && p.quest?.done && !p.quest.claimed) {
    p.quest.claimed = true;
    p.coin += 3;
    favor(c, 3);
    c.rs = Math.min(100, (c.rs ?? 50) + 5);
    return reportTown(c.name + ' earned 3 crystals and 5 resolve. Reputation +3.');
  }
  if (action === 'decline' && !p.quest && p.declined !== d) {
    p.declined = d;
    favor(c, -1);
    return reportTown(c.name + ' was turned away. Reputation −1.');
  }
  if (isOut(c.name)) return 'Away on expedition.';
  if (action === 'visit' && p.visited !== d) {
    p.visited = d;
    progress(c, 'visit');
    if (visitor()[2] === 'wood') j.cache = d;
    return reportTown(c.name + ' met ' + visitor()[0].split(' · ')[0] + '. ' + visitor()[1]);
  }
  if (action === 'cache' && j.cache === d && j.found !== d) {
    delete j.cache;
    j.found = d;
    townGain(1);
    return reportTown(c.name + ' found a crystal by the well.');
  }
  if (action === 'train' && p.trained !== d) {
    p.trained = d;
    p.training = Math.min(100, p.training + 1);
    progress(c, 'train');
    return reportTown(c.name + ' completed a practice bout.');
  }
  if (action === 'room' && !p.room && r.wood >= 3) {
    r.wood -= 3;
    furnish(p, ['Reading lamp', 'Fern', 'Woven rug', 'Carved stool'][c.name.length % 4]);
    progress(c, 'room');
    return reportTown(c.name + ' picked a ' + p.room.toLowerCase() + ' for their room.');
  }
  if (
    action === 'treat' &&
    (c.recoveringUntil > worldNow() || p.illUntil > worldNow()) &&
    r.herbs >= 2
  ) {
    r.herbs -= 2;
    delete c.recoveringUntil;
    delete p.illUntil;
    return reportTown(c.name + ' recovered at the infirmary.');
  }
  if (action === 'festival' && j.festival !== d && r.food >= 6) {
    j.festival = d;
    r.food -= 6;
    for (const member of people.filter(x => !isOut(x.name))) {
      member.hap = Math.min(100, (member.hap ?? 50) + 4);
      progress(member, 'festival');
    }
    favor(c, 1);
    return reportTown(
      c.name + ' hosted the ' + daySeason() + ' feast. Everyone at home gained up to 4 happiness.',
    );
  }
  if (b && jailed(b)) return t('jail.isIn', { name: b.name });
  if (!b || c === b || !people.includes(b) || isOut(b.name)) return 'Unavailable right now.';
  const other = resident(b),
    v = relV(c.name, b.name);
  if (action === 'court' && !p.partner && !other.partner && v >= 60) {
    p.partner = b.name;
    other.partner = c.name;
    p.since = other.since = d;
    return reportTown(c.name + ' and ' + b.name + ' chose to start courting.');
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
    return reportTown(c.name + ' and ' + b.name + ' married in the square.');
  }
  if (action === 'peace' && v < 0 && r.food >= 2 && p.peace !== d && other.peace !== d) {
    r.food -= 2;
    p.peace = other.peace = d;
    relAdd(c.name, b.name, 10);
    favor(c, 1);
    return reportTown(c.name + ' and ' + b.name + ' made peace over supper. Bond +10.');
  }
  if (action === 'duel' && p.duel !== d && other.duel !== d) {
    p.duel = other.duel = d;
    const winner = p.training + (c.rs || 50) / 10 >= other.training + (b.rs || 50) / 10 ? c : b;
    resident(winner).coin += 2;
    relAdd(c.name, b.name, clash(c, b) ? -2 : 3);
    progress(c, 'train');
    progress(b, 'train');
    return reportTown(
      winner.name +
        ' won the daily tournament against ' +
        (winner === c ? b.name : c.name) +
        ' and took two crystals.',
    );
  }
  return 'Unavailable right now.';
}
