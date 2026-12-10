# Accessible experiences

The ordinary WCAG 2.2 AA floor still applies. Immersive work adds risk because canvas, pins, gestures and time can replace familiar document behavior. Design equivalent outcomes, not merely a switch that hides animation.

Contents: Semantic equivalent · Controls · Reduced motion · Persistent motion · Input parity · Focus · Scene contrast · Audio and flashing · Verification

## Semantic equivalent

- Keep headings, prose, prices, proof, links and controls in HTML outside the canvas.
- The canvas may visualize the current HTML chapter; it must not be the only place that content exists.
- Decorative canvas: `aria-hidden="true"`. If the canvas itself is an interactive control, give it an accessible name and equivalent DOM controls instead of trying to expose a scene graph as hundreds of nodes.
- Server-render or prerender the narrative and important product content when discoverability matters.
- A poster or labelled illustration remains when WebGL, JavaScript enhancement or an asset fails.
- DOM reading order follows the narrative even when CSS places text over different parts of a scene.

## Story controls

Provide the controls appropriate to the format:

- Skip to main content and, for a long pinned sequence, skip the experience
- Previous/next chapter or direct chapter navigation when discrete operation helps
- A visible way to reach pricing, contact or the main action without completing the story
- Pause/play for persistent ambient motion
- Mute/unmute with sound off by default

Native scroll remains the default input. Do not suppress Space, Page Down, arrow keys, touch momentum, browser find or scrollbars without an equivalent ordinary-document mode.

## Reduced motion is a storyboard

Do not rely on a global `0.01ms` animation reset. Define the reduced experience per chapter:

| Full experience | Reduced-motion interpretation |
|---|---|
| Scrubbed camera flight | Static composed frame for each chapter |
| Continuous object rotation | Fixed three-quarter view |
| Parallax layers | Static layered illustration |
| Mask/wipe transformation | Instant final state or short opacity change |
| Ambient environment | Paused frame with pause control removed or hidden |
| Auto-advancing scene | User-operated previous/next chapters |

Set the final readable DOM state explicitly. Render a static scene frame if useful, then stop the loop. Never leave content at `opacity: 0`, behind a mask, outside the viewport or in an intermediate camera position.

Listen for preference changes during the session, not only on initial load. Rebuild the experience without losing the visitor's semantic chapter.

## Persistent motion

`prefers-reduced-motion` does not replace pause/stop/hide for everyone else. Any auto-starting movement alongside content that lasts more than five seconds needs a keyboard-operable control. Keep its accessible name accurate: a button whose label changes between "Pause motion" and "Play motion" does not also need `aria-pressed`.

Stop rendering when the document is hidden. Off-screen section canvases should not keep updating. Avoid motion that follows the pointer across the entire viewport; it can make reading and pointer use difficult.

## Input parity

For every pointer or gesture feature, document the alternative:

| Interaction | Required alternative |
|---|---|
| Hover preview | Focus preview and persistent accessible name/content |
| Drag rotation | Previous/next or rotate buttons; optional swipe |
| Press and hold | Keyboard-operable button with the same progress and cancellation |
| Pointer parallax | No functional equivalent; all information remains without it |
| Scroll-scrubbed chapter | Native keyboard scrolling and optional chapter buttons |
| Device tilt | Explicit on-screen controls; never required |
| Sound cue | Visible text/state equivalent |

Use Pointer Events rather than separate mouse-only logic. Set `touch-action` only on the local control that needs it, never on the whole page. Capture pointers for drags, handle `pointercancel`, and clamp values.

## Focus and hidden scenes

- Scroll progress must not unexpectedly move keyboard focus.
- Focus indicators remain visible over every scene state; use a solid or dual-colour ring if the background changes.
- Controls covered by canvas or visual overlays must not be clickable or focusable in that state.
- If off-screen chapters contain duplicate controls, make only the relevant copies focusable. Do not use `inert` to hide essential narrative from assistive technology merely to simplify pinning.
- Chapter navigation may set focus to a chapter heading only after explicit activation, using `tabindex="-1"`; ordinary scroll must not do so.
- Test at 200% and 400% zoom. A fixed canvas and pinned text must not obscure or trap content.

## Contrast over moving scenes

A scrim measured in the initial frame may fail later. Test text contrast at the darkest and lightest scene checkpoints, including video and WebGL frames. Prefer a stable opaque/semi-opaque reading surface whose measured worst-case contrast passes. Do not trust automated contrast checks over images or canvas.

Keep body text out of heavily moving regions. Text should settle fully before it is expected to be read.

## Audio and flashing

- No autoplay with sound. Audio starts only after explicit activation and has a persistent mute control.
- Pause audio when hidden unless the visitor explicitly treats it as a media player.
- Never communicate state only through sound.
- Avoid more than three flashes in any one-second period. This applies with motion preferences set to no-preference too.
- Avoid rapid full-screen light/dark transitions, high-contrast strobing and uncontrolled shader flicker.

## Manual verification

1. Complete the story using keyboard alone.
2. Complete it with reduced motion enabled before load and toggled during load.
3. Confirm no content or functionality depends on hover, drag, sound or canvas.
4. Use a screen reader to inspect headings, chapter controls, actions and fallback content.
5. Pause persistent motion and confirm rendering actually stops.
6. Disable WebGL and block one model/texture request; the narrative and action remain available.
7. Test zoom, mobile orientation, high contrast/forced colours where applicable, and scene-checkpoint contrast.
