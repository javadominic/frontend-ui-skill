# Experience architecture

A continuous experience needs shared state and lifecycle. Choosing a different library for every section is useful for independent UI, but harmful when one camera, canvas or narrative crosses section boundaries.

Contents: Choose a pattern · Runtime ownership · Progress · Render lifecycle · Assets · Responsive state · Navigation · Cleanup · Plan

## Choose the lightest sufficient pattern

| Pattern | Use when | Main risk |
|---|---|---|
| DOM + GSAP/CSS | Layered images, masks, text and SVG can tell the story | Too many pins and layout reads |
| Persistent canvas + DOM | One world or object evolves across chapters | Synchronizing two rendering systems |
| Frame sequence + DOM | Cinematic imagery matters more than free 3D interaction | Image weight and memory |
| Real-time 3D + DOM | Camera/material/object interaction is the product | GPU, loading and accessibility |
| Native interactive world | Exploration is the goal, not linear reading | Losing ordinary web navigation |

Do not use real-time 3D to reproduce what a video, sequence or layered SVG can communicate at a fraction of the cost.

## Runtime ownership

For a continuous experience, name one owner for each responsibility:

```text
Experience controller
  chapter state, normalized progress, navigation and interruption

Scene controller
  canvas, renderer, camera, objects, lights and disposal

DOM narrative layer
  semantic headings, prose, links, chapter controls and live state

Asset controller
  priorities, loading state, errors, posters and chapter prefetch

Quality controller
  device tier, DPR, visibility, reduced motion and pause state

Audio controller (optional)
  explicit opt-in, mute, scene mix and cleanup
```

There may be several animation libraries, but only one controller may write a given value. A useful split is GSAP writing normalized DOM/scene progress, the scene controller applying that progress to camera and materials, and Motion handling isolated UI overlays. Do not let each maintain a separate copy of scroll state.

## Progress model

Use one authoritative global progress value in `[0, 1]`, then derive chapter-local progress. Store chapter definitions as data, not scattered magic numbers.

```js
const chapters = [
  { id: "arrive", start: 0, end: 0.18 },
  { id: "reveal", start: 0.18, end: 0.52 },
  { id: "resolve", start: 0.52, end: 1 }
];

const clamp01 = value => Math.max(0, Math.min(1, value));
function localProgress(global, chapter) {
  return clamp01((global - chapter.start) / (chapter.end - chapter.start));
}
```

A GSAP ScrollTrigger `onUpdate`, a CSS scroll-timeline bridge, or another single timeline may supply global progress. Do not update React component state on every tick. Write frame values into refs or mutable scene objects; reserve React state for discrete changes such as active chapter, paused, failed or quality tier.

For direct DOM interpolation, batch reads before writes and avoid layout measurement in the frame loop. Cache chapter geometry and recalculate it on resize, font completion and asset layout changes.

## Render lifecycle

Use an explicit state machine:

```text
idle -> loading -> ready -> running
running <-> paused (user, off-screen or document hidden)
loading/ready/running -> failed (poster and HTML remain)
any state -> disposed (listeners, timelines, frames and GPU resources gone)
```

Rules:

- One `requestAnimationFrame` owner per renderer.
- Render on demand when values are settled; continuous ambient scenes may run only while visible and unpaused.
- Cancel the frame when paused; do not keep a no-op loop alive.
- Pause on `document.hidden` and when a section-owned canvas is off-screen.
- Cap DPR by quality tier. Do not blindly use full device DPR.
- Catch initialization and asset errors. Keep the poster and semantic content visible.
- Handle `webglcontextlost` and, where practical, `webglcontextrestored`.
- Never rebuild shaders, models, geometry or React trees on every progress update.

See `adaptive-quality.md` and `3d-scenes.md` for concrete settings.

## Asset lifecycle

Load in this order:

1. Semantic HTML, navigation, actions and critical CSS
2. Poster or first composed frame
3. Minimum renderer and first-chapter assets
4. Next-chapter assets during idle or near-viewport time
5. Optional high-quality textures, environment and audio after opt-in

The loading UI must describe real progress only when it can be measured. Otherwise use an indeterminate label without a fake percentage. A failed enhancement must not trap visitors in a loader.

## Responsive and preference state

Use one match-media lifecycle for breakpoint, pointer and motion changes. GSAP `matchMedia()`, CSS media queries and renderer quality selection must agree about the active interpretation.

On change:

1. Save semantic chapter or reading position.
2. Revert old triggers and inline styles.
3. Release pins and old canvases if no longer used.
4. Recompute dimensions, camera composition and chapter ranges.
5. Build the new interpretation.
6. Restore the nearest meaningful state without a jump.

For GSAP, use `gsap.context()`/`useGSAP()`, `saveStyles`, `invalidateOnRefresh` and a deliberate `ScrollTrigger.refresh()` after fonts or layout-changing assets. Inspect pin spacers after teardown.

## Navigation and restoration

Define behavior for:

- Anchor links and chapter navigation
- Previous/next chapter controls
- Browser back/forward
- Refresh while midway through a pinned story
- Native scroll restoration
- Route unmount and remount
- Skip-to-content and skip-experience links

A chapter in the URL is optional. If used, it must identify content, not a fragile pixel offset. Focus stays on the activated control unless the user explicitly navigates to a new content region.

## Cleanup checklist

- Revert GSAP contexts and kill owned ScrollTriggers
- Disconnect Intersection, Resize and Mutation observers
- Remove media-query, visibility, pointer and key listeners
- Cancel animation frames and asynchronous work
- Stop and disconnect audio nodes
- Dispose geometries, materials, textures, render targets and controls
- Release the renderer/context only when it will not be reused
- Remove canvases and pin spacers owned by the experience
- Restore body scroll, focus and URL state where applicable

## Runtime plan template

```text
Pattern:
Progress owner and write path:
Chapter schema:
Renderer/frame-loop owner:
DOM/scene synchronization:
Discrete UI state versus frame refs:
Loading and prefetch order:
Quality tiers:
Reduced-motion implementation:
WebGL/asset failure implementation:
Resize and preference-change rebuild:
Anchor, refresh and history behavior:
Cleanup owner:
```
