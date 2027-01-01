// What the player sees of the town's mode (js/mode.js, js/hurt.js): the choice before a town is founded
// (the first step of the opening, js/openingview.js), the banner of a Hardcore town, the records of
// each mode in the Hall of Heroes with the way from Normal to Hardcore, and who is hurt.
import { t } from './text.js';
import { S, allC } from './core.js';
import { CLOCK, worldNow } from './clock.js';
import { ask } from './ask.js';
import { hurtLeft, isHurt } from './hurt.js';
import { NORMAL, canHarden, harden, hardenWhy, isNormal, towns } from './mode.js';

const HOURS = Math.round((NORMAL.hurt * 24) / CLOCK.speed);
/** The days in bed and the hours of play they are, for a line of wording. */
const bed = () => ({ days: NORMAL.hurt, hours: HOURS });

/** The banner of a Hardcore town: a black pennant with a skull, drawn here. */
export const pennant = () =>
  '<svg class="hcb" viewBox="0 0 24 30" aria-hidden="true"><path d="M2 2h20v25l-10-6-10 6z" fill="#1a1013" stroke="#d8a04c" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 6.2c-3.4 0-5.6 2.3-5.6 5.1 0 1.8.9 3 2.2 3.8v1.8h6.8v-1.8c1.3-.8 2.2-2 2.2-3.8 0-2.8-2.2-5.1-5.6-5.1z" fill="#f0dfc0"/><path d="M9.7 10.1a1.5 1.7 0 1 0 .01 0zM14.3 10.1a1.5 1.7 0 1 0 .01 0zM12 12.9l-.9 1.5h1.8z" fill="#1a1013"/></svg>';
/** The mark of a Hardcore town, for wherever the town is named; '' for any other. */
export const hardMark = () =>
  S.started && !isNormal()
    ? `<span class="hcm">${pennant()}<b>${t('mode.hardcore')}</b></span>`
    : '';

// ---------- choosing it ----------
const LINES = {
  normal: () => [
    t('mode.normal.1', bed()),
    t('mode.normal.2'),
    ...(NORMAL.harden ? [t('mode.normal.3')] : []),
  ],
  hardcore: () => [t('mode.hardcore.1'), t('mode.hardcore.2'), t('mode.hardcore.3')],
};
/** The two modes side by side, the picked one lit. @param {string} picked '' for neither yet */
export const modeCards = picked =>
  /** @type {const} */ (['normal', 'hardcore'])
    .map(
      m =>
        `<button class="op-mode ${m}" data-op="mode" data-m="${m}" aria-pressed="${picked === m}"><b>${m === 'hardcore' ? pennant() : ''}${t('mode.' + m)}</b><strong>${t(`mode.${m}.0`)}</strong>${LINES[
          m
        ]()
          .map(x => `<span>${x}</span>`)
          .join('')}</button>`,
    )
    .join('');

// ---------- the Hall of Heroes ----------
/** This town's mode and the records of each, for the journal's page of the fallen (js/journal.js). */
export function modeCard() {
  const days = Math.floor((worldNow() - (S.hardened || S.begun || Infinity)) / 864e5),
    here = [
      ...(days >= 0 ? [t(days === 1 ? 'mode.dayOne' : 'mode.days', { n: days })] : []),
      t('mode.level', { n: S.unlocked || 1 }),
      t('mode.fallen', { n: S.fallen?.length || 0 }),
    ],
    record = (/** @type {'normal' | 'hardcore'} */ m) => {
      const all = towns(m);
      return all.length
        ? `<p><b>${t('mode.' + m)}</b> · ${t(all.length === 1 ? 'mode.townOne' : 'mode.towns', { n: all.length })} · ${t('mode.deepest', { n: Math.max(...all.map(x => x.lv)) })}${all.some(x => x.days) ? ' · ' + t('mode.longest', { n: Math.max(...all.map(x => x.days || 0)) }) : ''}</p>`
        : '';
    },
    why = canHarden() ? hardenWhy() : '';
  return `<article class="modec ${isNormal() ? '' : 'hard'}"><h3>${isNormal() ? '' : pennant()}${t(isNormal() ? 'mode.here.normal' : 'mode.here.hardcore')}</h3><p>${t(isNormal() ? 'mode.about.normal' : S.hardened ? 'mode.about.hardened' : 'mode.about.hardcore', bed())}</p><p>${here.join(' · ')}</p>${canHarden() ? `<button data-j="harden" ${why ? 'disabled' : ''}>${t('mode.harden')}</button>${why ? `<small>${why}</small>` : ''}` : ''}</article><article><h3>${t('mode.records')}</h3>${record('hardcore')}${record('normal')}<p><small>${t('mode.recordsNote')}</small></p></article>`;
}
/** Asks before a Normal town becomes Hardcore, for good. @param {() => void} then */
export const askHarden = then =>
  ask(
    {
      q: t('mode.ask'),
      d: t('mode.askWhy'),
      yes: t('mode.askYes'),
      no: t('mode.askNo'),
    },
    () => harden() && then(),
  );

// ---------- the hurt ----------
/** "Hurt 2d 4h" for champion c, or ''. (The days and hours stay on one line.) @param {Champion} c */
export const hurtTag = c =>
  isHurt(c) ? '🩹 ' + t('hurt.tag', { left: hurtLeft(c).replaceAll(' ', '\u00a0') }) : '';
/** Who of the town is hurt, the first to be well first. */
export const theHurt = () =>
  allC()
    .filter(isHurt)
    .sort((a, b) => (a.hurtUntil || 0) - (b.hurtUntil || 0));
/** The fairy's tip while a fall has left the party empty (js/ui.js), or ''. */
export function hurtTip() {
  const down = theHurt();
  if (!down.length || S.champs.length) return '';
  const well = allC().length > down.length;
  return t(well ? 'tip.hurt' : 'tip.hurtAll', { name: down[0].name, left: hurtLeft(down[0]) });
}
