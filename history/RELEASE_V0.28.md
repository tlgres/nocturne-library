# v0.28 — Three Themes, Day Window, Dialogue Headings

- Added global `Nocturn / Ivory / Slate` theme system in `web/theme.css`.
- Theme choice is stored globally and follows the reader across front, shelf, book, auxiliary, and study pages.
- Added `Night / Day` companion-window toggle. Day mode removes the rear stars and constellation and replaces the window sky with a quiet daylight gradient.
- `NARRATOR|■ ...` inside DIALOGUE now renders as a larger dialogue section heading.
- Lecture `00` is normalized to the front of `meta.json.lectures` when Wizard metadata is saved, and the public book view also treats it as the first lecture.
- Existing room/character composition is preserved; themes primarily affect the surrounding reading UI and palette.
