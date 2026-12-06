# v0.21.1 — Interaction Hotfix

Small stability release for Study View interaction.

## Fixed
- Message/Video popup dock can now be collapsed to a compact status bar and expanded again at any time.
- Collapsed popup retains the current QUIZ/CAST state instead of dismissing it.
- Reader interactions now use a persistent delegated click handler, so CLOZE, inline images, and DIALOGUE controls remain interactive after tab visibility changes and Reader DOM replacement.
- Removed the fragile per-element CLOZE rebinding pattern that could accumulate duplicate listeners across visibility changes.
- Study asset cache query bumped to v0.21.1.
