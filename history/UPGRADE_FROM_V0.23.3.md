# Upgrade from v0.23.3

Replace:

- `web/styles.css`
- `web/study.html`

No content or metadata migration is required.

## What changed

Character size is now stable across NORMAL, CAST, QUIZ, and DIALOGUE. Mute and Ed are rendered using the same height-driven sizing rule, so differing source aspect ratios no longer make one character appear larger merely because `object-fit: contain` chose a different limiting dimension.
