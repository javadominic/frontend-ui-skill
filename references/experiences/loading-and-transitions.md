# Loading and experience transitions

A loading screen is part of the experience, not a gate that hides a broken first load. Show useful HTML quickly, load the minimum enhancement, and make every exit interruptible.

Contents: Loading sequence · Progress · Poster continuity · Scene transitions · Route transitions · Failure · Checks

## Loading sequence

Use this order:

1. Server-rendered/prerendered title, narrative, navigation and main action
2. Critical CSS and a correctly sized opening poster
3. Optional lightweight entrance for HTML
4. Renderer and first-chapter assets
5. Scene reveal only when its first composed frame is ready
6. Next-chapter prefetch and optional enhancements

The visitor should be able to read or leave while enhancement loads. Avoid mandatory "Enter experience" gates unless sound, fullscreen or an explicitly closed interactive world makes the choice meaningful.

## Honest progress

Use a percentage only when total and completed work are known and meaningful. Multiple loaders can make aggregate progress nonlinear; do not animate a fake counter to 99%.

Indeterminate loading uses a plain status such as "Preparing the interactive scene". Keep the status in HTML and use `role="status"`/`aria-live="polite"` sparingly; do not announce every percentage change.

Always provide a timeout/failure path that reveals the static story. Do not trap visitors behind a loader when a model, decoder, shader or audio request fails.

## Poster-to-scene continuity

Match the poster and initial renderer state:

- Same subject, crop, focal view, palette and lighting
- Same aspect-ratio box to prevent CLS
- Poster remains beneath canvas until the first successful render
- Short opacity crossfade only after readiness; no large blur on a full screen
- Reduced-motion and no-WebGL users simply retain the poster
- On context loss, restore the relevant chapter poster without losing scroll position

Do not fade the entire page to black between every chapter. Continuity is usually more cinematic than repeated spectacle.

## Scene transitions

Define transitions as part of the story beat sheet:

```text
From/to chapter:
Visitor trigger:
Persistent objects:
Camera/material/lighting changes:
DOM copy states:
Duration or progress range:
Interruption/reverse behavior:
Focus behavior:
Reduced-motion cut:
Asset readiness requirement:
```

Preload assets before the transition when intent is clear. If they are not ready, hold the current complete scene rather than showing an empty intermediate state.

A continuous world uses shared scene state. Separate scenes need explicit load, activation, deactivation and disposal boundaries; avoid keeping every WebGL context alive.

## Route transitions

View Transitions or Motion can preserve navigation context when supported. The route must remain usable without them.

- Keep header/navigation stable when possible.
- Transition a shared product image or scene element only when ownership is clear.
- Do not delay navigation for a long exit animation.
- Cancel stale exits on rapid navigation.
- Restore focus to the appropriate new-page heading only after explicit route navigation, not on scroll changes.
- Respect reduced motion with instant or opacity-only changes.
- Clean up old ScrollTriggers, canvases and audio before initializing the next route.

## Failure states

Design these alongside the loading state:

| Failure | Required result |
|---|---|
| Renderer unsupported | Poster and complete HTML story |
| Model/texture timeout | Current poster or simple fallback, retry optional |
| Shader initialization fails | Static visual, no repeated crash loop |
| Next chapter unavailable | Current chapter remains, action/skip still works |
| Context lost | Pause, reveal poster, preserve chapter and controls |
| Route aborted | Old or new route left in a complete usable state |

## Checks

Throttle network and CPU; block each major asset type; refresh mid-story; navigate away during loading and transitions; repeat route entry to detect duplicate loaders/listeners. Capture first usable HTML, poster, first interactive frame and failure state, not only the finished scene.
