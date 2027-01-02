import { formatDate } from '../lib/dates.js';
import CopyVersion from './CopyVersion.jsx';
import Status, { Dot } from './Status.jsx';

const DAY = 86400000, WINDOW = 180;
const daysAgo = date => (Date.now() - new Date(date)) / DAY;
const KINDS = ['internal', 'pilot', 'release']; // later ones are drawn on top

function Timeline({ builds }) {
  const shown = builds.filter(b => KINDS.includes(b.type) && daysAgo(b.date) <= WINDOW).sort((a, b) => KINDS.indexOf(a.type) - KINDS.indexOf(b.type));
  const count = type => shown.filter(b => b.type === type).length;
  return (
    <div role="img" aria-label={`Last 180 days: ${count('internal')} internal builds, ${count('pilot')} Mi Pilot builds, ${count('release')} public releases`} className="relative h-4 w-56">
      <i className="absolute inset-x-0 top-1/2 h-px bg-[#cfcdc6]" />
      {shown.map(b => <span key={b.type + b.version} title={`${b.version}, ${formatDate(b.date)}`} className="absolute top-1/2 flex -translate-x-1/2 -translate-y-1/2" style={{ left: `${100 - Math.max(0, daysAgo(b.date)) / WINDOW * 100}%` }}><Dot kind={b.type === 'release' ? 'public' : b.type} /></span>)}
    </div>
  );
}

const Build = ({ build }) => build
  ? <><CopyVersion version={build.version} className="text-sm font-medium" /><br /><span className="text-sm text-mute">{formatDate(build.date)}</span></>
  : <span className="text-sm text-mute">None recorded</span>;

const Next = ({ kind, build }) => build && <div className="mt-3"><Status kind={kind} /><br /><CopyVersion version={build.version} className="text-sm" /></div>;

export default function RegionTable({ regions }) {
  return (
    <section id="regions" className="border-y border-line bg-white py-24 lg:py-32">
      <div className="wrap">
        <div className="grid items-end gap-6 lg:grid-cols-2">
          <h2 className="display text-[clamp(2.4rem,5vw,4rem)]">One device.<br />Different timelines.</h2>
          <p className="max-w-[48ch] text-graphite lg:justify-self-end">Firmware availability varies by region. See the latest public release and internal build for each market.</p>
        </div>
        <div tabIndex="0" role="region" aria-label="Firmware by region, scrolls sideways" className="reveal mt-12 overflow-x-auto">
          <table className="w-full min-w-[58rem] text-left">
            <thead>
              <tr className="border-b border-ink text-sm [&>th]:pb-3 [&>th]:pr-6 [&>th]:font-medium">
                <th scope="col">Region</th><th scope="col">Latest public release</th><th scope="col">Latest internal build</th><th scope="col">Last 180 days</th>
              </tr>
            </thead>
            <tbody>
              {regions.map(r => (
                <tr key={r.name} className="border-b border-line align-top transition-colors hover:bg-paper [&>*]:py-5 [&>*]:pr-6">
                  <th scope="row" className="text-xl font-semibold tracking-[-0.02em]">{r.name}</th>
                  <td><Build build={r.release} /><Next kind="pilot" build={r.pilot} /><Next kind="ready" build={r.ready} /></td>
                  <td><Build build={r.internal} /></td>
                  <td><div className="pt-2"><Timeline builds={r.builds} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2"><Status kind="internal" /><Status kind="pilot" /><Status kind="public" /></div>
      </div>
    </section>
  );
}
