# Frontend UI skill

A skill for AI coding assistants that designs, redesigns, reviews, and cleans up web interfaces without making them look generated. It covers conventional UI craft and complete immersive experiences: narrative architecture, GSAP scroll stories, optimized Three.js and React Three Fiber scenes, continuous canvas worlds, bounded frame sequences, rich micro-interactions, and an advanced material configurator.

Built for HTML, React, Next.js, Tailwind, GSAP, Motion, Three.js/R3F, OGL, Canvas, WebGL, and progressive WebGPU enhancement. It includes defaults for Indian-market client sites, which can be ignored for other markets.

## What is new in this update

The immersive roadmap has moved from documentation-only guidance into working, tested references and reproducible tooling:

- **Production-like Three.js reference:** real GLB delivery, Meshopt geometry compression, KTX2/UASTC textures, local decoders, chapter posters, adaptive quality, and bounded context recovery.
- **React Three Fiber implementation:** the same optimized asset and narrative architecture using React, refs, demand rendering, lazy renderer loading, and explicit mount/unmount cleanup.
- **Frame-sequence reference:** 24 desktop and 24 portrait WebP frames, responsive compositions, a six-image decoded-cache limit, prefetch, nearest-frame fallback, and static chapter stills.
- **Continuous-world upgrade:** a real scene configuration and poster asset controller, automatic quality tiers, chapter history, static fallbacks, and teardown instrumentation.
- **Advanced material lab:** shader/node-material transitions, spring drag, scroll-velocity response, local personalization, opt-in spatial audio, View Transitions, and WebGPU/WebGL renderer selection in one coherent configurator.
- **Reproducible local runtime:** pinned npm dependencies, locally vendored Three.js/GSAP modules, local Basis/Meshopt decoders, and no runtime CDN dependency for the updated references.
- **Executable validation:** Playwright scenarios for normal motion, reduced motion, mobile/touch, reverse scrolling, deep links, history, resize, refresh, blocked assets, unavailable WebGL, context loss, repeated remounts, and quality changes.
- **Checked-in evidence:** JSON browser reports and selected checkpoint captures under `validation/`.

## Core capabilities

| Area | Current implementation |
|---|---|
| Interface cleanup | Nine ordered passes covering copy, spacing, colour, type, icons, layout, components, visual system, and motion |
| Working modes | Audit, Fix, Generate, and Experience |
| Scope safety | Page, area, or component scope; inherited tokens; neighbouring seam checks; no unapproved restructuring |
| Design profiles | Quiet interface chrome plus a separate immersive profile for scene colour, materials, light, shaders, ambience, and physics |
| Experience planning | Blueprint, narrative arc, chapter beats, primary input, signature transformation, mobile interpretation, fallbacks, conversion path, and budgets |
| Runtime architecture | One authoritative progress source, chapter state, renderer lifecycle, asset controller, quality controller, and explicit cleanup ownership |
| Accessibility | Semantic HTML outside canvas, skip/chapter controls, input parity, reduced-motion storyboards, pause/mute controls, and readable static outcomes |
| Performance | Progressive enhancement, local optimized assets, adaptive DPR, demand rendering, bounded image caches, off-screen pausing, and lab measurements |
| Verification | Source and rendered audits plus forward/backward, responsive, preference, navigation, failure, lifecycle, and quality-change scenarios |

## Install the skill

### Claude Code

Copy this folder into either:

- `~/.claude/skills/frontend-ui-skill/` for all projects, or
- `.claude/skills/frontend-ui-skill/` inside one project.

The final file must be `~/.claude/skills/frontend-ui-skill/SKILL.md` or the equivalent project path. Avoid creating an extra nested repository folder.

### Claude.ai

