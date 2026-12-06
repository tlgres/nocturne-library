# Upgrade from v0.19 to v0.20

Replace:

- `web/study.html`
- `web/app.js`
- `web/styles.css`
- `web/index.html`
- `web/shelf.html`
- `web/shelf.js`
- `web/book.html`
- `web/book.js`
- `web/auxiliary.html`
- `web/auxiliary.js`
- `tools/wizard/repository.js`

Add:

- `web/site.json`
- `web/robots.txt`
- `web/sitemap.xml`

Existing `content/`, `library.json`, series metadata, covers, constellation SVGs, and character assets do not need replacement.

If your public URL is not `https://tlgres.github.io/nocturne-library/`, edit `web/site.json` and open the Wizard once; it will regenerate `robots.txt` and `sitemap.xml`.

For Google discovery, submit `<baseUrl>sitemap.xml` in Search Console. A project-site `web/robots.txt` is included for portability, but GitHub Pages project sites cannot place it at the host root unless the account also controls the root Pages site.
