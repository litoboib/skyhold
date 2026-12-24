// The journal is a native modal so touch, tab order and Escape stay inside it.
import { S, allC, save, RUN } from './core.js';
import { byId } from './dom.js';
import { relV, relLab } from './relationships.js';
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
const esc = x =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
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
  return `<select aria-label="${key === 'one' ? 'Champion' : 'Companion'}" data-person="${key}">${people.map(c => `<option ${c === who ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`;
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
      `<p>“${esc(visitor()[1])}”</p>${button('visit', p?.visited === day ? 'Met today' : 'Introduce ' + first, '', !p || p.visited === day)}${j.cache === day && j.found !== day ? button('cache', 'Search the well') : ''}`,
    );
  const loose = people.filter(x => x.life?.quest?.done && !x.life.quest.claimed);
  if (tab === 'Gazette') {
    const headlines = j.news
      .slice(0, 24)
      .map(
        n =>
          `<li><small>${n.day === day ? 'Today' : new Date(n.day * 86400000).toISOString().slice(0, 10)}</small>${esc(n.line)}</li>`,
      )
      .join('');
    body =
      card(
        'Town dispatch',
        `<p>${loose.length ? esc(loose.map(x => x.name).join(', ')) + ' · rewards ready' : people.length + ' champions in the hold'} · ${j.rep >= 8 ? 'Trusted' : j.rep < 0 ? 'Distrusted' : 'New leadership'}</p>${button('tab', 'Review requests', 'Quests')}`,
      ) +
      visitorCard() +
      card(
        'The latest',
        headlines
          ? `<ol>${headlines}</ol>`
          : '<p>Meet your first visitor or take a request to start the chronicle.</p>',
      );
  } else if (tab === 'Heroes') {
    body =
      card(
        'Hall of Heroes',
        '<p>Remember fallen champions. A service restores up to 3 resolve to friends still grieving.</p>',
      ) +
      (S.fallen || [])
        .slice()
        .reverse()
        .map(f => {
          const h = j.honors.find(x => x.name === f.n);
          return card(
            '✦ ' + f.n,
            `<p>${esc(f.r)} · ${f.town ? 'Town defense' : 'Level ' + f.L} · ${h?.wins ?? '—'} wins</p><p>${esc(h?.weapon)} ${esc(h?.deed)}</p>${h?.held ? '🕯 Remembered' : button('honor', 'Gather for a funeral', f.n)}`,
          );
        })
        .join('');
    if (!S.fallen?.length) body += '<p>No names carved yet.</p>';
    const relics = [
      ...(S.stash || []),
      ...people.flatMap(x => [...Object.values(x.eq || {}), ...(x.inv || [])]),
    ].filter(it => it?.saga?.heir || it?.saga?.title);
    body += card(
      'Heirlooms & legends',
      relics
        .map(
          it =>
            `<p>${esc(it?.n)} · ${it?.saga?.victories} wins<br>${esc(it?.saga?.bearers.join(' → '))}</p>`,
        )
        .join('') || 'Win five battles with the same weapon to earn a name.',
    );
  } else if (tab === 'Market') {
    body =
      card(
        'Trading post',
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
  } else if (!p || !c) body = '<p>Nobody lives in town yet.</p>';
  else if (tab === 'Quests') {
    body =
      card(
        c.name + ' · ' + (c.pers || c.role),
        `<p>“${esc(q.past)}”</p><strong>${esc(q.goal)}</strong><p>${esc({ train: t(TOURNAMENT.on ? 'soc.train.both' : 'soc.train'), garden: 'Square → Flower beds', banner: 'Square → Festival pennant', festival: 'Square → Host feast', meal: 'Town → Chat → Share 2 food', room: 'Furnish a nook below', honor: 'Heroes → Gather for a funeral', victory: 'Party → Enter the dungeon and win', visit: 'Gazette → Introduce your champion' }[q.kind])}</p>${!p.quest ? button('accept', 'Make a promise') + button('decline', 'Decline · −1 trust', '', p.declined === day) : p.quest.claimed ? '✓ Fulfilled' : p.quest.done ? button('claim', 'Collect reward') : 'Promise in progress'}`,
      ) +
      card(
        'Daily life',
        `<p>${jailed(c) ? t('lodge.at.jail') : esc(p.activity || 'At home')} · ◆ ${p.coin} · Trust ${p.trust} · Training ${p.training}</p><p>${taxTxt(c)}</p><p>${esc(p.room || 'No personal furniture')}</p>${button('train', 'Practice', '', p.trained === day)}${p.room ? '' : button('room', 'Furnish nook · 3 wood', '', S.res.wood < 3)}<p>Place personal furniture from storage using Build inside a room. Workers earn ${PAY.day / 2} crystals at noon and 5 pm. Residents spend their own savings on a bed at the inn (${INN.night} a night, meals included) and on furniture.</p>`,
      );
    const until = Math.max(c.recoveringUntil || 0, p.illUntil || 0);
    if (until > worldNow())
      body += card(
        'Infirmary',
        `<p>Recovering · ${playMinLeft(until)} minutes left</p>${button('treat', 'Treat · 2 herbs', '', S.res.herbs < 2)}`,
      );
  } else if (tab === 'Bonds') {
    if (!b) body = 'Bonds form once another champion lives in town.';
    else {
      const v = relV(first, second),
        mate = resident(b);
      body =
        pick(others, b, 'two') +
        card(
          relLab(v).n + ' · ' + Math.round(v),
          `<p>${esc(first)} · ${p.partner ? esc((p.married ? 'Married to ' : 'Courting ') + p.partner) : 'Single'}<br>${esc(second)} · ${mate.partner ? esc((mate.married ? 'Married to ' : 'Courting ') + mate.partner) : 'Single'}</p><p>Courting takes 60 bond. Vows take 75 and two days together.${TOURNAMENT.on ? ' ' + t('soc.tournament', { n: PAY.tournament }) : ''}</p>${button('court', 'Invite on a date', '', v < 60 || !!p.partner || !!mate.partner)}${button('vows', 'Exchange vows', '', v < 75 || p.partner !== second || p.married || day - (p.since ?? day) < 2)}${button('peace', 'Make peace · 2 food', '', v >= 0 || S.res.food < 2 || p.peace === day || mate.peace === day)}${TOURNAMENT.on ? button('duel', 'Tournament', '', p.duel === day || mate.duel === day) : ''}`,
        );
    }
  } else {
    body =
      card(
        daySeason() + ' festival',
        `<p>${Math.floor(S.res.food)} food · ${Math.floor(S.res.wood)} wood · ${Math.floor(S.res.stone)} stone</p>${button('festival', 'Host feast · 6 food', '', j.festival === day || S.res.food < 6)}`,
      ) +
      Object.entries(improvements)
        .map(([key, [name, w, s]]) =>
          card(
            name,
            `<small>${w} wood · ${s} stone</small> ${button('build', j.decor.includes(key) ? 'Built' : 'Build', key, j.decor.includes(key) || S.res.wood < Number(w) || S.res.stone < Number(s))}`,
          ),
        )
        .join('');
  }
  const scroll = el.querySelector('main')?.scrollTop || 0;
  el.innerHTML = `<header><small>SKYHOLD · ${daySeason().toUpperCase()} · REP ${j.rep}</small><button data-j="close" aria-label="Close journal">✕</button><h2>Town Journal</h2><nav>${tabs.map(k => `<button data-j="tab" data-value="${k}" aria-pressed="${k === tab}">${k}</button>`).join('')}</nav></header><main>${people.length && !['Market', 'Heroes'].includes(tab) ? pick(people, c, 'one') : ''}<div role="status">${esc(message)}</div>${body}</main>`;
  const main = el.querySelector('main');
  if (message && main) main.scrollTop = scroll;
}
export function openJournal(page = 'Gazette') {
  if (!S.started || RUN.busy) return;
  tab = page;
  const el = dlg();
  journalPage();
  if (!el.open) el.showModal();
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
    journalPage(save() ? message : message + ' Check the save warning before leaving.');
  };
  el.onclose = () => draw();
}
