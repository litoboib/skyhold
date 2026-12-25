// A contract reveals a destination, never the terrain or enemies around it.
const hues = {
  rescue: '#8effcf',
  hunt: '#ff8866',
  relic: '#d6a1ff',
  defend: '#91d4ff',
  trade: '#ffce73',
};

export function contractTarget(r, mini = false) {
  // What they stand before and ask about (js/finds.js) comes first.
  if (r.mist?.ask) return r.mist.ask;
  const c = r.mist?.contract;
  if (!c || c.done || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return null;
  return mini || r.units.some(u => !u.dead && Math.hypot(u.x - c.x, u.y - c.y) < 370) ? c : null;
}

// A swinging brass signal bell. The mini-map keeps only its diamond frame.
export function contractBeacon(ctx, c, x, y, time, height) {
  const color = hues[c.kind] || '#ffdf90';
  ctx.save();
  ctx.translate(x, y);
  if (height) {
    const pulse = (1 + Math.sin(time * 3)) / 2;
    const beam = ctx.createLinearGradient(0, -height, 0, 0);
    beam.addColorStop(0, color + '24');
    beam.addColorStop(1, color + '99');
    ctx.fillStyle = beam;
    ctx.fillRect(-2, -height, 4, height);
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 + 4 * pulse, 6 + 2 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(0, -height - 3 * pulse);
  }
  const radius = height ? 15 : 6;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(radius, 0);
  ctx.lineTo(0, radius);
  ctx.lineTo(-radius, 0);
  ctx.closePath();
  ctx.fillStyle = '#16141f';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  if (height) {
    ctx.rotate(0.14 * Math.sin(time * 3));
    ctx.beginPath();
    ctx.moveTo(-6, 3);
    ctx.lineTo(-4, 0);
    ctx.bezierCurveTo(-4, -8, 4, -8, 4, 0);
    ctx.lineTo(6, 3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 5.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else ctx.fillRect(-1.5, -1.5, 3, 3);
  ctx.restore();
}
