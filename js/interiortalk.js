// Talking with a champion, inside a building or in the streets: what they say to each thing asked,
// and what it does to the bond between the two.

import { townMeal, ambition, townAction, ledger } from './hold.js';
import { wxNow } from './weather.js';
import { t } from './text.js';
import { ROOMTALK } from './life.js';
import { S, allC, save, vpick } from './core.js';
import { recall, remember, clash, relAdd, relLab, relV, rk } from './relationships.js';
import { mood } from './lodge.js';
import { isHome } from './homes.js';
import { worldNow } from './clock.js';

// One conversation follows the same rules in the streets and inside buildings.
export function conversation(scene, action, attr) {
  if (
    !['chat', 'plans', 'feel', 'meal', 'bye', 'recall', 'askquest', 'promise', 'rumor'].includes(
      action,
    )
  )
    return false;
  const m = scene.sel.m,
    c = m.c,
    hero = scene.you.c;
  if (action === 'bye' || !allC().includes(c) || c === hero) {
    scene.sel = null;
    scene.msg = '';
    return true;
  }
  const now = new Date(worldNow());
  const day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const key = rk(hero.name, c.name);
  scene.chats = scene.chats || {};
  let line = '',
    note = '',
    icon = '💬';
  const history = c.memories || [];
  const life = c.life || {};
  const esc = value =>
    String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  if (action === 'askquest') {
    const q = ambition(c);
    line = esc(t('soc.quest', { past: q.past, goal: q.goal }));
    note = life.quest
      ? t(life.quest.done ? 'soc.quest.ready' : 'soc.quest.underway')
      : t('soc.quest.help');
  } else if (action === 'promise') {
    line = t('soc.quest.thanks');
    note = esc(townAction('accept', c));
    save();
  } else if (action === 'rumor') {
    // (Nobody tells news of themselves as if it were of someone else.)
    const news = [life.rumor, ...ledger().news.map((/** @type {any} */ n) => n.line)];
    line = esc(news.find(n => n && !n.includes(c.name)) || t('soc.noRumor'));
  } else if (action === 'recall') {
    if (!history.length) return true;
    const index = (scene.sel.cursor || 0) % history.length;
    scene.sel.cursor = index + 1;
    line = recall(history[index]);
    note = t('soc.position', { index: index + 1, count: history.length });
    icon = '📖';
  } else if (action === 'chat') {
    const bad = clash(hero, c);
    const shared = history.find(m => m.who === hero.name);
    const voice = t('soc.voice.' + c.pers);
    if (c.grief) line = recall({ kind: 'grief', who: c.grief.n });
    else if (c.missedRuns === 3) line = t('soc.recall.wait');
    else if (shared && !scene.chats[key]) line = recall(shared);
    else if (!bad && !scene.chats[key] && !voice.startsWith('soc.voice.')) line = voice;
    else line = vpick(bad ? ROOMTALK.clash : ROOMTALK.warm);
    if (bad) icon = '😤';
    if (!scene.chats[key]) {
      scene.chats[key] = 1;
      relAdd(hero.name, c.name, bad ? -1 : 1.5);
      c.hap = Math.max(0, Math.min(100, (c.hap ?? 50) + (bad ? -1 : 1)));
      note = t(bad ? 'walk.clash' : 'walk.closer');
      if (!bad && !life.quest && ledger().rep >= 3) note += ' ' + t('soc.quest.trust');
      save();
    }
  } else if (action === 'plans') {
    const weather = wxNow();
    if (m.r === 'wander') note = weather.w.e + ' ' + weather.w.n;
    // (Whoever has a home of their own does not turn in at the inn.)
    const phase = isHome(c) && ['dusk', 'night'].includes(weather.phase) ? 'home' : weather.phase;
    line = t('walk.plans.' + (m.r === 'wander' || !m.r ? phase : m.r), {
      weather: weather.w.n,
    });
  } else if (action === 'feel') {
    const h = c.hap ?? 50,
      bond = relV(hero.name, c.name);
    icon = mood(c).e;
    line = t(
      'walk.feel.' +
        (h < 25
          ? 'low'
          : h < 50
            ? 'tired'
            : bond <= -30
              ? 'cold'
              : bond >= 30
                ? 'friend'
                : h >= 80
                  ? 'high'
                  : 'fine'),
      { name: hero.name },
    );
    note = mood(c).n + ' · ' + relLab(bond).n;
  } else {
    if (c.mealDay >= day) line = t('walk.fed');
    else if (!(S.res.food >= 2)) line = t('walk.short');
    else {
      S.res.food -= 2;
      c.mealDay = day;
      townMeal(hero, c);
      remember(c, { kind: 'meal', who: hero.name });
      remember(hero, { kind: 'meal', who: c.name });
      const before = c.hap ?? 50;
      c.hap = Math.min(100, before + 5);
      const old = relV(hero.name, c.name);
      relAdd(hero.name, c.name, 2);
      save();
      icon = '🥖';
      line = t('walk.thanks', { name: hero.name });
      note = t('walk.gain', {
        happy: Math.round(c.hap - before),
        bond: Math.round(relV(hero.name, c.name) - old),
      });
    }
  }
  m.say = { s: icon, t: 2.5 };
  scene.you.say = { s: '💬', t: 2.5 };
  const button = (k, label) => `<button class="cta" data-${attr}="${k}">${t(label)}</button>`;
  const acts = `${button('plans', 'walk.ask')}${button('feel', 'walk.check')}${c.mealDay >= day ? '<small>' + t('walk.fed') + '</small>' : button('meal', 'walk.meal')}${c.memories?.length ? button('recall', 'soc.memories') : ''}${action === 'askquest' && !life.quest ? button('promise', 'walk.promise') : button('askquest', 'walk.quest')}${button('rumor', 'walk.rumor')}${button('bye', 'walk.bye')}`;
  scene.msg = `<b>${c.name}</b> “${line}”${note ? '<br><small>' + note + '</small>' : ''}<div class="talk-options">${acts}</div>`;
  scene.talk = { msg: scene.msg, c, line, note, acts }; // (the streets' own look: js/talkbox.js)
  return true;
}
