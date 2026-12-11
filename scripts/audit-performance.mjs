#!/usr/bin/env node
// audit-performance.mjs - lab timings, asset weight, long tasks, and scroll frame intervals.
//
//   node audit-performance.mjs <url-or-file> [--out ./performance-audit] [--scroll-ms 2500]
//     [--json] [--fail-on none|issues|errors]
//
// This is a headless lab sample, not CrUX, INP, or real-device GPU profiling. Needs Playwright:
// npm i -D playwright && npx playwright install chromium

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const usage = 'usage: node audit-performance.mjs <url-or-file> [--out dir] [--scroll-ms 2500] [--json] [--fail-on none|issues|errors]';
const valueOptions = new Set(['--out', '--scroll-ms', '--fail-on']);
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
let scrollMs;
try {
  options = parseArgs();
  if (options.help) { console.log(usage); process.exit(0); }
  if (options._.length !== 1) throw new Error('exactly one URL or file is required');
  scrollMs = Number(options['scroll-ms'] || 2500);
  if (!Number.isFinite(scrollMs) || scrollMs < 250 || scrollMs > 15000) throw new Error('--scroll-ms must be between 250 and 15000');
  if (!['none', 'issues', 'errors'].includes(options['fail-on'] || 'none')) throw new Error('--fail-on must be none, issues, or errors');
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}

const target = options._[0];
const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const outDir = resolve(options.out || './performance-audit');
const failOn = options['fail-on'] || 'none';
mkdirSync(outDir, { recursive: true });
const reportPath = resolve(outDir, 'performance-report.json');
const report = {
  url,
  viewport: { width: 1440, height: 900 },
  navigation: null,
  resources: null,
  assets: null,
  longTasks: null,
  eventTiming: null,
  frameTime: null,
  interaction: null,
  issues: [],
  errors: [],
  warnings: [],
  pageErrors: [],
  limitations: [
    'Headless requestAnimationFrame intervals are not presented GPU frames or real-device FPS; background throttling and host load affect them.',
    'Synthetic keyboard interaction is not a user study or an INP measurement. Event Timing and long-task overlap do not prove event attribution.',
    'Long Tasks API attribution is coarse, cross-origin attribution is limited, and some browsers do not support longtask/event entries.',
    'Zero resource sizes can mean cache use, file:// loading, or missing Timing-Allow-Origin; they do not always mean a zero-byte asset.',
    'Transfer size includes protocol overhead where exposed; encoded/decoded body sizes describe the resource body.',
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

// Starts observers before application code so load-time tasks and resources are included.
function observePerformance() {
  const state = {
    supported: { longtask: false, event: false, 'largest-contentful-paint': false, 'layout-shift': false },
    longTasks: [],
    eventTiming: [],
    largestContentfulPaints: [],
    layoutShifts: [],
    errors: [],
    resourceBufferOverflow: false,
    droppedLongTasks: 0,
    droppedEventEntries: 0,
    observers: [],
  };
  try { performance.setResourceTimingBufferSize(10000); }
  catch (error) { state.errors.push(`resource buffer: ${String(error.message || error)}`); }
  try { performance.addEventListener('resourcetimingbufferfull', () => { state.resourceBufferOverflow = true; }); }
  catch (error) { state.errors.push(`resource buffer event: ${String(error.message || error)}`); }
  if (typeof PerformanceObserver === 'undefined') {
    state.errors.push('PerformanceObserver is unavailable');
  } else {
    const supported = PerformanceObserver.supportedEntryTypes || [];
    state.supported.longtask = supported.includes('longtask');
    state.supported.event = supported.includes('event');
    if (state.supported.longtask) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (state.longTasks.length >= 500) { state.droppedLongTasks++; continue; }
            let attribution = [];
            try {
              attribution = [...(entry.attribution || [])].map((item) => ({
                name: item.name, containerType: item.containerType, containerName: item.containerName,
                containerSrc: item.containerSrc, containerId: item.containerId,
              }));
            } catch { /* attribution is optional */ }
            state.longTasks.push({ name: entry.name, startTime: entry.startTime, duration: entry.duration, attribution });
          }
        });
        observer.observe({ type: 'longtask', buffered: true });
        state.observers.push(observer);
      } catch (error) { state.errors.push(`longtask observer: ${String(error.message || error)}`); state.supported.longtask = false; }
    }
    if (state.supported.event) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (state.eventTiming.length >= 500) { state.droppedEventEntries++; continue; }
            state.eventTiming.push({
              name: entry.name, startTime: entry.startTime, duration: entry.duration,
              processingStart: entry.processingStart, processingEnd: entry.processingEnd,
              interactionId: entry.interactionId,
              target: entry.target && entry.target.tagName ? entry.target.tagName.toLowerCase() : null,
            });
          }
        });
        observer.observe({ type: 'event', buffered: true, durationThreshold: 16 });
        state.observers.push(observer);
      } catch (error) { state.errors.push(`event observer: ${String(error.message || error)}`); state.supported.event = false; }
    }
    for (const type of ['largest-contentful-paint', 'layout-shift']) {
      if (!supported.includes(type)) continue;
      try {
        const observer = new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (type === 'largest-contentful-paint') {
              state.supported[type] = true;
              state.largestContentfulPaints.push({ startTime: entry.startTime, renderTime: entry.renderTime, loadTime: entry.loadTime, size: entry.size, url: entry.url || null, tag: entry.element?.tagName || null });
            } else {
              state.supported[type] = true;
              if (!entry.hadRecentInput) state.layoutShifts.push({ startTime: entry.startTime, value: entry.value });
            }
          }
        });
        observer.observe({ type, buffered: true });
        state.observers.push(observer);
      } catch (error) { state.errors.push(`${type} observer: ${String(error.message || error)}`); }
    }
  }
  Object.defineProperty(globalThis, '__auditPerformance', { value: state, configurable: true });
}

