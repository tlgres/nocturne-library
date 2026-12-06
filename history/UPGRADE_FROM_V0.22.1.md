# Upgrade from v0.22.1 to v0.23

Replace:

- `web/app.js`
- `web/styles.css`
- `web/study.html`

Add:

- `web/characters/Mute/message.svg`
- `web/characters/Ed/message.svg`

Optional custom portraits:

- `web/characters/Mute/message.webp`
- `web/characters/Ed/message.webp`

If those WebP files exist, Messages mode will prefer them over the included tiny SVG fallbacks. A square 96–128 px WebP is sufficient; keep it small because this mode is intended to be lightweight.

No Nocturne Format or metadata migration is required.
