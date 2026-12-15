<p align="center"><img src="docs/logo.svg" width="128" height="128" alt="MediaOCD logo"></p>

<h1 align="center">MediaOCD</h1>

<p align="center"><b>English</b> | <a href="README.es.md">Español</a></p>

<p align="center">
<a href="https://github.com/javimentallab/mediaocd/actions/workflows/build.yml"><img src="https://github.com/javimentallab/mediaocd/actions/workflows/build.yml/badge.svg" alt="build"></a>
<a href="https://github.com/javimentallab/mediaocd/actions/workflows/trivy.yml"><img src="https://github.com/javimentallab/mediaocd/actions/workflows/trivy.yml/badge.svg" alt="trivy"></a>
<a href="https://github.com/javimentallab/mediaocd/releases/latest"><img src="https://img.shields.io/github/v/release/javimentallab/mediaocd" alt="release"></a>
<a href="./LICENSE"><img src="https://img.shields.io/github/license/javimentallab/mediaocd" alt="license"></a>
</p>

> *A media tracker for the obsessively organised — the kind of person who cares which one of the 14 productions of "La casa de Bernarda Alba" they actually saw.*

Self-hosted tracker for everything you watch, read, play, listen to and attend — movies, TV, video games, books, audiobooks, theatre and YouTube videos — with the level of detail that the rest of the trackers don't bother with. An optional MCP server lets AI assistants work with your library.

<p align="center">
  <img src="docs/screenshot-details.png" width="49%" alt="Details page of a show">
  <img src="docs/screenshot-in-progress.png" width="49%" alt="In progress page">
</p>

---

## What it is

A media tracker built for **completionists**, Spanish-first and translated into 16 languages:

