export const clamp01 = value => Math.max(0, Math.min(1, value));
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function chapterAt(progress, chapters) {
  const value = clamp01(progress);
  return Math.max(0, chapters.findIndex((chapter, index) =>
    value >= chapter.start && (value < chapter.end || index === chapters.length - 1 && value <= 1)
  ));
}

export function markExperience(name, detail) {
  try { performance.mark(name, detail ? { detail } : undefined); } catch { performance.mark(name); }
}

export function createRenderScheduler(render) {
  let frame = 0;
  let disposed = false;
  let active = true;
  let frames = 0;
  function request() {
    if (!frame && active && !disposed && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    if (!active || disposed || document.hidden) return;
    frames++;
    if (render(now) === true) request();
  }
  function setActive(value) {
    active = Boolean(value);
    if (!active) stop();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  return {
    request, stop, setActive,
    dispose() { disposed = true; stop(); },
    stats() { return { active, disposed, pendingFrame: frame !== 0, frames }; }
  };
}

export function createVisibilityController(element, onChange) {
  let intersecting = true;
  const emit = () => onChange({ visible: intersecting && !document.hidden, intersecting, hidden: document.hidden });
  const observer = new IntersectionObserver(entries => {
    intersecting = entries[0]?.isIntersecting ?? true;
    emit();
  }, { rootMargin: '100px' });
  observer.observe(element);
  document.addEventListener('visibilitychange', emit);
  emit();
  return () => {
    observer.disconnect();
    document.removeEventListener('visibilitychange', emit);
  };
}

const tiers = ['static', 'low', 'medium', 'high'];
export function createQualityController({ root, reducedMotion, onChange, targetMs = 34 }) {
  const hintsLow = (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || navigator.connection?.saveData;
  let tier = reducedMotion.matches ? 'static' : hintsLow ? 'low' : 'medium';
  let manual = false;
  let samples = [];
  let lastChange = 0;
  const apply = reason => {
    if (root) root.dataset.quality = tier;
    onChange?.(tier, { manual, reason });
  };
  return {
    get tier() { return tiers.includes(tier) ? tier : 'medium'; },
    get manual() { return manual; },
    set(value, { user = false, reason = 'api' } = {}) {
      if (!tiers.includes(value)) return;
      tier = value;
      if (user) manual = true;
      samples = [];
      lastChange = performance.now();
      apply(reason);
    },
    useAutomatic() { manual = false; samples = []; apply('automatic'); },
    syncPreference() {
      if (reducedMotion.matches) tier = 'static';
      else if (tier === 'static') tier = hintsLow ? 'low' : 'medium';
      apply('preference');
    },
    sample(milliseconds) {
      if (manual || tier === 'static' || document.hidden || !Number.isFinite(milliseconds)) return;
      samples.push(milliseconds);
      if (samples.length < 45) return;
      const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
      samples = [];
      const now = performance.now();
      if (now - lastChange < 3000) return;
      if (average > targetMs && tier !== 'low') {
        tier = tier === 'high' ? 'medium' : 'low';
        lastChange = now;
        apply('sustained-frame-time');
      } else if (average > targetMs * 1.8 && tier === 'low') {
        apply('low-tier-retained');
      }
    }
  };
}

async function decodeImage(blob) {
  if ('createImageBitmap' in globalThis) return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    return image;
  } finally {
    // The decoded HTMLImageElement no longer needs the object URL.
    queueMicrotask(() => URL.revokeObjectURL(url));
  }
}

export function createFrameCache({ limit = 6, onLoad, onError } = {}) {
  const entries = new Map();
  const pending = new Map();
  const aborts = new Map();
  let disposed = false;
  function touch(index, entry) {
    entries.delete(index);
    entries.set(index, entry);
    while (entries.size > limit) {
      const [oldIndex, old] = entries.entries().next().value;
      entries.delete(oldIndex);
      old.value?.close?.();
    }
  }
  function load(index, url) {
    if (entries.has(index)) return Promise.resolve(entries.get(index).value);
    if (pending.has(index)) return pending.get(index);
    const controller = new AbortController();
    aborts.set(index, controller);
    const promise = fetch(url, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Frame ${index} returned ${response.status}`);
        return response.blob();
      })
      .then(decodeImage)
      .then(value => {
        if (disposed) { value.close?.(); return null; }
        touch(index, { value });
        onLoad?.(index);
        return value;
      })
      .catch(error => {
        if (error.name !== 'AbortError') onError?.(index, error);
        return null;
      })
      .finally(() => { pending.delete(index); aborts.delete(index); });
    pending.set(index, promise);
    return promise;
  }
  function nearest(index) {
    if (!entries.size) return null;
    return [...entries.entries()].sort((a, b) => Math.abs(a[0] - index) - Math.abs(b[0] - index))[0][1].value;
  }
  return {
    load, nearest,
    has: index => entries.has(index),
    prefetch(indices, urls) { indices.forEach(index => { if (!entries.has(index) && !pending.has(index)) load(index, urls(index)); }); },
    clear() {
      for (const controller of aborts.values()) controller.abort();
      for (const entry of entries.values()) entry.value?.close?.();
      entries.clear(); pending.clear(); aborts.clear();
    },
    dispose() { disposed = true; this.clear(); },
    stats() { return { cached: entries.size, pending: pending.size, limit }; }
  };
}

export function setChapterLinks(links, active) {
  links.forEach((link, index) => {
    if (index === active) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  });
}

export function preserveChapterOnRefresh(root, chapters) {
  const key = `experience:${location.pathname}:chapter`;
  let restored = Number(sessionStorage.getItem(key));
  if (!Number.isInteger(restored) || restored < 0 || restored >= chapters.length) restored = 0;
  const save = index => sessionStorage.setItem(key, String(index));
  const clear = () => sessionStorage.removeItem(key);
  root.addEventListener('experience:chapter', event => save(event.detail.index));
  return { restored, save, clear };
}
