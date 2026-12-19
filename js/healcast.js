// Healing effects shared by the map and the 3D battle. The release is visual only.
// Only a completed spell sends this signal, never a periodic tick or an interrupted prayer.
import { on } from './hooks.js';
import { R } from './raid.js';
import { tfxOn } from './townfx.js';

const releases = new WeakMap();
on('fx', (kind, u, target) => {
  if (kind !== 'restore' || !R || R.auto || !tfxOn()) return;
  releases.set(u, { at: R.t, target, cast: u.cast });
});

// Use the simulation clock so that the gesture pauses and speeds up with the fight.
export function healPose(u) {
  if (u.dead || u.beh !== 'healer' || R.auto || !tfxOn()) return null;
  const cast = u.cast;
  if (cast) {
    const age = cast.full - cast.left;
    return {
      target: cast.tgt,
      id: cast,
      duration: cast.full,
      lift: Math.sin((Math.min(1, age / 0.36) * Math.PI) / 2),
    };
  }
  const last = releases.get(u);
  if (!last) return null;
  const age = R.t - last.at;
  if (age >= 0.55) {
    releases.delete(u);
    return null;
  }
  return {
    target: last.target,
    id: last.cast || last,
    duration: last.cast?.full || 0.55,
    lift: last.cast ? Math.cos(((age / 0.55) * Math.PI) / 2) : Math.sin((age / 0.55) * Math.PI),
  };
}

// A fine track fills as the prayer is spoken, outside the gold selection marker.
export function drawCastRing(x, u) {
  x.save();
  x.translate(u.x, u.y);
  x.lineWidth = 2;
  x.strokeStyle = 'rgba(94,242,176,.36)';
  x.beginPath();
  x.arc(0, 0, 25, 0, Math.PI * 2);
  x.stroke();
  const a = -Math.PI / 2,
    end = a + Math.PI * 2 * (1 - u.cast.left / u.cast.full);
  x.beginPath();
  x.arc(0, 0, 25, a, end);
  x.strokeStyle = '#aeffcc';
  x.stroke();
  if (tfxOn()) {
    x.translate(25 * Math.cos(end), 25 * Math.sin(end));
    x.rotate(end + Math.PI / 4);
    x.fillStyle = '#ffe69d';
    x.fillRect(-2.5, -2.5, 5, 5);
  }
  x.restore();
}

// A green bloom with an ivory cross and rising gold flecks. A still mark remains
// legible beside the character when motion is disabled.
export function drawHeal(x, px, py, left) {
  const moving = tfxOn(),
    progress = moving ? 1 - left / 0.6 : 0;
  x.save();
  x.translate(px, py);
  if (moving) {
    x.globalAlpha *= Math.min(1, left / 0.24);
    const r = 20 + 12 * progress,
      bloom = x.createRadialGradient(0, 0, 0, 0, 0, r);
    bloom.addColorStop(0, 'rgba(168,255,204,.47)');
    bloom.addColorStop(0.55, 'rgba(65,245,164,.26)');
    bloom.addColorStop(1, 'rgba(65,245,164,0)');
    x.fillStyle = bloom;
    x.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4 + progress;
      x.save();
      x.translate(Math.cos(a) * r * 0.72, Math.sin(a) * 9 - progress * 20);
      x.rotate(Math.PI / 4);
      x.fillStyle = i % 2 ? '#fff2a6' : '#a8ffdb';
      x.fillRect(-1.5, -1.5, 3, 3);
      x.restore();
    }
  }
  x.translate(13, -4 - progress * 17);
  x.fillStyle = '#116546';
  x.fillRect(-7, -3, 14, 6);
  x.fillRect(-3, -7, 6, 14);
  x.fillStyle = '#dcffe1';
  x.fillRect(-6, -2, 12, 4);
  x.fillRect(-2, -6, 4, 12);
  x.restore();
}
