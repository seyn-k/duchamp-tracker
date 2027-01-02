// Turns data/builds.json into what the page shows. The rules for grouping posts, rollout stages and
// news are the same as in the first version (../index.html); change both together.
export const DEVICE = { name: 'POCO X6 Pro 5G', alias: 'Redmi K70E', code: 'NL' };
export const REGION_CODES = { MI: 'Global', EU: 'EEA', IN: 'India', ID: 'Indonesia', RU: 'Russia', TW: 'Taiwan', CN: 'China', JP: 'Japan', TR: 'Turkey' };
const ORDER = Object.values(REGION_CODES);

export const numbersOf = v => (v.match(/^OS(\d+)\.(\d+)\.(\d+)\.(\d+)/) || []).slice(1).map(Number);
export const compare = (a, b) => {
  const x = numbersOf(a), y = numbersOf(b), i = x.findIndex((n, k) => n !== y[k]);
  return i < 0 ? 0 : x[i] - y[i];
};
export const osOf = v => numbersOf(v)[0];
const list = a => new Intl.ListFormat('en-GB').format(a);

// One record per region, version and type: a build is often posted more than once. Keeps the earliest date.
function group(posts) {
  const map = new Map();
  for (const p of posts.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
    const key = `${p.region}|${p.version}|${p.type}`;
    if (!map.has(key)) map.set(key, { ...p, posts: [] });
    const g = map.get(key);
    g.posts.push(p);
    g.id = Math.max(g.id, p.id);
  }
  const out = [...map.values()];
  for (const g of out) {
    if (g.type !== 'release') continue;
    const pub = g.posts.find(p => p.stage === 'public'), pilot = g.posts.find(p => p.stage === 'pilot');
    const server = g.posts.find(p => p.src === 'server');
    // Offered by Xiaomi's server to an anonymous phone means everyone gets it, whatever else was posted.
    if (pub) g.date = pub.date;
    else if (server && pilot) g.date = server.date;
    else if (pilot || (!server && g.posts.some(p => p.src === 'probe'))) g.type = 'pilot';
    g.seen = g.posts[0].date;
  }
  const shipped = new Set(out.filter(g => g.type === 'release' || g.type === 'pilot').map(g => `${g.region}|${g.version}`));
  return out.filter(g => g.type !== 'ready' || !shipped.has(`${g.region}|${g.version}`))
    .sort((a, b) => (b.seen || b.date).localeCompare(a.seen || a.date) || b.id - a.id);
}

function buildNews(data, builds) {
  const events = [], stages = new Map();
  for (const p of data.mukul) {
    const key = `${p.region}|${p.version}`;
    const s = stages.get(key) || { region: p.region, version: p.version };
    if (!s[p.stage] || p.date < s[p.stage]) s[p.stage] = p.date;
    stages.set(key, s);
  }
  // The first run with a source lists everything it already knew, so only later finds are news.
  const later = a => { const first = a.map(s => s.firstSeen).sort()[0]; return a.filter(s => s.firstSeen > first); };
  const everyone = new Map(later(data.server).map(s => [`${s.region}|${s.version}`, s]));
  const TEXT = { ready: 'is ready in %, but not rolling out yet', pilot: 'reached Mi Pilot beta testers in %', public: 'went public in %' };
  const RANK = { internal: 0, ready: 1, pilot: 2, public: 3, all: 4 };
  for (const [key, s] of stages) for (const status of ['ready', 'pilot', 'public']) {
    if (!s[status]) continue;
    const os = osOf(s.version);
    const first = !builds.some(b => b.region === s.region && b.type === 'release' && osOf(b.version) === os && b.version !== s.version);
    let text = `${first ? `HyperOS ${os}` : `A HyperOS ${os} update`} ${TEXT[status].replace('%', s.region)}`;
    if (status === 'public' && everyone.get(key)?.firstSeen.slice(0, 10) === s.public) { text += ', for every phone'; everyone.delete(key); }
    events.push({ date: s[status], rank: RANK[status], status, text: `${text}.`, version: s.version });
  }
  for (const s of everyone.values()) events.push({ date: s.firstSeen.slice(0, 10), rank: RANK.all, status: 'public', text: `Now rolled out to every phone in ${s.region}.`, version: s.version });
  for (const p of later(data.probed)) {
    const s = stages.get(`${p.region}|${p.version}`);
    if (!s?.pilot && !s?.public) events.push({ date: p.firstSeen.slice(0, 10), rank: RANK.pilot, status: 'pilot', text: `Limited rollout found on Xiaomi's server for ${p.region}.`, version: p.version });
  }
  // Internal builds come many a day: one line per day.
  for (const [date, l] of Map.groupBy(builds.filter(b => b.type === 'internal'), b => b.date)) events.push({ date, rank: RANK.internal, status: 'internal',
    text: l.length === 1 ? `New internal test build for ${l[0].region}.` : `${l.length} new internal test builds: ${list([...new Set(l.map(b => b.region))])}.`, version: l.length === 1 ? l[0].version : null });
  return events.sort((a, b) => b.date.localeCompare(a.date) || b.rank - a.rank).slice(0, 5);
}

export function readBuilds(raw) {
  const data = { telegram: [], official: [], mukul: [], server: [], probed: [], ...raw };
  const fromServer = src => o => ({ ...o, id: 0, src, date: o.firstSeen.slice(0, 10), type: 'release' });
  const builds = group([
    ...data.telegram,
    ...data.official.map(o => ({ ...o, id: 0, src: 'official', type: 'release' })),
    ...data.mukul.map(m => ({ ...m, id: 0, src: 'mukul', type: m.stage === 'ready' ? 'ready' : 'release' })),
    ...data.server.map(fromServer('server')),
    ...data.probed.map(fromServer('probe')),
  ]);
  const regions = [...new Set(builds.map(b => b.region))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(name => {
    const mine = builds.filter(b => b.region === name);
    const release = mine.find(b => b.type === 'release') ?? null;
    // Mi Pilot and Ready builds only matter while they are ahead of the public release.
    const ahead = (type, than) => mine.find(b => b.type === type && (!than || compare(b.version, than.version) > 0)) ?? null;
    const pilot = ahead('pilot', release);
    return {
      name, builds: mine, release, pilot, ready: ahead('ready', pilot ?? release),
      internal: mine.find(b => b.type === 'internal') ?? null,
      // What Xiaomi's server gives every phone right now.
      offered: data.server.filter(o => o.region === name).sort((a, b) => !!b.current - !!a.current || b.lastSeen.localeCompare(a.lastSeen))[0]?.version ?? null,
    };
  });
  const top = Math.max(...builds.map(b => osOf(b.version)));
  const roms = new Map();
  for (const o of data.official) { const k = `${o.region}|${o.method}`; if (!roms.has(k) || o.date > roms.get(k).date) roms.set(k, o); }
  return {
    checkedAt: data.generatedAt, regions, top,
    outIn: regions.filter(r => r.release && osOf(r.release.version) === top).map(r => r.name),
    newest: { internal: builds.find(b => b.type === 'internal'), release: builds.find(b => b.type === 'release') },
    news: buildNews(data, builds),
    roms: [...roms.values()].sort((a, b) => ORDER.indexOf(a.region) - ORDER.indexOf(b.region) || a.method.localeCompare(b.method)),
  };
}
