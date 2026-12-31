// The journal is a native modal so touch, tab order and Escape stay inside it.
import { S, allC, save, RUN } from './core.js';
import { byId, showDlg } from './dom.js';
import { relV, relLab } from './relationships.js';
import { ROLE } from './champions.js';
import {
  ledger,
  resident,
  ambition,
  dayId,
  daySeason,
  visitor,
  improvements,
  townAction,
} from './hold.js';
import { draw } from './ui.js';
import { t } from './text.js';
import { MARKET, PAY, TOURNAMENT } from './economy.js';
import { buyCosts, goods, priceLevel, sellPays } from './market.js';
import { townMoney } from './money.js';
import { jailed } from './jail.js';
import { taxTxt } from './taxview.js';
import { playMinLeft, worldNow } from './clock.js';
import { INN } from './lodge.js';
import { WALK_BUTTONS } from './buttons.js';
import { askHarden, hardMark, modeCard } from './modeview.js';
const esc = x =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const won = (/** @type {any} */ n) => t(n === 1 ? 'journal.win' : 'journal.wins', { n });
const button = (key, text, value = '', disabled = false) =>
  `<button data-j="${key}" data-value="${esc(value)}" ${disabled ? 'disabled' : ''}>${esc(text)}</button>`;
const tabs = ['Gazette', 'Quests', 'Bonds', 'Market', 'Square', 'Heroes'];
let tab = 'Gazette',
  first = '',
  second = '';
