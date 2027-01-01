// The Gatekeeper: a walking gatehouse. The shield is one leaf of the town gate, spikes, hinges and all.
const L = require('./lib');
const { W, H, blob, poly, line, limb, shape, stroke, circle, ellipse, g, f, rr, text } = L;

module.exports = function gatekeeper(o = {}) {
  L.setSeed(7);
  const C = {
    iron: '#4c545f',
    ironDk: '#23282f',
    ironHi: '#b7c2cf',
    rust: '#8a4a22',
    cloth: '#6e2b1c',
    leather: '#3c2a1e',
    oak: '#6a4a2c',
    oakLt: '#7b5935',
    oakDk: '#3c2818',
    brass: '#b58a3a',
    brassHi: '#f0d08a',
  };
  const lit = { filter: 'url(#glit)' },
    litS = { filter: 'url(#glitS)' };
  const pyramid = (x, y, s, tones = ['#cdd6e0', '#8c96a3', '#4b535e', '#20252b']) =>
    `<path d="M${x - s} ${y - s}L${x + s} ${y - s}L${x} ${y}Z" fill="${tones[0]}"/>` +
    `<path d="M${x - s} ${y - s}L${x} ${y}L${x - s} ${y + s}Z" fill="${tones[1]}"/>` +
    `<path d="M${x + s} ${y - s}L${x + s} ${y + s}L${x} ${y}Z" fill="${tones[2]}"/>` +
    `<path d="M${x - s} ${y + s}L${x} ${y}L${x + s} ${y + s}Z" fill="${tones[3]}"/>` +
    `<rect x="${x - s}" y="${y - s}" width="${2 * s}" height="${2 * s}" fill="none" stroke="#05070c" stroke-width="2.5" stroke-linejoin="round"/>` +
    circle(x - 1, y - 1, Math.max(1.6, s * 0.13), '#ffffff', { opacity: 0.9 });
  const rivet = (x, y, r = 4.5) => circle(x, y, r, '#aab4c0', { stroke: '#05070c', 'stroke-width': 1.5 }) + circle(x - r * 0.3, y - r * 0.3, r * 0.35, '#ffffff', { opacity: 0.7 });

  // ---------- backdrop: the town gate at dusk, seen from outside ----------
  const AX = 600,
    AT = 205,
    AR = 300,
    AS = AT + AR;
  const archD = `M${AX - AR} 1262V${AS}A${AR} ${AR} 0 0 1 ${AX + AR} ${AS}V1262Z`;
  const stones = [];
  for (let y = 60; y < 1262; y += 74) {
    let x = -rr(0, 150);
    while (x < W) {
      const w = rr(120, 200),
        v = Math.round(rr(-5, 6));
      stones.push(`<rect x="${f(x)}" y="${y}" width="${f(w - 3)}" height="71" rx="5" fill="rgb(${30 + v},${33 + v},${41 + v})" stroke="#0a0c10" stroke-width="3"/>`);
      if (L.rnd() < 0.3) stones.push(`<path d="M${f(x + 8)} ${y + 6}h${f(w - 24)}" stroke="#5b6472" stroke-width="2" opacity="0.32" stroke-linecap="round"/>`);
      x += w;
    }
  }
  const crenels = [40, 250, 460, 670, 880, 1090].map(x => `<rect x="${x}" y="40" width="96" height="78" fill="#1f2937"/>`).join('');
  // the ring of stones round the arch
  const ring = [];
  for (let i = 0; i < 15; i++) {
    const a0 = Math.PI + (i / 15) * Math.PI,
      a1 = Math.PI + ((i + 1) / 15) * Math.PI,
      r1 = AR,
      r2 = AR + (i === 7 ? 74 : 54),
      P = (a, r) => [AX + Math.cos(a) * r, AS + Math.sin(a) * r],
      v = Math.round(rr(-5, 6));
    ring.push(`<path d="${poly([P(a0, r1), P(a1, r1), P(a1, r2), P(a0, r2)])}" fill="rgb(${52 + v},${55 + v},${62 + v})" stroke="#0a0c10" stroke-width="3" stroke-linejoin="round"/>`);
  }
  for (let y = AS; y < 1262; y += 94)
    for (const x of [AX - AR - 54, AX + AR]) ring.push(`<rect x="${x}" y="${y}" width="54" height="91" fill="rgb(50,53,60)" stroke="#0a0c10" stroke-width="3"/>`);
  const roofs = (yy, col, op) => {
    const pts = [[280, 1262]];
    let x = 280;
    while (x < 920) {
      const w = rr(60, 120),
        top = yy + rr(-40, 40);
      pts.push([x, top + 50], [x + w / 2, top], [x + w, top + 50]);
      x += w;
    }
    pts.push([920, 1262]);
    return `<path d="${poly(pts)}" fill="${col}" opacity="${op}"/>`;
  };
  const bars = [];
  for (let x = 330; x <= 870; x += 45) bars.push(`<path d="M${x - 7} ${AT}V358L${x} 386L${x + 7} 358V${AT}Z" fill="#0d0907"/>`);
  bars.push(`<rect x="300" y="286" width="600" height="13" fill="#0d0907"/><rect x="300" y="338" width="600" height="13" fill="#0d0907"/>`);
  const inside = `<g clip-path="url(#archClip)">
<rect x="280" y="180" width="640" height="1090" fill="url(#townGlow)"/>
${roofs(880, '#a65f28', 0.55)}
<path d="M470 900L486 700L502 900Z" fill="#a65f28" opacity="0.55"/>
${roofs(990, '#6b3616', 0.8)}
<ellipse cx="600" cy="1130" rx="420" ry="130" fill="#ffc98a" opacity="0.35" filter="url(#gfog)"/>
<path d="M300 180H414V1236L300 1262Z" fill="#120c08"/>
<path d="M414 300V1236" stroke="#ffb060" stroke-width="3.5" opacity="0.85"/>
<path d="M300 560H414M300 860H414M300 1120H414" stroke="#2a1c12" stroke-width="16"/>
${bars.join('')}
</g>`;
  const torch = (x, y) =>
    circle(x, y - 30, 280, 'url(#torchGlow)', { style: 'mix-blend-mode:screen' }) +
    stroke(line([[x, y + 76], [x, y + 6]]), '#05070c', 16) +
    stroke(line([[x, y + 76], [x, y + 6]]), '#2a1d15', 9) +
    shape(poly([[x - 22, y + 8], [x + 22, y + 8], [x + 14, y + 34], [x - 14, y + 34]]), '#1c1f25', { 'stroke-width': 2.5 }) +
    `<path d="M${x} ${y + 10}C${x - 34} ${y - 6} ${x - 22} ${y - 44} ${x - 4} ${y - 88}C${x + 2} ${y - 56} ${x + 30} ${y - 40} ${x + 22} ${y - 8}C${x + 18} ${y + 6} ${x + 8} ${y + 10} ${x} ${y + 10}Z" fill="#ff9a2e" stroke="#b8470c" stroke-width="2"/>` +
    `<path d="M${x} ${y + 6}C${x - 16} ${y - 4} ${x - 10} ${y - 26} ${x - 2} ${y - 52}C${x + 4} ${y - 30} ${x + 14} ${y - 22} ${x + 10} ${y - 6}C${x + 8} ${y + 2} ${x + 4} ${y + 6} ${x} ${y + 6}Z" fill="#ffe28a"/>`;
  const back = `
<rect width="${W}" height="${H}" fill="#1f2937"/>
<rect x="0" y="60" width="${W}" height="1210" fill="#20242c"/>
${stones.join('')}
${crenels}
<rect x="0" y="60" width="${W}" height="1210" fill="url(#wallShade)"/>
${ring.join('')}
${inside}
<path d="${archD}" fill="none" stroke="#0a0c10" stroke-width="5"/>
${torch(150, 660)}
${torch(1136, 610)}
<path d="M0 1258H${W}V${H}H0Z" fill="#101318"/>
${L.paving({ y0: 1262, h0: 27, grow: 1.21, wide: [2.1, 3.3], cx: 600, cy: 1330, rx: 600, ry: 330, base: [21, 22, 27], tint: [150, 86, 34], shine: '#ffc98a', round: 0.16 })}
<ellipse cx="600" cy="1290" rx="430" ry="120" fill="url(#spill)" style="mix-blend-mode:screen"/>
<path d="${poly([[380, 1424], [1040, 1424], [1200, 1600], [200, 1600]])}" fill="#020306" opacity="0.72" filter="url(#gsoft)"/>`;

  // ---------- the figure ----------
  const legs = shape(limb([494, 800], [462, 1060], 58, 46), 'url(#gIron)', lit) + shape(limb([606, 800], [646, 1054], 58, 46), 'url(#gIron)', lit);
  const greaves =
    shape(limb([462, 1090], [444, 1326], 46, 38), 'url(#gIron)', lit) +
    shape(limb([648, 1084], [674, 1322], 46, 38), 'url(#gIron)', lit) +
    stroke(line([[452, 1110], [438, 1310]]), C.ironHi, 3, { opacity: 0.35 }) +
    stroke(line([[640, 1104], [664, 1306]]), C.ironHi, 3, { opacity: 0.35 });
  const knee = (x, y) =>
    shape(blob([[x - 50, y - 8], [x - 34, y - 42], [x, y - 52], [x + 34, y - 42], [x + 50, y - 8], [x + 36, y + 34], [x, y + 46], [x - 36, y + 34]]), 'url(#gIronLt)', lit) +
    pyramid(x, y - 4, 15);
  const feet =
    shape(blob([[404, 1316], [486, 1314], [494, 1390], [488, 1432, 1], [344, 1432, 1], [340, 1408], [370, 1382]]), 'url(#gIron)', lit) +
    shape(blob([[634, 1312], [716, 1310], [748, 1382], [796, 1406], [804, 1430, 1], [642, 1430, 1], [634, 1388]]), 'url(#gIron)', lit) +
    stroke(blob([[384, 1378], [430, 1392], [492, 1388]], false), '#14181d', 3.5) +
    stroke(blob([[360, 1402], [420, 1414], [490, 1410]], false), '#14181d', 3.5) +
    stroke(blob([[636, 1388], [700, 1392], [750, 1384]], false), '#14181d', 3.5) +
    stroke(blob([[638, 1410], [720, 1414], [786, 1404]], false), '#14181d', 3.5);
  const skirtD = blob([[428, 760, 1], [670, 760, 1], [694, 900], [666, 946], [548, 962], [430, 946], [402, 900]]);
  const skirt = shape(skirtD, '#2c3138', lit) + `<path d="${skirtD}" fill="url(#mail)"/>`;
  const tassets =
    shape(blob([[426, 768, 1], [506, 768, 1], [502, 884], [462, 918], [420, 884]]), 'url(#gIron)', lit) +
    shape(blob([[590, 768, 1], [670, 768, 1], [676, 884], [634, 918], [594, 884]]), 'url(#gIron)', lit) +
    rivet(444, 790) +
    rivet(488, 790) +
    rivet(608, 790) +
    rivet(652, 790);
  const tabard =
    shape(blob([[498, 770, 1], [598, 770, 1], [606, 1000], [594, 1100, 1], [572, 1078, 1], [548, 1108, 1], [524, 1080, 1], [502, 1102, 1], [490, 1000]]), 'url(#gCloth)', lit) +
    stroke(line([[512, 786], [506, 1080]]), '#3d140b', 3, { opacity: 0.7 }) +
    stroke(line([[584, 786], [590, 1080]]), '#3d140b', 3, { opacity: 0.7 }) +
    stroke(blob([[548, 800], [544, 940], [548, 1090]], false), '#3d140b', 3, { opacity: 0.5 });
  const torso = shape(blob([[430, 500], [480, 462], [616, 462], [668, 496], [686, 600], [672, 750, 1], [424, 750, 1], [410, 600]]), 'url(#gIron)', lit);
  const bands = [566, 640, 706]
    .map(
      (y, i) =>
        stroke(blob([[416 + i * 3, y], [548, y + 18], [680 - i * 3, y]], false), '#14181d', 4.5) +
        stroke(blob([[418 + i * 3, y + 6], [548, y + 24], [678 - i * 3, y + 6]], false), C.ironHi, 2, { opacity: 0.32 }) +
        [436, 474, 622, 660].map(x => rivet(x, y - 12 + Math.abs(x - 548) * -0.02, 4)).join(''),
    )
    .join('');
  const keyhole =
    shape(blob([[548, 530], [586, 544], [590, 592], [548, 634], [506, 592], [510, 544]]), 'url(#gBrass)', lit) +
    circle(548, 574, 11, '#0a0806') +
    `<path d="M541 578L536 610H560L555 578Z" fill="#0a0806"/>`;
  const belt =
    shape(poly([[424, 742], [672, 742], [674, 782], [422, 782]]), C.leather, lit) +
    [446, 476, 620, 650].map(x => rivet(x, 762, 5)).join('') +
    shape(poly([[510, 738], [586, 738], [586, 786], [510, 786]]), 'url(#gIronLt)', lit) +
    `<rect x="522" y="754" width="52" height="15" rx="4" fill="#14181d"/>` +
    circle(562, 761, 8, '#aab4c0', { stroke: '#05070c', 'stroke-width': 2 });
  const key =
    `<circle cx="452" cy="806" r="17" fill="none" stroke="#05070c" stroke-width="13"/><circle cx="452" cy="806" r="17" fill="none" stroke="${C.brass}" stroke-width="7"/>` +
    shape(poly([[446, 824], [458, 824], [458, 930], [446, 930]]), C.brass, { 'stroke-width': 2.5 }) +
    shape(poly([[458, 894], [480, 894], [480, 908], [470, 908], [470, 916], [480, 916], [480, 930], [458, 930]]), C.brassHi, { 'stroke-width': 2.5 });
  const gorgetD = blob([[464, 424], [548, 448], [632, 424], [658, 488], [548, 524], [438, 488]]);
  const gorget = shape(gorgetD, '#2c3138', lit) + `<path d="${gorgetD}" fill="url(#mail)"/>`;
  const pauldron = m => {
    const X = x => (m === 1 ? x : 1096 - x),
      P = pts => pts.map(([x, y, c]) => [X(x), y, c]);
    return (
      shape(poly(P([[386, 454], [350, 386], [412, 436]])), 'url(#gIronLt)', lit) +
      shape(blob(P([[348, 526], [368, 458], [430, 428], [490, 450], [498, 526], [474, 590], [410, 610], [360, 586]])), 'url(#gIron)', lit) +
      stroke(blob(P([[356, 546], [410, 568], [484, 540]]), false), '#14181d', 4.5) +
      stroke(blob(P([[358, 552], [410, 574], [482, 546]]), false), C.ironHi, 2, { opacity: 0.3 }) +
      shape(poly(P([[490, 468], [414, 472], [384, 486], [414, 500], [490, 504]])), '#1c2026', { 'stroke-width': 2.5 }) +
      [472, 442, 412].map(x => rivet(X(x), 486, 4.5)).join('')
    );
  };
  const armL = shape(limb([690, 556], [736, 690], 44, 38), 'url(#gIron)', lit);

  // the sword, planted: he is not going anywhere
  const sx = 298;
  const sword =
    shape(poly([[sx - 25, 990], [sx + 25, 990], [sx + 23, 1376], [sx, 1424], [sx - 23, 1376]]), 'url(#gBlade)', litS) +
    stroke(line([[sx, 1000], [sx, 1364]]), '#39424c', 6, { opacity: 0.8 }) +
    stroke(line([[sx - 16, 998], [sx - 15, 1372]]), '#eef3f8', 2.2, { opacity: 0.7 }) +
    stroke(line([[sx + 8, 1180], [sx + 20, 1194]]), '#1c2026', 2.5) +
    stroke(line([[sx - 20, 1250], [sx - 10, 1262]]), '#1c2026', 2.5) +
    shape(poly([[sx - 9, 900], [sx + 9, 900], [sx + 9, 966], [sx - 9, 966]]), '#2a1d15') +
    [914, 928, 942, 956].map(y => stroke(line([[sx - 9, y], [sx + 9, y - 6]]), '#6b4a30', 2.5)).join('') +
    shape(poly([[sx - 66, 964], [sx + 66, 964], [sx + 66, 990], [sx - 66, 990]]), 'url(#gIronDk)', litS) +
    circle(sx - 68, 977, 16, C.iron, { stroke: '#05070c', 'stroke-width': 3 }) +
    circle(sx + 68, 977, 16, C.iron, { stroke: '#05070c', 'stroke-width': 3 }) +
    rivet(sx, 977, 6);
  const armR =
    shape(limb([408, 560], [346, 700], 44, 38), 'url(#gIron)', lit) +
    shape(limb([344, 706], [306, 850], 38, 33), 'url(#gIron)', lit) +
    stroke(line([[336, 730], [304, 840]]), C.ironHi, 3, { opacity: 0.3 }) +
    shape(blob([[304, 672], [344, 658], [384, 674], [388, 718], [348, 744], [308, 726]]), 'url(#gIronLt)', lit) +
    pyramid(346, 700, 12);
  const gauntlet =
    shape(blob([[262, 872], [300, 854], [338, 870], [344, 904], [322, 926], [278, 926], [256, 904]]), 'url(#gIron)', lit) +
    [276, 298, 320].map(x => stroke(line([[x, 884], [x - 2, 922]]), '#14181d', 3)).join('') +
    shape(limb([316, 826], [306, 860], 38, 37), 'url(#gIronLt)', lit);

  const helmTop = [484, 532, 580].map(x => shape(poly([[x, 272], [x + 32, 272], [x + 32, 304], [x, 304]]), 'url(#gIronLt)', lit)).join('');
  const helm =
    helmTop +
    shape(blob([[476, 300, 1], [620, 300, 1], [628, 380], [614, 432], [548, 456], [482, 432], [468, 380]]), 'url(#gIron)', lit) +
    shape(poly([[470, 296], [626, 296], [626, 320], [470, 320]]), 'url(#gIronDk)', lit) +
    [486, 517, 548, 579, 610].map(x => rivet(x, 308, 4.2)).join('') +
    `<rect x="490" y="338" width="116" height="58" rx="6" fill="#05070a" stroke="#05070c" stroke-width="3"/>` +
    circle(519, 368, 9, '#ff9a3c', { opacity: 0.35, filter: 'url(#gsoft4)' }) +
    circle(577, 368, 9, '#ff9a3c', { opacity: 0.35, filter: 'url(#gsoft4)' }) +
    circle(519, 368, 3.6, '#ffc27a') +
    circle(577, 368, 3.6, '#ffc27a') +
    [504, 533, 563, 592].map(x => `<path d="M${x - 5} 332V398L${x} 414L${x + 5} 398V332Z" fill="#8b96a4" stroke="#05070c" stroke-width="2.2" stroke-linejoin="round"/>`).join('') +
    shape(poly([[541, 320], [555, 320], [555, 452], [541, 452]]), 'url(#gIronLt)', { 'stroke-width': 2.5 }) +
    shape(poly([[486, 346], [610, 346], [610, 357], [486, 357]]), 'url(#gIronLt)', { 'stroke-width': 2.2 }) +
    [0, 1, 2].map(i => [0, 1].map(j => circle(576 + i * 12, 420 + j * 11 - i * 2, 2.6, '#05070a')).join('')).join('') +
    [0, 1, 2].map(i => [0, 1].map(j => circle(520 - i * 12, 420 + j * 11 - i * 2, 2.6, '#05070a')).join('')).join('');

  // ---- the gate ----
  const SX = 704,
    SY = 296,
    SW = 320,
    SH = 1116;
  const leafD = `M${SX} ${SY + 340}A${SW} 340 0 0 1 ${SX + SW} ${SY}V${SY + SH}H${SX}Z`;
  const inLeaf = (x, y, m = 0) =>
    x >= SX + m && x <= SX + SW - m && y <= SY + SH - m && (y >= SY + 340 || ((x - (SX + SW)) / (SW - m)) ** 2 + ((y - (SY + 340)) / (340 - m)) ** 2 <= 1);
  const boards = [];
  for (let i = 0; i < 5; i++) {
    const x = SX + i * 64;
    boards.push(`<rect x="${x}" y="${SY}" width="64" height="${SH}" fill="${i % 2 ? C.oak : C.oakLt}"/>`);
    for (let k = 0; k < 6; k++) {
      const gx = x + rr(8, 56);
      boards.push(stroke(blob([[gx, SY + rr(0, 200)], [gx + rr(-6, 6), SY + 400], [gx + rr(-6, 6), SY + 760], [gx + rr(-4, 4), SY + SH]], false), C.oakDk, rr(1.2, 2.8), { opacity: f(rr(0.3, 0.65)) }));
    }
    if (i % 2 === 0) {
      const kx = x + rr(18, 46),
        ky = SY + rr(440, 1040);
      boards.push(ellipse(kx, ky, 9, 15, '#33210f', { stroke: '#1c120a', 'stroke-width': 2 }));
    }
    boards.push(`<path d="M${x} ${SY}V${SY + SH}" stroke="#170e07" stroke-width="5.5"/>`);
  }
  const strapY = [760, 1010, 1260];
  const straps = strapY
    .map(
      y =>
        [30, 92, 154, 216].map(dx => stroke(line([[SX + dx, y + 22], [SX + dx + rr(-4, 4), y + 22 + rr(40, 110)]]), C.rust, rr(2.5, 5), { opacity: 0.42 })).join('') +
        shape(poly([[SX, y - 22], [SX + 232, y - 22], [SX + 254, y - 40], [SX + 288, y], [SX + 254, y + 40], [SX + 232, y + 22], [SX, y + 22]]), 'url(#gIronDk)', { 'stroke-width': 3 }) +
        stroke(line([[SX + 4, y - 16], [SX + 228, y - 16]]), C.ironHi, 2, { opacity: 0.4 }) +
        [30, 92, 154, 216].map(dx => rivet(SX + dx, y, 6)).join(''),
    )
    .join('');
  const studs = [];
  for (const y of [392, 482, 572, 662, 860, 938, 1108, 1186, 1340])
    for (const x of [750, 808, 866, 924, 982]) {
      if (!inLeaf(x, y, 46)) continue;
      if (Math.abs(x - 895) < 80 && Math.abs(y - 528) < 72) continue;
      if (Math.hypot(x - 866, y - 902) < 84) continue;
      studs.push(pyramid(x, y, 19));
    }
  const hatch =
    `<rect x="847" y="488" width="96" height="80" rx="4" fill="#05070a" stroke="#05070c" stroke-width="3"/>` +
    [871, 895, 919].map(x => `<rect x="${x - 4}" y="488" width="8" height="80" fill="#8b96a4" stroke="#05070c" stroke-width="2"/>`).join('') +
    `<rect x="839" y="480" width="112" height="96" rx="6" fill="none" stroke="url(#gIronLt)" stroke-width="10"/>` +
    `<rect x="834" y="475" width="122" height="106" rx="8" fill="none" stroke="#05070c" stroke-width="2.5"/>` +
    [[844, 485], [946, 485], [844, 571], [946, 571]].map(([x, y]) => rivet(x, y, 3.6)).join('');
  const knocker =
    circle(866, 872, 25, '#5a636f', { stroke: '#05070c', 'stroke-width': 3 }) +
    rivet(866, 872, 7) +
    `<circle cx="866" cy="920" r="43" fill="none" stroke="#05070c" stroke-width="17"/><circle cx="866" cy="920" r="43" fill="none" stroke="#6f7986" stroke-width="10"/>` +
    `<path d="M832 896A43 43 0 0 1 880 879" fill="none" stroke="#dfe7f0" stroke-width="3" stroke-linecap="round" opacity="0.8"/>`;
  const frameRivets = [];
  for (let y = 340; y < SY + SH - 20; y += 86) frameRivets.push(rivet(SX + SW - 12, y, 5));
  for (let y = 700; y < SY + SH - 20; y += 86) frameRivets.push(rivet(SX + 12, y, 5));
  for (let x = SX + 50; x < SX + SW - 20; x += 72) frameRivets.push(rivet(x, SY + SH - 12, 5));
  for (const d of [192, 206, 220, 234, 248, 262]) {
    const a = (d * Math.PI) / 180;
    frameRivets.push(rivet(SX + SW + Math.cos(a) * (SW - 12), SY + 340 + Math.sin(a) * (340 - 12), 5));
  }
  const edgeSpike = (px, py, nx, ny, len = 62, half = 24) => {
    const tx = -ny,
      ty = nx;
    return shape(poly([[px + tx * half - nx * 6, py + ty * half - ny * 6], [px + nx * len, py + ny * len], [px - tx * half - nx * 6, py - ty * half - ny * 6]]), 'url(#gIronLt)', lit);
  };
  const spikes = [];
  for (const y of [400, 566, 732, 898, 1064, 1230, 1372]) spikes.push(edgeSpike(SX + SW, y, 1, 0));
  for (const d of [228, 252]) {
    const a = (d * Math.PI) / 180,
      px = SX + SW + Math.cos(a) * SW,
      py = SY + 340 + Math.sin(a) * 340,
      n = [Math.cos(a) / SW, Math.sin(a) / 340],
      nl = Math.hypot(n[0], n[1]);
    spikes.push(edgeSpike(px, py, n[0] / nl, n[1] / nl));
  }
  spikes.push(edgeSpike(SX + SW - 26, SY, 0, -1, 58, 22));
  const knuckles = strapY
    .map(y => shape(`M${SX - 44} ${y - 34}h40v68h-40a8 8 0 0 1 -8 -8v-52a8 8 0 0 1 8 -8Z`, 'url(#gIronDk)', lit) + circle(SX - 26, y, 8, '#05070a') + rivet(SX - 26, y - 22, 3.5) + rivet(SX - 26, y + 22, 3.5))
    .join('');
  const pin = stroke(blob([[SX - 26, 724], [SX - 30, 692], [SX - 48, 670]], false), '#05070c', 13) + stroke(blob([[SX - 26, 724], [SX - 30, 692], [SX - 48, 670]], false), '#6f7986', 7);
  const arrow = (x, y, a, len) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      ex = x + c * len,
      ey = y + s * len,
      n = [-s, c];
    return (
      stroke(line([[x, y], [ex, ey]]), '#05070c', 7.5) +
      stroke(line([[x, y], [ex, ey]]), '#8a6a44', 3.5) +
      [0, 13, 26]
        .map(
          k =>
            `<path d="M${f(ex - c * k)} ${f(ey - s * k)}l${f(n[0] * 12 + c * 11)} ${f(n[1] * 12 + s * 11)}M${f(ex - c * k)} ${f(ey - s * k)}l${f(-n[0] * 12 + c * 11)} ${f(-n[1] * 12 + s * 11)}" stroke="#d8d2c2" stroke-width="3" stroke-linecap="round" fill="none"/>`,
        )
        .join('') +
      circle(x, y, 5, '#1c120a')
    );
  };
  const scratches =
    [0, 20, 40].map(k => stroke(line([[924 + k, 1134 - k * 0.3], [962 + k, 1222 - k * 0.3]]), '#1c120a', 6, { opacity: 0.8 }) + stroke(line([[925 + k, 1136 - k * 0.3], [961 + k, 1218 - k * 0.3]]), '#c7a070', 2.4, { opacity: 0.9 })).join('') +
    stroke(line([[760, 1060], [800, 1150]]), '#c7a070', 2.2, { opacity: 0.6 });
  const leaf =
    shape(poly([[SX, SY + 340], [SX - 16, SY + 356], [SX - 16, SY + SH], [SX, SY + SH]]), C.oakDk) +
    g(
      `<g clip-path="url(#leafClip)">${boards.join('')}<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#leafShade)"/>` +
        `<ellipse cx="${SX + SW / 2}" cy="${SY + SH}" rx="220" ry="70" fill="#1a130d" opacity="0.7" filter="url(#gsoft)"/>` +
        `<path d="${leafD}" fill="none" stroke="url(#gIron)" stroke-width="46"/><path d="${leafD}" fill="none" stroke="#05070c" stroke-width="2.5" transform="translate(0,0)" opacity="0"/></g>` +
        `<path d="${leafD}" fill="none" stroke="#05070c" stroke-width="4" stroke-linejoin="round"/>`,
      lit,
    ) +
    straps +
    studs.join('') +
    hatch +
    knocker +
    scratches +
    frameRivets.join('') +
    spikes.join('') +
    knuckles +
    pin +
    arrow(938, 1084, -0.85, 96) +
    arrow(792, 1146, -2.15, 84);

  const dark = (d, op = 0.38) => `<path d="${d}" fill="#04060a" opacity="${op}" filter="url(#gsoft4)"/>`;
  const body = [
    legs, greaves, knee(462, 1064), knee(646, 1058), feet, skirt, tassets, tabard,
    dark(poly([[424, 782], [672, 782], [676, 812], [420, 812]]), 0.45),
    torso, bands, keyhole, belt, key, gorget,
    dark(blob([[470, 452], [548, 476], [626, 452], [640, 486], [548, 512], [456, 486]]), 0.5),
    armL, pauldron(-1),
    dark(poly([[646, 660], [704, 640], [704, 1410], [656, 1410]]), 0.42),
    leaf, sword, armR,
    dark(blob([[352, 586], [410, 606], [452, 584], [440, 640], [380, 650]]), 0.45),
    gauntlet, pauldron(1), helm,
  ].join('');

  // the goblins, seen from behind: small, mean and never alone
  const gob = (x, y, s, spear, flip = 1) => {
    const P = (dx, dy) => [x + dx * s * flip, y + dy * s];
    const d =
      blob([P(-74, 170), P(-70, 84), P(-40, 44), P(-36, 12), P(-30, -18), P(-12, -32), P(12, -32), P(30, -18), P(36, 12), P(40, 44), P(70, 84), P(74, 170)]) +
      poly([P(-30, -12), P(-98, -40), P(-34, 16)]) +
      poly([P(30, -12), P(98, -40), P(34, 16)]);
    let out = `<path d="${d}" fill="#06070a" stroke="#d9772a" stroke-width="2.2" stroke-opacity="0.55" stroke-linejoin="round"/>`;
    if (spear) {
      const a = P(88, 180),
        b = P(70, -190);
      out =
        stroke(line([a, b]), '#06070a', 7 * s) +
        `<path d="${poly([[b[0] - 13 * s, b[1] + 6 * s], [b[0] + 2 * s * flip, b[1] - 52 * s], [b[0] + 13 * s, b[1] + 6 * s]])}" fill="#06070a" stroke="#d9772a" stroke-width="2" stroke-opacity="0.6"/>` +
        out;
    }
    return out;
  };
  const goblins = [gob(40, 1352, 1.05, true), gob(122, 1262, 1.25, true, -1), gob(204, 1376, 0.9, false), gob(1188, 1372, 1.0, true, -1), gob(1128, 1286, 1.15, false, -1)].join('');
  const embers = Array.from({ length: 46 }, () => {
    const left = L.rnd() < 0.5,
      x = (left ? 150 : 1136) + rr(-120, 120),
      y = rr(200, 640);
    return circle(x, y, rr(1, 2.6), '#ffb45a', { opacity: f(rr(0.25, 0.9)) });
  }).join('');

  const defs = `
${L.litFilter('glit', -0.55, -0.83, { glow: '#d5e2f2', glowOp: 0.5, w: 16, hw: 7 })}
${L.litFilter('glitS', -0.55, -0.83, { glow: '#ffffff', glowOp: 0.6, w: 5, hw: 3, blur: 0.6 })}
${L.rimFilter('rimWarm', '#ff9a3c', 2.2)}
${L.flatFilter('gwhite', '#ffffff')}
${L.blurFilter('gsoft', 12)}
${L.blurFilter('gsoft4', 5)}
${L.blurFilter('gfog', 40)}
<clipPath id="archClip"><path d="${archD}"/></clipPath>
<clipPath id="leafClip"><path d="${leafD}"/></clipPath>
<pattern id="mail" width="16" height="11" patternUnits="userSpaceOnUse"><path d="M0 6A4 4 0 0 0 8 6A4 4 0 0 0 16 6M-8 11.5A4 4 0 0 0 0 11.5M8 .5A4 4 0 0 0 16 .5M0 .5A4 4 0 0 0 8 .5" fill="none" stroke="#98a3b0" stroke-width="1.7" opacity="0.75"/></pattern>
<radialGradient id="townGlow" cx="0.5" cy="0.52" r="0.62"><stop offset="0" stop-color="#ffdca0"/><stop offset="0.38" stop-color="#f49a44"/><stop offset="0.75" stop-color="#8a3d14"/><stop offset="1" stop-color="#2a130a"/></radialGradient>
<radialGradient id="torchGlow"><stop offset="0" stop-color="#ffb45a" stop-opacity="0.8"/><stop offset="0.35" stop-color="#e8741c" stop-opacity="0.3"/><stop offset="1" stop-color="#e8741c" stop-opacity="0"/></radialGradient>
<radialGradient id="spill"><stop offset="0" stop-color="#ffb45a" stop-opacity="0.6"/><stop offset="1" stop-color="#ffb45a" stop-opacity="0"/></radialGradient>
<linearGradient id="wallShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070c" stop-opacity="0.55"/><stop offset="0.5" stop-color="#05070c" stop-opacity="0.1"/><stop offset="1" stop-color="#05070c" stop-opacity="0.5"/></linearGradient>
<linearGradient id="gIron" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6e7886"/><stop offset="0.5" stop-color="#474f5a"/><stop offset="1" stop-color="#282d34"/></linearGradient>
<linearGradient id="gIronLt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a3aebb"/><stop offset="1" stop-color="#4c545f"/></linearGradient>
<linearGradient id="gIronDk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d434c"/><stop offset="1" stop-color="#191c21"/></linearGradient>
<linearGradient id="gBrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f0d08a"/><stop offset="1" stop-color="#8a6422"/></linearGradient>
<linearGradient id="gCloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c3220"/><stop offset="1" stop-color="#3f160c"/></linearGradient>
<linearGradient id="gBlade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c9d4df"/><stop offset="0.5" stop-color="#8b97a4"/><stop offset="1" stop-color="#4f5964"/></linearGradient>
<linearGradient id="leafShade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0b0" stop-opacity="0.16"/><stop offset="0.45" stop-color="#000" stop-opacity="0.05"/><stop offset="1" stop-color="#000" stop-opacity="0.5"/></linearGradient>
<linearGradient id="gForm" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#dfeaf7" stop-opacity="0.5"/><stop offset="0.45" stop-color="#808080" stop-opacity="0"/><stop offset="1" stop-color="#05070c" stop-opacity="0.6"/></linearGradient>
<g id="gateBody">${body}</g>
<mask id="gateMask"><use href="#gateBody" filter="url(#gwhite)"/></mask>`;

  const figure = `
<use href="#gateBody" filter="url(#rimWarm)" transform="translate(-7,-2)" opacity="0.95"/>
<use href="#gateBody" filter="url(#rimWarm)" transform="translate(7,-2)" opacity="0.95"/>
<use href="#gateBody"/>
<rect width="${W}" height="${H}" fill="url(#gForm)" mask="url(#gateMask)" style="mix-blend-mode:soft-light"/>
<rect width="${W}" height="${H}" filter="url(#brush)" mask="url(#gateMask)" style="mix-blend-mode:overlay" opacity="0.5"/>`;
  const front = `
${embers}
<ellipse cx="600" cy="1330" rx="900" ry="70" fill="#8a96a8" opacity="0.2" filter="url(#gfog)"/>
${goblins}
<ellipse cx="200" cy="1440" rx="520" ry="70" fill="#8a96a8" opacity="0.16" filter="url(#gfog)"/>`;

  const ink = '#ece4d8',
    accent = '#f2a35c';
  const icon = {
    spikes:
      [-22, 0, 22].map((x, i) => `<path d="M${x - 11} 22L${x} ${i === 1 ? -30 : -16}L${x + 11} 22Z" fill="#aab4c0" stroke="#14181d" stroke-width="2.5" stroke-linejoin="round"/><path d="M${x} ${i === 1 ? -30 : -16}L${x + 11} 22H${x}Z" fill="#5a636f"/>`).join('') +
      `<path d="M-36 24H36" stroke="#f2a35c" stroke-width="4" stroke-linecap="round"/>`,
    drop:
      [-22, -7.5, 7.5, 22].map(x => `<path d="M${x - 4.5} -30V14L${x} 26L${x + 4.5} 14V-30Z" fill="#aab4c0" stroke="#14181d" stroke-width="2"/>`).join('') +
      `<path d="M-30 -22H30M-30 -4H30" stroke="#aab4c0" stroke-width="5"/><path d="M-30 -22H30M-30 -4H30" stroke="#14181d" stroke-width="1" opacity="0.5"/>`,
    holds:
      `<path d="M-28 28V-6A28 28 0 0 1 28 -6V28Z" fill="#7b5935" stroke="#aab4c0" stroke-width="5" stroke-linejoin="round"/><path d="M0 -34V28" stroke="#14181d" stroke-width="3"/>` +
      `<path d="M-28 2H28M-28 18H28" stroke="#2b3038" stroke-width="4"/><circle cx="0" cy="6" r="6" fill="#f0d08a" stroke="#14181d" stroke-width="2"/>`,
  };
  if (o.parts) return { defs, back, figure, front, accent, ink };
  return L.sheet({
    name: 'The Gatekeeper',
    sub: 'A GUARDIAN PATH OF STONEBRIDGE',
    quote: { q: '“I hit a goblin with a gate hinge. Good hinge.”', by: 'Brannoc Thorne, blacksmith' },
    accent,
    ink,
    defs,
    back,
    figure,
    front,
    icons: [
      { n: 'Spikes', d: ['Whoever strikes him', 'is hurt back'], art: icon.spikes },
      { n: 'Drop the Gate', d: ['Breaks a cast and', 'pins them in place'], art: icon.drop },
      { n: 'The Gate Holds', d: ['He will not fall', 'while it stands'], art: icon.holds },
    ],
    chips: ['#23282f', '#4c545f', '#a3aebb', '#6a4a2c', '#c2602a'],
    notes: [
      L.callout(474, 352, 398, 300, ['Helm barred like', 'a portcullis'], ink, 'end'),
      L.callout(884, 330, 800, 206, ['A leaf of the town gate,', 'hinges and all'], ink),
      L.callout(446, 872, 236, 770, ['Key to', 'the gate'], ink, 'end'),
      L.callout(272, 1072, 208, 990, ['Sword planted:', 'he does not', 'step back'], ink, 'end'),
    ],
  });
};
