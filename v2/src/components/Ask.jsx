import { useRef } from 'react';

const ANSWERS = [
  ['Where do I find my version?', 'On your phone, open Settings → About phone → HyperOS version, then paste the whole code into the checker.'],
  ['What does "ready, not rolling out" mean?', 'A finished build exists for the region, but phones are not being offered it yet.'],
  ['What is an internal build?', 'A test build. It is not a public release and can change, be delayed or be dropped.'],
  ['What is Mi Pilot?', 'A beta programme. Its testers get a finished build before everyone else.'],
  ['Can I search every build?', <>Yes, in the <a className="underline" href="../#log">build log</a> on the first version of this site.</>],
];

export default function Ask() {
  const dialog = useRef(null);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current.showModal()} className="fixed bottom-5 right-5 z-30 h-12 rounded-full bg-accent px-5 font-semibold text-ink shadow-[0_10px_24px_-8px_rgb(60_30_10/.6)] transition-colors hover:bg-[#ff7442]">Ask</button>
      <dialog ref={dialog} closedby="any" aria-labelledby="ask-title" className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-2xl bg-white p-6 text-ink backdrop:bg-ink/40 sm:mb-5 sm:mr-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="ask-title" className="text-2xl font-semibold tracking-[-0.03em]">Common questions</h2>
          <button type="button" onClick={() => dialog.current.close()} className="-mr-2 -mt-1 min-h-11 px-2 text-sm font-medium">Close</button>
        </div>
        <p className="text-sm text-mute">Fixed written answers. This is not a chat or an AI assistant.</p>
        <div className="mt-4">
          {ANSWERS.map(([q, a]) => <details key={q} className="border-t border-line py-3"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-sm text-graphite">{a}</p></details>)}
        </div>
      </dialog>
    </>
  );
}
