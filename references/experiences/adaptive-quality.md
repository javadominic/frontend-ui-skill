# Adaptive quality and performance budgets

Core Web Vitals are necessary but insufficient for an animated experience. Define time-to-usable-story, frame pacing, asset and GPU budgets, then degrade presentation without degrading content.

Contents: Budgets · Tiers · Selection · Render scheduling · Loading · Measurement

## Experience budget

Write project-specific values before implementation. This template is deliberately not a universal performance claim:

```text
Baseline devices and browsers:
Cold-cache connection profile:
Time to usable HTML/action:
Time to first composed poster:
Time to interactive enhancement:
Initial JS/CSS/poster transfer budget:
First-chapter model/texture/media budget:
Total prefetch limit on mobile:
Target frame rate and p95 frame time:
Long-task limit during interaction:
Maximum DPR per tier:
Maximum draw calls/triangles/texture size per tier:
Maximum simultaneous renderers/canvases:
LCP / CLS / INP targets: 2.5 s / 0.1 / 200 ms or better
```

Average FPS alone is not a budget. Record long frames, p95/p99 frame time and initialization stalls.

## Quality tiers

| Feature | High | Medium | Low/static |
|---|---|---|---|
| DPR | Up to 1.75 after measurement | 1–1.5 | 1 or poster only |
| Post-processing | Only essential passes | Reduced/none | None |
| Shadows | Carefully budgeted | Simplified/baked | Baked/none |
| Geometry/textures | Full approved assets | Reduced textures/LOD | Minimal assets |
| Ambient systems | Full, pausable | Reduced update rate | Static |
| Pointer response | Full local response | Damped local response | None |
| Story content | Complete | Complete | Complete |
| Controls/actions | Complete | Complete | Complete |

Numbers are starting choices, not guarantees. Measure actual scenes.

## Tier selection

`deviceMemory`, `hardwareConcurrency`, connection hints and DPR are incomplete signals. Use them only as initial hints; never block content based on them. Prefer a conservative initial tier and adapt from measured frame behavior.

```js
export function initialQuality() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "static";
  const memory = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if ((memory && memory <= 2) || (cores && cores <= 2)) return "low";
  return "medium";
}
```

If sustained frame times miss the target, reduce one expensive dimension at a time: DPR, post-processing, shadow update rate, particle count or texture quality. Avoid visible tier oscillation; use a cooldown and never repeatedly reload large assets. Let visitors choose a simpler experience when the experience is substantial.

## Render scheduling

- Prefer demand rendering for scroll-scrubbed scenes. Stop after eased values settle.
- Ambient scenes run only when visible, unhidden and unpaused.
- Cancel `requestAnimationFrame` on pause; a loop that schedules forever but skips drawing still consumes callbacks and complicates cleanup.
- Never render from a scroll handler. A single controller supplies progress and the renderer schedules its own frame.
- Keep layout reads out of frame loops. Use `ResizeObserver` and cached measurements.
- Do not allocate arrays, vectors, colours or materials every frame.
- Avoid synchronous GPU readbacks and oversized transparent/post-processing passes.
- Warm required shaders where practical; loading a scene should not end in a first-interaction compile stall.

## Progressive loading

The sequence is HTML → actions/poster → first scene → next chapter → optional quality. Do not wait for the entire world before showing the opening.

For models, media and shaders:

- Dynamic-import renderer code only when the enhancement can run.
- Prefetch the next chapter near intent, not every asset at page load.
- Use real loader progress when byte/item totals are known; otherwise use indeterminate status.
- Abort stale requests on teardown where supported.
- Failure reveals a poster and keeps chapter navigation working.
- Avoid loading large audio until sound is enabled.
- Respect data-saving preferences where detectable, but provide an explicit lightweight option too.

A 3D hero is allowed when it is the subject. Its text, primary action and poster must not depend on the renderer, and its LCP element should remain lightweight.

## Measurement

Use `audit-performance.mjs` for transfer/resource, long-task and frame-time evidence. Then use browser performance/memory panels and engine-specific tools for GPU cost, draw calls, shader compilation and leaks.

For every reported result include device/browser, throttling, cache state, quality tier and DPR. Lab tests are not field data. If real-device, Lighthouse, CrUX or INP measurement was unavailable, say so.

Test these scenarios:

1. Cold load to usable action
2. First chapter initialization
3. Fast scroll through the heaviest transition
4. Repeated pointer/drag interaction
5. Background and restore
6. Repeated chapter/route navigation for resource growth
7. Low-tier degradation and no-WebGL fallback
