// Low-poly fittings built in the local frame of the rig. Each fitting is one
// vertex-coloured mesh, so its trim costs no additional draw calls.
import { lookIndex, lookColor } from './atelier.js';
import { BASES } from './gear.js';
import { GEAR3D, drawnAs } from './gearmodels.js';
import { modelHere } from './wornmodels.js';
export function outfitKey(c) {
  return (
    (c.cls || c.role) +
    '|' +
    ['main', 'off', 'head', 'chest', 'shoulder', 'boots', 'gloves']
      .map(s => {
        const i = c.eq?.[s];
        return i ? [i.b || i.k, i.g, i.saga?.title].join(':') + (modelHere(i) ? ':own' : '') : '';
      })
      .join('|') +
    // (Other necklaces do not show.)
    (GEAR3D[c.eq?.necklace?.b] ? '|' + c.eq.necklace.b + modelHere(c.eq.necklace) : '')
  );
}
export function regalia(o, c, hands) {
  const e = c.eq || {},
    rig = hands.r !== 'hand_r',
    gold = lookColor(c, 'trim') || 0xffcd65,
    steel = 0x8faac2,
    oak = 0x8a4624;
  const role = c.cls || c.role;
  const parts = [];
  function piece(geo, col, x, y, z, rz = 0) {
    geo.rotateZ(rz);
    geo.translate(x, y, z);
    const color = geo.attributes.normal.clone(),
      rgb = new THREE.Color(col);
    for (let i = 0; i < color.count; i++) color.setXYZ(i, rgb.r, rgb.g, rgb.b);
    geo.setAttribute('color', color);
    parts.push(geo);
  }
  function attach(bone, held = false) {
    const b = o.getObjectByName(bone);
    if (!parts.length) return;
    if (b) {
      const geo = THREE.mergeGeometries(parts);
      if (geo) {
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
        m.scale.setScalar(hands.k);
        m.castShadow = true;
        m.userData.held = held;
        if (held) {
          const [rx, ry, rz] = hands.grip || [Math.PI / 2, 0, 0];
          m.rotation.set(rx, ry, rz);
          m.position.y = 0.09 * hands.k;
        }
        b.add(m);
      }
    }
    for (const g of parts) g.dispose();
    parts.length = 0;
  }

  const bar = (w, h, d, col, x, y, z, r = 0) =>
    piece(new THREE.BoxGeometry(w, h, d), col, x, y, z, r);
  const gem = (r, col, x, y, z) => piece(new THREE.SphereGeometry(r, 7, 5), col, x, y, z);
  for (const [item, bone] of [
    [e.main, hands.r],
    [e.off, hands.l],
  ]) {
    if (modelHere(item)) continue; // (js/wornmodels.js puts it on)
    const key = drawnAs(item),
      trim = item?.saga?.title ? gold : steel;
    if (key.includes('bow')) {
      const long = key === 'longbow' ? 0.72 : key.includes('cross') ? 0.35 : 0.55;
      for (const sign of [-1, 1]) {
        bar(0.043, long * 0.62, 0.04, oak, -0.036, sign * long * 0.3, 0, sign * 0.2);
        bar(0.036, long * 0.49, 0.035, gold, -0.15, sign * long * 0.8, 0, sign * 0.72);
      }
      bar(0.008, long * 2, 0.008, steel, -0.23, 0, 0);
      if (role === 'Archer') {
        for (const sign of [-1, 1])
          bar(0.056, 0.12, 0.053, 0x77ba72, -0.067, sign * long * 0.55, 0, sign * 0.46);
      }
      for (const part of parts) part.rotateX(-0.84);
      if (key.includes('cross')) bar(0.65, 0.07, 0.07, oak, -0.06, 0, 0);
    } else if (key.includes('staff') || key === 'wand' || key === 'spear') {
      const h = key === 'wand' ? 0.44 : 0.93;
      bar(0.042, h * 1.5, 0.042, oak, 0, h * 0.2, 0);
      bar(0.075, 0.1, 0.075, gold, 0, h * 0.9, 0);
      if (key === 'spear') piece(new THREE.ConeGeometry(0.065, 0.32, 5), trim, 0, h + 0.1, 0);
      else {
        const focus = role === 'enhancer' ? 0xffc657 : role === 'Necromancer' ? 0x95e3ad : 0x8ef2ff;
        gem(0.1, focus, 0, h + 0.05, 0);
        if (role === 'Necromancer') {
          for (const side of [-1, 1])
            piece(
              new THREE.ConeGeometry(0.055, 0.29, 6),
              0xe0d2ae,
              side * 0.155,
              h + 0.09,
              0,
              -side * 0.36,
            );
        } else if (role === 'Mage' || role === 'enhancer') {
          bar(0.195, 0.195, 0.018, gold, 0, h + 0.05, -0.025, 0.785);
          gem(0.041, focus, 0, h + 0.225, 0);
        }
        piece(new THREE.TorusGeometry(0.132, 0.019, 4, 10), gold, 0, h + 0.05, 0);
      }
    } else if (key === 'knuckles') {
      bar(0.18, 0.07, 0.09, trim, 0, 0.05, 0);
      for (const x of [-0.065, 0, 0.065]) gem(0.035, 0xe28a40, x, 0.092, 0);
    } else if (key === 'mace' || key === 'warhammer') {
      bar(0.045, 0.76, 0.045, oak, 0, 0.18, 0);
      if (key === 'mace') {
        gem(0.123, trim, 0, 0.54, 0);
        if (role === 'healer') {
          piece(new THREE.CylinderGeometry(0.129, 0.129, 0.055, 8), gold, 0, 0.54, 0);
          gem(0.076, 0x54e1ac, 0, 0.665, 0);
        }
      } else bar(0.35, 0.18, 0.17, trim, 0, 0.54, 0);
    } else if (key === 'sickle') {
      bar(0.05, 0.42, 0.05, oak, 0, 0.1, 0);
      piece(new THREE.TorusGeometry(0.15, 0.038, 4, 9, Math.PI * 1.25), trim, -0.13, 0.32, 0, -0.3);
    }
    if (key === 'sickle' || key === 'dagger' || key === 'sword') {
      const accent = role === 'tank' ? 0x5cacf1 : role === 'sabotager' ? 0xdb657a : 0xb784c8;
      gem(0.057, accent, 0, -0.138, 0);
      bar(0.078, 0.036, 0.078, gold, 0, -0.093, 0);
    }
    attach(bone, true);
  }
  if (rig || c.plain) return; // (plain: one of the townspeople, js/openingtown.js)

  if (role === 'healer' && !lookIndex(c, 'frame')) {
    for (const side of ['l', 'r']) {
      piece(
        new THREE.CylinderGeometry(0.106, 0.148, 0.439, 10),
        lookColor(c, 'dye') || 0xfff6db,
        0,
        0.207,
        0,
      );
      piece(new THREE.CylinderGeometry(0.148, 0.152, 0.036, 10), 0x187b5d, 0, 0.409, 0);
      piece(new THREE.CylinderGeometry(0.153, 0.153, 0.012, 10), gold, 0, 0.431, 0);
      attach('thigh_' + side);
    }
  }
  const wt = BASES[e.chest?.b]?.wt;
  const col = wt === 'heavy' ? 0x617d9c : wt === 'medium' ? 0x844930 : 0x36567c;
  const edge = e.chest?.g === 'legendary' ? gold : 0xc6c0a3;
  if (e.chest && e.chest.b !== 'cloth_shirt') {
    piece(new THREE.CylinderGeometry(0.255, 0.183, 0.34, 8).scale(1, 1, 0.69), col, 0, -0.03, 0);
    piece(new THREE.CylinderGeometry(0.21, 0.21, 0.036, 8).scale(1, 1, 0.73), edge, 0, -0.15, 0);
  }
  // Mantles and class emblems sit just below the neck.
  const accent =
    {
      healer: 0x238864,
      tank: 0x7ea6d4,
      Mage: 0x6fcffa,
      Necromancer: 0xbda2ff,
      Archer: 0x92c579,
      Assassin: 0xbf4264,
      Brawler: 0xdc8e50,
      enhancer: gold,
      sabotager: 0xef6856,
    }[role] || gold;
  piece(new THREE.CylinderGeometry(0.122, 0.235, 0.102, 9).scale(1, 1, 0.76), accent, 0, 0.135, 0);
  piece(new THREE.CylinderGeometry(0.228, 0.241, 0.019, 9).scale(1, 1, 0.76), gold, 0, 0.086, 0);
  gem(0.032, gold, 0, 0.09, 0.18);
  if (!e.chest || e.chest.b === 'cloth_shirt') {
    bar(0.112, 0.27, 0.022, col, 0, -0.034, 0.148);
    bar(0.084, 0.255, 0.022, accent, 0, -0.028, 0.156);
    bar(0.041, 0.041, 0.023, gold, 0, -0.088, 0.169, 0.785);
  }
  if (drawnAs(e.necklace) === 'teeth' && !modelHere(e.necklace))
    for (const i of [-2, -1, 0, 1, 2])
      piece(
        new THREE.ConeGeometry(0.02, 0.075, 5).rotateX(Math.PI),
        0xefe6cc,
        0.055 * i,
        0.03 + 0.012 * i * i,
        0.2 - 0.012 * i * i,
      );
  if (!modelHere(e.shoulder) && (e.shoulder || role === 'tank' || role === 'Brawler')) {
    for (const i of [-1, 1]) {
      gem(0.111, e.shoulder ? steel : col, 0.215 * i, 0.13, -0.025);
      piece(
        new THREE.CylinderGeometry(0.107, 0.115, 0.022, 8),
        gold,
        0.215 * i,
        0.105,
        -0.025,
        -0.2 * i,
      );
    }
  }
  if (role === 'Archer') {
    piece(new THREE.CylinderGeometry(0.073, 0.05, 0.48, 7), oak, 0, 0.05, -0.19, -0.54);
    for (const i of [-1, 0, 1]) bar(0.013, 0.21, 0.013, edge, 0.17 + i * 0.04, 0.35, -0.19, -0.54);
  } else if (role === 'healer') {
    bar(0.04, 0.14, 0.025, 0xffffff, 0, 0.015, 0.195);
    bar(0.12, 0.04, 0.025, 0xffffff, 0, 0.025, 0.195);
  } else if (role === 'Assassin' || role === 'sabotager') {
    bar(0.08, 0.47, 0.04, oak, 0, 0, 0.14, -0.88);
  } else if (role !== 'tank' && role !== 'Brawler')
    for (const i of [-1, 1])
      piece(new THREE.ConeGeometry(0.062, 0.22, 5), accent, i * 0.192, 0.2, 0, -i * 0.35);
  attach('spine_03');
  if (e.boots || e.gloves) {
    for (const side of ['l', 'r']) {
      if (e.boots && e.boots.b !== 'basic_shoes') {
        piece(new THREE.CylinderGeometry(0.079, 0.064, 0.21, 7), col, 0, 0.29, 0);
        piece(new THREE.CylinderGeometry(0.084, 0.082, 0.034, 7), edge, 0, 0.19, 0);
        attach('calf_' + side);
      }
      if (e.gloves && e.gloves.b !== 'basic_gloves') {
        gem(0.084, edge, 0, 0.052, 0);
        attach('hand_' + side);
      }
    }
  }
  if (role === 'healer' && !lookIndex(c, 'frame')) {
    const hair = lookColor(c, 'hair') || 0xffdb86;
    for (const side of [-1, 1]) {
      piece(
        new THREE.ConeGeometry(0.035, 0.155, 6).scale(1, 1, 0.5),
        lookColor(c, 'skin') || 0xeeb58c,
        0.139 * side,
        0.096,
        0,
        -side * 1.08,
      );
      gem(0.015, gold, 0.116 * side, 0.045, 0.016);
      if (!lookIndex(c, 'cut'))
        piece(
          new THREE.SphereGeometry(1, 8, 7).scale(0.058, 0.225, 0.055),
          hair,
          0.083 * side,
          -0.014,
          -0.09,
          -side * 0.09,
        );
    }
    piece(new THREE.CylinderGeometry(0.113, 0.115, 0.018, 12), gold, 0, 0.154, 0);
    gem(0.023, 0x2ec396, 0, 0.152, 0.114);
    attach('Head');
  }
  if (lookIndex(c, 'hideHead')) return;
  const head = drawnAs(e.head);
  if (modelHere(e.head)) return;
  if (e.head && head !== 'wizard_hat') {
    const helm = head === 'leather_cap' ? oak : head === 'chain_coif' ? 0x596577 : steel;
    piece(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, 1.54), helm, 0, 0.162, 0);
    piece(new THREE.CylinderGeometry(0.165, 0.165, 0.024, 10), gold, 0, 0.164, 0);
    if (head === 'great_helm') {
      bar(0.032, 0.094, 0.025, gold, 0, 0.126, 0.158);
      bar(0.05, 0.076, 0.22, 0xb33935, 0, 0.326, 0);
    }
  } else if (role === 'Mage' || head === 'wizard_hat') {
    piece(new THREE.ConeGeometry(0.21, 0.39, 9), 0x44408b, 0, 0.43, 0, -0.18);
    piece(new THREE.CylinderGeometry(0.31, 0.31, 0.036, 10), 0x514694, 0, 0.232, 0);
    piece(new THREE.CylinderGeometry(0.166, 0.185, 0.036, 10), gold, 0, 0.292, 0);
    gem(0.032, accent, 0, 0.294, 0.176);
  } else if (role === 'Necromancer' || role === 'enhancer') {
    piece(new THREE.CylinderGeometry(0.145, 0.14, 0.028, 10), gold, 0, 0.193, 0);
    gem(0.033, accent, 0, 0.198, 0.145);
  }
  attach('Head');
}
