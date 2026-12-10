# Media and frame sequences

Cinematic does not require real-time 3D. A pre-rendered sequence can provide controlled lighting and materials at lower runtime complexity, often with a better mobile path. Choose it when free camera control and object manipulation are unnecessary.

Contents: Choice · Production · Delivery · Playback · Video · Fallback · Checks

## Choose the format

| Need | Format |
|---|---|
| Exact cinematic look, scroll-controlled playback | Image/frame sequence on canvas |
| Ambient shot with ordinary playback controls | Compressed video |
| Product must respond freely to drag/camera | Real-time 3D |
| Simple transformation with few states | Layered images/SVG and CSS/GSAP |
| Long narrative with sound | Streaming video with captions and controls |

Do not build a 500-frame full-resolution sequence for an effect that needs three composed illustrations.

## Production plan

```text
Aspect ratios and crops: desktop / portrait
Frame count and source frame rate:
Scroll distance and narrative holds:
Key chapter frame indices:
Poster and reduced-motion frame indices:
AVIF/WebP delivery format:
Maximum decoded frames retained:
Initial preload count:
Next-chapter prefetch strategy:
Source files and asset rights:
```

Render key holds as exact frames. Keep important text in HTML, not baked into images. Generate separate portrait compositions rather than cropping away the subject.

A sequence's network size is only one cost. Decoded RGBA memory is approximately `width × height × 4` bytes per frame, before browser overhead. One hundred 1920×1080 frames can represent roughly 800 MB decoded; do not retain them all. Use a bounded cache and lower-resolution mobile assets.

## Delivery

- Use AVIF or WebP after comparing quality and decode cost; individual images avoid a giant sprite's wasted pixels.
- Use predictable URLs and numeric frame indices.
- Load the poster and a small set of opening frames first.
- Prefetch around the current progress and the next intended chapter, not the entire sequence.
- Bound the decoded-image cache and release object URLs/references when appropriate.
- Use `createImageBitmap` where supported and beneficial, with an `Image` fallback; close bitmaps evicted from the cache.
- Include width/aspect ratio so canvas/layout never shifts.

## Scroll playback

The experience controller maps progress to a frame index; the renderer draws at most once per animation frame. Decode asynchronously and display the nearest loaded frame without blocking native scroll.

```js
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const frameForProgress = (progress, count) =>
  clamp(Math.round(progress * (count - 1)), 0, count - 1);
```

Rules:

- Do not set React state on every frame change.
- Do not draw every scroll event; coalesce through the render scheduler.
- Reverse direction uses exactly the same mapping.
- If a desired frame is not decoded, keep the nearest frame and avoid flashing blank canvas.
- Pause prefetch/decoding when hidden and abort stale loads on teardown.
- Reduced motion shows selected chapter stills, not a rapid playback of the sequence.

## Video scrubbing caution

Setting `video.currentTime` on scroll is inconsistent across codecs, browsers and mobile power modes and can stutter or seek slowly. If video is appropriate:

- Use a short, optimized, keyframe-dense asset and test target devices physically.
- Mute, inline (`playsinline`) and preload only what is needed.
- Do not autoplay with sound.
- Keep HTML content and controls independent of successful playback.
- Prefer real playback controls for narrative media people watch rather than scrub.
- Fall back to key stills when seeking or decoding fails.

Do not claim a frame sequence is always faster than video or 3D; compare delivered bytes, decoded memory, decode time and frame pacing on the actual target devices.

## Fallback and accessibility

- The poster and every important chapter have an HTML equivalent.
- Reduced-motion users get key stills selected by ordinary chapter scroll or explicit next/previous controls.
- No-WebGL is irrelevant for Canvas 2D, but JavaScript/canvas/image failure still leaves the poster and content.
- Alt text belongs on meaningful fallback images; a decorative canvas mirroring HTML is hidden from assistive technology.
- Provide pause if media auto-plays persistently and never flash rapidly between frames.

## Checks

Test cold load, fast forward/backward scroll, slow network, blocked mid-sequence images, portrait crops, cache eviction, tab hiding and route teardown. Inspect network transfer, decode stalls and memory—not only visual smoothness on a warm desktop cache.
