// Drawing an explored level on the flat map: stone halls, props, the leader's mark and the
// darkness with torchlight. The level's rules are in js/delve.js.
import { R } from './raid.js';
import { delveSeen } from './delve.js';
import { DCELL } from './delvewalk.js';
import { DELVE } from './dungeons.js';
import { raidAlive } from './raidfight.js';
import { fxDrawDeco } from './fx.js';

// Stone halls: walls, flagstones and the light falling across them.
export function delveFloor(x, ox, oy, vw, vh) {
  const m = R.map,
    rects = m.rooms.concat(m.halls),
    inView = r =>
      r.x < ox + vw + 20 && r.x + r.w > ox - 20 && r.y < oy + vh + 20 && r.y + r.h > oy - 20;
  x.fillStyle = '#0b0a09';
  x.fillRect(ox, oy, vw, vh);
  // Rough rock around the halls.
  x.fillStyle = '#2b2622';
  rects.forEach(r => inView(r) && x.fillRect(r.x - 14, r.y - 22, r.w + 28, r.h + 34));
  // The top of each wall catches the light.
  x.fillStyle = '#4d463f';
  rects.forEach(r => inView(r) && x.fillRect(r.x - 14, r.y - 22, r.w + 28, 9));
  x.fillStyle = '#3a342e';
  rects.forEach(r => inView(r) && x.fillRect(r.x - 6, r.y - 13, r.w + 12, 13));
  // Courses of brick in the wall's face.
  x.strokeStyle = 'rgba(0,0,0,.35)';
  x.lineWidth = 1;
  x.beginPath();
  rects.forEach(r => {
    if (!inView(r)) return;
    x.moveTo(r.x - 6, r.y - 6.5);
    x.lineTo(r.x + r.w + 6, r.y - 6.5);
    for (let xx = r.x - 6; xx < r.x + r.w + 6; xx += 14) {
      x.moveTo(xx, r.y - 13);
      x.lineTo(xx, r.y - 6.5);
      x.moveTo(xx + 7, r.y - 6.5);
      x.lineTo(xx + 7, r.y);
    }
  });
  x.stroke();
  rects.forEach(r => {
    if (!inView(r)) return;
    x.fillStyle = r.side
      ? '#3a3029'
      : r.entry
        ? '#3b3733'
        : r.camp !== undefined
          ? '#403a33'
          : '#36312c';
    x.fillRect(r.x, r.y, r.w, r.h);
  });
  // Worn and broken flags.
  m.stones.forEach(s => {
    if (s.x < ox - 20 || s.x > ox + vw + 20 || s.y < oy - 20 || s.y > oy + vh + 20) return;
    x.fillStyle = s.d < 0.5 ? 'rgba(0,0,0,.18)' : 'rgba(120,108,92,.13)';
    x.fillRect(s.x - s.s / 2, s.y - s.s / 3, s.s, (s.s * 2) / 3);
  });
  // Flagstone joints, staggered like laid stone.
  x.strokeStyle = 'rgba(0,0,0,.3)';
  x.lineWidth = 1.2;
  x.beginPath();
  rects.forEach(r => {
    if (!inView(r)) return;
    for (let y = r.y; y < r.y + r.h; y += DCELL) {
      x.moveTo(r.x, y);
      x.lineTo(r.x + r.w, y);
      const off = (Math.floor(y / DCELL) % 2) * (DCELL / 2);
      for (let xx = r.x + off; xx < r.x + r.w; xx += DCELL) {
        x.moveTo(xx, y);
        x.lineTo(xx, Math.min(y + DCELL, r.y + r.h));
      }
    }
  });
  x.stroke();
  fxDrawDeco(x, m.deco, ox, oy, vw, vh);
  // Shadow under the top wall.
  rects.forEach(r => {
    if (!inView(r)) return;
    const g = x.createLinearGradient(0, r.y, 0, r.y + 16);
    g.addColorStop(0, 'rgba(0,0,0,.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(r.x, r.y, r.w, 16);
  });
  // Stairs up to the portal in the entrance hall.
  const en = m.rooms[0];
  for (let i = 0; i < 4; i++) {
    x.fillStyle = i % 2 ? '#57514a' : '#625b53';
    x.fillRect(en.x + en.w / 2 - 50, en.y + en.h - 10 - i * 9, 100, 9);
  }
}
// Doors and chests.
export function delveProps(x, vis) {
  const m = R.map;
  (m.doors || []).forEach(d => {
    if (!vis(d.x, d.y, 50) || !delveSeen(d)) return;
    x.save();
    x.translate(d.x, d.y);
    if (d.vert) x.rotate(Math.PI / 2);
    if (d.open) {
      // Swung back against the walls.
      x.fillStyle = '#4a3220';
      x.fillRect(-34, -12, 6, 20);
      x.fillRect(28, -12, 6, 20);
    } else {
      x.fillStyle = '#2a1c12';
      x.fillRect(-32, -9, 64, 18);
      x.fillStyle = '#6b4a2b';
      x.fillRect(-30, -7, 60, 14);
      x.strokeStyle = '#4a3220';
      x.lineWidth = 1.5;
      x.beginPath();
      for (let i = -20; i <= 20; i += 10) {
        x.moveTo(i, -7);
        x.lineTo(i, 7);
      }
      x.stroke();
      x.fillStyle = '#2d2d33';
      x.fillRect(-30, -4, 60, 2.5);
      x.fillRect(-30, 2, 60, 2.5);
      x.fillStyle = '#c9a227';
      x.beginPath();
      x.arc(6, 0, 2, 0, 7);
      x.fill();
    }
    x.restore();
  });
  (m.chests || []).forEach(c => {
    if (!vis(c.x, c.y, 30) || !delveSeen(c)) return;
    if (c.bag) {
      if (c.open) return;
      x.fillStyle = '#613c22';
      x.beginPath();
      x.arc(c.x, c.y, 12, 0, 7);
      x.fill();
      x.fillStyle = '#ffd468';
      x.beginPath();
      x.arc(c.x, c.y - 7, 6, 0, 7);
      x.fill();
      return;
    }
    if (R.mist) {
      if (c.open) return;
      x.save();
      x.translate(c.x, c.y);
      x.strokeStyle = '#9ffada';
      x.lineWidth = 1.5;
      x.beginPath();
      x.ellipse(0, 2, 23, 14, 0, 0, 7);
      x.stroke();
      for (let i = 0; i < 3; i++) {
        x.fillStyle = '#784731';
        x.fillRect(-15, -9 + 5 * i, 17, 5);
        x.fillStyle = '#ffcc83';
        x.fillRect(-15, -9 + 5 * i, 4, 4);
        x.fillStyle = ['#829099', '#49575e', '#c4cfc5'][i];
        x.beginPath();
        x.arc(7 + 4 * (i % 2), 3 - i * 5, 6, 0, 7);
        x.fill();
      }
      x.translate(0, -22 + Math.sin(R.t * 3) * 2);
      x.rotate(Math.PI / 4);
      x.fillStyle = '#b6ffe0';
      x.fillRect(-4, -4, 8, 8);
      x.restore();
      return;
    }
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.beginPath();
    x.ellipse(c.x, c.y + 8, 14, 4, 0, 0, 7);
    x.fill();
    x.fillStyle = '#6e4826';
    x.fillRect(c.x - 12, c.y - 4, 24, 12);
    x.fillStyle = '#c9a227';
    x.fillRect(c.x - 12, c.y - 1, 24, 2);
    if (c.open) {
      x.fillStyle = '#4a2f18';
      x.fillRect(c.x - 12, c.y - 14, 24, 8);
    } else {
      x.fillStyle = '#8a5c31';
      x.fillRect(c.x - 12, c.y - 10, 24, 7);
      x.fillStyle = '#c9a227';
      x.fillRect(c.x - 2, c.y - 6, 4, 5);
      // A glint, so a chest is easy to spot.
      const tw = (Math.sin(R.t * 3 + c.x) + 1) / 2;
      x.fillStyle = `rgba(255,236,160,${0.25 + tw * 0.5})`;
      x.beginPath();
      x.arc(c.x + 8, c.y - 9, 1.5 + tw * 1.5, 0, 7);
      x.fill();
    }
  });
}
// A mark over the leader. (Where the party walks is not marked on the ground.)
export function delveMarks(x) {
  const L = R.lead;
  if (L && !L.dead) {
    x.fillStyle = '#ffd34d';
    x.beginPath();
    x.moveTo(L.x, L.y - 25);
    x.lineTo(L.x - 5, L.y - 33);
    x.lineTo(L.x + 5, L.y - 33);
    x.fill();
  }
}
// Darkness over everything the party cannot see; torches and the party carry light.
export function delveDark(x, cv, ox, oy, sc, vw, vh) {
  if (R.map.daylight) return;
  const F = R.fog,
    m = R.map,
    dun = !!m.rooms,
    [un, mem] = dun ? DELVE.dark : DELVE.townDark,
    dk = R.dk || (R.dk = document.createElement('canvas'));
  // Drawn at one dot to a page's pixel and laid over larger: the dark is soft, so a phone's two or
  // three dots to a pixel would hardly show, and cost four or nine times the work.
  const fine = Math.max(1, window.devicePixelRatio || 1),
    dw = Math.ceil(cv.width / fine),
    dh = Math.ceil(cv.height / fine),
    ds = sc / fine;
  if (dk.width !== dw || dk.height !== dh) {
    dk.width = dw;
    dk.height = dh;
  }
  const d = dk.getContext('2d'),
    c0 = Math.max(0, Math.floor(ox / DCELL)),
    c1 = Math.min(F.cols - 1, Math.floor((ox + vw) / DCELL)),
    r0 = Math.max(0, Math.floor(oy / DCELL)),
    r1 = Math.min(F.rows - 1, Math.floor((oy + vh) / DCELL)),
    shade = dun ? '4,3,6' : '12,12,20',
    cells = want => {
      d.beginPath();
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++)
          if (!!F.seen[r * F.cols + c] === want)
            d.rect(c * DCELL, r * DCELL, DCELL + 0.5, DCELL + 0.5);
    };
  d.setTransform(1, 0, 0, 1, 0, 0);
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, dk.width, dk.height);
  d.fillStyle = `rgba(${shade},${mem})`;
  d.fillRect(0, 0, dk.width, dk.height);
  d.setTransform(ds, 0, 0, ds, -ox * ds, -oy * ds);
  d.globalCompositeOperation = 'destination-out';
  const light = (lx, ly, r) => {
    if (lx < ox - r || lx > ox + vw + r || ly < oy - r || ly > oy + vh + r) return;
    const g = d.createRadialGradient(lx, ly, r * 0.3, lx, ly, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    d.fillStyle = g;
    d.beginPath();
    d.arc(lx, ly, r, 0, 7);
    d.fill();
  };
  const fl = 1 + Math.sin(R.t * 7) * 0.03;
  raidAlive().forEach(u => light(u.x, u.y, DELVE.light * fl * (dun ? 1 : 1.4)));
  // Spells and arrows light their way through the dark.
  R.fx.forEach(f => {
    if (f.k === 'bolt' || f.k === 'beam') light(f.x2, f.y2, 70);
    else if (f.k === 'heal' || f.k === 'puff') light(f.x, f.y, 45);
  });
  m.fires.forEach(f => {
    if (delveSeen(f) || delveSeen({ x: f.x, y: f.y + 20 }))
      light(f.x, f.y + 10, DELVE.torch * (1 + Math.sin(R.t * 9 + f.p) * 0.05));
  });
  // Never-seen ground stays dark, whatever light falls near it.
  d.globalCompositeOperation = 'source-over';
  d.fillStyle = `rgba(${shade},${un})`;
  cells(false);
  d.fill();
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.drawImage(dk, 0, 0, dw * fine, dh * fine);
  // Warm torchlight on top of the dark.
  x.globalCompositeOperation = 'lighter';
  x.setTransform(sc, 0, 0, sc, -ox * sc, -oy * sc);
  if (dun)
    m.fires.forEach(f => {
      if (!delveSeen({ x: f.x, y: f.y + 20 }) || f.x < ox - 90 || f.x > ox + vw + 90) return;
      const g = x.createRadialGradient(f.x, f.y + 10, 4, f.x, f.y + 10, 90);
      g.addColorStop(0, 'rgba(120,60,10,.35)');
      g.addColorStop(1, 'rgba(120,60,10,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(f.x, f.y + 10, 90, 0, 7);
      x.fill();
    });
  x.restore();
}
