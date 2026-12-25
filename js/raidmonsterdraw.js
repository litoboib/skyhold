// One monster on the flat map of a battle (js/raiddraw.js), drawn by its kind or its family.
import { famOf, kindOf } from './combat.js';
import { R } from './raid.js';

export function raidShade(hex) {
  const n = parseInt(hex.slice(1), 16),
    f = v => Math.round(v * 0.72);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
// One monster, drawn by kind. c is its body colour.
export function raidMonster(x, g, r, bob, c) {
  // The drawing style: the kind's own, else its family's (see FAMILY in js/monsters.js).
  const m = kindOf(g).draw || famOf(g.family || R.mon).draw,
    y = g.y + bob;
  x.fillStyle = c;
  if (m === 'wolf') {
    // Long body facing its target, pointed ears, tail.
    const a = g.tgt ? Math.atan2(g.tgt.y - g.y, g.tgt.x - g.x) : (g.face ?? Math.PI / 2);
    x.save();
    x.translate(g.x, y);
    x.rotate(a);
    x.beginPath();
    x.ellipse(0, 0, r * 1.4, r * 0.7, 0, 0, 7);
    x.fill();
    x.beginPath();
    x.arc(r * 1.3, 0, r * 0.62, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(r * 1.1, -r * 0.4);
    x.lineTo(r * 1.2, -r * 1.05);
    x.lineTo(r * 1.5, -r * 0.45);
    x.moveTo(r * 1.1, r * 0.4);
    x.lineTo(r * 1.2, r * 1.05);
    x.lineTo(r * 1.5, r * 0.45);
    x.fill();
    x.strokeStyle = c;
    x.lineWidth = r * 0.35;
    x.beginPath();
    x.moveTo(-r * 1.3, 0);
    x.lineTo(-r * 2, Math.sin(g.wob) * r * 0.5);
    x.stroke();
    if (g.k === 'thornhart') {
      x.lineWidth = 2;
      x.strokeStyle = '#ffe493';
      for (const side of [-1, 1]) {
        x.beginPath();
        x.moveTo(r, 0);
        x.lineTo(0.7 * r, side * r);
        x.lineTo(0, side * r * 1.5);
        x.moveTo(0.7 * r, side * r);
        x.lineTo(0.9 * r, side * r * 1.55);
        x.stroke();
      }
    }
    x.fillStyle = '#ffd34d';
    x.fillRect(r * 1.45, -r * 0.3, r * 0.2, r * 0.18);
    x.fillRect(r * 1.45, r * 0.12, r * 0.2, r * 0.18);
    x.restore();
  } else if (m === 'bones') {
    // Skull with dark sockets over a ribcage.
    x.fillRect(g.x - r * 0.55, y + r * 0.35, r * 1.1, r * 0.9);
    x.fillStyle = '#3a342c';
    for (let i = 0; i < 3; i++)
      x.fillRect(g.x - r * 0.45, y + r * 0.5 + i * r * 0.26, r * 0.9, r * 0.09);
    x.fillStyle = c;
    x.beginPath();
    x.arc(g.x, y - r * 0.1, r * 0.8, 0, 7);
    x.fill();
    x.fillStyle = '#1a1612';
    x.beginPath();
    x.arc(g.x - r * 0.3, y - r * 0.15, r * 0.22, 0, 7);
    x.arc(g.x + r * 0.3, y - r * 0.15, r * 0.22, 0, 7);
    x.fill();
    x.fillRect(g.x - r * 0.3, y + r * 0.3, r * 0.6, r * 0.1);
  } else if (m === 'ghost') {
    // Hooded, see-through shape with a ragged hem.
    x.globalAlpha = 0.75;
    x.beginPath();
    x.moveTo(g.x - r, y + r);
    x.quadraticCurveTo(g.x - r * 1.1, y - r * 1.3, g.x, y - r * 1.2);
    x.quadraticCurveTo(g.x + r * 1.1, y - r * 1.3, g.x + r, y + r);
    for (let i = 4; i >= 0; i--)
      x.lineTo(g.x - r + (i * r) / 2, y + r + (i % 2 ? 0 : -r * 0.35) + Math.sin(g.wob + i) * 2);
    x.fill();
    x.globalAlpha = 1;
    x.fillStyle = '#0c0e1c';
    x.beginPath();
    x.ellipse(g.x, y - r * 0.35, r * 0.55, r * 0.45, 0, 0, 7);
    x.fill();
    x.fillStyle = '#8ff0ff';
    x.fillRect(g.x - r * 0.3, y - r * 0.45, r * 0.18, r * 0.14);
    x.fillRect(g.x + r * 0.12, y - r * 0.45, r * 0.18, r * 0.14);
  } else {
    // Goblins and orcs: round head with ears; orcs get tusks.
    const ear = m === 'tusks' ? 1.25 : 1.7;
    x.beginPath();
    x.moveTo(g.x - r * 0.8, y - r * 0.3);
    x.lineTo(g.x - r * ear, y - r * 0.9);
    x.lineTo(g.x - r * 0.5, y - r * 0.9);
    x.moveTo(g.x + r * 0.8, y - r * 0.3);
    x.lineTo(g.x + r * ear, y - r * 0.9);
    x.lineTo(g.x + r * 0.5, y - r * 0.9);
    x.fill();
    x.beginPath();
    x.arc(g.x, y, r, 0, 7);
    x.fill();
    x.fillStyle = m === 'tusks' ? '#ff5a3a' : '#ffdf3a';
    x.fillRect(g.x - r * 0.45, y - r * 0.2, r * 0.25, r * 0.2);
    x.fillRect(g.x + r * 0.2, y - r * 0.2, r * 0.25, r * 0.2);
    if (m === 'tusks') {
      x.fillStyle = '#f1ead8';
      x.beginPath();
      x.moveTo(g.x - r * 0.4, y + r * 0.35);
      x.lineTo(g.x - r * 0.3, y + r * 0.05);
      x.lineTo(g.x - r * 0.2, y + r * 0.35);
      x.moveTo(g.x + r * 0.2, y + r * 0.35);
      x.lineTo(g.x + r * 0.3, y + r * 0.05);
      x.lineTo(g.x + r * 0.4, y + r * 0.35);
      x.fill();
    }
  }
}
