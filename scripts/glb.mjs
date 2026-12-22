// Small helpers shared by the art scripts (village3d, props3d, chars3d, pack3d).
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

// Reads and writes GLB files, able to compress models with meshopt (and to read models that come
// compressed that way, as Tripo's downloads now do).
export async function glbIO() {
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
}
// A GLB's JSON chunk, and its binary chunk (with its 8-byte header).
export const glbJson = b => JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
export const glbBin = b => b.subarray(20 + b.readUInt32LE(12));
// A GLB from its JSON and binary chunks.
export function glbWrite(json, bin) {
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + js.length + bin.length, 8);
  head.writeUInt32LE(js.length, 12);
  head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, js, bin]);
}
// A model as a GLB whose images point at files in Textures/ (each texture's URI) instead of
// holding the pictures, so many models can share one copy of a texture.
export async function glbWithUris(io, doc) {
  const uris = doc
      .getRoot()
      .listTextures()
      .map(t => t.getURI()),
    glb = Buffer.from(await io.writeBinary(doc)),
    json = glbJson(glb);
  json.images = (json.images || []).map((im, i) => {
    delete im.bufferView;
    delete im.mimeType;
    return { ...im, uri: uris[i] };
  });
  return glbWrite(json, glbBin(glb));
}
// A picture (a file, or its bytes) saved as a size x size WebP.
export const shrinkTexture = (from, to, size) =>
  sharp(from).resize(size, size).webp({ quality: 82 }).toFile(to);
