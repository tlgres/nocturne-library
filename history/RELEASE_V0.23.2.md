# v0.23.2 - WebP Character Loader Hotfix

- Character motions now resolve by basename rather than hard-coded `.gif` filenames.
- Animated WebP is preferred (`motion.webp`).
- GIF remains an optional compatibility fallback (`motion.gif`).
- ImageDecoder MIME type is selected from the resolved asset.
- Existing ping-pong/once timing logic is unchanged for this hotfix.
