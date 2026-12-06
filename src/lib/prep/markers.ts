export type Segment = { md: string } | { marker: 'trace' | 'solution' | 'diagram' | 'quiz' | string; attrs: Record<string, string>; line: number };

const MARKER = /^::([a-z]+)(?:\{([^}]*)\})?\s*$/;

export function splitBody(body: string): Segment[] {
  const out: Segment[] = [];
  let buf: string[] = [];
  let fence = false;
  const flush = () => {
    const md = buf.join('\n');
    if (md.trim()) out.push({ md });
    buf = [];
  };
  body.split('\n').forEach((text, i) => {
    if (/^\s*(```|~~~)/.test(text)) fence = !fence;
    const m = fence ? null : MARKER.exec(text);
    if (!m) return void buf.push(text);
    flush();
    const attrs: Record<string, string> = {};
    for (const kv of (m[2] ?? '').split(/\s+/).filter(Boolean)) {
      const eq = kv.indexOf('=');
      if (eq > 0) attrs[kv.slice(0, eq)] = kv.slice(eq + 1);
    }
    out.push({ marker: m[1], attrs, line: i + 1 });
  });
  flush();
  return out;
}
