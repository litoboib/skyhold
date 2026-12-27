// The game's packed figures (js/assets3d.js) as plain GLB files, each with its moves: idle, walk, run,
// attack, shoot and death.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { dequantize, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { glbIO } from '../../../scripts/glb.mjs';
import { addForearms } from '../../../js/forearms.js';

const bytes = s => new Uint8Array(Buffer.from(s, 'base64'));
const numbers = (s, k) => {
  const b = bytes(s);
  return Float32Array.from(new Int16Array(b.buffer, b.byteOffset, b.byteLength / 2), v => v / k);
};
// The same file with the pictures it names (they are kept apart, shared by several) put inside.
function inside(glb, tex) {
  const view = new DataView(glb.buffer, glb.byteOffset, glb.byteLength),
    long = view.getUint32(12, true),
    json = JSON.parse(Buffer.from(glb.subarray(20, 20 + long)).toString());
  for (const im of json.images || [])
    if (im.uri && !im.uri.startsWith('data:')) im.uri = tex['Textures/' + im.uri.split('/').pop()];
  let text = JSON.stringify(json);
  text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
  const body = Buffer.from(text),
    rest = glb.subarray(20 + long),
    head = Buffer.from(glb.subarray(0, 20));
  head.writeUInt32LE(20 + body.length + rest.length, 8);
  head.writeUInt32LE(body.length, 12);
  return new Uint8Array(Buffer.concat([head, body, rest]));
}
// The men's forearms, which the packed art lacks: today's game makes them as it unpacks it (js/forearms.js). It is asked
// for them with the skin's mesh as three.js would have read it, and what comes back goes into the file.
function forearms(doc, buffer) {
  const node = doc
      .getRoot()
      .listNodes()
      .find(n => n.getMesh() && n.getName() === 'MI_Superhero_Male'),
    skin = node?.getSkin();
  if (!skin) return;
  const T = globalThis.THREE,
    prim = node.getMesh().listPrimitives()[0],
    names = {
      POSITION: 'position',
      NORMAL: 'normal',
      TEXCOORD_0: 'uv',
      JOINTS_0: 'skinIndex',
      WEIGHTS_0: 'skinWeight',
    },
    g = new T.BufferGeometry();
  for (const [theirs, ours] of Object.entries(names)) {
    const a = prim.getAttribute(theirs);
    g.setAttribute(ours, new T.BufferAttribute(a.getArray(), a.getElementSize()));
  }
  g.setIndex(new T.BufferAttribute(prim.getIndices().getArray(), 1));
  const bones = skin.listJoints().map(j => Object.assign(new T.Bone(), { name: j.getName() })),
    back = skin.getInverseBindMatrices(),
    mesh = new T.SkinnedMesh(g);
  mesh.name = node.getName();
  mesh.bind(
    new T.Skeleton(
      bones,
      bones.map((_, i) => new T.Matrix4().fromArray(back.getElement(i, []))),
    ),
    new T.Matrix4(),
  );
  addForearms(mesh);
  if (mesh.geometry === g) throw new Error('js/forearms.js made no forearms');
  for (const theirs of prim.listSemantics()) {
    const a = names[theirs] && mesh.geometry.attributes[names[theirs]];
    prim.setAttribute(
      theirs,
      a
        ? doc
            .createAccessor()
            .setType({ 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' }[a.itemSize])
            .setArray(a.array)
            .setBuffer(buffer)
        : null,
    );
  }
  prim.setIndices(
    doc.createAccessor().setArray(new Uint16Array(mesh.geometry.index.array)).setBuffer(buffer),
  );
}
const SQUEEZED = ['EXT_meshopt_compression', 'KHR_mesh_quantization', 'EXT_texture_webp'];
export async function write(root, to) {
  globalThis.window = globalThis; // (where three.js puts itself)
  vm.runInThisContext(fs.readFileSync(path.join(root, 'vendor/three.min.js'), 'utf8'));
  delete globalThis.window;
  const box = vm.createContext({ window: {} });
  vm.runInContext(
    fs.readFileSync(path.join(root, 'js/assets3d.js'), 'utf8') + ';this.art = A3D',
    box,
  );
  const { chars, clips, tex } = box.art,
    io = await glbIO();
  fs.mkdirSync(to, { recursive: true });
  // The stone and wood that battles are built of.
  const stone = to;
  fs.mkdirSync(stone, { recursive: true });
  for (const name of ['cobblestone', 'cobblestoneAlternative', 'planks'])
    await sharp(Buffer.from(tex[`Textures/${name}.png`].split(',')[1], 'base64'))
      .png()
      .toFile(path.join(stone, name + '.png'));
  // Roof tiles in grey, for a roof to take a colour of its own (t3GreyRoof in js/town3dkit.js).
  const { data: a, info } = await sharp(
      Buffer.from(tex['Textures/roof.png'].split(',')[1], 'base64'),
    )
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true }),
    grey = i => (a[i] + a[i + 1] + a[i + 2]) / 3;
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += grey(i);
  const k = 200 / (sum / (a.length / 4));
  for (let i = 0; i < a.length; i += 4) a.fill(Math.min(255, grey(i) * k), i, i + 3);
  await sharp(a, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toFile(path.join(stone, 'roof-grey.png'));
  for (const [name, glb] of Object.entries(chars)) {
    const doc = await io.readBinary(inside(bytes(glb), tex)),
      buffer = doc.getRoot().listBuffers()[0],
      nodes = new Map(
        doc
          .getRoot()
          .listNodes()
          .map(n => [n.getName(), n]),
      ),
      own = name.startsWith('q-');
    for (const [clip, { t: tracks }] of Object.entries(clips)) {
      if (clip.startsWith('q-') !== own) continue;
      const a = doc.createAnimation(clip.replace('q-', ''));
      for (const [track, times, values] of tracks) {
        const [, bone, what] = track.match(/^(.*)\.(\w+)$/),
          node = nodes.get(bone);
        if (!node) continue;
        const turn = what === 'quaternion',
          put = (type, array) =>
            doc.createAccessor().setType(type).setArray(array).setBuffer(buffer),
          s = doc
            .createAnimationSampler()
            .setInput(put('SCALAR', numbers(times, 1000)))
            .setOutput(put(turn ? 'VEC4' : 'VEC3', numbers(values, turn ? 32767 : 1000)));
        a.addSampler(s).addChannel(
          doc
            .createAnimationChannel()
            .setTargetNode(node)
            .setTargetPath(
              { quaternion: 'rotation', position: 'translation', scale: 'scale' }[what],
            )
            .setSampler(s),
        );
      }
    }
    await doc.transform(dequantize({ pattern: /.*/ }));
    forearms(doc, buffer);
    await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'png' }));
    for (const e of doc.getRoot().listExtensionsUsed())
      if (SQUEEZED.includes(e.extensionName)) e.dispose();
    await io.write(path.join(to, name + '.glb'), doc);
  }
}
