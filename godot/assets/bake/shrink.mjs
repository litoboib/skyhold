// The owner's own models, made light enough for a phone: each original in godot/assets/models/ (30 to 150 MB, never
// committed) becomes a small copy in godot/assets/packs/, in the same folder, which is committed. bake.js calls this
// first; by itself: node godot/assets/bake/shrink.mjs. An original that has not changed is not shrunk again (its copy
// remembers which one it came from), and a copy whose original is not here stays as it is.
// As scripts/packs.mjs and scripts/townpacks.mjs do for today's game: only the colour picture is kept, triangles are
// taken away until the model is as light as the one it replaces (or as others in its folder), and all is squeezed.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath, pathToFileURL } from 'url';
import {
  dedup,
  dequantize,
  meshopt,
  prune,
  quantize,
  resample,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { glbIO } from '../../../scripts/glb.mjs';
import { windowGlow } from '../../../scripts/townwindows.mjs';

const { ownFolders } = createRequire(import.meta.url)('./places.js'),
  HERE = path.dirname(fileURLToPath(import.meta.url)),
  GAME = path.join(HERE, '../../../assets/packs'),
  // Triangles, picture size, and how far a corner may move (a share of the model's size), for a new model.
  SIZE = {
    champions: { tris: 10000, px: 1024, off: 0.01 },
    monsters: { tris: 10000, px: 1024, off: 0.01 },
    characters: { tris: 10000, px: 1024, off: 0.01 },
    buildings: { tris: 8000, px: 1024, off: 0.014 },
    props: { tris: 2000, px: 512, off: 0.03 },
    gear: { tris: 1500, px: 512, off: 0.02 },
  },
  GLOWS = ['goblin-lookout'], // (made with a picture of what its lantern lights up; what others bring as such is of no use)
  LIMIT = 400 * 1024, // (the most a model may be to download, as in today's game)
  RULES = 1, // (one more when what is done here changes: then all are shrunk again)
  CREASE = Math.cos((48 * Math.PI) / 180);

export const pieces = doc =>
    doc
      .getRoot()
      .listMeshes()
      .flatMap(m => m.listPrimitives()),
  count = doc =>
    pieces(doc).reduce(
      (n, p) => n + (p.getIndices() || p.getAttribute('POSITION')).getCount() / 3,
      0,
    );

export function lighter(prim, want, off, keep = false) {
  const flat = (name, k) => {
      const a = prim.getAttribute(name),
        out = new Float32Array(prim.getAttribute('POSITION').getCount() * k),
        el = [];
      if (a) for (let i = 0; i < a.getCount(); i++) out.set(a.getElement(i, el).slice(0, k), i * k);
      return out;
    },
    [idx] = MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(prim.getIndices().getArray()),
      flat('POSITION', 3),
      3,
      flat('TEXCOORD_0', 2),
      2,
      [1.5, 1.5], // (how much it matters that the picture does not slip)
      null,
      Math.max(1, Math.round(want)) * 3,
      off,
      keep ? [] : ['Prune'], // (keep: nothing that hangs together may go altogether)
    );
  prim.getIndices().setArray(idx);
}

// Which way each corner faces the light: the mean of the faces that meet there, but for those round a sharp edge.
export function relight(doc, prim) {
  const pos = prim.getAttribute('POSITION'),
    idx = prim.getIndices().getArray(),
    at = Array.from({ length: pos.getCount() }, (_, i) => pos.getElement(i, [])),
    key = at.map(p => p.map(v => v.toFixed(5)).join()),
    own = at.map(() => [0, 0, 0]),
    meet = new Map(),
    unit = v => v.map(x => x / (Math.hypot(...v) || 1));
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [at[idx[i]], at[idx[i + 1]], at[idx[i + 2]]],
      u = b.map((v, k) => v - a[k]),
      w = c.map((v, k) => v - a[k]),
      f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      face = { f, u: unit(f) };
    for (const v of [idx[i], idx[i + 1], idx[i + 2]]) {
      f.forEach((x, j) => (own[v][j] += x));
      if (!meet.has(key[v])) meet.set(key[v], []);
      meet.get(key[v]).push(face);
    }
  }
  const out = new Float32Array(at.length * 3);
  own.forEach((sum0, v) => {
    const mine = unit(sum0),
      sum = [0, 0, 0];
    for (const { f, u } of meet.get(key[v]) || [])
      if (u[0] * mine[0] + u[1] * mine[1] + u[2] * mine[2] > CREASE)
        f.forEach((x, j) => (sum[j] += x));
    out.set(sum.some(Boolean) ? unit(sum) : mine, v * 3);
  });
  prim.setAttribute(
    'NORMAL',
    doc.createAccessor().setType('VEC3').setArray(out).setBuffer(doc.getRoot().listBuffers()[0]),
  );
}

