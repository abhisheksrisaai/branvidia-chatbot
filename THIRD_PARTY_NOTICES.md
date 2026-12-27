# Interface asset notices

The project MIT license covers original project code. It does not relicense Branvidia branding, the supplied company assignment brief, or third-party assets; their respective rights and notices apply.

Manrope font files are distributed locally through `@fontsource/manrope`. The font's SIL Open Font License and copyright notice are reproduced in `public/licenses/manrope.txt` and served at `/licenses/manrope.txt`.

Plus Jakarta Sans display fonts are distributed locally through `@fontsource/plus-jakarta-sans`; their license and copyright notice are reproduced in `public/licenses/plus-jakarta-sans.txt`.

The official Branvidia wordmark is the company’s asset, retrieved at the user’s request from its public website. Its source and integrity hash are in `public/brand/manifest.json`; it is not a project-created logo.

Lucide icon code is used through `lucide-react`. Its ISC license and copyright notice are reproduced in `public/licenses/lucide.txt` and served at `/licenses/lucide.txt`.

The conversation sculpture is original generated artwork; its generation prompt and provenance are recorded in `public/visuals/manifest.json`. Other package notices remain in their installed packages.

## PDF export

Direct PDF export uses pdf-lib (MIT) and @pdf-lib/fontkit (MIT), with upstream licenses distributed in their installed packages. The seven Manrope TrueType subsets under public/fonts are format conversions from the pinned @fontsource/manrope WOFF2 files. They remain subject to the SIL Open Font License in public/licenses/manrope.txt; font names and glyph content are preserved. No extra font service is contacted during export.
