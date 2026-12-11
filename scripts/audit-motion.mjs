#!/usr/bin/env node
// audit-motion.mjs - compare normal and prefers-reduced-motion animation contexts.
//
//   node audit-motion.mjs <url-or-file> [--out ./motion-audit] [--sample-ms 600]
//     [--json] [--fail-on none|issues|errors]
//
// Uses document.getAnimations(), computed CSS, rAF counts, and style mutations. Activity is not proof of visible motion.
// Needs Playwright: npm i -D playwright && npx playwright install chromium

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const usage = 'usage: node audit-motion.mjs <url-or-file> [--out dir] [--sample-ms 600] [--json] [--fail-on none|issues|errors]';
const valueOptions = new Set(['--out', '--sample-ms', '--fail-on']);
const flagOptions = new Set(['--json', '--help']);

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
let sampleMs;
try {
  options = parseArgs();
  if (options.help) { console.log(usage); process.exit(0); }
  if (options._.length !== 1) throw new Error('exactly one URL or file is required');
  sampleMs = Number(options['sample-ms'] || 600);
  if (!Number.isFinite(sampleMs) || sampleMs < 0 || sampleMs > 10000) throw new Error('--sample-ms must be between 0 and 10000');
  if (!['none', 'issues', 'errors'].includes(options['fail-on'] || 'none')) throw new Error('--fail-on must be none, issues, or errors');
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}

const target = options._[0];
const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const outDir = resolve(options.out || './motion-audit');
const failOn = options['fail-on'] || 'none';
mkdirSync(outDir, { recursive: true });
const reportPath = resolve(outDir, 'motion-report.json');
const report = {
  url,
  viewport: { width: 1440, height: 900 },
  sampleMs,
  normal: null,
  reducedMotion: null,
  comparison: null,
  issues: [],
  errors: [],
  warnings: [],
  limitations: [
    'document.getAnimations() covers Web Animations, CSS animations, and CSS transitions exposed by the browser.',
    'Computed CSS finds declared animation/transition and smooth-scroll settings, not whether every declaration produces visible movement.',
    'rAF callback and direct style-mutation counts are activity candidates, not proof of visible motion or attribution.',
    'Scroll handlers, WebGL/shader pixels, video, and animated images still require rendered review.',
    'Reduced-motion findings are likely failures, not a requirement to remove all opacity, color, or other non-spatial animation.',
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

// Additional candidates only: rAF and direct-style activity do not prove visible motion.
function instrumentMotion() {
  const state = { requested: 0, callbacks: 0, cancelled: 0, pending: 0, styleMutations: 0, observedElements: 0 };
  const pending = new Set();
  const request = globalThis.requestAnimationFrame?.bind(globalThis);
  const cancel = globalThis.cancelAnimationFrame?.bind(globalThis);
  if (request && cancel) {
    globalThis.requestAnimationFrame = callback => {
      let id;
      state.requested++;
      id = request(timestamp => {
        pending.delete(id);
        state.pending = pending.size;
        state.callbacks++;
        callback(timestamp);
      });
      pending.add(id);
      state.pending = pending.size;
      return id;
    };
    globalThis.cancelAnimationFrame = id => {
      pending.delete(id);
      state.pending = pending.size;
      state.cancelled++;
      cancel(id);
    };
  }
  addEventListener('DOMContentLoaded', () => {
    const observer = new MutationObserver(records => {
      for (const record of records) if (record.type === 'attributes' && record.attributeName === 'style') state.styleMutations++;
      state.observedElements = document.querySelectorAll('*').length;
    });
    observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['style'] });
    globalThis.__auditMotionObserver = observer;
  }, { once: true });
  Object.defineProperty(globalThis, '__auditMotion', { value: state, configurable: true });
}

