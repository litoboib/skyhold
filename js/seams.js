// A Stitchknife's craft (js/pathtables4.js), part of the game's rules (docs/PORTING.md): the Seam, a wound of
// this Assassin's own on one monster at a time. It hurts six times, a second apart, and the sixth
// pulls it shut for more. As a Bleed's, its stitches pass armor by.
//
// On a champion in a fight: seam { g, next, n, fresh }: seconds to the next stitch, how many it has done, and
// whether the sure critical hit on it is still to come.
import { pathOf, pathRank } from './guardpath.js';
import { RAID } from './dungeons.js';
import { PATH_SKILLS } from './pathtables.js';
import { R } from './raid.js';
import { raidBuffMul, raidHurtGob } from './raidhits.js';
import { glimmer } from './crumble.js';

const RED = '#d23a4a';
const sews = (/** @type {any} */ u) => {
  const P = pathOf(u.c)?.passive;
  return P?.type === 'seam' ? P : null;
};
/** Champion u's seam, if it is on monster g; else null. @param {any} u @param {any} g */
export const seamOn = (u, g) => (u.seam && u.seam.g === g && !g.dead ? u.seam : null);
/** Opens one on monster g, in place of any other. @param {any} u @param {any} g */
export function sew(u, g) {
  if (!sews(u) || g.dead) return;
  u.seam = { g, next: 1, n: 0, fresh: true };
  R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 16, t: 0.4, col: RED, as: 'rend' });
}
/** What a seam still to hurt `of` times gives a skill that cuts it now. @param {any} u */
export const unpaid = u => sews(u).of - u.seam.n;
/** The pow of a skill of row K on the monster that bears champion u's seam. @param {any} u @param {any} K
 * @param {any} mine the mastery of that skill, if they have it @param {number} pow */
export function sewnPow(u, K, mine, pow) {
  const { n } = u.seam;
  if (K.sewn) pow = K.sewn;
  for (const [from, more] of mine?.after || K.after || []) if (n >= from) pow = more;
  if (K.each) pow += K.each * Math.min(5, n);
  if (K.cuts) pow = (mine?.late && n >= mine.late ? mine.pow : pow) + K.cuts * unpaid(u);
  return pow;
}
/** Once in every step of a battle. @param {any} u @param {number} dt */
export function seamStep(u, dt) {
  const s = u.seam,
    P = s && sews(u);
  if (!s) return;
  if (!P || s.g.dead) return void (u.seam = null);
  if (glimmer(dt)) R.fx.push({ k: 'ring', x: s.g.x, y: s.g.y, r: 14, t: 0.5, col: RED });
  s.next -= dt;
  if (s.next > 1e-6) return;
  s.next += 1;
  s.n++;
  const last = s.n >= P.of;
  if (last) u.seam = null;
  const pow = PATH_SKILLS[pathOf(u.c).signature].sews + (last ? P.pow[pathRank(u.c) - 1] : 0);
  raidHurtGob(s.g, u.atk * pow * raidBuffMul() * RAID.heroDmg, u, 'bleed');
}
