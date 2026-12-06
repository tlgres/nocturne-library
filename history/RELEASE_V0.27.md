# v0.27 — Lite Front Page

- Added a persistent Full / Lite switch to the front page.
- Lite mode uses the same library data and navigation, but omits constellation SVG loading, cover satellites, star canvas generation, orbit decoration, and other ambient front-page effects.
- Lite mode presents categories, recent series, search/navigation, and auxiliary spaces as a quiet text-first directory.
- Switching back to Full mode restores the existing constellation experience without reloading the page.
- The selected mode is stored locally per browser. Full remains the default for existing/new visitors unless Lite is explicitly selected.
