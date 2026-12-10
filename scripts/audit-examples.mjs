#!/usr/bin/env node
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStaticServer, listen } from './serve.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'validation', 'reports');
const captures = join(root, 'validation', 'contact-sheets');
await Promise.all([mkdir(out, { recursive: true }), mkdir(captures, { recursive: true })]);
const server = createStaticServer({ root });
const { port } = await listen(server, { port: 0 });
const origin = `http://127.0.0.1:${port}`;
const examples = [
  ['cinematic', '/examples/experiences/cinematic-product-story.html'],
  ['three-product', '/examples/experiences/scroll-driven-3d-product.html'],
  ['continuous-world', '/examples/experiences/continuous-immersive-world.html'],
  ['frame-sequence', '/examples/experiences/frame-sequence-story.html'],
  ['micro-interactions', '/examples/experiences/micro-interactions.html'],
  ['advanced-material-lab', '/examples/experiences/advanced-material-lab.html'],
  ['r3f-product', '/examples/r3f-product/dist/index.html']
];
const browser = await chromium.launch({ headless: true });
const reports = [];
try {
  for (const [name, path] of examples) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const pageErrors = [], requestFailures = [];
    page.on('pageerror', error => pageErrors.push(String(error.message || error)));
    page.on('requestfailed', request => requestFailures.push({ url: request.url(), error: request.failure()?.errorText }));
    const response = await page.goto(`${origin}${path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);
    const initial = await page.evaluate(() => ({
      title: document.title,
      status: document.querySelector('[data-scene-status]')?.textContent?.trim() || null,
      rendererState: document.querySelector('[data-experience]')?.getAttribute('data-renderer-state') || null,
      ready: document.querySelector('[data-ready]')?.getAttribute('data-ready') || document.querySelector('.is-ready') !== null,
      canvases: document.querySelectorAll('canvas').length,
      brokenImages: [...document.images].filter(image => image.complete && !image.naturalWidth).map(image => image.src),
      overflow: (document.scrollingElement?.scrollWidth || 0) > innerWidth + 1,
      chapters: document.querySelectorAll('[data-story-chapter]').length
    }));
    await page.evaluate(() => {
      const doc = document.scrollingElement || document.documentElement;
      window.scrollTo({ top: (doc.scrollHeight - innerHeight) * .5, behavior: 'instant' });
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: join(captures, `${name}-1440-50.png`), animations: 'allow' });
    const midpoint = await page.evaluate(() => ({
      status: document.querySelector('[data-scene-status]')?.textContent?.trim() || null,
      chapter: document.querySelector('[data-experience]')?.getAttribute('data-chapter') || null,
      quality: document.querySelector('[data-experience]')?.getAttribute('data-quality') || null,
      overflow: (document.scrollingElement?.scrollWidth || 0) > innerWidth + 1
    }));
    reports.push({ name, path, httpStatus: response?.status(), initial, midpoint, pageErrors, requestFailures });
    await context.close();
  }
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}
const summary = {
  generatedAt: new Date().toISOString(),
  browser: 'Chromium (Playwright)',
  reports,
  totals: {
    examples: reports.length,
    pageErrors: reports.reduce((sum, report) => sum + report.pageErrors.length, 0),
    requestFailures: reports.reduce((sum, report) => sum + report.requestFailures.length, 0),
    brokenImages: reports.reduce((sum, report) => sum + report.initial.brokenImages.length, 0)
  }
};
await writeFile(join(out, 'example-smoke.json'), `${JSON.stringify(summary, null, 2)}\n`);
for (const report of reports) {
  console.log(`${report.name}: HTTP ${report.httpStatus}; ${report.initial.canvases} canvas(es); ${report.pageErrors.length} page errors; ${report.requestFailures.length} request failures; ${report.initial.brokenImages.length} broken images; ${report.midpoint.status || 'no scene status'}`);
}
console.log(`Report: ${join(out, 'example-smoke.json')}`);
if (summary.totals.pageErrors || summary.totals.requestFailures || summary.totals.brokenImages || reports.some(report => report.httpStatus >= 400 || report.initial.overflow || report.midpoint.overflow)) process.exitCode = 1;
