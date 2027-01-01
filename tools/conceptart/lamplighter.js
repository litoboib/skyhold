// The Lamplighter: a night watchman with the watch's lantern set in a round shield.
const L = require('./lib');
const { W, H, blob, poly, line, limb, shape, stroke, circle, ellipse, g, f, rr, text } = L;

module.exports = function lamplighter(o = {}) {
  L.setSeed(21);
  const lamp = [842, 816];
  const C = {
    coat: '#22314f',
    iron: '#596372',
    ironHi: '#b4c0cf',
    leather: '#5a3d28',
    boot: '#30241d',
    brass: '#c2933a',
    brassHi: '#ffe09a',
    skin: '#8a5a44',
    beard: '#b1aa9e',
    amber: '#ffc45e',
  };
  const lit = { filter: 'url(#lit)' },
    litHead = { filter: 'url(#litHead)' },
    litLow = { filter: 'url(#litLow)' };

  // ---------- backdrop: a street of Stonebridge at night ----------
  const houses = [];
  const house = (x, w, top, op, chimney) => {
    const roof = top - rr(50, 100);
    houses.push(`<path d="${poly([[x, 1300], [x, top], [x + w / 2, roof], [x + w, top], [x + w, 1300]])}" fill="#0a0e16" opacity="${op}"/>`);
    if (chimney) houses.push(`<rect x="${f(x + w * 0.68)}" y="${f(roof + 6)}" width="16" height="70" fill="#0a0e16" opacity="${op}"/>`);
    for (let i = 0; i < 4; i++)
      if (L.rnd() < 0.5) {
        const wx = x + rr(16, w - 36),
          wy = top + rr(30, 260);
        houses.push(
          `<rect x="${f(wx)}" y="${f(wy)}" width="17" height="24" fill="#e9a545" opacity="${f(0.22 + L.rnd() * 0.32)}"/>` +
            `<path d="M${f(wx + 8.5)} ${f(wy)}v24M${f(wx)} ${f(wy + 12)}h17" stroke="#0a0e16" stroke-width="2"/>`,
        );
      }
  };
  house(-50, 200, 690, 1, true);
  house(130, 160, 800, 0.96, false);
  house(268, 124, 884, 0.9, true);
  house(1000, 240, 650, 1, true);
  house(896, 140, 828, 0.93, false);
  // the town's stone bridge, far off
  const bridge =
    `<path d="M300 1090H820V1130H300Z" fill="#0c1019" opacity="0.9"/>` +
    `<path d="M352 1258V1170Q352 1130 430 1130Q508 1130 508 1170V1258ZM606 1258V1170Q606 1130 684 1130Q762 1130 762 1170V1258Z" fill="#141c2b" opacity="0.9"/>`;
  const farLamps = [
    [212, 934, 1],
    [322, 994, 0.7],
    [1010, 902, 0.9],
    [398, 1034, 0.5],
    [472, 1072, 0.34],
    [604, 1074, 0.3],
  ]
    .map(
      ([x, y, s]) =>
        `<rect x="${x - 2}" y="${y}" width="4" height="${f(160 * s)}" fill="#05070c"/>` +
        circle(x, y, 50 * s, 'url(#farGlow)', { style: 'mix-blend-mode:screen' }) +
        circle(x, y, 6 * s, '#ffd98a'),
    )
    .join('');
  const cobbles = [];
  let y = 1262,
    h = 22;
  while (y < H) {
    let x = -rr(0, 60);
    while (x < W) {
      const w = h * rr(1.3, 2.1);
      const d = Math.hypot((x + w / 2 - 800) / 580, (y + h / 2 - 1440) / 200),
        glow = Math.max(0, 1 - d);
      const base = 17 + Math.round(rr(0, 10) + glow * 74),
        col = `rgb(${base + Math.round(glow * 62)},${base + Math.round(glow * 30)},${base + 7})`;
      cobbles.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(w - 3)}" height="${f(h - 3)}" rx="${f(h * 0.32)}" fill="${col}" stroke="#06080c" stroke-width="2"/>`);
      if (glow > 0.15)
        cobbles.push(`<path d="M${f(x + 4)} ${f(y + 3)}h${f(w - 12)}" stroke="#ffd48a" stroke-width="1.6" stroke-linecap="round" opacity="${f(glow * 0.55)}" fill="none"/>`);
      x += w;
    }
    y += h;
    h *= 1.17;
  }
  const stars = Array.from({ length: 46 }, () => circle(rr(0, W), rr(170, 620), rr(0.7, 1.7), '#cfe0ff', { opacity: f(rr(0.15, 0.6)) })).join('');
  const back = `
<rect width="${W}" height="${H}" fill="url(#sky)"/>
${stars}
<circle cx="170" cy="250" r="540" fill="url(#moonHaze)"/>
${houses.join('')}
<ellipse cx="600" cy="1180" rx="900" ry="150" fill="#3b4c6b" opacity="0.3" filter="url(#fog)"/>
${farLamps}
<ellipse cx="260" cy="1260" rx="620" ry="70" fill="#5a6f94" opacity="0.2" filter="url(#fog)"/>
<path d="M0 1258H${W}V${H}H0Z" fill="#0d1118"/>
${cobbles.join('')}
<ellipse cx="800" cy="1440" rx="660" ry="215" fill="url(#pool)" style="mix-blend-mode:screen"/>
<path d="${poly([[430, 1434], [690, 1434], [420, 1600], [0, 1600]])}" fill="#020306" opacity="0.74" filter="url(#soft)"/>`;

  // ---------- the figure ----------
  // The lighting pole, slung across the back.
  const P0 = [452, 1010],
    P1 = [792, 262];
  const pole =
    stroke(line([P0, P1]), '#05070c', 14) +
    stroke(line([P0, P1]), '#4a3422', 8) +
    stroke(line([[P0[0] + 3, P0[1]], [P1[0] + 3, P1[1]]]), '#9a7750', 2, { opacity: 0.55 }) +
    stroke(line([[768, 318], P1]), '#05070c', 17) +
    stroke(line([[768, 318], P1]), C.brass, 11) +
    stroke(blob([[792, 262], [806, 232], [832, 226], [848, 246], [840, 270]], false), '#05070c', 10) +
    stroke(blob([[792, 262], [806, 232], [832, 226], [848, 246], [840, 270]], false), C.brass, 5);
  const poleFlame =
    g(circle(738, 150, 70, 'url(#farGlow)', { style: 'mix-blend-mode:screen' }) +
    `<path d="M738 176C722 168 724 148 738 124C752 148 754 168 738 176Z" fill="#ffd56a" stroke="#b8560c" stroke-width="2"/>` +
    `<path d="M738 172C731 166 732 156 738 144C744 156 745 166 738 172Z" fill="#fffbe6"/>` +
    shape(poly([[728, 176], [748, 176], [746, 192], [730, 192]]), C.brass, { 'stroke-width': 2.5 }), { transform: 'translate(48,66)' });

  const coatInside = shape(poly([[468, 716], [666, 716], [764, 1246], [600, 1296], [378, 1262]]), '#0a0e17');
  const legs =
    shape(limb([512, 748], [488, 1040], 50, 38), '#161c28', lit) + shape(limb([620, 746], [654, 1032], 50, 38), '#161c28', lit);
  const boots =
    shape(limb([488, 1054], [470, 1330], 42, 34), C.boot, litLow) +
    shape(blob([[434, 1318], [504, 1318], [510, 1388], [504, 1432, 1], [384, 1432, 1], [382, 1410], [408, 1386]]), C.boot, litLow) +
    shape(limb([490, 1050], [487, 1084], 45, 44), '#33261f', litLow) +
    shape(limb([656, 1046], [690, 1324], 42, 34), C.boot, litLow) +
    shape(blob([[658, 1314], [726, 1312], [756, 1382], [796, 1406], [806, 1430, 1], [668, 1430, 1], [660, 1388]]), C.boot, litLow) +
    shape(limb([655, 1044], [661, 1078], 45, 44), '#33261f', litLow) +
    stroke(line([[388, 1426], [502, 1426]]), '#0a0806', 6) +
    stroke(line([[670, 1424], [802, 1424]]), '#0a0806', 6) +
    stroke(line([[436, 1326], [504, 1322]]), '#1a120c', 7) +
    stroke(line([[660, 1318], [726, 1316]]), '#1a120c', 7) +
    shape(poly([[462, 1316], [480, 1316], [480, 1334], [462, 1334]]), C.brass, { 'stroke-width': 2 }) +
    shape(poly([[684, 1310], [702, 1310], [702, 1328], [684, 1328]]), C.brassHi, { 'stroke-width': 2 });
  const panelR = shape(
      blob([[446, 704, 1], [542, 716, 1], [510, 900], [464, 1100], [434, 1278, 1], [370, 1258, 1], [390, 1000], [422, 800]]),
      'url(#coatG)',
      lit,
    ),
    panelL = shape(
      blob([[590, 716, 1], [686, 704, 1], [710, 800], [744, 1000], [772, 1242, 1], [722, 1270, 1], [690, 1100], [636, 900]]),
      'url(#coatG)',
      lit,
    );
  const folds = [
    [[470, 760], [438, 1010], [404, 1262]],
    [[508, 770], [476, 960], [450, 1140]],
    [[664, 760], [700, 1010], [742, 1252]],
    [[626, 770], [656, 940], [688, 1090]],
  ]
    .map(q => stroke(blob(q, false), '#0b1220', 3.5, { opacity: 0.7 }))
    .join('');
  const hems =
    stroke(line([[374, 1250], [432, 1268]]), '#4a669c', 4, { opacity: 0.9 }) + stroke(line([[724, 1262], [768, 1236]]), '#8aa2d0', 4, { opacity: 0.95 });
  const torso = shape(blob([[452, 480], [516, 452], [616, 452], [684, 474], [692, 580], [680, 706, 1], [448, 706, 1], [438, 580]]), 'url(#coatG)', lit);
  const plate =
    shape(blob([[512, 498, 1], [620, 498, 1], [636, 590], [628, 692, 1], [504, 692, 1], [496, 590]]), 'url(#ironG)', lit) +
    stroke(line([[566, 506], [566, 688]]), C.ironHi, 2.5, { opacity: 0.55 }) +
    stroke(blob([[502, 640], [566, 654], [630, 640]], false), '#1b2129', 3) +
    stroke(blob([[500, 594], [566, 608], [634, 592]], false), '#1b2129', 2.5, { opacity: 0.6 });
  const baldric =
    shape(poly([[642, 470], [672, 484], [492, 700], [462, 692]]), C.leather, lit) +
    stroke(line([[650, 484], [474, 694]]), '#2a1a10', 2, { opacity: 0.7, 'stroke-dasharray': '7 7' }) +
    shape(poly([[548, 566], [584, 582], [574, 606], [538, 590]]), C.brass, { 'stroke-width': 2.5 });
  const belt =
    shape(poly([[446, 696], [686, 696], [688, 730], [444, 730]]), C.leather, lit) +
    shape(poly([[544, 690], [590, 690], [590, 736], [544, 736]]), C.brass, lit) +
    `<rect x="555" y="701" width="24" height="24" fill="#1a120c"/>` +
    shape(blob([[606, 724, 1], [664, 724, 1], [668, 786], [636, 796], [604, 786]]), '#4a3222', lit) +
    stroke(line([[606, 744], [666, 744]]), '#2a1a10', 3) +
    circle(636, 760, 5, C.brassHi, { stroke: '#05070c', 'stroke-width': 1.5 });
  const flask =
    stroke(line([[476, 728], [478, 756]]), '#2a1d15', 7) +
    shape(blob([[456, 760], [500, 760], [510, 814], [480, 846], [448, 814]]), '#74531f', lit) +
    shape(poly([[466, 742], [490, 742], [490, 762], [466, 762]]), C.brass, { 'stroke-width': 2.5 }) +
    stroke(blob([[494, 776], [500, 808], [486, 830]], false), C.brassHi, 3.5, { opacity: 0.85 });

  // the sword, point down
  const Hn = [398, 842],
    Tp = [336, 1344],
    len = Math.hypot(Tp[0] - Hn[0], Tp[1] - Hn[1]),
    u = [(Tp[0] - Hn[0]) / len, (Tp[1] - Hn[1]) / len],
    p = [-u[1], u[0]],
    at = (a, b = 0) => [Hn[0] + u[0] * a + p[0] * b, Hn[1] + u[1] * a + p[1] * b];
  const sword =
    shape(poly([at(28, -13), at(len - 70, -10), at(len, 0), at(len - 70, 10), at(28, 13)]), 'url(#blade)', { filter: 'url(#litThin)' }) +
    stroke(line([at(36, 0), at(len - 84, 0)]), '#3f4a56', 3, { opacity: 0.7 }) +
    stroke(line([at(34, 8), at(len - 74, 6)]), '#f4f8fc', 2, { opacity: 0.75 }) +
    shape(poly([at(16, -56), at(21, -62), at(30, -56), at(30, 56), at(21, 62), at(16, 56)]), C.brass, { filter: 'url(#litThin)' }) +
    shape(poly([at(-38, -8), at(18, -8), at(18, 8), at(-38, 8)]), '#2a1d15') +
    circle(...at(-47), 13, C.brass, { stroke: '#05070c', 'stroke-width': 3 });
  const armR =
    shape(limb([458, 492], [424, 642], 40, 33), 'url(#coatG)', lit) +
    shape(limb([424, 642], [402, 800], 34, 28), 'url(#coatG)', lit) +
    stroke(blob([[446, 560], [430, 640], [418, 740]], false), '#0b1220', 3, { opacity: 0.6 }) +
    shape(limb([408, 772], [400, 820], 35, 33), C.leather, lit) +
    circle(404, 796, 4.5, C.brassHi);
  const fist = shape(blob([[372, 826], [398, 816], [424, 826], [430, 852], [410, 870], [382, 868], [368, 850]]), '#3b2a20', lit);
  const armL =
    shape(limb([678, 488], [748, 618], 38, 33), 'url(#coatG)', lit) +
    shape(limb([748, 618], [812, 752], 34, 30), 'url(#coatG)', lit) +
    stroke(blob([[700, 520], [742, 600], [790, 700]], false), '#0b1220', 3, { opacity: 0.6 });
  const capelet =
    shape(
      blob([
        [566, 404], [634, 410], [708, 446], [756, 532, 1], [702, 558], [628, 542], [566, 570], [504, 542], [432, 558], [376, 532, 1], [422, 446], [498, 410],
      ]),
      'url(#capeG)',
      lit,
    ) +
    stroke(blob([[386, 528], [432, 552], [504, 536], [566, 564], [628, 536], [702, 552], [748, 528]], false), '#6c8cc6', 2.5, { opacity: 0.6 }) +
    stroke(blob([[470, 440], [456, 490], [440, 536]], false), '#0b1220', 3, { opacity: 0.55 }) +
    stroke(blob([[664, 440], [684, 490], [700, 540]], false), '#0b1220', 3, { opacity: 0.55 }) +
    circle(566, 456, 11, C.brassHi, { stroke: '#05070c', 'stroke-width': 2.5 }) +
    stroke(blob([[538, 444], [566, 456], [594, 444]], false), C.brass, 3.5);

  const cowl = shape(blob([[488, 400], [566, 426], [644, 400], [658, 452], [566, 484], [474, 452]]), '#172238', litHead);
  const face =
    shape(blob([[516, 316], [616, 316], [624, 352], [612, 394], [566, 418], [522, 396], [508, 352]]), C.skin, litHead) +
    `<path d="${blob([[578, 346], [596, 350], [600, 376], [580, 382]])}" fill="#d9976a" opacity="0.9"/>` +
    `<path d="${blob([[602, 352], [620, 346], [616, 380], [602, 386]])}" fill="#f0b47c" opacity="0.85"/>` +
    shape(blob([[558, 340], [574, 338], [584, 374], [566, 384], [552, 374]]), '#9a6a50', { 'stroke-width': 2 }) +
    `<path d="${blob([[570, 346], [578, 372], [568, 378]])}" fill="#f2bb88" opacity="0.8"/>`;
  const beard =
    shape(
      blob([[508, 366], [538, 386], [566, 382], [594, 386], [626, 364], [630, 404], [608, 440], [566, 462], [526, 440], [504, 404]]),
      C.beard,
      litHead,
    ) +
    [[530, 400, 540, 436], [548, 404, 554, 450], [566, 406, 566, 456], [584, 404, 580, 450], [602, 398, 594, 436]]
      .map(([a, b, c, d]) => stroke(line([[a, b], [c, d]]), '#6e6a63', 2.2, { opacity: 0.75 }))
      .join('') +
    stroke(blob([[562, 386], [542, 392], [524, 416]], false), '#3f3b36', 15) +
    stroke(blob([[570, 386], [592, 392], [610, 414]], false), '#3f3b36', 15) +
    stroke(blob([[562, 386], [542, 392], [524, 416]], false), '#cfc9bd', 10) +
    stroke(blob([[570, 386], [592, 392], [610, 414]], false), '#e6dfd2', 10);
  const brimShade = `<path d="${blob([[494, 320], [566, 334], [638, 320], [630, 356], [566, 364], [502, 356]])}" fill="#03050a" opacity="0.78"/>`;
  const eyes = circle(544, 348, 3, '#ffd9a0', { opacity: 0.8 }) + circle(590, 348, 3.3, '#ffe6bb', { opacity: 0.95 });
  const helm =
    shape(blob([[496, 306], [500, 250], [528, 218], [566, 206], [604, 218], [632, 250], [636, 306], [566, 316]]), 'url(#ironG)', litHead) +
    stroke(line([[566, 208], [566, 304]]), C.ironHi, 2.5, { opacity: 0.55 }) +
    circle(566, 262, 15, C.brass, { stroke: '#05070c', 'stroke-width': 2.5 }) +
    circle(566, 262, 6.5, '#fff1c2') +
    shape(blob([[438, 324], [492, 298], [566, 290], [640, 298], [696, 324], [650, 342], [566, 350], [482, 342]]), 'url(#ironG)', litHead) +
    stroke(blob([[450, 326], [492, 338], [566, 346], [640, 338], [684, 326]], false), '#11151b', 4, { opacity: 0.8 }) +
    [-56, -38, -19, 0, 19, 38, 56].map(dx => circle(566 + dx, 301 - Math.abs(dx) * 0.05, 3.4, '#c7d1dd', { stroke: '#05070c', 'stroke-width': 1.2 })).join('') +
    `<path d="${blob([[608, 228], [628, 256], [630, 290], [616, 258]])}" fill="#ffd9a0" opacity="0.55"/>`;

  // The shield, with the watch's lantern set in its middle.
  const sh = [];
  sh.push(ellipse(0, 0, 160, 168, '#1f242c', { stroke: '#05070c', 'stroke-width': 4 }));
  sh.push(ellipse(0, 0, 146, 154, 'url(#shieldG)', { stroke: '#0b0e13', 'stroke-width': 3 }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    sh.push(stroke(line([[Math.cos(a) * 70, Math.sin(a) * 70], [Math.cos(a) * 144, Math.sin(a) * 152]]), '#161b22', 2.5, { opacity: 0.75 }));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4,
      c = Math.cos(a),
      s = Math.sin(a),
      q = (r, w) => [c * r - s * w, s * r * 1.05 + c * w];
    sh.push(shape(poly([q(62, -10), q(146, -8), q(146, 8), q(62, 10)]), C.brass, { 'stroke-width': 2.5 }));
    sh.push(circle(c * 130, s * 136, 4.5, C.brassHi));
    sh.push(circle(c * 88, s * 92, 4.5, C.brassHi));
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    sh.push(circle(Math.cos(a) * 153, Math.sin(a) * 161, 3.8, '#9aa5b2', { stroke: '#05070c', 'stroke-width': 1.2 }));
  }
  // dents and cuts from old fights
  sh.push(stroke(line([[-118, -40], [-84, -74]]), '#11151b', 3, { opacity: 0.8 }));
  sh.push(stroke(line([[84, 96], [112, 70]]), '#11151b', 3, { opacity: 0.8 }));
  sh.push(stroke(line([[-96, 84], [-74, 108]]), '#11151b', 2.5, { opacity: 0.7 }));
  sh.push(circle(0, 0, 73, '#6b4c18', { stroke: '#05070c', 'stroke-width': 4 }));
  sh.push(circle(0, 0, 63, C.brass, { stroke: '#3a2808', 'stroke-width': 2 }));
  sh.push(circle(0, 0, 50, 'url(#core)', { stroke: '#3a2808', 'stroke-width': 3 }));
  for (const dx of [-25, 0, 25]) sh.push(`<rect x="${dx - 3.5}" y="-50" width="7" height="100" fill="#8a6422" stroke="#3a2808" stroke-width="1.5"/>`);
  sh.push(shape(blob([[-36, -60, 1], [-24, -82], [0, -90], [24, -82], [36, -60, 1]]), C.brass, { 'stroke-width': 2.5 }));
  sh.push(stroke(blob([[-19, -104], [0, -122], [19, -104]], false), C.brass, 5.5));
  sh.push(circle(0, 0, 36, '#fff7da', { filter: 'url(#soft)', opacity: 0.95 }));
  const shield = g(sh, { transform: `translate(${lamp[0]},${lamp[1]}) rotate(-7)` });

  const moth = (x, y, s, rot) =>
    g(
      `<path d="M0 0C-${6 * s} -${11 * s} -${17 * s} -${9 * s} -${15 * s} ${2 * s}C-${10 * s} ${7 * s} -${4 * s} ${4 * s} 0 0Z" fill="#f6ead0" stroke="#7a5a2a" stroke-width="0.8"/>` +
        `<path d="M0 0C${6 * s} -${11 * s} ${17 * s} -${9 * s} ${15 * s} ${2 * s}C${10 * s} ${7 * s} ${4 * s} ${4 * s} 0 0Z" fill="#e9d7b2" stroke="#7a5a2a" stroke-width="0.8"/>` +
        ellipse(0, 1.5 * s, 2 * s, 5.5 * s, '#5b4a35'),
      { transform: `translate(${f(x)},${f(y)}) rotate(${rot})` },
    );
  const moths = [
    [1010, 668, 1.5, -20],
    [1046, 812, 1.1, 30],
    [968, 610, 1, 12],
    [1060, 940, 1.3, -40],
    [700, 640, 0.9, 40],
    [986, 1010, 0.9, 10],
    [1120, 730, 0.8, -10],
    [836, 186, 0.8, 24],
    [760, 170, 0.6, -30],
  ]
    .map(m => moth(...m))
    .join('');
  const rays = [0.5, 1.0, 1.55, 2.25, 2.8, -0.45, -1.0]
    .map(a => {
      const R = 800,
        wv = 0.1;
      return `<path d="M${f(lamp[0] + Math.cos(a) * 60)} ${f(lamp[1] + Math.sin(a) * 60)}L${f(lamp[0] + Math.cos(a - wv) * R)} ${f(lamp[1] + Math.sin(a - wv) * R)}L${f(lamp[0] + Math.cos(a + wv) * R)} ${f(lamp[1] + Math.sin(a + wv) * R)}Z" fill="url(#ray)"/>`;
    })
    .join('');
  const motes = Array.from({ length: 70 }, () => {
    const a = rr(0, Math.PI * 2),
      r = rr(120, 520);
    return circle(lamp[0] + Math.cos(a) * r, lamp[1] + Math.sin(a) * r * 0.9, rr(0.8, 2.2), '#ffe2a8', { opacity: f(rr(0.15, 0.7) * (1 - r / 600)) });
  }).join('');

  const body = [pole, coatInside, legs, boots, panelR, panelL, folds, hems, torso, plate, baldric, belt, flask, sword, armR, fist, armL, capelet, cowl, face, beard, brimShade, eyes, helm].join('');

  const defs = `
${L.litFilter('lit', 0.94, 0.32, { glow: '#ffb860', glowOp: 0.62, w: 18, hw: 8 })}
${L.litFilter('litHead', 0.72, 0.7, { glow: '#ffbf6e', glowOp: 0.6, w: 12, hw: 6 })}
${L.litFilter('litLow', 0.85, -0.5, { glow: '#ffb860', glowOp: 0.5, w: 12, hw: 6 })}
${L.litFilter('litThin', 0.94, 0.3, { glow: '#fff1cf', glowOp: 0.7, w: 5, hw: 3, blur: 0.6 })}
${L.flatFilter('flatCool', '#7f9fd6')}
${L.flatFilter('white', '#ffffff')}
${L.blurFilter('soft', 12)}
${L.blurFilter('fog', 38)}
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b13"/><stop offset="0.55" stop-color="#141d2e"/><stop offset="0.8" stop-color="#1a2233"/><stop offset="1" stop-color="#0d1118"/></linearGradient>
<radialGradient id="moonHaze"><stop offset="0" stop-color="#5f7bb0" stop-opacity="0.32"/><stop offset="1" stop-color="#5f7bb0" stop-opacity="0"/></radialGradient>
<radialGradient id="farGlow"><stop offset="0" stop-color="#ffc56a" stop-opacity="0.85"/><stop offset="1" stop-color="#ffc56a" stop-opacity="0"/></radialGradient>
<radialGradient id="pool"><stop offset="0" stop-color="#ffb24a" stop-opacity="0.75"/><stop offset="0.55" stop-color="#e07a1c" stop-opacity="0.28"/><stop offset="1" stop-color="#e07a1c" stop-opacity="0"/></radialGradient>
<linearGradient id="coatG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#18233b"/><stop offset="1" stop-color="#2e446f"/></linearGradient>
<linearGradient id="capeG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e2d4b"/><stop offset="1" stop-color="#385688"/></linearGradient>
<linearGradient id="ironG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3f4752"/><stop offset="0.55" stop-color="#6c7785"/><stop offset="1" stop-color="#8d7d63"/></linearGradient>
<linearGradient id="blade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5f6b78"/><stop offset="0.5" stop-color="#c9d4df"/><stop offset="1" stop-color="#7d8894"/></linearGradient>
<radialGradient id="shieldG" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#f0c078"/><stop offset="0.45" stop-color="#9b8c76"/><stop offset="0.8" stop-color="#55606d"/><stop offset="1" stop-color="#353d48"/></radialGradient>
<radialGradient id="core"><stop offset="0" stop-color="#fffdf0"/><stop offset="0.4" stop-color="#ffe08a"/><stop offset="0.78" stop-color="#ffa02e"/><stop offset="1" stop-color="#b8560c"/></radialGradient>
<radialGradient id="halo"><stop offset="0" stop-color="#ffc56a" stop-opacity="0.7"/><stop offset="0.3" stop-color="#ff9a30" stop-opacity="0.28"/><stop offset="1" stop-color="#ff9a30" stop-opacity="0"/></radialGradient>
<radialGradient id="onFig"><stop offset="0" stop-color="#ffd59a" stop-opacity="1"/><stop offset="0.5" stop-color="#ffb45a" stop-opacity="0.6"/><stop offset="1" stop-color="#ffb45a" stop-opacity="0"/></radialGradient>
<radialGradient id="ray" gradientUnits="userSpaceOnUse" cx="${lamp[0]}" cy="${lamp[1]}" r="800"><stop offset="0" stop-color="#ffd48a" stop-opacity="0.5"/><stop offset="1" stop-color="#ffd48a" stop-opacity="0"/></radialGradient>
<g id="lampBody">${body}</g>
<mask id="lampMask"><use href="#lampBody" filter="url(#white)"/></mask>`;

  const figure = `
<use href="#lampBody" filter="url(#flatCool)" transform="translate(-5,-3)" opacity="0.85"/>
<use href="#lampBody"/>
<circle cx="${lamp[0]}" cy="${lamp[1]}" r="640" fill="url(#onFig)" mask="url(#lampMask)" style="mix-blend-mode:soft-light"/>
<circle cx="${lamp[0]}" cy="${lamp[1]}" r="430" fill="url(#onFig)" mask="url(#lampMask)" style="mix-blend-mode:overlay" opacity="0.7"/>
<rect width="${W}" height="${H}" filter="url(#brush)" mask="url(#lampMask)" style="mix-blend-mode:overlay" opacity="0.55"/>
${poleFlame}
${shield}`;
  const front = `
<g style="mix-blend-mode:screen" filter="url(#soft)" opacity="0.42">${rays}</g>
<circle cx="${lamp[0]}" cy="${lamp[1]}" r="540" fill="url(#halo)" style="mix-blend-mode:screen"/>
${motes}
${moths}
<ellipse cx="240" cy="1400" rx="520" ry="60" fill="#6d84ad" opacity="0.16" filter="url(#fog)"/>`;

  const ink = '#efe3ca',
    accent = '#ffcf7a';
  const icon = {
    lamp:
      `<rect x="-12" y="-12" width="24" height="26" rx="4" fill="#ffc45e" stroke="#3a2808" stroke-width="2.5"/><rect x="-8" y="-20" width="16" height="8" rx="2" fill="#c2933a" stroke="#3a2808" stroke-width="2"/><path d="M-7 -20Q0 -34 7 -20" fill="none" stroke="#c2933a" stroke-width="3"/><rect x="-14" y="13" width="28" height="6" rx="2" fill="#c2933a" stroke="#3a2808" stroke-width="2"/><circle cx="0" cy="1" r="6" fill="#fffbe6"/>` +
      [0, 1, 2, 3, 4, 5]
        .map(i => {
          const a = -Math.PI / 2 + (i - 2.5) * 0.62;
          return `<path d="M${f(Math.cos(a) * 26)} ${f(Math.sin(a) * 26 + 2)}L${f(Math.cos(a) * 36)} ${f(Math.sin(a) * 36 + 2)}" stroke="#ffe09a" stroke-width="3" stroke-linecap="round"/>`;
        })
        .join(''),
    flash: `<path d="${poly(
      Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2,
          r = i % 2 ? 11 : i % 4 ? 24 : 37;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }),
    )}" fill="#fff3c4" stroke="#ffb84a" stroke-width="2.5" stroke-linejoin="round"/><circle r="7" fill="#fff"/>`,
    all:
      [-23, 0, 23]
        .map(
          (x, i) =>
            `<path d="M${x} 25V${i === 1 ? -4 : 4}" stroke="#c2933a" stroke-width="3.5" stroke-linecap="round"/><circle cx="${x}" cy="${i === 1 ? -13 : -5}" r="9.5" fill="#ffd56a" stroke="#3a2808" stroke-width="2"/><circle cx="${x}" cy="${i === 1 ? -13 : -5}" r="3.6" fill="#fffbe6"/>`,
        )
        .join('') + `<path d="M-33 26H33" stroke="#c2933a" stroke-width="3.5" stroke-linecap="round"/>`,
  };
  if (o.parts) return { defs, back, figure, front, accent, ink };
  return L.sheet({
    name: 'The Lamplighter',
    sub: 'A GUARDIAN PATH OF STONEBRIDGE',
    quote: '“I count the lamps now. All lit.”',
    accent,
    ink,
    defs,
    back,
    figure,
    front,
    icons: [
      { n: 'Lamplight', d: ['Nothing in the light', 'is missed'], art: icon.lamp },
      { n: 'Blinding Flash', d: ['Breaks a cast', 'from far off'], art: icon.flash },
      { n: 'All Lamps Lit', d: ['The light reaches', 'twice as far'], art: icon.all },
    ],
    chips: ['#141d31', '#2e446f', '#6c7785', '#c2933a', '#ffc45e'],
    notes: [
      L.callout(470, 300, 392, 318, ['Kettle helm of', 'the night watch'], ink, 'end'),
      L.callout(806, 300, 872, 352, ['Lighting pole,', 'still lit'], ink),
      L.callout(930, 690, 920, 520, ['The watch’s lantern,', 'set in the shield'], ink),
      L.callout(456, 800, 322, 742, 'Oil flask', ink, 'end'),
      L.callout(388, 1130, 306, 1120, 'Watch coat', ink, 'end'),
    ],
  });
};
