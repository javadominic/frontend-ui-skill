# Experience narrative

Use this before choosing an animation library. An immersive site is a controlled sequence of understandable states, not a collection of fashionable effects. The ordinary UI rules still govern navigation, forms and reading text; this file governs the experience around them.

Contents: Experience mode · Two profiles · Blueprint · Story beats · Input model · Art direction · Redesigns · Tests

## When to use Experience mode

Use it when the requested result depends on at least one of these:

- A story unfolding across scroll chapters
- A persistent canvas, 3D world or camera
- A cinematic frame sequence or scene transition
- Pointer, drag, hold, tilt or sound as a meaningful input
- A signature interaction system beyond ordinary hover and reveal states

Do not use it just because the user says "modern" or "animated". A conventional marketing page with one good reveal is usually enough.

## Two profiles

| Concern | Interface profile | Immersive profile |
|---|---|---|
| Navigation, forms, buttons | Quiet surfaces, short functional transitions | Same |
| Reading text | Stable, high contrast, familiar reading order | Same; scene text settles completely |
| Colour and light | One chrome accent, neutral surfaces | Scene palette and lighting may evolve by chapter |
| Motion | Functional micro-interactions, few entrances | Ambient, micro and narrative systems with one language |
| Depth | Surface steps and hairlines | Materials, atmosphere, camera and shaders when meaningful |
| Moments | Usually one or two per page | Several beats may serve one signature transformation |
| Fallback | Static UI remains usable | Equivalent static chapters or simplified interactive story |

The immersive profile is not permission to put glow, glass, particles or oversized type on every control.

## Experience blueprint

Write this and get confirmation before a large build. Mark unavailable assets as gaps; never invent client proof.

```text
Product and audience:
Visitor outcome:
Experience goal:
Primary input: native scroll / drag / pointer / explicit controls / other
Narrative arc: beginning / change / resolution
Signature transformation:
Persistent world or separate scenes:
Motion character: calm / weighted / elastic / mechanical / organic / other
Scene art direction:
Interface art direction:
Mobile interpretation:
Reduced-motion interpretation:
Low-power/no-WebGL interpretation:
Pause, skip and exit path:
Conversion or next action:
Available models, images, video, audio and rights:
Target devices and connection:
Initial asset and frame budgets:
Restructuring allowed: yes / no
```

The mobile and reduced-motion versions are designed here, not patched in after the desktop scene works.

## Story beats

A beat changes what the visitor understands, not merely what moves. Use a small number of chapters with explicit ranges and readable holds.

| Beat | Progress | Visitor understands | Scene state | DOM state | Hold/exit |
|---|---:|---|---|---|---|
| Arrive | 0–0.15 | What this is and why it matters | Establish subject and space | Stable title and primary action | Title remains until first intent |
| Reveal | 0.15–0.45 | The important mechanism or conflict | Camera/material reveals it | One complete explanation at a time | Text fully readable through middle of beat |
| Transform | 0.45–0.75 | Why the product or idea is different | The signature transformation | Evidence or chapter controls | No essential sentence left half-transitioned |
| Resolve | 0.75–1 | What to do next | Settled final composition | Action and ordinary links | Release pin; native document continues |

Rules:

1. Give each beat an **enter, hold, transform and exit** phase. The hold is where reading happens.
2. Tie visual interpolation to scrubbed progress, but switch important text at deliberate thresholds or timelines so it never remains blurred or half-visible.
3. Budget scroll distance by cognitive effort. More text or a new interaction needs a longer hold, not a faster transition.
4. Keep one signature transformation. Supporting beats should prepare or resolve it.
5. Provide chapter navigation or previous/next controls when losing the pin would make the story hard to operate.
6. Test forward and backward. Reversed progress must reconstruct the same scene and DOM state.

## Input model

Choose one primary input and make the whole experience answer it consistently.

- **Native scroll:** best default for narrative. Preserve browser scrolling, anchors, find-in-page, keyboard, touch momentum and history restoration.
- **Pointer:** use for local exploration and feedback, never as the only way to reach content.
- **Drag/swipe:** add visible instruction, bounds, interruption behavior and button alternatives.
- **Press and hold:** provide a progress cue, cancellation and a keyboard-operable equivalent.
- **Scroll velocity:** may modulate secondary effects such as sound or deformation; it must not control access to content.
- **Device orientation:** opt-in, permission-aware and never required.

Do not hijack wheel or touch events to imitate native scrolling unless the user explicitly needs a game-like closed experience and accepts the usability cost. Keep an ordinary-document alternative.

## Scene art direction

Define the scene in material and cinematographic terms:

- Subject, scale, environment and camera
- Key/fill/environment light and how they change
- Material response and texture language
- Foreground, subject and background separation
- Text-safe areas at desktop and mobile aspect ratios
- Colour script by chapter, including final contrast checks
- What remains still so the moving subject has contrast

Use trends as references for qualities, not compositions to copy. "Weighted, responsive and tactile" is transferable; another site's exact shader, camera path and typography are not.

## Experiential redesigns

First preserve the existing facts, proof and conversion path. Then present two options when useful:

1. **Conservative:** keep information architecture and add a scene layer.
2. **Narrative:** combine or reorder sections into chapters, with explicit owner approval.

Do not silently remove pricing, contact, navigation, proof or product detail to make the experience cleaner. Provide an immediate route to them.

## Final narrative tests

- Can the visitor say what changed between the first and last chapter?
- Does every movement explain or express that change?
- Is every essential sentence fully readable at rest?
- Can the visitor leave, skip or act without completing the story?
- Does the story still make sense with canvas, motion and sound unavailable?
- Would removing the effect remove meaning, or only decoration? If only decoration, justify its cost or cut it.
