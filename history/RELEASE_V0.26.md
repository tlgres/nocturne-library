# v0.26 — Publishing & Reading State

- Wizard lecture publishing state: Public / Draft. Draft lectures remain editable locally but are excluded from public shelf, book TOC, search, reader navigation, and direct route resolution.
- Fixed Video / Companions stage switching when Characters is All off or Thumbnail only. Companion stage is now Visual-only and video remains recoverable.
- Added quiz result event voices from `web/audio/Ed/events/quiz-correct/` and `web/audio/Ed/events/quiz-wrong/`; indexed by Wizard and played probabilistically when Character Audio is enabled.
- Added per-lecture completed marks and per-book completion progress on book TOC pages, using the reader's existing local completion keys. Draft lectures are excluded from progress totals.
- Added Wizard editor for `web/about.json` page introduction, author/bio, library title/description, and manifesto lines.
