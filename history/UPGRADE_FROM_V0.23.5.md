# Upgrade from v0.23.5 to v0.23.6

Replace these files:

- `web/character.js`
- `web/styles.css`
- `web/study.html`

No content, metadata, or character assets need to change.

Behavior:

- Desktop Chromium with `ImageDecoder`: canvas playback with the v0.23.5 tempo multipliers.
- iPad/iPhone WebKit without `ImageDecoder`: native animated WebP playback. Tempo multipliers are not applied on this fallback path, but animation remains visible and loops normally.
- Missing WebP may fall back to same-named GIF; only if neither loads does the M/E placeholder appear.
