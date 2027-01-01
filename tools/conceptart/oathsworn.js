// The Oathsworn: a sworn bodyguard. A ribbon ties her sword hand to the one she has promised to bring home.
const L = require('./lib');
const { W, H, blob, poly, line, limb, shape, stroke, circle, ellipse, g, f, rr, text } = L;

module.exports = function oathsworn(o = {}) {
  L.setSeed(33);
  const C = {
    steel: '#8fa0b5',
    steelHi: '#e4edf6',
    cream: '#e2d8c2',
    creamDk: '#a99f8a',
    ribbon: '#5aa9f2',
    leather: '#4a3424',
    skin: '#a9714d',
    hair: '#1a1412',
    gold: '#d9b45a',
    green: '#5f7d4e',
  };
  const lit = { filter: 'url(#olit)' },
    litS = { filter: 'url(#olitS)' };
  const rivet = (x, y, r = 4) => circle(x, y, r, '#dfe8f2', { stroke: '#05070c', 'stroke-width': 1.4 });

  // ---------- backdrop: out in the Mist ----------
  const tree = (x, y, len, ang, w, depth, col, out) => {
    const x2 = x + Math.cos(ang) * len,
      y2 = y + Math.sin(ang) * len;
    out.push(`<path d="M${f(x)} ${f(y)}L${f(x2)} ${f(y2)}" stroke="${col}" stroke-width="${f(w)}" stroke-linecap="round"/>`);
    if (depth <= 0) return;
    const n = depth > 2 || L.rnd() < 0.75 ? 2 : 1;
    for (let i = 0; i < n; i++) tree(x2, y2, len * rr(0.6, 0.8), ang + rr(0.28, 0.75) * (i ? 1 : -1), w * 0.66, depth - 1, col, out);
  };
  const trees = (list, col) => {
    const out = [];
    for (const [x, y, len, w] of list) tree(x, y, len, -Math.PI / 2 + rr(-0.12, 0.12), w, 5, col, out);
    return out.join('');
  };
  const far = trees([[120, 1240, 200, 18], [330, 1230, 170, 14], [760, 1236, 180, 15], [930, 1232, 210, 18], [1090, 1240, 160, 13], [560, 1228, 150, 12]], '#4d6063');
  const mid = trees([[220, 1270, 280, 30], [1010, 1266, 300, 32], [690, 1262, 220, 20]], '#27353a');
  const near = trees([[26, 1330, 400, 52], [1184, 1320, 430, 56]], '#0e1518');
  const stone = (x, y, w, h, col) => `<path d="${blob([[x - w, y], [x - w * 0.8, y - h * 0.7], [x - w * 0.2, y - h], [x + w * 0.5, y - h * 0.85], [x + w, y - h * 0.2], [x + w, y]])}" fill="${col}"/>`;
  const crystal = (x, y, s) =>
    [[-26, 0, -16, -74, -2, 0], [-6, 0, 6, -112, 22, 0], [18, 0, 34, -62, 44, 0]]
      .map(([a, b, c, d, e, h2], i) => `<path d="${poly([[x + a * s, y + b], [x + c * s, y + d * s], [x + e * s, y + h2]])}" fill="${['#8fe0e8', '#c6f6f8', '#6fc4d0'][i]}" stroke="#0e2a30" stroke-width="2" stroke-linejoin="round"/>`)
      .join('') + circle(x + 8 * s, y - 50 * s, 90 * s, 'url(#crysGlow)', { style: 'mix-blend-mode:screen' });
  const wolf = (x, y, s, op, eye = '#e4f27a') =>
    `<g opacity="${op}"><path d="${blob([[x - 80 * s, y + 110 * s], [x - 60 * s, y + 14 * s], [x - 42 * s, y - 18 * s], [x - 46 * s, y - 66 * s], [x - 22 * s, y - 32 * s], [x, y - 38 * s], [x + 22 * s, y - 32 * s], [x + 46 * s, y - 66 * s], [x + 42 * s, y - 18 * s], [x + 60 * s, y + 14 * s], [x + 80 * s, y + 110 * s]])}" fill="#10181b" filter="url(#osoft4)"/></g>` +
    [-1, 1]
      .map(k => circle(x + k * 17 * s, y - 4 * s, 13 * s, eye, { opacity: 0.35, filter: 'url(#osoft4)' }) + `<path d="M${f(x + k * 17 * s - 8 * s)} ${f(y - 4 * s)}Q${f(x + k * 17 * s)} ${f(y - 11 * s)} ${f(x + k * 17 * s + 8 * s)} ${f(y - 4 * s + k * -2 * s)}Q${f(x + k * 17 * s)} ${f(y + 1 * s)} ${f(x + k * 17 * s - 8 * s)} ${f(y - 4 * s)}Z" fill="${eye}"/>`)
      .join('');
  const tufts = Array.from({ length: 90 }, () => {
    const x = rr(0, W),
      y = rr(1262, 1440),
      h = rr(10, 26);
    return `<path d="M${f(x)} ${f(y)}l${f(rr(-6, -2))} ${f(-h)}M${f(x + 4)} ${f(y)}l${f(rr(0, 3))} ${f(-h * 1.2)}M${f(x + 8)} ${f(y)}l${f(rr(3, 8))} ${f(-h * 0.9)}" stroke="#1d2b2c" stroke-width="2.2" stroke-linecap="round"/>`;
  }).join('');
  const back = `
<rect width="${W}" height="${H}" fill="url(#mistSky)"/>
<circle cx="610" cy="470" r="620" fill="url(#mistSun)"/>
<g opacity="0.55">${far}</g>
<ellipse cx="600" cy="1120" rx="900" ry="190" fill="#a9bcbc" opacity="0.42" filter="url(#ofog)"/>
<g opacity="0.85">${mid}</g>
${stone(960, 1272, 90, 110, '#243035')}${stone(1060, 1276, 60, 60, '#1c272b')}${stone(150, 1280, 110, 70, '#1c272b')}
<ellipse cx="300" cy="1210" rx="700" ry="110" fill="#b7c8c6" opacity="0.32" filter="url(#ofog)"/>
<path d="M0 1258H${W}V${H}H0Z" fill="url(#moor)"/>
${tufts}
${wolf(1092, 1040, 1.5, 0.75)}${wolf(1164, 900, 1.05, 0.5)}${wolf(1030, 880, 0.75, 0.35)}${wolf(70, 1200, 1.0, 0.5)}
${near}
<ellipse cx="900" cy="1300" rx="700" ry="90" fill="#b7c8c6" opacity="0.26" filter="url(#ofog)"/>
<path d="${poly([[430, 1426], [800, 1426], [900, 1600], [300, 1600]])}" fill="#020306" opacity="0.5" filter="url(#osoft)"/>`;

  // ---------- the cape: the wind carries it over her ward like a wing ----------
  const cape =
    shape(
      blob([
        [500, 448], [600, 434], [694, 446], [704, 540], [664, 700], [600, 880], [540, 1010], [470, 1100],
        [400, 1156, 1], [372, 1092], [330, 1136, 1], [290, 1062], [236, 1096, 1], [214, 1000],
        [170, 900], [140, 760], [118, 640, 1], [160, 602], [146, 538, 1], [220, 520], [300, 472], [400, 456],
      ]),
      'url(#oCape)',
      lit,
    ) +
    [
      [[520, 500], [400, 552], [280, 632], [160, 700]],
      [[560, 560], [440, 700], [320, 860], [230, 1000]],
      [[600, 640], [520, 820], [420, 980], [340, 1110]],
      [[480, 470], [360, 500], [250, 548], [170, 590]],
    ]
      .map(q => stroke(blob(q, false), '#081226', 6, { opacity: 0.6 }) + stroke(blob(q.map(([x, y]) => [x - 10, y - 12]), false), '#5b82c8', 2.5, { opacity: 0.45 }))
      .join('') +
    stroke(blob([[498, 452], [400, 460], [300, 476], [222, 524]], false), '#86a9e6', 3.5, { opacity: 0.8 }) +
    stroke(blob([[120, 644], [142, 762], [172, 900], [214, 996]], false), '#86a9e6', 3, { opacity: 0.55 });

  // ---------- the ward: a healer, small and close behind ----------
  const staff =
    stroke(line([[210, 560], [236, 1352]]), '#05070c', 13) +
    stroke(line([[210, 560], [236, 1352]]), '#5a4330', 7) +
    shape(blob([[192, 566], [210, 530], [228, 566], [222, 600], [198, 600]]), C.gold, { 'stroke-width': 2.5 }) +
    circle(210, 568, 11, '#f4ffd8');
  const ward =
    shape(blob([[248, 1328], [290, 1324], [296, 1354], [244, 1356]]), '#3a2a1e', { 'stroke-width': 2.5 }) +
    shape(blob([[318, 1324], [360, 1328], [366, 1356], [314, 1354]]), '#3a2a1e', { 'stroke-width': 2.5 }) +
    shape(blob([[252, 774], [300, 758], [350, 774], [374, 900], [394, 1120], [406, 1340, 1], [206, 1340, 1], [218, 1120], [234, 900]]), 'url(#oRobe)', lit) +
    stroke(blob([[300, 792], [296, 1000], [302, 1334]], false), '#6d6a60', 3, { opacity: 0.6 }) +
    stroke(blob([[258, 820], [240, 1040], [228, 1330]], false), '#6d6a60', 3, { opacity: 0.45 }) +
    stroke(blob([[346, 820], [368, 1040], [384, 1330]], false), '#6d6a60', 3, { opacity: 0.45 }) +
    stroke(line([[210, 1324], [402, 1324]]), C.green, 7, { opacity: 0.95 }) +
    stroke(blob([[332, 966], [340, 1040], [328, 1096]], false), '#05070c', 18) +
    stroke(blob([[332, 966], [340, 1040], [328, 1096]], false), C.green, 12) +
    shape(poly([[226, 940], [384, 940], [388, 972], [222, 972]]), C.green, lit) +
    stroke(line([[262, 784], [366, 952]]), '#05070c', 11) +
    stroke(line([[262, 784], [366, 952]]), C.leather, 6.5) +
    shape(blob([[346, 946, 1], [400, 946, 1], [404, 1010], [374, 1022], [344, 1010]]), '#5a4330', lit) +
    `<path d="M374 962C388 972 388 992 374 1004C360 992 360 972 374 962Z" fill="#9fd07a" stroke="#1c2a14" stroke-width="2"/><path d="M374 966V1000" stroke="#1c2a14" stroke-width="1.6"/>` +
    shape(blob([[250, 782], [222, 814], [206, 858], [242, 874], [270, 832]]), 'url(#oRobe)', lit) +
    shape(blob([[350, 780], [382, 808], [396, 852], [364, 878], [338, 834]]), 'url(#oRobe)', lit) +
    shape(blob([[208, 848], [232, 842], [244, 864], [228, 880], [206, 870]]), C.skin, { 'stroke-width': 2.5 }) +
    shape(blob([[356, 852], [378, 844], [392, 862], [380, 882], [358, 876]]), C.skin, { 'stroke-width': 2.5 }) +
    g(
      shape(blob([[232, 740], [228, 670], [258, 618], [300, 600], [344, 618], [370, 670], [366, 740], [334, 776], [264, 776]]), 'url(#oRobe)', lit) +
    `<path d="${blob([[262, 724], [262, 674], [282, 640], [304, 632], [328, 642], [344, 676], [340, 728], [318, 756], [286, 756]])}" fill="#0c1114"/>` +
    `<path d="${blob([[274, 708], [290, 686], [312, 682], [330, 696], [332, 724], [316, 748], [292, 748], [276, 730]])}" fill="#b98560"/>` +
    `<path d="${blob([[274, 708], [290, 686], [312, 682], [330, 696], [322, 700], [300, 696], [284, 712]])}" fill="#0c1114" opacity="0.55"/>` +
    circle(297, 710, 4, '#1a100a') +
    circle(319, 706, 4, '#1a100a') +
    circle(298.5, 708.5, 1.5, '#fff') +
    circle(320.5, 704.5, 1.5, '#fff') +
    stroke(blob([[298, 730], [307, 733], [317, 729]], false), '#5a3624', 2.6) +
    stroke(blob([[230, 736], [264, 772], [334, 772], [368, 736]], false), C.green, 5, { opacity: 0.95 }),
      { transform: 'translate(300,776) scale(0.88) translate(-300,-776)' },
    );

  // ---------- the Oathsworn ----------
  const legs = shape(limb([546, 760], [524, 1040], 46, 36), '#27303a', lit) + shape(limb([638, 758], [664, 1032], 46, 36), '#27303a', lit);
  const greave = (kx, ax, ky, ay, b) =>
    shape(blob([[kx - 36, ky, 1], [kx + 36, ky, 1], [kx + 40 + b, ky + 84], [ax + 30, ay - 70], [ax + 30, ay, 1], [ax - 30, ay, 1], [ax - 30, ay - 70], [kx - 40 + b, ky + 84]]), 'url(#oSteel)', lit) +
    stroke(line([[kx - 6 + b, ky + 14], [ax - 8, ay - 12]]), C.steelHi, 2.5, { opacity: 0.55 }) +
    stroke(line([[kx - 34, ky + 24], [kx + 36, ky + 24]]), '#2a2018', 7) +
    stroke(line([[ax - 28, ay - 34], [ax + 28, ay - 34]]), '#2a2018', 7);
  const greaves =
    greave(524, 508, 1062, 1326, -4) +
    greave(664, 688, 1054, 1320, 4) +
    shape(blob([[484, 1030], [500, 1004], [526, 996], [552, 1004], [566, 1030], [552, 1066], [526, 1078], [498, 1066]]), 'url(#oSteelLt)', lit) +
    shape(blob([[624, 1022], [640, 996], [666, 988], [692, 996], [706, 1022], [692, 1058], [666, 1070], [638, 1058]]), 'url(#oSteelLt)', lit) +
    shape(blob([[510, 820], [560, 812], [572, 900], [556, 990], [512, 990], [498, 900]]), 'url(#oSteel)', lit) +
    shape(blob([[624, 812], [674, 818], [690, 898], [682, 984], [638, 986], [620, 900]]), 'url(#oSteel)', lit);
  const feet =
    shape(blob([[472, 1316], [542, 1314], [548, 1388], [542, 1432, 1], [424, 1432, 1], [420, 1410], [446, 1384]]), 'url(#oSteel)', lit) +
    shape(blob([[656, 1310], [724, 1308], [752, 1382], [792, 1406], [800, 1430, 1], [664, 1430, 1], [656, 1388]]), 'url(#oSteel)', lit) +
    stroke(blob([[452, 1384], [490, 1394], [546, 1390]], false), '#1c242c', 3) +
    stroke(blob([[660, 1390], [710, 1394], [754, 1386]], false), '#1c242c', 3);
  const skirt =
    shape(blob([[518, 716, 1], [662, 716, 1], [676, 860], [660, 1004, 1], [612, 1030], [560, 1016], [498, 1044, 1], [470, 1010], [494, 860]]), 'url(#oCream)', lit) +
    stroke(blob([[552, 740], [536, 880], [520, 1024]], false), C.creamDk, 3, { opacity: 0.7 }) +
    stroke(blob([[606, 740], [606, 880], [596, 1016]], false), C.creamDk, 3, { opacity: 0.7 }) +
    stroke(blob([[646, 740], [654, 880], [646, 1000]], false), C.creamDk, 3, { opacity: 0.55 }) +
    stroke(blob([[476, 1000], [500, 1030], [560, 1004], [612, 1018], [658, 992]], false), '#2f5aa0', 7, { opacity: 0.95 });
  const torso =
    shape(blob([[500, 476], [540, 446], [640, 444], [684, 470], [690, 560], [664, 720, 1], [516, 720, 1], [494, 560]]), 'url(#oCream)', lit) +
    stroke(blob([[540, 470], [532, 590], [528, 712]], false), C.creamDk, 3, { opacity: 0.6 }) +
    stroke(blob([[644, 470], [654, 590], [652, 712]], false), C.creamDk, 3, { opacity: 0.6 }) +
    stroke(blob([[508, 500], [502, 580], [524, 712]], false), '#2f5aa0', 5.5, { opacity: 0.9 }) +
    stroke(blob([[678, 494], [682, 580], [658, 712]], false), '#2f5aa0', 5.5, { opacity: 0.9 });
  // two linked rings: two lives, one oath
  const rings = (x, y, r, w, a, b) =>
    `<circle cx="${x - r * 0.62}" cy="${y}" r="${r}" fill="none" stroke="#0b1830" stroke-width="${w + 5}"/><circle cx="${x + r * 0.62}" cy="${y}" r="${r}" fill="none" stroke="#0b1830" stroke-width="${w + 5}"/>` +
    `<circle cx="${x - r * 0.62}" cy="${y}" r="${r}" fill="none" stroke="${a}" stroke-width="${w}"/><circle cx="${x + r * 0.62}" cy="${y}" r="${r}" fill="none" stroke="${b}" stroke-width="${w}"/>` +
    `<path d="M${f(x - r * 0.62 + r * Math.cos(-0.95))} ${f(y + r * Math.sin(-0.95))}A${r} ${r} 0 0 1 ${f(x - r * 0.62 + r * Math.cos(-0.1))} ${f(y + r * Math.sin(-0.1))}" fill="none" stroke="#0b1830" stroke-width="${w + 5}"/>` +
    `<path d="M${f(x - r * 0.62 + r * Math.cos(-1.05))} ${f(y + r * Math.sin(-1.05))}A${r} ${r} 0 0 1 ${f(x - r * 0.62 + r * Math.cos(0))} ${f(y + r * Math.sin(0))}" fill="none" stroke="${a}" stroke-width="${w}"/>`;
  const emblem = rings(592, 574, 24, 8, '#2f5aa0', '#5aa9f2');
  // the far side of the surcoat falls into shade
  const tabardShade =
    `<path d="${blob([[626, 470], [684, 474], [690, 560], [668, 720], [676, 860], [660, 1004], [612, 1028], [634, 860], [628, 700], [640, 560]])}" fill="#3a3424" opacity="0.3"/>` +
    `<path d="${poly([[512, 732], [668, 732], [672, 760], [508, 760]])}" fill="#1a140c" opacity="0.32" filter="url(#osoft4)"/>`;
  const belt =
    shape(poly([[512, 700], [668, 700], [670, 732], [510, 732]]), C.leather, lit) +
    shape(poly([[570, 694], [612, 694], [612, 738], [570, 738]]), 'url(#oSteelLt)', lit) +
    `<rect x="580" y="705" width="22" height="22" fill="#1a120c"/>` +
    shape(blob([[512, 730, 1], [556, 730, 1], [554, 846], [532, 870], [506, 846]]), 'url(#oSteel)', lit) +
    shape(blob([[628, 730, 1], [670, 730, 1], [678, 846], [654, 870], [630, 846]]), 'url(#oSteel)', lit) +
    rivet(524, 748) + rivet(544, 748) + rivet(640, 748) + rivet(660, 748) +
    stroke(blob([[586, 736], [580, 800], [590, 850]], false), '#05070c', 15) +
    stroke(blob([[586, 736], [580, 800], [590, 850]], false), C.leather, 10) +
    shape(poly([[580, 846], [600, 846], [598, 872], [590, 880], [582, 872]]), 'url(#oSteelLt)', { 'stroke-width': 2.5 });
  const neck = shape(limb([592, 398], [592, 450], 26, 30), '#86563a', { 'stroke-width': 2.5 });
  const gorget =
    shape(blob([[530, 424], [592, 446], [654, 424], [668, 470], [592, 498], [516, 470]]), 'url(#oSteel)', lit) +
    stroke(blob([[528, 456], [592, 480], [656, 456]], false), '#1c242c', 3) +
    circle(592, 486, 10, C.ribbon, { stroke: '#05070c', 'stroke-width': 2.5 }) +
    circle(589, 483, 3, '#dff1ff');
  const pauldron = m => {
    const X = x => (m === 1 ? x : 1184 - x),
      P = pts => pts.map(([x, y, c]) => [X(x), y, c]);
    return (
      shape(blob(P([[444, 500], [458, 448], [502, 426], [544, 444], [548, 500], [530, 548], [484, 562], [452, 544]])), 'url(#oSteel)', lit) +
      stroke(blob(P([[450, 512], [492, 530], [542, 508]]), false), '#1c242c', 3.5) +
      stroke(blob(P([[452, 480], [496, 496], [546, 474]]), false), '#1c242c', 3, { opacity: 0.6 }) +
      rivet(X(474), 524) +
      rivet(X(520), 524)
    );
  };
  const armL =
    `<path d="${limb([692, 474], [756, 602], 34, 29)}" fill="#3a444f" stroke="#05070c" stroke-width="3"/><path d="${limb([692, 474], [756, 602], 34, 29)}" fill="url(#omail)"/>` +
    shape(limb([756, 606], [812, 716], 29, 26), 'url(#oSteel)', lit);

  // the shield: light and quick, two linked rings on blue
  const shD = blob([[-124, -188, 1], [0, -204], [124, -188, 1], [130, -40], [94, 112], [0, 240, 1], [-94, 112], [-130, -40]]);
  const shIn = blob([[-106, -170, 1], [0, -184], [106, -170, 1], [112, -40], [80, 100], [0, 214, 1], [-80, 100], [-112, -40]]);
  const shield = g(
    g(`<path d="${shD}" fill="url(#oSteelLt)" stroke="#05070c" stroke-width="4" stroke-linejoin="round"/><path d="${shIn}" fill="url(#oShield)" stroke="#0b1830" stroke-width="3" stroke-linejoin="round"/>`, lit) +
      `<path d="${blob([[-100, -160], [-40, -172], [-30, 60], [-60, 110], [-100, -30]])}" fill="#ffffff" opacity="0.07"/>` +
      rings(0, -24, 50, 15, '#e2d8c2', '#d9b45a') +
      [[-114, -176], [114, -176], [121, -40], [-121, -40], [86, 106], [-86, 106], [0, 226], [0, -193]].map(([x, y]) => rivet(x, y, 4.6)).join('') +
      stroke(line([[-70, 120], [-30, 150]]), '#0b1830', 3, { opacity: 0.8 }) +
      stroke(line([[40, 70], [82, 40]]), '#0b1830', 3, { opacity: 0.8 }) +
      stroke(line([[42, 73], [82, 44]]), '#8fb0e0', 1.5, { opacity: 0.7 }),
    { transform: 'translate(858,776) rotate(7)' },
  );

  // the head: no helm, so her ward can always find her
  const eye = (x, y) =>
    `<path d="M${x - 14} ${y}Q${x} ${y - 11} ${x + 14} ${y - 1}Q${x} ${y + 8} ${x - 14} ${y}Z" fill="#f6f1e8"/>` +
    `<circle cx="${x + 2.5}" cy="${y - 1}" r="5.6" fill="#4a2c16"/><circle cx="${x + 2.5}" cy="${y - 1}" r="2.7" fill="#0a0604"/><circle cx="${x + 4.4}" cy="${y - 3.2}" r="1.6" fill="#fff"/>` +
    `<path d="M${x - 15} ${y + 1}Q${x} ${y - 13} ${x + 15} ${y - 2}" fill="none" stroke="#120d0b" stroke-width="3.2" stroke-linecap="round"/>`;
  const head = g(
    // the hair at the back, and a short tail in the wind
    shape(blob([[542, 300], [508, 294], [474, 308], [448, 298], [464, 324], [444, 344], [486, 340], [520, 354], [542, 358]]), C.hair, lit) +
      shape(blob([[540, 324], [554, 286], [596, 272], [636, 286], [650, 326], [646, 368], [628, 398], [598, 414], [566, 402], [546, 372]]), 'url(#oSkin)', { 'stroke-width': 3 }) +
      `<path d="${blob([[630, 296], [650, 328], [646, 368], [628, 398], [604, 412], [620, 372], [628, 336]])}" fill="#6e4530" opacity="0.45"/>` +
      `<path d="${blob([[543, 326], [551, 300], [559, 338], [556, 378], [548, 372]])}" fill="#9fd2ff" opacity="0.5"/>` +
      `<path d="M556 328Q570 316 588 322L587 328Q570 323 558 333Z" fill="#120d0b"/>` +
      `<path d="M604 322Q622 315 637 327L635 332Q620 322 605 328Z" fill="#120d0b"/>` +
      eye(573, 341) +
      eye(620, 340) +
      stroke(blob([[598, 346], [603, 364], [596, 374]], false), '#6e4530', 2.6) +
      `<path d="M592 376Q599 381 607 376" stroke="#5a3624" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
      `<path d="M585 391Q598 394 614 388" stroke="#4a261c" stroke-width="3.4" fill="none" stroke-linecap="round"/>` +
      `<path d="M591 399Q599 401 607 398" stroke="#7a4232" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.7"/>` +
      `<path d="${blob([[556, 384], [570, 402], [598, 414], [626, 400], [640, 380], [630, 404], [600, 420], [568, 408]])}" fill="#5a3624" opacity="0.35"/>` +
      stroke(line([[564, 314], [579, 360]]), '#e6bfa4', 2.2, { opacity: 0.85 }) +
      shape(blob([[536, 358], [528, 300], [548, 260], [596, 242], [642, 256], [664, 296], [660, 350], [650, 320], [630, 292], [598, 282], [566, 290], [550, 316], [548, 358]]), C.hair, lit) +
      stroke(blob([[556, 274], [596, 260], [638, 272]], false), '#3a2e28', 2.5, { opacity: 0.8 }) +
      stroke(blob([[546, 298], [566, 278], [596, 270]], false), '#3a2e28', 2.5, { opacity: 0.6 }) +
      stroke(blob([[545, 308], [596, 294], [654, 304]], false), '#05070c', 7.5) +
      stroke(blob([[545, 308], [596, 294], [654, 304]], false), C.ribbon, 4.5),
    { transform: 'translate(592,412) scale(1.12) translate(-592,-412)' },
  );

  // the sword, held upright: the way an oath is sworn
  const Hn = [514, 652],
    Tp = [466, 262],
    len = Math.hypot(Tp[0] - Hn[0], Tp[1] - Hn[1]),
    u = [(Tp[0] - Hn[0]) / len, (Tp[1] - Hn[1]) / len],
    p = [-u[1], u[0]],
    at = (a, b = 0) => [Hn[0] + u[0] * a + p[0] * b, Hn[1] + u[1] * a + p[1] * b];
  const sword =
    shape(poly([at(40, -13), at(len - 46, -9), at(len, 0), at(len - 46, 9), at(40, 13)]), 'url(#oBlade)', litS) +
    stroke(line([at(48, 0), at(len - 60, 0)]), '#56626f', 3, { opacity: 0.75 }) +
    stroke(line([at(46, -8), at(len - 50, -5)]), '#ffffff', 2, { opacity: 0.8 }) +
    shape(poly([at(28, -54), at(34, -60), at(42, -54), at(42, 54), at(34, 60), at(28, 54)]), 'url(#oSteelLt)', litS) +
    shape(poly([at(-44, -8), at(30, -8), at(30, 8), at(-44, 8)]), '#2a1d15') +
    circle(...at(-54), 13, C.steel, { stroke: '#05070c', 'stroke-width': 3 });
  const armR =
    `<path d="${limb([494, 474], [452, 626], 34, 29)}" fill="#3a444f" stroke="#05070c" stroke-width="3"/><path d="${limb([494, 474], [452, 626], 34, 29)}" fill="url(#omail)"/>` +
    shape(blob([[420, 620], [448, 600], [480, 612], [486, 648], [460, 670], [428, 656]]), 'url(#oSteelLt)', lit) +
    shape(limb([456, 644], [500, 660], 28, 25), 'url(#oSteel)', lit);
  const hand =
    shape(blob([[492, 636], [516, 626], [540, 638], [544, 668], [524, 686], [498, 682], [488, 660]]), 'url(#oSteel)', lit) +
    [504, 518, 532].map(x => stroke(line([[x, 640], [x - 3, 676]]), '#1c242c', 2.5)).join('');

  // ---------- the ribbon ----------
  const ribbon = (pts, w = 16) => {
    const d = blob(pts, false);
    return (
      `<path d="${d}" fill="none" stroke="#7cc4ff" stroke-width="${w + 26}" stroke-linecap="round" filter="url(#osoft)" opacity="0.6" style="mix-blend-mode:screen"/>` +
      stroke(d, '#0e2650', w + 6) +
      stroke(d, '#4f9eec', w) +
      stroke(d, '#c4e6ff', w * 0.36, { 'stroke-dasharray': '44 34', opacity: 0.95 })
    );
  };
  const ribbons =
    ribbon([[500, 690], [486, 738], [462, 786], [430, 812], [404, 816], [383, 803]], 15) +
    ribbon([[500, 690], [456, 656], [440, 606], [412, 566], [392, 520], [352, 486], [312, 452], [270, 424]], 15) +
    shape(poly([[274, 410], [236, 398], [256, 424], [232, 444], [276, 438]]), '#4f9eec', { 'stroke-width': 2.5, stroke: '#0e2650' }) +
    shape(blob([[486, 680], [502, 672], [516, 682], [514, 700], [498, 706], [486, 696]]), '#8fc9ff', { 'stroke-width': 2.5, stroke: '#0e2650' }) +
    shape(blob([[371, 795], [385, 789], [397, 799], [393, 813], [377, 815]]), '#8fc9ff', { 'stroke-width': 2.5, stroke: '#0e2650' }) +
    stroke(blob([[381, 811], [373, 835], [381, 857]], false), '#0e2650', 10) +
    stroke(blob([[381, 811], [373, 835], [381, 857]], false), '#4f9eec', 6);

  const body = [cape, g(staff + ward, { transform: 'translate(300,1356) scale(1.12) translate(-300,-1356)' }), legs, greaves, feet, skirt, torso, emblem, belt, armL, shield, neck, gorget, pauldron(-1), head, armR, pauldron(1), tabardShade, sword, hand].join('');

  const defs = `
${L.litFilter('olit', -0.6, -0.8, { glow: '#eaf4f6', glowOp: 0.5, w: 15, hw: 7 })}
${L.litFilter('olitS', -0.6, -0.8, { glow: '#ffffff', glowOp: 0.7, w: 5, hw: 3, blur: 0.6 })}
${L.rimFilter('rimMist', '#d5e6e8', 2)}
${L.flatFilter('owhite', '#ffffff')}
${L.blurFilter('osoft', 12)}
${L.blurFilter('osoft4', 5)}
${L.blurFilter('ofog', 40)}
<pattern id="omail" width="14" height="10" patternUnits="userSpaceOnUse"><path d="M0 5.5A3.5 3.5 0 0 0 7 5.5A3.5 3.5 0 0 0 14 5.5M-7 10.5A3.5 3.5 0 0 0 0 10.5M7 .5A3.5 3.5 0 0 0 14 .5M0 .5A3.5 3.5 0 0 0 7 .5" fill="none" stroke="#b9c6d4" stroke-width="1.6" opacity="0.7"/></pattern>
<linearGradient id="mistSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#172326"/><stop offset="0.45" stop-color="#4c6265"/><stop offset="0.74" stop-color="#8aa0a0"/><stop offset="0.8" stop-color="#5c7274"/><stop offset="1" stop-color="#101819"/></linearGradient>
<radialGradient id="mistSun"><stop offset="0" stop-color="#eef6f2" stop-opacity="0.85"/><stop offset="0.35" stop-color="#c9dcd8" stop-opacity="0.4"/><stop offset="1" stop-color="#c9dcd8" stop-opacity="0"/></radialGradient>
<linearGradient id="moor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3b3c"/><stop offset="0.3" stop-color="#172123"/><stop offset="1" stop-color="#0a0f10"/></linearGradient>
<radialGradient id="crysGlow"><stop offset="0" stop-color="#9ff0f6" stop-opacity="0.7"/><stop offset="1" stop-color="#9ff0f6" stop-opacity="0"/></radialGradient>
<radialGradient id="staffGlow"><stop offset="0" stop-color="#eaffc4" stop-opacity="0.9"/><stop offset="0.3" stop-color="#bfe88a" stop-opacity="0.4"/><stop offset="1" stop-color="#bfe88a" stop-opacity="0"/></radialGradient>
<radialGradient id="ribGlow"><stop offset="0" stop-color="#8fd0ff" stop-opacity="0.95"/><stop offset="0.5" stop-color="#5aa9f2" stop-opacity="0.4"/><stop offset="1" stop-color="#5aa9f2" stop-opacity="0"/></radialGradient>
<linearGradient id="oSteel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c3cfdc"/><stop offset="0.5" stop-color="#8393a6"/><stop offset="1" stop-color="#4a5664"/></linearGradient>
<linearGradient id="oSteelLt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef4fa"/><stop offset="1" stop-color="#7c8c9f"/></linearGradient>
<linearGradient id="oCream" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3ebd8"/><stop offset="1" stop-color="#a99e86"/></linearGradient>
<linearGradient id="oCape" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d4f86"/><stop offset="0.6" stop-color="#1c3560"/><stop offset="1" stop-color="#0f1f3c"/></linearGradient>
<linearGradient id="oShield" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34589a"/><stop offset="1" stop-color="#15294d"/></linearGradient>
<linearGradient id="oRobe" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#e2ddcd"/><stop offset="1" stop-color="#8a867a"/></linearGradient>
<linearGradient id="oSkin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c98f68"/><stop offset="1" stop-color="#94603f"/></linearGradient>
<linearGradient id="oBlade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f8fc"/><stop offset="0.5" stop-color="#a9b6c4"/><stop offset="1" stop-color="#66727f"/></linearGradient>
<linearGradient id="oForm" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.45"/><stop offset="0.5" stop-color="#808080" stop-opacity="0"/><stop offset="1" stop-color="#05090c" stop-opacity="0.55"/></linearGradient>
<g id="oathBody">${body}</g>
<mask id="oathMask"><use href="#oathBody" filter="url(#owhite)"/></mask>`;

  const figure = `
<use href="#oathBody" filter="url(#rimMist)" transform="translate(-4,-2)" opacity="0.4"/>
<use href="#oathBody" filter="url(#rimMist)" transform="translate(4,-2)" opacity="0.4"/>
<use href="#oathBody"/>
<rect width="${W}" height="${H}" fill="url(#oForm)" mask="url(#oathMask)" style="mix-blend-mode:soft-light"/>
<circle cx="440" cy="700" r="420" fill="url(#ribGlow)" mask="url(#oathMask)" style="mix-blend-mode:soft-light"/>
<rect width="${W}" height="${H}" filter="url(#brush)" mask="url(#oathMask)" style="mix-blend-mode:overlay" opacity="0.45"/>
${ribbons}`;
  const front = `
<circle cx="199" cy="473" r="150" fill="url(#staffGlow)" style="mix-blend-mode:screen"/>
${crystal(96, 1404, 1.1)}${crystal(1010, 1412, 0.8)}
<ellipse cx="420" cy="1400" rx="620" ry="60" fill="#c5d6d4" opacity="0.26" filter="url(#ofog)"/>
<ellipse cx="1000" cy="1360" rx="420" ry="50" fill="#c5d6d4" opacity="0.22" filter="url(#ofog)"/>`;

  const ink = '#eaf1f2',
    accent = '#9fd2ff';
  const icon = {
    oath: rings(0, 0, 19, 7, '#9fd2ff', '#e2d8c2'),
    behind:
      `<path d="M-6 -30H32V0Q32 22 13 34Q-6 22 -6 0Z" fill="#34589a" stroke="#c3cfdc" stroke-width="4" stroke-linejoin="round"/>` +
      `<circle cx="-24" cy="-6" r="8" fill="#e2d8c2"/><path d="M-36 30Q-36 6 -24 6Q-12 6 -12 30Z" fill="#e2d8c2"/>`,
    place:
      `<path d="M-26 -8A27 27 0 0 1 24 -12" fill="none" stroke="#9fd2ff" stroke-width="5" stroke-linecap="round"/><path d="M26 -26V-8H8Z" fill="#9fd2ff"/>` +
      `<path d="M26 8A27 27 0 0 1 -24 12" fill="none" stroke="#e2d8c2" stroke-width="5" stroke-linecap="round"/><path d="M-26 26V8H-8Z" fill="#e2d8c2"/>` +
      `<circle r="6" fill="#d9b45a"/>`,
  };
  if (o.parts) return { defs, back, figure, front, accent, ink };
  return L.sheet({
    name: 'The Oathsworn',
    sub: 'A GUARDIAN PATH OF STONEBRIDGE',
    quote: { q: '“I want the same number coming back.”', by: 'the guard at the portal' },
    accent,
    ink,
    defs,
    back,
    figure,
    front,
    icons: [
      { n: 'The Oath', d: ['Blows meant for her', 'ward land on her'], art: icon.oath },
      { n: 'Behind Me', d: ['Calls the monsters', 'off her ward'], art: icon.behind },
      { n: 'In Their Place', d: ['She takes the blow', 'that would kill'], art: icon.place },
    ],
    chips: ['#172326', '#24406e', '#8fa0b5', '#e2d8c2', '#5aa9f2'],
    notes: [
      L.callout(680, 296, 776, 262, ['No helm: her ward', 'can always find her'], ink),
      L.callout(334, 470, 300, 318, ['The ward’s ribbon,', 'tied hilt to wrist'], ink, 'end'),
      L.callout(206, 1040, 176, 1060, ['The one', 'she swore', 'to bring', 'home'], ink, 'end'),
      L.callout(900, 620, 836, 486, ['Two linked rings:', 'two lives, one oath'], ink),
    ],
  });
};
