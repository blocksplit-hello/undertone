# Undertone

A private mood log and journal for one person, used on an iPhone as a Home Screen web app. The owner works on Windows and has no Mac, so do not suggest Xcode or a native build unless asked.

## Rules that must hold
- **Entries stay on the phone.** No server, accounts, analytics, third-party scripts, fonts or CDNs. Keep the Content-Security-Policy in `index.html` as strict as it is. If a feature needs entries to leave the phone, ask the owner first.
- **Never put journal data in this repo.** The repo may be public. No backups, real entries, API keys or personal details in code, tests or commits.
- **Never break existing data.** Entries are in IndexedDB (`undertone`, store `entries`). When the shape changes, add a versioned upgrade in `db.js`, keep old backups restorable in `readBackup`, and add a test. Tell the owner to save a backup before updating.
- **Do not change the web address** (repo name, username or host) without warning: storage belongs to the address, so entries would appear to vanish. They need a backup and restore.
- User text goes in with `h()` / `textContent`, never `innerHTML`.
- No build step and no dependencies. Plain HTML, CSS and JavaScript modules.

## Files
- `content.js`: moods, feelings, topics, prompts, affirmation lines. Wording changes go here.
- `logic.js`: pure functions (dates, averages, streak, search, weekly prompt, backup). Tested.
- `db.js`: storage. `app.js`: screens. `styles.css`: look. `sw.js`: offline.
- New files must be added to `FILES` in `sw.js`. Bump `CACHE` when files are added or removed.

Entry: `{ id, at, day, mood (1-5 or null), feelings[], about[], text, prompt, kind ("entry" | "summary"), updatedAt }`. `day` is the local date. Summaries never count in stats.

## Design
- The editor takes the colour of the chosen mood, running from night (Rough) to sunrise (Great). Keep text contrast at 4.5:1 or better.
- Rounded system font, 16px or larger in inputs (smaller makes iOS zoom), 44px touch targets, light and dark mode, safe areas.
- Plain, kind wording. No guilt about missed days, no diagnosis, no claims that one thing causes another.

## Commands
- `npm test`: logic tests. Run before every publish.
- `npm start`: opens at http://localhost:4173

## Publishing
Static files on GitHub Pages from the root of `main`. Relative paths only, because it is served from a subfolder. After a push, the phone shows the change the second time the app is opened.

## Ideas, not yet built
- One-minute breathing screen
- Photos on entries (watch storage and backup size)
- Passcode with encrypted entries and backups (needs a clear plan for a forgotten passcode)
- A native app with a Home Screen widget, if a Mac becomes available
