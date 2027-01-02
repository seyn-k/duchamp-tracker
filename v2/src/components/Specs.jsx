import { DEVICE } from '../lib/builds.js';

export default function Specs({ site }) {
  const rows = [
    ['Device', DEVICE.name],
    ['Also sold as', DEVICE.alias],
    ['Newest HyperOS', `HyperOS ${site.top}`],
    ['Regions tracked', site.regions.map(r => r.name).join(', ')],
  ];
  return (
    <section id="specs" className="wrap grid gap-10 pb-24 lg:grid-cols-[1fr_1.6fr] lg:pb-32">
      <div>
        <h2 className="display text-[clamp(2rem,4vw,3rem)]">The device</h2>
        <p className="mt-4 max-w-[36ch] text-sm text-mute"><a href="../specs.html" className="text-ink underline decoration-accent decoration-2 underline-offset-4">Full specifications</a> compare the two models, on the first version of this site.</p>
      </div>
      <dl className="reveal">
        {rows.map(([k, v]) => <div key={k} className="grid gap-1 border-b border-[#cfcdc6] py-4 first:pt-0 sm:grid-cols-[14rem_1fr]"><dt className="text-mute">{k}</dt><dd className="font-medium">{v}</dd></div>)}
      </dl>
    </section>
  );
}
