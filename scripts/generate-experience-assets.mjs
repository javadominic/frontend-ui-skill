#!/usr/bin/env node
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'examples', 'experiences', 'assets');
const models = join(assets, 'models');
const posters = join(assets, 'posters');
const frameRoot = join(assets, 'frame-story');
await Promise.all([models, posters, frameRoot].map(path => mkdir(path, { recursive: true })));

function cylinder(document, buffer, { name, top, bottom, height, segments = 48, material, position }) {
  const positions = [], normals = [], uvs = [], indices = [];
  const slope = (bottom - top) / height;
  for (let i = 0; i <= segments; i++) {
    const angle = i / segments * Math.PI * 2;
    const x = Math.cos(angle), z = Math.sin(angle);
    const normalLength = Math.hypot(1, slope);
    for (const upper of [false, true]) {
      const radius = upper ? top : bottom;
      positions.push(x * radius, (upper ? 1 : -1) * height / 2, z * radius);
      normals.push(x / normalLength, slope / normalLength, z / normalLength);
      uvs.push(i / segments, upper ? 1 : 0);
    }
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  for (const upper of [false, true]) {
    const radius = upper ? top : bottom;
    const center = positions.length / 3;
    positions.push(0, (upper ? 1 : -1) * height / 2, 0);
    normals.push(0, upper ? 1 : -1, 0);
    uvs.push(.5, .5);
    for (let i = 0; i <= segments; i++) {
      const angle = i / segments * Math.PI * 2;
      const x = Math.cos(angle), z = Math.sin(angle);
      positions.push(x * radius, (upper ? 1 : -1) * height / 2, z * radius);
      normals.push(0, upper ? 1 : -1, 0);
      uvs.push(.5 + x * .5, .5 + z * .5);
    }
    for (let i = 0; i < segments; i++) {
      if (upper) indices.push(center, center + i + 1, center + i + 2);
      else indices.push(center, center + i + 2, center + i + 1);
    }
  }
  const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const primitive = document.createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(positions)))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normals)))
    .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(uvs)))
    .setIndices(accessor('SCALAR', new Uint16Array(indices)))
    .setMaterial(material);
  const mesh = document.createMesh(name).addPrimitive(primitive);
  return document.createNode(name).setMesh(mesh).setTranslation(position);
}

const noise = await sharp({
  create: { width: 128, height: 128, channels: 4, background: { r: 238, g: 238, b: 238, alpha: 1 } },
  noise: { type: 'gaussian', mean: 242, sigma: 5 }
}).png().toBuffer();
const document = new Document();
const buffer = document.createBuffer('Aster shared buffer');
const texture = document.createTexture('Original subtle material grain').setImage(noise).setMimeType('image/png');
const material = (name, colour, roughness, metalness = 0) => document.createMaterial(name)
  .setBaseColorFactor([...colour, 1]).setBaseColorTexture(texture)
  .setRoughnessFactor(roughness).setMetallicFactor(metalness);
const baseMaterial = material('Weighted terracotta', [.62, .31, .15], .72);
const stemMaterial = material('Satin aluminium', [.78, .8, .76], .42, .35);
const shadeMaterial = material('Amber linen shade', [.84, .43, .18], .6);
shadeMaterial.setDoubleSided(true);
const scene = document.createScene('Aster modular lamp — metres');
scene.addChild(cylinder(document, buffer, { name: 'AsterBase', top: 1.15, bottom: 1.35, height: .42, material: baseMaterial, position: [0, -1.55, 0] }));
scene.addChild(cylinder(document, buffer, { name: 'AsterStem', top: .09, bottom: .09, height: 2.75, segments: 24, material: stemMaterial, position: [0, 0, 0] }));
scene.addChild(cylinder(document, buffer, { name: 'AsterShade', top: .68, bottom: 1.5, height: 1.2, material: shadeMaterial, position: [0, 1.65, 0] }));
document.getRoot().setDefaultScene(scene);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await io.write(join(models, 'aster-lamp-source.glb'), document);

