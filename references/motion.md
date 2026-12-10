# Motion

Motion explains change, acknowledges input and, in an experiential page, carries a narrative or meaningful ambient world. Anything without an explanatory, narrative or brand reason is decoration. This file covers ordinary UI motion and library boundaries; use `experiences/narrative.md` and the other experience modules for continuous scenes.

Contents: Choose the library · Mix libraries by section · What to animate · Performance rules · Reduced motion · Scroll patterns · Entrances · Component recipes · Banned patterns

## Choose the library

Library licences and versions change. Before recommending a paid or plugin-gated feature on a client project, check the library's current licence page.

**Default stack**

| Need | Use |
|---|---|
| Hover, press, colour, small state changes | CSS transitions on named properties |
| Dialogs, menus, accordions, route fades | CSS, or Motion in a React app |
| React component state, layout animation, exit animation, gestures | Motion (`motion/react`, formerly Framer Motion) |
| Marketing pages with timelines, pinned sections, scroll sequences, text reveals, SVG | GSAP with ScrollTrigger, SplitText, Flip |
| Scroll-linked effect on a simple page | CSS scroll-driven animation where supported, else ScrollTrigger |
| Animated list add/remove with no design | AutoAnimate |

**Allowed with a reason stated in the report**

| Library | Reason that qualifies |
|---|---|
| Lottie | A designer already exported the animation (success, loading, empty state) |
| Rive | State-driven character or interactive vector (a mascot that reacts to input) |
| Three.js / React Three Fiber | Object, material, camera or spatial interaction carries the story; the scene is progressively enhanced and has a static equivalent |
| OGL, PixiJS | The shader or 2D effect explains the subject or is itself the product, not anonymous wallpaper |
| Lenis | A pinned storytelling page, never an app or dashboard |
| Theatre.js | A scripted cinematic page with a designer editing the timeline |
| Vivus, GSAP MorphSVG | Drawing or morphing an SVG that carries meaning |

**Avoid by default**

| Library | Why |
|---|---|
| AOS, ScrollReveal | Identical fade-up on everything. ScrollTrigger or Motion give control. |
| Animate.css, Hover.css, Magic CSS | Bounce, wobble, tada: attention-grabbing presets. |
| Typed.js | Typewriter headline is a cliché. |
| Vanta.js, tsParticles | Animated particle or net background is decoration and costs battery. |
| Anime.js, React Spring, Popmotion | Overlap GSAP and Motion. Use only if the project already depends on them, and keep each to its own section. |
| Motion One | Superseded by the Motion library. |

## Mix libraries by section, one animator per element

A project may use several libraries, each chosen for the job of the section it sits in. A hero can run an OGL shader, the story section a GSAP ScrollTrigger sequence, the app UI Motion, a success state Lottie, and everything small plain CSS. What matters is that they do not fight.

Typical mix (a starting point, not a recipe):

| Section | Library | Why |
|---|---|---|
| Hero with a shader or particle-free generative visual | OGL | Small WebGL, one canvas, lazy-loaded |
| Scroll story, pinned sections, text reveals | GSAP with ScrollTrigger, SplitText | Timelines and scrubbing |
| App screens, dashboards, modals, lists | Motion | State-driven React animation, layout and exit |
| Interactive character or reactive icon | Rive | State machines |
| Designer-exported success or empty state | Lottie | Plays an existing file |
| 3D product object | React Three Fiber (or Three.js) | The object is the moment |
| Hover, press, small state changes everywhere | CSS | No library cost |

Rules that make a mix safe:

1. **One animator per element.** Never let two libraries animate the same element or the same property. Draw the boundary at the section or component.
2. **No cross-measuring.** A library must not measure or change the layout of a region another library is animating (for example a Motion `layout` list inside a GSAP-pinned section).
3. **Shared timing language.** Use the same interface easing and durations for chrome. An experience may add one documented scene ease and one spring/physics vocabulary for expressive components; do not assign a new feel to every section. The UI curve in `tokens.md` is `cubic-bezier(0.22, 1, 0.36, 1)`: pass it to Motion as `ease: [0.22, 1, 0.36, 1]`, to CSS and WAAPI as the variable, and to GSAP through a custom ease if available, otherwise use the closest built-in ease (`power3.out`). Check which GSAP plugins are available under the current licence.
4. **Lazy-load by section.** Heavy libraries (Three, OGL, Rive, Lottie) use dynamic imports and stay out of the blocking initial bundle. Below-fold scenes load near the viewport; a scene-led hero loads after critical HTML and its poster, never before them.
5. **Clean up.** Revert GSAP contexts and kill ScrollTriggers on unmount, dispose WebGL contexts, cancel any `requestAnimationFrame` loop, pause canvases off-screen.
6. **Reduced motion in every library** (see below). A mix means several places to handle it, so list them in the section plan.
7. **Say why.** Each library in the project has a one-line reason in the section plan. If two libraries can do a job, use the one already loaded.
8. **Budget.** More than three animation libraries in one project needs a stated reason, because each one adds weight for visitors on mid-range phones.

