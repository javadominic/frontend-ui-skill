#!/usr/bin/env node
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const experiences = join(root, 'examples', 'experiences');
const vendor = join(experiences, 'vendor');
const assets = join(experiences, 'assets');
const check = process.argv.includes('--check');
const packages = Object.fromEntries(await Promise.all(['three', 'gsap'].map(async name => {
  const json = JSON.parse(await readFile(join(root, 'node_modules', name, 'package.json'), 'utf8'));
  return [name, json.version];
})));
const manifestPath = join(vendor, 'manifest.json');
const expectedFiles = [
  'three/three.module.js', 'three/three.webgpu.js', 'three/tsl.js',
  'three/addons/loaders/GLTFLoader.js', 'three/addons/loaders/KTX2Loader.js',
  'three/addons/libs/meshopt_decoder.module.js', 'gsap/gsap.min.js', 'gsap/ScrollTrigger.min.js',
  'THREE-LICENSE.txt', 'GSAP-LICENSE.txt'
];
const decoderFiles = ['basis_transcoder.js', 'basis_transcoder.wasm', 'README.md'];

async function digest(path) {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}

if (check) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8').catch(() => {
    throw new Error('Vendor manifest is missing. Run: npm run vendor');
  }));
  if (JSON.stringify(manifest.packages) !== JSON.stringify(packages)) {
    throw new Error(`Vendor versions are stale. Installed ${JSON.stringify(packages)}, vendored ${JSON.stringify(manifest.packages)}. Run: npm run vendor`);
  }
  for (const file of expectedFiles) {
    if (manifest.files[file] !== await digest(join(vendor, file))) throw new Error(`Vendored file is missing or changed: ${file}. Run: npm run vendor`);
  }
  for (const file of decoderFiles) await stat(join(assets, 'decoders', 'basis', file));
  console.log(`Vendored Three.js ${packages.three} and GSAP ${packages.gsap} match the checked-in manifest.`);
} else {
  const entries = [
    { source: 'export * from "three";', output: 'three/three.module.js' },
    { source: 'export * from "./node_modules/three/build/three.webgpu.js";', output: 'three/three.webgpu.js' },
    { source: 'export { GLTFLoader } from "./node_modules/three/examples/jsm/loaders/GLTFLoader.js";', output: 'three/addons/loaders/GLTFLoader.js', external: ['three'] },
    { source: 'export { KTX2Loader } from "./node_modules/three/examples/jsm/loaders/KTX2Loader.js";', output: 'three/addons/loaders/KTX2Loader.js', external: ['three'] }
  ];
  for (const entry of entries) {
    const output = join(vendor, entry.output);
    await mkdir(dirname(output), { recursive: true });
    await build({
      stdin: { contents: entry.source, resolveDir: root, sourcefile: `${entry.output}.entry.js`, loader: 'js' },
      bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true,
      legalComments: 'eof', external: entry.external || [], outfile: output
    });
  }
  await writeFile(join(vendor, 'three/tsl.js'), 'export * from "./three.webgpu.js";\n');
  await mkdir(dirname(join(vendor, 'three/addons/libs/meshopt_decoder.module.js')), { recursive: true });
  await copyFile(join(root, 'node_modules/three/examples/jsm/libs/meshopt_decoder.module.js'), join(vendor, 'three/addons/libs/meshopt_decoder.module.js'));
  await mkdir(join(vendor, 'gsap'), { recursive: true });
  await copyFile(join(root, 'node_modules/gsap/dist/gsap.min.js'), join(vendor, 'gsap/gsap.min.js'));
  await copyFile(join(root, 'node_modules/gsap/dist/ScrollTrigger.min.js'), join(vendor, 'gsap/ScrollTrigger.min.js'));
  await copyFile(join(root, 'node_modules/three/LICENSE'), join(vendor, 'THREE-LICENSE.txt'));
  await writeFile(join(vendor, 'GSAP-LICENSE.txt'), [
    `GSAP ${packages.gsap}`,
    'Copyright (c) 2008-2025, GreenSock. All rights reserved.',
    "Standard 'no charge' license: https://gsap.com/standard-license",
    'The distributed minified files retain their original license headers.',
    ''
  ].join('\n'));
  const decoderOut = join(assets, 'decoders', 'basis');
  await mkdir(decoderOut, { recursive: true });
  for (const file of decoderFiles) await copyFile(join(root, 'node_modules/three/examples/jsm/libs/basis', file), join(decoderOut, file));
  const files = Object.fromEntries(await Promise.all(expectedFiles.map(async file => [file, await digest(join(vendor, file))])));
  await writeFile(manifestPath, `${JSON.stringify({ packages, files }, null, 2)}\n`);
  console.log(`Vendored Three.js ${packages.three}, GSAP ${packages.gsap}, Meshopt, and Basis decoders.`);
}
