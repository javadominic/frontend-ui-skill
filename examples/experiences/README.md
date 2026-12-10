# Experience reference builds

These are small architectural references, not award-site templates to reskin. Product names and demonstrations are fictional and make no client claims.

| File | Demonstrates | External code |
|---|---|---|
| `cinematic-product-story.html` | GSAP pinned DOM/SVG story, chapter holds, skip/navigation, static mobile and reduced-motion interpretations | GSAP + ScrollTrigger from jsDelivr |
| `scroll-driven-3d-product.html` | Native CSS sticky layout, GSAP progress owner, dynamic Three.js enhancement, procedural model, camera keyframes, demand rendering, DPR cap and failure fallback | Three.js, GSAP + ScrollTrigger from jsDelivr |
| `continuous-immersive-world.html` | Persistent canvas, one progress source, chapter state, ambient pause, adaptive DPR, reduced-motion chapter frames and teardown | GSAP + ScrollTrigger from jsDelivr |
| `micro-interactions.html` | Bounded pointer response, focus parity, interruptible drag/buttons and reduced-motion behavior | None |

Serve the directory rather than opening module-based examples directly:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/examples/experiences/`. Network access is required for the libraries marked above. The semantic HTML and static visual baselines remain when those libraries fail, but a file opened through `file://` has different module/security behavior and is not the supported test path.

The examples intentionally use procedural visuals so the repository does not hide large model, texture, video or audio dependencies. For production asset compression and delivery, follow `references/experiences/3d-scenes.md` and `media-and-frame-sequences.md`.

They are references for lifecycle and accessibility, not proof of frame rate on your device. Run the experience scripts and test real target devices before reusing the architecture in client work.