## Motion layers and continuous orchestration

Budget four layers separately: **ambient** (a meaningful living world), **micro** (input feedback), **entrance** (establishing a view) and **narrative** (changing the scene or explanation). A hover response is not a major visual moment. Several micro-interactions may coexist when they share a language; several unrelated spectacles may not.

Independent sections can own their animation libraries. A continuous canvas, camera or story instead needs one authoritative progress source, one chapter state and one renderer lifecycle. Use `experiences/architecture.md`; do not give each chapter a separate scroll and rendering controller.

## What to animate

Keep motion that explains, acknowledges or carries the approved story:

- Hover: colour or surface change, 120ms.
- Press: scale to 0.98, 120ms.
- Menu, popover, tooltip: fade plus 4 to 8px rise from where it opened, 200ms.
- Panel or modal: fade plus 8 to 16px rise, 320ms. Exit is faster than enter.
- A changed number: tween between values.
- Layout change in a list or grid: FLIP (Motion `layout`, GSAP Flip).
- A live status: one gentle pulse is fine because the thing is live.

## Performance rules

1. Animate `transform` and `opacity` by default. Avoid width, height, top, left, right, bottom, margin and padding. The measured `grid-template-rows: 0fr` to `1fr` accordion recipe below is a limited exception; use it on small wrappers, not large scene layouts.
2. Paint-triggering properties (colour, border, gradient, filter) only on small isolated interface elements. Scene shaders, lighting and materials follow the measured GPU budgets in `experiences/adaptive-quality.md`.
3. Do not read layout and write layout in the same frame. Measure once, then animate with transform (the FLIP pattern).
4. Do not drive animation from `scroll` events or `scrollY`. Use ScrollTrigger, CSS `animation-timeline: scroll()` or `view()`, or IntersectionObserver.
5. Pause or stop animation when off-screen.
6. No `requestAnimationFrame` loop without a stop condition.
7. `will-change` only on elements about to animate, removed afterwards. Many promoted layers cost memory.
8. Blur in animation: 8px or less, one-shot, never on a large surface, never looping.
9. Do not animate CSS variables that feed transform, opacity or position, and scope any animated variable locally.
10. View Transitions only for navigation-level changes.
11. Lazy-load heavy canvases and 3D scenes below the first screen. A 3D/canvas hero may load above the fold only behind usable HTML and a correctly sized poster, with dynamic import, adaptive DPR, visibility pausing and a no-WebGL path.

Many visitors to small-business sites are on mid-range Android phones on mobile data. Test motion there, or throttle the CPU 4x in DevTools. Core Web Vitals alone do not prove smooth scene playback; collect the frame, long-task and asset evidence in `experiences/verification.md`.

## Reduced motion

Required on every project that animates. People with vestibular disorders can get sick from parallax and large movement. Replace movement with a fade or with nothing. Never remove the information the motion carried.

CSS: default components to their complete readable state and opt into spatial motion. Do not use a blanket `0.01ms` reset for complex experiences; it can fire animation events and leaves camera/render loops unspecified. Non-spatial colour transitions may remain.

```css
.reveal { opacity: 1; transform: none; }
@media (prefers-reduced-motion: no-preference) {
  .reveal { opacity: 0; transform: translateY(16px); transition: opacity 320ms var(--ease), transform 320ms var(--ease); }
  .reveal.in { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
}
```

For a scroll/3D story, define a static frame or instant state per chapter, render once and stop the loop. Persistent ambient motion also needs a pause/play control for visitors who have not enabled reduced motion. See `experiences/accessibility.md`.

Motion (React): wrap the app once.

```tsx
import { MotionConfig } from "motion/react";
<MotionConfig reducedMotion="user">{children}</MotionConfig>
```

`reducedMotion="user"` disables transform and layout animation and keeps opacity. For custom logic use `useReducedMotion()`.

GSAP:

```js
const mm = gsap.matchMedia();
mm.add("(prefers-reduced-motion: no-preference)", () => {
  // all movement, pins, scrubs, parallax live here
});
mm.add("(prefers-reduced-motion: reduce)", () => {
  gsap.set(".reveal", { opacity: 1, y: 0 }); // final state, no movement
});
```

