# Shaders, canvas and 2D effects

Use OGL, PixiJS, raw WebGL or Canvas 2D when the effect is the subject or explains a transformation. Do not use a shader as anonymous wallpaper behind every section.

Contents: Choice · Integration · Shader discipline · Performance · Accessibility · Cleanup

## Choose the medium

| Need | Starting choice |
|---|---|
| Image/text reveal, masks, simple layered movement | CSS/SVG/GSAP |
| Interactive data or illustration with many 2D objects | Canvas 2D or PixiJS |
| Small custom image/material effect | OGL or raw WebGL |
| Full 3D scene and asset ecosystem | Three.js/R3F |
| Pre-rendered cinematic imagery | Frame sequence or video; see media guide |
| Physics or simulation central to the story | Measured custom GPU/CPU implementation |

Particles, noise, distortion and fluid are not forbidden; they need a product reason and a composed static state. "It looked empty" is not enough.

## Integrate with the experience runtime

A canvas is a renderer owned by the scene controller. It does not own narrative HTML, URL state or a second scroll source.

- One normalized progress source updates uniforms through refs.
- Canvas has a poster/underlay from the first paint.
- Decorative canvas is `aria-hidden="true"` and normally `pointer-events: none`.
- Direct manipulation has explicit accessible DOM alternatives.
- The canvas has bounded dimensions and responds through `ResizeObserver`.
- Scene lifecycle handles visibility, reduced motion, failure and disposal.

Avoid putting essential text inside canvas. HTML provides better selection, localization, responsiveness, discoverability and assistive-technology behavior.

## Shader discipline

Document the visual role of every pass:

```text
Base material/image:
Distortion or lighting mechanism:
Uniforms owned by scroll:
Uniforms owned by pointer:
Time-based ambient behavior:
Static/reduced-motion uniform state:
Mobile simplification:
Fallback image:
```

Use time uniforms only for deliberate ambient systems. A time-based shader must stop when paused; slowing it down is not the same as stopping.

Avoid recompiling programs or uploading unchanged textures during scroll. Update numeric uniform values, not shader source. Keep noise octaves, ray-march steps, texture samples and full-screen passes within the device budget. Transparent overdraw can be expensive even when geometry is simple.

## Performance

- Cap drawing-buffer DPR independently of CSS size.
- Render on demand when input and damping settle.
- Cancel frames off-screen/hidden and under reduced motion after drawing a static state.
- Avoid `readPixels`, synchronous canvas exports and GPU-to-CPU reads in interaction loops.
- Reuse framebuffers and typed arrays; dispose render targets and textures.
- Be cautious with full-screen blur, fluid, multiple render targets and high sample counts.
- Test high-DPR phones; tripling DPR means roughly nine times as many pixels.
- Use engine/browser tooling to identify whether the bottleneck is CPU, GPU fill rate, upload, compilation or layout.

Canvas 2D is not automatically cheap. Large shadow blurs, filters, repeated image decoding and full-canvas redraws can be costly. Cache static layers and decode images before use.

## Accessibility and fallback

The poster is not an error message. It should be a composed visual matching the opening or current chapter. Important state remains in HTML.

For reduced motion, choose uniforms representing the settled chapter and draw once. On pointer leave or cancellation, return to a stable state rather than snapping or continuing indefinitely. Never use rapid flashes, uncontrolled noise flicker or alternating high-contrast frames.

Test contrast over actual rendered checkpoints; DOM colour audits cannot measure canvas imagery.

## Cleanup

- Cancel the active frame and observers
- Remove pointer, visibility and media-query listeners
- Delete buffers, programs, textures and framebuffers when owning raw WebGL
- Dispose renderer/scene resources when using an engine
- Handle context loss or leave the poster visible with an optional retry
- Do not force-context-loss a shared renderer still used elsewhere
- Release references so large images and arrays can be garbage-collected
