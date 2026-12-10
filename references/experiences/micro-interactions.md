# Micro-interaction systems

Micro-interactions make an interface feel responsive and give it a physical character. They are not a pile of hover tricks. Define one language across pointer, touch, keyboard and state changes.

Contents: Motion layers · Interaction contract · Vocabulary · Recipes · Interruption · Accessibility · Checks

## Motion layers

Budget these separately:

| Layer | Purpose | Examples |
|---|---|---|
| Ambient | Keep a meaningful world alive | Environmental drift, simulation, character idle |
| Micro | Acknowledge intent and state | Press, magnetic response, preview, toggle, drag |
| Entrance | Establish a new view | Hero composition, chapter title, route transition |
| Narrative | Change the scene or explanation | Camera move, morph, frame sequence, lighting change |

A hover response does not consume the same budget as a major visual moment. Several micro-interactions are acceptable when they share timing and physics. Several unrelated entrances are not.

## Interaction contract

Define every rich interaction before implementation:

```text
Trigger and visitor intent:
Feedback and why it helps:
Inputs: pointer / touch / keyboard / scroll / other
Rest, anticipation, active, resolved and cancelled states:
Duration, easing or spring:
Interrupt and reverse behavior:
Touch equivalent:
Keyboard/focus equivalent:
Reduced-motion behavior:
Pause behavior if persistent:
Performance and rendering cost:
```

Functional actions use native buttons, links and inputs. Delight must never become the only indication that something is clickable.

## Build a vocabulary

Choose a small set based on brand character:

- **Exact:** short ease-out, little travel, immediate selection feedback
- **Weighted:** damped follow, visible inertia, slow settle on large media only
- **Elastic:** restrained spring on controls that represent physical objects
- **Organic:** low-amplitude ambient deformation and natural drift in the scene
- **Mechanical:** stepped or linear motion, precise stops and constrained ranges

Do not mix bouncy buttons, rigid panels and floaty cards without a reason. UI chrome usually retains the shared interface ease; a separate spring belongs to the scene or a documented component family.

Example tokens:

```css
:root {
  --ease-ui: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-scene: cubic-bezier(0.65, 0, 0.35, 1);
  --dur-micro: 120ms;
  --dur-state: 240ms;
  --spring-stiffness: 180;
  --spring-damping: 24;
}
```

Spring values need interruption testing, not just a pleasant first demo. Avoid persistent overshoot in reading layouts and dense app UI.

## Useful patterns

### Pointer-responsive control

Use local, bounded movement on an expressive primary action, not every card. The actual hit target stays stable and at least 44px on touch.

- Pointer fine only; disable for coarse pointers and reduced motion.
- Use Pointer Events and pointer capture only when dragging.
- Update transforms through one rAF, not React state per pointer event.
- Reset gently on leave/cancel and immediately enough not to feel stuck.
- Focus gets an equivalent visible state, not a fake pointer.

### Media preview on hover/focus

- Show the same preview on keyboard focus.
- Keep essential project names and links visible without the preview.
- Do not let the preview cover the focused control or intercept pointer events.
- Preload only the likely preview; cancel stale requests on rapid list movement.
- On touch, use an explicit tap or a persistent inline thumbnail.

### Drag, swipe and hold

- Provide previous/next or rotate buttons.
- Use local `touch-action`, pointer capture and `pointercancel` handling.
- Clamp or meaningfully bounce bounds, then settle.
- Holding shows determinate progress only when real; releasing cancels cleanly.
- Keyboard activation uses the same state machine and does not require key repeat.

### Velocity response

Scroll velocity may subtly affect a shader, sound mix or secondary image treatment. Do not deform reading text or delay access to content. Clamp velocity, damp to rest and stop all work at rest.

### Cursor communication

A custom cursor may label a local action such as "Drag" or "View" when it adds information. Never replace the system cursor globally, hide the native pointer without an alternative, or add a decorative follower blob. Disable for coarse pointers and preserve focus behavior.

### Page and scene transitions

Maintain object/continuity where it helps orientation: shared media, stable navigation, or a short mask tied to the route. Navigation must not wait for a long cinematic exit. Handle rapid repeated navigation and restore focus appropriately.

## Interruptible state example

```js
function createPressMachine(button, { onCommit }) {
  let frame = 0;
  let start = 0;
  let active = false;
  const duration = 650;

  function cancel() {
    active = false;
    cancelAnimationFrame(frame);
    button.style.setProperty("--hold", 0);
    button.removeAttribute("aria-busy");
  }

  function tick(now) {
    if (!active) return;
    const progress = Math.min(1, (now - start) / duration);
    button.style.setProperty("--hold", progress);
    if (progress < 1) frame = requestAnimationFrame(tick);
    else { active = false; button.removeAttribute("aria-busy"); onCommit(); }
  }

  button.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    active = true;
    start = performance.now();
    button.setAttribute("aria-busy", "true");
    frame = requestAnimationFrame(tick);
  });
  button.addEventListener("pointerup", cancel);
  button.addEventListener("pointercancel", cancel);
  button.addEventListener("keydown", event => {
    if ((event.key === " " || event.key === "Enter") && !event.repeat) {
      event.preventDefault();
      active = true;
      start = performance.now();
      button.setAttribute("aria-busy", "true");
      frame = requestAnimationFrame(tick);
    }
  });
  button.addEventListener("keyup", event => {
    if (event.key === " " || event.key === "Enter") cancel();
  });
  return cancel;
}
```

For a reduced-motion version, replace the timed hold with an explicit confirmation button or instant commit if the action is safe. Do not make destructive actions depend only on a custom hold pattern.

## Checks

Rapidly enter/leave, double activate, reverse drag, cancel pointer, switch tabs mid-animation and navigate during exit. Verify no stale preview, stuck transform, duplicate commit or focus loss. Test touch and keyboard independently, then reduced motion and low-quality mode.
