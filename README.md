# TenUp

Mobile-first daily trivia, with server-validated answers, anonymous signed-cookie sessions, daily streaks, practice and rankings. Vercel serves the static frontend and Node API; Supabase stores game data.

## Setup

Use Node 22 or newer. Run `npm ci` and `npm test`. Configure SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, TENUP_PLAYER_COOKIE_SECRET (at least 32 characters), and CRON_SECRET in Vercel. Never expose service credentials to the browser. The database must already have the TenUp tables and RPCs referenced by api/game.js and api/_lib/server.js; the migration is not present in this repository. Verify these against the existing Supabase project before launch. The Vercel cron calls the authenticated daily challenge endpoint at 10:00 UTC and requests a rolling 90-day schedule. Populate sufficient reviewed questions before enabling public play.

## Launch checks

Check daily challenge has exactly ten unique categories and 3 easy, 4 medium, 2 hard, 1 expert; verify no unanswered answer keys appear in public responses. Complete a daily and practice round, reload midway, reject duplicate answers, verify scoring and result review, check rankings, verify a future challenge is not exposed and test cron authorization. Anonymous cookie profiles are not cross-device accounts; rankings do not guarantee one identity per person.

## Sitemaps

- /sitemap.xml is a sitemap index linking to /pages-sitemap.xml and /archive-sitemap.xml.
- When adding or substantially changing a static page, update its URL and lastmod in pages-sitemap.xml, then update the pages-sitemap lastmod in sitemap.xml.
- /archive-sitemap.xml is generated dynamically for past published daily games.

## IndexNow

The public verification key is the 32-character hexadecimal .txt file at the repository root. It must remain publicly accessible at the same URL after deployment. Deploy changes before submitting URLs.

The default is a dry run and sends nothing:

    npm run indexnow

Preview specific pages:

    npm run indexnow -- /trivia-night /trivia

After deployment, submit those pages:

    npm run indexnow -- --submit /trivia-night /trivia

Submit all static pages, optionally including the daily archive:

    npm run indexnow -- --all --submit
    npm run indexnow -- --all --include-archive --submit

IndexNow notifies participating search engines such as Bing. It does not submit URLs to Google; use Google Search Console for Google. Submitting a URL does not guarantee indexing.
