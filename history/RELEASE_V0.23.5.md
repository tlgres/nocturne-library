# v0.23.5 — Character Scale & Tempo Tuning

This patch retunes the lightweight character animations after the WebP migration.

## Changes

- Mute and Ed are rendered at 66% of the v0.23.4 visual height.
- Character scale remains stable across NORMAL / CAST / QUIZ / DIALOGUE.
- The renderer uses ImageDecoder only to control frame timing.
- Playback is a simple forward loop. No ping-pong, endpoint hold, or one-shot playback remains.
- Motion tempo multipliers:
  - Mute normal: 1.20x frame duration
  - Mute thinking: 1.30x
  - Mute explain: 1.30x
  - Mute serious: 1.30x
  - Mute realize: 1.50x
  - Mute confused: 2.00x
  - Ed surprised: 1.20x
  - Ed smug: 2.00x
- Other Ed motions remain at the source WebP timing.
- WebP remains preferred, with GIF retained as compatibility fallback.
