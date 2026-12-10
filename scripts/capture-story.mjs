#!/usr/bin/env node
// capture-story.mjs - save viewport frames and matching DOM/scroll metadata for a story.
//
//   node capture-story.mjs <url-or-file> [--out ./story-capture] [--widths 375,1440]
//     [--checkpoints 0,25,50,75,100] [--reduced-motion]
//
// Screenshots stay animated (no CSS animation freezing). Needs Playwright:
// npm i -D playwright && npx playwright install chromium

import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const usage = 'usage: node capture-story.mjs <url-or-file> [--out dir] [--widths 375,1440] [--checkpoints 0,25,50,75,100] [--reduced-motion]';
const valueOptions = new Set(['--out', '--widths', '--checkpoints']);
const flagOptions = new Set(['--reduced-motion', '--help']);

function parseArgs() {
  const parsed = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { parsed._.push(arg); continue; }
    const eq = arg.indexOf('=');
    const name = eq > -1 ? arg.slice(0, eq) : arg;
    if (flagOptions.has(name)) {
      if (eq > -1) throw new Error(`${name} does not take a value`);
      parsed[name.slice(2)] = true;
    } else if (valueOptions.has(name)) {
      const value = eq > -1 ? arg.slice(eq + 1) : argv[++i];
      if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`);
      parsed[name.slice(2)] = value;
    } else throw new Error(`unknown option: ${name}`);
  }
  return parsed;
}

let options;
try {
  options = parseArgs();
  if (options.help) { console.log(usage); process.exit(0); }
  if (options._.length !== 1) throw new Error('exactly one URL or file is required');
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}

function numberList(value, defaults, label, max) {
  const list = String(value || defaults).split(',').map((part) => {
    if (!part.trim()) throw new Error(`${label} list cannot contain empty items`);
    const n = Number(part.trim());
    if (!Number.isFinite(n) || n < 0 || n > max || (label === 'width' && !Number.isInteger(n))) {
      throw new Error(`invalid ${label}: ${part}`);
    }
    return n;
  });
  if (!list.length || list.some((n) => label === 'width' && n === 0)) throw new Error(`${label} list cannot be empty or zero`);
  return [...new Set(list)].sort((a, b) => a - b);
}

let widths;
let points;
try {
  widths = numberList(options.widths, '375,1440', 'width', 10000);
  points = numberList(options.checkpoints, '0,25,50,75,100', 'checkpoint', 100);
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}

const target = options._[0];
const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const outDir = resolve(options.out || './story-capture');
const reducedMotion = !!options['reduced-motion'];
mkdirSync(outDir, { recursive: true });
const manifestPath = resolve(outDir, 'manifest.json');
const manifest = {
  url,
  widths,
  checkpoints: points,
  reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  viewportHeight: 900,
  deviceScaleFactor: 1,
  captures: [],
  errors: [],
  warnings: [],
  limitations: [
    'Widths change the viewport only; this is not mobile device, touch, or network emulation.',
    'Metadata is sampled immediately before each screenshot; live animation can advance during encoding.',
  ],
};

async function loadChromium() {
  try { return (await import('playwright')).chromium; }
  catch {
    try {
      const roots = [process.env.NODE_PATH, execSync('npm root -g', { encoding: 'utf8' }).trim(), '/opt/npm-tools/node_modules']
        .filter(Boolean).flatMap((p) => p.split(':'));
      for (const root of roots) {
        try {
          const playwright = createRequire(resolve(root, 'noop.js'))('playwright');
          if (playwright.chromium) return playwright.chromium;
        } catch { /* next root */ }
      }
    } catch { /* use the install error below */ }
    throw new Error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  }
}

// Runs in the page. Returns the state associated with one viewport screenshot.
async function frameAt(checkpoint) {
  const doc = document.scrollingElement || document.documentElement;
  const maxScroll = Math.max(0, doc.scrollHeight - doc.clientHeight);
  const expected = maxScroll * checkpoint / 100;
  window.scrollTo({ top: expected, behavior: 'instant' });
  await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
  await new Promise((resolveTimer) => setTimeout(resolveTimer, 180));

  const visible = (el) => {
    const c = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.01 &&
      r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  };
  const selectorOf = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
    return `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 100);
  };
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), width: +r.width.toFixed(1), height: +r.height.toFixed(1) };
  };
  const narrative = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,blockquote,figcaption,[data-chapter],[data-step],[data-scene]')]
    .filter((el) => visible(el) && (el.textContent || '').trim()).slice(0, 50).map((el) => ({
      el: selectorOf(el), text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 180), rect: rectOf(el),
    }));
  const canvases = [...document.querySelectorAll('canvas')].slice(0, 40).map((el) => ({
    el: selectorOf(el), visible: visible(el), rect: rectOf(el),
    buffer: { width: el.width, height: el.height },
  }));
  let animations = { supported: false, active: 0, infinite: 0, entries: [] };
  if (typeof document.getAnimations === 'function') {
    const entries = document.getAnimations().slice(0, 100).map((animation) => {
      const timing = animation.effect && animation.effect.getTiming ? animation.effect.getTiming() : {};
      return {
        type: animation.constructor.name,
        name: animation.animationName || animation.transitionProperty || null,
        target: animation.effect && animation.effect.target ? selectorOf(animation.effect.target) : null,
        playState: animation.playState,
        currentTime: animation.currentTime,
        iterations: timing.iterations,
      };
    });
    animations = {
      supported: true,
      active: entries.filter((a) => a.playState === 'running' || a.playState === 'pending').length,
      infinite: entries.filter((a) => a.iterations === Infinity).length,
      entries,
    };
  }
  return {
    checkpoint,
    page: { url: location.href, title: document.title },
    viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
    reducedMotionMatches: matchMedia('(prefers-reduced-motion: reduce)').matches,
    scroll: {
      expected: Math.round(expected), actual: Math.round(doc.scrollTop), max: Math.round(maxScroll),
      actualProgress: maxScroll ? +(doc.scrollTop / maxScroll * 100).toFixed(2) : (checkpoint === 0 ? 0 : null),
    },
    document: { width: doc.scrollWidth, height: doc.scrollHeight, horizontalOverflow: doc.scrollWidth > innerWidth + 1 },
    narrative,
    narrativeSignature: narrative.map((item) => `${item.el}:${item.text}`).join('|').slice(0, 5000),
    canvases,
    animations,
    sampledAt: new Date().toISOString(),
  };
}

