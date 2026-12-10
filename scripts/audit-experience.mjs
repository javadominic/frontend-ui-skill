#!/usr/bin/env node
// audit-experience.mjs - inspect scroll-driven scenes at forward and reverse checkpoints.
//
//   node audit-experience.mjs <url-or-file> [--out ./experience-audit] [--selector "#story"]
//     [--checkpoints 0,25,50,75,100] [--json] [--fail-on none|issues|errors]
//
// Checkpoints are percentages of the document (or a scrollable --selector). Needs Playwright:
// npm i -D playwright && npx playwright install chromium

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const usage = 'usage: node audit-experience.mjs <url-or-file> [--out dir] [--selector css] [--checkpoints 0,25,50,75,100] [--json] [--fail-on none|issues|errors]';
const valueOptions = new Set(['--out', '--selector', '--checkpoints', '--fail-on']);
const flagOptions = new Set(['--json', '--help']);

function args() {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) { out._.push(arg); continue; }
    const eq = arg.indexOf('=');
    const name = eq > -1 ? arg.slice(0, eq) : arg;
    if (flagOptions.has(name)) {
      if (eq > -1) throw new Error(`${name} does not take a value`);
      out[name.slice(2)] = true;
    } else if (valueOptions.has(name)) {
      const value = eq > -1 ? arg.slice(eq + 1) : argv[++i];
      if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`);
      out[name.slice(2)] = value;
    } else throw new Error(`unknown option: ${name}`);
  }
  return out;
}

let options;
try {
  options = args();
  if (options.help) { console.log(usage); process.exit(0); }
  if (options._.length !== 1) throw new Error('exactly one URL or file is required');
  if (!['none', 'issues', 'errors'].includes(options['fail-on'] || 'none')) throw new Error('--fail-on must be none, issues, or errors');
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}

function checkpoints(value) {
  const values = String(value || '0,25,50,75,100').split(',').map((part) => {
    if (!part.trim()) throw new Error('checkpoints cannot contain empty items');
    const n = Number(part.trim());
    if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(`invalid checkpoint: ${part}`);
    return n;
  });
  if (!values.length) throw new Error('at least one checkpoint is required');
  return [...new Set(values)].sort((a, b) => a - b);
}

let points;
try { points = checkpoints(options.checkpoints); }
catch (error) { console.error(`${error.message}\n${usage}`); process.exit(2); }

const target = options._[0];
const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const outDir = resolve(options.out || './experience-audit');
const selector = options.selector || null;
const failOn = options['fail-on'] || 'none';
mkdirSync(outDir, { recursive: true });
const reportPath = resolve(outDir, 'experience-report.json');
const report = {
  url,
  selector,
  checkpoints: points,
  viewport: { width: 1440, height: 900 },
  frames: [],
  reversals: [],
  issues: [],
  errors: [],
  warnings: [],
  pageErrors: [],
  limitations: [
    'Pin, blank-scene, and reverse-direction findings are DOM heuristics, not proof of a broken visual composition.',
    'Canvas pixels, shader output, video content, and arbitrary requestAnimationFrame scenes are not visually validated.',
  ],
};

async function loadChromium() {
  try { return (await import('playwright')).chromium; }
  catch {
    // ES imports ignore global installs; retain the same fallback as audit-dom.mjs.
    try {
      const roots = [process.env.NODE_PATH, execSync('npm root -g', { encoding: 'utf8' }).trim(), '/opt/npm-tools/node_modules']
        .filter(Boolean).flatMap((p) => p.split(':'));
      for (const root of roots) {
        try {
          const playwright = createRequire(resolve(root, 'noop.js'))('playwright');
          if (playwright.chromium) return playwright.chromium;
        } catch { /* try the next global root */ }
      }
    } catch { /* report the useful install instruction below */ }
    throw new Error('Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium');
  }
}

// Runs in the page. It scrolls, waits for two frames plus settling time, then measures.
async function measureCheckpoint({ rootSelector, checkpoint, direction }) {
  const scope = rootSelector ? document.querySelector(rootSelector) : document.body;
  if (!scope) return { checkpoint, direction, error: `selector not found: ${rootSelector}` };
  const doc = document.scrollingElement || document.documentElement;
  const scopeStyle = getComputedStyle(scope);
  const elementScrolls = scope !== document.body && scope !== document.documentElement &&
    scope.scrollHeight > scope.clientHeight + 1 && /(auto|scroll)/.test(scopeStyle.overflowY);
  const scrollElement = elementScrolls ? scope : doc;
  const maxScroll = Math.max(0, scrollElement.scrollHeight - scrollElement.clientHeight);
  const expectedScroll = maxScroll * checkpoint / 100;
  if (elementScrolls) scope.scrollTo({ top: expectedScroll, behavior: 'instant' });
  else window.scrollTo({ top: expectedScroll, behavior: 'instant' });
  await new Promise((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(resolveFrame)));
  await new Promise((resolveTimer) => setTimeout(resolveTimer, 180));

  const vw = innerWidth;
  const vh = innerHeight;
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
  const intersects = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
  const styleVisible = (el) => {
    const c = getComputedStyle(el);
    return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.01;
  };
  const inScope = (el) => scope === el || scope.contains(el);
  const narrativeSelector = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,[data-chapter],[data-step],[data-scene]';
  const narrativeRoots = scope.matches(narrativeSelector) ? [scope] : [];
  const blocks = [...narrativeRoots, ...scope.querySelectorAll(narrativeSelector)].filter((el) => {
    const r = el.getBoundingClientRect();
    return styleVisible(el) && intersects(r) && (el.textContent || '').trim();
  }).slice(0, 60).map((el) => ({
    el: selectorOf(el),
    text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 180),
    rect: rectOf(el),
  }));
  const mediaSelector = 'img,picture,video,canvas,svg';
  const mediaRoots = scope.matches(mediaSelector) ? [scope] : [];
  const media = [...mediaRoots, ...scope.querySelectorAll(mediaSelector)].filter((el) => {
    const r = el.getBoundingClientRect();
    return styleVisible(el) && intersects(r);
  }).slice(0, 40).map((el) => ({ el: selectorOf(el), type: el.tagName.toLowerCase(), rect: rectOf(el) }));

  const all = [scope, ...scope.querySelectorAll('*')];
  const pins = all.filter((el) => {
    const p = getComputedStyle(el).position;
    return p === 'fixed' || p === 'sticky';
  }).slice(0, 40).map((el) => {
    const r = el.getBoundingClientRect();
    const c = getComputedStyle(el);
    const text = (el.textContent || '').trim();
    const hasMedia = !!el.querySelector('img,picture,video,canvas,svg');
    const visuallyEmpty = intersects(r) && styleVisible(el) && !text && !hasMedia &&
      c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none';
    return {
      el: selectorOf(el), position: c.position, rect: rectOf(el),
      inViewport: intersects(r), zeroArea: r.width === 0 || r.height === 0,
      styleVisible: styleVisible(el), opacity: Number(c.opacity), visuallyEmpty,
    };
  });
  const canvasRoots = scope.matches('canvas') ? [scope] : [];
  const canvases = [...canvasRoots, ...scope.querySelectorAll('canvas')].slice(0, 40).map((el) => {
    const r = el.getBoundingClientRect();
    const visible = styleVisible(el) && intersects(r);
    return {
      el: selectorOf(el), visible, rect: rectOf(el),
      buffer: { width: el.width, height: el.height },
      devicePixelRatio,
      effectiveDprX: r.width ? +(el.width / r.width).toFixed(2) : null,
      effectiveDprY: r.height ? +(el.height / r.height).toFixed(2) : null,
      zeroCssArea: styleVisible(el) && (r.width === 0 || r.height === 0),
      zeroBuffer: visible && (el.width === 0 || el.height === 0),
    };
  });
  const overflowElements = all.filter((el) => {
    if (!styleVisible(el)) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && (r.right > vw + 1 || r.left < -1);
  }).slice(0, 15).map((el) => ({ el: selectorOf(el), rect: rectOf(el) }));
  const actualScroll = elementScrolls ? scope.scrollTop : doc.scrollTop;
  const narrativeText = blocks.map((block) => `${block.el}:${block.text}`).join('|');

  return {
    checkpoint,
    direction,
    scroll: {
      mode: elementScrolls ? 'selector' : 'document', max: Math.round(maxScroll),
      expected: Math.round(expectedScroll), actual: Math.round(actualScroll),
      actualProgress: maxScroll ? +(actualScroll / maxScroll * 100).toFixed(2) : (checkpoint === 0 ? 0 : null),
      missedBy: Math.round(actualScroll - expectedScroll),
    },
    overflow: {
      page: doc.scrollWidth > vw + 1,
      scope: scope.scrollWidth > scope.clientWidth + 1,
      documentWidth: doc.scrollWidth,
      viewportWidth: vw,
      offenders: overflowElements,
    },
    narrative: {
      visibleBlocks: blocks.length,
      visibleTextLength: blocks.reduce((sum, block) => sum + block.text.length, 0),
      signature: narrativeText.slice(0, 5000),
      blocks,
    },
    visibleMedia: media,
    pins,
    canvases,
    measuredAt: new Date().toISOString(),
  };
}

function inspectFrame(frame) {
  if (frame.error) { report.errors.push(frame.error); return; }
  const at = `${frame.direction} ${frame.checkpoint}%`;
  const tolerance = Math.max(4, frame.scroll.max * 0.01);
  if (Math.abs(frame.scroll.missedBy) > tolerance) {
    report.issues.push({ code: 'scroll-checkpoint-missed', at, expected: frame.scroll.expected, actual: frame.scroll.actual });
  }
  if (frame.overflow.page || frame.overflow.scope) report.issues.push({ code: 'horizontal-overflow', at, page: frame.overflow.page, scope: frame.overflow.scope });
  if (!frame.narrative.visibleBlocks && !frame.visibleMedia.length) report.issues.push({ code: 'no-visible-narrative-or-media', at });
  for (const pin of frame.pins.filter((pin) => pin.visuallyEmpty || (pin.styleVisible && pin.zeroArea))) {
    report.issues.push({ code: 'likely-empty-pin', at, element: pin.el, zeroArea: pin.zeroArea });
  }
  for (const canvas of frame.canvases.filter((canvas) => canvas.zeroCssArea || canvas.zeroBuffer)) {
    report.issues.push({ code: 'canvas-has-zero-area', at, element: canvas.el, rect: canvas.rect, buffer: canvas.buffer });
  }
}

let browser;
let fatal = false;
try {
  const chromium = await loadChromium();
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {});
  const context = await browser.newContext({ viewport: report.viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => report.pageErrors.push(String(error.message || error).slice(0, 500)));
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  if (response && response.status() >= 400) report.warnings.push(`navigation returned HTTP ${response.status()}`);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => report.warnings.push('network idle was not reached within 5 seconds; measurements continued'));
  await page.waitForTimeout(300);
  if (selector && !await page.$(selector)) throw new Error(`selector not found: ${selector}`);

  const visits = [
    ...points.map((checkpoint) => ({ checkpoint, direction: 'forward' })),
    ...[...points].reverse().map((checkpoint) => ({ checkpoint, direction: 'backward' })),
  ];
  for (const visit of visits) {
    const frame = await page.evaluate(measureCheckpoint, { ...visit, rootSelector: selector });
    report.frames.push(frame);
    inspectFrame(frame);
  }

  for (const checkpoint of points) {
    const forward = report.frames.find((f) => f.direction === 'forward' && f.checkpoint === checkpoint);
    const backward = report.frames.find((f) => f.direction === 'backward' && f.checkpoint === checkpoint);
    if (!forward || !backward || forward.error || backward.error) continue;
    const reversal = {
      checkpoint,
      narrativeMatches: forward.narrative.signature === backward.narrative.signature,
      visibleMediaMatch: JSON.stringify(forward.visibleMedia) === JSON.stringify(backward.visibleMedia),
      scrollDelta: backward.scroll.actual - forward.scroll.actual,
    };
    report.reversals.push(reversal);
    const forwardBlank = !forward.narrative.visibleBlocks && !forward.visibleMedia.length;
    const backwardBlank = !backward.narrative.visibleBlocks && !backward.visibleMedia.length;
    if (forwardBlank !== backwardBlank) report.issues.push({ code: 'reverse-checkpoint-content-mismatch', checkpoint, forwardBlank, backwardBlank });
  }
  await context.close();
} catch (error) {
  fatal = true;
  report.errors.push(String(error.message || error));
} finally {
  if (browser) await browser.close().catch(() => {});
}

report.summary = {
  frames: report.frames.length,
  issues: report.issues.length,
  errors: report.errors.length,
  blankCheckpoints: report.frames.filter((f) => !f.error && !f.narrative.visibleBlocks && !f.visibleMedia.length).length,
  overflowCheckpoints: report.frames.filter((f) => !f.error && (f.overflow.page || f.overflow.scope)).length,
  reverseMismatches: report.reversals.filter((r) => !r.narrativeMatches).length,
};
writeFileSync(reportPath, JSON.stringify(report, null, 2));

if (options.json) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Scroll frames: ${report.summary.frames}; issues: ${report.summary.issues}; blank frames: ${report.summary.blankCheckpoints}`);
  for (const issue of report.issues.slice(0, 12)) console.log(`- ${issue.code}${issue.at ? ` (${issue.at})` : issue.checkpoint !== undefined ? ` (${issue.checkpoint}%)` : ''}`);
  if (report.issues.length > 12) console.log(`- ... ${report.issues.length - 12} more in the JSON report`);
  for (const error of report.errors) console.error(`error: ${error}`);
  console.log(`Report: ${reportPath}`);
  console.log('DOM measurements only; inspect rendered scenes before treating heuristics as defects.');
}
if (fatal) process.exitCode = 2;
else if (failOn === 'issues' && report.issues.length) process.exitCode = 1;
else if (failOn === 'errors' && report.errors.length) process.exitCode = 1;
