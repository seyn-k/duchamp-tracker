import { useEffect, useState } from 'react';
import { readBuilds } from './lib/builds.js';
import { savedRegion } from './lib/saved.js';
import Nav from './components/Nav.jsx';
import Hero from './components/Hero.jsx';
import Highlights from './components/Highlights.jsx';
import Updates from './components/Updates.jsx';
import RegionTable from './components/RegionTable.jsx';
import Roms from './components/Roms.jsx';
import Specs from './components/Specs.jsx';
import Footer from './components/Footer.jsx';
import Ask from './components/Ask.jsx';

export default function App({ dataUrl }) {
  const [site, setSite] = useState(null);
  const [error, setError] = useState('');
  const [name, setName] = useState(() => savedRegion.get() || 'EEA');

  useEffect(() => {
    fetch(dataUrl, { cache: 'no-store' })
      .then(res => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.json(); })
      .then(data => setSite(readBuilds(data)))
      .catch(e => setError(e.message));
  }, [dataUrl]);

  // The sections exist only once the data is in, so a link such as v2/#regions is followed here.
  useEffect(() => { if (site && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, [site]);

  if (!site) return (
    <main className="wrap py-24">
      <p className="text-lg font-bold tracking-[-0.03em]">DUCHAMP</p>
      {error ? <p role="alert" className="mt-4">The build data could not be loaded ({error}). Reload the page, or use the <a className="underline" href="../">first version</a>.</p>
        : <p role="status" className="mt-4 text-mute">Loading builds…</p>}
    </main>
  );

  const region = site.regions.find(r => r.name === name) ?? site.regions[0];
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">Skip to content</a>
      <Nav />
      <main id="main">
        <Hero site={site} region={region} setRegion={setName} />
        <Highlights newest={site.newest} />
        <Updates news={site.news} />
        <RegionTable regions={site.regions} />
        <Roms roms={site.roms} />
        <Specs site={site} />
      </main>
      <Footer checkedAt={site.checkedAt} />
      <Ask />
    </>
  );
}