- **Per-medium consumption verbs**, not just "seen": played / watched / read / listened; theatre counts as seen. The same item can have several.
- **"In progress" page that keeps itself tidy**: everything you are watching, reading, playing or listening to, for every media type. Airing shows stay while you are up to date, the card shows the next episode (even one you watched ahead of its air date) and a show leaves by itself when its season or series ends. Abandoned items have their own list. You can make it your start page.
- **Progress in real units**: hours and minutes for movies, games, theatre and episodes; pages for books; position for audiobooks, with a chapter indicator over the read / listen bars and the real chapter count of Audible audiobooks.
- **One green icon on every cover**: it shows the state of the item and opens one dialog for everything about its progress, so the page of an item stays clean. What is in progress is always pending too. For books, it also remembers whether you read or listened to them.
- **Two-way Jellyfin integration**: marks items as downloaded when they appear in your Jellyfin library, opens "Play in Jellyfin" deeplinks, sync-back when you watch something there.
- **YouTube as a first-class media type**: subscribe to channels, mark videos watched, view the recent feed, persistent cache that survives YouTube's RSS outages.
- **Theatre with serious metadata**: Wikidata SPARQL for canonical works + scraping of teatro.es (CDT/INAEM, Spain) for contemporary stagings. A play with no length gets an estimate from its printed edition on Open Library.
- **Watchlist ordered by date added**; finished shows leave it automatically.
- **A search that forgives**, by title or author: upper and lower case, accents, typos, words written together, and the title in any language, using the translations of TMDB, IGDB and Open Library, fetched little by little (`TITLES_WARM=0` turns that off). When a catalogue finds nothing it tries again with the spelling corrected, from your library or from what Wikipedia suggests: only then is what you typed sent to Wikipedia (`SEARCH_SPELLCHECK=0` turns that off).
- **Search the catalogues by author, in every category**: the director or writer of a film, the creator or writer of a series, the studio that developed a game, and the author of a book, an audiobook or a play. A full name ("Christopher Nolan") brings that author's works first. Each search gives up to 50 results.
- **External scores on the details page**: FilmAffinity rating for movies and TV shows, Metacritic Metascore for games (its user score when there is no Metascore), shown next to the IMDb/TMDB/IGDB logos and cached server-side.
- **Duplicate detection** and merge tooling that doesn't lose seen / ratings / lists.
- **Full backup / restore** including auto-restore on missing data.db, plus JSON and Letterboxd CSV exports.
- **Check for updates** in *Settings → System → About*, for administrators: when you press it, it compares your version with the latest release on GitHub and shows its notes and the commands that update. It never checks on its own, see [Updating](#updating).
- **Works with AI assistants (MCP)**: the optional server in [`contrib/mcp-server`](contrib/mcp-server/README.md) lets an assistant search your library, mark items as seen and manage the watchlist and ratings.
- **16 interface languages**: English, Spanish, Portuguese, French, German, Italian, Dutch, Polish, Russian, Ukrainian, Danish, Chinese, Japanese, Korean, Thai and Hindi. It follows the browser's language; *Settings → Configuration → UI language* forces one.

Designed to live in your own infrastructure next to Jellyfin, qBittorrent, Home Assistant and whatever else.

## Install

Requires Docker Engine 20+ with the Compose v2 plugin.

```sh
git clone https://github.com/javimentallab/mediaocd.git
cd mediaocd

cp docker-compose.example.yml docker-compose.yml
${EDITOR:-nano} docker-compose.yml      # optional Jellyfin / YouTube (Google OAuth)

docker compose build mediaocd
docker compose up -d mediaocd
```

Open `http://localhost:7481` — the first user to register becomes admin.

**Tokens and credentials** are managed from `Settings → Services and alerts`:
- IGDB (required for video games)
- TMDB API key (recommended for "Where to watch" providers and episode runtimes — paste it in the UI; it's stored at `/storage/tmdb-key.json` with mode 0600)
- Jellyfin (URL + API key)
- YouTube (Google OAuth)

To put it behind your own domain, see [`SETUP_DOMAIN.md`](SETUP_DOMAIN.md).

### Updating

`Settings → System → About → Check for updates` (administrators only) asks GitHub for the latest release when you press it, never on its own. If there is a newer one, it shows its notes and these commands, to run in the folder of the clone:

```sh
git fetch --tags origin
git checkout v1.2.0                 # the tag of the new release
docker compose build mediaocd
docker compose up -d mediaocd
```

Your data stays in `mediaocd-data` and `mediaocd-assets`. Read the notes of the release first: some versions need an extra step, listed in [`CHANGELOG.md`](CHANGELOG.md) under *Upgrading*.

## Custom endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/backup` | Download binary `data.db` (admin) |
| `GET` | `/api/backup/export-json` | Full JSON export (admin) |
| `GET` | `/api/backup/letterboxd` | CSV importable into letterboxd.com (admin) |
| `POST` | `/api/backup/restore` | Upload `.db` to restore on next restart (admin) |
| `POST` | `/api/backup/import` | Merge a JSON export (matches by TMDB/IMDB/IGDB/TVDB) (admin) |
| `POST` | `/api/catalog/cleanup` | Purge orphan mediaItems (admin) |
| `GET` `/POST` | `/api/dupes` | Detect and merge duplicates (admin) |
| `PATCH` | `/api/downloaded` | Toggle the "downloaded" flag |
| `GET` `/PUT` | `/api/links` | External links per item |
| `GET` | `/api/watch-providers` | Where-to-watch (TMDB providers) |
| `PUT` | `/api/audio-progress` | Listening progress |
| `PUT` | `/api/episode-progress` | Per-episode progress |
| `POST` | `/api/episodes/fetch-runtimes` | Refresh episode runtimes (TMDB) |
| `GET` | `/api/hltb` | Time to beat of a game, from IGDB (`?mediaItemId=`) |
| `GET` | `/api/filmaffinity` | FilmAffinity rating for a movie/TV item (`?mediaItemId=`) |
| `GET` | `/api/metacritic` | Metacritic Metascore for a game (`?mediaItemId=`) |
| `GET` `/PUT` | `/api/tmdb/key` | TMDB API key managed via UI (admin) |
| `GET` | `/api/update-check` | Compares this version with the latest release on GitHub (admin) |
| `GET` `/POST` `/DELETE` | `/api/youtube/channels` | YouTube subscriptions |
| `GET` | `/api/youtube/feed` | Recent videos (`?fresh=1` to bypass the cache) |
| `*` | `/api/youtube/oauth/*` | Google OAuth (start/callback/status/sync) |
| `POST` `/DELETE` | `/api/youtube/watched` | Mark / unmark a video as watched |
| `GET` | `/api/youtube/watched-stats` | User's watched-video totals |
| `GET` `/POST` | `/api/jellyfin/*` | Status, sync, config (admin) |

## Companion: `contrib/jf-torrents-organize`

Optional but recommended if you run **qBittorrent + Jellyfin** alongside MediaOCD.

qBittorrent saves torrents at release-style paths
(`/data/torrents/Title (YYYY) [Bluray 1080p][Esp]/foo.mkv`). Jellyfin matches
metadata poorly against those names, so MediaOCD's **Downloaded** badge —
which reads from Jellyfin — never lights up. The fix isn't to rename the
qBit folder (that breaks seeding); it's to create **hardlinks** in a clean
parallel structure that Jellyfin indexes correctly. Same inode, zero extra
bytes on disk.

`contrib/jf-torrents-organize/` ships a small Python script + systemd units
that do exactly that, plus a `/Library/Refresh` call to Jellyfin so the new
entries appear immediately. It reads the Jellyfin URL + API key directly
from MediaOCD's own storage (`/storage/jellyfin-config.json`) so if you
already configured Jellyfin in MediaOCD, no extra credentials needed.

See [`contrib/jf-torrents-organize/README.md`](contrib/jf-torrents-organize/README.md)
for layout requirements, env vars and footguns.

## Companion: `contrib/mcp-server`

Optional [MCP](https://modelcontextprotocol.io) server that lets an AI assistant search your library, mark items as seen and manage the watchlist and ratings: see [`contrib/mcp-server/README.md`](contrib/mcp-server/README.md).

## Host-side backups

The image doesn't ship a cron: schedule the copies from the host. `GET /api/backup` downloads the database, with an application token of an admin user:

```sh
curl -fsS -H "Authorization: Bearer YOUR_TOKEN" -o mediaocd-backup.db http://localhost:7481/api/backup
```

The file is `data.db` as it is on disk, and the database runs in WAL mode, so the latest changes may not be in it yet.

If `/storage/data.db` is missing when the container starts, it restores the newest `/storage/backups/data-*.db` by itself: with the example compose file, that is `./mediaocd-data/backups/`. Keep another copy away from that folder.

A database uploaded with `POST /api/backup/restore`, or from the settings, is applied at the next start if it passes an integrity check and is a MediaOCD database of this version or an older one. The current database is kept next to it as `data.db.before-restore-<date>`, with its `-wal` and `-shm` files. One that fails becomes `data.db.uploaded.rejected-<date>`, the app starts with the current database, and the log says why.

## Development

There is no build step: the image copies `app/` as is on top of the official Node image
and installs the dependencies from `app/package-lock.json`.

```
.
├── app/
│   ├── build/              # server (Node, Express, SQLite via knex): edit the .js files directly
│   ├── public/             # web client: index.html, the bundle main_*.js, CSS, service worker, icons
│   ├── tests/              # tests of each feature, on the real server and a throwaway database: see CONTRIBUTING.md
│   ├── package.json        # dependencies; app/package-lock.json pins the exact tree
│   └── package-lock.json
├── docker/entrypoint.sh    # PUID/PGID, auto-restore of data.db from the latest backup, start
├── tools/rehash-web.js     # run after editing app/public (renames the bundle, bumps the service worker)
├── docs/                   # logo and screenshots
├── contrib/                # jf-torrents-organize, mcp-server
├── Dockerfile
├── docker-compose.example.yml
├── release.sh
├── NOTICE                  # third-party components and their licenses
├── CHANGELOG.md
├── CONTRIBUTING.md
├── SECURITY.md
└── .github/workflows/
    ├── build.yml           # checks the example compose file, builds the image, starts it and checks that it answers
    ├── tests.yml           # tests of the app and of the MCP server
    ├── codeql.yml          # analysis of the code, on push/PR/weekly
    └── trivy.yml           # vulnerabilities, secrets and misconfigurations in the image and the repo, on push/PR/weekly + SARIF to the Security tab
```

- **Server changes**: edit `app/build/**`, rebuild the image (`docker compose up -d --build mediaocd`).
- **Web client changes**: edit `app/public/main_*.js` / `.css` / `index.html`, then run
  `node tools/rehash-web.js` before building, so browsers and the service worker pick up the new files.
- **Translations** live in the bundle, one catalogue per language (search for `"In progress":`).
- **Dependencies**: edit `app/package.json`, build, then refresh the lock with
  `docker cp mediaocd:/app/package-lock.json app/`.
- **Node**: change tag and digest in the `FROM` line of the `Dockerfile`.

## Releasing

```sh
./release.sh 1.0.0
```

- Write the entry in [`CHANGELOG.md`](CHANGELOG.md) and commit it first.
- Aborts if the working tree is dirty, the branch isn't `main`, the tag already exists or the version isn't semver.
- Bumps the version in `app/build/config.js`, `app/package.json` and `app/package-lock.json`.
- Commits, tags `v1.0.0`, pushes both and drafts a GitHub release with the commit log since the previous tag, for you to edit before publishing.

## Contributing

See [CONTRIBUTING](CONTRIBUTING.md). To report a security problem privately, see [SECURITY](SECURITY.md).

## License

PolyForm Noncommercial 1.0.0 — see [`LICENSE`](LICENSE). Any noncommercial use is allowed; commercial use needs the author's permission. Third-party components and their licences are listed in [`NOTICE`](NOTICE).
