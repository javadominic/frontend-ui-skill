import { test, expect } from '@playwright/test';

const examples = [
  { name: 'cinematic', path: '/examples/experiences/cinematic-product-story.html' },
  { name: 'three-product', path: '/examples/experiences/scroll-driven-3d-product.html', chapters: true },
  { name: 'continuous-world', path: '/examples/experiences/continuous-immersive-world.html', chapters: true },
  { name: 'frame-sequence', path: '/examples/experiences/frame-sequence-story.html', chapters: true },
  { name: 'micro-interactions', path: '/examples/experiences/micro-interactions.html' },
  { name: 'advanced-material-lab', path: '/examples/experiences/advanced-material-lab.html' },
  { name: 'r3f-product', path: '/examples/r3f-product/dist/index.html', chapters: true }
];
const storyPaths = {
  three: '/examples/experiences/scroll-driven-3d-product.html',
  r3f: '/examples/r3f-product/dist/index.html',
  frame: '/examples/experiences/frame-sequence-story.html',
  continuous: '/examples/experiences/continuous-immersive-world.html',
  cinematic: '/examples/experiences/cinematic-product-story.html'
};
function monitor(page) {
  const state = { pageErrors: [], requestFailures: [] };
  page.on('pageerror', error => state.pageErrors.push(String(error.message || error)));
  page.on('requestfailed', request => state.requestFailures.push(`${request.url()}: ${request.failure()?.errorText}`));
  return state;
}
async function scrollTo(page, progress) {
  await page.evaluate(value => {
    const doc = document.scrollingElement || document.documentElement;
    window.scrollTo({ top: Math.max(0, doc.scrollHeight - innerHeight) * value, behavior: 'instant' });
  }, progress);
  await page.waitForTimeout(350);
}
async function expectHealthy(page) {
  const health = await page.evaluate(() => ({
    overflow: (document.scrollingElement?.scrollWidth || 0) > innerWidth + 1,
    brokenImages: [...document.images].filter(image => image.complete && !image.naturalWidth).map(image => image.src),
    visibleText: [...document.querySelectorAll('h1,h2,p')].some(element => {
      const rect = element.getBoundingClientRect(), style = getComputedStyle(element);
      return rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight && style.visibility !== 'hidden' && Number(style.opacity) > .01 && element.textContent.trim();
    })
  }));
  expect(health.overflow).toBe(false);
  expect(health.brokenImages).toEqual([]);
  expect(health.visibleText).toBe(true);
}
function expectClean(state) {
  expect(state.pageErrors).toEqual([]);
  expect(state.requestFailures.filter(entry => !entry.includes('net::ERR_ABORTED'))).toEqual([]);
}

for (const item of examples) {
  test(`${item.name}: forward/backward checkpoints and settled states`, async ({ page }) => {
    const state = monitor(page);
    await page.goto(item.path);
    await page.waitForLoadState('networkidle');
    for (const checkpoint of [0, .25, .5, .75, 1, .75, .5, .25, 0]) {
      await scrollTo(page, checkpoint);
      await expectHealthy(page);
    }
    if (item.chapters) await expect(page.locator('[data-story-chapter]')).toHaveCount(4);
    expectClean(state);
  });

  test(`${item.name}: mobile reduced-motion interpretation`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const state = monitor(page);
    await page.goto(item.path);
    await page.waitForLoadState('networkidle');
    await scrollTo(page, .5);
    await expectHealthy(page);
    const movingCanvases = await page.locator('canvas:visible').count();
    if (item.name !== 'micro-interactions' && item.name !== 'cinematic') expect(movingCanvases).toBe(0);
    expectClean(state);
    await context.close();
  });
}

