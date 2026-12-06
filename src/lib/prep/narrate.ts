import type { Step, StepsSpec } from './types.ts';

export const py = (v: unknown): string => {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(py).join(', ')}]`;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o.$set)) return `{${[...(o.$set as unknown[])].sort((a, b) => (a as number) < (b as number) ? -1 : a === b ? 0 : 1).map(py).join(', ')}}`;
    return `{${Object.entries(o).map(([k, x]) => `${JSON.stringify(k)}: ${py(x)}`).join(', ')}}`;
  }
  return String(v);
};

const get = (vars: Record<string, unknown>, name: string, expr: string): unknown => {
  if (!Object.hasOwn(vars, name)) throw new Error(`unknown name ${expr}`);
  return vars[name];
};

// A number: an int literal, the name of a var holding an int, or one of those plus or minus another (i - 1, x + length).
const SUM = /^(\w+)\s*([+-])\s*(\w+)$/;
const num = (vars: Record<string, unknown>, s: string): number => {
  const m = SUM.exec(s.trim());
  if (m) return m[2] === '+' ? num(vars, m[1]) + num(vars, m[3]) : num(vars, m[1]) - num(vars, m[3]);
  if (/^-?\d+$/.test(s)) return Number(s);
  const v = get(vars, s, s);
  if (typeof v !== 'number') throw new Error(`${s} is not a number`);
  return v;
};

function evalExpr(expr: string, vars: Record<string, unknown>): string {
  const e = expr.trim();
  let m = /^len\((\w+)\)$/.exec(e);
  if (m) {
    const v = get(vars, m[1], m[1]) as { length?: number; $set?: unknown[] };
    return String(Array.isArray(v.$set) ? v.$set.length : (v.length ?? Object.keys(v).length));
  }
  if (SUM.test(e)) return String(num(vars, e));
  m = /^(\w+)\[([^\]]*)\]$/.exec(e);
  if (!m) return py(get(vars, e, e));
  const base = get(vars, m[1], m[1]) as string | unknown[];
  const arg = m[2];
  if (arg.includes(':')) {
    const [a, b] = arg.split(':').map((s) => s.trim());
    return py(base.slice(a ? num(vars, a) : undefined, b ? num(vars, b) : undefined));
  }
  const i = num(vars, arg.trim());
  return py(base.at(i));
}

export const fill = (pattern: string, vars: Record<string, unknown>): string =>
  pattern.replace(/\{([^{}]+)\}/g, (_, expr: string) => evalExpr(expr, vars));

export function fillStep(spec: StepsSpec, step: Step, index: number): string {
  const p = spec.moments?.[String(index + 1)] ?? spec.lines[String(step.line)];
  if (p === undefined) throw new Error(`no line pattern for line ${step.line}`);
  return fill(p, 'ret' in step && step.ret !== undefined ? { ...step.vars, ret: step.ret } : step.vars);
}
