# Advanced experience patterns

Use advanced techniques only when they serve one defined product outcome. `examples/experiences/advanced-material-lab.html` combines them in a material configurator; it is not a checklist to apply to every page.

Contents: Shared state · Shaders and WebGPU · Physics · Velocity · Personalization · Spatial audio · View transitions · Verification

## One state, several enhancements

Name the ordinary interaction before adding a renderer. In the lab, the visitor chooses a material and rotates a lamp. Renderer, audio, storage, motion, and transition code all read that same configuration.

```text
Configuration: material / rotation / quality
Scene controller: renderer / camera / meshes / uniforms / disposal
Input controller: buttons / drag / keyboard / interruption
Preference controller: reduced motion / pause / low quality / static
Audio controller: explicit opt-in / mute / visibility / teardown
Persistence: local-only material and rotation / reset
```

No enhancement gets a second narrative state or independent scroll loop. If two systems could disagree, remove the optional one.

## Shader transitions and WebGPU

TSL node materials let one Three.js scene run through `WebGPURenderer` with a WebGL backend fallback. Feature-detect WebGPU, initialize asynchronously, and identify the active backend only after initialization. A failed enhancement reveals the same poster and controls.

Update uniforms rather than recompiling materials. On interruption, start from the current visual value rather than replaying an old transition. Reduced motion selects the settled material immediately. Time and velocity uniforms stop when paused or hidden.

WebGPU support in a browser is not evidence that the scene was visually checked there. Record the actual backend in the report and test device loss where the API exposes it.

## Spring and drag input

Use a bounded spring for a physical object, not to make ordinary panels bounce. Provide explicit rotate/previous/next buttons and keep vertical touch scrolling native. Pointer capture belongs to the local drag surface; handle `pointercancel` and rapid direction changes.

Clamp rotation, damp velocity to rest, and stop rendering at rest. Keyboard activation uses the same target state. Reduced motion removes inertial travel while retaining the configuration action.

## Scroll velocity

Velocity may affect a secondary shader, sound, or media parameter. Clamp it, damp it to zero, and never deform reading text or delay access to a chapter. It must not become a second progress source.

## Personalization and privacy

Save the smallest useful configuration, not behavioral history. The lab stores only material and rotation in local storage.

- Explain what is stored and where.
- Validate parsed values and tolerate unavailable storage.
- Provide a visible reset that removes the saved state.
- Do not require an account, fingerprint a device, or transmit preferences for a local demonstration.
- Preserve the visitor’s configuration across reduced-motion and renderer changes.

## Opt-in spatial audio

Sound starts only after an explicit gesture. Use one owned `AudioContext`, master gain, oscillator/source pool, and pan/gain stage. The lab synthesizes a quiet ambient pair, so it needs no audio download.

Keep a persistent mute, visible equivalents for every audio cue, and no unexpected sound on return visits. Suspend when hidden and stop/disconnect sources during teardown. Spatial pan follows the shared object rotation; it does not carry independent information.

Automated tests can verify consent and state, not whether the mix is comfortable. Listen with speakers and headphones before client use.

## View Transitions

A View Transition may connect two configuration states when supported. Apply the state change inside the callback, keep the operation instant without the API, and never delay navigation for a cinematic exit. Skip spatial transitions under reduced motion.

Repeated input must supersede the previous visual transition. Focus stays on the activated material control; scroll alone never moves focus.

## Verification

Test the ordinary outcome first, then each enhancement independently and in combination:

1. Select and rotate using keyboard, pointer, and touch.
2. Interrupt a drag and change materials mid-transition.
3. Reload to restore configuration; reset to clear it.
4. Enable/mute sound and hide/restore the document.
5. Pause ambient work and verify frame callbacks stop.
6. Exercise reduced motion before load and during a session.
7. Force renderer/context failure and confirm poster plus controls remain.
8. Record the actual WebGPU/WebGL backend and unrun WebGPU checks.
9. Repeat mount/unmount and inspect resource balances.
10. Measure the initial shell separately from the lazy renderer and audio cost.
