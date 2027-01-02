import { timeAgo } from '../lib/dates.js';
import Checker from './Checker.jsx';
import DeviceShowcase from './DeviceShowcase.jsx';

const STALE_HOURS = 6;

export default function Hero({ site, region, setRegion }) {
  const stale = Date.now() - new Date(site.checkedAt) > STALE_HOURS * 36e5;
  return (
    <section className="wrap grid gap-12 pb-16 pt-8 lg:grid-cols-[1.08fr_1fr] lg:gap-14 lg:pb-24 lg:pt-10">
      <div>
        <p className="label text-mute">POCO X6 Pro 5G / Redmi K70E</p>
        <h1 className="display mt-4 text-[clamp(2.6rem,5.2vw,4.4rem)]">Your HyperOS.<br />Every version.<br />One place.</h1>
        <p className="mt-5 max-w-[52ch] text-graphite">Track firmware releases, regional rollouts, internal builds and update availability for your device.</p>
        <p className="label mt-4 flex items-center gap-2"><i className="size-2 shrink-0 rounded-full bg-accent" />HyperOS {site.top} — {site.outIn.length ? `available in ${new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(site.outIn)}` : 'not public yet'}</p>
        <Checker regions={site.regions} region={region} setRegion={setRegion} />
        <p className="mt-4 text-sm text-mute">Sources checked {timeAgo(site.checkedAt)}.{stale && ' That is longer than usual, so newer builds may be missing.'}</p>
      </div>
      <DeviceShowcase regions={site.regions} region={region} setRegion={setRegion} />
    </section>
  );
}
