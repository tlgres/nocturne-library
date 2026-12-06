# v0.21.3 — Table CLOZE & Message Accent Hotfix

- Fixed Markdown table parsing so `|` characters inside `[[CLOZE|...]]` are not mistaken for column separators.
- Supports CLOZE hints and multiple CLOZE tokens inside a table cell.
- Preserves escaped literal pipes (`\\|`) inside table cells.
- Fixed malformed literal `\\n` sequences in the v0.21.2 CSS patch that could prevent Message-mode accent rules from applying reliably.
- Reinforced Message-mode QUIZ violet and CAST blue-cyan accents while keeping the nocturnal palette.
- Bumped Study asset cache query to v0.21.3.
