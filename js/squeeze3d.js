// Smaller pictures in the graphics chip's memory. A picture normally lies there with four bytes to
// a dot. Phones' chips can also read ASTC, a packed form with one byte to a dot, that keeps the
// picture (its edges and shades) as good as it was. Nothing extra is downloaded for it: the
// graphics chip itself packs each picture as it comes, in a few thousandths of a second.
//
// A chip that cannot read ASTC (most computers', a very old phone's), or one that packs a picture
// wrongly (the first one is looked at again), keeps the pictures as they are. So does a device that
// draws without a graphics chip: it has no such memory to spare, and packing would hold it up.
//
// How ASTC works: each square of 4 x 4 dots is 16 bytes: two colours, and for each dot how far it
// lies from one to the other: 8 steps, or 6 in pictures that are see-through (their colours take more
// room).

// How many bytes a square takes, and how long the packing tools stay open after the last picture.
const SQUARE = 16,
  REST = 4000;

// ASTC keeps five steps' three-way parts (0 to 2 each) in 8 bits, in an order of its own: this is
// what those 8 bits are for each of the 243 ways five parts can be.
function trits() {
  const out = Array(243).fill(-1),
    bit = (/** @type {number} */ v, /** @type {number} */ i) => (v >> i) & 1;
  for (let T = 0; T < 256; T++) {
    let C, t3, t4;
    if (((T >> 2) & 7) === 7) {
      C = (((T >> 5) & 7) << 2) | (T & 3);
      t3 = t4 = 2;
    } else {
      C = T & 31;
      if (((T >> 5) & 3) === 3) {
        t4 = 2;
        t3 = bit(T, 7);
      } else {
        t4 = bit(T, 7);
        t3 = (T >> 5) & 3;
      }
    }
    let t0, t1, t2;
    if ((C & 3) === 3) {
      t2 = 2;
      t1 = bit(C, 4);
      t0 = (bit(C, 3) << 1) | (bit(C, 2) & (1 - bit(C, 3)));
    } else if (((C >> 2) & 3) === 3) {
      t2 = t1 = 2;
      t0 = C & 3;
    } else {
      t2 = bit(C, 4);
      t1 = (C >> 2) & 3;
      t0 = (bit(C, 1) << 1) | (bit(C, 0) & (1 - bit(C, 1)));
    }
    const at = t0 + 3 * t1 + 9 * t2 + 27 * t3 + 81 * t4;
    if (out[at] < 0) out[at] = T;
  }
  return out;
}

