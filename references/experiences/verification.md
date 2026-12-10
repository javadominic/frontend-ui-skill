# Verify experiences with temporal evidence

Static full-page screenshots cannot verify a scroll story. Capture the experience at meaningful times, in both directions, under failure and preference conditions. Scripts provide evidence; they cannot judge cinematic quality or guarantee arbitrary render-loop behavior.

Contents: Matrix · Checkpoints · Commands · Performance · Manual review · Report

## Verification matrix

Run the rows that apply. A dash is not permission to skip a failure path that exists in the implementation.

| Dimension | Required coverage |
|---|---|
| Width | 375, 768, 1440; add 1024 and orientation changes when scene composition changes |
| Narrative | Initial, every chapter midpoint, every transition boundary, final settled state |
| Direction | Forward and backward; reversed states must match |
| Input | Wheel/trackpad, touch, keyboard, explicit chapter controls |
| Loading | Cold load, slow connection, blocked optional asset, refresh mid-story |
| Preferences | Reduced motion before load and changed during the session |
| Capability | WebGL available, unavailable and context lost where relevant |
| Lifecycle | Off-screen pause, hidden tab, route unmount/remount |
| Accessibility | Skip, pause, focus, reading order, scene contrast, audio muted initially |
| Performance | Asset weight, long tasks, frame-time evidence on a named throttled/device profile |

## Choose checkpoints

Do not use only global percentages when chapters have unequal lengths. Prefer chapter midpoint selectors or known progress markers. A minimal global set is:

```text
0, 10, 25, 40, 50, 60, 75, 90, 100 (percentages)
```

At each checkpoint inspect:

- The correct chapter and active control
- Fully readable text at its intended hold point
- Camera/scene composition and clipping
- HTML/canvas synchronization
- Pin start/end and release into ordinary content
- Focus visibility and covered controls
- Horizontal overflow and unexpected document-height jumps

Then reverse direction and compare equivalent frames. Also resize at a middle checkpoint and refresh there; do not always return to the top before testing.

## Commands

Install Playwright in the target project when it is not already available:

```bash
npm i -D playwright
npx playwright install chromium
```

Run the conventional audit first, then the experience checks:

```bash
node scripts/audit-dom.mjs http://localhost:3000 --out ./audit/dom
node scripts/capture-story.mjs http://localhost:3000 --out ./audit/story --checkpoints 0,25,50,75,100
node scripts/capture-story.mjs http://localhost:3000 --out ./audit/story-reduced --reduced-motion
node scripts/audit-experience.mjs http://localhost:3000 --out ./audit/experience --json
node scripts/audit-motion.mjs http://localhost:3000 --json
node scripts/audit-webgl.mjs http://localhost:3000 --json
node scripts/audit-webgl.mjs http://localhost:3000 --disable-webgl --json
node scripts/audit-webgl.mjs http://localhost:3000 --simulate-context-loss --json
node scripts/audit-performance.mjs http://localhost:3000 --json
```

Use `node <script> --help` for supported options. A script's "pass" means only that its measured heuristics found no issue.

## Performance evidence

Record the conditions with every measurement:

```text
Device or browser:
CPU/network throttling:
Quality tier and DPR:
Warm or cold cache:
Initial JS/CSS/poster bytes:
Model and texture bytes by chapter:
Long tasks during initialization and interaction:
Frame-time distribution during a representative scroll:
LCP, CLS and INP when measurable:
```

Average FPS hides visible stalls. Inspect p95/p99 frame times and long frames. A desktop average of 60 fps does not prove a mid-range Android result. Test a real device when the experience is a major deliverable; otherwise state that device testing was not done.

Use browser performance tools for GPU memory, draw calls, shader compilation and WebGL resource growth. The generic scripts do not replace engine-specific inspectors or Lighthouse/CrUX.

## Manual temporal review

Watch a recording or frame strip for:

- Sudden acceleration or dead scroll distance
- Text moving while the visitor is expected to read it
- Multiple unrelated effects competing for attention
- Camera clipping, near-plane intersections and cropped mobile subjects
- Awkward interruption when the visitor reverses or activates a control mid-transition
- Loader-to-scene and scene-to-next-section discontinuities
- Whether pause actually stops visual and audio work

Run the existing template and costume tests on the interface, then ask one experience question: **Can the visitor describe the transformation and why it belongs to this product?**

## Report format

```text
Experience checks run:
Widths, chapters and directions:
Input and keyboard result:
Reduced-motion result:
No-WebGL/asset-failure result:
Refresh/resize/history result:
Performance conditions and measurements:
Known script/heuristic limits:
Unrun checks and why:
Owner decisions still needed:
```
