// What battles are drawn with, out of today's game (bake.js calls this): the shapes of its beasts, the skins
// of its monsters, the small pictures beside a health bar, and how each monster looks (battle/looks.json).
// The numbers of the rules in looks.json are only for scenes/battle/ to draw by, until rules/ has the tables.
const fs = require('fs'),
  path = require('path');
module.exports = async (lib, to) => {
  const page = await lib.open({ viewport: { width: 640, height: 360 }, touch: true, seed: 5 });
  await lib.newGame(page, 1);
  await lib.inStreets(page);
  const got = await page.evaluate(async () => {
    const b64 = a => {
        const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
        let s = '';
        for (let i = 0; i < b.length; i += 4096)
          s += String.fromCharCode(...b.subarray(i, i + 4096));
        return btoa(s);
      },
      beasts = {},
      shapes = new Map(),
      kinds = {},
      families = {};
    const beast = (look, col, boss) => {
      const g = d3Beast(look, col, boss),
        geo = g.geometry;
      if (shapes.has(geo)) return shapes.get(geo);
      const at = geo.attributes,
        n = at.position.count,
        name = 'beast' + shapes.size,
        dabs = d3Paint().image.data,
        colors = new Float32Array(n * 3),
        c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const k = 4 * (Math.floor(at.uv.getX(i) * 32) + 32 * Math.floor(at.uv.getY(i) * 32));
        c.setRGB(dabs[k] / 255, dabs[k + 1] / 255, dabs[k + 2] / 255, THREE.SRGBColorSpace);
        colors.set([c.r, c.g, c.b], i * 3);
      }
      beasts[name] = {
        spots: b64(new Float32Array(at.position.array)),
        faces: b64(new Float32Array(at.normal.array)),
        colors: b64(colors),
        bones: b64(Int32Array.from(at.skinIndex.array)),
        weights: b64(Float32Array.from({ length: n * 4 }, (_, i) => at.skinWeight.array[i])),
        index: b64(Int32Array.from(geo.index ? geo.index.array : Array(n).keys())),
        joints: geo.userData.joints,
        wide: geo.userData.wide,
        glow: g.userData.beast.glow?.toArray() || null,
        horned: g.userData.beast.horned,
        size: look.size ?? 1,
      };
      shapes.set(geo, name);
      return name;
    };
    const parents = BONES.map(b => b.on ?? -1);
    for (const f in FAMILY) {
      const { look, col, fx } = FAMILY[f],
        all = { look: { ...look }, col, fx };
      if (look.wolf)
        for (const boss of [false, true])
          all[boss ? 'chief' : 'shape'] = beast(look.beast || {}, undefined, boss);
      families[f] = all;
      for (const k of [...FAMILY[f].roster.map(r => r[0]), FAMILY[f].boss].filter(
        k => MONSTER[k],
      )) {
        const m = MONSTER[k],
          own = { ...look, ...(m.look || {}) };
        kinds[k] = { look: own, col: m.col, fx: m.fx, trick: m.trick };
        if (own.wolf)
          for (const boss of [false, true])
            kinds[k][boss ? 'chief' : 'shape'] = beast(own.beast || {}, m.col, boss);
      }
    }
    for (const k in MONSTER)
      if (!kinds[k]) {
        const m = MONSTER[k];
        kinds[k] = { look: m.look || {}, col: m.col, fx: m.fx, trick: m.trick };
        if (m.look?.wolf || m.look?.beast)
          for (const boss of [false, true])
            kinds[k][boss ? 'chief' : 'shape'] = beast(m.look.beast || {}, m.col, boss);
      }
    // A monster's skin, as large as the game draws it.
    const image = src =>
        new Promise((yes, no) =>
          Object.assign(new Image(), {
            onload() {
              yes(this);
            },
            onerror: no,
            src,
          }),
        ),
      png = async (src, size, draw) => {
        const cv = document.createElement('canvas'),
          x = cv.getContext('2d');
        cv.width = cv.height = size;
        draw?.(x);
        const at = draw ? 8 : 0;
        x.drawImage(await image(src), at, at, size - 2 * at, size - 2 * at);
        return cv.toDataURL().split(',')[1];
      },
      pictures = {};
    for (const k in A3D.skins) pictures['skin-' + k] = await png(A3D.skins[k], 256);
    const helps = ['Vigor', 'Fury', 'Haste', 'Ward', 'Focus', 'Edge', 'Pierce', BANNER];
    for (const k in SUPPORT)
      pictures['dot-' + k.toLowerCase().replace(' ', '-')] = await png(
        skillSrc('s:' + k),
        48,
        x => {
          const foe = !helps.includes(k);
          x.fillStyle = foe ? '#24123a' : '#2b2008';
          x.strokeStyle = foe ? '#c79bff' : '#ffd34d';
          x.lineWidth = 4;
          x.beginPath();
          x.arc(24, 24, 21, 0, Math.PI * 2);
          x.fill();
          x.stroke();
        },
      );
    return {
      pictures,
      beasts: { parents, all: beasts },
      looks: {
        kinds,
        families,
        circle: RAID.circle,
        fuse: RAID.fuse,
        trick: TRICK,
        snare: SUPPORT.Snare,
        bleeds: Object.keys(DPS_SKILLS),
      },
    };
  });
  await page.context().close();
  fs.mkdirSync(to, { recursive: true });
  for (const k in got.pictures)
    fs.writeFileSync(path.join(to, k + '.png'), Buffer.from(got.pictures[k], 'base64'));
  fs.writeFileSync(path.join(to, 'beasts.json'), JSON.stringify(got.beasts));
  fs.writeFileSync(path.join(to, 'looks.json'), JSON.stringify(got.looks));
};