const WHOLE = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`,
  // A dot as it is stored: 0 to 255, not the light it stands for.
  DOT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D pic;
uniform int level;
vec4 dot8(ivec2 at) {
  vec4 c = texelFetch(pic, min(at, textureSize(pic, level) - 1), level);
  vec3 s = mix(1.055 * pow(max(c.rgb, 1e-6), vec3(1.0 / 2.4)) - 0.055, c.rgb * 12.92,
    vec3(lessThanEqual(c.rgb, vec3(0.0031308))));
  return floor(vec4(s, c.a) * 255.0 + 0.5);
}
`,
  LOOK = `${DOT}
out vec4 seen;
void main() { seen = dot8(ivec2(gl_FragCoord.xy)) / 255.0; }`;
// One square of the picture in, its 16 bytes out.
const PACK = () => `${DOT}
uniform int top;
uniform bool through; // see-through: its alpha is packed too
out uvec4 square;
uint word[4]; // the 16 bytes
const uint TRITS[243] = uint[243](${trits()
  .map(n => n + 'u')
  .join()});
const float SIX[6] = float[6](0.0, 12.0, 25.0, 39.0, 52.0, 64.0);
const uint SIXTH[6] = uint[6](0u, 2u, 4u, 5u, 3u, 1u);
const float EIGHT[8] = float[8](0.0, 9.0, 18.0, 27.0, 37.0, 46.0, 55.0, 64.0);
vec4 px[16];
float part(int step) { return (through ? SIX[step] : EIGHT[step]) / 64.0; }
void put(int at, int bits, uint v) {
  int w = at >> 5, off = at & 31;
  word[w] |= v << off;
  if (off + bits > 32) word[w + 1] |= v >> (32 - off);
}
// The steps are stored from the far end, backwards.
void back(int at, int bits, uint v) {
  for (int i = 0; i < bits; i++) {
    int p = 127 - at - i;
    word[p >> 5] |= ((v >> i) & 1u) << (p & 31);
  }
}
void main() {
  ivec2 at = (ivec2(gl_FragCoord.xy) - ivec2(0, top)) * 4;
  vec4 mean = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    px[i] = dot8(at + ivec2(i & 3, i >> 2));
    if (!through) px[i].a = 255.0;
    mean += px[i] / 16.0;
  }
  // The line through the square's colours along which they differ most.
  mat4 m = mat4(0.0);
  for (int i = 0; i < 16; i++) m += outerProduct(px[i] - mean, px[i] - mean);
  int most = 0;
  for (int k = 1; k < 4; k++) if (m[k][k] > m[most][most]) most = k;
  vec4 line = m[most];
  for (int i = 0; i < 3; i++) {
    line = m * line;
    line /= max(1e-6, max(max(abs(line.x), abs(line.y)), max(abs(line.z), abs(line.w))));
  }
  line /= max(1e-6, length(line));
  float lo = 0.0, hi = 0.0;
  for (int i = 0; i < 16; i++) {
    float t = dot(px[i] - mean, line);
    lo = min(lo, t);
    hi = max(hi, t);
  }
  vec4 a = mean + line * lo, b = mean + line * hi, bestA = a, bestB = b;
  int steps[16], best[16];
  float least = 1e12;
  int last = through ? 5 : 7;
  // The nearest step for each dot, then the two colours that suit those steps best, and once again.
  for (int go = 0; go < 2; go++) {
    a = floor(clamp(a, 0.0, 255.0) + 0.5);
    b = floor(clamp(b, 0.0, 255.0) + 0.5);
    vec4 d = b - a, X = vec4(0.0), Y = vec4(0.0);
    float len = max(1e-6, dot(d, d)), off = 0.0, aa = 0.0, ab = 0.0, bb = 0.0;
    for (int i = 0; i < 16; i++) {
      float t = clamp(dot(px[i] - a, d) / len, 0.0, 1.0);
      int s = int(t * float(last) + 0.5);
      steps[i] = s;
      float w = part(s);
      vec4 e = px[i] - (a + d * w);
      off += dot(e, e);
      aa += (1.0 - w) * (1.0 - w);
      ab += (1.0 - w) * w;
      bb += w * w;
      X += px[i] * (1.0 - w);
      Y += px[i] * w;
    }
    if (off < least) {
      least = off;
      bestA = a;
      bestB = b;
      best = steps;
    }
    float det = aa * bb - ab * ab;
    if (det < 1e-4) break;
    a = (X * bb - Y * ab) / det;
    b = (Y * aa - X * ab) / det;
  }
  // The darker colour goes first (the other way round means something else in ASTC).
  bool turn = dot(bestB.rgb, vec3(1.0)) < dot(bestA.rgb, vec3(1.0));
  uvec4 A = uvec4(turn ? bestB : bestA), B = uvec4(turn ? bestA : bestB);
  for (int i = 0; i < 4; i++) word[i] = 0u;
  put(0, 11, through ? 0x43u : 0x53u);
  put(13, 4, through ? 12u : 8u);
  for (int k = 0; k < (through ? 4 : 3); k++) {
    put(17 + k * 16, 8, A[k]);
    put(25 + k * 16, 8, B[k]);
  }
  for (int i = 0; i < 16; i++) if (turn) best[i] = last - best[i];
  if (!through) {
    for (int i = 0; i < 16; i++) back(i * 3, 3, uint(best[i]));
  } else for (int five = 0; five < 4; five++) {
    uint low[5], all = 0u, k = 1u;
    for (int i = 0; i < 5; i++) {
      int n = five * 5 + i;
      uint v = n < 16 ? SIXTH[best[n]] : 0u;
      low[i] = v & 1u;
      all += (v >> 1) * k;
      k *= 3u;
    }
    uint T = TRITS[all];
    int p = five * 13;
    back(p, 3, low[0] | (T & 3u) << 1);
    if (five == 3) break;
    back(p + 3, 3, low[1] | (T >> 2 & 3u) << 1);
    back(p + 6, 2, low[2] | (T >> 4 & 1u) << 1);
    back(p + 8, 3, low[3] | (T >> 5 & 3u) << 1);
    back(p + 11, 2, low[4] | (T >> 7) << 1);
  }
  square = uvec4(word[0], word[1], word[2], word[3]);
}`;

