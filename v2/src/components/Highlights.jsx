import { formatDate } from '../lib/dates.js';
import CopyVersion from './CopyVersion.jsx';
import Status from './Status.jsx';

function Card({ kind, title, build, className }) {
  return (
    <article className={`flex flex-col gap-8 p-6 sm:p-8 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="label">{title}</h3><Status kind={kind} /></div>
      <CopyVersion version={build.version} className="text-[clamp(1.25rem,2.9vw,2.2rem)] font-medium tracking-[-0.04em]" />
      <dl className="flex gap-10 text-sm">
        <div><dt className="opacity-75">Region</dt><dd className="font-medium">{build.region}</dd></div>
        <div><dt className="opacity-75">Date</dt><dd className="font-medium">{formatDate(build.date)}</dd></div>
      </dl>
    </article>
  );
}

export default function Highlights({ newest }) {
  return (
    <section id="builds" aria-label="Latest builds" className="wrap reveal">
      <div className="grid overflow-hidden rounded-2xl md:grid-cols-2">
        {newest.internal && <Card kind="internal" title="Latest internal build" build={newest.internal} className="bg-[#e9e6df]" />}
        {newest.release && <Card kind="public" title="Latest public release" build={newest.release} className="on-dark bg-ink text-white" />}
      </div>
    </section>
  );
}