Create a ZIP containing the `frontend-ui-skill` folder with `SKILL.md` inside, then upload it in Skills settings. Skills that execute code require code execution to be enabled. See the [current Claude Skills instructions](https://support.claude.com/en/articles/12512180-use-skills-in-claude).

### Other agents

Place the folder wherever the tool discovers `SKILL.md` skills. Reading the skill does not require the reference app toolchain. Running the new build, asset, and browser-validation commands requires Node.js **22.12 or newer**.

## Run the reference project

```bash
npm ci
npx playwright install chromium
npm run build
npm run serve
```

Open:

- Experience gallery: `http://localhost:8080/examples/experiences/`
- R3F production build: `http://localhost:8080/examples/r3f-product/dist/`

The updated no-build examples use locally vendored libraries. Network access is not required after `npm ci` and the Playwright browser installation.

For R3F development instead of the production build:

```bash
npm run dev:r3f
```

## Use the skill

Ask in plain words:

- `Audit the hero on my landing page. Don't change anything.`
- `Fix only the dashboard. Keep the rest of the page as it is.`
- `Build a pricing section for a small Pune phone repair shop.`
- `Create a 3D scroll-driven product story with an optimized GLB and static chapter frames.`
- `Redesign this portfolio as one continuous cinematic world, but preserve the project proof and contact path.`
- `Build the same product story in Three.js and React Three Fiber without updating React state every frame.`
- `Add a lightweight frame-sequence alternative for mobile and reduced motion.`
- `Create an interruptible material configurator with optional sound and a WebGL fallback.`
- `This looks AI-generated. Clean it up.`

For a large experiential build, the first deliverable is the experience blueprint and runtime plan—not a stack of animation libraries. Existing facts, proof, conversion paths, and section order remain protected unless narrative restructuring is explicitly approved.

## Reference implementations

| Reference | What it demonstrates |
|---|---|
| `cinematic-product-story.html` | GSAP pinning, scrubbed DOM/SVG chapters, reading holds, chapter navigation, deep links, browser history, responsive teardown, and static reading |
| `scroll-driven-3d-product.html` | Three.js, optimized GLB, Meshopt/KTX2 decoding, camera keyframes, portrait reframing, demand rendering, adaptive quality, context recovery, and full resource disposal |
| `continuous-immersive-world.html` | Persistent Canvas 2D, one progress owner, configuration/poster loading, chapter prefetch, automatic quality, pause, history, and static chapter posters |
| `frame-sequence-story.html` | Responsive WebP sequences, six-frame decoded cache, nearby-frame prefetch, nearest-frame fallback, portrait compositions, and exact reduced-motion stills |
| `micro-interactions.html` | Bounded pointer response, hover/focus parity, native swipe with buttons, interruptible press-and-hold, and keyboard operation |
| `advanced-material-lab.html` | TSL/node-material transitions, spring rotation, scroll velocity, saved configuration/reset, opt-in spatial audio, View Transitions, and WebGPU/WebGL selection |
| `examples/r3f-product/` | React Three Fiber with a static HTML baseline, lazy renderer chunk, refs for frame values, demand rendering, adaptive quality, error boundaries, and remount cleanup |
| `security-section.html` | Conventional section rebuild for comparison with the experiential references |

These are architectural references with fictional content and original procedural assets—not award-site templates to reskin or proof of production frame rate on every device.

## Shared runtime

`examples/experiences/shared/runtime.js` provides small native ES modules for:

- Normalized progress and chapter selection
- Demand-frame scheduling and stop/dispose behavior
- Visibility and off-screen lifecycle
- Automatic/manual quality tiers with sustained-frame sampling and cooldown
- Bounded asynchronous frame decoding and bitmap eviction
- Chapter-link state and experience performance marks

The Three.js and R3F scenes keep frame values in mutable objects or refs. React state is reserved for discrete changes such as active chapter, quality, loading, failure, and static mode.

## Asset pipeline

Checked-in assets are original and procedurally generated; no external model, photograph, texture, or client identity is used.

### Current delivered assets

- Aster source GLB: **22,648 bytes**
- Optimized Aster GLB: **10,440 bytes**, approximately **53.9% smaller**
- Geometry: **480 triangles**
- Textures: **one KTX2/UASTC texture with mipmaps**
- Geometry extension: `EXT_meshopt_compression`
- Texture extension: `KHR_texture_basisu`
- Morrow sequence: **24 desktop + 24 portrait WebP frames**
- Aster: four chapter posters
- River Common: four chapter posters plus scene configuration

Exact hashes, byte counts, node names, texture details, and provenance live in:

```text
examples/experiences/assets/models/manifest.json
examples/experiences/assets/frame-story/manifest.json
examples/experiences/assets/world-manifest.json
examples/experiences/assets/ASSET-LICENSE.md
```

### Regenerate and verify

```bash
# Regenerate source GLB, chapter posters, and responsive frame sequences
node scripts/generate-experience-assets.mjs

# Apply KTX2/UASTC and Meshopt compression
npm run assets:optimize

# Or run generation and optimization together
npm run assets:generate

# Verify hashes, extensions, KTX2 payloads, frame counts, dimensions, and decoders
npm run assets:verify
```

The pipeline uses the local `ktx2-encoder` WebAssembly encoder; Blender and a global `toktx` installation are not required.

## Local runtime dependencies

The static references use pinned, locally vendored modules and decoder assets:

```bash
# Rebuild local browser modules and copy decoder/license files
npm run vendor

# Check that vendored files match package-lock dependencies
npm run vendor:check
```

`examples/experiences/vendor/manifest.json` records versions and SHA-256 hashes. Third-party notices are retained in the vendor directory and `THIRD_PARTY_NOTICES.md`.

## Scripts and audits

Run commands from the repository root or use the equivalent installed-skill script path.

### Source and conventional checks

```bash
# Static source candidates; no Playwright required
node scripts/slop-scan.mjs src/ --fail-on high

# Conventional DOM audit and screenshots
node scripts/audit-dom.mjs http://localhost:8080 --selector "#dashboard" --out ./audit/dom

# Generate an OKLCH colour ramp
node scripts/ramp.mjs --name graphite --hue 260 --chroma 0.006
```

`slop-scan.mjs` and `ramp.mjs` are dependency-free. All rendered audit/capture tools require Playwright Chromium.

### Experience checks

```bash
# Temporal viewport screenshots and metadata
node scripts/capture-story.mjs http://localhost:8080/examples/experiences/frame-sequence-story.html \
  --out ./audit/story --widths 375,1440 --checkpoints 0,25,50,75,100

node scripts/capture-story.mjs http://localhost:8080/examples/experiences/frame-sequence-story.html \
  --out ./audit/story-reduced --reduced-motion

# Forward/backward scroll and DOM heuristics
node scripts/audit-experience.mjs http://localhost:8080/examples/experiences/continuous-immersive-world.html \
  --out ./audit/experience --json

# Normal versus reduced-motion CSS/WAAPI evidence
node scripts/audit-motion.mjs http://localhost:8080/examples/experiences/micro-interactions.html --json

# Canvas/WebGL inventory, unavailable WebGL, and context loss
node scripts/audit-webgl.mjs http://localhost:8080/examples/experiences/scroll-driven-3d-product.html --json
node scripts/audit-webgl.mjs http://localhost:8080/examples/experiences/scroll-driven-3d-product.html --disable-webgl --json
node scripts/audit-webgl.mjs http://localhost:8080/examples/experiences/scroll-driven-3d-product.html --simulate-context-loss --json

# Assets, long tasks, synthetic interaction, and lab frame intervals
node scripts/audit-performance.mjs http://localhost:8080/examples/r3f-product/dist/ --json
```

Every script supports `--help`. `slop-scan.mjs` defaults to `--fail-on high`. The experience, motion, WebGL, and performance audits default to `--fail-on none` for findings, while fatal errors still fail. `audit-dom.mjs` has no `--fail-on` option.

A scan hit is a candidate, not a verdict. Read the source line and rendered state before changing it.

## Reproducible browser validation

```bash
# Build the R3F reference
npm run build

# Run the complete Chromium scenario suite
npm run test:chromium

# Run the cross-example smoke/asset audit and write selected captures
npm run audit:examples

# Run the complete repository validation pipeline
npm run validate
```

The Playwright suite currently defines **34 scenarios** covering:

- Seven reference implementations at forward and reverse scroll checkpoints
- Mobile/touch viewports and reduced-motion interpretations
- Frame-cache bounds and blocked sequence images
- Failed scene configuration and failed GLB requests
- Unavailable WebGL and simulated context loss
- Deep links, browser back/forward, responsive resize, and refresh
- Local configuration persistence/reset and opt-in audio state
- Keyboard focus parity and interruptible hold behavior
- Automatic/manual quality changes without story-DOM loss
- Repeated R3F renderer restart and cleanup

Latest machine-readable results are stored in:

```text
validation/reports/playwright-results.json
validation/reports/example-smoke.json
validation/contact-sheets/
validation/README.md
```

Validation is **Chromium lab coverage**, not physical-device, screen-reader, field-INP, or real-client certification. The advanced lab’s WebGL path is exercised; WebGPU is reported separately and is not claimed as visually validated unless the active backend is explicitly recorded as WebGPU.

## Experience documentation

`references/experiences/` contains:

| File | Purpose |
|---|---|
| `narrative.md` | Experience mode, two profiles, blueprint, story beats, input model, and redesign approval |
| `architecture.md` | Progress ownership, scene/DOM synchronization, assets, navigation, lifecycle, and cleanup |
| `scroll-stories.md` | Scene compositions, GSAP lifecycle, pinning, mobile re-composition, and native CSS timelines |
| `3d-scenes.md` | Art direction, GLB/Meshopt/KTX2 pipeline, R3F rules, failure handling, and WebGPU enhancement |
| `shaders-and-canvas.md` | OGL/Pixi/raw canvas integration, shader discipline, fallbacks, and disposal |
| `media-and-frame-sequences.md` | Sequence production, decoded-memory budgets, bounded caches, and video-scrubbing cautions |
| `micro-interactions.md` | Interaction contracts, motion layers, physics, input parity, gestures, and interruption |
| `sound.md` | Explicit opt-in, reactive audio, visibility/mute behavior, and transcripts |
| `loading-and-transitions.md` | Honest progress, poster continuity, scene/route transitions, and failure states |
| `adaptive-quality.md` | Asset/frame/GPU budgets, quality tiers, render scheduling, and measurement conditions |
| `accessibility.md` | Semantic equivalents, story controls, focus, input parity, contrast, and static storyboards |
| `verification.md` | Temporal evidence, forward/backward testing, failure injection, and report format |
| `advanced-patterns.md` | Shared configuration, TSL/WebGPU, springs, velocity, personalization, spatial audio, and View Transitions |
| `resources.md` | External-resource selection, licensing, provenance, and adaptation gates |

## Skills

This repo contains multiple skills. Each lives in its own folder under `skills/` (plus the root `SKILL.md`).

| Skill | Description |
|-------|-------------|
| *(root)* `SKILL.md` | **Frontend UI** — audit, fix, generate, and build immersive web experiences |
| `skills/landing-page-design/` | **Landing Page Design** — full system for building high-converting landing pages from scratch |

## Project layout

```text
SKILL.md                         Skill modes, process, profiles, rules, and report format
package.json                     Reproducible build, asset, server, and validation commands
playwright.config.mjs            Chromium test-runner configuration
references/
  signs.md                       Conventional slop audit list
  tokens.md                      Spacing, type, ramps, UI and scene-motion tokens
  colour.md                      Colour systems and states
  fonts.md                       Font choice, loading, scripts, and licensing
  icons.md                       Interface icon rules
  motion.md                      Library boundaries, motion layers, and reduced motion
  section-plan.md                Section/chapter choices and global consistency
  layouts.md                     Conventional layout catalog
  quality.md                     Core Web Vitals, accessibility, responsive, and config gates
  india.md                       Indian-market defaults
  areas/                         Dashboard, hero, skills-proof, and pricing-proof
  experiences/                   Narrative, runtime, scene, interaction, and verification modules
examples/
  security-section.html          Conventional section rebuild
  experiences/
    index.html                   Experience gallery
    shared/runtime.js            Shared progress, scheduling, quality, visibility, and cache helpers
    vendor/                      Pinned browser modules and license notices
    assets/                      Original models, textures, posters, sequences, and decoders
    cinematic-product-story.html
    scroll-driven-3d-product.html
    continuous-immersive-world.html
    frame-sequence-story.html
    micro-interactions.html
    advanced-material-lab.html
  r3f-product/                   React Three Fiber source and production build
scripts/
  serve.mjs                      Local static server
  sync-vendor.mjs                Browser-module and decoder synchronization
  generate-experience-assets.mjs Original GLB/poster/frame generator
  optimize-experience-assets.mjs Meshopt/KTX2 optimization and asset manifest
  verify-experience-assets.mjs   Asset integrity and dimension checks
  audit-examples.mjs             Cross-example Chromium smoke audit and captures
  slop-scan.mjs                  Static source candidates
  audit-dom.mjs                  Conventional rendered checks
  audit-experience.mjs           Forward/backward scroll checkpoints
  audit-motion.mjs               Reduced-motion comparison
  audit-webgl.mjs                WebGL/failure/context-loss evidence
  audit-performance.mjs          Asset/long-task/frame-time evidence
  capture-story.mjs              Temporal screenshots and metadata
  ramp.mjs                       OKLCH colour ramp generator
tests/
  experience.spec.mjs            Executable browser scenario matrix
validation/
  reports/                       Checked-in machine-readable results
  contact-sheets/                Selected rendered checkpoint captures
skills/
  landing-page-design/
    SKILL.md                     Intake, page structure, layout types, conversion rules, copywriting,
                                 SEO/AEO, and the full visual system
```

## Validation limits and project status

The project now includes working implementations for the original P0–P3 experiential roadmap and an executable Chromium safety net. It does not claim that automated evidence makes every experience good or production-ready for every audience.

The following still require deliberate manual or owner review:

- Narrative quality, taste, brand voice, and audience fit
- Real mid-range Android/iOS performance and thermal behavior
- Screen-reader and physical keyboard/touch-assistive testing
- Canvas/shader contrast and cinematic composition at every frame
- Actual GPU memory, driver-specific behavior, and field INP
- Physical headphone/speaker quality and comfort
- WebGPU visual validation when only the WebGL backend is exercised
- Client content, asset rights, and production-device acceptance

A clean scan means no known pattern was found, not that the design is good. A passing browser scenario means the measured behavior passed under the recorded conditions, not that every browser or device is guaranteed to behave identically.

## Contributing

Add a reproducible fixture for a missed slop pattern, a good design wrongly flagged, or a lifecycle/fallback case the scripts cannot detect. For experience changes, include the relevant normal/reduced-motion captures, forward/backward scenario, failure path, and performance conditions—not only a static screenshot.

## Credits and license

- **Repository assets:** The reference 3D models, textures, posters, and sequence frames are generated for this repository (see [`examples/experiences/assets/ASSET-LICENSE.md`](examples/experiences/assets/ASSET-LICENSE.md)).
- **Third-party libraries:** Three.js, GSAP, Meshopt, Basis Universal, and other dependencies retain their respective authors, licenses, notices, and terms (see [`examples/experiences/vendor/`](examples/experiences/vendor/) and [`references/experiences/resources.md`](references/experiences/resources.md)).
- **Skill credits:** Parts of [`skills/landing-page-design/SKILL.md`](skills/landing-page-design/SKILL.md) were adapted from [taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT License) with contributions from [@allen-baler](https://github.com/allen-baler).