// What packs them: a small WebGL context of its own, so that the game's is never disturbed. It is let
// go when no picture has come for a while.
/** @type {{ gl: WebGL2RenderingContext, ext: any, pack: any, look: any, checked: boolean } | null} */
let tools = null,
  closing = 0;
/** Pictures packed, and why this device keeps its pictures as they are ('' while it does not); soft:
 * pack without a graphics chip too (for the tests, whose machines have none). */
export const SQUEEZE = { done: 0, why: '', soft: false };

function program(/** @type {WebGL2RenderingContext} */ gl, /** @type {string} */ code) {
  const p = gl.createProgram();
  for (const [kind, src] of /** @type {[number, string][]} */ ([
    [gl.VERTEX_SHADER, WHOLE],
    [gl.FRAGMENT_SHADER, code],
  ])) {
    const s = gl.createShader(kind);
    if (!s) throw new Error('no shader');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error('the packing shader failed: ' + gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw new Error('the packing shader failed: ' + gl.getProgramInfoLog(p));
  return {
    p,
    at: Object.fromEntries(
      ['pic', 'level', 'top', 'through'].map(n => [n, gl.getUniformLocation(p, n)]),
    ),
  };
}
function open() {
  const gl = document.createElement('canvas').getContext('webgl2', {
      antialias: false,
      depth: false,
      alpha: false,
    }),
    ext = gl && gl.getExtension('WEBGL_compressed_texture_astc');
  const named = gl && gl.getExtension('WEBGL_debug_renderer_info'),
    chip = gl && String(gl.getParameter(named ? named.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (!SQUEEZE.soft && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip || ''))
    throw new Error('this device has no graphics chip');
  if (!gl || !ext) throw new Error('this device has no ASTC');
  gl.bindVertexArray(gl.createVertexArray());
  gl.disable(gl.DITHER);
  return { gl, ext, pack: program(gl, PACK()), look: program(gl, LOOK), checked: false };
}
function close() {
  if (tools) tools.gl.getExtension('WEBGL_lose_context')?.loseContext();
  tools = null;
}
// Draws into a new picture of w x h dots of a kind, and reads it back.
function drawInto(
  /** @type {WebGL2RenderingContext} */ gl,
  /** @type {number} */ w,
  /** @type {number} */ h,
  /** @type {boolean} */ squares,
  /** @type {() => void} */ paint,
) {
  const to = gl.createTexture(),
    fb = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, to);
  gl.texStorage2D(gl.TEXTURE_2D, 1, squares ? gl.RGBA32UI : gl.RGBA8, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
  gl.activeTexture(gl.TEXTURE0);
  paint();
  const out = new Uint8Array(w * h * (squares ? SQUARE : 4));
  if (squares)
    gl.readPixels(0, 0, w, h, gl.RGBA_INTEGER, gl.UNSIGNED_INT, new Uint32Array(out.buffer));
  else gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
  gl.deleteFramebuffer(fb);
  gl.deleteTexture(to);
  const bad = gl.getError();
  if (bad || gl.isContextLost()) throw new Error('packing a picture failed: ' + bad);
  return out;
}
// Level n of the picture bound now, as its dots.
function dots(/** @type {any} */ t, /** @type {number} */ n, /** @type {any} */ size) {
  const { gl, look } = t;
  return drawInto(gl, size.width, size.height, false, () => {
    gl.useProgram(look.p);
    gl.uniform1i(look.at.pic, 0);
    gl.uniform1i(look.at.level, n);
    gl.viewport(0, 0, size.width, size.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
}
// The levels of a picture (its full size, half of it, and so on down to one dot), packed.
function squeezed(
  /** @type {any} */ t,
  /** @type {any} */ image,
  /** @type {boolean} */ flip,
  /** @type {boolean} */ through,
) {
  const { gl, ext, pack } = t,
    W = image.width,
    H = image.height,
    n = Math.floor(Math.log2(Math.max(W, H))) + 1,
    levels = Array.from({ length: n }, (_, i) => ({
      width: Math.max(1, W >> i),
      height: Math.max(1, H >> i),
      data: new Uint8Array(0),
    })),
    across = Math.ceil(W / 4),
    rows = levels.map(l => Math.ceil(l.height / 4)),
    tops = rows.map((_, i) => rows.slice(0, i).reduce((a, b) => a + b, 0)),
    from = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, from);
  // As three.js would send it: the same smaller copies come of it.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texStorage2D(gl.TEXTURE_2D, n, gl.SRGB8_ALPHA8, W, H);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_NEAREST);
  const all = drawInto(gl, across, tops[n - 1] + rows[n - 1], true, () => {
    gl.useProgram(pack.p);
    gl.uniform1i(pack.at.pic, 0);
    gl.uniform1i(pack.at.through, through ? 1 : 0);
    levels.forEach((l, i) => {
      gl.uniform1i(pack.at.level, i);
      gl.uniform1i(pack.at.top, tops[i]);
      gl.viewport(0, tops[i], Math.ceil(l.width / 4), rows[i]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  });
  levels.forEach((l, i) => {
    const wide = Math.ceil(l.width / 4) * SQUARE;
    l.data = new Uint8Array(wide * rows[i]);
    for (let y = 0; y < rows[i]; y++) {
      const at = (tops[i] + y) * across * SQUARE;
      l.data.set(all.subarray(at, at + wide), y * wide);
    }
  });
  // The first picture is unpacked again by the chip and compared, at a small size.
  if (!t.checked) {
    const i = Math.max(0, n - 7),
      l = levels[i],
      was = dots(t, i, l),
      again = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, again);
    gl.compressedTexImage2D(
      gl.TEXTURE_2D,
      0,
      ext.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR,
      l.width,
      l.height,
      0,
      l.data,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    const now = dots(t, 0, l);
    gl.deleteTexture(again);
    let far = 0;
    for (let k = 0; k < was.length; k++) if (k % 4 < 3 || through) far += Math.abs(was[k] - now[k]);
    far /= was.length;
    if (!(far < 8)) throw new Error('packed pictures come out wrong here (' + far + ')');
    t.checked = true;
  }
  gl.deleteTexture(from);
  return levels;
}

// three.js' name for ASTC in squares of 4 x 4 (RGBA_ASTC_4x4_Format).
const ASTC = 0x93b0;
// Pictures whose bytes the browser keeps. (Those are never freed: see once.)
/** @type {Map<any, Blob>} */
const away = new Map();
/** Gives every such picture its bytes again, to be sent afresh: the graphics memory was lost. */
export async function refill() {
  for (const [tex, blob] of [...away]) {
    const all = new Uint8Array(await blob.arrayBuffer()),
      { width, height } = tex.image;
    let at = 0;
    tex.mipmaps = [];
    for (
      let w = width, h = height;
      at < all.length;
      w = Math.max(1, w >> 1), h = Math.max(1, h >> 1)
    ) {
      const size = Math.ceil(w / 4) * Math.ceil(h / 4) * SQUARE;
      tex.mipmaps.push({ width: w, height: h, data: all.subarray(at, (at += size)) });
    }
    tex.onUpdate = () => {
      tex.mipmaps = [];
      tex.onUpdate = null;
    };
    tex.needsUpdate = true;
  }
}
/**
 * Packs a picture for the graphics chip, before it is first drawn, and returns it; where that cannot
 * be done it stays as it is. (The same object, not a new one: three.js names each new one by
 * Math.random, which would change who walks by in a test that repeats its randomness.)
 * through: it is see-through in places. once: nothing will send it to a chip a second time (it is
 * never freed and used again, nor shown by a second renderer), so its bytes leave the game's memory
 * once sent. The browser keeps them (on disk, if it likes) for refill().
 * @param {any} tex @param {{ through?: boolean, once?: boolean }} [o]
 */
export function squeeze(tex, o = {}) {
  const image = tex && tex.image;
  if (SQUEEZE.why || !image || !image.width || tex.isCompressedTexture) return tex;
  if (tex.colorSpace !== THREE.SRGBColorSpace || !tex.generateMipmaps) return tex;
  let levels;
  try {
    tools = tools || open();
    levels = squeezed(tools, image, tex.flipY, !!o.through);
  } catch (e) {
    SQUEEZE.why = e.message || 'unknown';
    close();
    return tex;
  }
  clearTimeout(closing);
  closing = window.setTimeout(close, REST);
  // (three.js neither turns a packed picture over nor makes its smaller copies: both are done.)
  Object.assign(tex, {
    isCompressedTexture: true,
    image: { width: image.width, height: image.height },
    mipmaps: levels,
    format: ASTC,
    flipY: false,
    generateMipmaps: false,
    needsUpdate: true,
  });
  if (o.once)
    tex.onUpdate = () => {
      away.set(tex, new Blob(levels.map(l => l.data)));
      tex.mipmaps = [];
      tex.onUpdate = null;
    };
  SQUEEZE.done++;
  return tex;
}
