import { useState } from 'react';

export default function CopyVersion({ version, className = '' }) {
  const [note, setNote] = useState('');
  const copy = async () => {
    try { await navigator.clipboard.writeText(version); setNote('Copied'); } catch { setNote('Copy failed'); }
    setTimeout(() => setNote(''), 1600);
  };
  return (
    <button type="button" onClick={copy} title="Copy build number" className={`group relative whitespace-nowrap py-1 text-left font-mono ${className}`}>
      <span className="underline decoration-current/25 decoration-1 underline-offset-4 transition-colors group-hover:decoration-accent">{version}</span>
      <span className="sr-only">, copy build number</span>
      <span aria-live="polite" className={`pointer-events-none absolute -top-5 left-0 z-10 rounded bg-ink px-1.5 py-0.5 font-sans text-xs tracking-normal text-white ${note ? '' : 'opacity-0'}`}>{note}</span>
    </button>
  );
}
