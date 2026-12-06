# Upgrade from v0.24 to v0.24.1

Replace:

- `web/study.html`
- `web/app.js`
- `web/styles.css`

Optional new path:

- Put your fixed study BGM at `web/audio/bgm.mp3`.
- `web/audio/README.txt` is included only as a path reminder.

No Nocturne Format, metadata, content, character, or constellation asset migration is required.

## Notes

BGM is OFF by default and is stored in the existing Reader preferences. Mobile browsers may block autoplay after a page reload; if BGM is enabled, Nocturne retries on the next user gesture. Opening the Lecture Video view pauses the site BGM to avoid overlapping audio.
