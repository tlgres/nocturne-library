# v0.23.3 — Native WebP Character Playback

Character animation is now delegated to the browser's native animated-image renderer.

## Changes
- Removed Nocturne-side frame decoding and canvas playback.
- Removed ping-pong playback, per-motion speed multipliers, and start/end holds.
- Character motions now use self-looping animated WebP directly in `<img>` elements.
- `.webp` remains preferred, with `.gif` as a temporary compatibility fallback.
- Character display size no longer depends on the encoded pixel dimensions of the asset.
- Removed the explicit 0.88 scale reduction previously applied only to Mute; Mute and Ed now use the same stage scale rules.

No Nocturne Format or metadata changes.
