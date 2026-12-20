// Weather: deterministic daily forecast and current conditions.
import { WX, WXS } from './life.js';
import { HR, seasonAt } from './wildgate.js';
import { worldNow } from './clock.js';

function wxRand(k, i) {
  let x = (k * 31 + i * 977) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 15), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
function forecast(d) {
  const k = d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(),
    d0 = new Date(d.getTime()),
    pool = WXS[seasonAt(Math.floor(d0.setHours(0, 0, 0, 0) / HR)).n];
  return Array.from({ length: 6 }, (_, i) => pool[Math.floor(wxRand(k, i) * pool.length)]);
}
export function wxNow() {
  const d = new Date(worldNow()),
    h = d.getHours(),
    f = forecast(d),
    k = f[Math.floor(h / 4)];
  return {
    k,
    w: WX[k],
    h,
    f,
    phase: h >= 20 || h < 5 ? 'night' : h < 7 ? 'dawn' : h >= 18 ? 'dusk' : 'day',
  };
}
export const wxMul = k => {
  const w = wxNow().w;
  return (w.all || 1) * (k === 'farm' ? w.farm || 1 : 1);
};
