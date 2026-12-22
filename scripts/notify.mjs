// Posts newly found duchamp builds to a Telegram chat or channel.
// Usage: node scripts/notify.mjs <previous builds.json> <current builds.json>
// Needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID (GitHub secrets). Without them it does nothing.
// DRY_RUN=1 prints what it would send.

import { readFile } from 'node:fs/promises';

const [prevPath, currPath] = process.argv.slice(2);
const token = process.env.TELEGRAM_BOT_TOKEN;
const chat = process.env.TELEGRAM_CHAT_ID;
const MAX = 10; // never flood the chat, e.g. after a large backfill

// DRY_RUN=1 prints the alerts instead of sending them (for testing).
const dry = !!process.env.DRY_RUN;
if (!dry && (!token || !chat)) {
  console.log('Telegram alerts off: set the TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID secrets to turn them on.');
  process.exit(0);
}

const load = async p => { try { return JSON.parse(await readFile(p, 'utf8')); } catch { return null; } };
const prev = await load(prevPath);
const curr = await load(currPath);
if (!prev || !curr || !(prev.telegram || []).length) {
  console.log('No previous data to compare with; skipping alerts.');
  process.exit(0);
}

const repo = process.env.GITHUB_REPOSITORY;
const site = repo ? `https://${repo.split('/')[0].toLowerCase()}.github.io/${repo.split('/')[1]}/` : '';
const seenPosts = new Set(prev.telegram.map(b => b.id));
const seenRoms = new Set((prev.official || []).map(o => o.link));

const messages = [];
for (const b of [...curr.telegram].reverse()) {
  if (seenPosts.has(b.id)) continue;
  const kind = b.type === 'internal' ? 'New internal build' : b.type === 'release' ? 'New release' : 'New build';
  messages.push([
    `${kind} · POCO X6 Pro / Redmi K70E (duchamp)`,
    `${b.version} · ${b.region} · Android ${b.android} · ${b.date}`,
    b.type === 'internal' ? 'Test build seen on Xiaomi\'s server. Not downloadable.' : '',
    b.link ? `${b.method || ''} ROM: ${b.link}`.trim() : '',
    `Source: ${b.url}`,
    site ? `Tracker: ${site}` : '',
  ].filter(Boolean).join('\n'));
}
// Tech Mukul stage posts (ready / Mi Pilot / public). Skip on the first run that has this source.
const seenStages = new Set((prev.mukul || []).map(m => m.id));
const STAGE = { ready: 'Stable build ready (not rolling out yet)', pilot: 'Mi Pilot release (beta testers first)', public: 'Public release' };
if ((prev.mukul || []).length) for (const m of [...(curr.mukul || [])].reverse()) {
  if (seenStages.has(m.id)) continue;
  messages.push([
    `${STAGE[m.stage]} · POCO X6 Pro / Redmi K70E (duchamp)`,
    `${m.version} · ${m.region} · Android ${m.android} · ${m.date}`,
    m.patch ? `Security patch: ${m.patch}` : '',
    ...m.roms.map(r => `${r.method} ROM: ${r.link}`),
    `Source: ${m.url}`,
    site ? `Tracker: ${site}` : '',
  ].filter(Boolean).join('\n'));
}
// Limited builds found by trying version numbers on Xiaomi's server. Skip on the first run with this source.
const seenProbed = new Set((prev.probed || []).map(s => `${s.region}|${s.version}`));
if ((prev.probed || []).length) for (const s of curr.probed || []) {
  if (seenProbed.has(`${s.region}|${s.version}`)) continue;
  messages.push([
    `Found on Xiaomi's server · duchamp ${s.region}`,
    `${s.version} · Android ${s.android}. Limited rollout, not offered to every phone yet.`,
    `Recovery ROM: ${s.link}`,
    site ? `Tracker: ${site}` : '',
  ].filter(Boolean).join('\n'));
}
// Xiaomi's server started offering a build to every phone. Skip on the first run that has this source.
const seenServer = new Set((prev.server || []).map(s => `${s.region}|${s.version}`));
if ((prev.server || []).length) for (const s of curr.server || []) {
  if (seenServer.has(`${s.region}|${s.version}`)) continue;
  messages.push([
    `Now rolled out to every phone · duchamp ${s.region}`,
    `${s.version} · Android ${s.android}${s.size ? ` · ${s.size}` : ''}`,
    `Recovery ROM: ${s.link}`,
    s.md5 ? `MD5: ${s.md5}` : '',
    site ? `Tracker: ${site}` : '',
  ].filter(Boolean).join('\n'));
}
for (const o of curr.official || []) {
  if (seenRoms.has(o.link)) continue;
  messages.push([
    `New official ${o.method} ROM · duchamp ${o.region}`,
    `${o.version} · ${o.size} · ${o.date}`,
    `Download: ${o.link}`,
    `MD5: ${o.md5}`,
    site ? `Tracker: ${site}` : '',
  ].filter(Boolean).join('\n'));
}

if (!messages.length) { console.log('No new builds to announce.'); process.exit(0); }
const send = messages.slice(0, MAX);
if (messages.length > MAX) send.push(`…and ${messages.length - MAX} more. See ${site || 'the tracker'}`);

if (dry) { console.log(send.join('\n---\n')); process.exit(0); }
let failed = 0;
for (const text of send) {
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
  });
  if (!res.ok) { failed++; console.warn(`Telegram sendMessage failed: HTTP ${res.status}`); }
  await new Promise(r => setTimeout(r, 1100)); // stay under Telegram's per-chat rate limit
}
console.log(`Sent ${send.length - failed} of ${send.length} alerts.`);
