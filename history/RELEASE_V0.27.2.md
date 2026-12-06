# v0.27.2 — Paragraph Cleanup

Wizard text cleanup update.

- Added a `문단 정리` tool beside the source editor.
- Optional safe line-spacing pass inserts a blank line between adjacent prose source lines while leaving DIALOGUE, QUIZ, CAST, code, lists, headings, and other structured syntax untouched.
- Added short-paragraph detection with configurable short-paragraph and target-paragraph character limits.
- Candidate runs open in a review dialog; every boundary can be toggled between `이어붙임` and `문단 경계` before applying.
- Automatic recommendations join short paragraphs only up to the requested target length and conservatively preserve strong transition boundaries.
- Changes are previewed in the cleanup dialog and are not written to the editor until `정리 적용` is pressed.