// Samples rAF intervals while programmatically scrolling out and back for a fixed duration.
function sampleScroll(durationMs) {
  const doc = document.scrollingElement || document.documentElement;
  const maxScroll = Math.max(0, doc.scrollHeight - doc.clientHeight);
  const intervals = [];
  const initialScroll = doc.scrollTop;
  window.scrollTo({ top: 0, behavior: 'instant' });
  return new Promise((resolveSample) => {
    let previous = null;
    let start = null;
    let finished = false;
    const watchdog = setTimeout(() => finish('watchdog-timeout'), durationMs + 3000);
    function finish(reason) {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      const end = performance.now();
      resolveSample({
        reason,
        startTime: start === null ? end : start,
        endTime: end,
        elapsedMs: start === null ? 0 : end - start,
        intervals,
        frameCount: intervals.length + (start === null ? 0 : 1),
        scroll: { max: maxScroll, initial: initialScroll, final: doc.scrollTop, possible: maxScroll > 0 },
      });
    }
    function tick(now) {
      if (finished) return;
      if (start === null) start = now;
      if (previous !== null) intervals.push(+(now - previous).toFixed(3));
      previous = now;
      const progress = Math.min(1, (now - start) / durationMs);
      const outAndBack = 0.5 - 0.5 * Math.cos(progress * Math.PI * 2);
      window.scrollTo({ top: maxScroll * outAndBack, behavior: 'instant' });
      if (progress < 1) requestAnimationFrame(tick);
      else finish('complete');
    }
    requestAnimationFrame(tick);
  });
}

// Explicit fields avoid relying on browser-specific PerformanceEntry serialization.
function gatherPerformance() {
  const state = globalThis.__auditPerformance;
  const navigationEntry = performance.getEntriesByType('navigation')[0];
  const navigation = navigationEntry ? {
    name: navigationEntry.name,
    startTime: navigationEntry.startTime,
    duration: navigationEntry.duration,
    domInteractive: navigationEntry.domInteractive,
    domContentLoadedEventEnd: navigationEntry.domContentLoadedEventEnd,
    loadEventEnd: navigationEntry.loadEventEnd,
    responseStart: navigationEntry.responseStart,
    responseEnd: navigationEntry.responseEnd,
    transferSize: navigationEntry.transferSize,
    encodedBodySize: navigationEntry.encodedBodySize,
    decodedBodySize: navigationEntry.decodedBodySize,
    nextHopProtocol: navigationEntry.nextHopProtocol,
    type: navigationEntry.type,
  } : null;
  const resources = performance.getEntriesByType('resource').map((entry) => ({
    name: entry.name,
    initiatorType: entry.initiatorType,
    startTime: entry.startTime,
    duration: entry.duration,
    responseEnd: entry.responseEnd,
    transferSize: entry.transferSize,
    encodedBodySize: entry.encodedBodySize,
    decodedBodySize: entry.decodedBodySize,
    nextHopProtocol: entry.nextHopProtocol,
    deliveryType: entry.deliveryType || null,
    responseStatus: entry.responseStatus === undefined ? null : entry.responseStatus,
  }));
  return {
    navigation,
    resources,
    observer: state ? {
      supported: state.supported,
      longTasks: state.longTasks,
      eventTiming: state.eventTiming,
      largestContentfulPaints: state.largestContentfulPaints,
      layoutShifts: state.layoutShifts,
      errors: state.errors,
      resourceBufferOverflow: state.resourceBufferOverflow,
      droppedLongTasks: state.droppedLongTasks,
      droppedEventEntries: state.droppedEventEntries,
    } : { error: 'performance instrumentation was not installed' },
  };
}

