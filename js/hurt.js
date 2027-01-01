// Hurt, in a Normal town (js/mode.js): whoever falls is carried home and wakes at the inn, or in their
// own house, and stays in bed for NORMAL.hurt days. They keep what they wear. Until they are up
// nobody can call on them (isOut in js/wildgate.js): no party, no defence, no work, no rite. Work they
// had waits for them (js/posts.js). In a Hardcore town nobody new is ever hurt this way.
import { t } from './text.js';
import { S, allC } from './core.js';
import { worldNow } from './clock.js';
import { reportTown } from './hold.js';
import { jailed } from './jail.js';
import { span } from './mist.js';
import { NORMAL, isNormal } from './mode.js';
import { backToWork, leaveJobs } from './posts.js';
import { relV } from './relationships.js';

const DAY = 864e5;
/** Whether champion c is in bed after a fall. @param {Champion} c */
export const isHurt = c => !!c.hurtUntil && c.hurtUntil > worldNow();
/** The same, by name. @param {string} name */
export const inBed = name => allC().some(c => c.name === name && isHurt(c));
/** How long champion c stays in bed, in words; '' when they are well. @param {Champion} c */
export const hurtLeft = c => (isHurt(c) ? span(((c.hurtUntil || 0) - worldNow()) / 36e5) : '');

/**
 * These champions of the town have fallen and live: they leave the party and their work for their
 * bed. (Only bury() in js/burial.js calls this.) @param {{ c: Champion, at?: number }[]} list
 */
export function carryHome(list) {
  const names = list.map(({ c }) => c.name),
    all = list.map(({ c }) => c);
  leaveJobs(names);
  S.champs = S.champs.filter(c => !all.includes(c));
  S.bench = (S.bench || []).filter(c => !all.includes(c)).concat(all);
  for (const { c, at } of list) {
    c.hurtUntil = Math.max(c.hurtUntil || 0, (at || worldNow()) + NORMAL.hurt * DAY);
    reportTown(t('hurt.news.in', { name: c.name, days: NORMAL.hurt }));
  }
}
/** Which of these, who went down in a fight, live all the same. @param {{ name: string }[]} down */
export const woke = down =>
  isNormal() ? down.filter(d => allC().some(c => c.name === d.name)) : [];
/**
 * What became of them, in words, and a friend's worry; '' for nobody. back: a trip has just ended.
 * (It lasts longer than they lie in bed: by then they may have less left, or be up again.)
 * @param {{ name: string }[]} list
 */
export function hurtLine(list, back = false) {
  const own = list.map(d => allC().find(c => c.name === d.name)).filter(c => c !== undefined),
    hurt = own.filter(isHurt).sort((a, b) => (b.hurtUntil || 0) - (a.hurtUntil || 0)),
    well = own.filter(c => !isHurt(c)),
    up = well.length ? t('hurt.up', { names: well.map(c => c.name).join(', ') }) : '';
  if (!hurt.length) return up;
  const names = hurt.map(c => c.name),
    whole = Math.ceil(((hurt[0].hurtUntil || 0) - worldNow()) / DAY) >= NORMAL.hurt,
    line =
      (up && up + ' ') +
      t(whole ? 'hurt.fell' : 'hurt.fellLeft', {
        names: names.join(', '),
        days: NORMAL.hurt,
        left: hurtLeft(hurt[0]),
      }),
    here = (/** @type {Champion} */ o) =>
      !isHurt(o) && !jailed(o) && (back || !S.trip?.team.includes(o.name));
  // (The closest friend of any of them who is on their feet, and in town.)
  let best = 29,
    worry = '';
  for (const n of names)
    for (const o of allC())
      if (here(o) && relV(o.name, n) > best) {
        best = relV(o.name, n);
        worry = ' ' + t('hurt.worry', { friend: o.name, name: n });
      }
  return line + worry;
}
/** One hour of the town (hapTick in js/lodge.js): whoever is well is up again. @param {number} time */
export function healHour(time) {
  const well = allC().filter(c => c.hurtUntil && c.hurtUntil <= time);
  if (!well.length) return;
  for (const c of well) {
    delete c.hurtUntil;
    reportTown(t('hurt.news.well', { name: c.name }), time);
  }
  backToWork();
}
