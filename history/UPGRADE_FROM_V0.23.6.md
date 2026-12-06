# Upgrade from v0.23.6 to v0.24

Replace these files:

- `web/study.html`
- `web/app.js`
- `web/styles.css`

`web/character.js`, content files, metadata, character assets and constellation SVGs are unchanged.

Behavior changes:

- Focus / Exit Focus is removed. The compact reading layout is always used.
- Category / series / lecture selects are replaced by the `☷` Library Navigator.
- The navigator expands the current category and series automatically and lets you jump directly to any lecture.
- The large Study header is replaced by a compact context line.
- Lecture changes receive a ~1 second constellation/title transition. Section changes do not.
- Existing reader preferences remain compatible; any old `immersive` preference in localStorage is simply ignored.
