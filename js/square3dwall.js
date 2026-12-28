// Stonebridge's inner curtain. Each stretch can fade on its own when the camera is outside.
// One shared painting for the coursed stone, the doors, and the watch's colours.
import { roadGate } from './road.js';
import { curtain, at, inward } from './stonebridge.js';
import { heightAt } from './stonebridgeground.js';
import { t3DrawnTex } from './town3dkit.js';
import { standsStill } from './shade3d.js';
import { registerPlace } from './square3dsight.js';

function masonry() {
  return t3DrawnTex(512, 512, g => {
    let seed = 37;
    const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const rect = (c, x, y, w, h) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    rect('#38383a', 0, 0, 512, 512);
    for (let j = 0; j < 8; j++) {
      const y = j * 32;
      for (let x = -Math.floor(roll() * 50); x < 512;) {
        const w = 40 + Math.floor(roll() * 36);
        rect(
          ['#938c7f', '#87847f', '#797878', '#706f70', '#9b9489', '#838283'][
            Math.floor(roll() * 6)
          ],
          x,
          y,
          w - 2,
          30,
        );
        rect('#f5ead546', x + 2, y + 1, w - 6, 2);
        rect('#201c2145', x, y + 26, w - 2, 4);
        rect('#201c2133', x + w - 6, y + 1, 4, 28);
        for (let k = 0; k < 19; k++)
          rect(
            roll() < 0.5 ? '#e6ddcb21' : '#211d2421',
            x + roll() * w,
            y + roll() * 28,
            2 + roll() * 6,
            2,
          );
        x += w;
      }
    }
    // Mortar continues behind the arch. Dark runs gather beneath the parapet.
    for (let k = 0; k < 150; k++) {
      const u = roll() * 512;
      rect('#312b2324', u, 0, 1 + roll() * 8, 14 + roll() * 76);
      rect('#2b321c26', u, 256 - roll() * 49, 1 + roll() * 5, 32);
    }
    g.drawImage(g.canvas, 128, 0, 256, 256, 0, 256, 256, 256);
    // Double oak door and a dressed round arch.
    g.save();
    g.beginPath();
    g.arc(128, 381, 105, Math.PI, Math.PI * 2);
    g.lineTo(233, 512);
    g.lineTo(23, 512);
    g.closePath();
    g.fillStyle = '#241914';
    g.fill();
    g.clip();
    for (let i = 0; i < 12; i++) {
      const x = 27 + 17 * i;
      rect(i % 3 ? '#75452a' : '#663720', x, 265, 15, 248);
      rect('#ac7042', x, 265, 2, 248);
      for (let k = 0; k < 13; k++) rect('#291c193f', x + roll() * 14, 310 + roll() * 190, 1, 30);
    }
    for (const y of [366, 423, 485]) {
      for (const x of [22, 132]) {
        rect('#241f20', x, y, 102, 12);
        rect('#827263', x, y, 102, 2);
        for (let i = 0; i < 4; i++) rect('#d2a259', x + 9 + 26 * i, y + 4, 4, 4);
      }
    }
    rect('#281b14', 125, 270, 6, 250);
    g.restore();
    for (let i = 0; i < 15; i++) {
      g.beginPath();
      g.arc(
        128,
        381,
        114,
        Math.PI + (i * Math.PI) / 15 + 0.009,
        Math.PI + ((i + 1) * Math.PI) / 15 - 0.009,
      );
      g.lineWidth = i === 7 ? 28 : 19;
      g.strokeStyle = i === 7 ? '#d8b576' : i % 2 ? '#ab9c86' : '#c1b19b';
      g.stroke();
    }
    for (let j = 0; j < 5; j++)
      for (const x of [5, 233]) rect(j % 2 ? '#a59682' : '#c5b69e', x, 382 + j * 26, 18, 24);
    // Heraldry can be tinted by district. The other half of this strip gives flat colours.
    rect('#ffffff', 384, 256, 128, 256);
    // Dressed sandstone for the flagstones and merlon caps.
    rect('#dfdad0', 388, 260, 120, 78);
    for (let i = 0; i < 460; i++)
      rect(
        i % 3 ? '#74664925' : '#fff6ec98',
        388 + roll() * 111,
        260 + roll() * 74,
        1 + roll() * 7,
        1 + roll() * 2,
      );
    rect('#938c85', 388, 330, 120, 6);
    rect('#f7f6e9', 388, 260, 120, 4);
    rect('#aeada8', 256, 256, 128, 256);
    for (const x of [265, 372]) rect('#fff3c5', x, 260, 3, 252);
    g.fillStyle = '#fff5c6';
    g.beginPath();
    g.moveTo(320, 297);
    g.lineTo(358, 388);
    g.lineTo(320, 455);
    g.lineTo(282, 388);
    g.fill();
    rect('#767570', 293, 374, 54, 18);
    rect('#767570', 316, 348, 8, 59);
  });
}

