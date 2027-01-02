const KINDS = {
  ready: { text: 'Ready, not rolling out', dot: 'border-2 border-accent' },
  pilot: { text: 'Mi Pilot (beta)', dot: 'border-2 border-accent bg-ink' },
  public: { text: 'Public release', dot: 'bg-accent' },
  internal: { text: 'Internal build', dot: 'bg-bone' },
};

export const Dot = ({ kind }) => <i aria-hidden="true" className={`inline-block size-2.5 shrink-0 rounded-full ${KINDS[kind].dot}`} />;

export default function Status({ kind }) {
  return <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm"><Dot kind={kind} />{KINDS[kind].text}</span>;
}
