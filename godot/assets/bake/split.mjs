// Takes the pictures out of the GLB files, into pics/, one of each: Godot then stores each once however many
// models wear it, and stores it the way project.godot says (importer_defaults, texture).
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]);
// What is seen in a picture: two files may hold the same one, with and without a see-through layer that hides nothing.
async function seen(data) {
  const im = sharp(data),
    { isOpaque } = await im.stats(),
    { data: dots, info } = await (isOpaque ? im.removeAlpha() : im)
      .raw()
      .toBuffer({ resolveWithObject: true });
  return crypto
    .createHash('sha1')
    .update(`${info.width}x${info.height}x${info.channels}`)
    .update(dots)
    .digest('hex');
}
export async function split(made) {
  const pics = path.join(made, 'pics'),
    had = new Map();
  fs.mkdirSync(pics, { recursive: true });
  for (const f of fs.readdirSync(made, { recursive: true }).filter(f => f.endsWith('.glb'))) {
    const file = path.join(made, f),
      glb = fs.readFileSync(file),
      long = glb.readUInt32LE(12),
      json = JSON.parse(glb.subarray(20, 20 + long).toString()),
      bin = glb.subarray(28 + long),
      view = i => {
        const v = json.bufferViews[i];
        return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
      },
      out = new Set();
    for (const im of json.images || []) {
      if (im.uri) continue; // (taken out before)
      const data = view(im.bufferView),
        is = await seen(data),
        name =
          had.get(is) || crypto.createHash('sha1').update(data).digest('hex').slice(0, 12) + '.png';
      if (!had.has(is)) fs.writeFileSync(path.join(pics, name), data);
      had.set(is, name);
      out.add(im.bufferView);
      im.uri = path.posix.relative(path.dirname(f), 'pics/' + name);
      delete im.bufferView;
      delete im.mimeType;
    }
    // What is left of the numbers, moved up into the gaps.
    const kept = [],
      now = new Map();
    let at = 0;
    json.bufferViews.forEach((v, i) => {
      if (out.has(i)) return;
      const data = pad(view(i), 0);
      now.set(i, now.size);
      kept.push(data);
      v.byteOffset = at;
      at += data.length;
    });
    json.bufferViews = json.bufferViews.filter((_, i) => now.has(i));
    for (const a of json.accessors)
      if (a.bufferView !== undefined) a.bufferView = now.get(a.bufferView);
    json.buffers = [{ byteLength: at }];
    const text = pad(Buffer.from(JSON.stringify(json)), ' '),
      head = Buffer.alloc(20),
      next = Buffer.alloc(8);
    head.write('glTF', 0);
    head.writeUInt32LE(2, 4);
    head.writeUInt32LE(28 + text.length + at, 8);
    head.writeUInt32LE(text.length, 12);
    head.write('JSON', 16);
    next.writeUInt32LE(at, 0);
    next.write('BIN\0', 4);
    fs.writeFileSync(file, Buffer.concat([head, text, next, ...kept]));
  }
}