const dlg = () => /** @type {HTMLDialogElement} */ (byId('journal'));
function card(title, body) {
  return `<article><h3>${esc(title)}</h3>${body}</article>`;
}
function pick(people, who, key) {
  return `<select aria-label="${key === 'one' ? t('journal.champion') : t('journal.companion')}" data-person="${key}">${people.map(c => `<option ${c === who ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`;
}
function journalPage(message = '') {
  const el = dlg(),
    people = allC(),
    j = ledger(),
    day = dayId(),
    c = people.find(x => x.name === first) || people[0],
    others = people.filter(x => x !== c),
    b = others.find(x => x.name === second) || others[0];
  first = c?.name || '';
  second = b?.name || '';
  const p = c && resident(c),
    q = c && ambition(c);
  let body = '';
  const visitorCard = () =>
    card(
      visitor()[0],
      `<p>“${esc(visitor()[1])}”</p>${button('visit', p?.visited === day ? t('journal.met') : t('journal.introduce', { name: first }), '', !p || p.visited === day)}${j.cache === day && j.found !== day ? button('cache', t('journal.well')) : ''}`,
    );
  const loose = people.filter(x => x.life?.quest?.done && !x.life.quest.claimed);
  if (tab === 'Gazette') {
    const headlines = j.news
      .slice(0, 24)
      .map(
        n =>
          `<li><small>${n.day === day ? t('journal.today') : new Date(n.day * 86400000).toISOString().slice(0, 10)}</small>${esc(n.line)}</li>`,
      )
      .join('');
    body =
      card(
        t('journal.dispatch'),
        `<p>${loose.length ? t('journal.ready', { names: esc(loose.map(x => x.name).join(', ')) }) : t(people.length === 1 ? 'journal.countOne' : 'journal.count', { n: people.length })} · ${j.rep >= 8 ? t('journal.trusted') : j.rep < 0 ? t('journal.distrusted') : t('journal.new')}</p>${button('tab', t('journal.review'), 'Quests')}`,
      ) +
      visitorCard() +
      card(
        t('journal.latest'),
        headlines ? `<ol>${headlines}</ol>` : `<p>${t('journal.empty')}</p>`,
      );
  } else if (tab === 'Heroes') {
    body =
      modeCard() +
      card(t('journal.hall'), `<p>${t('journal.hallNote')}</p>`) +
      (S.fallen || [])
        .slice()
        .reverse()
        .map(f => {
          const h = j.honors.find(x => x.name === f.n);
          return card(
            '✦ ' + f.n,
            `<p>${esc(f.r === 'Tank' ? ROLE.tank : f.r)} · ${f.town ? t('journal.defense') : t('journal.level', { n: f.L })} · ${won(h?.wins ?? '—')}</p><p>${esc(h?.weapon)} ${esc(h?.deed)}</p>${h?.held ? t('journal.held') : button('honor', t('journal.funeral'), f.n)}`,
          );
        })
        .join('');
    if (!S.fallen?.length) body += `<p>${t('journal.noNames')}</p>`;
    const relics = [
      ...(S.stash || []),
      ...people.flatMap(x => [...Object.values(x.eq || {}), ...(x.inv || [])]),
    ].filter(it => it?.saga?.heir || it?.saga?.title);
    body += card(
      t('journal.heirlooms'),
      relics
        .map(
          it =>
            `<p>${esc(it?.n)} · ${won(it?.saga?.victories)}<br>${esc(it?.saga?.bearers.join(' → '))}</p>`,
        )
        .join('') || t('journal.heirloomsHow'),
    );
  } else if (tab === 'Market') {
    body =
      card(
        t('journal.post'),
        `<p>${esc(t('store.trade.about', { n: townMoney(), goods: visitor()[2] }))}</p>`,
      ) +
      goods
        .map(k => {
          const n = Math.floor(S.res[k] || 0),
            { buy, sell } = MARKET.lots,
            offer = (/** @type {number} */ lot, /** @type {string} */ label) => {
              const pay = sellPays(k, lot);
              return button('sell', t(label, { lot, n: pay }), k + ' ' + lot, n < lot || !pay);
            };
          return card(
            t('store.trade.have', { goods: t('store.trade.' + k), n }),
            `<small>${t('store.trade.level', { n: Math.round(100 * priceLevel(k)) })}</small><div class="trade">${offer(sell, 'store.trade.sell')}${offer(n, 'store.trade.all')}${buy
              .map(lot => {
                const cost = buyCosts(k, lot);
                return button(
                  'buy',
                  t('store.trade.buy', { lot, n: cost }),
                  k + ' ' + lot,
                  townMoney() < cost,
                );
              })
              .join('')}</div>`,
          );
        })
        .join('');
  } else if (!p || !c) body = `<p>${t('journal.nobody')}</p>`;
  else if (tab === 'Quests') {
    body =
      card(
        c.name + ' · ' + (c.pers || c.role),
        `<p>“${esc(q.past)}”</p><strong>${esc(q.goal)}</strong><p>${esc({ train: t(TOURNAMENT.on ? 'soc.train.both' : 'soc.train'), garden: t('journal.how.garden'), banner: t('journal.how.banner'), festival: t('journal.how.festival'), meal: t('journal.how.meal'), room: t('journal.how.room'), honor: t('journal.how.honor'), victory: t('journal.how.victory'), visit: t('journal.how.visit') }[q.kind])}</p>${!p.quest ? button('accept', t('journal.promise')) + button('decline', t('journal.decline'), '', p.declined === day) : p.quest.claimed ? t('journal.fulfilled') : p.quest.done ? button('claim', t('journal.collect')) : t('journal.underway')}`,
      ) +
      card(
        t('journal.daily'),
        `<p>${t('journal.purse', { doing: jailed(c) ? t('lodge.at.jail') : t('journal.doing.' + (p.activity || 'none')), coin: p.coin, trust: p.trust, training: p.training })}</p><p>${taxTxt(c)}</p><p>${esc(p.room || t('journal.noNook'))}</p>${button('train', t('journal.practice'), '', p.trained === day)}${p.room ? '' : button('room', t('journal.nook'), '', S.res.wood < 3)}<p>${t('journal.money', { wage: PAY.day / 2, night: INN.night })}</p>`,
      );
    const until = Math.max(c.recoveringUntil || 0, p.illUntil || 0);
    if (until > worldNow())
      body += card(
        t('journal.infirmary'),
        `<p>${t(playMinLeft(until) === 1 ? 'journal.recoveringOne' : 'journal.recovering', { n: playMinLeft(until) })}</p>${button('treat', t('journal.treat'), '', S.res.herbs < 2)}`,
      );
  } else if (tab === 'Bonds') {
    if (!b) body = t('journal.noBonds');
    else {
      const v = relV(first, second),
        mate = resident(b);
      body =
        pick(others, b, 'two') +
        card(
          relLab(v).n + ' · ' + Math.round(v),
          `<p>${esc(first)} · ${esc(p.partner ? t(p.married ? 'journal.married' : 'journal.courting', { name: p.partner }) : t('journal.single'))}<br>${esc(second)} · ${esc(mate.partner ? t(mate.married ? 'journal.married' : 'journal.courting', { name: mate.partner }) : t('journal.single'))}</p><p>${t('journal.vowsHow')}${TOURNAMENT.on ? ' ' + t('soc.tournament', { n: PAY.tournament }) : ''}</p>${button('court', t('journal.date'), '', v < 60 || !!p.partner || !!mate.partner)}${button('vows', t('journal.vows'), '', v < 75 || p.partner !== second || p.married || day - (p.since ?? day) < 2)}${button('peace', t('journal.peace'), '', v >= 0 || S.res.food < 2 || p.peace === day || mate.peace === day)}${TOURNAMENT.on ? button('duel', t('journal.tournament'), '', p.duel === day || mate.duel === day) : ''}`,
        );
    }
  } else {
    body =
      card(
        t('journal.festival', { season: daySeason() }),
        `<p>${t('journal.stores', { food: Math.floor(S.res.food), wood: Math.floor(S.res.wood), stone: Math.floor(S.res.stone) })}</p>${button('festival', t('journal.feast'), '', j.festival === day || S.res.food < 6)}`,
      ) +
      Object.entries(improvements)
        .map(([key, [name, w, s]]) =>
          card(
            name,
            `<small>${t(s ? 'journal.cost' : 'journal.costWood', { wood: w, stone: s })}</small> ${button('build', j.decor.includes(key) ? t('journal.built') : t('journal.build'), key, j.decor.includes(key) || S.res.wood < Number(w) || S.res.stone < Number(s))}`,
          ),
        )
        .join('');
  }
  const scroll = el.querySelector('main')?.scrollTop || 0;
  el.innerHTML = `<header><small>${t('journal.head', { season: daySeason().toUpperCase(), n: j.rep })}</small><button data-j="close" aria-label="${t('journal.close')}">✕</button><h2>${t('journal.title')}</h2>${hardMark()}<nav>${tabs.map(k => `<button data-j="tab" data-value="${k}" aria-pressed="${k === tab}">${t('journal.tab.' + k)}</button>`).join('')}</nav></header><main>${people.length && !['Market', 'Heroes'].includes(tab) ? pick(people, c, 'one') : ''}<div role="status">${esc(message)}</div>${body}</main>`;
  const main = el.querySelector('main');
  if (message && main) main.scrollTop = scroll;
}
export function openJournal(page = 'Gazette') {
  if (!S.started || RUN.busy) return;
  tab = page;
  const el = dlg();
  journalPage();
  showDlg(el);
  el.onchange = e => {
    const target = /** @type {HTMLSelectElement} */ (e.target);
    if (target.dataset.person === 'one') first = target.value;
    else second = target.value;
    journalPage();
  };
  el.onclick = e => {
    const btn = /** @type {HTMLElement} */ (e.target).closest('button[data-j]');
    if (!btn || btn.disabled) return;
    const { j, value } = btn.dataset;
    if (j === 'close') return el.close();
    if (j === 'harden') return askHarden(() => journalPage(t('mode.news.hard')));
    if (j === 'tab') {
      tab = value || 'Gazette';
      return journalPage();
    }
    const people = allC(),
      [what, lot] = j === 'buy' || j === 'sell' ? (value || '').split(' ') : [value];
    const message = townAction(
      j,
      people.find(c => c.name === first),
      people.find(c => c.name === second),
      what,
      Number(lot),
    );
    journalPage(save() ? message : t('journal.unsaved', { message }));
  };
  el.onclose = () => draw();
}

// The way to it from a stall or the notice board in the town you walk (js/buttons.js).
WALK_BUTTONS.on('journal', page => openJournal(page));