test('frame sequence bounds decoded cache and survives a blocked frame', async ({ page }) => {
  const state = monitor(page);
  await page.route('**/frame-story/desktop/frame-12.webp', route => route.abort());
  await page.goto(storyPaths.frame);
  await page.waitForLoadState('networkidle');
  for (const checkpoint of [.1, .3, .5, .7, .9, .5, .1]) await scrollTo(page, checkpoint);
  const cache = Number(await page.locator('[data-experience]').getAttribute('data-frame-cache'));
  expect(cache).toBeGreaterThan(0);
  expect(cache).toBeLessThanOrEqual(6);
  await expect(page.locator('[data-experience]')).toHaveAttribute('data-asset-error', 'true');
  await expect(page.locator('[data-scene-status]')).toContainText('nearest available');
  await expectHealthy(page);
  expect(state.pageErrors).toEqual([]);
  expect(state.requestFailures.some(entry => entry.includes('frame-12.webp'))).toBe(true);
});

test('continuous world retains static chapters when its asset controller fails', async ({ page }) => {
  const state = monitor(page);
  await page.route('**/assets/world-manifest.json', route => route.abort());
  await page.goto(storyPaths.continuous);
  await expect(page.locator('[data-retry]')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/is-static/);
  await expect(page.locator('.chapter-still:visible').first()).toBeVisible();
  await scrollTo(page, .6);
  await expectHealthy(page);
  expect(state.pageErrors).toEqual([]);
  expect(state.requestFailures.some(entry => entry.includes('world-manifest.json'))).toBe(true);
});

for (const [name, path] of [['three', storyPaths.three], ['r3f', storyPaths.r3f]]) {
  test(`${name}: blocked GLB leaves a usable static story and retry`, async ({ page }) => {
    const state = monitor(page);
    await page.route('**/models/aster-lamp.optimized.glb', route => route.abort());
    await page.goto(path);
    await scrollTo(page, .35);
    await expect(page.locator('[data-retry]')).toBeVisible();
    await expect(page.locator('[data-scene-status]')).toContainText(/unavailable|fallback/i);
    await expect(page.locator('[data-story-chapter]')).toHaveCount(4);
    await expectHealthy(page);
    expect(state.pageErrors).toEqual([]);
    expect(state.requestFailures.some(entry => entry.includes('aster-lamp.optimized.glb'))).toBe(true);
  });

  test(`${name}: unavailable WebGL never creates a blank scene`, async ({ page }) => {
    const state = monitor(page);
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (['webgl', 'webgl2', 'experimental-webgl'].includes(type)) return null;
        return original.call(this, type, ...args);
      };
    });
    await page.goto(path);
    await scrollTo(page, .35);
    await expect(page.locator('[data-retry]')).toBeVisible();
    await expectHealthy(page);
    expect(state.pageErrors).toEqual([]);
  });

  test(`${name}: context loss has a bounded recovery or explicit fallback`, async ({ page }) => {
    const state = monitor(page);
    await page.goto(path);
    await scrollTo(page, .35);
    const canvas = page.locator('canvas[data-canvas]').first();
    await expect(canvas).toBeVisible();
    const supported = await canvas.evaluate(element => {
      const gl = element.getContext('webgl2') || element.getContext('webgl');
      const extension = gl?.getExtension('WEBGL_lose_context');
      if (!extension) return false;
      window.__testContextLoss = extension;
      extension.loseContext();
      return true;
    });
    test.skip(!supported, 'WEBGL_lose_context is unavailable');
    await expect(page.locator('[data-retry]')).toBeVisible();
    await expect(page.locator('[data-scene-status]')).toContainText(/context lost/i);
    await canvas.evaluate(() => window.__testContextLoss?.restoreContext());
    await page.waitForTimeout(1500);
    await expectHealthy(page);
    expect(state.pageErrors).toEqual([]);
  });
}

