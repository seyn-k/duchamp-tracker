// Builds data/builds.json for the duchamp (POCO X6 Pro 5G / Redmi K70E) tracker.
//
// Sources:
//  1. XiaomiTime "HyperOS Updates Download" public Telegram channel (@miui_download),
//     read through its public web preview (t.me/s/...). It posts both #internal
//     (builds detected on Xiaomi's update server, not downloadable) and #release builds.
//  2. XiaomiFirmwareUpdater miui-updates-tracker data/latest.yml on GitHub: the latest
//     official Recovery/Fastboot ROM per region, with size, MD5 and direct CDN link.
//  3. Tech Mukul's public Telegram channel (@tech_mukul): rollout stage of each release
//     ("Stable Update Ready", "Mi Pilot Release" = beta testers first, "Public/Full Release"),
//     security patch, package size and direct download links.
//  4. Xiaomi's own update server (the API the phone's updater app calls), asked anonymously
//     like a phone on an older build. It answers with the build that is rolled out to every
//     phone in that region; builds still in a staged or Mi Pilot rollout are not offered.
//
// Nothing is written unless both Telegram channels (1, 3) and Xiaomi's server (4) were checked
// in full. If either check fails after retries, the script exits with code 1 and the old data stays.
//
// Usage: node scripts/update.mjs            (Node 18+; no dependencies)

