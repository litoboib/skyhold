// The start of a new town (docs/proposals/OPENING.md): Stonebridge is under attack and calls five
// champions at once. The player chooses one, who arrives with 4 stars and is their main character;
// the other four have 1. Then a fight in the street (js/openingstreet.js), two companions chosen,
// and the goblin town. This file holds the rules: where the opening has got to (S.opening, saved
// at every step) and what each step does. Amounts: js/openingdata.js; screens: js/openingview.js.
//
// The steps, in order: bells (three lines), choose, arrive (the square, the weapon), street, out
// (who comes along), fight (the goblin town), after (a last word). Then S.opening is gone.
// With OPENING.mistAfter two more come before the last word: more (win there again), and wait, while
// the town goes on as every other until those wins are in.
import { HERO, PARTY_MAX, SYL1, SYL2 } from './champions.js';
import { S, allC, pick, rnd, save } from './core.js';
import { emit } from './hooks.js';
import { isHurt } from './hurt.js';
import { settleMode } from './mode.js';
import { ensureInv } from './inventory.js';
import { OPENING } from './openingdata.js';
import { store } from './platform.js';
import { R, RCOL, startDungeon } from './raid.js';
import { addCls, newName, summon, tierRoll, vr } from './units.js';
import { RAID } from './dungeons.js';
import { worldNow } from './clock.js';
import { thirtyOwe } from './thirty.js';
import { bowlOwe } from './bowl.js';
import { doorstopOwe } from './doorstop.js';

// ---------- who has played before ----------
// Kept on the device, not in the save: starting over does not make anyone a beginner again.
const MARK = 'skyhold-played';
export const playedBefore = () => store.get(MARK) === '1';
export const markPlayed = () => void (playedBefore() || store.set(MARK, '1'));

// ---------- the five ----------
/** One of the five, before anyone is chosen. @param {{ role: string, cls?: string }} kind */
function called({ role, cls }) {
  /** @type {Champion} */
  const c = {
    name: newName(),
    role,
    star: OPENING.others,
    tier: tierRoll(),
    v: vr(),
    fl: 0,
    lv: 1,
  };
  if (cls) c.cls = cls;
  if (!OPENING.plain.includes(cls || role))
    c.look = Object.fromEntries(Object.entries(OPENING.looks).map(([k, n]) => [k, rnd(n)]));
  if (cls && OPENING.frames.includes(cls)) c.look = { ...c.look, frame: 1 + rnd(2) };
  addCls(c);
  return c;
}
/** Where the opening has got to, or '' when there is none; a town not founded yet begins its own. */
export function openingStep() {
  if (!S.opening && !S.started) {
    S.opening = { step: 'bells', five: OPENING.five.map(called) };
    save();
  }
  const o = S.opening;
  if (!o) return '';
  if (o.five && !S.started) return o.step;
  if (o.five) {
    // (A town founded some other way since: only tests and the developer panel do.)
    delete S.opening;
    return '';
  }
  // The main character fell: the town goes on as any other does, with whoever is left.
  if (!hero()) {
    if (!R) openingEnd();
    return '';
  }
  // (The app was closed in the goblin town: that battle never happened, as with any other.)
  if (o.step === 'fight' && !R) o.step = 'out';
  // The main character is in bed (a Normal town, js/hurt.js) before they led anyone out: the same.
  if (['street', 'out'].includes(o.step) && isHurt(/** @type {Champion} */ (hero()))) {
    if (!R) openingEnd();
    return '';
  }
  return o.step === 'wait' ? '' : o.step;
}
const hero = () => allC().find(c => c.hero);
/** Back to the first lines, while nobody is chosen. */
export function openingBells() {
  if (S.opening?.step !== 'choose' || S.started) return;
  S.opening.step = 'bells';
  save();
}
/** From the first lines to the choice. */
export function openingChoose() {
  if (S.opening?.step !== 'bells') return;
  S.opening.step = 'choose';
  save();
}
/**
 * The player takes number i of the five as their main character: they step out of the portal with
 * 4 stars, and the other four wait in the reserve. (name: checked by the screen.)
 * @param {number} i @param {{ name?: string, look?: Record<string, number> }} [own]
 */