function assetType(resource) {
  let path = resource.name.toLowerCase();
  try { path = new URL(resource.name, url).pathname.toLowerCase(); } catch { /* use the raw name */ }
  const extension = (path.match(/\.([a-z0-9]+)$/) || [])[1] || '';
  if (['glb', 'gltf', 'fbx', 'obj', 'stl', 'ply', 'usdz', 'usd', 'drc', 'splat', 'ksplat'].includes(extension)) return 'model';
  if (extension === 'bin') return 'model-or-binary';
  if (['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'svg', 'ktx2', 'basis', 'dds', 'hdr', 'exr', 'tif', 'tiff'].includes(extension)) return 'texture';
  if (['woff', 'woff2', 'ttf', 'otf', 'eot'].includes(extension) || resource.initiatorType === 'font') return 'font';
  if (['mp4', 'webm', 'mov', 'mp3', 'wav', 'ogg', 'm4a'].includes(extension) || ['video', 'audio'].includes(resource.initiatorType)) return 'media';
  if (extension === 'js' || resource.initiatorType === 'script') return 'script';
  if (extension === 'css' || resource.initiatorType === 'css' || resource.initiatorType === 'link' && resource.name.includes('.css')) return 'style';
  return 'other';
}

const sizeFields = ['transferSize', 'encodedBodySize', 'decodedBodySize'];
function emptySizes() { return { count: 0, transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, zeroTransferSize: 0 }; }
function addSizes(total, entry) {
  total.count++;
  for (const field of sizeFields) total[field] += Number(entry[field]) || 0;
  if (!entry.transferSize) total.zeroTransferSize++;
}
function slimResource(resource) {
  return {
    name: resource.name, assetType: assetType(resource), initiatorType: resource.initiatorType,
    duration: +resource.duration.toFixed(1), transferSize: resource.transferSize,
    encodedBodySize: resource.encodedBodySize, decodedBodySize: resource.decodedBodySize,
    nextHopProtocol: resource.nextHopProtocol, deliveryType: resource.deliveryType,
  };
}
function percentile(sorted, p) {
  if (!sorted.length) return null;
  return sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)];
}
function frameStats(intervals) {
  const sorted = [...intervals].sort((a, b) => a - b);
  const mean = intervals.length ? intervals.reduce((sum, value) => sum + value, 0) / intervals.length : null;
  return {
    samples: intervals.length,
    meanMs: mean === null ? null : +mean.toFixed(2),
    p50Ms: percentile(sorted, 0.5),
    p95Ms: percentile(sorted, 0.95),
    p99Ms: percentile(sorted, 0.99),
    maxMs: sorted.length ? sorted[sorted.length - 1] : null,
    estimatedRafFps: mean ? +(1000 / mean).toFixed(1) : null,
    intervalsOver34Ms: intervals.filter((value) => value > 34).length,
    intervalsOver50Ms: intervals.filter((value) => value > 50).length,
    intervals: intervals.slice(0, 1500),
    intervalsTruncated: intervals.length > 1500,
  };
}
function overlapping(entries, range) {
  if (!range) return [];
  return entries.filter((entry) => entry.startTime < range.endTime && entry.startTime + entry.duration > range.startTime);
}

