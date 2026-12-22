// Reads custom ROM posts from the public duchamp community channel.
// Every ROM post there has a hashtag line, a title, "Released:", "Maintainer:" and labelled links.
export const CUSTOM = 'DuchampUpdates';

const NAMES = {
  infinityx: 'Project Infinity X', projectinfinityx: 'Project Infinity X', evolutionx: 'Evolution X',
  lunarisaosp: 'Lunaris AOSP', projectmatrixx: 'Project Matrixx', matrixx: 'Project Matrixx',
  afterlifeos: 'AfterLife OS', crdroid: 'crDroid', lineageosmod: 'LineageOS Mod', icecoldproject: 'AICP (Ice Cold Project)',
  risingosrevived: 'RisingOS Revived', halcyon: 'Halcyon', luminedroid: 'LumineDroid', orangefoxrecovery: 'OrangeFox Recovery',
};
const DOWNLOAD = [
  [/^downloads?$/i, 'Download'], [/^mirror/i, 'Mirror'], [/^(gapps|gms)$/i, 'With Google apps'],
  [/^vanilla$/i, 'Without Google apps'], [/^(recovery )?images?$/i, 'Recovery images'],
];

export function toCustom(p) {
  const lines = p.text.split('\n').map(l => l.trim()).filter(Boolean);
  const tags = (p.text.match(/#\w+/g) || []).map(t => t.toLowerCase());
  const title = lines.find(l => !l.startsWith('#'));
  // Chat messages and joke posts have no maintainer or no Android version.
  if (!title || !/maintainer\s*:/i.test(p.text) || !tags.includes('#duchamp')) return null;
  const android = p.text.match(/Android\s+(\d+)/i);
  if (!android) return null;

  const clean = title.split('|')[0].replace(/\b(un)?off?icial\b/ig, '').replace(/[\s-]+$/, '').replace(/\s+/g, ' ').trim();
  const v = clean.match(/^(.*?)[\s-]*\bv?(\d+(?:\.\d+)*)\b/i);
  const base = (v && v[1] ? v[1] : clean).replace(/[\s-]+$/, '');
  const key = base.toLowerCase().replace(/[^a-z0-9]/g, '');
  const status = /\bunoff?icial\b/i.test(p.text.slice(0, 250)) ? 'unofficial' : /\bofficial\b/i.test(p.text.slice(0, 250)) ? 'official' : null;
  const kind = tags.includes('#recovery') ? 'recovery'
    : tags.some(t => t === '#hos' || t === '#hyperos') ? 'hyperos'
    : tags.includes('#port') ? 'port' : 'aosp';

  const downloads = [];
  const add = (label, href) => { if (!downloads.some(d => d.href === href)) downloads.push({ label, href }); };
  if (/download\s*:\s*here/i.test(p.text)) { const l = p.links.find(l => /^here$/i.test(l.label)); if (l) add('Download', l.href); }
  for (const l of p.links) { const d = DOWNLOAD.find(([re]) => re.test(l.label)); if (d) add(d[1], l.href); }
  const link = re => p.links.find(l => re.test(l.label))?.href || null;

  // "Bugs:" section, without the "tell me" jokes and requests for logs.
  const at = lines.findIndex(l => /^bugs\s*:?$/i.test(l));
  const bugs = [];
  for (let i = at + 1; at >= 0 && /^[•\-▪]/.test(lines[i] || ''); i++) {
    const b = lines[i].replace(/^[•\-▪\uFE0F\s]+/, '');
    if (!/\b(tell me|report|let me know|find a bug|logs?|none|no bugs)\b/i.test(b)) bugs.push(b);
  }
  const flash = /clean\s+flash(\s+is)?\s+(only|required|mandatory|necessary|needed)|clean\s+flash[^\n]*necessary/i.test(p.text) ? 'clean'
    : /dirty\s*(flash)?\s*(able|possible|flash)|dirty flash/i.test(p.text) ? 'update' : null;

  return {
    id: p.id, date: p.postedAt.slice(0, 10), key: NAMES[key]?.toLowerCase().replace(/[^a-z0-9]/g, '') || key,
    name: NAMES[key] || base, build: clean, android: Number(android[1]), status, kind,
    maintainer: (p.text.match(/maintainer\s*:\s*([^\n]+)/i)?.[1] || '').replace(/!+$/, '').trim(),
    downloads, guide: link(/flash/i), changelog: link(/changelog|^device$|^source$/i), screenshots: link(/^(screenshots?|ss)/i),
    // EOL: the maintainer marked this as the last build.
    bugs, flash, eol: /\bEOL\b/.test(lines.slice(0, 5).join(' ')), rooted: /pre-?rooted/i.test(p.text), url: `https://t.me/${CUSTOM}/${p.id}`,
  };
}

// Newest posts first; keeps what earlier runs already read. pages: how far back to walk (20 posts each).
export async function scrapeCustom(known, { get, parsePage, sleep, pages }) {
  const posts = new Map(known.map(b => [b.id, b]));
  let before = null, parsed = 0;
  for (let i = 0; i < pages; i++) {
    const { posts: raw } = parsePage(await get(`https://t.me/s/${CUSTOM}${before ? `?before=${before}` : ''}`), CUSTOM);
    if (!raw.length) break;
    for (const p of raw) { const b = toCustom(p); if (b) { parsed++; posts.set(b.id, b); } }
    const next = Math.min(...raw.map(p => p.id));
    if (next === before || next <= 1) break;
    before = next;
    await sleep(700);
  }
  if (!parsed) throw new Error('no custom ROM posts could be read (page blocked or format changed)');
  console.log(`Custom ROMs: ${posts.size} posts (${posts.size - known.length} new)`);
  return [...posts.values()].sort((a, b) => b.id - a.id);
}
