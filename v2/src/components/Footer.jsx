import { DEVICE } from '../lib/builds.js';
import { timeAgo } from '../lib/dates.js';

const SOURCES = [
  { name: 'HyperOS Updates Download by XiaomiTime', url: 'https://t.me/miui_download' },
  { name: 'Tech Mukul', url: 'https://t.me/tech_mukul' },
  { name: 'XiaomiFirmwareUpdater', url: 'https://github.com/XiaomiFirmwareUpdater/miui-updates-tracker' },
];

export default function Footer({ checkedAt }) {
  return (
    <footer className="on-dark bg-ink pb-24 pt-16 text-white">
      <div className="wrap grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <p className="text-3xl font-bold tracking-[-0.04em]">DUCHAMP</p>
          <p className="mt-2">Independent HyperOS Firmware Tracker.</p>
          <p className="mt-6 max-w-[44ch] text-sm text-white/75">Unofficial project. DUCHAMP is not affiliated with Xiaomi, POCO or HyperOS.</p>
        </div>
        <div className="text-sm">
          <h2 className="font-medium">Data sources</h2>
          <ul className="mt-2 text-white/75">{SOURCES.map(s => <li key={s.url}><a href={s.url} className="inline-block py-1 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-accent">{s.name}</a></li>)}<li className="py-1">Xiaomi's update server</li></ul>
        </div>
        <div className="text-sm">
          <h2 className="font-medium">Device</h2>
          <p className="mt-3 text-white/75">{DEVICE.name} / {DEVICE.alias}</p>
          <p className="mt-3 text-white/75">Sources checked {timeAgo(checkedAt)}.</p>
          <p className="mt-3"><a href="../" className="underline decoration-accent decoration-2 underline-offset-4">Open the first version</a></p>
        </div>
      </div>
    </footer>
  );
}