let browser;
let fatal = false;
try {
  const chromium = await loadChromium();
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {});
  const context = await browser.newContext({ viewport: report.viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => report.pageErrors.push(String(error.message || error).slice(0, 500)));
  await page.addInitScript(observePerformance);
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  if (response && response.status() >= 400) report.warnings.push(`navigation returned HTTP ${response.status()}`);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => report.warnings.push('network idle was not reached within 5 seconds; sampling continued'));
  await page.waitForTimeout(250);

  await page.bringToFront();
  const interactionStart = await page.evaluate(() => performance.now());
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(100);
  const interactionEnd = await page.evaluate(() => performance.now());
  const focusedElement = await page.evaluate(() => {
    const el = document.activeElement;
    return el ? `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}` : null;
  });
  const rawFrames = await page.evaluate(sampleScroll, scrollMs);
  await page.waitForTimeout(150);
  const measured = await page.evaluate(gatherPerformance);
  if (measured.observer.error) throw new Error(measured.observer.error);

  report.navigation = measured.navigation;
  const resources = measured.resources;
  const resourceTotals = emptySizes();
  const byAssetType = {};
  const byInitiator = {};
  for (const resource of resources) {
    addSizes(resourceTotals, resource);
    const type = assetType(resource);
    const initiator = resource.initiatorType || 'unknown';
    if (!byAssetType[type]) byAssetType[type] = emptySizes();
    if (!byInitiator[initiator]) byInitiator[initiator] = emptySizes();
    addSizes(byAssetType[type], resource);
    addSizes(byInitiator[initiator], resource);
  }
  const sortedResources = [...resources].sort((a, b) =>
    (b.transferSize || b.encodedBodySize) - (a.transferSize || a.encodedBodySize) || b.duration - a.duration);
  report.resources = {
    count: resources.length,
    totals: resourceTotals,
    byAssetType,
    byInitiator,
    bufferOverflow: measured.observer.resourceBufferOverflow,
    entries: sortedResources.slice(0, 150).map(slimResource),
    entriesTruncated: resources.length > 150,
  };
  if (measured.observer.resourceBufferOverflow) report.warnings.push('resource timing buffer overflowed; the resource list is incomplete');

  const models = resources.filter((resource) => assetType(resource) === 'model');
  const binaryCandidates = resources.filter((resource) => assetType(resource) === 'model-or-binary');
  const textures = resources.filter((resource) => assetType(resource) === 'texture');
  const assetSummary = {};
  for (const type of ['model', 'model-or-binary', 'texture', 'font', 'media', 'script', 'style', 'other']) {
    assetSummary[type] = byAssetType[type] || emptySizes();
  }
  report.assets = {
    summary: assetSummary,
    models: models.map(slimResource),
    binaryModelCandidates: binaryCandidates.map(slimResource),
    textures: textures.slice(0, 200).map(slimResource),
    texturesTruncated: textures.length > 200,
    classificationCaveat: '.bin files are only model candidates; images and environment maps are grouped as textures, including KTX2/Basis/HDR/EXR.',
  };

  const taskEntries = measured.observer.longTasks;
  const scrollTasks = overlapping(taskEntries, rawFrames);
  const interactionRange = { startTime: interactionStart, endTime: interactionEnd };
  const interactionTasks = overlapping(taskEntries, interactionRange);
  report.longTasks = {
    supported: measured.observer.supported.longtask,
    count: taskEntries.length,
    droppedEntries: measured.observer.droppedLongTasks,
    totalDurationMs: +taskEntries.reduce((sum, task) => sum + task.duration, 0).toFixed(1),
    blockingTimeOver50Ms: +taskEntries.reduce((sum, task) => sum + Math.max(0, task.duration - 50), 0).toFixed(1),
    longestMs: taskEntries.length ? +Math.max(...taskEntries.map((task) => task.duration)).toFixed(1) : null,
    duringScrollCount: scrollTasks.length,
    entries: taskEntries,
    observerErrors: measured.observer.errors,
  };
  report.eventTiming = {
    supported: measured.observer.supported.event,
    droppedEntries: measured.observer.droppedEventEntries,
    entries: measured.observer.eventTiming,
  };
  report.frameTime = {
    ...frameStats(rawFrames.intervals),
    requestedScrollMs: scrollMs,
    elapsedMs: +rawFrames.elapsedMs.toFixed(1),
    startTime: rawFrames.startTime,
    endTime: rawFrames.endTime,
    completion: rawFrames.reason,
    scroll: rawFrames.scroll,
    longTasksDuringScroll: scrollTasks,
  };
  report.interaction = {
    method: 'Playwright keyboard: Tab, then Shift+Tab; no control activated',
    startTime: interactionStart,
    endTime: interactionEnd,
    durationMs: +(interactionEnd - interactionStart).toFixed(1),
    focusedElement,
    overlappingLongTasks: interactionTasks,
    eventEntries: overlapping(measured.observer.eventTiming, interactionRange),
    caveats: [
      'A long task overlapping an interaction is correlation, not proof that the event handler caused it.',
      'Event Timing entries at the 16ms threshold are samples, not a field INP score.',
      'Synthetic focus changes can run application handlers and may scroll the page.',
    ],
  };

  const combined = emptySizes();
  if (measured.navigation) addSizes(combined, measured.navigation);
  combined.count = resourceTotals.count + (measured.navigation ? 1 : 0);
  for (const field of sizeFields) combined[field] = resourceTotals[field] + (measured.navigation ? measured.navigation[field] || 0 : 0);
  combined.zeroTransferSize = resourceTotals.zeroTransferSize + (measured.navigation && !measured.navigation.transferSize ? 1 : 0);
  report.transferTotals = { navigationAndResources: combined };
  if (url.startsWith('file:')) report.warnings.push('file:// navigation commonly reports zero transfer sizes; decoded sizes and resource counts may be more useful');

  if (taskEntries.length) report.issues.push({ code: 'long-tasks-observed', count: taskEntries.length, duringScroll: scrollTasks.length, longestMs: report.longTasks.longestMs });
  if (report.frameTime.p95Ms > 50) report.issues.push({ code: 'slow-scroll-frame-interval', p95Ms: report.frameTime.p95Ms, over50Ms: report.frameTime.intervalsOver50Ms });
  await context.close();
} catch (error) {
  fatal = true;
  report.errors.push(String(error.message || error));
} finally {
  if (browser) await browser.close().catch(() => {});
}

