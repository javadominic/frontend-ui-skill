#!/usr/bin/env node
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune } from '@gltf-transform/functions';
import { ktx2 } from 'ktx2-encoder/gltf-transform';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const models = join(root, 'examples', 'experiences', 'assets', 'models');
const source = join(models, 'aster-lamp-source.glb');
const output = join(models, 'aster-lamp.optimized.glb');
const imageDecoder = async buffer => {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data: new Uint8Array(data), width: info.width, height: info.height };
};
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const document = await io.read(source);
await document.transform(
  dedup(),
  ktx2({ isUASTC: true, generateMipmap: true, imageDecoder, qualityLevel: 160 }),
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' })
);
await io.write(output, document);

const rootNode = document.getRoot();
const textures = rootNode.listTextures();
if (!textures.length) throw new Error('Optimized model has no textures; expected at least one KTX2 texture.');
const unsupportedTexture = textures.find(texture => texture.getMimeType() !== 'image/ktx2');
if (unsupportedTexture) throw new Error(`Texture was not converted to KTX2: ${unsupportedTexture.getName()}`);
let triangles = 0;
for (const mesh of rootNode.listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    const indices = primitive.getIndices();
    const positions = primitive.getAttribute('POSITION');
    triangles += Math.floor((indices?.getCount() || positions?.getCount() || 0) / 3);
  }
}
const sourceBytes = (await stat(source)).size;
const optimizedBytes = (await stat(output)).size;
const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex');
const manifest = {
  generatedBy: 'scripts/optimize-experience-assets.mjs',
  source: 'aster-lamp-source.glb',
  delivered: 'aster-lamp.optimized.glb',
  sourceBytes,
  optimizedBytes,
  reductionPercent: +((1 - optimizedBytes / sourceBytes) * 100).toFixed(1),
  sourceSha256: await hash(source),
  deliveredSha256: await hash(output),
  units: 'metres',
  triangles,
  nodes: rootNode.listNodes().map(node => node.getName()),
  textures: textures.map(texture => ({ name: texture.getName(), mimeType: texture.getMimeType(), bytes: texture.getImage()?.byteLength || 0, size: texture.getSize() })),
  compression: { geometry: 'EXT_meshopt_compression', textures: 'KHR_texture_basisu / UASTC with mipmaps' },
  provenance: 'Original procedural geometry and texture; see ../ASSET-LICENSE.md'
};
await writeFile(join(models, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Optimized Aster: ${sourceBytes} → ${optimizedBytes} bytes (${manifest.reductionPercent}% smaller), ${triangles} triangles, ${textures.length} KTX2 texture(s).`);
