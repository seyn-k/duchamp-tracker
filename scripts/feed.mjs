// Writes an RSS 2.0 feed of the newest duchamp builds from data/builds.json.
// Usage: node scripts/feed.mjs [input=data/builds.json] [output=feed.xml] [siteUrl]
// No network access: it only reads the data file, so it runs on every deploy.

import { readFile, writeFile } from 'node:fs/promises';

const [input = 'data/builds.json', output = 'feed.xml', site = siteUrl()] = process.argv.slice(2);
const MAX_ITEMS = 60;

function siteUrl() {
  const repo = process.env.GITHUB_REPOSITORY; // "owner/name" inside GitHub Actions
  if (!repo) return 'https://seyn-k.github.io/duchamp-tracker/';
  const [owner, name] = repo.split('/');
  return `https://${owner.toLowerCase()}.github.io/${name}/`;
}

const x = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const rfc822 = iso => new Date(iso).toUTCString();

const data = JSON.parse(await readFile(input, 'utf8'));
const items = [];

for (const b of data.telegram || []) {
  const kind = b.type === 'internal' ? 'Internal build' : b.type === 'release' ? 'Release' : 'Build';
  items.push({
    guid: b.url,
    link: b.url,
    when: b.postedAt || `${b.date}T00:00:00Z`,
    title: `${kind}: ${b.version} (${b.region}, Android ${b.android})`,
    body: [
      `${kind} for POCO X6 Pro 5G / Redmi K70E (duchamp), ${b.region}.`,
      b.type === 'internal' ? 'Internal builds are test builds seen on Xiaomi\'s server; they cannot be downloaded.' : '',
      b.link ? `${b.method || ''} ROM: ${b.link}`.trim() : '',
      b.changelog ? `Changelog:\n${b.changelog}` : '',
    ].filter(Boolean).join('\n\n'),
  });
}

for (const o of data.official || []) {
  items.push({
    guid: o.link,
    link: o.link,
    when: `${o.date}T00:00:00Z`,
    title: `Official ${o.method} ROM: ${o.version} (${o.region}, ${o.size})`,
    body: [`Official ${o.method} ROM from Xiaomi's CDN.`, `MD5: ${o.md5}`, o.changelog ? `Changelog:\n${o.changelog}` : ''].filter(Boolean).join('\n\n'),
  });
}

const STAGE = { ready: 'Stable build ready (not rolling out yet)', pilot: 'Mi Pilot release (beta testers first)', public: 'Public release' };
for (const m of data.mukul || []) {
  items.push({
    guid: m.url,
    link: m.url,
    when: m.postedAt || `${m.date}T00:00:00Z`,
    title: `${m.stage === 'ready' ? 'Ready' : m.stage === 'pilot' ? 'Mi Pilot' : 'Release'}: ${m.version} (${m.region}, Android ${m.android})`,
    body: [
      `${STAGE[m.stage]} for POCO X6 Pro 5G / Redmi K70E (duchamp), ${m.region}.`,
      m.patch ? `Security patch: ${m.patch}` : '',
      m.size ? `OTA size: ${m.size}` : '',
      ...m.roms.map(r => `${r.method} ROM: ${r.link}`),
      `Source: Tech Mukul (${m.url})`,
    ].filter(Boolean).join('\n\n'),
  });
}

for (const s of data.probed || []) {
  items.push({
    guid: `${s.link}#limited`,
    link: s.link,
    when: s.firstSeen,
    title: `Found on Xiaomi's server: ${s.version} (${s.region}, Android ${s.android})`,
    body: ['Limited rollout (Mi Pilot or staged), not offered to every phone yet.', s.md5 ? `MD5: ${s.md5}` : '', `Recovery ROM: ${s.link}`].filter(Boolean).join('\n\n'),
  });
}
for (const s of data.server || []) {
  items.push({
    guid: `${s.link}#all`,
    link: s.link,
    when: s.firstSeen,
    title: `Rolled out to every phone: ${s.version} (${s.region}, Android ${s.android})`,
    body: [`Xiaomi's update server now offers this build to every ${s.region} phone.`, s.size ? `Size: ${s.size}` : '', s.md5 ? `MD5: ${s.md5}` : '', `Recovery ROM: ${s.link}`].filter(Boolean).join('\n\n'),
  });
}

items.sort((a, b) => b.when.localeCompare(a.when));
const top = items.slice(0, MAX_ITEMS);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>duchamp update tracker</title>
<link>${x(site)}</link>
<atom:link href="${x(site + 'feed.xml')}" rel="self" type="application/rss+xml"/>
<description>HyperOS internal builds and releases for the POCO X6 Pro 5G / Redmi K70E (duchamp).</description>
<language>en</language>
<lastBuildDate>${rfc822(data.generatedAt)}</lastBuildDate>
${top.map(i => `<item>
<title>${x(i.title)}</title>
<link>${x(i.link)}</link>
<guid isPermaLink="true">${x(i.guid)}</guid>
<pubDate>${rfc822(i.when)}</pubDate>
<description>${x(i.body)}</description>
</item>`).join('\n')}
</channel>
</rss>
`;

await writeFile(output, xml);
console.log(`Wrote ${output} (${top.length} items)`);
