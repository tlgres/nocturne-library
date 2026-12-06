# v0.23.6 — WebKit Character Fallback

- Keeps the v0.23.5 ImageDecoder/canvas path on browsers that support it, including motion-specific tempo tuning.
- Adds a native animated-image fallback for browsers without `ImageDecoder` (notably current iPadOS/iOS WebKit browsers).
- Native fallback tries `.webp` first and `.gif` second.
- The E/M placeholder now appears only if both native image assets fail to load.
- If ImageDecoder exists but decoding fails at runtime, the same native-image fallback is attempted.
