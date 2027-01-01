// What flies and flashes in a battle on the flat map (js/raiddraw.js): arrows, bolts, beams, slashes,
// claws, rings, heals and puffs.
import { drawHeal } from './healcast.js';
import { R } from './raid.js';
import { raidDrawSweep } from './raidcontrol.js';
import { boltMark, clawMark, dustPuff, slashMark } from './hitfx.js';
import { fallMarks, ringMark } from './groundmarks.js';
import { sackMark } from './trollview.js';
import { underfoot } from './classskillsfx.js';

// Arrows, bolts, beams, slashes, claws, rings, heals and puffs, in level coordinates.
export function raidDrawFx(x) {
  R.fx.forEach(f => {
    if (f.k === 'arrow' || f.k === 'bolt' || f.k === 'beam') {
      const p = f.k === 'beam' ? 1 : 1 - f.t / (f.k === 'arrow' ? 0.18 : 0.22);
      const hx = f.x + (f.x2 - f.x) * p,
        hy = f.y + (f.y2 - f.y) * p,
        a = Math.atan2(f.y2 - f.y, f.x2 - f.x),
        tail = { x: hx - Math.cos(a) * 12, y: hy - Math.sin(a) * 12 };
      if (f.k === 'bolt') return boltMark(x, tail, { x: hx, y: hy }, f.col, 0.8);
      x.strokeStyle = f.k === 'beam' ? 'rgba(125,255,168,.7)' : '#e8dcc0';
      x.lineWidth = 2;
      x.beginPath();
      if (f.k === 'beam') {
        x.moveTo(f.x, f.y);
        x.lineTo(f.x2, f.y2);
      } else {
        x.moveTo(tail.x, tail.y);
        x.lineTo(hx, hy);
      }
      x.stroke();
    } else if (f.k === 'sweep') raidDrawSweep(x, f);
    else if (f.k === 'slash') slashMark(x, f.x, f.y, f.a, f.t / 0.2, 0.85, f.cut);
    else if (f.k === 'claw') clawMark(x, f.x, f.y, f.t / 0.15, 0.8);
    else if (f.k === 'ring') {
      if (!underfoot(f)) ringMark(x, f);
      fallMarks(x, f, flat);
    } else if (f.k === 'heal') drawHeal(x, f.x, f.y, f.t);
    else if (f.k === 'sack') sackMark(x, f, flat, 0.8);
    else if (f.k === 'puff') dustPuff(x, f.x, f.y, f.t, 0.8);
  });
}
// Where something h high over a spot is drawn on the flat map.
export const flat = (
  /** @type {number} */ px,
  /** @type {number} */ h,
  /** @type {number} */ py,
) => ({
  x: px,
  y: py - h * 12,
});