export async function shrink(from, to) {
  await Promise.all([MeshoptSimplifier.ready, MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = (await glbIO()).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  for (const folder of ownFolders(from))
    for (const f of fs.readdirSync(path.join(from, folder)).filter(f => f.endsWith('.glb'))) {
      const raw = fs.readFileSync(path.join(from, folder, f)),
        file = path.join(to, folder, f),
        mark = `${RULES}-${crypto.createHash('sha1').update(raw).digest('hex')}`;
      if (fs.existsSync(file)) {
        const old = await io.readAsJSON(file);
        if (old.json.asset.extras?.from === mark) continue;
      }
      const doc = await io.readBinary(new Uint8Array(raw)),
        kind = SIZE[folder.split('/')[1]],
        before = count(doc),
        twin = ['', 'town-', 'town-npc-'].map(p => path.join(GAME, p + f)).find(fs.existsSync),
        tris = twin ? count(await io.read(twin)) : kind.tris;
      for (const m of doc.getRoot().listMaterials()) {
        m.setNormalTexture(null).setOcclusionTexture(null);
        m.setMetallicRoughnessTexture(null);
        if (!GLOWS.includes(f.slice(0, -4))) m.setEmissiveTexture(null);
      }
      // (The light's directions are split at every seam and would stop the triangles from joining.)
      for (const p of pieces(doc))
        for (const a of ['NORMAL', 'TANGENT', 'TEXCOORD_1']) p.setAttribute(a, null);
      await doc.transform(prune(), dedup(), dequantize(), weld(), resample());
      for (const p of pieces(doc)) {
        if (before > tris) lighter(p, (tris * p.getIndices().getCount()) / 3 / before, kind.off);
        relight(doc, p);
      }
      const after = count(doc);
      // (Windows that light up in the evening, found in the picture as for the town's other buildings.)
      const glow = folder.endsWith('/buildings') && (await windowGlow(doc, f.slice(0, -4)));
      if (glow)
        doc
          .getRoot()
          .listMaterials()[0]
          .setEmissiveTexture(
            doc.createTexture('glow').setImage(glow.image).setMimeType('image/webp'),
          )
          .setEmissiveFactor([1, 1, 1]);
      doc.getRoot().getAsset().extras = { from: mark };
      await doc.transform(prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
      const shape = await io.writeBinary(doc);
      let glb = Buffer.alloc(0);
      // (The largest picture that keeps the file small enough.)
      for (const px of [1024, 768, 512, 384].filter(px => px <= kind.px)) {
        const pic = await io.readBinary(shape);
        await pic.transform(
          textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [px, px], quality: 80 }),
        );
        glb = Buffer.from(await io.writeBinary(pic));
        if (glb.length <= LIMIT) break;
      }
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, glb);
      console.log(
        `${folder}/${f}: ${(raw.length / 1e6).toFixed(1)} MB -> ${Math.round(glb.length / 1024)} KB, ` +
          `${Math.round(before)} -> ${Math.round(after)} triangles` +
          (glb.length > LIMIT || after > tris * 1.5 ? ' (STILL HEAVY for a phone)' : ''),
      );
    }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await shrink(path.join(HERE, '../models'), path.join(HERE, '../packs'));
