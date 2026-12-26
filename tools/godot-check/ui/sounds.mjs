// Records the game's sounds for Godot: godot/ui/made/sounds/*.wav. js/audio.js, the one place they are kept, plays each
// of them once in a browser, into a recording instead of the loudspeaker; Godot plays the recordings.
//   node tools/godot-check/ui/sounds.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../../../', import.meta.url),
  to = new URL('godot/ui/made/sounds/', root),
  RATE = 22050;
const table = (/** @type {string} */ file, /** @type {string} */ from) => {
  const s = readFileSync(new URL(file, root), 'utf8'),
    all = s.slice(s.indexOf(from));
  return [...all.slice(0, all.indexOf('\n};')).matchAll(/^ {2}'?([\w: ]+?)'?: \[/gm)].map(
    m => m[1],
  );
};
const KEYS = [
  ...['tap', 'win', 'lose', 'birds', 'crickets', 'murmur', 'liberate', 'bells', 'cheer'],
  ...table('js/audio.js', 'const BLOWS'),
  ...table('js/classskillsound.js', 'export const CLASS_SOUNDS'),
];
const server = createServer((q, r) => {
  const f = new URL('.' + (q.url || '/').split('?')[0], root);
  if (q.url === '/') return r.setHeader('content-type', 'text/html').end('<!doctype html>');
  try {
    const is = extname(f.pathname) === '.js' ? 'text/javascript' : 'application/octet-stream';
    r.setHeader('content-type', is).end(readFileSync(f));
  } catch {
    r.writeHead(404).end();
  }
}).listen(0);
await new Promise(f => server.once('listening', f));
const browser = await chromium.launch(),
  page = await browser.newPage();
await page.goto(`http://localhost:${/** @type {any} */ (server.address()).port}/`);
const heard = await page.evaluate(
  async ({ keys, rate }) => {
    /** @type {any} */
    let tape;
    const lay = () => (tape = new OfflineAudioContext(1, rate * 12, rate));
    // (js/audio.js keeps the one it makes: this one hands everything on to the tape that is in.)
    /** @type {any} */ (window).AudioContext = class {
      constructor() {
        return new Proxy(
          {},
          {
            get: (_, k) => {
              if (k === 'state') return 'running';
              const v = tape[k];
              return typeof v === 'function' ? v.bind(tape) : v;
            },
          },
        );
      }
    };
    // (Only these three: the whole game would have to start for the rest.)
    const [{ sfx }, { SET }] = await Promise.all(
      ['/js/audio.js', '/js/settings.js'].map(f => import(f)),
    );
    Object.assign(SET, { muted: false, master: 100, sfx: 100 });
    const wave = async (/** @type {string} */ k) => {
      lay();
      let first = 0;
      const make = tape.createOscillator.bind(tape);
      tape.createOscillator = () => {
        const o = make(),
          set = o.frequency.setValueAtTime.bind(o.frequency);
        o.frequency.setValueAtTime = (/** @type {number} */ f, /** @type {number} */ at) => {
          first = first || f;
          return set(f, at);
        };
        return o;
      };
      sfx(k);
      return { first, tape };
    };
    /** @type {Record<string, string>} */
    const out = {};
    for (const k of keys) {
      const { first, tape: full } = await wave(k);
      // A blow is a little higher or lower each time, in a round of seven: on to its beginning again.
      if (first && (await wave(k)).first !== first) for (let i = 0; i < 5; i++) await wave(k);
      const data = (await full.startRendering()).getChannelData(0);
      let end = data.length;
      while (end && Math.abs(data[end - 1]) < 1e-4) end--;
      const pcm = new Int16Array(data.subarray(0, end)).map((_, i) =>
        Math.round(Math.max(-1, Math.min(1, data[i])) * 32767),
      );
      let s = '';
      for (const b of new Uint8Array(pcm.buffer)) s += String.fromCharCode(b);
      out[k] = btoa(s);
    }
    return out;
  },
  { keys: KEYS, rate: RATE },
);
await browser.close();
server.close();
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
let long = 0;
for (const [k, s] of Object.entries(heard)) {
  const pcm = Buffer.from(s, 'base64'),
    head = Buffer.alloc(44);
  if (pcm.length < RATE / 50) throw new Error(`nothing is heard of ${k}`);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + pcm.length, 4);
  head.write('WAVEfmt ', 8);
  [16, 1 | (1 << 16), RATE, RATE * 2, 2 | (16 << 16)].forEach((v, i) =>
    head.writeUInt32LE(v, 16 + i * 4),
  );
  head.write('data', 36);
  head.writeUInt32LE(pcm.length, 40);
  writeFileSync(
    new URL(k.replace(':', '-').replaceAll(' ', '_') + '.wav', to),
    Buffer.concat([head, pcm]),
  );
  long += pcm.length / 2 / RATE;
}
console.log(`${KEYS.length} sounds, ${long.toFixed(1)} s`);
