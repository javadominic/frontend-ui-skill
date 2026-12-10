# Component, template and inspiration resources

Use external libraries to accelerate a defined experience, not to avoid having a direction. A prompt, component or template is raw material. It does not bypass licensing, content integrity, architecture, accessibility or performance checks.

Catalog reviewed on 2026-12-10. Catalog features, pricing and licenses change; verify the exact item and its current terms before use.

Contents: Catalog · Selection · Adaptation · License and provenance · Quality gates · Anti-collage rule

## Curated catalog

| Resource | Best use | What it provides | Caution |
|---|---|---|---|
| [SceneAI](https://sceneai.art) | Exploring art direction and generating an initial section concept | AI prompts for sections, animated landing pages, backgrounds and gradients | A prompt is not tested implementation. Access and license terms apply; regenerate then audit the result rather than assuming responsiveness or accessibility. |
| [21st.dev](https://21st.dev) | React/Tailwind/shadcn sections, templates and agent-assisted installation | Community source, live previews and registry/CLI installation | Authors and access tiers vary. Inspect the exact component license, dependencies and source; a registry install is a code change, not a trusted black box. |
| [Uiverse](https://uiverse.io) | Small CSS/Tailwind/HTML/React controls and interaction ideas | Community UI elements with copyable source | The site states MIT for UI elements, but retain notices and check third-party assets. Many submissions are visual demos that need semantics, reduced motion and token cleanup. |
| [React Bits](https://reactbits.dev) | Animated React components, micro-interactions, text, backgrounds and creative effects | JavaScript/TypeScript source with CSS/Tailwind options and CLI installation | Install only the required component. Check current repository/component terms, runtime dependencies, canvas behavior and cleanup. Do not stack backgrounds and text effects by default. |
| [SMARTDUKE Studio](https://smartduke.studio) | Complete Next.js/GSAP/Three.js/Canvas motion references and scroll-video starting points | Live demos, free prompts for opening sections and paid exact-code templates | Free prompt and paid source are different deliverables. Confirm project/seat rights, third-party asset terms and included support. Replace hosted demo assets and verify the whole production build. |
| [Footer Design](https://www.footer.design) | Footer information architecture, typography and composition references | Curated screenshots and links to live websites | This is inspiration, not a source-code license. Extract structural lessons; do not copy brand assets or reproduce a site's identity. |
| [Navbar Gallery](https://www.navbar.gallery) | Desktop/mobile navigation patterns, mega menus, dropdowns and full-screen menus | Captures from live websites grouped by type and style | A screenshot does not show focus order, menu semantics or scroll behavior. Build an accessible implementation and test both input and viewport states. |

These links are options, not endorsements or a requirement to browse. If the user supplies another reference, apply the same review.

## Select after planning

Finish the direction and experience blueprint first. Then write a sourcing brief:

```text
Need: component / complete section / motion technique / navigation reference
Must keep: brand, content, stack, runtime architecture and budgets
Useful qualities in the reference:
What must not be copied:
License/access constraints:
Target fallback and device tier:
```

Use at most:

- One primary structural or scene template
- One supporting micro-interaction reference
- Navigation/footer galleries for pattern comparison, not additional visual themes

Do not combine a hero from one template, a cursor from another, a shader from a third and navigation from a fourth. That produces a collage even when each source is good.

## Adaptation workflow

1. **Record the exact source.** URL, author, item/version, access date, license and whether code, prompt or screenshot.
2. **Inspect before importing.** Test the live item at mobile and desktop widths, keyboard, reduced motion and network/CPU throttling where possible. Note what cannot be inspected.
3. **Choose code or principle.** Use source when it is compatible and well structured. Otherwise rebuild the underlying composition or mechanism without copying protected expression or assets.
4. **Review the diff.** Understand installed files, registry commands, dependencies and configuration before accepting them. Never run an unknown remote install script blindly.
5. **Preserve the runtime.** Adapt the component to the existing experience controller. Do not import a second scroll owner, smooth-scroll engine or frame loop.
6. **Replace the system.** Use project tokens, fonts, icons, content and assets. Remove demo claims, clients, metrics, stock identities and unrelated sections.
7. **Complete the states.** Add semantic HTML, focus/touch parity, interruption, reduced motion, loading failure, no-WebGL fallback, pause and cleanup as applicable.
8. **Measure.** Run source/DOM audits plus the experience, motion, WebGL and performance scripts that apply. Compare against the project budget, not the demo's marketing claims.
9. **Report provenance.** Name what was used, what changed and any attribution/notices retained.

## License and asset rules

- Check the exact item, author and purchase terms; a catalog homepage does not prove every dependency or asset has the same license.
- Keep required copyright, MIT or other notices in source/distribution.
- Confirm client commercial usage, project/seat limits and whether source redistribution is allowed.
- Check fonts, models, photographs, video, audio, shaders and icon packs separately.
- Do not hotlink production assets unless the terms and reliability explicitly allow it. Self-host licensed assets with optimization and documented provenance.
- Paid access does not remove accessibility or performance work, and open source does not remove attribution requirements.
- If terms cannot be verified, treat the item as inspiration only or ask the owner before using it.

## Quality gates for imported code

A copied component is not done until it passes the same gates as new code:

```text
[ ] Exact license and asset provenance recorded
[ ] Dependencies and installed diff reviewed
[ ] Existing tokens and content applied
[ ] No second experience/scroll/render controller
[ ] 375px composition intentionally adapted
[ ] Keyboard and touch behavior complete
[ ] Reduced-motion interpretation complete
[ ] Persistent motion can be paused
[ ] WebGL/asset failure leaves usable HTML and a poster
[ ] Observers, timelines, frames and GPU resources cleaned up
[ ] Static and rendered scans reviewed
[ ] Temporal story captures inspected forward and backward
[ ] Asset/frame/long-task measurements recorded
```

If a template cannot fit these constraints without a rewrite larger than building the section, reject it and use the reference only as inspiration.
