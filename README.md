# duchamp update tracker

Tracks HyperOS builds for **duchamp** (POCO X6 Pro 5G / Redmi K70E): internal test builds detected on Xiaomi's update server, public releases, and the latest official ROM downloads, for every region (Global, EEA, India, Indonesia, Russia, Taiwan, China).

**Live site:** https://seyn-k.github.io/duchamp-tracker/

The [Update data and deploy](.github/workflows/update.yml) workflow is scheduled every hour. GitHub skips or delays some scheduled runs when it is busy, so gaps of 2 to 3 hours can still happen. In practice it ran only about 3 times a day, so an outside timer also starts the workflow about every 15 minutes.

### Outside timer

A [cron-job.org](https://cron-job.org) job sends this request about every 15 minutes:

- `POST https://api.github.com/repos/seyn-k/duchamp-tracker/actions/workflows/update.yml/dispatches`
- Headers: `Accept: application/vnd.github+json`, `Authorization: Bearer <token>`, `X-GitHub-Api-Version: 2022-11-28`, `Content-Type: application/json`
- Body: `{"ref":"main"}`. GitHub answers `204 No Content` when it works.

The token is a fine-grained personal access token limited to this repository, with only the **Actions: Read and write** permission. It can start and cancel workflow runs here and nothing else. When it expires, the timer gets `401` and the site falls back to GitHub's own schedule: create a new token and paste it into the cron-job.org job. The workflow's concurrency setting queues overlapping runs, so a timer run and a scheduled run never clash. It collects new builds, commits `data/builds.json` only when a build was added or changed, and redeploys the site to GitHub Pages. Start it by hand from the Actions tab with "Run workflow". GitHub pauses scheduled workflows after 60 days without repository activity; if that happens, re-enable it in the Actions tab.

## Features

- **Is my phone up to date?** Paste the HyperOS version from Settings › About phone. The page reads the region from the version suffix and compares it with that region's newest release. It links the ROM, says how many releases behind you are, and flags HyperOS internal testing for your region.
- **What's new**: the last 5 changes. **How long updates take**: days from Ready to public release per region, from Tech Mukul's post dates. The header shows when Telegram and Xiaomi's server were last checked, with a warning after 6 hours.
- **My region** is saved in the browser (localStorage, nothing leaves the device). It pins that region to the top of the board, starts the build log on it, and lets the chat answer "I need rom" without asking.
- **Security patch level** per region, read from release changelogs ("Updated the security patch to August 2026"). Red when the newest release's patch is more than 3 months old. "or newer" means the newest release's changelog does not state the patch, so an older release's month is shown.
- **Ask** help chat: rule-based, answers from the page's own data (ROM links, update status, version checks, changelogs, flashing steps, MD5 checks, region codes, patch levels). No AI service.
- **Installable app (PWA).** On Android Chrome use "Install app" in the header or the browser menu's "Add to Home screen". `sw.js` caches the page, data and fonts, network first, so the installed app opens offline with the last data it saw.
- **Alerts.** Every deploy writes `feed.xml`, an RSS feed of the newest 60 builds, for any feed reader. Optional Telegram alerts: see below.

## Telegram alerts (optional)

The workflow posts each new build to a Telegram chat or channel once two repository secrets exist. Until then the step logs "Telegram alerts off" and does nothing.

1. In Telegram, message @BotFather, send `/newbot`, and copy the bot token it gives you.
2. Create a channel, add the bot as an administrator with permission to post, and note the channel's public name, for example `@duchamp_builds`.
3. In the GitHub repo open Settings › Secrets and variables › Actions and add `TELEGRAM_BOT_TOKEN` (the token) and `TELEGRAM_CHAT_ID` (for example `@duchamp_builds`).

At most 10 messages go out per run. Test the detection locally without sending anything: `DRY_RUN=1 node scripts/notify.mjs old.json data/builds.json`.

## Data sources

| Data | Source | How |
| --- | --- | --- |
| Internal builds (`#internal`) and releases (`#release`) | [HyperOS Updates Download by XiaomiTime](https://t.me/miui_download), public Telegram channel | `scripts/update.mjs` reads the channel's public web preview (`t.me/s/miui_download?q=…`) |
| Latest official Recovery / Fastboot ROM per region, size, MD5, changelog | [XiaomiFirmwareUpdater/miui-updates-tracker](https://github.com/XiaomiFirmwareUpdater/miui-updates-tracker) (`data/latest.yml`, `rss/duchamp.xml`) | `scripts/update.mjs`, plus a live re-check from the page when the host allows it |
| Rollout stage (Ready, Mi Pilot, Public), security patch, OTA size, direct ROM links | [Tech Mukul](https://t.me/tech_mukul), public Telegram channel | `scripts/update.mjs` searches `#Duchamp`, `#POCOX6Pro`, `#REDMIK70E` and each `?NL??XM` suffix, and keeps posts whose version has duchamp's `NL` device code |

| Build rolled out to every phone, with ROM link, size, MD5, changelog | Xiaomi's own update server (`update.miui.com/updates/miotaV3.php`) | `scripts/update.mjs` sends the updater app's anonymous request (format from the GPL-3.0 app [Tim0320/Updater](https://github.com/Tim0320/Updater)) as a phone on an older build, and follows the offered upgrades until none is newer. No account or user data is sent. |

The script also tries the likely next version numbers per region (at most 18). The server describes a Mi Pilot or staged build when asked by exact version, but gives "Ready" and internal builds the same empty answer as a version that does not exist. `node scripts/update.mjs --backtest` runs this knowing only the builds the server offers to every phone, and writes nothing.

Xiaomi's server does not offer staged or Mi Pilot builds to a phone with no account, so its answer is the build every phone gets. When it is older than the newest public release, the board says the release is "still rolling out in stages". Xiaomi may change or block this request at any time.

Every scheduled run checks both Telegram channels and Xiaomi's server before it updates anything. If either check fails after three tries, the run fails and nothing is committed, announced or deployed; the site keeps its last checked data and its "Checked" time. A code push deploys the page with the newest data already checked (live or committed).

Stages, from Tech Mukul: **Ready** ("Stable Update Ready") means Xiaomi has finished a stable build but is not rolling it out. **Mi Pilot** means it goes to beta testers first. **Release** means everyone can get it. A release with no Tech Mukul post is counted as public. duchamp has no separate public beta channel.

An internal build cannot be downloaded. Xiaomi may change, delay or drop it before release.

## Update the data

```powershell
node scripts/update.mjs
```

Needs Node 18 or later and no packages. The script merges new posts into `data/builds.json` and keeps older ones, so history grows with each run.

Telegram's preview search returns only about 22 hits per query. The script runs one query per build suffix (for example `XNLMIXM` = HyperOS 4 Global), so each region and HyperOS version keeps its newest ~22 posts. To also walk the whole channel back N days (about 7 pages per day):

```powershell
node scripts/update.mjs --backfill=30
```

## View it

The page loads `data/builds.json`, so serve the folder over HTTP:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765/.

## Files

- `index.html`: the tracker page (no build step, no dependencies besides Google Fonts), with the checker and help chat.
- `manifest.webmanifest`, `sw.js`, `icons/`: the installable app. `python scripts/make_icons.py` redraws the icons (no dependencies).
- `scripts/feed.mjs`: writes the RSS feed from `data/builds.json`; the workflow runs it on every deploy.
- `scripts/notify.mjs`: sends Telegram alerts for builds new since the previous run.
- `data/builds.json`: generated data
- `scripts/update.mjs`: data collector

Not affiliated with Xiaomi or POCO.

## 3D phone

The header shows a Three.js phone whose display is the page's own 2D canvas (`#screen`). Without WebGL, or with data saver on, that canvas is shown flat. The source is `src/scene.js`; the site serves the built `assets/scene.js`. After changing the source, rebuild it:

```
npm install --no-save three@0.188.0 esbuild
npx esbuild src/scene.js --bundle --minify --format=esm --legal-comments=eof --outfile=assets/scene.js
```

## Version 2

`v2/` is a redesign in React and Tailwind, published at [/v2/](https://seyn-k.github.io/duchamp-tracker/v2/) next to the first version. It reads the same `data/builds.json`, so it needs no data of its own. The rules in `v2/src/lib/builds.js` copy those in `index.html`; change both together.

The workflow publishes the built files in `v2/dist`, which are committed. After changing the source, test and rebuild them:

```
cd v2
npm ci
npm test
npm run build
```

`npm run dev` starts it locally.

## Specs page

`custom.html` lists community ROMs. `scripts/custom.mjs` reads them from the public channel [@duchampupdates](https://t.me/duchampupdates) on every run and stores them as `custom` in `data/builds.json`. If that channel cannot be read, the previous list stays and the rest of the update continues.

`specs.html` compares the POCO X6 Pro 5G and Redmi K70E. The values are typed in by hand from Xiaomi's official spec pages and FAQ (linked in its footer); the update script does not touch them.
