/** Byte, the interview map's little bot. Decorative: the line beside it carries the meaning. */
export default function Byte({ line, done = false }: { line: string; done?: boolean }) {
  return (
    <div className="byte" data-done={done || undefined}>
      <svg className="byte-bot" width="40" height="44" viewBox="0 0 40 44" aria-hidden="true">
        <line x1="20" y1="2" x2="20" y2="8" stroke="var(--acc)" strokeWidth="2" />
        <circle className="byte-tip" cx="20" cy="3" r="2.5" fill="#6fe3b0" />
        <rect x="6" y="8" width="28" height="22" rx="7" fill="var(--raise-2)" stroke="var(--acc)" strokeWidth="2" />
        <circle cx="15" cy="19" r="3" fill="#6fe3b0" />
        <circle cx="25" cy="19" r="3" fill="#6fe3b0" />
        <path d="M15 25 Q20 28 25 25" stroke="var(--ink)" strokeWidth="1.6" fill="none" />
        <rect x="11" y="31" width="18" height="10" rx="4" fill="var(--acc)" />
      </svg>
      <p className="byte-line" aria-live="polite">{line}</p>
    </div>
  );
}
