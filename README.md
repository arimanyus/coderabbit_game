# Merge Rush

Use Node 20.17+ or 22 LTS. Run `npm ci`, then `npm run dev`. The game is at `/` and the admin panel is at `/admin/`.

## Admin access

Run `npm run admin:setup` once to generate an `ADMIN_PASSWORD` in `.env.local`. The command never replaces an existing file. If you already have one, add a strong random password of at least 16 characters yourself. Restart the server after changing it.

Sign in with the value after `ADMIN_PASSWORD=`. The panel keeps it in memory only. Reload the page or select **Sign out** to clear it. The admin APIs are disabled without a configured password. Never use the `VITE_` prefix for it.

## Hosting

Run `npm run build`, then `npm start` behind HTTPS. Set `ADMIN_PASSWORD` through your host's secret settings and `SCORE_FILE` to an absolute path on a persistent volume, e.g. `/data/scores.json`. The default is `~/.merge-rush/scores.json`. Keep this directory private, outside the served site. Back up both the public rankings JSON and the adjacent `.private.sqlite` database using a SQLite-aware backup or with the server stopped.

Use **one Node process** per game. Current presence and the leaderboard cache live in memory. A static-only host supports local scores, not shared rankings, contacts or analytics.

## Counting players

- Online counts distinct browsers reporting a visible game tab within 45 seconds. Playing counts browsers currently in a run, excluding menus and pauses. Visible tabs send updates on state changes and every 20 seconds. The overview refreshes every 5 seconds.
- The game assigns a random first-party browser ID. Clearing site data or changing browsers can count someone again. Daily, 7-day and 30-day periods include today in UTC. Runs count starts, not resumes. Select a day in the chart for its breakdown.
- Metrics start when tracking is enabled; previous public scores are not visitor history. Counts are estimates based on client activity. Posted scores are checked by replaying the game.
- Per-browser day records expire after 30 days; all-time counts use IDs and first/last play dates. Contacts are stored separately with no browser ID, one per optional email. Only the latest submitted display name, score and time are shown. Addresses are not verified. **Remove** deletes the contact without changing the leaderboard.

## Checks

Run `npm test` and `npm run test:browser`. Browser tests use their own storage and password. On non-Windows machines install Playwright Chromium with `npx playwright install chromium`.
