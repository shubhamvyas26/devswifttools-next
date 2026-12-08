// Inline SVGs from the impeccable design, shared by header, footer and home.
export const BrandMark = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><rect x=".75" y=".75" width="30.5" height="30.5" rx="8" fill="#111318" stroke="#30343c" strokeWidth="1.5" /><path d="M8.5 10 14.5 16 8.5 22" fill="none" stroke="#ECEEF1" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /><rect x="17" y="19.6" width="8" height="3.2" rx="1.6" fill="#CC7C5E" /></svg>
);

export const SearchIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="m15.5 15.5 5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
);

export const ArrowRight = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export const ArrowUpRight = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export const SunIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);

export const MoonIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.2A8 8 0 1 1 9.8 4a6.4 6.4 0 0 0 10.2 10.2Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
);

export const DocsIcon = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V4a.5.5 0 0 1 .5-.5Z" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" /><path d="M13.5 3.5V8h4.5M9 12.5h6M9 16h6" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

const BODY = "M4.5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2a4.5 4.5 0 0 1-4.5-4.5V10Z";
/** The header's coffee mug: steam drifts up at rest; on hover it tips back for a sip, the coffee sloshes and a heart rises. */
export const CoffeeMug = ({ size }: { size: number }) => (
  <svg className="mug" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <defs><clipPath id="dst-mug-in"><path d={BODY} /></clipPath></defs>
    <g className="mug-steam" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <path pathLength={1} d="M7.5 8c-.9-1 .9-1.7 0-3" /><path pathLength={1} d="M10 7.5c-.9-1.1.9-1.9 0-3.4" /><path pathLength={1} d="M12.5 8c-.9-1 .9-1.7 0-3" />
    </g>
    <path className="mug-heart" d="M10 4.6c-.5-.8-1.8-.6-1.8.4 0 .8 1.1 1.5 1.8 2 .7-.5 1.8-1.2 1.8-2 0-1-1.3-1.2-1.8-.4Z" fill="currentColor" />
    <g className="mug-body">
      <g clipPath="url(#dst-mug-in)"><path className="mug-brew" d="M-6 12.6q1.5-1 3 0t3 0 3 0 3 0 3 0 3 0 3 0 3 0 3 0V22H-6Z" fill="currentColor" fillOpacity=".4" /></g>
      <path d={BODY} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M15.5 11.5h1.25a2.25 2.25 0 0 1 0 4.5H15.3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </g>
    <path d="M3 21.2h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
  </svg>
);

/** A cup with rising steam. The steam drifts on hover (and always, in the landing support band). */
export const CoffeeCup = ({ size }: { size: number }) => (
  <svg className="cup" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <g className="steam" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M8.5 7.5c-1-1.2 1-2 0-3.5" /><path d="M12 7.5c-1-1.2 1-2 0-3.5" /></g>
    <path d="M4.5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2a4.5 4.5 0 0 1-4.5-4.5V10Z" fill="currentColor" fillOpacity=".18" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    <path d="M15.5 11.5h1.25a2.25 2.25 0 0 1 0 4.5H15.3" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);
