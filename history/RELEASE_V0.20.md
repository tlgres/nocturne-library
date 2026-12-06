# v0.20 — Reader Preferences & SEO

- Reader font presets + custom font-family
- Left / justified text alignment
- Narrow / default / wide reading column
- Compact / default / wide paragraph spacing
- Preferences persist in localStorage
- `web/site.json`, `robots.txt`, and `sitemap.xml`
- Wizard refreshes sitemap/robots when the repository is opened or content metadata changes
- Book Landing updates title, description, canonical and Open Graph metadata from series metadata
- Shelf updates title, description and canonical from category metadata
- About/Diary/Journal pages update title, description and canonical from the selected portal

The default public base URL is `https://tlgres.github.io/nocturne-library/`. If the Pages URL or custom domain changes, edit `web/site.json`.

Note: on a GitHub Pages project site (`username.github.io/repository/`), the project-level `robots.txt` is not the origin-root robots file. Search indexing does not require a robots file when crawling is otherwise allowed; use the generated sitemap with Google Search Console as the primary discovery mechanism.
