// Small touches the views share: whether things may move, the dark edge of a battle's picture,
// and rain and snow over the town. Purely visual.
import { wxNow } from './weather.js';
import { SET } from './settings.js';

const STILL = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether pictures may move (Animations in Settings, or the phone asking for less motion). */
export const tfxOn = () => SET.anim !== false && !STILL.matches;
// A soft darkening at the screen's edges.
export function tfxVignette(g, x0, y0, vw, vh) {
  const cx = x0 + vw / 2,
    cy = y0 + vh / 2,
    r = Math.hypot(vw, vh) / 2,
    gr = g.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  gr.addColorStop(0, 'rgba(20,14,30,0)');
  gr.addColorStop(1, 'rgba(20,14,30,.35)');
  g.fillStyle = gr;
  g.fillRect(x0, y0, vw, vh);
}
/** Rain or snow falling over a W x H view, t seconds in. */
export function tfxRain(g, W, H, t) {
  const k = wxNow().k,
    snow = k === 'snow';
  if (!tfxOn() || !['rain', 'storm', 'snow'].includes(k)) return;
  g.strokeStyle = 'rgba(200,215,255,.45)';
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < (k === 'storm' ? 160 : 100); i++) {
    const x = (i * 97.3 + t * (snow ? 20 : 80)) % W,
      y = (i * 53.7 + t * (snow ? 50 : 600)) % H;
    if (snow) {
      g.moveTo(x + 1.6, y);
      g.arc(x, y, 1.6, 0, 7);
    } else {
      g.moveTo(x, y);
      g.lineTo(x - 4, y + 14);
    }
  }
  snow ? g.fill() : g.stroke();
}
