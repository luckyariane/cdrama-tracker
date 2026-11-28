# Scene by Scene — C-drama tracker

A small local web app for keeping a watchlist, a reusable episode selector, character names, and a unified journal. New journal entries default to the book symbol and current episode; paper entries are unassociated with an episode and sort last. Existing plot points are converted into book entries at startup. Each drama gets a randomly assigned color theme from an eight-color palette. The SQLite database is stored in the `data` folder; uploaded poster images are stored in the `posters` folder. Dropping a show moves it from Currently Watching to a Dropped section below Completed without rating it; use Resume watching to bring it back. The Annual summary link on the watchlist shows a year-by-year recap (grouped by completion or drop date, not start date): completed, same-year release, dropped, rewatched, and group-watched totals, shows by genre, top five actors and top five actresses (hover a count to see the shows), shows released that year and rated 9 or higher, and the highest-rated show(s) per genre among that year's releases. Cast names can be marked male or female in Edit show; known actors are filled in automatically. Shows can also be marked as rewatches or group watches in Edit show or from the card menu. Use Fork rewatch to create a linked entry with its own dates and rating; it shows the original show's moments through the rewatch's current episode, and entries added during the rewatch get a small R marker. Each show also has a physical journal chosen from a dropdown in Edit show; cards show its color dot and year, and new shows default to the newest journal. The starting journals are Blue 2023, Purple 2024, Pink 2025, and Teal 2026; choose + New beside the dropdown to add another color and year. Shows from Blossom through the Cloud onward were initially backfilled to Teal 2026 and the rest to Pink 2025. New shows get today's date as their start date and the current year as their release year; both can be changed in the Add a drama form or later in Edit show. Genre is picked from a dropdown: Fantasy, Historical, Modern, or Republican (or left blank). The main page shows all currently watching shows, the six most recently completed shows, and the three most recently dropped shows; links open full lists when there are more.

## Run it

1. Install Python 3.9 or newer if it is not already installed.
2. Open PowerShell in this folder (`CDramaTracker`).
3. Run `python tracker.py`.
4. Open [http://127.0.0.1:8765](http://127.0.0.1:8765) in your browser.
5. Press Ctrl+C in PowerShell to stop the app. Restarting it keeps all saved data.

The app uses only Python's standard library and SQLite; it does not need the Scrapy project dependencies. Google Fonts are an optional visual enhancement; the app remains usable if the font service is unavailable.

## Data and privacy

The app listens on this computer's network interfaces and writes its database to `data/cdrama_tracker.sqlite3`. To open it on another device on the same home network, visit `http://<computer-ip>:8765`, replacing `<computer-ip>` with this computer's local network address. Back up the `data` folder and the `posters` folder to preserve or move your journal and uploaded images. Deleting a drama from the watchlist also deletes its associated journal entries and uploaded poster.
