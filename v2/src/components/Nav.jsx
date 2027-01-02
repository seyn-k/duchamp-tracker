import { useState } from 'react';

const LINKS = [['Check', 'check'], ['Regions', 'regions'], ['Updates', 'updates'], ['Builds', 'builds'], ['ROMs', 'roms'], ['Custom ROMs', 'custom-roms'], ['Specs', 'specs']];

export default function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <div className="wrap flex h-16 items-center gap-4">
        <a href="#main" className="flex items-baseline gap-3">
          <span className="text-lg font-bold tracking-[-0.03em]">DUCHAMP</span>
          <span className="label hidden text-[11px] text-mute sm:inline">Device firmware tracker</span>
        </a>
        <span className="label ml-auto hidden items-center gap-2 text-[11px] xl:flex"><i className="size-1.5 rounded-full bg-accent" />POCO X6 Pro 5G</span>
        <button type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} className="ml-auto min-h-11 px-2 text-sm font-medium lg:hidden">{open ? 'Close' : 'Menu'}</button>
        <nav id="menu" aria-label="Sections" className={`${open ? 'grid' : 'hidden'} absolute inset-x-0 top-full border-b border-line bg-paper px-5 pb-4 sm:px-8 lg:static lg:ml-auto lg:flex lg:gap-6 lg:border-0 lg:p-0 xl:ml-6`}>
          {LINKS.map(([text, id]) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)} className="border-t border-line py-3 text-sm text-graphite underline-offset-8 transition-colors hover:text-ink hover:underline hover:decoration-accent hover:decoration-2 lg:border-0">{text}</a>
          ))}
        </nav>
      </div>
    </header>
  );
}
