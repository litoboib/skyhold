// Draws the small pictures of the skill effects (godot/scenes/effects/art/): white on nothing, for the table
// (effects.json) gives them their colour. All drawn by the sums below, so they are the project's own.
//   node tools/godot-check/scenes/effectart.js
const fs = require('fs'),
  path = require('path'),
  { chromium } = require('playwright'),
  to = path.join(__dirname, '../../../godot/scenes/effects/art');

function draw() {
  const out = {},
    unit = v => Math.max(0, Math.min(1, v)),
    soft = (a, b, v) => {
      const t = unit((v - a) / (b - a));
      return t * t * (3 - 2 * t);
    };
  // Smooth cloudiness that joins up, the same on every run.
  const dice = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const cloud = (x, y) => {
    let sum = 0,
      k = 0.5;
    for (let i = 0; i < 4; i++, x *= 2.1, y *= 2.1, k /= 2) {
      const a = Math.floor(x),
        b = Math.floor(y),
        u = soft(0, 1, x - a),
        v = soft(0, 1, y - b);
      sum +=
        k *
        ((dice(a, b) * (1 - u) + dice(a + 1, b) * u) * (1 - v) +
          (dice(a, b + 1) * (1 - u) + dice(a + 1, b + 1) * u) * v);
    }
    return sum;
  };
  // how(x, y): from -1 to 1 across and down; gives how strong, and how white (else grey), each dot is.
  const pic = (name, w, h, how) => {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d'),
      im = c.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const [a, l = 1] = [].concat(how(((i + 0.5) / w) * 2 - 1, ((j + 0.5) / h) * 2 - 1)),
          n = (j * w + i) * 4;
        im.data[n] = im.data[n + 1] = im.data[n + 2] = 255 * unit(l);
        im.data[n + 3] = 255 * unit(a);
      }
    c.putImageData(im, 0, 0);
    out[name] = cv.toDataURL();
  };
  const far = Math.hypot;
  pic('glow', 64, 64, (x, y) => (1 - soft(0, 1, far(x, y))) ** 1.6);
  pic('spark', 64, 64, (x, y) => {
    const d = far(x, y),
      arm = Math.exp(-Math.abs(y) * 26) + Math.exp(-Math.abs(x) * 26);
    return arm * (1 - soft(0.1, 1, d)) + Math.exp(-d * 9);
  });
  // A grain of light with a tail: its head to the right.
  pic('streak', 128, 32, (x, y) => {
    const k = unit((x + 1) / 1.75),
      wide = 0.75 * k ** 1.5 * (x > 0.75 ? Math.sqrt(unit(1 - ((x - 0.75) / 0.25) ** 2)) : 1);
    return wide > 0.01 ? k * (1 - soft(0, 1, Math.abs(y) / wide)) : 0;
  });
  pic('ring', 128, 128, (x, y) => {
    const d = far(x, y);
    return Math.exp(-(((d - 0.84) / 0.045) ** 2)) + 0.35 * soft(0.3, 0.84, d) * (d < 0.84 ? 1 : 0);
  });
  // What a blade leaves in the air: a crescent, its middle to the right, thin at both ends, bright at the rim.
  pic('crescent', 256, 256, (x, y) => {
    const d = far(x, y),
      a = Math.abs(Math.atan2(y, x)) / 1.25;
    if (a >= 1 || d > 0.98) return 0;
    const deep = 0.42 * (1 - a * a),
      k = unit((d - (0.96 - deep)) / Math.max(0.01, deep)),
      lines = 0.75 + 0.5 * (cloud(d * 26, 3) - 0.45);
    return k ** 2.2 * lines * soft(0.98, 0.945, d) * (1 - a ** 4);
  });
  // Four pictures of a lick of fire, one after the other (a sheet of 4 beside each other).
  pic('fire', 256, 64, (x, y) => {
    const n = Math.min(3, Math.floor((x + 1) * 2)),
      u = ((x + 1) * 2 - n) * 2 - 1,
      up = (1 - y) / 2,
      sway = (cloud(up * 3 + n * 5.3, n * 7.1) - 0.47) * 0.9 * up,
      wide = 0.8 * Math.sqrt(unit(up * 4)) * (1 - up) ** 0.6,
      in_ = 1 - Math.abs(u - sway) / Math.max(0.02, wide),
      torn = cloud(u * 3 + n * 9, up * 4 - n * 2.7);
    return [
      soft(0, 0.55, in_ - (0.75 - torn) * up * 0.9) * soft(1, 0.8, up),
      0.55 + 0.45 * soft(0.1, 0.8, in_),
    ];
  });
  pic('smoke', 64, 64, (x, y) => {
    const d = far(x, y),
      c = cloud(x * 2.2 + 9, y * 2.2 + 4);
    return [soft(0.95, 0.15, d + (0.5 - c) * 0.7) * soft(1, 0.7, d) * 0.8, 0.55 + 0.45 * c];
  });
  // Light standing on the ground: strong at the foot, nothing at the top.
  pic('shaft', 32, 128, (x, y) => {
    const up = (1 - y) / 2;
    return (
      Math.exp(-((x / 0.42) ** 2) * 2) *
      (1 - up) ** 1.3 *
      soft(0, 0.16, up) *
      soft(1, 0.8, Math.abs(x))
    );
  });
  // Metalwork of light: two rings with marks between them, as on the game's iron and gold.
  pic('seal', 128, 128, (x, y) => {
    const d = far(x, y),
      a = Math.atan2(y, x),
      turn = ((a / Math.PI) * 6 + 12) % 1,
      line = (r, w) => Math.exp(-(((d - r) / w) ** 2)),
      tick = d > 0.7 && d < 0.84 && Math.abs(turn - 0.5) < 0.1 + (0.84 - d) ? 0.8 : 0,
      eight = Math.abs(Math.cos(a * 4)) ** 24 * soft(0.2, 0.3, d) * soft(0.64, 0.55, d) * 0.7;
    return line(0.9, 0.025) + line(0.65, 0.02) * 0.8 + tick + eight;
  });
  // Burnt ground.
  pic('scorch', 128, 128, (x, y) => {
    const d = far(x, y),
      a = Math.atan2(y, x),
      ray = cloud(Math.cos(a) * 3 + 5, Math.sin(a) * 3 + 5);
    return [
      soft(0.45 + ray * 0.9, 0.1 + ray * 0.4, d) * (0.6 + 0.6 * cloud(x * 5 + 8, y * 5 + 8)),
      1,
    ];
  });
  return out;
}

(async () => {
  const b = await chromium.launch(),
    page = await b.newPage(),
    all = await page.evaluate(draw);
  await b.close();
  for (const name in all) {
    const file = path.join(to, name + '.png');
    fs.writeFileSync(file, Buffer.from(all[name].split(',')[1], 'base64'));
    console.log(name, fs.statSync(file).size);
  }
})();