export function openingTake(i, own = {}) {
  const five = S.opening?.five,
    c = five?.[i];
  if (!five || !c || S.started) return null;
  S.used = S.used || [];
  if (own.name && own.name !== c.name) S.used.push((c.name = own.name));
  if (own.look) c.look = own.look;
  Object.assign(c, { star: OPENING.star, tier: OPENING.tier, v: 1, hero: true });
  Object.assign(c, { crest: pick(HERO.crests), col: RCOL[c.role] });
  // What comes with the stars is rolled for four of them, not for one.
  delete c.heals;
  delete c.dskills;
  delete c.rs;
  five.forEach(o => {
    addCls(o);
    ensureInv(o);
  });
  S.champs = [c];
  S.bench = five.filter(o => o !== c);
  S.walker = S.heroName = c.name;
  S.heroAsked = S.started = true;
  settleMode();
  thirtyOwe();
  bowlOwe();
  doorstopOwe();
  S.clearedAt = worldNow();
  // Their weapon is in the townspeople's hands until it is given (openingGift).
  S.opening = { step: 'arrive', gift: c.eq?.main || undefined };
  if (c.eq) c.eq.main = null;
  save();
  return c;
}
/** The townspeople hand over the weapon. Gives it, the first time. */
export function openingGift() {
  const c = hero(),
    it = S.opening?.gift;
  if (!c || !it) return null;
  delete (/** @type {Opening} */ (S.opening).gift);
  c.eq = c.eq || {};
  c.eq.main = it;
  save();
  return it;
}
/** To the fight in the street, or (skip) past it. */
export function openingOn(skip = false) {
  if (S.opening?.step !== 'arrive' && S.opening?.step !== 'street') return;
  openingGift();
  S.opening.step = skip ? 'out' : 'street';
  save();
}
/** The street is held (js/openingstreet.js; saved there). */
export function openingHeld() {
  if (S.opening) S.opening.step = 'out';
  markPlayed();
}
/** Who can come along, and how many of them. */
export const openingFriends = () => allC().filter(c => !c.hero && !isHurt(c));
export const openingAlong = () => Math.min(OPENING.along, PARTY_MAX - 1, openingFriends().length);
/** The party sets out: the main character and those named go through the portal. */
export function openingSetOut(/** @type {string[]} */ names) {
  const c = hero();
  if (openingStep() !== 'out' || !c || names.length !== openingAlong()) return false;
  const all = allC();
  S.champs = [c, ...all.filter(o => names.includes(o.name))];
  S.bench = all.filter(o => !S.champs.includes(o));
  /** @type {Opening} */ (S.opening).step = 'fight';
  save();
  startDungeon(RAID.level);
  return true;
}
/** The first journey is over, won or not (dungeonFinish in js/raid.js, which saves). */
export function openingHome(won = false) {
  const o = S.opening;
  if (o?.step === 'fight') {
    o.step = OPENING.mistAfter ? 'more' : 'after';
    if (OPENING.mistAfter) o.wins = OPENING.mistAfter;
  } else if (o?.step === 'wait' && won && (o.wins = (o.wins || 1) - 1) < 1) o.step = 'after';
}
/** The guard has asked for more wins first: the town goes on, and he waits for them. */
export function openingWait() {
  if (S.opening?.step !== 'more') return;
  S.opening.step = 'wait';
  save();
}
/** The opening is over: the town goes on as every other. */
export function openingEnd() {
  delete S.opening;
  markPlayed();
  // A party for whoever is left, should the main character have fallen before there was one.
  S.bench = S.bench || [];
  const up = S.bench.filter(c => !isHurt(c)).slice(0, PARTY_MAX);
  if (!S.champs.length) {
    S.champs = up;
    S.bench = S.bench.filter(c => !up.includes(c));
  }
  save();
}

/**
 * A town founded at once, with no opening, as towns were before it: a hero by this name with a
 * party beside them. Only for the tests and the developer panel.
 * @param {string} name
 */
export function foundPlain(name) {
  pick(SYL1) + pick(SYL2); // (the name the old form offered)
  /** @type {Champion} */
  const c = { name, role: 'tank', star: HERO.star, tier: HERO.tier, v: 1, fl: 0, lv: 1 };
  Object.assign(c, { hero: true, crest: pick(HERO.crests), col: pick(HERO.colors), pers: 'Brave' });
  addCls(c);
  S.used = S.used || [];
  S.used.push(c.name);
  S.walker = S.heroName = c.name;
  S.heroAsked = true;
  delete S.opening;
  thirtyOwe(false);
  bowlOwe(false);
  doorstopOwe(false);
  summon(c);
  emit('redraw');
}
