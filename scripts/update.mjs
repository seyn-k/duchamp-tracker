// Builds data/builds.json for the duchamp (POCO X6 Pro 5G / Redmi K70E) tracker.
//
// Sources:
//  1. XiaomiTime "HyperOS Updates Download" public Telegram channel (@miui_download),
//     read through its public web preview (t.me/s/...). It posts both #internal
//     (builds detected on Xiaomi's update server, not downloadable) and #release builds.
//  2. XiaomiFirmwareUpdater miui-updates-tracker data/latest.yml on GitHub: the latest
//     official Recovery/Fastboot ROM per region, with size, MD5 and direct CDN link.
//
// Usage: node scripts/update.mjs            (Node 18+; no dependencies)

import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'data', 'builds.json');
const CHANNEL = 'miui_download';
// Telegram's preview search returns only the ~22 newest hits per query, so query each
// build suffix separately: <letter>NL<region>XM, e.g. XNLMIXM = HyperOS 4 Global.
// Letters: U = Android 14, V = 15, W = 16, X = 17, Y = 18.
const REGIONS = ['MI', 'EU', 'IN', 'ID', 'RU', 'TW', 'CN', 'JP'];
const QUERIES = [
  'K70E',
  'X6 Pro',
  'K70E internal',
  ...['U', 'V', 'W', 'X', 'Y'].flatMap(l => REGIONS.map(r => `${l}NL${r}XM`)),
];
const MAX_PAGES = 5; // per query; each page holds up to 20 posts
// Optional: also walk the whole channel back N days (about 7 pages a day): --backfill=N
const BACKFILL_DAYS = Number((process.argv.find(a => a.startsWith('--backfill=')) || '=0').split('=')[1]) || 0;
const XFU_LATEST =
  'https://raw.githubusercontent.com/XiaomiFirmwareUpdater/miui-updates-tracker/master/data/latest.yml';
const XFU_RSS = 'https://raw.githubusercontent.com/XiaomiFirmwareUpdater/miui-updates-tracker/master/rss/duchamp.xml';
const UA ='Mozilla/5.0 (compatible; duchamp-tracker/1.0)';

const sleep = ms => new Promise(r => setTimeout(r, ms));

function decode(s) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

const toText = html => decode(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''));

async function get(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.ok) return await res.text();
      if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status}`);
      console.warn(`  ${url} -> HTTP ${res.status}, retry ${attempt}`);
    } catch (e) {
      if (attempt === 3) throw e;
      console.warn(`  ${url} -> ${e.message}, retry ${attempt}`);
    }
    await sleep(2000 * attempt);
  }
  throw new Error(`Failed: ${url}`);
}

// Parse one t.me/s/ page into raw posts.
function parsePage(html) {
  const posts = [];
  const chunks = html.split(`data-post="${CHANNEL}/`).slice(1);
  for (const chunk of chunks) {
    const id = Number(chunk.slice(0, chunk.indexOf('"')));
    const textMatch = chunk.match(/class="tgme_widget_message_text js-message_text"[^>]*>([\s\S]*?)<\/div>/);
    const timeMatch = chunk.match(/<time datetime="([^"]+)"/);
    if (!id || !textMatch) continue;
    const links = [...textMatch[1].matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => ({
      // Some older posts carry double-escaped hrefs ("&amp;amp;").
      href: decode(decode(m[1])),
      label: toText(m[2]).trim(),
    }));
    posts.push({ id, postedAt: timeMatch ? timeMatch[1] : null, text: toText(textMatch[1]), links });
  }
  const more = html.match(/class="tme_messages_more[^"]*"[^>]*data-before="(\d+)"/);
  return { posts, before: more ? Number(more[1]) : null };
}

