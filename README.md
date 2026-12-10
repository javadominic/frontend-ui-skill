# Frontend UI skill

A skill for AI coding assistants that stops generated interfaces from looking generated—and now gives them a disciplined way to become immersive. It covers conventional UI craft plus 3D product stories, continuous scroll-driven worlds, cinematic media, micro-interactions and experience verification.

Built for web frontends: HTML, React, Next.js, Tailwind, GSAP, Motion, Three.js/R3F, OGL, Canvas and related tools. Includes defaults for Indian-market client sites, which can be ignored for other markets.

## What it does

- **Four modes:** audit, fix, generate and Experience. Experience mode adds narrative architecture, shared runtime ownership, adaptive fallbacks and temporal testing.
- **Two design profiles:** quiet, consistent interface chrome plus an approved immersive scene profile for narrative colour, materials, shaders, ambient motion and physics.
- **Scope lock:** change only the chosen area in a scoped fix, inherit the page's tokens first and check neighbouring seams afterwards.
- **Nine ordered passes:** copy, spacing, colour, type, icons, layout, components, visual system and motion.
- **Experience blueprint:** primary input, narrative arc, signature transformation, mobile interpretation, reduced-motion storyboard, low-power path, skip/exit and asset budgets.
- **One continuous runtime:** one authoritative progress source, chapter state, renderer lifecycle and cleanup owner for continuous scenes. Independent UI sections can still use different libraries.
- **Source and rendered audits:** conventional slop/quality checks plus forward/backward story checkpoints, reduced-motion comparison, WebGL failure/context loss and performance evidence.
- **Reference implementations:** cinematic DOM story, scroll-driven 3D product, continuous canvas world and interaction-language lab.
- **External-resource workflow:** adapt selected prompts, components and templates from curated catalogs without skipping license, provenance, accessibility or performance review.
- **Hard rules:** no invented proof, important content remains semantic HTML, reduced motion is designed, persistent motion can be paused and content/theme live in config.

## Install

**Claude Code:** copy this folder into `~/.claude/skills/frontend-ui-skill/` (all projects) or `.claude/skills/frontend-ui-skill/` inside a project.

**Claude.ai:** upload the packaged `.skill` file in skills settings.

**Other agents that read `SKILL.md` folders:** place the folder where that tool looks for skills. Source scripts need Node.js 18 or newer; rendered experience audits also need Playwright.

## Use it

Ask in plain words:

- `Audit the hero on my landing page. Don't change anything.`
- `Fix only the dashboard. Keep the rest of the page as it is.`
- `Build a pricing section for a small Pune phone repair shop.`
- `Create a 3D scroll-driven product story with a lightweight mobile version.`
- `Redesign this portfolio as a continuous cinematic world, but keep the project proof and contact path.`
- `Use this React Bits component as a starting point, then adapt it to our tokens and check reduced motion.`
- `This looks AI-generated. Clean it up.`

For a large experiential build, the first deliverable is the experience blueprint and runtime plan, not a stack of animation libraries.

## Experience modules

`references/experiences/` contains:

| File | Purpose |
|---|---|
| `narrative.md` | Experience mode, interface/immersive profiles, blueprint and story beats |
| `architecture.md` | Progress ownership, scene/DOM synchronization, lifecycle, navigation and cleanup |
| `scroll-stories.md` | Scene compositions, GSAP lifecycle, pinning, mobile re-composition and native CSS timelines |
| `3d-scenes.md` | Scene art direction, GLB/KTX2 pipeline, camera progress, R3F rules, failure and WebGPU enhancement |
| `shaders-and-canvas.md` | OGL/Pixi/raw canvas integration, shader discipline, fallbacks and disposal |
| `media-and-frame-sequences.md` | Pre-rendered cinematic sequences, decoded-memory budgets and video-scrubbing cautions |
| `micro-interactions.md` | Motion layers, pointer/focus/touch parity, springs, gestures and interruption |
| `sound.md` | Explicit opt-in, reactive audio, mute/visibility behavior and transcripts |
| `loading-and-transitions.md` | Honest progress, poster continuity, scene/route transitions and failure states |
| `adaptive-quality.md` | Asset/frame/GPU budgets, quality tiers, render scheduling and measurement conditions |
| `accessibility.md` | Semantic equivalents, story controls, input parity, focus, scene contrast and static storyboards |
| `verification.md` | Temporal evidence, forward/backward testing, failure injection and report format |
| `resources.md` | Curated external resources, selection, licensing, provenance and adaptation gates |

## Component and template resources

The resource module currently covers:

