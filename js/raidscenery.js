// What stands on the ground of a battle on the flat map (js/raiddraw.js): the stairs from the portal,
// the town's wall and gate, the Mist's trees, ruined houses, pillars, the town hall, fires, and the
// freed plazas with their banner and cheering townsfolk.
import { RAID } from './dungeons.js';
import { R } from './raid.js';
import { raidDrawDefense } from './raidground.js';
import { delveSeen } from './delve.js';
import { delveProps } from './delvedraw.js';
import { districtBanner } from './fx.js';

export function drawScenery(x, vis) {
  const dun = R.map.theme === 'dungeon',
    dfn = R.map.theme === 'defense',
    town = R.map.theme === 'town';
  // Broken town wall and gate at the south edge.
  if (dun && !R.map.rooms && vis(R.map.w / 2, R.map.h - 20, 300)) {
    // Stairs down from the portal.
    for (let i = 0; i < 5; i++) {
      x.fillStyle = i % 2 ? '#4f4943' : '#5c564f';
      x.fillRect(R.map.w / 2 - 50, R.map.h - 12 - i * 9, 100, 9);
    }
  }
  if (dfn) raidDrawDefense(x, vis);
  if (town)
    for (let edge = 0; edge < R.map.w; edge += RAID.w) {
      if (!vis(edge + RAID.w / 2, RAID.h - 20, 500)) continue;
      x.save();
      x.translate(edge, 0);
      x.fillStyle = '#5d5650';
      x.fillRect(0, RAID.h - 30, RAID.w / 2 - 60, 18);
      x.fillRect(RAID.w / 2 + 60, RAID.h - 30, RAID.w / 2 - 60, 18);
      x.fillStyle = '#3a3531';
      for (let i = 0; i < RAID.w; i += 70)
        if (Math.abs(i - RAID.w / 2) > 70) x.fillRect(i, RAID.h - 36, 14, 8);
      x.restore();
    }
  if (R.mist)
    for (const p of R.map.trees) {
      if (!vis(p.x, p.y, 105)) continue;
      x.save();
      x.translate(p.x, p.y);
      x.scale(p.s, p.s);
      x.fillStyle = '#061c1b77';
      x.beginPath();
      x.ellipse(0, 0, 34, 14, 0, 0, 7);
      x.fill();
      x.fillStyle = '#51392b';
      x.fillRect(-5, -36, 10, 36);
      for (let i = 0; i < 3; i++) {
        const w = 31 - i * 6,
          h = -13 - i * 16;
        x.fillStyle = (R.map.divide ? p.x >= R.map.divide : R.mist.region === 'frost')
          ? ['#304965', '#7298af', '#d9effa'][i]
          : ['#112928', '#184037', '#285446'][i];
        x.beginPath();
        x.moveTo(-w, h);
        x.lineTo(0, h - 41);
        x.lineTo(w, h);
        x.lineTo(0, h - 5);
        x.fill();
      }
      x.restore();
    }
  // Ruined houses.
  R.map.rubble.forEach(r => {
    if (!vis(r.x, r.y, 10)) return;
    x.fillStyle = '#6e665e';
    x.fillRect(r.x, r.y, r.s, r.s * 0.7);
  });
  R.map.houses.forEach(h => {
    if (!vis(h.x, h.y, 140)) return;
    const freed = R.map.camps[h.camp].freed;
    x.save();
    x.translate(h.x, h.y);
    x.rotate(h.rot);
    x.fillStyle = '#2b2420';
    x.fillRect(-h.w / 2 + 4, -h.h / 2 + 6, h.w, h.h);
    x.fillStyle = freed ? '#6b5a48' : '#3d332b';
    x.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    x.strokeStyle = '#8f8478';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(-h.w / 2, -h.h / 2 + h.h * h.br * 0.6);
    x.lineTo(-h.w / 2, -h.h / 2);
    x.lineTo(h.w / 2 - h.w * 0.3 * h.br, -h.h / 2);
    x.moveTo(h.w / 2, -h.h / 2 + h.h * 0.3);
    x.lineTo(h.w / 2, h.h / 2);
    x.lineTo(-h.w / 2 + h.w * 0.4, h.h / 2);
    x.stroke();
    x.strokeStyle = '#1e1915';
    x.lineWidth = 4;
    for (let i = -1; i <= 1; i++) {
      x.beginPath();
      x.moveTo(i * h.w * 0.25 - 10, -h.h / 2 + 8);
      x.lineTo(i * h.w * 0.25 + 12, h.h / 2 - 8);
      x.stroke();
    }
    x.restore();
  });
  // Stone pillars in the chambers.
  (R.map.pillars || []).forEach(p => {
    if (!vis(p.x, p.y, 30)) return;
    x.fillStyle = 'rgba(0,0,0,.4)';
    x.beginPath();
    x.ellipse(p.x + 4, p.y + 6, p.r, p.r * 0.7, 0, 0, 7);
    x.fill();
    x.fillStyle = '#6a635b';
    x.beginPath();
    x.arc(p.x, p.y, p.r, 0, 7);
    x.fill();
    x.fillStyle = '#857d73';
    x.beginPath();
    x.arc(p.x - p.r * 0.25, p.y - p.r * 0.25, p.r * 0.55, 0, 7);
    x.fill();
  });
  if (R.ex) delveProps(x, vis);
  // Town hall at the north end.
  const th = R.map.camps[R.map.camps.length - 1];
  if (!R.mist && town && vis(th.x, th.y - 150, 200)) {
    x.fillStyle = th.freed ? '#7c6a55' : '#3a302a';
    x.fillRect(th.x - 130, th.y - 230, 260, 110);
    x.strokeStyle = '#a19582';
    x.lineWidth = 8;
    x.strokeRect(th.x - 130, th.y - 230, 260, 110);
    x.fillStyle = '#2a231e';
    x.fillRect(th.x - 25, th.y - 150, 50, 30);
    // The warchief's throne, banners and drums before it.
    for (const o of R.map.solid || []) {
      const h = o.what === 'banner' ? o.h / 2 : o.h * 0.8;
      if (o.what === 'hall') continue;
      x.fillStyle = o.what === 'banner' ? '#7a2a24' : '#5a4030';
      x.strokeStyle = '#1e1915';
      x.lineWidth = 3;
      x.beginPath();
      if (o.what === 'drum') x.arc(o.x, o.y, o.w / 2, 0, 7);
      else x.rect(o.x - o.w / 2, o.y - h / 2, o.w, h);
      x.fill();
      x.stroke();
    }
  }
  // Fires in districts still held by goblins.
  // Underground, wall torches stay lit.
  R.map.fires.forEach(f => {
    if ((!dun && R.map.camps[f.camp].freed) || !vis(f.x, f.y, 40)) return;
    const fl = Math.sin(R.t * 9 + f.p) * 0.5 + 0.5;
    if (dun) {
      x.fillStyle = '#4a3a2a';
      x.fillRect(f.x - 2, f.y, 4, 14);
    }
    const g = x.createRadialGradient(f.x, f.y, 2, f.x, f.y, dun ? 70 : 34);
    g.addColorStop(0, 'rgba(255,190,80,.55)');
    g.addColorStop(1, 'rgba(255,90,20,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(f.x, f.y, dun ? 70 : 34, 0, 7);
    x.fill();
    x.fillStyle = '#ff7b22';
    x.beginPath();
    x.ellipse(f.x, f.y, 6 + fl * 3, 9 + fl * 4, 0, 0, 7);
    x.fill();
    x.fillStyle = '#ffd35a';
    x.beginPath();
    x.ellipse(f.x, f.y + 2, 3 + fl * 2, 5 + fl * 2, 0, 0, 7);
    x.fill();
  });
  // Liberated plazas: a raised banner and cheering townsfolk.
  R.map.camps.forEach(k => {
    if (R.mist || !town || !vis(k.x, k.y, 120) || !delveSeen(k)) return;
    districtBanner(x, k, k.x + 52, k.y - 10, 1);
    if (!k.freed) return;
    for (let i = 0; i < 4; i++) {
      const vx = k.x - 60 + i * 18,
        vy = k.y + 60 - Math.abs(Math.sin(R.t * 5 + i)) * (k.cheer > 0 ? 6 : 1.5);
      x.fillStyle = ['#c98f5e', '#8c5a3c', '#e0b48a', '#a8724e'][i];
      x.beginPath();
      x.arc(vx, vy, 5, 0, 7);
      x.fill();
      x.fillStyle = ['#7a9cc6', '#c6a47a', '#8fbf7a', '#c67a8f'][i];
      x.fillRect(vx - 4, vy + 4, 8, 9);
    }
  });
}
