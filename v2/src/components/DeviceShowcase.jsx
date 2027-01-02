import { osOf } from '../lib/builds.js';
import { formatDate } from '../lib/dates.js';
import CopyVersion from './CopyVersion.jsx';

const Tag = ({ className, children }) => <span className={`label absolute z-10 rounded bg-white px-2.5 py-1.5 shadow-[0_8px_20px_-8px_rgb(60_45_30/.4)] ${className}`}>{children}</span>;

export default function DeviceShowcase({ regions, region, setRegion }) {
  const { name, release, pilot, ready, offered } = region;
  const os = release && osOf(release.version);
  const next = pilot ? [pilot, 'is with Mi Pilot beta testers'] : ready && [ready, 'is ready, but not rolling out yet'];
  return (
    <div className="flex flex-col">
      {/* A drawn device, not a product photo. */}
      <div aria-hidden="true" className="stage relative h-[25rem] overflow-hidden rounded-2xl bg-[#e9e6df] sm:h-[32rem] lg:h-auto lg:min-h-[34rem] lg:flex-1">
        <div className="absolute inset-y-0 right-0 w-[46%] bg-[linear-gradient(100deg,#dcd8cf,#efece6)]" />
        <div className="absolute inset-y-0 right-0 w-[17%] bg-[linear-gradient(90deg,#ff5a1f33,#ff5a1fb0)]" />
        <div className="absolute inset-x-0 bottom-0 h-[17%] bg-[linear-gradient(180deg,#f7f5f1,#dfdbd2)]" />
        <div className="absolute left-1/2 top-[11%] -translate-x-1/2 text-[10.5px] sm:text-[14px]">
          <div className="phone phone-back absolute -left-[8.2em] -top-[.6em]">
            <div className="absolute inset-x-[.7em] top-[.8em] h-[7.6em] rounded-[1.3em] border border-white/15 bg-[#111]">
              <i className="lens absolute left-[1em] top-[.7em] size-[2.9em]" />
              <i className="lens absolute left-[1em] top-[4em] size-[2.9em]" />
              <i className="lens absolute left-[5.2em] top-[.9em] size-[2.3em]" />
              <i className="absolute left-[5.9em] top-[4.9em] size-[.9em] rounded-full bg-[#f4ead2]" />
            </div>
          </div>
          <div className="phone phone-front relative">
            <div className="screen relative h-full overflow-hidden text-white">
              <i className="absolute left-1/2 top-[.8em] z-10 size-[.75em] -translate-x-1/2 rounded-full bg-black ring-1 ring-white/10" />
              <div key={name} className="swap flex h-full flex-col p-[1.3em] pt-[3.4em]">
                <span className="text-[1.15em] font-medium">{name}</span>
                <span className="mt-auto text-[1.3em] font-medium">HyperOS</span>
                <span className="text-[10em] font-semibold leading-[.85] tracking-[-.06em]">{os ?? '–'}</span>
                <i className="mx-auto mt-[1.6em] h-[.28em] w-[5em] rounded-full bg-white/80" />
              </div>
            </div>
          </div>
        </div>
        <Tag className="left-4 top-4 sm:left-6 sm:top-6">{os ? `HyperOS ${os}` : 'HyperOS'}</Tag>
        <Tag className="right-3 top-[34%] sm:right-6">{os ? `${name} release` : name}</Tag>
        <Tag className="bottom-4 right-3 whitespace-nowrap normal-case sm:bottom-6 sm:right-6">{release?.version ?? 'No build recorded'}</Tag>
      </div>

      <div role="group" aria-label="Region shown" className="mt-4 grid grid-cols-4 sm:grid-cols-7">
        {regions.map(r => (
          <button key={r.name} type="button" aria-pressed={r === region} onClick={() => setRegion(r.name)}
            className={`min-h-11 border-b-2 text-sm transition-colors ${r === region ? 'border-accent font-semibold' : 'border-line text-mute hover:border-ink hover:text-ink'}`}>{r.name}</button>
        ))}
      </div>
      <div aria-live="polite" className="mt-4 min-h-[4.5rem] text-sm text-graphite">
        {release ? <p><CopyVersion version={release.version} className="text-base font-medium text-ink" /><br />Public in {name} since {formatDate(release.date)}{offered === release.version ? ', on every phone' : offered ? ', still rolling out in stages' : ''}.{next && ` HyperOS ${osOf(next[0].version)} ${next[1]}.`}</p>
          : <p>No public release is recorded for {name}.</p>}
      </div>
    </div>
  );
}