- [SceneAI](https://sceneai.art) for prompt and art-direction starting points
- [21st.dev](https://21st.dev) for React/Tailwind/shadcn components and templates
- [Uiverse](https://uiverse.io) for small community UI elements
- [React Bits](https://reactbits.dev) for animated React source and micro-interactions
- [SMARTDUKE Studio](https://smartduke.studio) for GSAP/Three.js/Canvas motion templates
- [Footer Design](https://www.footer.design) and [Navbar Gallery](https://www.navbar.gallery) for structural inspiration

Use one primary template and at most one supporting interaction reference. Record the exact item and license, inspect the installed diff, adapt it to the project's tokens and runtime, then run the same audits as new code. Galleries are inspiration, not source-code licenses.

## Scripts

Static and conventional rendered checks:

```bash
# Source scan (no dependencies)
node scripts/slop-scan.mjs src/ --fail-on high

# Conventional DOM audit and screenshots
npm i -D playwright && npx playwright install chromium
node scripts/audit-dom.mjs http://localhost:3000 --selector "#dashboard" --out ./audit/dom

# Generate a neutral or accent colour ramp
node scripts/ramp.mjs --name graphite --hue 260 --chroma 0.006
```

Experience checks (checkpoints are percentages from 0 to 100):

```bash
# Temporal screenshots and metadata
node scripts/capture-story.mjs http://localhost:3000 --out ./audit/story \
  --widths 375,1440 --checkpoints 0,25,50,75,100
node scripts/capture-story.mjs http://localhost:3000 --out ./audit/story-reduced --reduced-motion

# Forward/backward scroll and DOM heuristics
node scripts/audit-experience.mjs http://localhost:3000 --out ./audit/experience --json

# Normal versus reduced-motion CSS/WAAPI evidence
node scripts/audit-motion.mjs http://localhost:3000 --json

# Canvas/WebGL inventory, unavailable-WebGL fallback and opt-in context-loss simulation
node scripts/audit-webgl.mjs http://localhost:3000 --json
node scripts/audit-webgl.mjs http://localhost:3000 --disable-webgl --json
node scripts/audit-webgl.mjs http://localhost:3000 --simulate-context-loss --json

# Assets, long tasks, synthetic interaction and lab frame intervals
node scripts/audit-performance.mjs http://localhost:3000 --json
```

Every script supports `--help`; audit scripts that support `--fail-on` default to reporting rather than failing. A scan hit is a candidate, not a verdict. Read the line and the rendered state before changing it.

The scripts do **not** prove narrative quality, arbitrary rAF stillness, canvas contrast, real-device GPU performance or field INP. Use recordings/frame strips, keyboard and touch testing, browser performance tools and real devices where possible.

## Reference builds

Serve the repository and open `examples/experiences/index.html`:

```bash
python3 -m http.server 8080
```

- `cinematic-product-story.html`: GSAP pinned DOM/SVG chapters and static fallbacks
- `scroll-driven-3d-product.html`: dynamic Three.js enhancement, camera keyframes and demand rendering
- `continuous-immersive-world.html`: persistent canvas, shared progress, ambient pause and adaptive quality
- `micro-interactions.html`: pointer/focus parity, native swipe controls and interruptible hold

The examples use fictional content and procedural visuals. Some load GSAP or Three.js from jsDelivr; their semantic/static baselines remain if the enhancement fails.

## Skills

This repo contains multiple skills. Each lives in its own folder under `skills/` (plus the root `SKILL.md`).

| Skill | Description |
|-------|-------------|
| *(root)* `SKILL.md` | **Frontend UI** — audit, fix, generate, and build immersive web experiences |
| `skills/landing-page-design/` | **Landing Page Design** — full system for building high-converting landing pages from scratch |

## Layout

```text
SKILL.md                    modes, profiles, process, passes, hard rules and report format
references/
  signs.md                  conventional slop audit list
  tokens.md                 spacing, radius, type, ramps, UI and scene motion tokens
  colour.md                 colour systems and states
  fonts.md                  font choice, loading, scripts and licensing
  motion.md                 library boundaries, motion layers, UI recipes and reduced motion
  section-plan.md           section/chapter choices and global consistency
  layouts.md                conventional layout catalog
  quality.md                Core Web Vitals, accessibility, responsive and config gates
  india.md                  Indian-market defaults
  areas/                    dashboard, hero, skills-proof and pricing-proof
  experiences/              narrative, runtime, scene, interaction and verification modules
examples/
  security-section.html     conventional section rebuild
  experiences/              temporal and interaction reference builds
scripts/
  slop-scan.mjs             static source candidates
  audit-dom.mjs             conventional rendered checks
  audit-experience.mjs      forward/backward scroll checkpoints
  audit-motion.mjs          reduced-motion comparison
  audit-webgl.mjs           WebGL/failure/context-loss evidence
  audit-performance.mjs     asset/long-task/frame-time evidence
  capture-story.mjs         temporal screenshots and metadata
  ramp.mjs                  OKLCH colour ramp generator
skills/
  landing-page-design/
    SKILL.md                intake, page structure, layout types, conversion rules, copywriting,
                            SEO/AEO, plus the full visual system (type, spacing, radius,
                            backgrounds, hero, icons, motion, states, ship checklist)
```

## Status

Expanded draft. The original scripts were tested on small samples. The new experience scripts have received Node.js syntax and CLI help checks; reference builds and live-browser coverage should be checked in the target environment before relying on them for client work. Library licenses, external-resource terms, font coverage and browser APIs must be verified at the time of use.

A clean scan means no known pattern was found, not that the design or experience is good. Only the owner can judge taste, brand voice and audience fit.

## Contributing

Add a screenshot, temporal capture or reproducible fixture for a slop pattern the skill missed, a good design it wrongly flagged, or a lifecycle/fallback case the scripts could not detect.

## Credits and license

Add credits for work this skill draws on and the repository license before publishing. External resources retain their own authors, notices and terms; see `references/experiences/resources.md`.
