# AGENTS.md

Instructions for AI agents and contributors working in this repository.

## Git workflow (required)

**Commit after every feature change.** Once a feature or fix is complete and verified, stage the relevant files and create a commit immediately. Do not batch multiple unrelated features into one commit, and do not leave completed work uncommitted at the end of a task.

- Use a short, descriptive commit message in imperative mood, e.g. `Add episode filter to summary view`, `Fix poster upload validation`.
- Stage only the files related to the change (`git add <files>`), then commit (`git commit -m "..."`).
- Never commit generated or user data: `data/`, `posters/`, `__pycache__/`, and `*.py[cod]` are ignored by `.gitignore`. Do not force-add them.
- Do not amend or rewrite existing commits unless the user explicitly asks.
- Check `git status` before and after committing so nothing unexpected is included.

## What this project is

"Scene by Scene" is a local, single-user C-drama watch tracker. It is a small web app with no build step and no third-party runtime dependencies:

- `tracker.py` — Python 3.9+ standard-library HTTP server (`ThreadingHTTPServer`) and the entire REST API backed by SQLite. Also owns schema creation and in-place migrations (`init_db`).
- `app.js` — all client-side behavior: hash-based routing (`#`, `#drama/<id>[/tracking|/summary]`), API calls via `api()`, and rendering with template literals.
- `tracker.html` — the single static page shell; `<main id="app">` is populated by `app.js`.
- `style.css` — all styling, including dark mode and per-drama color themes. Written as compact appended blocks; add new rules at the end rather than rewriting existing ones.
- `TRACKER_README.md` — user-facing run/data documentation. Update it when behavior or setup changes.

Run locally with `python tracker.py`, then open `http://127.0.0.1:8765`. Stop with Ctrl+C.

## Conventions and constraints

- Keep the app dependency-free: Python standard library on the backend, plain browser JavaScript on the frontend. Google Fonts are optional and must remain non-blocking.
- The server binds `0.0.0.0:8765` (`PORT` in `tracker.py`); keep it local-network only, with no authentication or external calls.
- Database path is `data/cdrama_tracker.sqlite3` and posters live in `posters/`. These are user data: never delete, reset, or overwrite them during development. `init_db` migrates older databases additively — preserve that pattern when changing the schema (guard new columns with `PRAGMA table_info`, use `ALTER TABLE ... ADD COLUMN`, and keep defaults/backfills safe on existing data).
- The API is `/api/...` with JSON bodies and responses (`send_json`). Error responses are `{'error': '...'}` with an appropriate status code. Validate and coerce all client input server-side; the client also validates for UX only.
- Foreign keys are enabled (`PRAGMA foreign_keys=ON`); deleting a drama cascades to characters/moments/progress and removes its saved poster via `remove_saved_poster`.
- Mutating routes should `UPDATE dramas SET updated_at=strftime('%Y-%m-%d %H:%M:%f','now')` so the home list and "Updated" labels stay accurate; progress changes insert into `progress_activity` for the activity calendar.
- In `app.js`, escape any user-controlled value inserted into HTML with `esc()` (URLs too). Keep routes/handlers consistent with the existing `render()`/`home()`/`detail()` structure and refresh via `render()` after successful mutations.
- Emoji set, ratings (0–4), category ratings, theme palette, and validation limits are shared between frontend and backend — update both files together when changing them.
- Prefer targeted edits that match the surrounding compact style. Do not reformat whole files or refactor unrelated code.
- After changes, do a quick smoke check (start the server and exercise the affected UI/API path) before committing. There is no automated test suite.
