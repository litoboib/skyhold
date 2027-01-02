// Save the trip into the Mist (js/trip.js) in the same atomic write as town resources, packed by
// js/mistpack.js, and carry on with it when the game opens.
import { on } from './hooks.js';
import { TRIP } from './dungeons.js';
import { S, allC, save } from './core.js';
import { trip, tripResume } from './trip.js';
import { giveCrystals } from './mist.js';
import { lieDown } from './burial.js';
import { manaGone } from './oldmana.js';
import { packTrip, unpackTrip } from './mistpack.js';

let last = 0,
  fought = false;
/** on: a picture of the battle is being made. owed: a save waits for its end. */
export const picture = { on: false, owed: false };
on('save:prepare', () => {
  const r = trip();
  if (!r) return void delete S.mistRun;
  S.mistRun = packTrip(r);
  last = r.t;
});
// Every couple of seconds in a fight, and as one begins, so closing the game takes back little of
// it; a death is saved at once (buryFallen in js/trip.js). A calm party is saved less often.
// Writing it all down takes about as long as a picture, so while one is being made (picture.on) it is
// only asked for, and the battle's screen sees to it as soon as the picture is done (saveOwed).
on('mist:step', () => {
  const r = trip();
  if (!r) return;
  const fight = r.gobs.some(g => g.aggro && !g.dead);
  if ((fight && !fought) || r.t - last >= (fight ? TRIP.save.fight : TRIP.save.calm)) {
    if (picture.on) picture.owed = true;
    else save();
  }
  fought = fight;
});
/** Whether a save waits for the picture's end; it is the caller's to make now. */
export function saveOwed() {
  const { owed } = picture;
  Object.assign(picture, { on: false, owed: false });
  return owed;
}
// A trip that set out before trips lasted days had 90 or 180 seconds, and 24 hours in every 90.
// It finishes on that clock and by those rules: its own recall, its hunters every 14 seconds, a
// nap of 4. Nobody is hungry by its end, and nobody has to rest afterwards.
function shortTrip(run) {
  const m = run.mist;
  Object.assign(m, { short: true, hour: 90 / 24, meal: 25, nap: 4 });
  m.duration ||= 90;
  m.log = [];
  delete m.hunger;
}
// The trip in the save, if there is one, carries on where it stood; nothing is paid for twice.
export function recoverMist() {
  if (!S.mistRun) return void delete S.trip;
  const run = unpackTrip(S.mistRun);
  if (!run.mist.hour) shortTrip(run);
  // One that set out before trips found herbs and ore.
  run.mist.herbs ??= 0;
  run.mist.ore ??= 0;
  // One from before banners and snares.
  run.laid ??= [];
  // A trip from before crystals were the only money: what it had gathered does not carry over, as
  // the town's own did not (SAVE_STEPS in js/core.js), and the monsters left carry today's.
  if (!run.mist.carry) {
    run.mist.crystals = 0;
    giveCrystals(run);
  }
  manaGone(run);
  for (const u of run.units) {
    // The dead keep the copy in the trip: they are gone from the town.
    const c = allC().find(c => c.name === u.name);
    if (c) u.c = c;
    // Buried since that save (js/deathnote.js): the party goes on without them.
    else if (!u.dead) lieDown(u);
  }
  Object.assign(run, { fx: [], txt: [], sel: null });
  last = run.t;
  tripResume(run);
}
