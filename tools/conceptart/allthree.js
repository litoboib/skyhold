// All three paths side by side, on one wide picture for a phone held sideways.
const L = require('./lib');
const { f, text } = L;

module.exports = function triptych() {
  const PW = 800,
    PH = 1230,
    TW = 2400,
    TH = 1350;
  const parts = [
    { p: require('./lamplighter')({ parts: true }), name: 'The Lamplighter', tag: 'Nothing in the light is missed', cx: 672 },
    { p: require('./gatekeeper')({ parts: true }), name: 'The Gatekeeper', tag: 'Whoever strikes him is hurt back', cx: 660 },
    { p: require('./oathsworn')({ parts: true }), name: 'The Oathsworn', tag: 'Takes the blows meant for another', cx: 556 },
  ];
  const vw = 950,
    vy = 60,
    vh = 1460;
  const panels = parts
    .map(
      (q, i) =>
        `<svg x="${i * PW}" y="0" width="${PW}" height="${PH}" viewBox="${f(q.cx - vw / 2)} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid slice">${q.p.back}${q.p.figure}${q.p.front}</svg>` +
        `<rect x="${i * PW}" y="0" width="${PW}" height="${PH}" fill="url(#pvig)"/>`,
    )
    .join('');
  const labels = parts
    .map(
      (q, i) =>
        text(i * PW + PW / 2, PH + 62, q.name, { class: 'title', 'font-size': 58, fill: q.p.accent, 'text-anchor': 'middle' }) +
        text(i * PW + PW / 2, PH + 100, q.tag, { class: 'body', 'font-size': 25, fill: '#e9e2d4', 'text-anchor': 'middle', opacity: 0.8 }),
    )
    .join('');
  const rules = [1, 2].map(i => `<rect x="${i * PW - 3}" y="0" width="6" height="${TH}" fill="#05070c"/><rect x="${i * PW - 0.75}" y="0" width="1.5" height="${TH}" fill="#c9a24e" opacity="0.6"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${TW} ${TH}" width="${TW}" height="${TH}">
<defs>${L.baseDefs()}${parts.map(q => q.p.defs).join('')}
<radialGradient id="pvig" cx="0.5" cy="0.5" r="0.78"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></radialGradient>
<linearGradient id="ptop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070c" stop-opacity="0.88"/><stop offset="1" stop-color="#05070c" stop-opacity="0"/></linearGradient>
<linearGradient id="pbot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070c" stop-opacity="0"/><stop offset="1" stop-color="#05070c" stop-opacity="0.95"/></linearGradient>
</defs>
<rect width="${TW}" height="${TH}" fill="#07090d"/>
${panels}
<rect width="${TW}" height="${PH}" filter="url(#grain)" opacity="0.5" style="mix-blend-mode:overlay"/>
<rect x="0" y="0" width="${TW}" height="150" fill="url(#ptop)"/>
<rect x="0" y="${PH - 90}" width="${TW}" height="90" fill="url(#pbot)"/>
<rect x="0" y="${PH}" width="${TW}" height="${TH - PH}" fill="#07090d"/>
<rect x="0" y="${PH}" width="${TW}" height="1.5" fill="#c9a24e" opacity="0.55"/>
${rules}
${text(TW / 2, 70, 'Three Guardian paths of Stonebridge', { class: 'title', 'font-size': 60, fill: '#f0dcae', 'text-anchor': 'middle', style: 'paint-order:stroke', stroke: '#05070c', 'stroke-width': 6 })}
${labels}
</svg>`;
};