let browser;
let fatal = false;
let captureFailed = false;
try {
  const chromium = await loadChromium();
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {});
  for (const width of widths) {
    let context;
    const widthWarnings = [];
    try {
      context = await browser.newContext({
        viewport: { width, height: 900 }, deviceScaleFactor: 1,
        reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
      });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', (error) => pageErrors.push(String(error.message || error).slice(0, 500)));
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      if (response && response.status() >= 400) widthWarnings.push(`navigation returned HTTP ${response.status()}`);
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => widthWarnings.push('network idle was not reached within 5 seconds; capture continued'));
      await page.waitForTimeout(300);

      for (const checkpoint of points) {
        const label = String(checkpoint).replace(/\./g, 'p');
        const filename = `story-${width}-${reducedMotion ? 'reduce' : 'normal'}-${label}.png`;
        const path = resolve(outDir, filename);
        let capture;
        try {
          capture = await page.evaluate(frameAt, checkpoint);
          await page.screenshot({ path, fullPage: false, animations: 'allow', caret: 'hide', timeout: 15000 });
          const bytes = readFileSync(path);
          Object.assign(capture, {
            width,
            reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
            screenshot: relative(outDir, path),
            screenshotBytes: statSync(path).size,
            sha256: createHash('sha256').update(bytes).digest('hex'),
            pageErrors: [...pageErrors],
            warnings: [...widthWarnings],
          });
        } catch (error) {
          captureFailed = true;
          capture = { width, checkpoint, screenshot: relative(outDir, path), error: String(error.message || error) };
          manifest.errors.push({ width, checkpoint, error: capture.error });
        }
        manifest.captures.push(capture);
      }
    } catch (error) {
      captureFailed = true;
      manifest.errors.push({ width, error: String(error.message || error) });
    } finally {
      if (context) await context.close().catch(() => {});
    }
  }
} catch (error) {
  fatal = true;
  manifest.errors.push({ fatal: true, error: String(error.message || error) });
} finally {
  if (browser) await browser.close().catch(() => {});
}

manifest.summary = {
  requested: widths.length * points.length,
  captured: manifest.captures.filter((capture) => !capture.error).length,
  failed: widths.length * points.length - manifest.captures.filter((capture) => !capture.error).length,
};
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`Captured ${manifest.summary.captured}/${manifest.summary.requested} frames (${reducedMotion ? 'reduced motion' : 'normal motion'}).`);
for (const error of manifest.errors) console.error(`error${error.width ? ` ${error.width}px` : ''}${error.checkpoint !== undefined ? ` ${error.checkpoint}%` : ''}: ${error.error}`);
console.log(`Manifest: ${manifestPath}`);
console.log(`Screenshots: ${outDir}`);
if (fatal) process.exitCode = 2;
else if (captureFailed) process.exitCode = 1;
