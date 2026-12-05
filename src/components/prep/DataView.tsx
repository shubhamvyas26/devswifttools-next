import { py } from '@/lib/prep/narrate.ts';
import type { ViewSpec } from '@/lib/prep/types.ts';

// Cells show strings bare (a char, a word, the "…" the tracer adds to long containers).
const cell = (x: unknown): string => (typeof x === 'string' ? x : py(x));
// A string is drawn as its characters, so "flow" reads as a row of four cells.
const items = (v: unknown): unknown[] => (Array.isArray(v) ? v : typeof v === 'string' ? [...v] : [v]);

/** One drawing of one variable at one step, per a steps.yaml `view` spec. */
export default function DataView({ spec, vars }: { spec: ViewSpec; vars: Record<string, unknown> }) {
  if (!Object.hasOwn(vars, spec.var)) return null;
  const v = vars[spec.var];
  const at = (name?: string) => (name && typeof vars[name] === 'number' ? (vars[name] as number) : undefined);
  const upto = at(spec.upto);
  const label = <span className="dv-k">{spec.label ?? spec.var}</span>;

  // One span, so the .dv grid keeps "name = value" on one line.
  if (spec.kind === 'value') return <div className="dv"><span>{label} = <b>{py(v)}</b></span></div>;

  if (spec.kind === 'array') {
    const ptrs = spec.pointers ?? [];
    return (
      <div className="dv">
        {label}
        <ol className="dv-cells">
          {items(v).map((x, k) => (
            <li key={k} data-hi={upto !== undefined && k < upto ? '' : undefined}>
              <span className="dv-cell">{cell(x)}</span>
              <span className="dv-ptr">{ptrs.filter((p) => at(p) === k).join(' ')}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  if (spec.kind === 'rows') {
    const col = at(spec.col);
    return (
      <div className="dv">
        {label}
        {items(v).map((row, r) => (
          <ol key={r} className="dv-cells">
            {items(row).map((x, k) => (
              <li key={k} data-hi={upto !== undefined && k < upto ? '' : undefined} data-col={k === col ? '' : undefined}>
                <span className="dv-cell">{cell(x)}</span>
              </li>
            ))}
          </ol>
        ))}
      </div>
    );
  }

  if (spec.kind === 'map') {
    const focus = spec.focus && Object.hasOwn(vars, spec.focus) ? String(vars[spec.focus]) : undefined;
    const entries = v && typeof v === 'object' ? Object.entries(v as Record<string, unknown>) : [];
    return (
      <div className="dv">
        {label}
        <ul className="dv-chips">
          {entries.length === 0 && <li className="dv-empty">empty</li>}
          {entries.map(([k, x]) => (
            <li key={k} data-hi={k === focus ? '' : undefined}>{k === '…' ? '…' : `${k} → ${cell(x)}`}</li>
          ))}
        </ul>
      </div>
    );
  }

  const members = (v as { $set?: unknown[] } | null)?.$set ?? items(v);
  return (
    <div className="dv">
      {label}
      <ul className="dv-chips">
        {members.length === 0 && <li className="dv-empty">empty</li>}
        {members.map((x, k) => <li key={k}>{cell(x)}</li>)}
      </ul>
    </div>
  );
}
