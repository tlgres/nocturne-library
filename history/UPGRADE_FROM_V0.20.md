# Upgrade from v0.20 to v0.21

Replace these files:

```text
web/study.html
web/app.js
web/styles.css

tools/wizard/index.html
tools/wizard/wizard.js
tools/wizard/wizard.css
tools/wizard/repository.js
```

Optional documentation updates:

```text
AUTHORING_PROMPT.md
METADATA.md
RELEASE_V0.21.md
UPGRADE_FROM_V0.20.md
```

No existing `content/`, `library.json`, covers, character assets, constellation assets, or lecture Markdown files need to be changed.

To attach a video, open a lecture in Wizard and paste a normal YouTube URL into `YouTube 보조 영상`, then save the lecture. Leaving the field blank removes the video metadata.
