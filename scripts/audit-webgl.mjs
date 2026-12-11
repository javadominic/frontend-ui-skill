#!/usr/bin/env node
// audit-webgl.mjs - inventory canvas/WebGL contexts, DPR, events, and fallback evidence.
//
//   node audit-webgl.mjs <url-or-file> [--out ./webgl-audit] [--disable-webgl]
//     [--simulate-context-loss] [--json] [--fail-on none|issues|errors]
//
// --disable-webgl patches canvas getContext before page scripts run. --simulate-context-loss
// uses WEBGL_lose_context after the initial inventory so fallback/restoration can be inspected.
// Needs Playwright: npm i -D playwright && npx playwright install chromium

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const usage = 'usage: node audit-webgl.mjs <url-or-file> [--out dir] [--disable-webgl] [--simulate-context-loss] [--json] [--fail-on none|issues|errors]';
const valueOptions = new Set(['--out', '--fail-on']);
const flagOptions = new Set(['--disable-webgl', '--simulate-context-loss', '--json', '--help']);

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
  if (!['none', 'issues', 'errors'].includes(options['fail-on'] || 'none')) throw new Error('--fail-on must be none, issues, or errors');
} catch (error) {
  console.error(`${error.message}\n${usage}`);
  process.exit(2);
}

const target = options._[0];
const url = /^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href;
const outDir = resolve(options.out || './webgl-audit');
const disableWebGL = !!options['disable-webgl'];
const simulateContextLoss = !!options['simulate-context-loss'];
const failOn = options['fail-on'] || 'none';
mkdirSync(outDir, { recursive: true });
const reportPath = resolve(outDir, 'webgl-report.json');
const report = {
  url,
  disableWebGL,
  simulateContextLoss,
  contextLossSimulation: null,
  availability: null,
  canvases: null,
  renderers: null,
  contextEvents: [],
  resources: null,
  draws: null,
  fallbackEvidence: null,
  issues: [],
  errors: [],
  warnings: [],
  pageErrors: [],
  limitations: [
    'Instrumentation covers the main frame. Cross-origin frames, workers, and OffscreenCanvas objects created inside workers are not inventoried.',
    'Fallback candidates are DOM heuristics; canvas pixels, remote images, and rendered 3D content are not judged for visual equivalence.',
    'Canvas fallback text and noscript content are recorded separately because they may not be displayed when WebGL alone fails.',
    'Context loss is forced only with --simulate-context-loss. Without restoration, a visible static fallback can be a valid result rather than a defect.',
    'Resource create/delete balances and triangle counts are instrumentation estimates, not actual GPU memory or driver profiling.',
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

// Installed before application code. It observes, and optionally blocks, WebGL getContext calls.
function instrumentWebGL(disabled) {
  const state = {
    disabled,
    probing: false,
    calls: [],
    contexts: [],
    contextRefs: [],
    events: [],
    droppedCalls: 0,
    resources: {},
    draws: {},
    nextCanvasId: 1,
    nextContextId: 1,
  };
  const canvasIds = new WeakMap();
  const contextIds = new WeakMap();
  const listened = new WeakSet();
  const idFor = (canvas) => {
    if (!canvasIds.has(canvas)) canvasIds.set(canvas, state.nextCanvasId++);
    return canvasIds.get(canvas);
  };
  state.idFor = idFor;
  const isWebGL = (type) => ['webgl', 'webgl2', 'experimental-webgl'].includes(String(type).toLowerCase());
  const record = (list, item, limit = 2000) => {
    if (list.length < limit) list.push(item);
    else if (list === state.calls) state.droppedCalls++;
  };
  const listen = (canvas, canvasId, contextId, offscreen) => {
    if (!canvas || typeof canvas.addEventListener !== 'function' || listened.has(canvas)) return;
    listened.add(canvas);
    for (const type of ['webglcontextlost', 'webglcontextrestored']) {
      canvas.addEventListener(type, (event) => {
        const statusMessage = typeof event.statusMessage === 'string' ? event.statusMessage : null;
        const at = +performance.now().toFixed(1);
        // This instrumentation runs before application listeners. Record defaultPrevented
        // after the event finishes so an application's preventDefault is represented.
        queueMicrotask(() => record(state.events, {
          type, canvasId, contextId, offscreen, statusMessage,
          defaultPrevented: event.defaultPrevented, at,
        }));
      });
      // Do not preventDefault: restoration behavior must remain the application's choice.
    }
  };
  const instrumentResources = (context, contextId) => {
    const resources = state.resources[contextId] = {};
    const methods = {
      buffer: ['createBuffer', 'deleteBuffer'], texture: ['createTexture', 'deleteTexture'],
      program: ['createProgram', 'deleteProgram'], shader: ['createShader', 'deleteShader'],
      framebuffer: ['createFramebuffer', 'deleteFramebuffer'], renderbuffer: ['createRenderbuffer', 'deleteRenderbuffer'],
      vertexArray: ['createVertexArray', 'deleteVertexArray']
    };
    for (const [type, [create, destroy]] of Object.entries(methods)) {
      resources[type] = { created: 0, deleted: 0, live: 0 };
      if (typeof context[create] === 'function') {
        const original = context[create];
        context[create] = function (...args) {
          const value = original.apply(this, args);
          if (value) { resources[type].created++; resources[type].live++; }
          return value;
        };
      }
      if (typeof context[destroy] === 'function') {
        const original = context[destroy];
        context[destroy] = function (value, ...args) {
          if (value) { resources[type].deleted++; resources[type].live = Math.max(0, resources[type].live - 1); }
          return original.call(this, value, ...args);
        };
      }
    }
    const draws = state.draws[contextId] = { calls: 0, trianglesEstimate: 0 };
    const triangles = (mode, count) => mode === context.TRIANGLES ? Math.floor(count / 3) :
      [context.TRIANGLE_STRIP, context.TRIANGLE_FAN].includes(mode) ? Math.max(0, count - 2) : 0;
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      if (typeof context[method] !== 'function') continue;
      const original = context[method];
      context[method] = function (...args) {
        draws.calls++;
        const count = method.startsWith('drawElements') ? args[1] : args[1 + 1];
        const instances = method.endsWith('Instanced') ? args[args.length - 1] : 1;
        draws.trianglesEstimate += triangles(args[0], count) * instances;
        return original.apply(this, args);
      };
    }
  };
  const wrap = (prototype, offscreen) => {
    if (!prototype || typeof prototype.getContext !== 'function') return;
    const original = prototype.getContext;
    prototype.getContext = function (type, ...args) {
      const canvasId = idFor(this);
      const webgl = isWebGL(type);
      let context = null;
      let error = null;
      if (webgl && disabled) {
        // Browser behavior for an unsupported context is null.
      } else {
        try { context = original.call(this, type, ...args); }
        catch (caught) { error = String(caught && caught.message ? caught.message : caught); throw caught; }
        finally {
          record(state.calls, {
            type: String(type), webgl, success: !!context, error,
            source: state.probing ? 'audit-probe' : 'application',
            canvasId, offscreen, width: this.width, height: this.height,
            at: +performance.now().toFixed(1),
          });
        }
      }
      if (webgl && disabled) {
        record(state.calls, {
          type: String(type), webgl: true, success: false, error: 'WebGL disabled by audit',
          source: state.probing ? 'audit-probe' : 'application',
          canvasId, offscreen, width: this.width, height: this.height,
          at: +performance.now().toFixed(1),
        });
        return null;
      }
      if (context && !contextIds.has(context)) {
        const contextId = state.nextContextId++;
        contextIds.set(context, contextId);
        state.contexts.push({
          contextId, canvasId, type: String(type), webgl, offscreen,
          source: state.probing ? 'audit-probe' : 'application',
          width: this.width, height: this.height,
          at: +performance.now().toFixed(1),
        });
        if (webgl) {
          state.contextRefs.push({ contextId, canvasId, context, source: state.probing ? 'audit-probe' : 'application' });
          instrumentResources(context, contextId);
          listen(this, canvasId, contextId, offscreen);
        }
      }
      return context;
    };
  };
  wrap(globalThis.HTMLCanvasElement && HTMLCanvasElement.prototype, false);
  wrap(globalThis.OffscreenCanvas && OffscreenCanvas.prototype, true);
  state.loseApplicationContexts = () => {
    const result = { requested: 0, unsupported: 0, alreadyLost: 0, errors: [] };
    for (const ref of state.contextRefs.filter((item) => item.source === 'application')) {
      try {
        if (ref.context.isContextLost()) { result.alreadyLost++; continue; }
        const extension = ref.context.getExtension('WEBGL_lose_context');
        if (!extension) { result.unsupported++; continue; }
        extension.loseContext();
        result.requested++;
      } catch (error) {
        result.errors.push({ contextId: ref.contextId, error: String(error.message || error) });
      }
    }
    return result;
  };
  Object.defineProperty(globalThis, '__auditWebGL', { value: state, configurable: true });
}

// Runs in the page; keeps probe contexts separate from application renderers.
function inspectWebGL() {
  const state = globalThis.__auditWebGL;
  if (!state) return { error: 'WebGL instrumentation was not installed' };
  const parameter = (gl, name) => {
    try { return name ? gl.getParameter(name) : null; } catch { return null; }
  };
  const describe = (gl, requestedType) => {
    if (!gl) return { requestedType, available: false };
    let debug = null;
    try { debug = gl.getExtension('WEBGL_debug_renderer_info'); } catch { /* privacy settings may block it */ }
    let maxViewport = null;
    try { maxViewport = Array.from(gl.getParameter(gl.MAX_VIEWPORT_DIMS) || []); } catch { /* unavailable */ }
    return {
      requestedType,
      available: true,
      lost: gl.isContextLost(),
      vendor: parameter(gl, gl.VENDOR),
      renderer: parameter(gl, gl.RENDERER),
      version: parameter(gl, gl.VERSION),
      shadingLanguageVersion: parameter(gl, gl.SHADING_LANGUAGE_VERSION),
      unmaskedVendor: debug ? parameter(gl, debug.UNMASKED_VENDOR_WEBGL) : null,
      unmaskedRenderer: debug ? parameter(gl, debug.UNMASKED_RENDERER_WEBGL) : null,
      debugRendererInfoAvailable: !!debug,
      maxTextureSize: parameter(gl, gl.MAX_TEXTURE_SIZE),
      maxViewportDims: maxViewport,
    };
  };
  state.probing = true;
  let webgl2;
  let webgl;
  try {
    const canvas2 = document.createElement('canvas');
    webgl2 = describe(canvas2.getContext('webgl2'), 'webgl2');
    const canvas1 = document.createElement('canvas');
    let gl1 = canvas1.getContext('webgl');
    let requested = 'webgl';
    if (!gl1) { gl1 = canvas1.getContext('experimental-webgl'); requested = 'experimental-webgl'; }
    webgl = describe(gl1, requested);
  } catch (error) {
    return { error: `WebGL availability probe failed: ${String(error.message || error)}`, calls: state.calls, contexts: state.contexts, events: state.events };
  } finally {
    state.probing = false;
  }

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
  const visible = (el) => {
    const c = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.01 &&
      r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  };
  const canvases = [...document.querySelectorAll('canvas')].map((canvas) => {
    const canvasId = state.idFor(canvas);
    const rect = canvas.getBoundingClientRect();
    const contexts = state.contexts.filter((context) => context.canvasId === canvasId && context.source === 'application');
    const calls = state.calls.filter((call) => call.canvasId === canvasId && call.source === 'application');
    return {
      id: canvasId,
      el: selectorOf(canvas),
      visible: visible(canvas),
      styleVisible: getComputedStyle(canvas).display !== 'none' && getComputedStyle(canvas).visibility !== 'hidden',
      rect: rectOf(canvas),
      buffer: { width: canvas.width, height: canvas.height, pixels: canvas.width * canvas.height },
      devicePixelRatio,
      effectiveDprX: rect.width ? +(canvas.width / rect.width).toFixed(2) : null,
      effectiveDprY: rect.height ? +(canvas.height / rect.height).toFixed(2) : null,
      contexts,
      calls: calls.slice(0, 50),
      textAlternative: (canvas.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300) || null,
      ariaLabel: canvas.getAttribute('aria-label'),
      role: canvas.getAttribute('role'),
    };
  });
  const fallbackSelector = [
    '[data-webgl-fallback]', '[data-fallback]', '.webgl-fallback', '.no-webgl',
    '.canvas-fallback', '[class*="webgl-fallback"]', '[class*="canvas-fallback"]',
  ].join(',');
  const fallbackCandidates = [...document.querySelectorAll(fallbackSelector)].slice(0, 50).map((el) => ({
    el: selectorOf(el), visible: visible(el),
    text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300),
    media: !!el.querySelector('img,picture,video,svg'),
  }));
  const supportPattern = /webgl[^.]{0,100}(?:not|unavailable|unsupported|disabled|required)|(?:not|unavailable|unsupported|disabled|required)[^.]{0,100}webgl|browser[^.]{0,100}(?:support|compatible)[^.]{0,100}(?:3d|webgl)/i;
  const supportMessages = [...document.querySelectorAll('p,div,section,aside,[role="alert"]')].filter((el) => {
    if (!visible(el)) return false;
    const ownText = [...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join(' ');
    return supportPattern.test(ownText);
  }).slice(0, 30).map((el) => ({ el: selectorOf(el), text: (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 300) }));
  const nearbyMedia = [];
  for (const canvas of document.querySelectorAll('canvas')) {
    let parent = canvas.parentElement;
    for (let depth = 0; parent && depth < 2; depth++, parent = parent.parentElement) {
      for (const media of parent.querySelectorAll('img,picture,video,svg')) {
        if (visible(media)) nearbyMedia.push({ canvas: selectorOf(canvas), media: selectorOf(media), src: media.currentSrc || media.src || null });
      }
    }
  }
  const canvas2dFallbacks = canvases.filter((canvas) =>
    canvas.calls.some((call) => call.webgl && !call.success) && canvas.contexts.some((context) => /^2d$/.test(context.type)));
  const noscript = [...document.querySelectorAll('noscript')].map((el) => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 300)).filter(Boolean).slice(0, 20);
  return {
    availability: {
      webgl2,
      webgl,
      constructors: {
        WebGLRenderingContext: typeof WebGLRenderingContext !== 'undefined',
        WebGL2RenderingContext: typeof WebGL2RenderingContext !== 'undefined',
        OffscreenCanvas: typeof OffscreenCanvas !== 'undefined',
      },
    },
    canvases,
    calls: state.calls,
    droppedCalls: state.droppedCalls,
    contexts: state.contexts,
    resources: state.resources,
    draws: state.draws,
    events: state.events,
    fallbackEvidence: {
      candidates: fallbackCandidates,
      supportMessages,
      nearbyMedia: nearbyMedia.slice(0, 50),
      canvas2dFallbacks: canvas2dFallbacks.map((canvas) => canvas.el),
      noscript,
    },
    viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
  };
}

