# v0.24.1 — Study Atmosphere Hotfix

A small visual/audio refinement release on top of v0.24.

- Progress track now begins and ends at the center of the first/last semantic node.
- Progress fill scales only inside that node-to-node span.
- Optional fixed study BGM support (`web/audio/bgm.mp3`), default OFF.
- Reader Settings now include BGM on/off and volume.
- BGM is lazy: no audio object/file request while disabled.
- If autoplay is blocked, playback resumes after the next user gesture.
- Lecture Video view pauses BGM and returning to Companions resumes it.
- Lecture transition expanded to roughly 3 seconds so the title can be read.
- Study constellations fixed: diary/journal navigation groups no longer break category lookup.
- Constellation SVGs are now visibly inverted/brightened on the dark Study background.
- Window constellation visibility increased while remaining ambient.
