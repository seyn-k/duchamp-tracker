import { formatDate } from '../lib/dates.js';
import CopyVersion from './CopyVersion.jsx';

export default function Roms({ roms }) {
  return (
    <div className="wrap py-24 lg:py-32">
      <section id="roms">
        <h2 className="display text-[clamp(2.4rem,5vw,4rem)]">Official ROMs</h2>
        <p className="mt-5 max-w-[56ch] text-graphite">The newest official ROM per region, listed by XiaomiFirmwareUpdater. Downloads come from Xiaomi's servers. Check the MD5 after downloading.</p>
        <ul className="mt-10 grid gap-x-14 md:grid-cols-2">
          {roms.map(o => (
            <li key={o.region + o.method} className="border-t border-[#cfcdc6] py-5">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-medium">{o.region} <span className="font-normal text-mute">{o.method}</span></h3>
                <a href={o.link} aria-label={`Download ${o.region} ${o.method} ROM, ${o.size}`} className="whitespace-nowrap font-medium underline decoration-accent decoration-2 underline-offset-4">Download, {o.size}</a>
              </div>
              <CopyVersion version={o.version} className="mt-1 text-sm" />
              <p className="text-sm text-mute">{formatDate(o.date)}</p>
              <p className="break-all font-mono text-xs text-mute">MD5 {o.md5}</p>
            </li>
          ))}
        </ul>
      </section>
      <section id="custom-roms" className="reveal mt-20 border-t-2 border-ink pt-5">
        <h2 className="text-3xl font-semibold tracking-[-0.04em]">Custom ROMs</h2>
        <p className="mt-3 max-w-[56ch] text-graphite">Community ROMs are listed on the first version of this site. <a href="../custom.html" className="whitespace-nowrap font-medium text-ink underline decoration-accent decoration-2 underline-offset-4">Open the custom ROM list</a></p>
      </section>
    </div>
  );
}