let browser;
let fatal = false;
try {
  const chromium = await loadChromium();
  browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL } : {});
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => report.pageErrors.push(String(error.message || error).slice(0, 500)));
  await page.addInitScript(instrumentWebGL, disableWebGL);
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  if (response && response.status() >= 400) report.warnings.push(`navigation returned HTTP ${response.status()}`);
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => report.warnings.push('network idle was not reached within 5 seconds; inspection continued'));
  await page.waitForTimeout(500);
  let result = await page.evaluate(inspectWebGL);
  if (result.error) throw new Error(result.error);
  if (simulateContextLoss && !disableWebGL) {
    report.contextLossSimulation = await page.evaluate(() => globalThis.__auditWebGL.loseApplicationContexts());
    await page.waitForTimeout(600);
    result = await page.evaluate(inspectWebGL);
    if (result.error) throw new Error(result.error);
    if (!report.contextLossSimulation.requested) {
      report.warnings.push('context-loss simulation found no live application WebGL context with WEBGL_lose_context');
    }
  } else if (simulateContextLoss && disableWebGL) {
    report.warnings.push('--simulate-context-loss has no live context to lose when --disable-webgl is also set');
  }

  const appContexts = result.contexts.filter((item) => item.source === 'application' && item.webgl);
  const probeContexts = result.contexts.filter((item) => item.source === 'audit-probe');
  const appCalls = result.calls.filter((call) => call.source === 'application');
  const failedWebGLCalls = appCalls.filter((call) => call.webgl && !call.success);
  report.availability = result.availability;
  report.canvases = {
    domCount: result.canvases.length,
    visibleDomCount: result.canvases.filter((canvas) => canvas.visible).length,
    offscreenContextCount: result.contexts.filter((item) => item.offscreen && item.source === 'application').length,
    viewport: result.viewport,
    entries: result.canvases,
  };
  report.renderers = {
    applicationContextCount: appContexts.length,
    probeContextCount: probeContexts.length,
    applicationCallCount: appCalls.filter((call) => call.webgl).length,
    failedApplicationCallCount: failedWebGLCalls.length,
    droppedCallRecords: result.droppedCalls,
    applicationContexts: appContexts,
    calls: appCalls.slice(0, 500),
    callsTruncated: appCalls.length > 500,
  };
  report.contextEvents = result.events;
  report.resources = Object.fromEntries(appContexts.map(context => [context.contextId, result.resources[context.contextId]]));
  report.draws = Object.fromEntries(appContexts.map(context => [context.contextId, result.draws[context.contextId]]));
  report.fallbackEvidence = result.fallbackEvidence;

  const fallback = result.fallbackEvidence;
  const visibleFallback = fallback.candidates.some((candidate) => candidate.visible) ||
    fallback.supportMessages.length || fallback.nearbyMedia.length || fallback.canvas2dFallbacks.length;
  if (failedWebGLCalls.length) {
    report.issues.push({
      code: 'webgl-context-request-failed', count: failedWebGLCalls.length,
      simulated: disableWebGL,
      types: [...new Set(failedWebGLCalls.map((call) => call.type))],
    });
    if (!visibleFallback) report.issues.push({ code: 'no-visible-webgl-fallback-evidence', simulated: disableWebGL, heuristic: true });
  }
  for (const canvas of result.canvases.filter((item) =>
    item.styleVisible && (item.rect.width === 0 || item.rect.height === 0) &&
    item.contexts.some((context) => ['webgl', 'webgl2', 'experimental-webgl'].includes(context.type.toLowerCase())))) {
    report.issues.push({ code: 'webgl-canvas-zero-css-area', element: canvas.el, buffer: canvas.buffer });
  }
  for (const event of result.events.filter((item) => item.type === 'webglcontextlost')) {
    const restoredLater = result.events.some((candidate) => candidate.type === 'webglcontextrestored' &&
      candidate.canvasId === event.canvasId && candidate.contextId === event.contextId && candidate.at >= event.at);
    if (!restoredLater && !visibleFallback) {
      report.issues.push({ code: 'webgl-context-lost-without-restoration-or-fallback', canvasId: event.canvasId, contextId: event.contextId, at: event.at, heuristic: true });
    }
  }
  await context.close();
} catch (error) {
  fatal = true;
  report.errors.push(String(error.message || error));
} finally {
  if (browser) await browser.close().catch(() => {});
}

