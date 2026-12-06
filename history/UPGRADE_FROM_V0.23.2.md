# Upgrade from v0.23.2 to v0.23.3

Replace these files:

- `web/character.js`
- `web/styles.css`
- `web/study.html`

Keep the optimized animated WebP files at the existing paths, for example:

- `web/characters/Mute/normal.webp`
- `web/characters/Ed/curious.webp`

v0.23.3 treats each animated WebP as a complete self-looping motion. Canvas frame decoding, ping-pong playback, artificial endpoint holds, and motion speed multipliers have been removed.

GIF files may remain elsewhere as backups. If a same-name `.gif` remains beside a missing `.webp`, it can still be used as a compatibility fallback.

Mute and Ed now use identical character-stage scale rules. The previous Mute-only 0.88 scale reduction has been removed.
