import { formatDate } from '../lib/dates.js';
import CopyVersion from './CopyVersion.jsx';
import Status from './Status.jsx';

export default function Updates({ news }) {
  return (
    <section id="updates" className="wrap py-24 lg:py-32">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="display text-[clamp(2.4rem,5vw,4rem)]">What's new</h2>
        <div className="flex flex-wrap gap-x-6 gap-y-2"><Status kind="ready" /><Status kind="pilot" /><Status kind="public" /><Status kind="internal" /></div>
      </div>
      <ol className="mt-12">
        {news.map(u => (
          <li key={u.date + u.text + u.version} className="reveal grid gap-3 border-t border-[#cfcdc6] py-7 md:grid-cols-[13rem_1fr_auto] md:gap-8">
            <time dateTime={u.date} className="label pt-1.5 text-mute">{formatDate(u.date)}</time>
            <div>
              <p className="max-w-[32ch] text-balance text-xl font-medium leading-snug tracking-[-0.02em] sm:text-2xl">{u.text}</p>
              {u.version && <CopyVersion version={u.version} className="mt-2 text-sm text-graphite" />}
            </div>
            <div className="pt-1"><Status kind={u.status} /></div>
          </li>
        ))}
      </ol>
    </section>
  );
}