for (const [name, path, hash] of [
  ['three', storyPaths.three, 'lamp-shade'], ['r3f', storyPaths.r3f, 'lamp-shade'],
  ['frame', storyPaths.frame, 'frame-controls'], ['continuous', storyPaths.continuous, 'chapter-corridor'],
  ['cinematic', storyPaths.cinematic, 'chapter-controls']
]) {
  test(`${name}: deep links, history, resize, and refresh preserve a complete story`, async ({ page }) => {
    const state = monitor(page);
    await page.goto(`${path}#${hash}`);
    await page.waitForLoadState('networkidle');
    await page.setViewportSize({ width: 375, height: 760 });
    await scrollTo(page, .55);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expectHealthy(page);
    const links = page.locator('[data-chapter-link]');
    if (await links.count() >= 3 && await links.first().isVisible()) {
      await links.nth(1).click();
      await page.waitForTimeout(400);
      await links.nth(2).click();
      await page.waitForTimeout(400);
      await page.goBack();
      await page.waitForTimeout(400);
      await expectHealthy(page);
      await page.goForward();
      await page.waitForTimeout(400);
      await expectHealthy(page);
    }
    expectClean(state);
  });
}

test('advanced lab persists and resets configuration, controls audio, and interrupts input', async ({ page }) => {
  const state = monitor(page);
  await page.goto('/examples/experiences/advanced-material-lab.html');
  await page.locator('[data-material="1"]').click();
  await expect(page.locator('[data-material="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('[data-material="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-rotate="1"]').click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('aster-material-lab')));
  expect(saved.rotation).toBeGreaterThan(0);
  await page.locator('[data-pause]').click();
  await expect(page.locator('[data-pause]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-audio]').click();
  await expect(page.locator('[data-experience]')).toHaveAttribute('data-audio-state', 'on');
  await page.locator('[data-audio]').click();
  await expect(page.locator('[data-experience]')).toHaveAttribute('data-audio-state', 'off');
  await page.locator('[data-reset]').click();
  await expect(page.locator('[data-material="0"]')).toHaveAttribute('aria-pressed', 'true');
  expectClean(state);
});

test('micro-interactions preserve keyboard parity and safe interruption', async ({ page }) => {
  const state = monitor(page);
  await page.goto('/examples/experiences/micro-interactions.html');
  const project = page.locator('[data-preview]').nth(1);
  await project.focus();
  await expect(page.locator('[data-preview-copy]')).toContainText(/layered construction/i);
  const next = page.locator('[data-next]');
  await next.click();
  await expect.poll(() => page.locator('[data-carousel]').evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  const hold = page.locator('[data-hold]');
  await hold.focus();
  await page.keyboard.down('Space');
  await page.waitForTimeout(850);
  await page.keyboard.up('Space');
  await expect(page.locator('[data-hold-status]')).toHaveText('Demo completed');
  expectClean(state);
});

for (const [name, path] of [
  ['three', storyPaths.three], ['frame', storyPaths.frame], ['continuous', storyPaths.continuous],
  ['advanced', '/examples/experiences/advanced-material-lab.html']
]) {
  test(`${name}: automatic and manual quality changes preserve the story DOM`, async ({ page }) => {
    const state = monitor(page);
    await page.goto(path);
    await scrollTo(page, .4);
    await page.waitForTimeout(1400);
    const quality = page.locator('button[data-quality]');
    await quality.click();
    await page.waitForTimeout(250);
    await quality.click();
    if (name === 'advanced') await expect(page.locator('[data-material]')).toHaveCount(3);
    else await expect(page.locator('[data-story-chapter]')).toHaveCount(4);
    await expectHealthy(page);
    expectClean(state);
  });
}

test('R3F scene can restart repeatedly without runtime errors', async ({ page }) => {
  const state = monitor(page);
  await page.goto(storyPaths.r3f);
  for (let index = 0; index < 3; index++) {
    await page.locator('[data-remount]').click();
    await page.waitForTimeout(250);
  }
  await scrollTo(page, .4);
  await expect(page.locator('[data-experience]')).toHaveAttribute('data-renderer-state', 'ready');
  await expect(page.locator('[data-story-chapter]')).toHaveCount(4);
  expectClean(state);
});