export function castleWall(scene, radius) {
  const ramparts = new THREE.Group();
  ramparts.name = 'ramparts';
  scene.add(ramparts);
  const paint = new THREE.MeshLambertMaterial({ map: masonry(), vertexColors: true });
  // Leave a clear body width at the walking limit, including at the foot of a tower.

  function section({ deg, span, gate, watch, index, landmark }) {
    const half = (span * Math.PI) / 360;
    const r = (radius - 0.14) * Math.cos(half),
      width = 2 * (radius + 1.7) * Math.sin(half) + 0.06;
    const [x, z] = at(deg, r);
    const rise = heightAt(x, z);
    const parts = [];
    function add(geo, tint, region = [2, 2, 508, 252]) {
      const [u, v, w, h] = region,
        uv = geo.attributes.uv,
        rgb = [],
        c = new THREE.Color(tint);
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, (u + w * uv.getX(i)) / 512, 1 - (v + h * (1 - uv.getY(i))) / 512);
        rgb.push(c.r, c.g, c.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      parts.push(geo);
    }
    const plain = [440, 350, 1, 1];
    const box = (w, h, d, cx, cy, cz, tint, turn = 0, region = plain) =>
      add(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(cx, cy, cz), tint, region);
    const cap = [389, 261, 118, 75],
      coping = 0xbab1a4,
      slate = 0x635f5b;
    const top = gate ? 4.85 : 3.98;
    const low = -0.55 - rise;
    const open = gate && roadGate(deg);
    if (open) {
      const side = (width - 3.4) / 2;
      for (const sign of [-1, 1])
        box(
          side,
          top - low,
          1.62,
          sign * (1.7 + side / 2),
          (top + low) / 2,
          -0.81,
          0xffffff,
          0,
          [2, 2, 508, 252],
        );
      box(3.4, top - 3.5, 1.62, 0, (top + 3.5) / 2, -0.81, 0xffffff, 0, [2, 2, 508, 252]);
    } else {
      box(width, top - low, 1.62, 0, (top + low) / 2, -0.81, 0xffffff, 0, [2, 2, 508, 252]);
      box(width, 0.4, 1.91, 0, 0.19, -0.81, slate);
    }
    box(width, 0.25, 1.94, 0, top - 0.55, -0.81, slate);
    box(width, 0.18, 2, 0, top, -0.81, coping, 0, cap);
    const count = Math.round(width / 1.48);
    for (let i = 0; i < count; i++) {
      const dx = width * ((i + 0.5) / count - 0.5);
      box(0.84, 0.72, 1.76, dx, top + 0.4, -0.81, 0xfaf5ee, 0, [23, 33, 64, 61]);
      box(0.92, 0.11, 1.86, dx, top + 0.79, -0.81, coping, 0, cap);
    }
    function tower(cx, h) {
      const drum = (y, t, r, tint, region = plain) =>
        add(
          new THREE.CylinderGeometry(r, r, t, 12).rotateY(Math.PI / 12).translate(cx, y, -1.38),
          tint,
          region,
        );
      drum((h + low) / 2, h - low, 1.63, 0xffffff, [2, 2, 508, 252]);
      drum(0.32, 0.64, 1.79, slate);
      drum(0.67, 0.14, 1.82, coping);
      drum(h - 1.07, 0.19, 1.72, slate);
      drum(h - 0.63, 0.72, 1.83, 0xf2ede6, [2, 34, 508, 33]);
      drum(h - 0.23, 0.17, 1.88, coping);
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6,
          dx = cx + Math.sin(a) * 1.5,
          dz = -1.38 + Math.cos(a) * 1.5;
        box(0.52, 0.8, 0.57, dx, h + 0.19, dz, 0xf2eee5, a, [2, 1, 48, 63]);
        box(0.58, 0.13, 0.65, dx, h + 0.64, dz, coping, a, cap);
        if (k % 2 === 0)
          box(
            0.13,
            0.83,
            0.07,
            cx + Math.sin(a) * 1.58,
            h - 1.94,
            -1.38 + Math.cos(a) * 1.58,
            0x211f22,
            a,
          );
      }
      box(1.1, 0.09, 0.14, cx, 3.43, 0.3, 0x4c3320);
      box(
        0.79,
        1.87,
        0.045,
        cx,
        2.43,
        0.31,
        [0x9c2930, 0x1e6470, 0x475a91][index % 3],
        0,
        [258, 258, 124, 252],
      );
      box(0.7, 0.07, 0.05, cx, 1.62, 0.34, 0xe0aa59);
      box(0.32, 0.32, 0.07, cx, 2.41, 0.35, 0xe6b96b);
    }
    // Tall silhouettes help you find the right road when only the roofs are visible.
    // Keep each landmark in its gate's mesh so it fades with that stretch of wall.
    function crown() {
      const cx = landmark === 'hoist' ? 3.45 : -3.45,
        oak = 0x543222,
        iron = 0x383135,
        bronze = 0xd2974c;
      function drum(top, bottom, h, y, tint) {
        add(new THREE.CylinderGeometry(top, bottom, h, 10).translate(cx, y, -1.38), tint, plain);
      }
      if (landmark === 'belfry') {
        for (const d of [-0.8, 0.8])
          for (const f of [-0.8, 0.8]) box(0.2, 2.2, 0.2, cx + d, 7.47, -1.38 + f, oak);
        box(2.28, 0.28, 2.28, cx, 8.52, -1.38, oak);
        drum(0.34, 0.62, 0.9, 7.95, bronze);
        drum(0.59, 0.73, 0.15, 7.48, bronze);
        drum(0.13, 0.13, 0.32, 7.3, iron);
        drum(0.92, 1.99, 0.6, 8.93, 0x356359);
        drum(0.07, 1.06, 2.33, 10.32, 0x407565);
        drum(0.015, 0.15, 0.92, 11.68, bronze);
      } else if (landmark === 'mill') {
        drum(1.47, 1.52, 1.56, 7.22, 0xb29672);
        drum(0.08, 1.9, 1.68, 8.82, 0x85402e);
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 + 0.48;
          const blade = (w, h, d, x, y, z, c) =>
            add(
              new THREE.BoxGeometry(w, h, d).translate(x, y, z).rotateZ(a).translate(cx, 7.35, 0),
              c,
              plain,
            );
          blade(0.13, 3.2, 0.15, 0, 1.55, 0.38, oak);
          blade(0.49, 2.19, 0.06, 0.29, 1.98, 0.36, 0xc7a771);
          for (let j = 0; j < 5; j++) blade(0.66, 0.06, 0.13, 0.27, 0.93 + j * 0.53, 0.42, oak);
        }
        add(
          new THREE.CylinderGeometry(0.24, 0.3, 0.33, 8)
            .rotateX(Math.PI / 2)
            .translate(cx, 7.35, 0.48),
          iron,
          plain,
        );
      } else if (landmark === 'hoist') {
        box(0.32, 2.4, 0.32, cx, 7.45, -1.32, oak);
        box(0.3, 0.32, 4.62, cx, 8.47, -0.08, oak);
        add(
          new THREE.BoxGeometry(0.2, 0.22, 3.32).rotateX(-0.55).translate(cx, 7.46, 0.24),
          oak,
          plain,
        );
        for (const dz of [-1.34, 2.09]) box(0.34, 0.39, 0.22, cx, 8.48, dz, iron);
        box(0.067, 2.62, 0.067, cx, 7.15, 2.1, oak);
        box(0.94, 0.86, 0.94, cx, 5.51, 2.1, 0xa2794e);
        for (const dx of [-0.31, 0.31]) box(0.08, 0.96, 1, cx + dx, 5.51, 2.1, iron);
      }
    }
    if (gate) {
      if (landmark) crown();
      if (!open) {
        box(4.13, 4.23, 0.27, 0, 2.075, 0.045, 0xffffff, 0, [2, 258, 252, 252]);
        box(3.35, 0.21, 0.14, 0, 1.38, 0.24, 0x483127);
        for (const dx of [-1.48, 0, 1.48])
          box(0.23, 0.38, 0.17, dx, 1.38, 0.29, dx ? 0x393838 : 0xd49f46);
      }
      // Project the alternating wedge stones and the gilded keystone above the doors.
      for (let i = 0; i < 15; i++) {
        const a = ((i - 7) * Math.PI) / 15;
        add(
          new THREE.BoxGeometry(0.36, i === 7 ? 0.5 : 0.32, 0.2)
            .rotateZ(-a)
            .translate(Math.sin(a) * 1.86, 2.12 + Math.cos(a) * 1.86, 0.19),
          i === 7 ? 0xecc07d : i % 2 ? 0xb6a693 : 0xd4c3aa,
          cap,
        );
      }
      for (const sign of [-1, 1]) {
        tower(sign * 3.45, 6.45);
        const post = sign * 1.87;
        // A pair of iron lanterns. Their light comes from the shared street lamps.
        box(0.34, 0.14, 0.36, post, 2.77, 0.33, 0x352c24);
        box(0.22, 0.4, 0.24, post, 2.52, 0.36, 0xffcf73);
        box(0.3, 0.1, 0.33, post, 2.29, 0.36, 0x352c24);
        for (const d of [-0.1, 0.1]) box(0.025, 0.4, 0.25, post + d, 2.52, 0.37, 0x352c24);
      }
    } else if (watch) tower(0, 5.7);
    else {
      box(0.57, top - 0.45, 0.54, 0, (top - 0.45) / 2, 0.03, 0xe3dad0, 0, [60, 2, 47, 250]);
      box(0.7, 0.18, 0.65, 0, top - 0.75, 0.04, coping, 0, cap);
    }
    const mesh = new THREE.Mesh(THREE.mergeGeometries(parts), paint);
    mesh.position.set(x, rise, z);
    mesh.rotation.y = inward(deg);
    mesh.name = gate ? 'castle-gate' : 'castle-wall';
    mesh.userData.fadeOpacity = 0.055;
    mesh.castShadow = true;
    standsStill(mesh);
    mesh.receiveShadow = true;
    ramparts.add(mesh);
    registerPlace(mesh, mesh.name, true);
  }
  for (const stretch of curtain()) section(stretch);
  return ramparts;
}
