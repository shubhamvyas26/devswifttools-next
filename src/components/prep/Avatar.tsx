/** The path's walker: a small cousin of the 404 explorer (rounded body, face plate, two eyes, antenna). 40 × 48, drawn from the top-left. */
export default function Avatar() {
  return (
    <svg className="av" width="40" height="48" viewBox="0 0 40 48" aria-hidden="true" overflow="visible">
      <ellipse className="av-shadow" cx="20" cy="46" rx="12" ry="2.5" />
      <g className="av-bob">
        <path className="av-line" d="M20 12V5" />
        <circle className="av-tip" cx="20" cy="4" r="2.5" />
        <rect className="av-body" x="6" y="12" width="28" height="30" rx="14" />
        <rect className="av-face" x="11" y="18" width="18" height="12" rx="5" />
        <rect className="av-eye" x="15" y="21" width="3" height="5" rx="1.5" />
        <rect className="av-eye" x="22" y="21" width="3" height="5" rx="1.5" />
        <rect className="av-body" x="12" y="39" width="6" height="5" rx="2.5" />
        <rect className="av-body" x="22" y="39" width="6" height="5" rx="2.5" />
      </g>
    </svg>
  );
}
