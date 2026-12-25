// The Stay close button (the rules are in js/gather.js), and its key: G. A switch: a tick and gold
// while it is on. It shows while something is awake; the Rest button, which stands in the same place, only while nothing is.
import { t } from './text.js';
import { byId } from './dom.js';
import { R } from './raid.js';
import { raidHide, raidSay } from './raidcontrol.js';
import { canGather, gathering, raidGather } from './gather.js';
import { keyScene } from './keys.js';

export function gatherHud() {
  const b = byId('rgather'),
    on = gathering();
  raidHide(b, !canGather());
  if (b.hidden) return;
  b.onclick ||= gatherNow;
  raidSay(b, t(on ? 'raid.gather.on' : 'raid.gather'));
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
}
function gatherNow() {
  if (!R || !byId('raid').checkVisibility()) return;
  raidGather();
  gatherHud();
}
document.addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'g' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (keyScene() !== 'raid' || !byId('settings').hidden) return;
  if (e.target instanceof Element && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  e.preventDefault();
  gatherNow();
});
/** The circle everyone keeps to, on the ground while they stay close. @param {CanvasRenderingContext2D} x */
export function gatherMark(x) {
  if (!gathering() || !R.lead || R.lead.dead) return;
  x.strokeStyle = 'rgba(255,224,138,.55)';
  x.lineWidth = 2.5;
  x.setLineDash([9, 7]);
  x.beginPath();
  x.arc(R.lead.x, R.lead.y, 44, 0, Math.PI * 2);
  x.stroke();
  x.setLineDash([]);
}