report.summary = {
  canvasCount: report.canvases ? report.canvases.domCount : null,
  visibleCanvasCount: report.canvases ? report.canvases.visibleDomCount : null,
  webglRendererCount: report.renderers ? report.renderers.applicationContextCount : null,
  webgl2Available: report.availability ? report.availability.webgl2.available : null,
  webglAvailable: report.availability ? report.availability.webgl.available : null,
  contextLostEvents: report.contextEvents.filter((event) => event.type === 'webglcontextlost').length,
  contextRestoredEvents: report.contextEvents.filter((event) => event.type === 'webglcontextrestored').length,
  liveResourceObjects: report.resources ? Object.values(report.resources).reduce((total, resources) =>
    total + Object.values(resources || {}).reduce((sum, resource) => sum + resource.live, 0), 0) : null,
  drawCalls: report.draws ? Object.values(report.draws).reduce((total, draw) => total + (draw?.calls || 0), 0) : null,
  estimatedTriangles: report.draws ? Object.values(report.draws).reduce((total, draw) => total + (draw?.trianglesEstimate || 0), 0) : null,
  issues: report.issues.length,
  errors: report.errors.length,
};
writeFileSync(reportPath, JSON.stringify(report, null, 2));

if (options.json) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`Canvases: ${report.summary.canvasCount ?? 'not measured'} (${report.summary.visibleCanvasCount ?? '?'} visible); application WebGL contexts: ${report.summary.webglRendererCount ?? 'not measured'}`);
  console.log(`Availability: WebGL2 ${report.summary.webgl2Available ?? 'unknown'}, WebGL ${report.summary.webglAvailable ?? 'unknown'}${disableWebGL ? ' (disabled by audit)' : ''}`);
  console.log(`Context events: ${report.summary.contextLostEvents} lost, ${report.summary.contextRestoredEvents} restored; issues: ${report.issues.length}`);
  console.log(`Resources live: ${report.summary.liveResourceObjects ?? '?'}; draw calls: ${report.summary.drawCalls ?? '?'}; estimated triangles: ${report.summary.estimatedTriangles ?? '?'}`);
  for (const issue of report.issues) console.log(`- ${issue.code}${issue.element ? `: ${issue.element}` : ''}`);
  for (const error of report.errors) console.error(`error: ${error}`);
  console.log(`Report: ${reportPath}`);
  if (report.contextLossSimulation) console.log(`Context-loss simulation: ${report.contextLossSimulation.requested} requested, ${report.contextLossSimulation.unsupported} unsupported`);
  console.log(`Fallback evidence is heuristic; context loss ${simulateContextLoss ? 'was requested where supported' : 'was not forced'}.`);
}
if (fatal) process.exitCode = 2;
else if (failOn === 'issues' && report.issues.length) process.exitCode = 1;
else if (failOn === 'errors' && report.errors.length) process.exitCode = 1;
