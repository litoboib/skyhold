// What is drawn round a champion in a battle: the marks on the ground about them (shared by the flat
// map, js/raiddraw.js, and the 3D battle, js/delve3dframe.js) and the camp they sleep at in the Mist.
import { drawCastRing } from './healcast.js';
import { R, rdist } from './raid.js';

// The marks on the ground around champion u: retreating, selected, their order, a shield, and
// whether a previewed heal reaches them (returned). Shared by the 2D and 3D views.
export function raidUnitMarks(x, u, hv) {
  if (u.cast) drawCastRing(x, u);
  if (u.state === 'retreat') {
    x.strokeStyle = 'rgba(125,255,168,.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(u.x, u.y, 17, 0, 7);
    x.stroke();
  }
  if (R.sel === u) {
    x.strokeStyle = '#ffd34d';
    x.lineWidth = 2.5;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.arc(u.x, u.y, 20, R.t * 2, R.t * 2 + 7);
    x.stroke();
    x.setLineDash([]);
  }
  // Before a town's defense starts: where they will go. (In the fight that is not marked.)
  if (R.brief && u.order?.k === 'move') {
    x.strokeStyle = '#ffd34d';
    x.lineWidth = 2;
    x.setLineDash([5, 4]);
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.lineTo(u.order.x, u.order.y);
    x.stroke();
    x.beginPath();
    x.arc(u.order.x, u.order.y, 12, 0, 7);
    x.stroke();
    x.setLineDash([]);
  }
  // An attack order: a dashed line to the monster. (Where they walk is not marked.)
  if (u.order && u.order.k === 'attack') {
    const g = u.order.g;
    x.strokeStyle = 'rgba(255,110,90,.7)';
    x.lineWidth = 1.5;
    x.setLineDash([4, 5]);
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.lineTo(g.x, g.y);
    x.stroke();
    x.setLineDash([]);
  }
  // A Shield Bubble: a faint blue bubble round them while it lasts (flickering out at the end).
  if (u.bubT > 0) {
    const a = u.bubT < 1 ? 0.5 + 0.5 * Math.sin(R.t * 20) : 1;
    x.fillStyle = `rgba(143,216,255,${0.16 * a})`;
    x.strokeStyle = `rgba(190,235,255,${0.55 * a})`;
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(u.x, u.y, 21, 0, 7);
    x.fill();
    x.stroke();
  }
  if (u.sh > 0) {
    x.strokeStyle = 'rgba(159,196,255,.8)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(u.x, u.y, 16, 0, 7);
    x.stroke();
  }
  // While a heal is previewed: allies it can reach glow, the rest fade.
  const reach = hv && R.pv && rdist(u, R.pv.u) < hv.r;
  if (reach) {
    x.strokeStyle = 'rgba(125,255,168,.95)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(u.x, u.y, 17, 0, 7);
    x.stroke();
  }
  return reach;
}
export function drawBivouac(x, lead) {
  x.save();
  x.translate(lead.x, lead.y - 58);
  const poly = (color, points) => {
    x.fillStyle = color;
    x.beginPath();
    for (const [a, b] of points) x.lineTo(a, b);
    x.closePath();
    x.fill();
  };
  poly('#294744', [
    [-85, 12],
    [-54, -31],
    [-27, -40],
    [4, 4],
    [-26, 16],
  ]);
  poly('#588c7e', [
    [-54, -31],
    [-27, -40],
    [4, 4],
    [-26, 16],
  ]);
  poly('#1b191e', [
    [-73, 13],
    [-54, -22],
    [-37, 15],
  ]);
  x.strokeStyle = '#e2b370';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(-85, 12);
  x.lineTo(-54, -31);
  x.lineTo(-26, 16);
  x.stroke();
  x.translate(26, 0);
  const glow = x.createRadialGradient(0, 0, 0, 0, 0, 49);
  glow.addColorStop(0, 'rgba(255,148,47,.8)');
  glow.addColorStop(1, 'rgba(252,90,20,0)');
  x.fillStyle = glow;
  x.fillRect(-49, -49, 98, 98);
  for (let i = 0; i < 9; i++) {
    x.fillStyle = i % 2 ? '#766857' : '#968470';
    x.beginPath();
    x.arc(16 * Math.cos(i * 0.7), 10 * Math.sin(i * 0.7), 4, 0, 7);
    x.fill();
  }
  for (const i of [-1, 1, 0]) {
    const h = 22 + Math.sin(R.t * 16 + i * 4) * 4;
    poly(i ? '#ff771c' : '#ffdf63', [
      [i * 6 - 6, 4],
      [i * 8 + Math.cos(R.t * 8) * 3, -h],
      [i * 6 + 6, 4],
    ]);
    const age = (R.t + 1 + i / 3) % 1;
    x.fillStyle = '#ffc65b';
    x.fillRect(i * 6 + age * 7, -24 - age * 17, 2, 2);
  }
  x.restore();
}