const lampSvg = (chapter, width = 1200, height = 900) => {
  const separation = [0, 55, 125, 0][chapter];
  const shift = [0, -24, 35, 0][chapter];
  const scale = [1, 1.08, .92, 1][chapter];
  const warm = ['#ffb65c', '#ffc77c', '#ffd49a', '#ffb65c'][chapter];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1200 900">
  <defs><radialGradient id="g"><stop stop-color="#273036"/><stop offset="1" stop-color="#14191c"/></radialGradient></defs>
  <rect width="1200" height="900" fill="url(#g)"/>
  <ellipse cx="600" cy="752" rx="250" ry="38" fill="#0b0e10" opacity=".55"/>
  <g transform="translate(${600 + shift} 470) scale(${scale})">
    <path d="M-38 ${-40 - separation}h76v370H-38z" fill="#d9d5c6"/>
    <path d="M-142 ${252 + separation * .35}h284l64 92h-412z" fill="#9b5c30" stroke="#c98550" stroke-width="4"/>
    <path d="M-82 ${-220 - separation}h164l170 286h-504z" fill="#d78a45" stroke="${warm}" stroke-width="5"/>
    <ellipse cy="${66 - separation}" rx="252" ry="42" fill="#9b5c30" opacity=".7"/>
    <circle cy="${-112 - separation}" r="20" fill="${warm}"/>
  </g>
  <text x="36" y="864" fill="#abb4b4" font-family="system-ui,sans-serif" font-size="20">Aster · chapter ${chapter + 1} · original procedural artwork</text>
</svg>`;
};
for (let chapter = 0; chapter < 4; chapter++) {
  await sharp(Buffer.from(lampSvg(chapter))).webp({ quality: 86 }).toFile(join(posters, `aster-${chapter}.webp`));
}

const riverSvg = chapter => {
  const growth = chapter / 3;
  const trees = Array.from({ length: 8 + chapter * 6 }, (_, index) => {
    const x = 90 + (index * 137) % 1020, y = 480 + (index * 67) % 210;
    const size = 18 + (index % 5) * 7;
    return `<path d="M${x} ${y}v-${size * 2}" stroke="#343c29" stroke-width="${Math.max(4,size/4)}"/><circle cx="${x}" cy="${y-size*2}" r="${size}" fill="${index%2?'#6e8b50':'#93a85e'}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900"><rect width="1200" height="900" fill="${chapter<2?'#263027':'#19302d'}"/><path d="M0 520 260 390 540 475 850 330 1200 470V900H0Z" fill="${chapter<2?'#536044':'#2c533b'}"/><path d="M590 900C450 650 830 700 650 480S760 280 700 100" fill="none" stroke="#719295" stroke-width="${95+chapter*12}" stroke-linecap="round"/>${trees}<text x="36" y="864" fill="#eff0df" font-family="system-ui,sans-serif" font-size="20">River Common · static chapter ${chapter+1} · ${Math.round(growth*100)}% corridor growth</text></svg>`;
};
for (let chapter = 0; chapter < 4; chapter++) await sharp(Buffer.from(riverSvg(chapter))).webp({ quality: 84 }).toFile(join(posters, `river-${chapter}.webp`));
await writeFile(join(assets, 'world-manifest.json'), `${JSON.stringify({
  title: 'River Common', units: 'normalized scene coordinates',
  chapters: [
    { id: 'chapter-ground', start: 0, end: .25, poster: 'posters/river-0.webp', trees: 8 },
    { id: 'chapter-water', start: .25, end: .52, poster: 'posters/river-1.webp', trees: 20 },
    { id: 'chapter-corridor', start: .52, end: .78, poster: 'posters/river-2.webp', trees: 38 },
    { id: 'chapter-common', start: .78, end: 1, poster: 'posters/river-3.webp', trees: 54 }
  ],
  quality: { high: { dpr: 1.75, trees: 54, ambientStrokes: 7 }, medium: { dpr: 1.5, trees: 42, ambientStrokes: 5 }, low: { dpr: 1, trees: 24, ambientStrokes: 3 }, static: { dpr: 1, trees: 54, ambientStrokes: 0 } }
}, null, 2)}\n`);

const cameraSvg = (progress, width, height) => {
  const portrait = height > width;
  const lensScale = 1 + Math.sin(progress * Math.PI) * .34;
  const bodyX = Math.sin(progress * Math.PI * 2) * (portrait ? 20 : 65);
  const bodyRotate = -4 + progress * 8;
  const sky = progress < .5 ? '#18231f' : '#202329';
  const accent = progress < .65 ? '#d4f36a' : '#efbb75';
  const view = portrait ? '0 0 540 760' : '0 0 960 600';
  const cx = portrait ? 270 : 480, cy = portrait ? 340 : 285;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${view}">
  <rect width="${width}" height="${height}" fill="${sky}"/>
  <circle cx="${cx}" cy="${cy}" r="${portrait ? 210 : 230}" fill="#ffffff" opacity=".025"/>
  <g transform="translate(${cx + bodyX} ${cy}) rotate(${bodyRotate})">
    <path d="M-210-105h90l42-55h150l45 55h100c28 0 48 20 48 48v190c0 28-20 48-48 48h-427c-28 0-48-20-48-48V-57c0-28 20-48 48-48Z" fill="#262e27" stroke="#89917d" stroke-width="4"/>
    <circle r="${115 * lensScale}" fill="#111511" stroke="#89917d" stroke-width="7"/>
    <circle r="${82 * lensScale}" fill="#0d161b" stroke="${accent}" stroke-width="10"/>
    <circle cx="${-25 * lensScale}" cy="${-25 * lensScale}" r="${20 * lensScale}" fill="#c7e7e8" opacity=".75"/>
    <rect x="70" y="-142" width="90" height="38" rx="4" fill="#343d39" stroke="#89917d" stroke-width="3"/>
    <circle cx="190" cy="-66" r="12" fill="${accent}"/>
  </g>
  <text x="24" y="${height - 24}" fill="#b4b9ac" font-family="system-ui,sans-serif" font-size="16">Morrow · original generated frame ${Math.round(progress * 23) + 1}/24</text>
</svg>`;
};
const frames = [];
for (const profile of [{ name: 'desktop', width: 960, height: 600 }, { name: 'portrait', width: 540, height: 760 }]) {
  const directory = join(frameRoot, profile.name);
  await mkdir(directory, { recursive: true });
  for (let index = 0; index < 24; index++) {
    const file = `frame-${String(index).padStart(2, '0')}.webp`;
    const output = join(directory, file);
    await sharp(Buffer.from(cameraSvg(index / 23, profile.width, profile.height))).webp({ quality: 80, effort: 4 }).toFile(output);
    frames.push({ profile: profile.name, index, file: `${profile.name}/${file}`, width: profile.width, height: profile.height });
  }
}
await writeFile(join(frameRoot, 'manifest.json'), `${JSON.stringify({
  frameCount: 24,
  chapterFrames: [0, 8, 16, 23],
  profiles: { desktop: { width: 960, height: 600 }, portrait: { width: 540, height: 760 } },
  cacheLimit: 6,
  frames
}, null, 2)}\n`);
await writeFile(join(assets, 'ASSET-LICENSE.md'), `# Reference asset provenance\n\nThe Aster GLB, material grain, chapter posters, and Morrow frame sequence are generated procedurally by scripts/generate-experience-assets.mjs for this repository. No external model, photograph, texture, audio, or client identity is used. Product names and demonstrations are fictional.\n\nThird-party runtime libraries and Basis transcoder files retain their own licenses and notices; see vendor/manifest.json and THIRD_PARTY_NOTICES.md.\n`);
console.log('Generated original Aster source GLB, four posters, and 48 Morrow desktop/portrait frames.');
