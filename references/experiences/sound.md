# Sound for interactive stories

Sound can make a world feel present, but it is always an optional enhancement. Never autoplay audible sound and never make sound the only carrier of information.

Contents: Decision · Consent · Architecture · Reactive sound · Accessibility · Performance · Checks

## Decide whether sound belongs

Use sound when ambience, material, space or feedback is central to the concept and the visitor can reasonably expect it. Do not add a click noise to every button to make a site feel premium.

Write the sound script alongside the story:

```text
Purpose:
Opt-in label and entry point:
Ambient layers by chapter:
Interaction cues:
Scroll/velocity-responsive parameters:
Visual equivalents:
Mute and pause behavior:
Mobile/background behavior:
Asset sizes and licenses:
```

## Consent and controls

- Sound is off initially. A visible "Enable sound" control starts or resumes the `AudioContext` from a user gesture.
- Keep a persistent mute/unmute control available throughout the experience.
- Reflect state in the accessible label and visible icon/text.
- Sound preference may be stored, but stored consent must not bypass browser autoplay rules or surprise the visitor on a later visit; defaulting to muted on return is safer.
- Reduced motion does not automatically mean muted, but reduced-motion mode must not introduce unexpected audio. Keep independent controls.
- When the document becomes hidden, pause or substantially quiet ambience unless the visitor explicitly treats the page as a media player.

## Architecture

Use one audio controller owned by the experience runtime:

```text
AudioContext and master gain
Chapter ambience gains
Interaction cue pool
Current mute and visibility state
Asset loading/decoding
Teardown and node disconnection
```

The same normalized chapter state used by the scene may drive crossfades. Do not create independent audio timelines that drift away from the visual story. Avoid creating a new audio element/context on every interaction.

Load audio only after opt-in where practical. Decode the minimum opening ambience first; stream longer media when appropriate. Record compression, looping behavior and licenses.

## Reactive sound

Scroll velocity or pointer speed may modulate volume, filter or pan subtly:

- Clamp inputs and smooth changes to avoid zipper noise.
- Keep narrative cues tied to discrete chapter thresholds, not every scroll tick.
- Avoid sudden full-volume transients and large stereo movements.
- Stop parameter updates when hidden/muted and after values settle.
- Provide visible equivalents for footsteps, warnings, success cues and spoken content.

For spoken narrative, supply captions/transcript and ordinary pause/seek controls. Do not use speech as the only way to understand a chapter.

## Accessibility and comfort

- The entire story and every action work while muted.
- Avoid unexpected audio on hover or focus.
- Do not require hearing to locate an object or complete a puzzle.
- Avoid aggressive high-frequency sounds, startling transients and rapid flashing synchronized with sound.
- Respect device silent mode and browser behavior without trying to bypass them.

## Performance and cleanup

Reuse buffers and nodes where appropriate, cap simultaneous cues, cancel pending fetches and stop/disconnect nodes on teardown. Close the `AudioContext` only when the controller owns it and it will not be reused.

Test muted startup, opt-in failure, rapid mute/unmute, route changes, background/restore, Bluetooth/headphone changes where practical and low-power behavior. Report any browser/device tests that could not be run.
