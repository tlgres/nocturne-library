# v0.22 — Reader Polish

This release focuses on navigation and personal reading workflow without changing Nocturne Format 1.0.

## Study toolbar
- Home is now a compact house icon.
- Search is compacted to an icon.
- New lecture TOC, bookmarks, and local memo controls are available from the Study toolbar.
- Interaction display cycles visually as 💬 Companions, ✉️ Messages, and ⏩ Quiet while retaining tooltips and accessible labels.

## Lecture TOC
- The reader extracts every `■` heading already present at the beginning of reading blocks.
- Clicking a TOC entry jumps directly to that section.
- No metadata or source-file changes are required.

## Section bookmarks
- Bookmarks are stored per series / lecture / section in localStorage.
- The toolbar star reflects whether the current section is bookmarked.
- A bookmark panel lists saved sections and allows jump/remove operations.

## Local lecture notes
- Each lecture gets one plain-text scratchpad stored in localStorage.
- Notes auto-save locally, can be copied, and can be cleared.
- Pending note edits are flushed before lecture/series navigation to avoid cross-lecture saves.
- Notes are device/browser-local and are not synchronized.

## Window ambience
- The category constellation is reused from `web/assets/constellations/` in the companion room window.
- It remains intentionally faint and grows slightly more visible as lecture progress advances.

## Lecture transition
- Changing lectures triggers a subtle 240 ms reader/window entrance effect.
- `prefers-reduced-motion` disables it.
