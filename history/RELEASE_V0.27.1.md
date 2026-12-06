# Release v0.27.1

Small maintenance release for Dialogue rendering and Wizard repository discovery.

## Dialogue

- Removed the extra DIALOGUE speaker rail used for third-and-later speakers.
- Multi-speaker dialogue now relies only on each actual dialogue line and its normal thumbnail/name.
- This also removes the oversized thumbnail failure path caused by the rail avatar markup.

## Wizard / library index

- On repository connection, Wizard recursively scans `web/content/` for series directories containing a valid `meta.json`.
- A valid unindexed series is appended to `web/library.json` automatically.
- Existing index rows are left unchanged.
- Duplicate series IDs, malformed metadata, and unreadable metadata are skipped rather than overwritten.
- Newly discovered series become available in Wizard immediately after connection.
