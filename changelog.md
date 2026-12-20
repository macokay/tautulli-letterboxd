# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Fixed
- Only finished films are exported. Plays that Tautulli does not count as watched were exported as seen
- "Remove re-watches" now keeps the first watch of a film. It kept the latest one, because Tautulli lists the newest first
- A film watched shortly after midnight gets the right date. The date was calculated in UTC, so it could be the day before

### Changed
- The result message says how many unfinished plays and duplicates were left out
- README links to the file in the repository instead of Releases, which has no files, and the licence text matches the MIT licence

### Added
- Tests for the export (`node --test tests/`) and a workflow that runs them

## [1.0.0] — 2026-03-11

### Added
- Initial release
- Connect to Tautulli via URL and API key
- User selection from Tautulli instance
- Optional date range filtering (from / to)
- CSV export with `Title`, `Year`, `WatchedDate` columns
- Automatic same-day duplicate removal
- Optional re-watch deduplication (keep first watch only)
- Direct link to Letterboxd import page after export
- Inline error messages with troubleshooting tips
- Fully client-side — no server or external dependencies
