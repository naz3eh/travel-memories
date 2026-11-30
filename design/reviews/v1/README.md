# Travel Memories · design review

Static Phase 1 design artifact, not production UI. No data is saved. Explicit Figma approval is required before a product build.

- Read `DESIGN.md`, `ASSETS.md`, and `docs/STAMPS.md`.
- Run `npm ci`, then `node build-scenes.mjs`.
- Serve only the public review files with `npm start` and open port 4173.
- Figma: https://www.figma.com/design/2VSMxmYYVXNahWfiVqX11K?node-id=4-2

`build-scenes.mjs` creates the shared scene model. The browser renders that model; editable native Figma frames were built from the same model. Figma automation scripts are session working files, not product code. `assets/stamp-kit` is the supplied final original-art kit.

No backend, auth, image upload, persistence, CSV parser, email, analytics or real sharing is implemented. Do not use the privacy demonstration as actual redaction software. Generated hero film/texture requests are blocked by an empty Higgsfield API balance; spend is zero.
