// How a battle ends, part of the game's rules (docs/PORTING.md): what a win pays, the loot, what was
// used up, and what a level won or lost means for the town and the champions. A town's defense ends in
// js/raiddefense.js. (The battle itself is put away by raidForget and raidClose, js/raid.js.)
import { R } from './raid.js';
import { defenseFinish } from './raiddefense.js';
import { tripFinish } from './trip.js';
import { streetFinish } from './openingstreet.js';
import { t } from './text.js';
import { BAG, CONSUMABLE } from './gear.js';
import { drop, gradeName, itemIcon, newConsumable, stashAdd } from './inventory.js';
import { dayId } from './hold.js';
import { RUN, S, rand, save } from './core.js';
import { DUNGEON, RAID } from './dungeons.js';
import { WORKS } from './works.js';
import { emit } from './hooks.js';
import { backToWork } from './posts.js';
import { claimRelic, climbFloor, runResult } from './combat.js';
import { delveLootLine } from './delve.js';
import { playMs, worldNow } from './clock.js';
import { townGain } from './money.js';
import { openingHome } from './opening.js';

// ---------- results ----------
export function raidFinish(win) {
  if (!R || R.over) return;
  if (R.mist) return tripFinish(!!win);
  if (R.mode === 'street') return streetFinish(!!win);
  R.over = true;
  if (R.mode === 'defense') return defenseFinish();
  return dungeonFinish(win);
}
export function raidUsedLine() {
  const k = Object.keys(R.used);
  return k.length
    ? t('raid.used', {
        items: k.map(i => `${CONSUMABLE[i].e} ${CONSUMABLE[i].n} ×${R.used[i]}`).join(', '),
      })
    : '';
}
// Consumables found on the way, into the stash (potions: the town's store).
function raidLoot(n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    const it = newConsumable();
    if (!it) continue;
    stashAdd(it);
    got.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
  }
  return got.length ? t('raid.found', { items: got.join(', ') }) : '';
}
// How many battles below the town were won today.
const winsToday = () => (S.dayWins?.day === dayId() ? S.dayWins.n : 0);
/**
 * What winning dungeon level L pays now: half as much with each win of the day, so that winning
 * the same easy level again and again does not pay. (DUNGEON.crystals in js/dungeons.js.)
 * @param {number} L
 */
export const winPays = L => {
  const C = DUNGEON.crystals;
  return Math.floor((C.first + C.deeper * (L - 1)) * C.again ** winsToday());
};
// The same rewards and consequences as the old turn-based dungeon fight.
function dungeonFinish(win) {
  const L = R.LS,
    town = R.mode === 'raid',
    f = (win ? 1 : 0.25) * (L % 5 === 0 ? 1.5 : 1) * (town ? RAID.lootWin : 1),
    w = 1 + WORKS.workshop * S.b.workshop;
  const g = {
    wood: Math.round((10 + 3 * L) * f * w),
    stone: Math.round((4 + 2 * L) * f * w),
  };
  for (const r in g) S.res[r] += g[r];
  // Crystals are for a win only, those from chests too: a party that is beaten must not be paid.
  const crystals = win ? winPays(L) : 0;
  townGain(crystals + (win ? R.haul || 0 : 0));
  if (win) S.dayWins = { day: dayId(), n: winsToday() + 1 };
  S.seen = S.seen || {};
  S.seen[L] = 1;
  const team = R.units.map(u => ({ ...u.c, hp: u.dead ? 0 : u.hp }));
  let fc = '',
    up = '';
  let loot = [];
  if (win) {
    // What the fallen left (ownLoot in js/raidhits.js), first.
    loot = R.gear || [];
    loot.forEach(stashAdd);
    S.gear++;
    S.pop += 2;
    // (The goblin town's gear falls from its goblins; a hall's is found at its end.)
    if (!town) loot = loot.concat(drop(L));
    if (town) S.liberated = (S.liberated || 0) + 1;
    fc = claimRelic(L);
    up = climbFloor(team, L);
    if (L === S.unlocked) {
      S.clearedAt = worldNow();
      if (L < 100) S.unlocked++;
    }
  }
  const hurt = R.units.filter(u => !u.dead && u.hp > 0 && u.hp / u.max < 0.2);
  for (const u of hurt) u.c.recoveringUntil = worldNow() + playMs(10 * 60000);
  const rm =
    runResult(win, team, L) +
    (hurt.length ? ' ' + t('raid.recovering', { names: hurt.map(u => u.name).join(', ') }) : '');
  RUN.busy = false;
  // Back at work before the town lives the hours of the battle, so no pay is missed.
  delete S.road?.run;
  backToWork();
  S.last = win ? 'win' : 'loss';
  openingHome(win && town);
  // (Before the save: what the words of the end promise is in it.)
  const bonus = win && rand() < BAG.drop ? raidLoot(1) : '';
  save();
  emit('sound', win ? 'win' : 'lose');
  R.result = [
    t(
      win && town
        ? R.killed < R.gobs.length
          ? 'raid.chiefSlain'
          : 'raid.freed'
        : win
          ? 'raid.cleared'
          : 'raid.beaten',
      {
        level: L,
        n: R.gobs.length,
        killed: R.killed,
        mon: R.mon.toLowerCase(),
        loot: `🪵${g.wood} 🪨${g.stone}${crystals ? ' ◆' + crystals : ''}`,
      },
    ),
    loot.length
      ? t('raid.gear', { items: loot.map(it => itemIcon(it) + ' ' + gradeName(it)).join(', ') })
      : '',
    up,
    fc,
    raidUsedLine(),
    delveLootLine(win),
    win ? t(winPays(L) ? 'raid.next' : 'raid.nextNone', { n: winPays(L) }) : '',
    bonus,
    R.saves.length ? t('raid.heroic', { moments: R.saves.slice(0, 3).join(' ') }) : '',
    rm,
  ]
    .filter(Boolean)
    .join(' ');
  emit('raid:hud', true);
}
