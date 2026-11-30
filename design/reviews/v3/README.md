# Travel Memories V3 design review

Static, responsive design study; **not production application code**. V1 and V2 are preserved. Nazeeh approved V3 and selected the soft italic journal wordmark with mono navigation. Native Figma handoff still needs access; Phase 2 is a separate build session.

```sh
npm ci
npm run build
REVIEW_PORT=4320 npm start
```

Open `http://localhost:4320/`. The review selector links landing, passport, grid, reveal, all three share-card formats, comparison, leaderboards, classes, font/tagline studies and passport/globe explorations. `?static=1#globe` shows the still-earth fallback.

- [Design decisions, fonts, five taglines and passport recommendation](docs/DESIGN.md)
- [Asset provenance, licences and $0 generation ledger](docs/ASSETS.md)
- Share PNGs: `exports/travel-memories-x-wide.png` (1600×900), `exports/travel-memories-x-square.png` (1600×1600), `exports/travel-memories-story.png` (1080×1920).

Native Auto Layout Figma frames are pending restored access; they have not been delivered or audited yet. No SVG-export fallback is claimed as satisfying that request.

Signup, profiles, scores, distributions and rankings are demonstrations. No account, upload, redaction, ranking, persistence or public-sharing backend is implemented. Do not use this prototype to process a real passport. Reduced-motion and low-end fallbacks exist; real-device/accessibility certification is not claimed.
