# Upgrade from v0.23.1

Replace:

- `web/character.js`
- `web/study.html`

Optional documentation files under `web/characters/*/PLACE_GIFS_HERE.txt` were also updated.

Put the new animated WebP assets in the existing character folders using the same basenames as the old GIFs, e.g. `normal.webp`, `curious.webp`, `thinking.webp`.

If both WebP and GIF exist, WebP is requested first. GIF is only a fallback.
