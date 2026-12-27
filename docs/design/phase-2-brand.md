# Phase 2 — Branvidia brand alignment

The user requested close visual alignment with the official website and exact official assets, without duplicating the site. The temporary project-created wordmark has been replaced with the unmodified official wordmark.

## Verified public sources

- Current official homepage: <https://www.branvidia.com/>, retrieved directly during Phase 2 into `/tmp/branvidia-brand-verified.html`. This avoids the web crawler's stale earlier homepage.
- Official wordmark: <https://www.branvidia.com/branvidia-wordmark.png>. Both the prior research HTML and the newly retrieved homepage reference this exact image in their navigation. The homepage specifies native dimensions **921 × 155**.
- Public font stylesheet: <https://www.branvidia.com/_next/static/immutable/chunks/2khs-ty41sqzh.css>, retrieved directly. It declares **Plus Jakarta Sans** for display typography. The implementation now bundles **Plus Jakarta Sans** locally for headings, with **Manrope** for body text. This follows the verified display-font choice without copying the site’s layout.
- Previous user-provided reverse-engineering artifact independently records the site's violet accent **#4f18b4**. It is consistent with the official wordmark's violet wave.

The official asset is stored at `public/brand/branvidia-wordmark.png`. `public/brand/manifest.json` records its source, native dimensions, ownership and SHA-256. No image manipulation, logo reconstruction or AI generation was used. It remains Branvidia's company asset, used at the user's explicit request, not a project-owned or sublicensed logo.

## Design decisions

- Preserve the exact black wordmark and violet wave. Display at 170px wide on desktop, 143px on mobile and 126px on the narrowest screens, with automatic height and original proportions.
- Keep the link's 44px interaction height independent of the logo artwork, with an accessible home-link name and reserved image dimensions.
- Retain a clean white/light-neutral surface, dark readable copy and the official violet for primary interaction. Restrained rounded controls and generous whitespace fit the observed site's brand character without copying its navigation, hero or dashboard layout.
- Keep generated artwork separate from official assets and business evidence. Do not introduce a substitute symbol, generated logo or altered wordmark.
- Continue the original conversation-first interface. An expanded workspace supports the same customer journey; it is not a recreation of Branvidia's product dashboard.

The current homepage HTML was verified and the downloaded wordmark visually inspected. A fresh full-page browser visual audit of the official site was not performed in this task, and complete site-wide typography parity is not claimed. Parent integration must import `src/app/brand-tokens.css` after the shared stylesheet and run its responsive/production browser checks.