import { CUSTOM, scrapeCustom } from './custom.mjs';
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import crypto from 'node:crypto';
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
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) });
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
function parsePage(html, channel = CHANNEL) {
  const posts = [];
  // Channel names in data-post keep their own capitalisation (e.g. TECH_MUKUL).
  const chunks = html.split(new RegExp(`data-post="${channel}/`, 'i')).slice(1);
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
  let parsed = 0;
  const take = posts => {
    let fresh = 0;
    for (const p of posts) {
      const b = toBuild(p);
      if (!b) continue;
      parsed++;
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
  if (!parsed) throw new Error('no duchamp posts could be read (page blocked or format changed)');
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

/* ---------- Tech Mukul: rollout stages ---------- */
const MUKUL = 'tech_mukul';
const MUKUL_QUERIES = [
  '#Duchamp', '#POCOX6Pro', '#REDMIK70E',
  ...['V', 'W', 'X', 'Y'].flatMap(l => REGIONS.map(r => `${l}NL${r}XM`)),
];
const MUKUL_PAGES = 3;
const MONTH = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// "Status: Mi Pilot Release" / "Public Release" / "Full Release", or a "Stable Update Ready" post.
// NL in the version suffix is duchamp's device code, so any OS…?NL??XM version is a duchamp build.
function toStage(p) {
  const v = p.text.match(/\b(OS\d+\.\d+\.\d+\.\d+\.([A-Z])NL([A-Z]{2})XM)\b/);
  if (!v) return null;
  const [, version, letter, rc] = v;
  const status = (p.text.match(/Status:\s*([^\n]+)/) || [])[1] || '';
  const stage = /Update Ready|\bREADY\b/.test(p.text) && !/Update Released/i.test(p.text) ? 'ready'
    : /Mi Pilot/i.test(status) ? 'pilot'
    : /(Public|Full|Stable) Release/i.test(status) ? 'public'
    : null;
  if (!stage) return null;
  const rel = p.text.match(/Release:\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/);
  const date = rel && MONTH[rel[2].toLowerCase()]
    ? `${rel[3]}-${String(MONTH[rel[2].toLowerCase()]).padStart(2, '0')}-${rel[1].padStart(2, '0')}`
    : p.postedAt?.slice(0, 10) ?? null;
  const roms = [];
  for (const l of p.links) {
    const m = /^(Recovery|Fastboot) ROM$/i.exec(l.label);
    if (m && /\.(zip|tgz)(\?|$)/.test(l.href)) roms.push({ method: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), link: l.href });
  }
  // Prefer the cdnorg "Mirror" link (Xiaomi's main CDN) when the post has one.
  for (const r of roms) {
    const file = r.link.split('/').pop();
    const mirror = p.links.find(l => /^Mirror$/i.test(l.label) && l.href.endsWith('/' + file));
    if (mirror) r.link = mirror.href;
  }
  return {
    id: p.id,
    url: `https://t.me/${MUKUL}/${p.id}`,
    postedAt: p.postedAt,
    date,
    region: (REGION[rc] || [rc])[0],
    version,
    android: (p.text.match(/Android:\s*([\d.]+)/) || [])[1] || ANDROID[letter] || null,
    stage,
    status: stage === 'ready' ? 'Stable Update Ready' : status.trim(),
    patch: ((p.text.match(/Security Patch:\s*([A-Za-z]+ \d{4})/) || [])[1]) || null,
    size: ((p.text.match(/package size:\s*([\d.]+\s*[KMG]B)/i) || [])[1]) || null,
    roms,
    changelogUrl: (p.links.find(l => /t\.me\/TECH_MUKUL\/\d+/i.test(l.href) && /Changelog/i.test(p.text)) || {}).href || null,
  };
}

async function scrapeMukul(known) {
  const posts = new Map(known.map(b => [b.id, b]));
  const startSize = posts.size;
  let parsed = 0;
  for (const q of MUKUL_QUERIES) {
    let before = null;
    for (let page = 1; page <= MUKUL_PAGES; page++) {
      const url = `https://t.me/s/${MUKUL}?q=${encodeURIComponent(q)}${before ? `&before=${before}` : ''}`;
      const { posts: raw, before: next } = parsePage(await get(url), MUKUL);
      let hits = 0;
      for (const p of raw) { const b = toStage(p); if (b) { hits++; parsed++; posts.set(b.id, b); } }
      if (hits) console.log(`  tech_mukul q="${q}" page ${page}: ${hits} duchamp posts`);
      await sleep(700);
      if (!next || next === before) break;
      before = next;
    }
  }
  if (!parsed) throw new Error('no duchamp posts could be read (page blocked or format changed)');
  console.log(`Tech Mukul: ${posts.size} duchamp posts (${posts.size - startSize} new)`);
  return [...posts.values()].sort((a, b) => b.id - a.id);
}

/* ---------- Xiaomi's update server ---------- */
// Anonymous request format of the HyperOS updater app, as implemented in the GPL-3.0
// app https://github.com/Tim0320/Updater. The key and IV are the app's fixed public
// defaults for requests without a Xiaomi account; no login or user data is sent.
const OTA_URL = 'https://update.miui.com/updates/miotaV3.php';
const OTA_KEY = Buffer.from('miuiotavalided11');
const OTA_IV = Buffer.from('0102030405060708');
const SERVER_REGIONS = ['MI', 'EU', 'IN', 'ID', 'RU', 'TW', 'CN'];
const otaEncrypt = s => {
  const c = crypto.createCipheriv('aes-128-cbc', OTA_KEY, OTA_IV);
  return Buffer.concat([c.update(s), c.final()]).toString('base64url');
};
const otaDecrypt = s => {
  const d = crypto.createDecipheriv('aes-128-cbc', OTA_KEY, OTA_IV);
  return Buffer.concat([d.update(Buffer.from(s, 'base64')), d.final()]).toString();
};
const vkey = v => (v.match(/^OS(\d+)\.(\d+)\.(\d+)\.(\d+)/) || []).slice(1).map(Number);
const vcmp = (a, b) => { const x = vkey(a), y = vkey(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };

async function askServerRaw(...args) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await askServerOnce(...args);
    } catch (e) {
      if (attempt === 3) throw new Error(`${args[2]}: ${e.message}`);
      await sleep(3000 * attempt);
    }
  }
}
async function askServerOnce(codename, rc, version) {
  const letter = (version.match(/\.([A-Z])NL/) || [])[1];
  const body = JSON.stringify({
    b: 'F', c: ANDROID[letter], d: codename, f: '1', id: '', l: codename.includes('_global') ? 'en_US' : 'zh_CN',
    ov: version, p: codename, pn: codename, r: rc, security: '', token: '', unlock: '0', v: `MIUI-${version}`,
  });
  const res = await fetch(OTA_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: new URLSearchParams({ q: otaEncrypt(body), t: '', s: '1' }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = JSON.parse(otaDecrypt(await res.text()));
  if (j.Code?.code !== 2000) throw new Error(`server code ${j.Code?.code} ${j.Code?.message || ''}`);
  return j;
}
const askServer = async (...a) => (await askServerRaw(...a)).LatestRom || null;
const romRecord = (region, codename, rom, now) => ({
  region, codename, version: rom.version,
  android: String(rom.codebase || '').replace(/\.0$/, '') || ANDROID[(rom.version.match(/\.([A-Z])NL/) || [])[1]],
  method: 'Recovery', link: `https://cdnorg.d.miui.com/${rom.version}/${rom.filename.split('?')[0]}`,
  size: rom.filesize || null, md5: rom.md5 || null,
  changelog: Object.entries(rom.changelog || {}).map(([k, v]) => `[${k}]\n${(v.txt || []).join('\n')}`).join('\n\n'),
  firstSeen: now, lastSeen: now,
});

// The server also describes the build a phone says it is running (CurrentRom), including Mi Pilot
// and staged builds it would not offer. "Ready" and internal builds get the same empty answer as a
// version that does not exist. So try the likely next version numbers above the build every phone
// gets; an answer means the build has left "ready" and is going to a limited group of phones.
const MAX_PROBES = 18; // per region and run
const letterOf = Object.fromEntries(Object.entries(ANDROID).map(([l, a]) => [Number(a) - 13, l])); // HyperOS 3 -> W
function probeCandidates(rc, base, numbers) {
  const [major] = vkey(base);
  const list = [];
  const add = (M, n) => { if (letterOf[M] && !list.some(c => c[0] === M && c[1] === n)) list.push([M, n]); };
  // Numbers other posts mention for this region first, then the next few in each numbering series
  // (OS3.0.10.0 and OS3.0.305.0 are separate series), then the first builds of the next HyperOS.
  for (const [r, M, n] of numbers) if (r === rc && M >= major) add(M, n);
  const own = numbers.filter(([r, M]) => r === rc && M === major).map(x => x[2]).concat(vkey(base)[2]);
  for (const series of [own.filter(n => n < 100), own.filter(n => n >= 100)]) {
    if (series.length) for (let i = 1; i <= 3; i++) add(major, Math.max(...series) + i);
  }
  // No OS3.0.3xx-style build known here yet: cover the range other regions have reached.
  const others = numbers.filter(([, M]) => M === major).map(x => x[2]).filter(n => n >= 100);
  if (others.length && !own.some(n => n >= 100)) for (let n = Math.max(...others) + 1; n >= Math.min(...others); n--) add(major, n);
  for (let n = 1; n <= 3; n++) add(major + 1, n);
  for (const [, M, n] of numbers) if (M === major) add(M, n);
  return list.map(([M, n]) => `OS${M}.0.${n}.0.${letterOf[M]}NL${rc}XM`).filter(v => vcmp(v, base) > 0).slice(0, MAX_PROBES);
}

async function probeServer(offered, mentioned, previous) {
  const byKey = new Map(previous.map(s => [`${s.region}|${s.version}`, s]));
  const now = new Date().toISOString();
  const numbers = mentioned
    .map(b => /^OS(\d+)\.0\.(\d+)\.0\.[A-Z]NL([A-Z]{2})XM$/.exec(b.version)).filter(Boolean)
    .map(m => [m[3], Number(m[1]), Number(m[2])]).sort((a, b) => b[1] - a[1] || b[2] - a[2]);
  let asked = 0;
  for (const rc of SERVER_REGIONS) {
    const [region, codename] = REGION[rc];
    const base = offered.find(o => o.region === region)?.version;
    if (!base) continue;
    for (const v of probeCandidates(rc, base, numbers)) {
      if (byKey.has(`${region}|${v}`)) continue;
      asked++;
      const rom = (await askServerRaw(codename, rc, v)).CurrentRom;
      if (rom?.version === v && rom.filename) {
        byKey.set(`${region}|${v}`, romRecord(region, codename, rom, now));
        console.log(`  probe ${region}: found ${v}, not offered to every phone`);
      }
      await sleep(700);
    }
  }
  console.log(`Xiaomi server probe: ${asked} versions tried, ${byKey.size} limited builds known`);
  return [...byKey.values()].sort((a, b) => b.firstSeen.localeCompare(a.firstSeen) || vcmp(b.version, a.version));
}

// For each region, start as a phone on an older build and follow the upgrades the server
// offers until it offers nothing newer. The server steps up one HyperOS version at a time,
// so the walk starts at the oldest known build of the second-newest HyperOS version.
// The end of the walk is the newest build rolled out to every phone in that region.
async function checkServer(known, previous) {
  let answered = 0;
  const byKey = new Map(previous.map(s => [`${s.region}|${s.version}`, s]));
  const now = new Date().toISOString();
  for (const rc of SERVER_REGIONS) {
    const [region, codename] = REGION[rc];
    const versions = [...new Set(known.filter(b => b.region === region && /\.[A-Z]NL[A-Z]{2}XM$/.test(b.version)).map(b => b.version))].sort(vcmp);
    if (!versions.length) continue;
    const majors = [...new Set(versions.map(v => vkey(v)[0]))].sort((x, y) => x - y);
    const startMajor = majors.length > 1 ? majors[majors.length - 2] : majors[0];
    let from = versions.find(v => vkey(v)[0] === startMajor);
    let rom = null;
    for (let step = 0; step < 6; step++) {
      const next = await askServer(codename, rc, from);
      await sleep(1200);
      if (!next?.version || next.version === from || vcmp(next.version, from) <= 0) break;
      rom = next;
      from = next.version;
    }
    if (!rom) { console.log(`  server ${region}: no upgrade offered`); continue; }
    answered++;
    const key = `${region}|${rom.version}`;
    // `current` marks the build offered now; it changes only when Xiaomi's answer changes.
    for (const [k, s] of byKey) if (s.region === region) byKey.set(k, { ...s, current: false });
    byKey.set(key, { ...romRecord(region, codename, rom, now), firstSeen: byKey.get(key)?.firstSeen || now, current: true });
    console.log(`  server ${region}: offers ${rom.version} to every phone`);
  }
  if (!answered) throw new Error('no build offered for any region (request blocked or format changed)');
  const out = [...byKey.values()].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen) || vcmp(b.version, a.version));
  console.log(`Xiaomi server: ${out.length} offered builds known`);
  return out;
}