Test it: turn the OS setting on and reload. `audit-dom.mjs` also reports anything still looping.

## Scroll patterns

- **Reveal on enter:** ScrollTrigger with `once: true`, or `animation-timeline: view()` with a fallback. Fade plus 12 to 24px rise. Stagger 40 to 80ms. Not every section.
- **Pinned story:** ScrollTrigger `pin` with a scrubbed timeline only when the sequence is the product's story. Design enter, hold, transform and exit phases, chapter navigation, forward/backward behavior and refresh/resize handling. On small screens, re-author the composition: a shorter pin, static chapter frames, swipe/controls or ordinary reading. Reduced motion uses the static chapter storyboard. Full recipes are in `experiences/scroll-stories.md`.
- **Parallax:** a few pixels on one ordinary hero layer at most, off for reduced motion. Larger spatial movement belongs to an approved scene with a vestibular-safe alternative.
- **Smooth scroll (Lenis):** opt-in for an approved story, never required. Preserve native keyboard, anchors, touch and find-in-page, and use one shared update lifecycle.
- **Cleanup:** in React, create GSAP work in `useGSAP()` or `gsap.context()` and revert it on unmount. Refresh after layout-changing fonts/assets; inspect pin spacers and document height after responsive teardown.

## Entrances

For ordinary pages, use at most one entrance on load: a short fade and rise for the main content with a small stagger, 320 to 500ms total feel. Elements do not fly in from different directions. Hero entrance is the only place 500ms is allowed. An approved cinematic scene may use its chapter timeline instead, while navigation and ordinary controls remain immediate.

## Component recipes

Small, working patterns. Each respects reduced motion by checking `matchMedia("(prefers-reduced-motion: reduce)")` or by the CSS block above. Prefer these to inventing effects.

**Sliding selection marker (master-detail, tabs, nav).** One absolutely positioned element moves with `transform`; rows have equal height so it never resizes.

```css
.list { position: relative; display: grid; grid-auto-rows: 1fr; }
.marker { position: absolute; left: 0; top: 0; width: 2px; background: var(--accent);
          transition: transform 320ms var(--ease); }
```
```js
marker.style.height = tab.offsetHeight + "px";
marker.style.transform = `translateY(${tab.offsetTop}px)`;
```

**Panel change (fade and rise).** Web Animations API on the container, 320ms. Skip when reduced motion is on.

```js
if (!reduce.matches) panel.animate(
  [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }],
  { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
```

**Staggered list or chips.** 200ms fade, 40ms between items, `fill: "backwards"` so items do not flash before their delay.

```js
items.forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }],
  { duration: 200, delay: 60 + i * 40, easing: "ease-out", fill: "backwards" }));
```

**Expandable row (no height animation).** Animate `grid-template-rows` on a wrapper.

```css
.collapse { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 200ms var(--ease); }
.collapse[data-open="true"] { grid-template-rows: 1fr; }
.collapse > div { overflow: hidden; }
```

**Scroll reveal (once).** IntersectionObserver, never a scroll listener.

```js
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}), { threshold: 0.15 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
```
```css
.reveal { opacity: 0; transform: translateY(16px); transition: opacity 320ms var(--ease), transform 320ms var(--ease); }
.reveal.in { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { .reveal { opacity: 1; transform: none; transition: none; } }
```

**Number tween.** Count to the new value over 600ms with `requestAnimationFrame` and stop at the target. Format with `Intl.NumberFormat` every frame so the grouping stays right.

**Shared-element selection in React.** With Motion, give the marker a `layoutId` inside the list and it animates between rows: `{selected && <motion.span layoutId="marker" className="marker" />}`. With GSAP use Flip: `Flip.getState(el)`, move it, then `Flip.from(state, { duration: 0.32, ease: "power3.out" })`.

**Pick one dominant motion idea per ordinary section.** A section may have quiet hover feedback plus a marker, stagger or reveal, but not several competing entrances. An experience chapter may combine ambient, micro and narrative layers only when they serve the same story and runtime. See `experiences/micro-interactions.md`.

## Default rejects and contextual exceptions

Avoid generic looping pulse, ping, bounce, float, shimmer on headings, breathing glow, tilt-on-hover cards, cursor-follower blobs, typewriter headlines, particle wallpaper, confetti outside a real success moment, `transition-all`, uncontrolled bouncy overshoot and `hover:scale` on ordinary cards.

In Experience mode, an ambient system, local pointer-responsive object, spring or particle simulation may be appropriate when it expresses the product/world, has one owner, is input- and vestibular-safe, can be paused where persistent, meets the frame budget and has a static equivalent. Do not reintroduce the same effect as anonymous decoration under a different name.