report.summary = {
  issues: report.issues.length,
  errors: report.errors.length,
  resourceCount: report.resources ? report.resources.count : null,
  transferSize: report.transferTotals ? report.transferTotals.navigationAndResources.transferSize : null,
  longTaskCount: report.longTasks ? report.longTasks.count : null,
  scrollFrameP95Ms: report.frameTime ? report.frameTime.p95Ms : null,
};
writeFileSync(reportPath, JSON.stringify(report, null, 2));

if (options.json) console.log(JSON.stringify(report, null, 2));
else {
  const mb = (bytes) => bytes === null || bytes === undefined ? 'not measured' : `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
  console.log(`Transfer (navigation + measured resources): ${mb(report.summary.transferSize)} across ${report.summary.resourceCount ?? '?'} resources`);
  if (report.navigation) console.log(`Navigation: DOMContentLoaded ${report.navigation.domContentLoadedEventEnd.toFixed(0)}ms, load ${report.navigation.loadEventEnd.toFixed(0)}ms`);
  if (report.longTasks) console.log(`Long tasks: ${report.longTasks.supported ? report.longTasks.count : 'unsupported'}; blocking over 50ms: ${report.longTasks.blockingTimeOver50Ms}ms`);
  if (report.frameTime) console.log(`Scroll rAF: p95 ${report.frameTime.p95Ms ?? '?'}ms, max ${report.frameTime.maxMs ?? '?'}ms, ${report.frameTime.intervalsOver50Ms} intervals over 50ms`);
  if (report.assets) {
    console.log(`Models: ${report.assets.models.length} (${mb(report.assets.summary.model.transferSize)}); .bin candidates: ${report.assets.binaryModelCandidates.length}`);
    console.log(`Textures/images: ${report.assets.summary.texture.count} (${mb(report.assets.summary.texture.transferSize)})`);
  }
  for (const issue of report.issues) console.log(`- ${issue.code}`);
  for (const warning of report.warnings) console.log(`warning: ${warning}`);
  for (const error of report.errors) console.error(`error: ${error}`);
  console.log(`Report: ${reportPath}`);
  console.log('Lab measurements only: rAF is not presented FPS, and synthetic interaction is not INP.');
}
if (fatal) process.exitCode = 2;
else if (failOn === 'issues' && report.issues.length) process.exitCode = 1;
else if (failOn === 'errors' && report.errors.length) process.exitCode = 1;
