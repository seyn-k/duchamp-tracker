import { useState } from 'react';
import { checkVersion, parseVersion } from '../lib/checkVersion.js';
import { savedRegion } from '../lib/saved.js';
import CopyVersion from './CopyVersion.jsx';

const TONE = {
  current: 'bg-ink text-white on-dark',
  outdated: 'bg-accent text-ink',
  newer: 'bg-graphite text-white on-dark',
  unknown: 'bg-paper text-ink',
  invalid: 'bg-paper text-ink',
};

export default function Checker({ regions, region, setRegion }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState(null);

  const edit = text => {
    setValue(text);
    setResult(null);
    const found = parseVersion(text)?.region;
    if (regions.some(r => r.name === found)) setRegion(found);
  };
  const submit = e => {
    e.preventDefault();
    const answer = checkVersion(value, region);
    setResult({ ...answer, region });
    if (answer.status !== 'invalid') savedRegion.set(region.name);
  };
  // The region can also change from the tabs beside the phone; an answer for another region must not stay.
  const shown = result?.region === region ? result : null;

  return (
    <div id="check" className="mt-7 rounded-2xl bg-white p-5 shadow-[0_1px_0_#e5e5e2,0_24px_48px_-28px_rgb(60_45_30/.35)] sm:p-7">
      <h2 className="text-2xl font-semibold tracking-[-0.03em]">Check your firmware</h2>
      <p className="mt-1.5 max-w-[56ch] text-sm text-graphite">Paste your current HyperOS version to find out whether your device is running the latest available release.</p>
      <form onSubmit={submit} className="mt-5">
        <label htmlFor="version" className="text-sm font-medium">HyperOS version</label>
        <input id="version" value={value} onChange={e => edit(e.target.value)} placeholder="OS3.0.305.0.WNLMIXM" aria-describedby="where" aria-invalid={shown?.status === 'invalid'}
          autoComplete="off" autoCapitalize="characters" spellCheck="false"
          className="mt-1.5 h-14 w-full rounded-lg border border-[#8a8a86] bg-white px-4 font-mono text-base uppercase placeholder:text-mute sm:text-xl" />
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <select aria-label="Region" value={region.name} onChange={e => setRegion(e.target.value)} className="h-12 rounded-lg border border-[#8a8a86] bg-white px-3 sm:w-44">
            {regions.map(r => <option key={r.name}>{r.name}</option>)}
          </select>
          <button type="submit" className="h-12 rounded-lg sm:flex-1 bg-accent px-6 font-semibold text-ink transition-colors hover:bg-[#ff7442]">Check version</button>
        </div>
        <p id="where" className="mt-3 text-sm text-mute">Settings → About phone → HyperOS version. The region is read from the code.</p>
      </form>
      <div role="status">
        {shown && (
          <div className={`swap mt-4 rounded-lg p-4 ${TONE[shown.status]}`}>
            <p className="text-lg font-semibold tracking-[-0.02em]">{shown.title}</p>
            <p className="mt-0.5 text-sm">{shown.detail}</p>
            {shown.latest && <CopyVersion version={shown.latest} className="mt-1 font-medium" />}
          </div>
        )}
      </div>
    </div>
  );
}