let previous = { telegram: [], official: [] };
try {
  previous = JSON.parse(await readFile(OUT, 'utf8'));
} catch {}

// A required check failed: leave the data file untouched and fail the run.
const stop = name => e => {
  console.error(`${name} check failed: ${e.message}. Nothing was updated.`);
  process.exit(1);
};

// XiaomiFirmwareUpdater is an extra source: if it fails, its earlier entries are kept.
const [telegram, latestOfficial, mukul, custom] = await Promise.all([
  scrapeTelegram(previous.telegram || []).catch(stop('Telegram (@miui_download)')),
  fetchOfficial().catch(e => {
    console.warn(`XiaomiFirmwareUpdater fetch failed (${e.message}); keeping previous data`);
    return [];
  }),
  scrapeMukul(previous.mukul || []).catch(stop('Telegram (@tech_mukul)')),
  // Community ROMs are a side list: a failure here must not hold back HyperOS news.
  scrapeCustom(previous.custom || [], { get, parsePage, sleep, pages: previous.custom?.length ? 2 : 10 }).catch(e => {
    console.warn(`Custom ROM channel failed (${e.message}); keeping previous list`);
    return previous.custom || [];
  }),
]);
// Ask Xiaomi's server last, from versions every source agrees are public.
const publicKnown = [
  ...telegram.filter(b => b.type === 'release'),
  ...latestOfficial, ...(previous.official || []),
  ...mukul.filter(m => m.stage === 'public'),
];
const server = await checkServer(publicKnown, previous.server || []).catch(stop('Xiaomi server'));
// --backtest: probe knowing only the builds Xiaomi's server offers to every phone, write nothing.
if (process.argv.includes('--backtest')) {
  await probeServer(server, server, []);
  process.exit(0);
}
const probed = await probeServer(server, [...publicKnown, ...mukul, ...(previous.probed || [])], previous.probed || [])
  .catch(stop('Xiaomi server'));
console.log('Both checks finished: Telegram and Xiaomi server.');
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
    stages: `https://t.me/${MUKUL}`,
    server: OTA_URL,
    custom: `https://t.me/${CUSTOM}`,
  },
  telegram,
  official,
  mukul,
  server,
  probed,
  custom,
};

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(data, null, 1));
console.log(`Wrote ${OUT}`);