// Region code inside the version (e.g. OS4.0.1.0.XNL[MI]XM) -> region name and codename.
const REGION = {
  MI: ['Global', 'duchamp_global'],
  EU: ['EEA', 'duchamp_eea_global'],
  IN: ['India', 'duchamp_in_global'],
  ID: ['Indonesia', 'duchamp_id_global'],
  RU: ['Russia', 'duchamp_ru_global'],
  TW: ['Taiwan', 'duchamp_tw_global'],
  JP: ['Japan', 'duchamp_jp_global'],
  TR: ['Turkey', 'duchamp_tr_global'],
  CN: ['China', 'duchamp'],
};
// Android version from the version's letter: OS1 U = 14, OS2 V = 15, OS3 W = 16, OS4 X = 17.
const ANDROID = { U: '14', V: '15', W: '16', X: '17', Y: '18', Z: '19' };

// Turn a raw post into a build record, or null if it is not a duchamp build post.
// Handles the current format
//   "POCO X6 Pro, Redmi K70E - Global - OS4.0.1.0.XNLMIXM (Android 17)" + "#release #duchamp_global"
// and the 2024-25 format
//   "POCO X6 Pro/Redmi K70E - Global Stable - OS1.0.8.0.UNLMIXM" + "#duchamp #global".
function toBuild(p) {
  const lines = p.text.split('\n').map(l => l.trim());
  const head = lines[0].match(/^(.+?) - (.+?)(?: -)? (OS\d[\w.]*?\.([A-Z])NL([A-Z]{2})XM(?:\.[A-Z]+)?)(?: \(Android ([\d.]+)\))?\s*$/);
  if (!head || !/#duchamp\b|#duchamp_/.test(p.text)) return null;
  const [, device, regionText, version, letter, rc, androidTag] = head;
  const region = REGION[rc] || [regionText.replace(/\s+(Stable|Beta)$/i, ''), null];
  const type = /#internal\b/.test(p.text)
    ? 'internal'
    : /#release\b/.test(p.text) || /\bStable$/i.test(regionText)
      ? 'release'
      : /#beta\b|\bBeta$/i.test(p.text)
        ? 'beta'
        : 'other';
  const iso = p.text.match(/(\d{4})\/(\d{2})\/(\d{2})/);
  const dmy = !iso && p.text.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  const day = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : null;
  const rom = p.links.find(l => /\b(recovery|fastboot)\b.*rom/i.test(l.label));
  let changelog = '';
  const ci = lines.findIndex(l => /^.?Changelog:/.test(l) || l.endsWith('Changelog:'));
  if (ci >= 0) {
    const rest = [];
    for (const l of lines.slice(ci + 1)) {
      if (/@miui_download|@xiaomiui/.test(l)) break;
      rest.push(l);
    }
    changelog = rest.join('\n').trim();
  }
  return {
    id: p.id,
    url: `https://t.me/${CHANNEL}/${p.id}`,
    postedAt: p.postedAt,
    date: day ? day.join('-') : p.postedAt?.slice(0, 10) ?? null,
    device: device.trim(),
    region: region[0],
    version,
    android: androidTag || ANDROID[letter] || null,
    codename: region[1] || (p.text.match(/#(duchamp(?:_[a-z]+)*)/) || [])[1] || 'duchamp',
    type,
    method: rom ? (/fastboot/i.test(rom.label) ? 'Fastboot' : 'Recovery') : null,
    link: rom ? rom.href : null,
    changelog,
  };
}

async function scrapeTelegram(known) {
  const builds = new Map(known.map(b => [b.id, b]));
  const startSize = builds.size;
  const take = posts => {
    let fresh = 0;
    for (const p of posts) {
      const b = toBuild(p);
      if (!b) continue;
      if (!builds.has(b.id)) fresh++;
      builds.set(b.id, b);
    }
    return fresh;
  };
  for (const q of QUERIES) {
    let before = null;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = `https://t.me/s/${CHANNEL}?q=${encodeURIComponent(q)}${before ? `&before=${before}` : ''}`;
      const { posts, before: next } = parsePage(await get(url));
      const fresh = take(posts);
      if (posts.length) console.log(`  q="${q}" page ${page}: ${posts.length} hits, ${fresh} new`);
      await sleep(700);
      if (!next || next === before) break;
      before = next;
    }
  }
  if (BACKFILL_DAYS > 0) {
    const stop = Date.now() - BACKFILL_DAYS * 864e5;
    let before = null;
    for (let page = 1; ; page++) {
      const url = `https://t.me/s/${CHANNEL}${before ? `?before=${before}` : ''}`;
      const { posts } = parsePage(await get(url));
      if (!posts.length) break;
      const fresh = take(posts);
      const oldest = posts.reduce((a, p) => (p.id < a.id ? p : a));
      if (page % 25 === 0 || fresh) console.log(`  backfill page ${page}: down to ${oldest.postedAt}, ${fresh} new`);
      if (!oldest.postedAt || Date.parse(oldest.postedAt) < stop || oldest.id <= 1) break;
      before = oldest.id;
      await sleep(700);
    }
  }
  console.log(`Telegram: ${builds.size} builds (${builds.size - startSize} new)`);
  return [...builds.values()].sort((a, b) => b.id - a.id);
}

// latest.yml is a flat list of maps: "- key: value" then "  key: value".
function parseLatestYml(yml) {
  const items = [];
  let cur = null;
  for (const raw of yml.split('\n')) {
    const m = raw.match(/^(- |  )([a-z0-9_]+): ?(.*)$/);
    if (!m) continue;
    if (m[1] === '- ') items.push((cur = {}));
    if (!cur) continue;
    cur[m[2]] = m[3].replace(/^'(.*)'$/, '$1').replace(/^"(.*)"$/, '$1');
  }
  return items;
}

// The per-device RSS feed carries the changelog that latest.yml lacks; key it by download link.
async function fetchChangelogs() {
  const xml = await get(XFU_RSS);
  const map = new Map();
  for (const item of xml.split('<item>').slice(1)) {
    const link = (item.match(/<link>([^<]+)<\/link>/) || [])[1];
    const desc = decode((item.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || '');
    const log = (desc.match(/Changelog:<\/b><br>([\s\S]*?)<\/p>/) || [])[1];
    if (link && log) map.set(decode(link), toText(log).trim());
  }
  return map;
}

async function fetchOfficial() {
  const logs = await fetchChangelogs().catch(e => {
    console.warn(`XiaomiFirmwareUpdater RSS failed (${e.message}); no changelogs this run`);
    return new Map();
  });
  const all = parseLatestYml(await get(XFU_LATEST));
  const mine = all
    .filter(i => /^duchamp(_|$)/.test(i.codename || ''))
    .map(i => ({
      codename: i.codename,
      name: i.name,
      region: (i.name || '').replace(/^(POCO X6 Pro 5G|Redmi K70E)\s*/, '') || 'China',
      version: i.version,
      android: i.android,
      branch: i.branch,
      method: i.method,
      date: i.date,
      size: i.size,
      md5: i.md5,
      link: i.link,
      changelog: logs.get(i.link) || '',
    }));
  console.log(`XiaomiFirmwareUpdater: ${mine.length} official ROM entries`);
  return mine;
}

let previous = { telegram: [], official: [] };
try {
  previous = JSON.parse(await readFile(OUT, 'utf8'));
} catch {}

const [telegram, latestOfficial] = await Promise.all([
  scrapeTelegram(previous.telegram || []).catch(e => {
    console.warn(`Telegram scrape failed (${e.message}); keeping previous data`);
    return previous.telegram || [];
  }),
  fetchOfficial().catch(e => {
    console.warn(`XiaomiFirmwareUpdater fetch failed (${e.message}); keeping previous data`);
    return [];
  }),
]);
// latest.yml only holds the newest ROM per region and type: keep older ones from earlier runs.
const officialByLink = new Map((previous.official || []).map(o => [o.link, o]));
for (const o of latestOfficial) officialByLink.set(o.link, o);
const official = [...officialByLink.values()].sort((a, b) => b.date.localeCompare(a.date));

const data = {
  generatedAt: new Date().toISOString(),
  device: { codename: 'duchamp', names: ['POCO X6 Pro 5G', 'Redmi K70E'] },
  sources: {
    telegram: `https://t.me/${CHANNEL}`,
    official: XFU_LATEST,
  },
  telegram,
  official,
};

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(data, null, 1));
console.log(`Wrote ${OUT}`);
