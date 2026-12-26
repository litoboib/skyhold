// The houses' roofs in different colours: clay, slate, thatch, moss. The houses share a few models
// whose roofs are all nearly black, so from the town's camera they ran together. No picture and no
// more to draw: the paint's own shader tints what faces the sky, by where the house stands, so a
// house keeps its colour whether it is drawn alone or with the others (js/square3dsight.js).

// The colours, as the light they give back (linear, so they are darker on screen than they read).
const ROOFS = [
  [0.215, 0.11, 0.075], // clay
  [0.165, 0.098, 0.078], // old clay
  [0.105, 0.124, 0.145], // slate
  [0.19, 0.15, 0.095], // thatch
  [0.115, 0.125, 0.08], // moss
  [0.14, 0.115, 0.095], // oak shingle
];

const HEAD = 'varying float vSky;\nvarying float vHouse;\n';

function shade(/** @type {any} */ sh) {
  sh.vertexShader =
    HEAD +
    sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      mat4 house = modelMatrix;
      #ifdef USE_INSTANCING
        house = modelMatrix * instanceMatrix;
      #endif
      vSky = normalize( mat3( house ) * normal ).y;
      vec2 stands = floor( house[ 3 ].xz * 4.0 + 0.5 );
      vHouse = fract( sin( dot( mod( stands, 97.0 ), vec2( 12.9898, 78.233 ) ) ) * 437.58 );`,
    );
  // The roof's own light and dark stay (its tiles, moss and holes), in the house's colour. What is
  // flat (sills, chimney tops) and what stands upright (walls) keeps its picture as it is.
  sh.fragmentShader =
    HEAD +
    sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      float roof = smoothstep( 0.32, 0.45, vSky ) * ( 1.0 - smoothstep( 0.93, 0.98, vSky ) );
      float pick = floor( clamp( vHouse, 0.0, 0.999 ) * ${ROOFS.length}.0 );
      vec3 tile = ${ROOFS.map((c, i) => (i < ROOFS.length - 1 ? `pick < ${i}.5 ? ` : '') + `vec3( ${c.join(', ')} )`).join(' : ')};
      float light = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, tile * ( 0.35 + 9.0 * light ), roof * 0.85 );`,
    );
}

/** Whether a town model is one of the houses, whose roofs are coloured. */
export const ROOFED = /^house-/;
/** Gives a house's paint its coloured roof; its copies (one a house, that can fade) have it too. */
export function roofPaint(/** @type {any} */ paint) {
  paint.onBeforeCompile = shade;
  paint.clone = () => roofPaint(new paint.constructor().copy(paint));
  return paint;
}
