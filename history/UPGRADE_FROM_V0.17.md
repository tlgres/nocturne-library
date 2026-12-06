# v0.17.1 hotfix — upgrade from v0.17

This hotfix corrects several v0.17 changes that did not reliably reach the browser.

## Fixes
- Consecutive QUIZ blocks: one quiz card at a time, with queue navigation.
- DIALOGUE Flow: two active utterances, one previous/next contextual utterance dimmed; <=4 utterances show all.
- Shelf: exactly two columns on desktop, one on mobile.
- Front zodiac nodes: tap/click navigates directly to the category shelf without relying on a click event lost to pointer capture.
- Book TOC: reading time is moved to a compact boxed badge just left of the Read affordance; date stays compact on the right.
- Cache busting added to local JS/CSS references so updated static assets are not confused with older cached files.
- Removed malformed literal `\\n` tokens introduced into appended CSS in v0.17.

## Replace these files
web/app.js
web/study.html
web/styles.css
web/shelf.html
web/shelf.css
web/index.html
web/front.js
web/front.css
web/book.html
web/book.js
web/book.css
web/auxiliary.html

No content, library.json, meta.json, cover, or character asset replacement is required.
