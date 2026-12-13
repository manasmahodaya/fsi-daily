# Daily Instagram carousel

`daily-carousel.js` turns the free FSI Daily brief into a 4–7 slide Instagram carousel:
a cover slide, one slide per story, and a closing slide that sends readers to the app.
The caption lists each story's headline and source.

```bash
node social/daily-carousel.js --out /tmp/fsi-post          # render only (slides + caption.txt)
node social/daily-carousel.js --out /tmp/fsi-post --post   # render and publish through Composio
```

- **Slide content:** slides only repeat each headline and source as the original publisher
  wrote them. The app holds the links, analysis and India impact.
- **Retries:** the brief is fetched from `/.netlify/functions/brief`, up to 6 times, 30 seconds apart.
- **Duplicates:** it posts at most once per IST day. It skips if a recent post's caption already
  starts with `FSI Daily · <date>`.
- **Repeat stories:** stories already sent on an earlier day are left out, so a slow news day
  doesn't repeat yesterday's headlines. The carousel and the newsletter each keep their own
  history in `~/.fsi-daily/seen.json` (or `$FSI_SEEN_FILE`), pruned after 30 days. A rerun on
  the same day gets the same stories.
- **Exit codes:**
  - 0: posted, already posted, or rendered
  - 2: nothing to post (brief down, or fewer than 2 new stories)
  - 1: Instagram/Composio error
- **Needs:**
  - Playwright with Chromium
  - the Composio CLI, signed in (or `COMPOSIO_USER_API_KEY`), with Instagram connected
  - network access to `fsidaily.netlify.app` and the `*.composio.dev` hosts

A scheduled task runs it every day at 12 PM IST.

## Draft posts on chosen days

`social/schedule.json` maps an IST date to a post in `social/posts/<id>.json`, which holds a
`caption` and 2–10 `slides`. Each slide can have `kicker`, `title`, `body`, `list` and `accent`.
On a scheduled date, the daily run posts that draft instead of the brief carousel.
Every other date gets the brief.

Preview a scheduled day:

```bash
node social/daily-carousel.js --out /tmp/x --date 2026-12-09
```

Drafts must be ready to post as written: no placeholders, and only claims the app actually delivers.

## Daily Substack issue (emailed to the owner)

Substack has no publishing API, so `newsletter.js` builds the day's issue and a scheduled run
emails it to the owner's Gmail at about 11 AM IST. The issue has a title, a subtitle, and the 3 free
stories, each with its summary and source link, ending with the app link. The owner pastes it
into Substack and publishes.

```bash
node social/newsletter.js --out /tmp/fsi-newsletter   # writes issue.json: subject, title, subtitle, html, text
```

It exits with code 2 and sends nothing if the brief is unavailable or has fewer than 2 stories.