// Runs wholly in the page so animation identity and currentTime can be sampled twice.
async function collectMotion(waitMs) {
  const selectorOf = (el) => {
    if (!el || !el.tagName) return null;
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className.trim()
      ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '';
    return `${el.tagName.toLowerCase()}${id}${cls}`.slice(0, 100);
  };
  const motionProperties = new Set([
    'transform', 'translate', 'rotate', 'scale', 'offset-distance', 'offset-path', 'offset-rotate',
    'top', 'right', 'bottom', 'left', 'inset', 'width', 'height', 'margin', 'padding',
    'perspective', 'background-position', 'object-position', 'scroll-behavior', 'clip-path',
  ]);
  const ids = new WeakMap();
  let nextId = 1;
  const info = (animation) => {
    if (!ids.has(animation)) ids.set(animation, nextId++);
    const effect = animation.effect || null;
    let timing = {};
    let frames = [];
    try { if (effect && effect.getTiming) timing = effect.getTiming(); } catch { /* unsupported effect */ }
    try { if (effect && effect.getKeyframes) frames = effect.getKeyframes(); } catch { /* unsupported effect */ }
    const properties = [...new Set(frames.flatMap((frame) => Object.keys(frame)))].filter((key) =>
      !['offset', 'computedOffset', 'easing', 'composite'].includes(key));
    const normalized = properties.map((property) => property.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`).toLowerCase());
    const spatialProperties = normalized.filter((property) => motionProperties.has(property) ||
      ['margin', 'padding', 'inset'].some((prefix) => property.startsWith(`${prefix}-`)));
    return {
      id: ids.get(animation),
      type: animation.constructor ? animation.constructor.name : 'Animation',
      name: animation.animationName || animation.transitionProperty || null,
      target: effect && effect.target ? selectorOf(effect.target) : null,
      pseudoElement: effect && effect.pseudoElement ? effect.pseudoElement : null,
      playState: animation.playState,
      active: animation.playState === 'running' || animation.playState === 'pending',
      pending: !!animation.pending,
      currentTime: typeof animation.currentTime === 'number' ? +animation.currentTime.toFixed(2) : animation.currentTime,
      playbackRate: animation.playbackRate,
      duration: timing.duration,
      iterations: timing.iterations === Infinity ? 'infinite' : timing.iterations,
      infinite: timing.iterations === Infinity,
      delay: timing.delay,
      fill: timing.fill,
      direction: timing.direction,
      animatedProperties: normalized,
      spatialProperties,
    };
  };
  const supported = typeof document.getAnimations === 'function';
  const snapshot = () => {
    if (!supported) return { supported: false, count: 0, active: 0, infinite: 0, activeSpatialOrInfinite: 0, entries: [], truncated: false };
    const animations = document.getAnimations();
    const entries = animations.map(info);
    return {
      supported: true,
      count: entries.length,
      active: entries.filter((entry) => entry.active).length,
      infinite: entries.filter((entry) => entry.infinite).length,
      activeSpatialOrInfinite: entries.filter((entry) => entry.active && (entry.infinite || entry.spatialProperties.length)).length,
      entries: entries.slice(0, 250),
      truncated: entries.length > 250,
    };
  };
  const initial = snapshot();
  if (waitMs) await new Promise((resolveTimer) => setTimeout(resolveTimer, waitMs));
  const sampled = snapshot();
  const later = new Map(sampled.entries.map((entry) => [entry.id, entry]));
  const progressed = initial.entries.filter((entry) => {
    const next = later.get(entry.id);
    return next && typeof entry.currentTime === 'number' && typeof next.currentTime === 'number' && next.currentTime !== entry.currentTime;
  }).length;

  const split = (value) => value.split(',').map((part) => part.trim());
  const positiveDuration = (value) => split(value).some((part) => /^\s*(?:\d*\.)?\d+m?s\s*$/.test(part) && parseFloat(part) > 0);
  const elements = [...document.querySelectorAll('*')];
  const animations = [];
  const transitions = [];
  const smoothScroll = [];
  for (const el of elements.slice(0, 5000)) {
    for (const pseudo of [null, '::before', '::after']) {
      let c;
      try { c = getComputedStyle(el, pseudo); } catch { continue; }
      if (pseudo && c.content === 'none' && c.animationName === 'none') continue;
      const target = `${selectorOf(el)}${pseudo || ''}`;
      if (c.animationName !== 'none') {
        const iterations = split(c.animationIterationCount);
        const playStates = split(c.animationPlayState);
        const hasInfinite = iterations.includes('infinite');
        const hasRunningInfinite = hasInfinite && positiveDuration(c.animationDuration) && playStates.some((state) => state !== 'paused');
        animations.push({
          target, name: c.animationName, duration: c.animationDuration,
          iterations: c.animationIterationCount, playState: c.animationPlayState,
          infinite: hasInfinite, runningInfinite: hasRunningInfinite,
          positiveDuration: positiveDuration(c.animationDuration),
        });
      }
      if (c.transitionProperty !== 'none' && positiveDuration(c.transitionDuration)) {
        transitions.push({ target, property: c.transitionProperty, duration: c.transitionDuration });
      }
      if (c.scrollBehavior === 'smooth') smoothScroll.push({ target });
    }
  }
  return {
    mediaReduceMatches: matchMedia('(prefers-reduced-motion: reduce)').matches,
    animations: { supported, initial, sampled, progressed },
    computedCss: {
      scannedElements: Math.min(elements.length, 5000),
      totalElements: elements.length,
      truncated: elements.length > 5000,
      animations: animations.slice(0, 250),
      animationCount: animations.length,
      transitions: transitions.slice(0, 250),
      transitionCount: transitions.length,
      smoothScroll: smoothScroll.slice(0, 100),
      smoothScrollCount: smoothScroll.length,
      listsTruncated: animations.length > 250 || transitions.length > 250 || smoothScroll.length > 100,
    },
    sampledAt: new Date().toISOString(),
  };
}

function activeSpatial(result) {
  if (!result || !result.animations.sampled) return 0;
  return result.animations.sampled.activeSpatialOrInfinite || 0;
}

let browser;
let fatal = false;
try {
  const chromium = await loadChromium();
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {});
  for (const mode of ['normal', 'reducedMotion']) {
    const context = await browser.newContext({
      viewport: report.viewport,
      deviceScaleFactor: 1,
      reducedMotion: mode === 'reducedMotion' ? 'reduce' : 'no-preference',
    });
    const page = await context.newPage();
    await page.addInitScript(instrumentMotion);
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(String(error.message || error).slice(0, 500)));
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    if (response && response.status() >= 400) report.warnings.push(`${mode}: navigation returned HTTP ${response.status()}`);
    await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => report.warnings.push(`${mode}: network idle was not reached within 5 seconds; sampling continued`));
    await page.waitForTimeout(250);
    report[mode] = await page.evaluate(collectMotion, sampleMs);
    report[mode].activity = await page.evaluate(() => ({ ...globalThis.__auditMotion }));
    report[mode].pageErrors = pageErrors;
    await context.close();
  }

  const reducedEntries = report.reducedMotion.animations.sampled.entries || [];
  for (const entry of reducedEntries.filter((item) => item.active && (item.infinite || item.spatialProperties.length))) {
    const reasons = [];
    if (entry.infinite) reasons.push('infinite');
    if (entry.spatialProperties.length) reasons.push(`spatial: ${entry.spatialProperties.join(', ')}`);
    report.issues.push({
      code: 'reduced-motion-active-animation', target: entry.target, name: entry.name,
      type: entry.type, reasons, playState: entry.playState,
    });
  }
  const represented = new Set(reducedEntries.map((entry) => `${entry.target}|${entry.name || ''}`));
  for (const animation of report.reducedMotion.computedCss.animations.filter((item) => item.runningInfinite)) {
    if (represented.has(`${animation.target}|${animation.name}`)) continue;
    report.issues.push({ code: 'reduced-motion-infinite-css', target: animation.target, name: animation.name, duration: animation.duration });
  }
  for (const item of report.reducedMotion.computedCss.smoothScroll) {
    report.issues.push({ code: 'reduced-motion-smooth-scroll', target: item.target });
  }
  const reducedActivity = report.reducedMotion.activity;
  if (reducedActivity?.pending > 0) {
    report.issues.push({
      code: 'reduced-motion-raf-pending', count: reducedActivity.pending,
      callbacks: reducedActivity.callbacks, styleMutations: reducedActivity.styleMutations,
      heuristic: 'Pending rAF work may be benign scheduling; inspect the renderer before treating it as visible motion.'
    });
  }
  report.comparison = {
    normalActive: report.normal.animations.sampled.active,
    reducedActive: report.reducedMotion.animations.sampled.active,
    normalInfinite: report.normal.animations.sampled.infinite,
    reducedInfinite: report.reducedMotion.animations.sampled.infinite,
    normalActiveSpatialOrInfinite: activeSpatial(report.normal),
    reducedActiveSpatialOrInfinite: activeSpatial(report.reducedMotion),
    reducedMediaQueryMatches: report.reducedMotion.mediaReduceMatches,
    normalMediaQueryMatches: report.normal.mediaReduceMatches,
  };
} catch (error) {
  fatal = true;
  report.errors.push(String(error.message || error));
} finally {
  if (browser) await browser.close().catch(() => { });
}

report.summary = {
  issues: report.issues.length,
  errors: report.errors.length,
  normalActive: report.comparison ? report.comparison.normalActive : null,
  reducedActive: report.comparison ? report.comparison.reducedActive : null,
  normalInfinite: report.comparison ? report.comparison.normalInfinite : null,
  reducedInfinite: report.comparison ? report.comparison.reducedInfinite : null,
  reducedPendingRaf: report.reducedMotion?.activity?.pending ?? null,
  reducedStyleMutations: report.reducedMotion?.activity?.styleMutations ?? null,
};
writeFileSync(reportPath, JSON.stringify(report, null, 2));

if (options.json) console.log(JSON.stringify(report, null, 2));
else {
  if (report.comparison) {
    console.log(`Active animations: normal ${report.comparison.normalActive}, reduced motion ${report.comparison.reducedActive}`);
    console.log(`Infinite animations: normal ${report.comparison.normalInfinite}, reduced motion ${report.comparison.reducedInfinite}`);
  }
  console.log(`Likely reduced-motion issues: ${report.issues.length}`);
  for (const issue of report.issues.slice(0, 12)) console.log(`- ${issue.code}: ${issue.target || 'unknown target'}${issue.name ? ` (${issue.name})` : ''}`);
  if (report.issues.length > 12) console.log(`- ... ${report.issues.length - 12} more in the JSON report`);
  for (const error of report.errors) console.error(`error: ${error}`);
  console.log(`Report: ${reportPath}`);
  console.log(`Reduced-motion rAF pending: ${report.summary.reducedPendingRaf ?? '?'}; style mutations sampled: ${report.summary.reducedStyleMutations ?? '?'}.`);
  console.log('Activity counts are heuristics; WebGL/video motion and visible results still need rendered review.');
}
if (fatal) process.exitCode = 2;
else if (failOn === 'issues' && report.issues.length) process.exitCode = 1;
else if (failOn === 'errors' && report.errors.length) process.exitCode = 1;
