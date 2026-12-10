# Real-time 3D scenes

Use Three.js or React Three Fiber when object, material, camera or spatial interaction is the experience. Do not add a rotating primitive as a substitute for art direction.

Contents: Scene design · Asset pipeline · Runtime · Scroll and React · Failure · Budgets · WebGPU · Checks

## Scene design

Write a scene specification before coding:

```text
Subject and real-world scale:
Environment and background:
Camera: focal length / position / target / near / far
Camera keyframes or spline by chapter:
Portrait camera compositions:
Key, fill and environment lighting:
Material and texture language:
Interactive objects and raycast targets:
Text-safe screen regions:
Static poster and reduced-motion frames:
```

Use camera motion to reveal relationships. Avoid continuous orbiting that makes the object harder to inspect. Set near/far planes tightly enough to avoid depth artifacts and prevent the camera path from intersecting geometry.

Lighting and material changes may carry the narrative colour script even while interface chrome keeps one accent. Post-processing is optional and often the first thing to remove on lower tiers.

## Asset pipeline

Prefer `.glb` for delivery. Preserve source files and license/attribution information.

A typical pipeline is:

1. Apply transforms and establish consistent units in Blender or the source tool.
2. Remove unseen geometry, unused materials, cameras and lights not needed at runtime.
3. Share geometry/materials and instance repeated objects.
4. Compress geometry with Meshopt or Draco after testing decode/loading cost.
5. Compress textures to KTX2/Basis; keep dimensions appropriate to screen size.
6. Export and test the actual production renderer, not only a model viewer.
7. Generate a lightweight poster from an agreed camera view.

One possible `gltf-transform` workflow is shown below; check the installed CLI's current options rather than copying flags blindly.

```bash
npx @gltf-transform/cli optimize source.glb scene.glb \
  --compress meshopt --texture-compress ktx2
```

Record original and delivered sizes, geometry counts and texture dimensions. Large textures consume GPU memory independently of their network compression. An HDR environment may cost more than the model; resize or replace it when it contributes little.

## Runtime skeleton

```js
import * as THREE from "three";

export function createScene(canvas, { quality = "medium", onFailure } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality === "high",
      alpha: true,
      powerPreference: quality === "low" ? "low-power" : "high-performance"
    });
  } catch (error) {
    onFailure?.(error);
    return { update() {}, resize() {}, pause() {}, dispose() {} };
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const maxDpr = quality === "high" ? 1.75 : quality === "medium" ? 1.5 : 1;
  let frame = 0;
  let running = false;
  let dirty = true;
  let targetProgress = 0;
  let currentProgress = 0;

  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Reframe camera and text-safe subject for portrait here.
    camera.updateProjectionMatrix();
    dirty = true;
    requestTick();
  };

  const update = progress => {
    targetProgress = THREE.MathUtils.clamp(progress, 0, 1);
    requestTick();
  };

  const tick = () => {
    frame = 0;
    if (!running) return;
    currentProgress += (targetProgress - currentProgress) * 0.14;
    applyCameraProgress(camera, currentProgress, camera.aspect);
    renderer.render(scene, camera);
    dirty = false;
    if (Math.abs(targetProgress - currentProgress) > 0.0005 || dirty) requestTick();
  };

  function requestTick() {
    if (running && !frame) frame = requestAnimationFrame(tick);
  }

  const pause = () => {
    running = false;
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const start = () => {
    if (!running) running = true;
    requestTick();
  };

  const onLost = event => {
    event.preventDefault();
    pause();
    onFailure?.(new Error("WebGL context lost"));
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    update,
    resize,
    pause,
    start,
    dispose() {
      pause();
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse(object => {
        object.geometry?.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.filter(Boolean).forEach(material => {
          Object.values(material).forEach(value => {
            if (value?.isTexture) value.dispose();
          });
          material.dispose();
        });
      });
      renderer.dispose();
    }
  };
}
```

`applyCameraProgress` should interpolate precomputed keyframes or a spline without allocating vectors every frame. The example adds scene objects separately and uses demand rendering; a deliberate ambient scene needs a separate pause-aware loop.

For restoration, either recreate renderer/assets on `webglcontextrestored` with a bounded retry, or leave the labelled poster in place and offer a retry control. Never loop indefinitely trying to restore.

## Scroll and React Three Fiber

- ScrollTrigger or the experience controller writes normalized progress to a ref.
- `useFrame` reads that ref and updates camera/material uniforms; do not call React state setters per frame.
- Create keyframes, vectors, colours and raycasters outside the frame loop.
- Use `<Canvas frameloop="demand">` for non-ambient scenes and invalidate when progress changes.
- Keep loaders and heavy post-processing dynamically imported. Show HTML/poster before the scene resolves.
- Configure KTX2/meshopt decoders with local, version-matched assets where licensing and deployment require it.
- Dispose controls, render targets, environment maps and custom resources not covered by automatic traversal.

## Capability and failure

The baseline page works before renderer creation. Detect failure by attempting initialization inside an error boundary, not by user-agent sniffing.

Required fallbacks:

- No WebGL: labelled poster plus all HTML chapters and controls
- Model/texture request fails: procedural/simple scene or poster; never an endless loader
- Context lost: pause, reveal poster, preserve chapter and actions
- Low-power tier: fewer pixels/effects, not missing information
- Reduced motion: one composed frame per chapter or static posters, no camera scrub

Canvas styling should not intercept UI input unless direct scene interaction is active. Decorative canvases normally use `pointer-events: none` and `aria-hidden="true"`.

## Budgets

Set project-specific budgets before asset production. Starting questions:

- How many bytes are required before the first interactive scene?
- What is the p95 frame time on the lowest named device tier?
- What are maximum DPR, draw calls, triangles and texture dimensions per tier?
- Does shader compilation cause a visible first-use stall, and can it be warmed?
- Does navigating chapters repeatedly increase GPU memory?
- Are off-screen/hidden renderers actually stopped?

Do not report generic desktop FPS as proof of mobile performance. Use engine inspectors and real devices where possible.

## WebGPU

Treat WebGPU as progressive enhancement when it provides a measured benefit, not as a prerequisite. Maintain a tested WebGL or static path, isolate renderer creation behind the scene controller, and do not maintain two separate narrative implementations. Feature-detect and handle device loss. Three.js renderer/WebGPU APIs and ecosystem support change; verify the version used by the project.

## Checks

Use `audit-webgl.mjs`, `capture-story.mjs` and `audit-performance.mjs`; then inspect draw calls, textures and resource cleanup in browser/engine tooling. Test camera composition at every story checkpoint and portrait orientation, not just the initial hero.
