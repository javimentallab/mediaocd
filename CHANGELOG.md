# Changelog

Notable changes to MediaOCD. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [1.2.1] - 2026-12-28

### Changed
- The page of every item has the same "History" box, whatever it is: film, series, book, audiobook, play or game. It used to appear only when there was something in it, and with a different name for each kind.

### Fixed
- The history of a play showed its dates without a text, and the button that removes an entry was blank.

### Security
- axios 1.22.0, which fixes CVE-2026-139876 (high): a polluted prototype could stop the server through its fetch adapter, which MediaOCD does not use. It also fixes CVE-2026-144616 (medium).
- semver 7.8.6, which fixes CVE-2026-137201 (medium).

## [1.2.0] - 2026-12-15

### Added
- The search of every category also finds by author: the director or writer of a film, the creator or writer of a series, the studio that developed a game, the author of a book, an audiobook or a play. A whole name ("Christopher Nolan") brings that author's works first; part of a name ("nolan") brings them first too, unless far more titles have that word ("love").

### Changed
- Searches give up to 50 results, also from TMDB, Open Library and Wikidata, which gave 20.
- The grid of covers fills the whole width at any zoom: as many columns as fit, stretched alike, and the last row starts on the left. Phones keep two columns.
- A page of a section holds whole rows of covers, at least 60, instead of 40 that left a row half empty: as many as fill the rows of the screen, again when the window or the zoom changes. `/api/items/paginated` takes `perPage` (10 to 200; 40 when it is not given).
- A search of plays waits at most two seconds for the SPARQL service of Wikidata; when it is slower, the search of Wikidata answers, and what SPARQL finds later is kept for an hour for the same search. teatro.es is asked at the same time, not after.

### Fixed
- A search of plays could bring sculptures and monuments: two of the Wikidata classes taken as theatre were "sculpture" and "syntactic constituent", not "theatre play" and "drama".

### Security
- cross-spawn 7.1.2, which fixes CVE-2026-137199 (critical), CVE-2026-137197 and CVE-2026-137198 (high): command and argument injection on Windows. MediaOCD runs on Linux and only `npm start` used it, through cross-env.
- fast-xml-parser 5.12.1, which fixes CVE-2026-141469 (medium).
- The web client carries react-router 6.3.0, and upgrading it needs React 18, so it has the fix of CVE-2026-139998 (high) by hand, as it already had those of CVE-2025-68470 and CVE-2026-53669: the trailing slashes of a path are removed with a loop instead of a regular expression that took polynomial time on a long path of slashes.

## [1.1.1] - 2026-11-16

### Security
- The MCP server uses opentelemetry-api 1.45.2, which fixes CVE-2026-126360: a malformed `traceparent` header could make its parsing take quadratic time.
- fast-xml-parser 5.12.0, which fixes CVE-2026-126066 (low): an unterminated tag could make the Goodreads import take quadratic CPU time.

## [1.1.0] - 2026-11-16

### Added
- The status dialog of an item or an episode has a + and a − beside its completed tile, with the number of times it was completed in between. + adds one more entry to the seen history, with the date you choose; − deletes the latest entry, and with only one left it does the same as "Remove completed".

### Changed
- The date pop-up of the seen history looks like the status dialog.
- The episodes page keeps the actions of a season (add to a list, mark the season as seen or unseen, load durations from TMDB) in a "…" menu, like the details page. Each episode is handled from its green icon, so episode rows and the page of an episode no longer have buttons of their own.
- "Progress:" and its time sit together, centred, in the status dialog.

### Removed
- The "Choose date" link under the tiles of the status dialog: its + does the same.
- "Add episode to list" on the page of an episode.

### Security
- Tags in the cast of a play read from teatro.es are removed until none is left, so a nested tag cannot leave one behind (CodeQL alert 2). A test helper escapes every regular-expression character (CodeQL alert 1).

## [1.0.0] - 2026-11-09

First release, under the PolyForm Noncommercial License 1.0.0.

### Added
- Films, series, games, books, audiobooks and theatre tracked in one place, with a search that tolerates typing errors and works across languages.
- A book can be saved as read or listened to, and the icon on its cover follows that choice.
- Ratings and reviews are saved together with the Save button.
- An estimated duration for plays, from their printed edition, on each play's page and in the home summary.
- A two-column summary on the home page.

### Security
- React Router 6.3.0 carries the fixes for CVE-2025-68470 and CVE-2026-53669.
