#!/usr/bin/env node
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'examples', 'experiences', 'assets');
const models = join(assets, 'models');
const manifest = JSON.parse(await readFile(join(models, 'manifest.json'), 'utf8'));
const hash = async path => createHash('sha256').update(await readFile(path)).digest('hex');
if (manifest.sourceSha256 !== await hash(join(models, manifest.source))) throw new Error('Source GLB does not match its manifest.');
if (manifest.deliveredSha256 !== await hash(join(models, manifest.delivered))) throw new Error('Optimized GLB is stale. Run: npm run assets:optimize');
await MeshoptDecoder.ready;
const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(join(models, manifest.delivered));
const extensions = document.getRoot().listExtensionsUsed().map(extension => extension.extensionName);
for (const required of ['EXT_meshopt_compression', 'KHR_texture_basisu']) {
  if (!extensions.includes(required)) throw new Error(`Optimized GLB is missing ${required}.`);
}
const textures = document.getRoot().listTextures();
if (!textures.length || textures.some(texture => texture.getMimeType() !== 'image/ktx2')) throw new Error('Every delivered texture must be KTX2.');
const ktxMagic = Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]);
for (const texture of textures) {
  if (!Buffer.from(texture.getImage()).subarray(0,12).equals(ktxMagic)) throw new Error(`Invalid KTX2 payload: ${texture.getName()}`);
}
const frameManifest = JSON.parse(await readFile(join(assets, 'frame-story', 'manifest.json'), 'utf8'));
if (frameManifest.cacheLimit > 6) throw new Error('Frame cache budget exceeds six decoded frames.');
for (const profile of ['desktop', 'portrait']) {
  const files = (await readdir(join(assets, 'frame-story', profile))).filter(file => file.endsWith('.webp'));
  if (files.length !== frameManifest.frameCount) throw new Error(`${profile} has ${files.length} frames; expected ${frameManifest.frameCount}.`);
  for (const file of files) {
    const image = join(assets, 'frame-story', profile, file);
    const metadata = await sharp(image).metadata();
    if (metadata.width !== frameManifest.profiles[profile].width || metadata.height !== frameManifest.profiles[profile].height) throw new Error(`Incorrect frame dimensions: ${file}`);
  }
}
for (let index = 0; index < 4; index++) {
  const file = join(assets, 'posters', `aster-${index}.webp`);
  if (!(await stat(file)).size) throw new Error(`Empty chapter poster: ${index}`);
  const metadata = await sharp(file).metadata();
  if (metadata.width !== 1200 || metadata.height !== 900) throw new Error(`Incorrect poster dimensions: ${index}`);
}
for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) await stat(join(assets, 'decoders', 'basis', file));
console.log(`Assets verified: ${manifest.triangles} triangles, ${textures.length} KTX2 texture, Meshopt + Basis extensions, 48 sequence frames, four posters, local decoders.`);
