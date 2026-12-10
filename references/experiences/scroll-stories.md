# Scroll stories

Use native document scroll as an input to a narrative, not as an obstacle to overcome. Start with the semantic chapter flow, then enhance it with pinned or scrubbed visuals.

Contents: Composition · Timeline · GSAP lifecycle · Mobile · Smooth scroll · Native CSS · Failure cases · Checks

## Scene compositions

These extend `references/layouts.md`; they are not extra card layouts.

| Composition | Use | Mobile interpretation |
|---|---|---|
| Sticky visual + reading chapters | One object changes while ordinary text scrolls | Static visual per chapter or compact sticky visual |
| Pinned full-bleed scene | A controlled transformation needs several scroll beats | Shorter pin, chapter frames or swipe/controls |
| Continuous fixed canvas | One world persists behind the whole story | Reduced scene quality and recomposed cameras |
| Split scrub | Media transforms beside stable text | Media above each complete text block |
| Mask/morph sequence | Shape or imagery itself communicates transformation | Instant/opacity chapter changes |
| Horizontal media pan | Revealing one wide landscape or product | Native swipe gallery or vertical chapters |
| Frame-sequence scrub | Cinematic realism without free camera control | Smaller sequence or representative stills |

Do not pin a section just to make it feel important. A pin is justified when the visitor needs to remain in one visual context through several related states.

## Timeline structure

Build one timeline from chapter data. Give every chapter enter, hold, transform and exit ranges. Keep text in complete readable states.

```js
const story = [
  { id: "intro", at: 0, hold: 0.2 },
  { id: "mechanism", at: 0.25, hold: 0.35 },
  { id: "result", at: 0.7, hold: 0.2 }
];
```

For a pinned region, scroll distance should represent narrative work. A short transformation can use roughly one viewport; a text-heavy multi-beat chapter needs more. Do not multiply viewport height arbitrarily to make the site feel cinematic.

Use eased interpolation for visual states where helpful, but use linear scrub progress as the source. The visitor owns playback speed. Avoid momentum that continues changing essential content after scrolling stops.

## GSAP lifecycle example

This is an architectural skeleton, not a complete story. Keep chapter content visible by default and add hidden starting states only inside the no-preference context.

```js
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export function createStory(root) {
  const mm = gsap.matchMedia();

  mm.add({
    full: "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    simple: "(max-width: 767px), (prefers-reduced-motion: reduce)"
  }, context => {
    const { full } = context.conditions;
    const q = gsap.utils.selector(root);

    // Static readable baseline applies in both branches.
    gsap.set(q("[data-copy]"), { clearProps: "opacity,transform,visibility" });

    if (!full) {
      // Render chapter posters/static scene states here. No pin or scrub.
      return () => disposeStaticScene();
    }

    const ctx = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: () => `+=${root.dataset.scrollLength || window.innerHeight * 4}`,
          pin: q("[data-stage]"),
          scrub: true,
          invalidateOnRefresh: true,
          anticipatePin: 1
        }
      });

      timeline
        .addLabel("arrive", 0)
        .to(q("[data-object]"), { rotate: 18, scale: 1.08, duration: 0.25 }, 0)
        .addLabel("reveal", 0.25)
        .to(q("[data-object]"), { xPercent: 12, duration: 0.35 }, 0.25)
        .addLabel("resolve", 0.7)
        .to(q("[data-object]"), { rotate: 0, scale: 1, duration: 0.3 }, 0.7);

      // Separate complete copy states from continuous visual interpolation.
      q("[data-copy]").forEach((copy, index) => {
        ScrollTrigger.create({
          trigger: root,
          start: () => `${index * 33}% top`,
          end: () => `${(index + 1) * 33}% top`,
          onToggle: self => setChapterCopy(index, self.isActive)
        });
      });
    }, root);

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => ctx.revert();
  });

  return () => mm.revert();
}
```

Adapt threshold logic to real chapter ranges; the example is not a reason to use equal thirds. In React, instantiate from `useGSAP()` or an effect with the returned cleanup. Do not create triggers during render.

When using `saveStyles`, record only the elements whose inline styles are later reverted across media contexts. Inspect pin spacers and document height after `mm.revert()`.

## Mobile is a re-composition

Choose deliberately among:

- The same narrative with a shorter, less spatial pin
- Static chapter posters with ordinary vertical reading
- A native swipe gallery plus previous/next buttons
- A simplified sticky object with small state changes
- A lightweight image sequence replacing real-time 3D

Reframe the camera and text-safe area for portrait. Do not shrink the desktop world until the subject and type are tiny. Use `svh`/`dvh` deliberately; account for browser chrome, safe areas and orientation changes.

## Smooth scroll

Native scroll is the default. Lenis is optional for an approved pinned storytelling page, never required for immersion.

If used:

- Keep native keyboard, anchors, find-in-page and touch behavior working.
- Do not combine several smooth-scroll engines.
- Connect Lenis and ScrollTrigger through one update lifecycle and destroy both on teardown.
- Avoid excessive easing that separates input from content.
- Disable it for reduced motion and whenever it causes embedded scroll/focus problems.
- Test iOS and Android physically; desktop trackpad behavior is not enough.

## CSS scroll-driven animation

Prefer CSS for a self-contained visual effect when browser support and fallback are acceptable:

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .scene-image {
      animation: scene-drift linear both;
      animation-timeline: view();
      animation-range: entry 0% exit 100%;
    }
  }
}
@keyframes scene-drift {
  from { transform: translateY(12px); }
  to { transform: translateY(-12px); }
}
```

The baseline remains fully visible without `@supports`. CSS timelines do not replace a chapter controller for complex DOM/WebGL synchronization.

## Common failures

- Pin spacers left behind after unmount
- Different trigger positions after fonts/images load
- A fixed canvas intercepting links (`pointer-events` not scoped)
- Text focusable while visually hidden or covered
- Refresh midway producing a blank scene
- Backward scroll leaving stale copy or chapter state
- Several triggers writing the same property
- Mobile address-bar resize repeatedly rebuilding the scene
- React state updates on every progress tick
- Scroll restoration landing on the wrong pin distance

## Checks

Use `capture-story.mjs` and `audit-experience.mjs`, then manually inspect every chapter hold, forward/backward transition, mobile interpretation, keyboard path, reduced-motion storyboard and no-JavaScript/initial HTML reading order.
