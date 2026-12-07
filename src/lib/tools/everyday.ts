/**
 * Everyday tools: calculators (money, math, health, business and marketing), number and text helpers, barcodes,
 * and business documents (invoices, receipts, quotes) made as PDFs. All pure and in-tab; the documents use the
 * pdf-lib engine from pdf.ts. The self-check runs every calculator against worked examples.
 */
import type { Arg, FileTool, Micro, Opts } from './types.ts';
import { lines, randInt } from './micro.ts';
import { lib, safe } from './pdf.ts';

// ---------- shared ----------
const num = (s: string | undefined, label: string, min = -Infinity) => {
  const v = parseFloat(String(s ?? '').replace(/[,_\s]/g, ''));
  if (!Number.isFinite(v)) throw new Error(`${label} must be a number.`);
  if (v < min) throw new Error(`${label} must be at least ${min}.`);
  return v;
};
/** 1234567.891 → "1,234,567.89" (up to `d` decimals, trailing zeros dropped unless fixed). */
export const fmt = (v: number, d = 2, fixed = false) => (Number.isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: fixed ? d : 0, maximumFractionDigits: d }) : v > 0 ? '∞' : v < 0 ? '−∞' : '—');
const money = (v: number) => fmt(v, 2, true);
const pct = (v: number, d = 2) => `${fmt(v, d)}%`;
/** Aligned "label  value" report; a row with no label is the value alone, one with label "#" a heading after a blank line. */
export const report = (rows: [string, string][]) => {
  const w = Math.max(0, ...rows.filter(([k]) => k && k !== '#').map(([k]) => k.length));
  return rows.map(([k, v]) => (k === '#' ? `\n${v}` : k ? `${k.padEnd(w)}  ${v}` : v)).join('\n').trim();
};
type Get = (i: number, min?: number) => number;
/** A calculator: options in a form, a report out. */
const calc = (args: Arg[], f: (get: Get, o: Opts) => [string, string][], more: Partial<Micro> = {}): Micro => ({
  noInput: true, form: true, args, outLabel: 'Result',
  run: (_, o) => report(f((i, min) => num(o.args[i], args[i][0].replace(/\s*\(.*\)$/, ''), min), o)),
  ...more,
});

// ---------- money ----------
/** Monthly payment of a loan: P·r / (1 − (1+r)^−n), or P/n with no interest. */
export const payment = (P: number, annualPct: number, months: number) => { const r = annualPct / 1200; return r ? (P * r) / (1 - (1 + r) ** -months) : P / months; };
/** Year-by-year amortization rows. */
function schedule(P: number, annualPct: number, months: number, extra = 0): [string, string][] {
  const r = annualPct / 1200, pay = payment(P, annualPct, months);
  const rows: [string, string][] = [['#', 'Year   Interest        Principal       Balance']];
  let bal = P, yi = 0, yp = 0;
  for (let m = 1; m <= months && bal > 0.005; m++) {
    const i = bal * r, p = Math.min(bal, pay - i + extra);
    bal -= p; yi += i; yp += p;
    if (m % 12 === 0 || m === months || bal <= 0.005) { rows.push(['', `${String(Math.ceil(m / 12)).padStart(4)}   ${money(yi).padStart(14)}  ${money(yp).padStart(14)}  ${money(Math.max(0, bal)).padStart(14)}`]); yi = yp = 0; }
  }
  return rows;
}
const PER: Record<string, number> = { Yearly: 1, 'Half-yearly': 2, Quarterly: 4, Monthly: 12, Daily: 365 };
/** Future value with compounding n times a year (n = 0: continuous) plus a monthly deposit at each month's end. */
export function compound(P: number, ratePct: number, years: number, n: number, monthly = 0) {
  const r = ratePct / 100, grow = (t: number) => (n ? (1 + r / n) ** (n * t) : Math.exp(r * t));
  let fv = P * grow(years);
  for (let m = 1; m <= Math.round(years * 12); m++) fv += monthly * grow(years - m / 12);
  return fv;
}

const percentage: Micro = {
  noInput: true, form: true, outLabel: 'Result',
  modes: ['What is X% of Y?', 'X is what % of Y?', 'X is Y% of what?'],
  args: [['X', '15', 'number'], ['Y', '80', 'number']],
  run: (_, o) => {
    const x = num(o.args[0], 'X'), y = num(o.args[1], 'Y');
    if (o.mode.startsWith('What')) return report([[`${fmt(x)}% of ${fmt(y)}`, fmt((x * y) / 100, 6)], [`${fmt(y)} + ${fmt(x)}%`, fmt(y * (1 + x / 100), 6)], [`${fmt(y)} − ${fmt(x)}%`, fmt(y * (1 - x / 100), 6)]]);
    if (!y) throw new Error('Y cannot be 0.');
    if (o.mode.startsWith('X is what')) return report([[`${fmt(x)} out of ${fmt(y)}`, pct((x / y) * 100, 4)]]);
    return report([[`${fmt(x)} is ${fmt(y)}% of`, fmt((x * 100) / y, 6)]]);
  },
};
const pctChange = calc([['From', '80', 'number'], ['To', '100', 'number']], (g) => {
  const a = g(0), b = g(1);
  return [['Change', `${b - a >= 0 ? '+' : '−'}${fmt(Math.abs(b - a), 6)}`], ['Percentage change', a ? `${b >= a ? '+' : '−'}${pct(Math.abs((b - a) / a) * 100, 4)}` : 'undefined (from 0)'],
    ['Percentage difference', a + b ? pct((Math.abs(b - a) / ((Math.abs(a) + Math.abs(b)) / 2)) * 100, 4) : '0%'], ['Multiplier', a ? `× ${fmt(b / a, 6)}` : '—']];
});
const gcdN = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
const ratio = calc([['A', '1920', 'number'], ['B', '1080', 'number'], ['Scale A to (optional)', '', 'number']], (g, o) => {
  const a = g(0), b = g(1); if (!b) throw new Error('B cannot be 0.');
  const p = 10 ** Math.max(...[a, b].map((v) => (String(v).split('.')[1] ?? '').length)), A = BigInt(Math.round(a * p)), B = BigInt(Math.round(b * p)), d = gcdN(A, B) || 1n;
  const rows: [string, string][] = [['Simplest form', `${A / d} : ${B / d}`], ['As 1 : n', `1 : ${fmt(b / a, 6)}`], ['As n : 1', `${fmt(a / b, 6)} : 1`], ['Decimal', fmt(a / b, 8)]];
  if (o.args[2].trim()) { const c = g(2); rows.push(['Scaled', `${fmt(c, 6)} : ${fmt((c * b) / a, 6)}`]); }
  return rows;
});
const compoundTool = calc([['Starting amount', '10000', 'number'], ['Annual interest rate (%)', '7', 'number'], ['Years', '10', 'number'], ['Compounding', 'Monthly', 'select:Yearly|Half-yearly|Quarterly|Monthly|Daily|Continuously'], ['Monthly deposit', '0', 'number']], (g, o) => {
  const P = g(0, 0), r = g(1), y = g(2, 0), n = PER[o.args[3]] ?? 0, d = g(4, 0), fv = compound(P, r, y, n, d), paid = P + d * Math.round(y * 12);
  const rows: [string, string][] = [['Final balance', money(fv)], ['Total deposited', money(paid)], ['Interest earned', money(fv - paid)], ['Effective annual rate', pct((n ? (1 + r / 100 / n) ** n - 1 : Math.exp(r / 100) - 1) * 100, 4)], ['#', 'Year   Balance']];
  for (let t = 1; t <= Math.min(60, Math.ceil(y)); t++) rows.push(['', `${String(t).padStart(4)}   ${money(compound(P, r, Math.min(t, y), n, d)).padStart(16)}`]);
  return rows;
});
const cagr = calc([['Starting value', '10000', 'number'], ['Ending value', '25000', 'number'], ['Years', '5', 'number']], (g) => {
  const a = g(0), b = g(1), y = g(2); if (a <= 0 || b < 0 || y <= 0) throw new Error('Values must be positive and years more than 0.');
  return [['CAGR', pct(((b / a) ** (1 / y) - 1) * 100, 4)], ['Total growth', pct((b / a - 1) * 100)], ['Growth multiple', `× ${fmt(b / a, 4)}`]];
});
const loan = (months: boolean) => calc([['Loan amount', months ? '500000' : '25000', 'number'], ['Annual interest rate (%)', months ? '9.5' : '6.5', 'number'], [months ? 'Tenure (months)' : 'Term (years)', months ? '60' : '5', 'number'], ['Extra payment each month', '0', 'number']], (g) => {
  const P = g(0, 0), r = g(1, 0), n = Math.round(g(2, 0.01) * (months ? 1 : 12)), x = g(3, 0); if (!n) throw new Error('The term must be at least one month.');
  const pay = payment(P, r, n), sched = schedule(P, r, n, x), paidMonths = (() => { let b = P, m = 0; while (b > 0.005 && m < n) { b -= Math.min(b, pay - (b * r) / 1200 + x); m++; } return m; })();
  const total = x ? sched.slice(1).reduce((s, [, v]) => s + v.trim().split(/\s+/).slice(1, 3).reduce((t, z) => t + parseFloat(z.replace(/,/g, '')), 0), 0) : pay * n;
  return [[months ? 'Monthly EMI' : 'Monthly payment', money(pay + x)], ['Total paid', money(total)], ['Total interest', money(total - P)], ...(x ? [['Paid off in', `${paidMonths} months (${n - paidMonths} sooner)`] as [string, string]] : []), ...sched];
});
const mortgage = calc([['Home price', '400000', 'number'], ['Down payment (%)', '20', 'number'], ['Annual interest rate (%)', '6.5', 'number'], ['Term (years)', '30', 'number'], ['Property tax per year', '4000', 'number'], ['Insurance per year', '1500', 'number'], ['HOA / fees per month', '0', 'number']], (g) => {
  const price = g(0, 0), down = (price * g(1, 0)) / 100, P = price - down, n = Math.round(g(3, 1) * 12), pi = payment(P, g(2, 0), n), extras = g(4, 0) / 12 + g(5, 0) / 12 + g(6, 0);
  return [['Monthly payment', money(pi + extras)], ['  Principal & interest', money(pi)], ['  Tax, insurance & fees', money(extras)], ['Loan amount', money(P)], ['Down payment', money(down)], ['Total interest', money(pi * n - P)], ['Total cost of the loan', money(pi * n)]];
});
const simple = calc([['Principal', '10000', 'number'], ['Annual rate (%)', '5', 'number'], ['Time (years)', '3', 'number']], (g) => { const I = (g(0) * g(1) * g(2)) / 100; return [['Interest', money(I)], ['Total amount', money(g(0) + I)]]; });
const sip = calc([['Monthly investment', '5000', 'number'], ['Expected annual return (%)', '12', 'number'], ['Years', '10', 'number'], ['Yearly step-up (%)', '0', 'number']], (g) => {
  const r = g(1) / 1200, n = Math.round(g(2, 0) * 12), up = g(3, 0) / 100; let fv = 0, paid = 0, m = g(0, 0);
  for (let i = 0; i < n; i++) { if (i && i % 12 === 0) m *= 1 + up; fv = (fv + m) * (1 + r); paid += m; } // invested at the start of each month
  return [['Future value', money(fv)], ['Total invested', money(paid)], ['Estimated returns', money(fv - paid)], ['Wealth gained', pct(paid ? ((fv - paid) / paid) * 100 : 0)]];
});
const inflation = calc([['Amount today', '100', 'number'], ['Annual inflation (%)', '3', 'number'], ['Years', '10', 'number']], (g) => {
  const a = g(0), f = (1 + g(1) / 100) ** g(2);
  return [['Cost in the future', money(a * f)], [`What ${money(a)} will buy`, `${money(a / f)} of today's money`], ['Purchasing power lost', pct((1 - 1 / f) * 100)]];
});
const savingsGoal = calc([['Goal amount', '50000', 'number'], ['Saved already', '5000', 'number'], ['Annual return (%)', '4', 'number'], ['Years to reach it', '5', 'number']], (g) => {
  const goal = g(0), now = g(1, 0), r = g(2) / 1200, n = Math.round(g(3, 0.01) * 12), left = goal - now * (1 + r) ** n;
  const m = left <= 0 ? 0 : r ? (left * r) / ((1 + r) ** n - 1) : left / n;
  return [['Save each month', money(m)], ['Save each week', money((m * 12) / 52)], ['Total you put in', money(now + m * n)], ['Growth from returns', money(goal - now - m * n > 0 ? goal - now - m * n : 0)]];
});
const rule72 = calc([['Annual return (%)', '8', 'number']], (g) => {
  const r = g(0); if (r <= 0) throw new Error('The rate must be more than 0.');
  return [['Rule of 72', `${fmt(72 / r, 2)} years to double`], ['Exact', `${fmt(Math.log(2) / Math.log(1 + r / 100), 2)} years`], ['To triple', `${fmt(Math.log(3) / Math.log(1 + r / 100), 2)} years`], ['To 10×', `${fmt(Math.log(10) / Math.log(1 + r / 100), 2)} years`]];
});
const unitPrice: Micro = {
  sample: 'Small box, 3.49, 250 g\nLarge box, 5.99, 500 g\nFamily pack, 10.49, 1 kg', placeholder: 'One item per line: name, price, quantity (with a unit: g, kg, ml, l, oz, lb, or none)', outLabel: 'Compared',
  run: (s) => {
    const U: Record<string, [string, number]> = { g: ['g', 1], kg: ['g', 1000], mg: ['g', 0.001], ml: ['ml', 1], l: ['ml', 1000], cl: ['ml', 10], oz: ['g', 28.3495], lb: ['g', 453.592], floz: ['ml', 29.5735], '': ['', 1], pcs: ['', 1], ct: ['', 1] };
    const items = lines(s).filter((l) => l.trim()).map((l) => {
      const [name, price, qty] = l.split(/[,;\t]/).map((x) => x.trim());
      const m = (qty ?? '1').toLowerCase().replace(/\s|\./g, '').match(/^([\d.]+)([a-z]*)$/);
      if (!m || !(m[2] in U)) throw new Error(`"${l}": write name, price, quantity, such as Rice, 4.99, 2 kg.`);
      const [base, f] = U[m[2]], q = parseFloat(m[1]) * f, p = num(price, `The price of ${name}`);
      return { name, p, q, base };
    });
    if (new Set(items.map((i) => i.base)).size > 1) throw new Error('Compare like with like: all weights, all volumes, or all counts.');
    const per = items[0]?.base === 'g' ? [1000, 'kg'] as const : items[0]?.base === 'ml' ? [1000, 'l'] as const : [1, 'item'] as const;
    const best = Math.min(...items.map((i) => i.p / i.q));
    return items.map((i) => `${i.name}: ${money((i.p / i.q) * per[0])} per ${per[1]}${i.p / i.q === best ? '  ← best value' : `  (+${pct((i.p / i.q / best - 1) * 100, 1)})`}`).join('\n');
  },
};
const vat = calc([['Amount', '100', 'number'], ['Tax rate (%)', '20', 'number']], (g, o) => {
  const a = g(0), r = g(1) / 100;
  return o.mode === 'Remove tax' ? [['Net (before tax)', money(a / (1 + r))], ['Tax included', money(a - a / (1 + r))], ['Gross', money(a)]] : [['Net', money(a)], ['Tax', money(a * r)], ['Gross (with tax)', money(a * (1 + r))]];
}, { modes: ['Add tax', 'Remove tax'] });
const weighted: Micro = {
  sample: '85 30\n92 20\n78 50', placeholder: 'One "value weight" pair per line (weights can be %, credits or counts)', outLabel: 'Result',
  run: (s) => {
    const rows = lines(s).filter((l) => l.trim()).map((l) => { const [v, w] = l.trim().split(/[\s,;:]+/); return [num(v, `"${l}" value`), num(w ?? '1', `"${l}" weight`, 0)]; });
    const W = rows.reduce((t, [, w]) => t + w, 0); if (!W) throw new Error('The weights add up to 0.');
    return report([['Weighted average', fmt(rows.reduce((t, [v, w]) => t + v * w, 0) / W, 6)], ['Plain average', fmt(rows.reduce((t, [v]) => t + v, 0) / rows.length, 6)], ['Total weight', fmt(W, 6)], ['Values', String(rows.length)]]);
  },
};
const splitBill = calc([['Bill total', '186.40', 'number'], ['Tip (%)', '15', 'number'], ['People', '4', 'number'], ['Round each share up to', 'Cents', 'select:Cents|0.50|1|5|10']], (g, o) => {
  const bill = g(0, 0), tip = (bill * g(1, 0)) / 100, n = Math.round(g(2, 1)), each = (bill + tip) / n, step = o.args[3] === 'Cents' ? 0.01 : +o.args[3], up = Math.ceil(each / step - 1e-9) * step;
  return [['Each person pays', money(up)], ['Tip', money(tip)], ['Total with tip', money(bill + tip)], ...(up * n - bill - tip > 0.004 ? [['Rounding extra', `${money(up * n - bill - tip)} (more tip)`] as [string, string]] : [])];
});
const tip = calc([['Bill', '64.50', 'number'], ['Tip (%)', '18', 'number'], ['People', '1', 'number']], (g) => {
  const b = g(0, 0), t = (b * g(1, 0)) / 100, n = Math.max(1, Math.round(g(2, 1)));
  return [['Tip', money(t)], ['Total', money(b + t)], ...(n > 1 ? [['Per person', money((b + t) / n)], ['Tip per person', money(t / n)]] as [string, string][] : []), ['#', 'Other tips'], ...[10, 15, 18, 20, 25].map((p) => [`${p}%`, `${money((b * p) / 100)} → ${money(b * (1 + p / 100))}`] as [string, string])];
});
const discount = calc([['Original price', '80', 'number'], ['Discount (%)', '25', 'number'], ['Extra discount (%)', '0', 'number'], ['Sales tax (%)', '0', 'number']], (g) => {
  const p = g(0, 0), a = p * (1 - g(1, 0) / 100), b = a * (1 - g(2, 0) / 100), t = b * (1 + g(3, 0) / 100);
  return [['Final price', money(t)], ['You save', `${money(p - b)} (${pct(((p - b) / p) * 100 || 0)})`], ['After first discount', money(a)], ...(g(3, 0) ? [['Tax', money(t - b)] as [string, string]] : [])];
});
const salary = calc([['Amount', '35', 'number'], ['Per', 'Hour', 'select:Hour|Day|Week|Month|Year'], ['Hours per week', '40', 'number'], ['Days per week', '5', 'number'], ['Weeks worked per year', '52', 'number']], (g, o) => {
  const h = g(2, 0.1), d = g(3, 0.1), w = g(4, 1), mult: Record<string, number> = { Hour: h * w, Day: d * w, Week: w, Month: 12, Year: 1 }, year = g(0) * mult[o.args[1]];
  return [['Hourly', money(year / (h * w))], ['Daily', money(year / (d * w))], ['Weekly', money(year / w)], ['Every two weeks', money((year / w) * 2)], ['Monthly', money(year / 12)], ['Yearly', money(year)]];
});
const roi = calc([['Amount invested', '10000', 'number'], ['Amount returned', '13500', 'number'], ['Years held (optional)', '', 'number']], (g, o) => {
  const a = g(0), b = g(1); if (a <= 0) throw new Error('The amount invested must be more than 0.');
  return [['Profit', money(b - a)], ['ROI', pct(((b - a) / a) * 100)], ...(o.args[2].trim() ? [['Annualized ROI', pct(((b / a) ** (1 / g(2, 0.01)) - 1) * 100)] as [string, string]] : [])];
});
const freelance = calc([['Take-home pay you want per year', '80000', 'number'], ['Business costs per year', '6000', 'number'], ['Tax rate (%)', '25', 'number'], ['Billable hours per week', '25', 'number'], ['Weeks off per year', '6', 'number'], ['Profit buffer (%)', '10', 'number']], (g) => {
  const gross = (g(0, 0) / (1 - g(2, 0) / 100) + g(1, 0)) * (1 + g(5, 0) / 100), hours = g(3, 1) * (52 - g(4, 0)); if (hours <= 0) throw new Error('There are no billable hours left in the year.');
  return [['Hourly rate', money(gross / hours)], ['Day rate (8 h)', money((gross / hours) * 8)], ['Billable hours a year', fmt(hours, 0)], ['Revenue needed', money(gross)]];
});

// ---------- business & marketing ----------
const margin = calc([['Cost', '40', 'number'], ['Selling price', '65', 'number']], (g) => { const c = g(0), p = g(1); if (!p) throw new Error('The price cannot be 0.'); return [['Profit', money(p - c)], ['Gross margin', pct(((p - c) / p) * 100)], ['Markup', c ? pct(((p - c) / c) * 100) : '—']]; });
const markup = calc([['Cost', '40', 'number'], ['Markup (%)', '60', 'number']], (g) => { const c = g(0), p = c * (1 + g(1) / 100); return [['Selling price', money(p)], ['Profit', money(p - c)], ['Gross margin', p ? pct(((p - c) / p) * 100) : '—']]; });
const breakEven = calc([['Fixed costs', '12000', 'number'], ['Price per unit', '49', 'number'], ['Variable cost per unit', '19', 'number']], (g) => {
  const f = g(0, 0), p = g(1), v = g(2), cm = p - v; if (cm <= 0) throw new Error('The price must be above the variable cost, or every sale loses money.');
  return [['Break-even units', fmt(Math.ceil(f / cm), 0)], ['Break-even revenue', money(Math.ceil(f / cm) * p)], ['Contribution per unit', money(cm)], ['Contribution margin', pct((cm / p) * 100)]];
});
const revenue = calc([['Units sold per month', '400', 'number'], ['Price per unit', '29', 'number'], ['Monthly growth (%)', '5', 'number'], ['Months', '12', 'number']], (g) => {
  let u = g(0, 0), total = 0; const p = g(1), gr = g(2) / 100, n = Math.min(120, Math.round(g(3, 1))), rows: [string, string][] = [['#', 'Month  Units      Revenue']];
  for (let m = 1; m <= n; m++) { total += u * p; rows.push(['', `${String(m).padStart(5)}  ${fmt(u, 0).padStart(9)}  ${money(u * p).padStart(14)}`]); u *= 1 + gr; }
  return [['Total revenue', money(total)], ['First month', money(g(0) * p)], ['Annual run rate (last month × 12)', money((u / (1 + gr)) * p * 12)], ...rows];
});
const commission = calc([['Sales amount', '25000', 'number'], ['Commission rate (%)', '8', 'number'], ['Base pay', '0', 'number']], (g) => { const c = (g(0) * g(1)) / 100; return [['Commission', money(c)], ['Total pay', money(c + g(2, 0))]]; });
const roas = calc([['Revenue from ads', '12000', 'number'], ['Ad spend', '3000', 'number'], ['Profit margin (%)', '40', 'number']], (g) => {
  const r = g(0), s = g(1); if (s <= 0) throw new Error('Ad spend must be more than 0.');
  return [['ROAS', `${fmt(r / s, 2)} : 1`], ['ROAS as %', pct((r / s) * 100, 0)], ['Break-even ROAS', g(2) > 0 ? `${fmt(100 / g(2), 2)} : 1` : '—'], ['Profit after ad spend', money((r * g(2)) / 100 - s)]];
});
const ratioOf = (label: string, a: string, b: string, A: string, B: string, f: (x: number, y: number) => [string, string][]) => calc([[a, A, 'number'], [b, B, 'number']], (g) => { if (!g(1)) throw new Error(`${b} cannot be 0.`); return f(g(0), g(1)); }, { outLabel: label });
const conversion = ratioOf('Result', 'Conversions', 'Visitors', '87', '3400', (c, v) => [['Conversion rate', pct((c / v) * 100)], ['Visitors per conversion', fmt(v / c, 1)]]);
const ctr = ratioOf('Result', 'Clicks', 'Impressions', '240', '18000', (c, i) => [['Click-through rate', pct((c / i) * 100)]]);
const cpm = ratioOf('Result', 'Cost', 'Impressions', '450', '120000', (c, i) => [['CPM (cost per 1,000)', money((c / i) * 1000)], ['Cost per impression', fmt(c / i, 6)]]);
const cpc = ratioOf('Result', 'Cost', 'Clicks', '450', '900', (c, k) => [['Cost per click', money(c / k)]]);

// ---------- health & life ----------
/** "180", "5'10", "5 ft 10 in", "70in" → centimetres, given the unit system. */
export function heightCm(s: string, imperial: boolean): number {
  const t = s.trim().toLowerCase(), ft = t.match(/^(\d+(?:\.\d+)?)\s*(?:'|′|ft|feet)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|″|in|inches)?)?$/);
  if (ft) return (+ft[1] * 12 + +(ft[2] ?? 0)) * 2.54;
  const v = num(t.replace(/(cm|in|inches|"|″)$/, ''), 'Height', 0.1);
  return imperial || /in|"|″/.test(t) ? v * 2.54 : v;
}
const bmi = calc([['Units', 'Metric (kg, cm)', 'select:Metric (kg, cm)|Imperial (lb, ft′in″)'], ['Weight', '70', 'number'], ['Height', '175', 'text']], (g, o) => {
  const imp = o.args[0].startsWith('Imperial'), kg = g(1, 1) * (imp ? 0.45359237 : 1), m = heightCm(o.args[2], imp) / 100, b = kg / m ** 2;
  const cat = b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy weight' : b < 30 ? 'Overweight' : b < 35 ? 'Obesity class I' : b < 40 ? 'Obesity class II' : 'Obesity class III';
  const w = (x: number) => (imp ? `${fmt(x / 0.45359237, 1)} lb` : `${fmt(x, 1)} kg`);
  return [['BMI', fmt(b, 1)], ['Category', cat], ['Healthy weight for your height', `${w(18.5 * m * m)} to ${w(24.9 * m * m)}`]];
});
const ACT: Record<string, number> = { 'Sedentary (little exercise)': 1.2, 'Light (1–3 days a week)': 1.375, 'Moderate (3–5 days a week)': 1.55, 'Active (6–7 days a week)': 1.725, 'Very active (hard daily training)': 1.9 };
const calories = calc([['Sex', 'Female', 'select:Female|Male'], ['Age', '30', 'number'], ['Units', 'Metric (kg, cm)', 'select:Metric (kg, cm)|Imperial (lb, ft′in″)'], ['Weight', '65', 'number'], ['Height', '168', 'text'], ['Activity', 'Moderate (3–5 days a week)', `select:${Object.keys(ACT).join('|')}`]], (g, o) => {
  const imp = o.args[2].startsWith('Imperial'), kg = g(3, 1) * (imp ? 0.45359237 : 1), cm = heightCm(o.args[4], imp);
  const bmr = 10 * kg + 6.25 * cm - 5 * g(1, 1) + (o.args[0] === 'Male' ? 5 : -161), t = bmr * ACT[o.args[5]]; // Mifflin-St Jeor
  return [['Maintenance (TDEE)', `${fmt(t, 0)} kcal/day`], ['Resting (BMR)', `${fmt(bmr, 0)} kcal/day`], ['Lose about 0.5 kg a week', `${fmt(t - 500, 0)} kcal/day`], ['Gain about 0.5 kg a week', `${fmt(t + 500, 0)} kcal/day`]];
});
const fuel = calc([['Distance', '350', 'number'], ['Units', 'km & L/100 km', 'select:km & L/100 km|km & km/L|miles & MPG (US)|miles & MPG (UK)'], ['Fuel economy', '6.5', 'number'], ['Fuel price (per litre or gallon)', '1.85', 'number'], ['Round trip', '', 'check']], (g, o) => {
  const d = g(0, 0) * (o.args[4] === '1' ? 2 : 1), e = g(2, 0.01), u = o.args[1];
  const used = u.startsWith('km & L') ? (d * e) / 100 : u.startsWith('km & km') ? d / e : d / e; // litres, or gallons for the MPG units
  const unit = u.includes('MPG') ? (u.includes('US') ? 'US gallons' : 'UK gallons') : 'litres';
  return [['Fuel cost', money(used * g(3, 0))], ['Fuel used', `${fmt(used, 2)} ${unit}`], ['Cost per ' + (u.startsWith('km') ? 'km' : 'mile'), money((used * g(3, 0)) / d)]];
});
const electricity = calc([['Power (watts)', '1500', 'number'], ['Hours per day', '3', 'number'], ['Price per kWh', '0.28', 'number'], ['Days per month', '30', 'number']], (g) => {
  const kwh = (g(0, 0) * g(1, 0)) / 1000, p = g(2, 0);
  return [['Per day', `${money(kwh * p)} (${fmt(kwh, 3)} kWh)`], ['Per month', `${money(kwh * p * g(3, 0))} (${fmt(kwh * g(3, 0), 1)} kWh)`], ['Per year', `${money(kwh * p * 365)} (${fmt(kwh * 365, 0)} kWh)`]];
});
/** "1:02:03", "45:30", "1h 5m", "300" (seconds) → seconds. */
export function hms(s: string): number {
  const t = s.trim(), u = t.match(/^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in)?)?\s*(?:(\d+(?:\.\d+)?)\s*s)?$/i);
  if (u && /[hms]/i.test(t)) return +(u[1] ?? 0) * 3600 + +(u[2] ?? 0) * 60 + +(u[3] ?? 0);
  const p = t.split(':').map(Number);
  if (!t || p.some((x) => !Number.isFinite(x)) || p.length > 3) throw new Error(`"${s}" is not a time. Write h:mm:ss, mm:ss or 1h 20m.`);
  return p.reduce((a, b) => a * 60 + b, 0);
}
const clock = (s: number) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return `${h ? `${h}:` : ''}${h ? String(m).padStart(2, '0') : m}:${r.toFixed(r % 1 ? 1 : 0).padStart(r % 1 ? 4 : 2, '0')}`; };
const RACES: Record<string, number> = { '5K': 5, '10K': 10, 'Half marathon': 21.0975, Marathon: 42.195 };
const pace: Micro = {
  noInput: true, form: true, outLabel: 'Result', modes: ['Pace from time', 'Time from pace'],
  args: [['Distance', '10', 'text'], ['Distance unit', 'km', 'select:km|miles|5K|10K|Half marathon|Marathon'], ['Time, or pace per km/mile', '52:30', 'text']],
  run: (_, o) => {
    const km = o.args[1] in RACES ? RACES[o.args[1]] : num(o.args[0], 'Distance', 0.001) * (o.args[1] === 'miles' ? 1.609344 : 1), t = hms(o.args[2]);
    const total = o.mode === 'Pace from time' ? t : t * (o.args[1] === 'miles' ? km / 1.609344 : km);
    const rows: [string, string][] = [['Time', clock(total)], ['Pace per km', clock(total / km)], ['Pace per mile', clock((total / km) * 1.609344)], ['Speed', `${fmt(km / (total / 3600), 2)} km/h · ${fmt(km / 1.609344 / (total / 3600), 2)} mph`], ['#', 'At this pace']];
    for (const [k, d] of Object.entries(RACES)) rows.push([k, clock((total / km) * d)]);
    return report(rows);
  },
};
/** Years, months and days from a to b (UTC days), like a person counts birthdays. */
export function ymd(a: Date, b: Date): [number, number, number] {
  let y = b.getUTCFullYear() - a.getUTCFullYear(), m = b.getUTCMonth() - a.getUTCMonth(), d = b.getUTCDate() - a.getUTCDate();
  if (d < 0) { m--; d += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate(); }
  if (m < 0) { y--; m += 12; }
  return [y, m, d];
}
const day = (s: string, label: string) => { const m = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); const t = m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; if (!m || new Date(t).getUTCDate() !== +m[3]) throw new Error(`${label}: write the date as YYYY-MM-DD.`); return new Date(t); };
const today = () => new Date().toISOString().slice(0, 10);
const age: Micro = {
  noInput: true, form: true, outLabel: 'Age', args: [['Date of birth (YYYY-MM-DD)', '1990-06-15', 'text'], ['Age on (empty = today)', '', 'text']],
  run: (_, o) => {
    const a = day(o.args[0], 'Date of birth'), b = day(o.args[1].trim() || today(), 'Age on'); if (b < a) throw new Error('The date of birth is after the other date.');
    const [y, m, d] = ymd(a, b), days = (b.getTime() - a.getTime()) / 864e5;
    let next = new Date(Date.UTC(b.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate())); if (next < b || (next.getUTCMonth() !== a.getUTCMonth())) next = new Date(Date.UTC(b.getUTCFullYear() + 1, a.getUTCMonth(), a.getUTCDate()));
    const until = Math.round((next.getTime() - b.getTime()) / 864e5), wd = (x: Date) => x.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    return report([['Age', `${y} years, ${m} months, ${d} days`], ['In months', fmt(y * 12 + m, 0)], ['In weeks', `${fmt(Math.floor(days / 7), 0)} weeks, ${days % 7} days`], ['In days', fmt(days, 0)], ['Born on a', wd(a)], ['Next birthday', until === 0 ? 'Today. Happy birthday!' : `in ${until} days, a ${wd(next)} (turning ${y + 1})`]]);
  },
};

// ---------- math ----------
/** Miller–Rabin with the bases that make it exact below 3.3 × 10^24. */
export function isPrime(n: bigint): boolean {
  if (n < 2n) return false;
  for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n]) { if (n === p) return true; if (n % p === 0n) return false; }
  let d = n - 1n, s = 0; while (!(d & 1n)) { d >>= 1n; s++; }
  const pow = (b: bigint, e: bigint) => { let r = 1n; b %= n; while (e) { if (e & 1n) r = (r * b) % n; b = (b * b) % n; e >>= 1n; } return r; };
  next: for (const a of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n]) {
    let x = pow(a, d); if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < s; i++) { x = (x * x) % n; if (x === n - 1n) continue next; }
    return false;
  }
  return true;
}
/** Prime factors, smallest first (trial division, then Pollard's rho). */
export function factor(n: bigint): bigint[] {
  const out: bigint[] = [];
  for (const p of [2n, 3n, 5n]) while (n % p === 0n) { out.push(p); n /= p; }
  for (let p = 7n, i = 0; p * p <= n && p < 100000n; p += [4n, 2n, 4n, 2n, 4n, 6n, 2n, 6n][i++ % 8]) while (n % p === 0n) { out.push(p); n /= p; }
  const rho = (m: bigint): bigint => {
    for (let c = 1n; ; c++) {
      let x = 2n, y = 2n, d = 1n; const f = (v: bigint) => (v * v + c) % m;
      while (d === 1n) { x = f(x); y = f(f(y)); d = gcdN(x - y, m); }
      if (d !== m) return d;
    }
  };
  const split = (m: bigint) => { if (m === 1n) return; if (isPrime(m)) { out.push(m); return; } const d = rho(m); split(d); split(m / d); };
  split(n);
  return out.sort((a, b) => (a < b ? -1 : 1));
}
const bigOf = (s: string) => { const t = s.trim().replace(/[,_\s]/g, ''); if (!/^-?\d+$/.test(t)) throw new Error(`"${s}" is not a whole number.`); return BigInt(t); };
const nums = (s: string) => s.split(/[\s,;]+/).filter(Boolean);
const prime: Micro = {
  sample: '97\n1001\n2147483647\n600851475143', placeholder: 'Whole numbers, one per line or separated by spaces', outLabel: 'Result',
  run: (s) => nums(s).map((t) => {
    const n = bigOf(t); if (n > 10n ** 30n) throw new Error(`${t} is too large; up to 30 digits.`);
    if (n < 2n) return `${n}: not prime (primes start at 2)`;
    if (isPrime(n)) { let p = n + 1n; while (!isPrime(p)) p++; return `${n}: prime · next prime ${p}`; }
    const f = factor(n), grouped = [...new Set(f)].map((p) => { const k = f.filter((q) => q === p).length; return k > 1 ? `${p}^${k}` : `${p}`; });
    return `${n}: not prime = ${grouped.join(' × ')}`;
  }).join('\n'),
};
const gcdLcm: Micro = {
  sample: '12 18 30', placeholder: 'Two or more whole numbers', outLabel: 'Result',
  run: (s) => {
    const v = nums(s).map(bigOf); if (v.length < 2) throw new Error('Give at least two numbers.');
    const g = v.reduce(gcdN), l = v.reduce((a, b) => (a && b ? (a / gcdN(a, b)) * (b < 0n ? -b : b) : 0n));
    return report([['GCD (greatest common divisor)', String(g)], ['LCM (least common multiple)', String(l < 0n ? -l : l)], ['Coprime', g === 1n ? 'yes' : 'no']]);
  },
};
export const fact = (n: number) => { let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i; return r; };
const factorial = calc([['n', '20', 'number']], (g) => {
  const n = g(0, 0); if (!Number.isInteger(n) || n > 10000) throw new Error('n must be a whole number from 0 to 10,000.');
  const s = fact(n).toString(), zeros = s.length - s.replace(/0+$/, '').length;
  return [['n!', s.length > 2000 ? `${s.slice(0, 60)}… (${s.length} digits; copy for all)` : s], ['Digits', fmt(s.length, 0)], ['Trailing zeros', String(zeros)], ['Scientific', s.length > 15 ? `${s[0]}.${s.slice(1, 10)} × 10^${s.length - 1}` : s]];
}, { outLabel: 'Result' });
const exponent = calc([['Base (x)', '2', 'number'], ['Exponent / root (n)', '10', 'number']], (g, o) => {
  const x = g(0), n = g(1);
  if (o.mode.startsWith('Root')) { if (!n) throw new Error('n cannot be 0.'); const r = x < 0 && Math.round(n) === n && n % 2 ? -((-x) ** (1 / n)) : x ** (1 / n); return [[`${fmt(n)}th root of ${fmt(x)}`, Number.isNaN(r) ? 'not a real number' : fmt(r, 12)]]; }
  const big = Number.isInteger(x) && Number.isInteger(n) && n >= 0 && n <= 5000 && Math.abs(x) ** n > 2 ** 53 ? (BigInt(x) ** BigInt(n)).toString() : '';
  return [[`${fmt(x)} ^ ${fmt(n)}`, big ? (big.length > 2000 ? `${big.slice(0, 60)}… (${big.length} digits)` : big) : fmt(x ** n, 12)], ...(big ? [] : [['Scientific', (x ** n).toExponential(10)] as [string, string]])];
}, { modes: ['Power (xⁿ)', 'Root (ⁿ√x)'] });
const logarithm = calc([['Value (x)', '1000', 'number'], ['Base', '10', 'text']], (g, o) => {
  const x = g(0); if (x <= 0) throw new Error('The logarithm is only defined for x > 0.');
  const b = o.args[1].trim().toLowerCase() === 'e' ? Math.E : num(o.args[1], 'Base', 0); if (b <= 0 || b === 1) throw new Error('The base must be positive and not 1.');
  return [[`log base ${o.args[1].trim()} of ${fmt(x)}`, fmt(Math.log(x) / Math.log(b), 12)], ['ln (base e)', fmt(Math.log(x), 12)], ['log₁₀', fmt(Math.log10(x), 12)], ['log₂', fmt(Math.log2(x), 12)]];
});
const modulo: Micro = {
  noInput: true, form: true, outLabel: 'Result', args: [['a (dividend)', '-17', 'text'], ['n (divisor)', '5', 'text']],
  run: (_, o) => {
    const ints = [o.args[0], o.args[1]].every((s) => /^\s*-?\d+\s*$/.test(s));
    if (ints) { const a = bigOf(o.args[0]), n = bigOf(o.args[1]); if (!n) throw new Error('n cannot be 0.'); const r = a % n, m = ((r % n) + n) % n; return report([['a mod n (math, never negative)', String(m < 0n ? -m : m)], ['Remainder (a % n in C, JS, Java)', String(r)], ['Quotient (truncated)', String(a / n)]]); }
    const a = num(o.args[0], 'a'), n = num(o.args[1], 'n'); if (!n) throw new Error('n cannot be 0.');
    return report([['a mod n (math)', fmt(((a % n) + Math.abs(n)) % Math.abs(n), 12)], ['Remainder (a % n)', fmt(a % n, 12)], ['Quotient (truncated)', fmt(Math.trunc(a / n), 0)]]);
  },
};
export function quadratic(a: number, b: number, c: number): string[] {
  if (!a) { if (!b) return [c ? 'No solution' : 'Every x is a solution']; return [`Linear: x = ${fmt(-c / b, 10)}`]; }
  const D = b * b - 4 * a * c, re = -b / (2 * a), out = [`Discriminant  ${fmt(D, 10)}`];
  if (D > 0) { const s = Math.sqrt(D); const x1 = (-b + Math.sign(b || 1) * -s) / (2 * a), x2 = c / (a * x1); out.push(`x₁ = ${fmt(Math.min(x1, x2), 10)}`, `x₂ = ${fmt(Math.max(x1, x2), 10)}`); } // stable form: no cancellation
  else if (D === 0) out.push(`x = ${fmt(re, 10)} (a double root)`);
  else { const im = Math.sqrt(-D) / (2 * Math.abs(a)); out.push(`x₁ = ${fmt(re, 10)} + ${fmt(im, 10)}i`, `x₂ = ${fmt(re, 10)} − ${fmt(im, 10)}i`); }
  out.push(`Vertex  (${fmt(re, 10)}, ${fmt(c - (b * b) / (4 * a), 10)})`);
  return out;
}
const quad = calc([['a', '1', 'number'], ['b', '-3', 'number'], ['c', '2', 'number']], (g) => quadratic(g(0), g(1), g(2)).map((l) => ['', l] as [string, string]), { outLabel: 'Roots' });
const proportion = calc([['A', '3', 'number'], ['B', '4', 'number'], ['C', '9', 'number']], (g) => { if (!g(0)) throw new Error('A cannot be 0.'); return [['A / B = C / X', `X = ${fmt((g(1) * g(2)) / g(0), 10)}`]]; });

/** Exact rational arithmetic for the fraction calculator: + − × ÷, parentheses, mixed numbers (1 1/2) and decimals. */
type Q = [bigint, bigint];
const q = (n: bigint, d: bigint): Q => { if (!d) throw new Error('Division by zero.'); const g = gcdN(n, d) || 1n, s = d < 0n ? -1n : 1n; return [(s * n) / g, (s * d) / g]; };
export function fraction(src: string): Q {
  const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').match(/\d+(?:\.\d+)?|[-+*/()]/g) ?? [];
  if (t.join('') !== src.replace(/[\s×÷−]/g, (c) => ({ '×': '*', '÷': '/', '−': '-' }[c] ?? '')).trim()) throw new Error('Use numbers, fractions such as 3/4, + − × ÷ and parentheses.');
  let i = 0;
  const atom = (): Q => {
    const tk = t[i++];
    if (tk === '(') { const v = sum(); if (t[i++] !== ')') throw new Error('A parenthesis is not closed.'); return v; }
    if (tk === '-') { const v = atom(); return [-v[0], v[1]]; }
    if (!tk || !/\d/.test(tk)) throw new Error(`Unexpected "${tk ?? 'end'}".`);
    const [w, f = ''] = tk.split('.'), v = q(BigInt(w + f), 10n ** BigInt(f.length));
    // mixed number: a whole number directly followed by n/d
    if (/^\d+$/.test(t[i] ?? '') && t[i + 1] === '/' && /^\d+$/.test(t[i + 2] ?? '') && !tk.includes('.')) { const fr = q(BigInt(t[i]), BigInt(t[i + 2])); i += 3; return q(v[0] * fr[1] + fr[0], fr[1]); }
    // a written fraction (7/8) is one number, so ÷ 7/8 divides by seven-eighths
    if (!tk.includes('.') && t[i] === '/' && /^\d+$/.test(t[i + 1] ?? '')) { const dd = BigInt(t[i + 1]); i += 2; return q(v[0], dd); }
    return v;
  };
  const prod = (): Q => { let v = atom(); while (t[i] === '*' || t[i] === '/') { const op = t[i++], w = atom(); v = op === '*' ? q(v[0] * w[0], v[1] * w[1]) : q(v[0] * w[1], v[1] * w[0]); } return v; };
  const sum = (): Q => { let v = prod(); while (t[i] === '+' || t[i] === '-') { const op = t[i++], w = prod(); v = q(v[0] * w[1] + (op === '+' ? 1n : -1n) * w[0] * v[1], v[1] * w[1]); } return v; };
  const v = sum(); if (i < t.length) throw new Error(`Unexpected "${t[i]}".`);
  return v;
}
const fractionTool: Micro = {
  sample: '1/2 + 3/4\n2 1/3 × 3/7\n(5/6 - 1/4) ÷ 7/8', placeholder: 'One calculation per line, such as 1/2 + 3/4 or 2 1/3 × 3/7', outLabel: 'Result',
  run: (s) => lines(s).filter((l) => l.trim()).map((l) => {
    const [n, d] = fraction(l), whole = n / d, rest = n % d, mixed = whole && rest ? `${whole} ${rest < 0n ? -rest : rest}/${d}` : '';
    return `${l.trim()} = ${d === 1n ? n : `${n}/${d}`}${mixed ? `  (${mixed})` : ''}  ≈ ${fmt(Number(n) / Number(d), 10)}`;
  }).join('\n'),
};

/** Scientific calculator: + − × ÷ ^ %, !, parentheses, functions, pi and e, ans, and variables (x = 3). */
const FN: Record<string, (x: number, deg: boolean) => number> = {
  sin: (x, d) => Math.sin(d ? (x * Math.PI) / 180 : x), cos: (x, d) => Math.cos(d ? (x * Math.PI) / 180 : x), tan: (x, d) => Math.tan(d ? (x * Math.PI) / 180 : x),
  asin: (x, d) => Math.asin(x) * (d ? 180 / Math.PI : 1), acos: (x, d) => Math.acos(x) * (d ? 180 / Math.PI : 1), atan: (x, d) => Math.atan(x) * (d ? 180 / Math.PI : 1),
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp,
  abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round, sign: Math.sign,
};
export function evaluate(src: string, vars: Record<string, number>, deg = false): number {
  const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').match(/\d*\.?\d+(?:e[-+]?\d+)?|[a-z_]\w*|\*\*|[-+*/^%!(),]|\S/gi) ?? [];
  let i = 0;
  const peek = () => t[i], take = () => t[i++];
  const primary = (): number => {
    const tk = take();
    if (tk === undefined) throw new Error('The expression ends too soon.');
    if (tk === '(') { const v = expr(); if (take() !== ')') throw new Error('A parenthesis is not closed.'); return v; }
    if (/^\d|^\./.test(tk)) return parseFloat(tk);
    if (/^[a-z_]/i.test(tk)) {
      const k = tk.toLowerCase();
      if (k in FN) { if (peek() !== '(') throw new Error(`Write ${k}(…) with parentheses.`); take(); const v = expr(); if (take() !== ')') throw new Error('A parenthesis is not closed.'); return FN[k](v, deg); }
      if (k === 'pi') return Math.PI; if (k === 'e') return Math.E;
      if (k in vars) return vars[k];
      throw new Error(`Unknown name "${tk}".`);
    }
    throw new Error(`Unexpected "${tk}".`);
  };
  const postfix = (): number => { let v = primary(); while (peek() === '!') { take(); if (v < 0 || !Number.isInteger(v) || v > 170) throw new Error('! needs a whole number from 0 to 170.'); v = Number(fact(v)); } return v; };
  const unary = (): number => (peek() === '-' ? (take(), -unary()) : peek() === '+' ? (take(), unary()) : power());
  const power = (): number => { const b = postfix(); if (peek() === '^' || peek() === '**') { take(); return b ** unary(); } return b; }; // right-associative; -2^2 = -4
  const term = (): number => {
    let v = unary();
    for (;;) {
      const op = peek();
      if (op === '*' || op === '/' || op === '%') { take(); const w = unary(); v = op === '*' ? v * w : op === '/' ? v / w : v % w; }
      else if (op && (op === '(' || /^[a-z_]/i.test(op) || /^\d|^\./.test(op))) v *= unary(); // implicit: 2pi, 3(4+1)
      else return v;
    }
  };
  const expr = (): number => { let v = term(); while (peek() === '+' || peek() === '-') { const op = take(), w = term(); v = op === '+' ? v + w : v - w; } return v; };
  const v = expr(); if (i < t.length) throw new Error(`Unexpected "${t[i]}".`);
  return v;
}
const scientific: Micro = {
  sample: 'sqrt(2) * 10^3\nsin(30) + cos(60)\nr = 2.5\npi r^2\nans / 2\n10!', placeholder: 'One calculation per line. Functions: sin cos tan asin acos atan sinh cosh tanh sqrt cbrt ln log log2 exp abs floor ceil round. Names: pi, e, ans. Set variables with x = 3.',
  outLabel: 'Result', modes: ['Degrees', 'Radians'],
  run: (s, o) => {
    const vars: Record<string, number> = { ans: 0 };
    return lines(s).map((l) => {
      const src = l.replace(/#.*/, '').trim(); if (!src) return '';
      const m = src.match(/^([a-z_]\w*)\s*=(?!=)\s*(.+)$/i);
      if (m && (m[1].toLowerCase() in FN || ['pi', 'e', 'ans'].includes(m[1].toLowerCase()))) throw new Error(`"${m[1]}" is a built-in name.`);
      const v = evaluate(m ? m[2] : src, vars, o.mode === 'Degrees');
      vars.ans = v; if (m) vars[m[1].toLowerCase()] = v;
      const shown = Number.isFinite(v) ? (Math.abs(v) >= 1e15 || (v && Math.abs(v) < 1e-9) ? v.toExponential(10) : String(parseFloat(v.toPrecision(14)))) : String(v);
      return `${m ? `${m[1]} = ` : ''}${shown}`;
    }).join('\n');
  },
};

// ---------- number & text helpers ----------
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALE = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion'];
const under1000 = (n: number) => { const h = Math.floor(n / 100), r = n % 100, t = r < 20 ? (r ? ONES[r] : '') : TENS[Math.floor(r / 10)] + (r % 10 ? `-${ONES[r % 10]}` : ''); return [h ? `${ONES[h]} hundred` : '', t].filter(Boolean).join(' '); };
/** Whole number (as digits) to English words, short scale. */
export function words(digits: string): string {
  const d = digits.replace(/^0+(?=\d)/, '');
  if (d === '0') return 'zero';
  if (d.length > 36) throw new Error('Numbers up to 36 digits.');
  const groups: number[] = []; for (let e = d.length; e > 0; e -= 3) groups.push(+d.slice(Math.max(0, e - 3), e));
  return groups.map((g, i) => (g ? `${under1000(g)}${SCALE[i] ? ` ${SCALE[i]}` : ''}` : '')).filter(Boolean).reverse().join(' ');
}
/** Indian system: thousand, lakh, crore (then crores of crores). */
export function wordsIndian(digits: string): string {
  let d = digits.replace(/^0+(?=\d)/, ''); if (d === '0') return 'zero';
  const parts: string[] = [];
  const crore = d.length > 7 ? d.slice(0, -7) : ''; d = d.slice(-7);
  if (crore) parts.push(`${wordsIndian(crore)} crore`);
  const n = +d, lakh = Math.floor(n / 1e5), th = Math.floor((n % 1e5) / 1000), rest = n % 1000;
  if (lakh) parts.push(`${under1000(lakh)} lakh`); if (th) parts.push(`${under1000(th)} thousand`); if (rest) parts.push(under1000(rest));
  return parts.join(' ');
}
const ORD: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
export const ordinal = (w: string) => w.replace(/(\w+)$/, (x) => ORD[x] ?? (x.endsWith('y') ? `${x.slice(0, -1)}ieth` : `${x}th`));
const numberWords: Micro = {
  sample: '42\n1999\n-7.25\n1000000001', placeholder: 'Numbers, one per line', outLabel: 'Words', modes: ['Words', 'Ordinal (first, second)', 'Indian (lakh, crore)'],
  run: (s, o) => lines(s).filter((l) => l.trim()).map((l) => {
    const m = l.trim().replace(/,/g, '').match(/^(-)?(\d+)(?:\.(\d+))?$/); if (!m) throw new Error(`"${l}" is not a number.`);
    const w = (o.mode.startsWith('Indian') ? wordsIndian : words)(m[2]);
    if (o.mode.startsWith('Ordinal')) { if (m[1] || m[3]) throw new Error('Ordinals need a positive whole number.'); return `${l.trim()}: ${ordinal(w)}`; }
    return `${l.trim()}: ${m[1] ? 'minus ' : ''}${w}${m[3] ? ` point ${[...m[3]].map((c) => ONES[+c]).join(' ')}` : ''}`;
  }).join('\n'),
};
const CUR: Record<string, [string, string, string, string, boolean]> = { // major one, major many, minor one, minor many, Indian grouping
  'US dollar': ['dollar', 'dollars', 'cent', 'cents', false], Euro: ['euro', 'euros', 'cent', 'cents', false], 'British pound': ['pound', 'pounds', 'penny', 'pence', false],
  'Indian rupee': ['rupee', 'rupees', 'paisa', 'paise', true], 'Canadian dollar': ['dollar', 'dollars', 'cent', 'cents', false], 'Australian dollar': ['dollar', 'dollars', 'cent', 'cents', false],
  'Swiss franc': ['franc', 'francs', 'centime', 'centimes', false], 'Japanese yen': ['yen', 'yen', '', '', false], 'Chinese yuan': ['yuan', 'yuan', 'fen', 'fen', false], 'UAE dirham': ['dirham', 'dirhams', 'fils', 'fils', false],
};
const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
export function amountWords(amount: string, cur: string, caps = 'Title Case'): string {
  const m = amount.trim().replace(/[,\s]/g, '').match(/^(\d+)(?:\.(\d{1,2}))?$/); if (!m) throw new Error('Write the amount as digits, such as 1250.50.');
  const [one, many, mOne, mMany, indian] = CUR[cur] ?? CUR['US dollar'], major = (indian ? wordsIndian : words)(m[1]), minor = m[2] ? +m[2].padEnd(2, '0') : 0;
  let s = indian ? `${m[1] === '1' ? one : many} ${major}` : `${major} ${m[1] === '1' ? one : many}`; // Indian cheques lead with "Rupees"
  if (minor && mOne) s += ` and ${words(String(minor))} ${minor === 1 ? mOne : mMany}`;
  s += ' only';
  return caps === 'UPPER CASE' ? s.toUpperCase() : caps === 'Sentence case' ? s[0].toUpperCase() + s.slice(1) : title(s);
}
const amountTool = calc([['Amount', '125430.75', 'text'], ['Currency', 'US dollar', `select:${Object.keys(CUR).join('|')}`], ['Style', 'Title Case', 'select:Title Case|UPPER CASE|Sentence case']], (_, o) => [['', amountWords(o.args[0], o.args[1], o.args[2])]], { outLabel: 'In words' });

/** Unicode styles. Letters from the Mathematical Alphanumeric block, with its holes filled from Letterlike Symbols. */
/** Letters the Mathematical Alphanumeric block leaves out, because Letterlike Symbols already had them. */
const HOLES: Record<string, Record<string, string>> = {
  Italic: { h: 'ℎ' }, Script: { B: 'ℬ', E: 'ℰ', F: 'ℱ', H: 'ℋ', I: 'ℐ', L: 'ℒ', M: 'ℳ', R: 'ℛ', e: 'ℯ', g: 'ℊ', o: 'ℴ' },
  Fraktur: { C: 'ℭ', H: 'ℌ', I: 'ℑ', R: 'ℜ', Z: 'ℨ' }, 'Double-struck': { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
};
const MATH: [string, number, number | null][] = [ // name, offset of A in the block, offset of digit 0 (null: none)
  ['Bold', 0x1d400, 0x1d7ce], ['Italic', 0x1d434, null], ['Bold italic', 0x1d468, null], ['Script', 0x1d49c, null], ['Bold script', 0x1d4d0, null], ['Fraktur', 0x1d504, null], ['Double-struck', 0x1d538, 0x1d7d8],
  ['Bold fraktur', 0x1d56c, null], ['Sans', 0x1d5a0, 0x1d7e2], ['Sans bold', 0x1d5d4, 0x1d7ec], ['Sans italic', 0x1d608, null], ['Sans bold italic', 0x1d63c, null], ['Monospace', 0x1d670, 0x1d7f6],
];
function mathStyle(s: string, A: number, zero: number | null, name: string): string {
  return [...s].map((c) => {
    const k = c.charCodeAt(0);
    if (/[A-Za-z]/.test(c)) return HOLES[name]?.[c] ?? String.fromCodePoint(A + (k <= 90 ? k - 65 : 26 + k - 97));
    if (zero !== null && k >= 48 && k <= 57) return String.fromCodePoint(zero + k - 48);
    return c;
  }).join('');
}
const SMALL = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ', FLIP_FROM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?\'"()[]{}<>&_', FLIP_TO = 'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz∀ᗺƆᗡƎℲ⅁HIſꓘ˥WNOԀῸᴚS⊥∩ΛMX⅄Z0ƖᄅƐㄣϛ9ㄥ86˙\'¡¿,„)(][}{><⅋‾';
const flipMap = new Map([...FLIP_FROM].map((c, i) => [c, [...FLIP_TO][i]]));
export function fancy(s: string): [string, string][] {
  const out: [string, string][] = MATH.map(([n, A, z]) => [n, mathStyle(s, A, z, n)]);
  const map = (f: (c: string) => string) => [...s].map(f).join('');
  out.push(['Circled', map((c) => /[A-Z]/.test(c) ? String.fromCodePoint(0x24b6 + c.charCodeAt(0) - 65) : /[a-z]/.test(c) ? String.fromCodePoint(0x24d0 + c.charCodeAt(0) - 97) : /[1-9]/.test(c) ? String.fromCodePoint(0x2460 + +c - 1) : c === '0' ? '⓪' : c)]);
  out.push(['Squared', map((c) => /[A-Za-z]/.test(c) ? String.fromCodePoint(0x1f130 + c.toUpperCase().charCodeAt(0) - 65) : c)]);
  out.push(['Fullwidth', map((c) => (c >= '!' && c <= '~' ? String.fromCodePoint(c.charCodeAt(0) + 0xfee0) : c === ' ' ? '　' : c))]);
  out.push(['Small caps', map((c) => /[a-z]/.test(c) ? SMALL[c.charCodeAt(0) - 97] : c)]);
  out.push(['Upside down', [...s].reverse().map((c) => flipMap.get(c) ?? c).join('')]);
  out.push(['Strikethrough', map((c) => (c === ' ' ? c : `${c}̶`))], ['Underline', map((c) => `${c}̲`)]);
  return out;
}
/** Back to plain: NFKC folds the math, circled, squared and fullwidth letters; the rest are mapped by hand. */
export function plain(s: string): string {
  const back = new Map<string, string>([...[...SMALL].map((c, i) => [c, String.fromCharCode(97 + i)] as [string, string]), ...[...flipMap].map(([a, b]) => [b, a] as [string, string])]);
  let t = s.normalize('NFKC').replace(/[̀-ͯ⃐-⃿]/g, '');
  t = [...t].map((c) => (/[🄰-🅉]/u.test(c) ? String.fromCharCode(65 + c.codePointAt(0)! - 0x1f130) : c)).join('');
  const flipped = [...t].filter((c) => 'ɐɔǝɟƃɥᴉɾʞɯɹʇʌʍʎ∀ᗺƆᗡƎℲ⅁ſꓘ˥ԀῸᴚ⊥∩Λ⅄Ɩᄅㄣϛㄥ¡¿„⅋‾'.includes(c)).length;
  if (flipped >= 2) return [...t].reverse().map((c) => back.get(c) ?? c).join('');
  return [...t].map((c) => (SMALL.includes(c) ? back.get(c)! : c)).join('');
}
/** One fancy style alone (bold-text-generator…), for its own landing page. */
const oneStyle = (name: string): Micro => ({ sample: 'Hello World 2025', outLabel: name, run: (s) => (s ? fancy(s).find(([n]) => n === name)![1] : '') });
const fancyTool: Micro = { sample: 'Hello World 2025', outLabel: 'Styles', run: (s) => (s ? fancy(s).map(([n, v]) => `${n.padEnd(17)} ${v}`).join('\n') : '') };
const plainTool: Micro = { sample: '𝐇𝐞𝐥𝐥𝐨 𝓦𝓸𝓻𝓵𝓭 ⓕⓐⓝⓒⓨ ᴛᴇxᴛ', outLabel: 'Plain text', run: (s) => plain(s) };

const pick: Micro = {
  sample: 'Alice\nBob\nCarol\nDave\nEve', placeholder: 'One name or option per line', outLabel: 'Picked', random: true,
  args: [['How many', '1', 'number'], ['Mode', 'Pick', 'select:Pick|Shuffle all|Make teams']],
  run: (s, o) => {
    const items = lines(s).map((l) => l.trim()).filter(Boolean); if (!items.length) return '';
    const a = [...items]; for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } // Fisher–Yates, crypto random
    const k = Math.max(1, Math.round(num(o.args[0], 'How many', 1)));
    if (o.args[1] === 'Shuffle all') return a.join('\n');
    if (o.args[1] === 'Make teams') return Array.from({ length: Math.min(k, a.length) }, (_, t) => `Team ${t + 1}: ${a.filter((__, i) => i % Math.min(k, a.length) === t).join(', ')}`).join('\n');
    return a.slice(0, Math.min(k, a.length)).join('\n');
  },
};
export function rollDice(spec: string, rand = randInt): { rolls: number[]; total: number } {
  const m = spec.replace(/\s/g, '').toLowerCase().match(/^(\d*)d(\d+|%)([+-]\d+)?$/); if (!m) throw new Error('Write dice like 2d6, d20, 3d8+2 or d%.');
  const n = +(m[1] || 1), sides = m[2] === '%' ? 100 : +m[2]; if (n < 1 || n > 1000 || sides < 2 || sides > 1e6) throw new Error('1 to 1,000 dice, each with 2 to 1,000,000 sides.');
  const rolls = Array.from({ length: n }, () => rand(sides) + 1);
  return { rolls, total: rolls.reduce((a, b) => a + b, 0) + +(m[3] ?? 0) };
}
const dice: Micro = {
  noInput: true, random: true, outLabel: 'Result', modes: ['Dice', 'Coin flip'], args: [['Dice (e.g. 2d6+1) or coins', '2d6', 'text']],
  run: (_, o) => {
    if (o.mode === 'Coin flip') { const n = Math.min(1000, Math.max(1, parseInt(o.args[0]) || 1)), f = Array.from({ length: n }, () => (randInt(2) ? 'Heads' : 'Tails')); return n === 1 ? f[0] : `${f.join(', ')}\n\nHeads ${f.filter((x) => x === 'Heads').length} · Tails ${f.filter((x) => x === 'Tails').length}`; }
    const r = rollDice(o.args[0]); return r.rolls.length === 1 && !/[+-]/.test(o.args[0]) ? String(r.total) : `${r.total}\n\nRolls: ${r.rolls.join(', ')}`;
  },
};

// ---------- social text ----------
const seg = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
export const graphemes = (s: string) => (seg ? [...seg.segment(s)].length : [...s].length);
/** X counts most Latin text as 1 and CJK and emoji as 2, and every link as 23. */
export function xLength(s: string): number {
  const noUrls = s.replace(/https?:\/\/\S+/g, () => '\u0000'.repeat(23));
  return seg ? [...seg.segment(noUrls)].reduce((t, { segment: g }) => t + (g === '\u0000' ? 1 : /^[\u0000-ჿ -‍‐-‟′-‷]$/.test(g) ? 1 : 2), 0) : [...noUrls].length;
}
const LIMITS: [string, number, (s: string) => number][] = [
  ['X / Twitter post', 280, xLength], ['Threads post', 500, graphemes], ['Bluesky post', 300, graphemes], ['Mastodon post', 500, graphemes], ['Instagram caption', 2200, graphemes],
  ['LinkedIn post', 3000, graphemes], ['Facebook post', 63206, graphemes], ['TikTok caption', 4000, graphemes], ['YouTube title', 100, graphemes], ['YouTube description', 5000, graphemes], ['Pinterest description', 500, graphemes], ['SMS (one message)', 160, (s) => [...s].length],
];
const socialCount: Micro = {
  sample: 'Shipping a tiny tool today 🚀 It formats JSON in your browser, nothing uploaded. Try it: https://example.com/json #webdev #javascript', outLabel: 'Fits?',
  run: (s) => {
    const tags = (s.match(/#[\p{L}\p{N}_]+/gu) ?? []).length, mentions = (s.match(/@\w+/g) ?? []).length;
    return `${graphemes(s)} characters · ${s.trim() ? s.trim().split(/\s+/).length : 0} words · ${tags} hashtags · ${mentions} mentions\n\n${LIMITS.map(([n, max, f]) => { const c = f(s); return `${c <= max ? '✓' : '✗'} ${n.padEnd(22)} ${String(c).padStart(5)} / ${max}${c > max ? `  (${c - max} over)` : `  (${max - c} left)`}`; }).join('\n')}${tags > 30 ? '\n\nInstagram allows at most 30 hashtags.' : ''}`;
  },
};
const caption: Micro = {
  sample: 'New post!   \n\nThree tips for faster builds:\n\n1. Cache dependencies\n2. Run tests in parallel\n\n#devlife #coding', outLabel: 'Ready to paste',
  modes: ['Keep blank lines', 'Dot spacers'],
  run: (s, o) => lines(s).map((l) => l.replace(/\s+$/, '')).map((l) => (l ? l : o.mode === 'Dot spacers' ? '.' : '⠀')).join('\n').replace(/^[⠀.\n]+|[⠀.\n]+$/g, ''),
};
const lineBreaks: Micro = {
  sample: 'This paragraph was copied from a PDF, so every\nline ends with a hard break even though it is\none sentence.\n\n\n\nThis is a second paragraph.', outLabel: 'Result',
  modes: ['Join lines, keep paragraphs', 'Remove all line breaks', 'Remove extra blank lines', 'One sentence per line', 'Line breaks to <br>', 'Line breaks to \\n'],
  run: (s, o) => {
    const t = s.replace(/\r\n?/g, '\n');
    switch (o.mode) {
      case 'Remove all line breaks': return t.replace(/\s*\n\s*/g, ' ').trim();
      case 'Remove extra blank lines': return t.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
      case 'One sentence per line': return t.replace(/\s*\n\s*/g, ' ').replace(/([.!?…]["')\]]?)\s+(?=[A-Z0-9"'(])/g, '$1\n').trim();
      case 'Line breaks to <br>': return t.replace(/\n/g, '<br>\n');
      case 'Line breaks to \\n': return t.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
      default: return t.split(/\n\s*\n/).map((p) => p.replace(/-\n(?=[a-z])/g, '').replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');
    }
  },
};
const hashtags: Micro = {
  sample: 'web development, javascript tips\nopen source; react hooks', placeholder: 'Words or phrases, separated by commas or new lines', outLabel: 'Hashtags',
  args: [['Style', 'CamelCase', 'select:CamelCase|lowercase|Keep as typed'], ['Separate with', 'Space', 'select:Space|New line']],
  run: (s, o) => {
    const tags = [...new Set(s.split(/[,;\n]+|(?<=\S)\s*#/).map((p) => p.replace(/^#/, '').trim()).filter(Boolean).map((p) => {
      const ws = p.split(/[^\p{L}\p{N}_]+/u).filter(Boolean);
      return '#' + (o.args[0] === 'CamelCase' ? ws.map((w) => w[0].toUpperCase() + w.slice(1)).join('') : o.args[0] === 'lowercase' ? ws.join('').toLowerCase() : ws.join(''));
    }).filter((t) => t.length > 1))];
    return tags.join(o.args[1] === 'New line' ? '\n' : ' ') + (tags.length > 30 ? `\n\n(${tags.length} tags; Instagram allows 30.)` : '');
  },
};
/** Split text into posts of at most `max`, at paragraph, sentence, then word boundaries, leaving room for " 1/n". */
export function thread(s: string, max: number, number = true, measure = graphemes): string[] {
  const words = s.replace(/\r\n?/g, '\n').trim().split(/(?<=\n\n)|(?<=[.!?])\s+|\s+/).filter(Boolean);
  for (let guess = 9; ; guess = guess * 10 + 9) {
    const room = number ? max - ` ${guess}/${guess}`.length : max, posts: string[] = [];
    let cur = '';
    for (const w0 of words) {
      const w = w0.replace(/\n+$/, ''), para = /\n\n$/.test(w0), next = cur ? `${cur} ${w}` : w;
      if (measure(next) <= room) cur = next;
      else { if (cur) posts.push(cur); cur = w; while (measure(cur) > room) { const cut = [...cur]; posts.push(cut.slice(0, room).join('')); cur = cut.slice(room).join(''); } }
      if (para && cur) { posts.push(cur); cur = ''; }
    }
    if (cur) posts.push(cur);
    if (posts.length <= guess || !number) return number && posts.length > 1 ? posts.map((p, i) => `${p} ${i + 1}/${posts.length}`) : posts;
  }
}
const threadTool: Micro = {
  sample: 'Here is a thread about writing small tools. Each tool should do one job well and explain itself.\n\nFirst, keep the input forgiving. People paste messy text, so accept it and clean it up.\n\nSecond, show the result as you type. Waiting for a button is slower than it needs to be.\n\nThird, never upload what you do not have to. Doing the work in the browser keeps data private.',
  outLabel: 'Posts', args: [['Limit', 'X / Twitter (280)', 'select:X / Twitter (280)|Threads (500)|Bluesky (300)|Mastodon (500)|LinkedIn comment (1250)'], ['Number posts (1/n)', '1', 'check']],
  run: (s, o) => { const max = +(o.args[0].match(/\d+/)?.[0] ?? 280), p = thread(s, max, o.args[1] === '1', o.args[0].startsWith('X') ? xLength : graphemes); return p.map((x, i) => `— ${i + 1} (${(o.args[0].startsWith('X') ? xLength : graphemes)(x)}/${max}) —\n${x}`).join('\n\n'); },
};

// ---------- barcodes ----------
const C128 = ['212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313', '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111', '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412', '211214', '211232', '2331112'];
/** Code 128 bar widths: set B for text, set C for runs of 4+ digits, with the checksum. */
export function code128(s: string): string {
  if (![...s].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) <= 126)) throw new Error('Code 128 here takes printable ASCII: letters, digits, spaces and punctuation.');
  if (!s) throw new Error('Type something to encode.');
  const codes: number[] = []; let set: 'B' | 'C' | '' = '', i = 0;
  while (i < s.length) {
    const run = s.slice(i).match(/^\d+/)?.[0] ?? '';
    if (run.length >= 4 || (set === 'C' && run.length >= 2)) {
      const take = run.length - (run.length % 2);
      if (set !== 'C') codes.push(set ? 99 : 105); set = 'C';
      for (let k = 0; k < take; k += 2) codes.push(+run.slice(k, k + 2)); i += take;
    } else { if (set !== 'B') codes.push(set ? 100 : 104); set = 'B'; codes.push(s.charCodeAt(i++) - 32); }
  }
  codes.push(codes.reduce((t, c, k) => t + c * (k || 1), 0) % 103, 106);
  return codes.map((c) => C128[c]).join('');
}
const L_CODE = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G_CODE = L_CODE.map((c) => [...c].reverse().map((b) => (b === '1' ? '0' : '1')).join('')), R_CODE = L_CODE.map((c) => [...c].map((b) => (b === '1' ? '0' : '1')).join(''));
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
export const eanCheck = (d: string) => String((10 - ([...d].reverse().reduce((t, c, i) => t + +c * (i % 2 ? 1 : 3), 0) % 10)) % 10);
/** EAN-13 modules (1 = bar) from 12 or 13 digits; a 13th digit must be the right check digit. */
export function ean13(s: string): { digits: string; bits: string } {
  const d = s.replace(/[\s-]/g, ''); if (!/^\d{12,13}$/.test(d)) throw new Error('EAN-13 takes 12 digits (the check digit is added) or all 13.');
  const c = eanCheck(d.slice(0, 12)); if (d.length === 13 && d[12] !== c) throw new Error(`The check digit should be ${c}, not ${d[12]}. Check the number.`);
  const all = d.slice(0, 12) + c, par = PARITY[+all[0]];
  const bits = '101' + [...all.slice(1, 7)].map((x, i) => (par[i] === 'L' ? L_CODE : G_CODE)[+x]).join('') + '01010' + [...all.slice(7)].map((x) => R_CODE[+x]).join('') + '101';
  return { digits: all, bits };
}
export function upcA(s: string): { digits: string; bits: string } {
  const d = s.replace(/[\s-]/g, ''); if (!/^\d{11,12}$/.test(d)) throw new Error('UPC-A takes 11 digits (the check digit is added) or all 12.');
  const c = eanCheck(d.slice(0, 11)); if (d.length === 12 && d[11] !== c) throw new Error(`The check digit should be ${c}, not ${d[11]}. Check the number.`);
  return { digits: d.slice(0, 11) + c, bits: ean13('0' + d.slice(0, 11) + c).bits }; // UPC-A is EAN-13 with a leading 0
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Bars as SVG from 1/0 modules. Retail codes pass `groups` ([text, from module, to module]) so the digits sit between the guard bars. */
function barSvg(mods: string, label: string, opts: { h: number; x: number; color: string; text: boolean }, guards: [number, number][] = [], groups?: [string, number, number][]): string {
  // EAN/UPC guard bars (`guards`) run down past the bottom of the others, between the digit groups
  const q = 10, w = (mods.length + 2 * q) * opts.x, fs = Math.max(10, opts.x * 7), th = opts.text ? fs + 4 : 0, rects: string[] = [];
  for (let i = 0; i < mods.length;) {
    if (mods[i] !== '1') { i++; continue; }
    let j = i; while (mods[j] === '1') j++;
    const tall = guards.some(([g, n]) => i >= g && i < g + n);
    rects.push(`<rect x="${(q + i) * opts.x}" y="0" width="${(j - i) * opts.x}" height="${opts.h + (tall && opts.text ? fs / 2 : 0)}"/>`); i = j;
  }
  const font = `font-family="ui-monospace, Menlo, Consolas, monospace" font-size="${fs}" fill="${esc(opts.color)}"`;
  const texts = !opts.text ? '' : groups
    ? groups.map(([t, a, b]) => `<text x="${(q + (a + b) / 2) * opts.x}" y="${opts.h + fs}" text-anchor="middle" ${font}${t.length > 1 ? ` textLength="${(b - a - 2) * opts.x}" lengthAdjust="spacing"` : ''}>${esc(t)}</text>`).join('')
    : `<text x="${w / 2}" y="${opts.h + fs}" text-anchor="middle" ${font}>${esc(label)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${opts.h + th + 2}" viewBox="0 0 ${w} ${opts.h + th + 2}"><rect width="100%" height="100%" fill="#fff"/><g fill="${esc(opts.color)}">${rects.join('')}</g>${texts}</svg>`;
}
const EAN_GUARDS: [number, number][] = [[0, 3], [45, 5], [92, 3]];
const widthsToBits = (w: string) => [...w].map((n, i) => (i % 2 ? '0' : '1').repeat(+n)).join('');
const barArgs: Arg[] = [['Bar height (px)', '80', 'range:30:200'], ['Bar width (px per module)', '2', 'range:1:6'], ['Color', '#000000', 'color'], ['Show text', '1', 'check']];
const barOpts = (o: Opts, at = 1) => ({ h: num(o.args[at], 'Height', 10), x: num(o.args[at + 1], 'Width', 1), color: o.args[at + 2], text: o.args[at + 3] === '1' });
const barcode: Micro = {
  sample: 'DEVSWIFT-2025-0042', outLabel: 'SVG', png: -1, download: ['barcode.svg', 'image/svg+xml'], args: barArgs,
  run: (s, o) => barSvg(widthsToBits(code128(s.replace(/\n+$/, ''))), s.trim(), barOpts(o, 0)),
  preview: (out) => `<!doctype html><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#f4f4f5">${out}</body>`,
};
const ean: Micro = { ...barcode, sample: '590123412345', download: ['ean13.svg', 'image/svg+xml'], run: (s, o) => { const { digits: d, bits } = ean13(s.trim()); return barSvg(bits, d, barOpts(o, 0), EAN_GUARDS, [[d[0], -8, -1], [d.slice(1, 7), 3, 45], [d.slice(7), 50, 92]]); } };
const upc: Micro = { ...barcode, sample: '03600029145', download: ['upc-a.svg', 'image/svg+xml'], run: (s, o) => { const { digits: d, bits } = upcA(s.trim()); return barSvg(bits, d, barOpts(o, 0), [[0, 10], [45, 5], [85, 10]], [[d[0], -8, -1], [d.slice(1, 6), 10, 45], [d.slice(6, 11), 50, 85], [d[11], 93, 100]]); } };

// ---------- countdown ----------
const countdown: Micro = {
  noInput: true, form: true, tick: 1000, outLabel: 'Time left', args: [['Event', 'New Year', 'text'], ['Date and time (YYYY-MM-DD HH:MM, your time zone)', `${new Date().getFullYear() + 1}-01-01 00:00`, 'text']],
  run: (_, o) => {
    const m = o.args[1].trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/); if (!m) throw new Error('Write the date as YYYY-MM-DD, with HH:MM if you like.');
    const at = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)), ms = at.getTime() - Date.now(), past = ms < 0, s = Math.floor(Math.abs(ms) / 1000);
    const d = Math.floor(s / 86400), parts = `${d} day${d === 1 ? '' : 's'} ${String(Math.floor((s % 86400) / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    return `${parts}\n${past ? 'since' : 'until'} ${o.args[0].trim() || 'the date'}\n\n${at.toLocaleString('en-US', { dateStyle: 'full', timeStyle: 'short' })}\n${fmt(Math.abs(ms) / 36e5, 1)} hours · ${fmt(Math.abs(ms) / 864e5 / 7, 2)} weeks`;
  },
};

// ---------- business documents (PDF) ----------
interface DocKind { title: string; party: [string, string]; number: string; cols: 'items' | 'hours' | 'expenses' | 'ship'; due?: string; tax?: boolean; foot: string; sample: string; minus?: boolean }
const KINDS: Record<string, DocKind> = {
  invoice: { title: 'INVOICE', party: ['From', 'Bill to'], number: 'INV-1001', cols: 'items', due: 'Due date', tax: true, foot: 'Payment details: Bank transfer to ACME Ltd, IBAN GB00 XXXX 0000 0000 0000 00. Thank you for your business.', sample: 'Website design, 1, 1200\nHosting (12 months), 12, 15\nLogo revisions, 3, 80' },
  receipt: { title: 'RECEIPT', party: ['Received by', 'Received from'], number: 'RCPT-2001', cols: 'items', tax: true, foot: 'Paid in full. Thank you!', sample: 'Coffee beans 1 kg, 2, 18.50\nPour-over kettle, 1, 45' },
  quote: { title: 'QUOTE', party: ['From', 'Prepared for'], number: 'Q-3001', cols: 'items', due: 'Valid until', tax: true, foot: 'This quote is valid until the date above. Prices exclude anything not listed.', sample: 'Discovery workshop, 1, 900\nPrototype (days), 5, 650\nUser testing, 1, 1100' },
  bill: { title: 'BILL', party: ['From', 'To'], number: 'B-4001', cols: 'items', tax: true, foot: 'Please pay on receipt.', sample: 'Lunch special, 2, 12.50\nFresh juice, 2, 4' },
  proforma: { title: 'PROFORMA INVOICE', party: ['Seller', 'Buyer'], number: 'PF-5001', cols: 'items', due: 'Valid until', tax: true, foot: 'This is not a tax invoice. Goods ship on receipt of payment.', sample: 'Industrial sensor X200, 40, 85\nMounting kit, 40, 12' },
  credit: { title: 'CREDIT NOTE', party: ['Issued by', 'Issued to'], number: 'CN-6001', cols: 'items', tax: true, foot: 'Against invoice INV-1001. This amount will be refunded or credited to your account.', sample: 'Returned item: Pour-over kettle, 1, 45', minus: true },
  po: { title: 'PURCHASE ORDER', party: ['Buyer', 'Vendor'], number: 'PO-7001', cols: 'items', due: 'Delivery by', tax: true, foot: 'Please quote the PO number on all invoices and delivery notes.', sample: 'A4 paper (box of 5 reams), 10, 24\nToner cartridge, 4, 69' },
  expenses: { title: 'EXPENSE REPORT', party: ['Employee', 'Submitted to'], number: 'EXP-8001', cols: 'expenses', foot: 'I confirm these expenses were incurred on company business. Receipts attached.', sample: '2025-03-03, Travel, Train to client site, 64.20\n2025-03-03, Meals, Lunch with client, 38.90\n2025-03-04, Lodging, Hotel (1 night), 129' },
  slip: { title: 'PACKING SLIP', party: ['Ship from', 'Ship to'], number: 'ORD-9001', cols: 'ship', foot: 'Please check the contents. Contact us within 14 days about anything missing or damaged.', sample: 'SKU-1001, Ceramic mug (white), 2\nSKU-2040, Pour-over kettle, 1' },
  hours: { title: 'INVOICE', party: ['From', 'Bill to'], number: 'INV-1002', cols: 'hours', due: 'Due date', tax: true, foot: 'Thank you. Payment within 14 days, please.', sample: '2025-03-03, 6.5, API integration\n2025-03-04, 4, Code review and fixes\n2025-03-05, 7.25, Deployment and docs' },
};
const COLS: Record<DocKind['cols'], { head: string[]; help: string }> = {
  items: { head: ['Description', 'Qty', 'Price', 'Amount'], help: 'One item per line: description, quantity, unit price' },
  hours: { head: ['Date', 'Description', 'Hours', 'Amount'], help: 'One entry per line: date, hours, description' },
  expenses: { head: ['Date', 'Category', 'Description', 'Amount'], help: 'One expense per line: date, category, description, amount' },
  ship: { head: ['SKU', 'Item', 'Qty'], help: 'One line per item: SKU, item, quantity' },
};
const SYM: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', INR: 'Rs ', JPY: '¥', CAD: 'CA$', AUD: 'A$', CHF: 'CHF ', AED: 'AED ', SGD: 'S$', Other: '' };
/** Parse item lines into table rows and amounts. Commas inside a description: wrap it in quotes. */
export function docRows(kind: DocKind['cols'], text: string, rate = 0): { rows: string[][]; amounts: number[]; qty: number } {
  const split = (l: string) => (l.match(/"[^"]*"|[^,;\t]+/g) ?? []).map((x) => x.trim().replace(/^"|"$/g, ''));
  const rows: string[][] = [], amounts: number[] = []; let qty = 0;
  for (const l of lines(text).filter((x) => x.trim())) {
    const c = split(l);
    if (kind === 'items') { const [d, q = '1', p = '0'] = c, Q = num(q, `"${l}" quantity`), P = num(p, `"${l}" price`); rows.push([d, fmt(Q, 3), money(P), money(Q * P)]); amounts.push(Q * P); qty += Q; }
    else if (kind === 'hours') { const [dt, h, ...d] = c, H = num(h, `"${l}" hours`, 0); rows.push([dt, d.join(', '), fmt(H, 2), money(H * rate)]); amounts.push(H * rate); qty += H; }
    else if (kind === 'expenses') { const [dt, cat, ...rest] = c, a = num(rest.pop(), `"${l}" amount`); rows.push([dt, cat ?? '', rest.join(', '), money(a)]); amounts.push(a); }
    else { const [sku, item, q = '1'] = c, Q = num(q, `"${l}" quantity`, 0); rows.push([sku, item ?? '', fmt(Q, 3)]); amounts.push(0); qty += Q; }
  }
  if (!rows.length) throw new Error('Add at least one line.');
  return { rows, amounts, qty };
}
const docTool = (k: keyof typeof KINDS): FileTool => {
  const K = KINDS[k], C = COLS[K.cols], money3 = K.cols !== 'ship';
  const args: Arg[] = [
    [`${K.party[0]}`, 'ACME Studio Ltd\n12 High Street\nLondon EC1A 1BB\nhello@acme.example', 'textarea'],
    [`${K.party[1]}`, 'Globex Corporation\nAttn: Accounts Payable\n500 Market St, San Francisco, CA', 'textarea'],
    [`Lines (${C.help})`, K.sample, 'textarea'],
    ['Number', K.number, 'text'], ['Date', today(), 'text'],
    ...(K.due ? [[K.due, '', 'text'] as Arg] : []),
    ...(money3 ? [['Currency', 'USD', `select:${Object.keys(SYM).join('|')}`] as Arg] : []),
    ...(K.cols === 'hours' ? [['Hourly rate', '95', 'number'] as Arg] : []),
    ...(K.tax ? [['Tax rate (%)', '0', 'number'] as Arg, ['Discount', '0', 'number'] as Arg] : []),
    ['Notes', K.foot, 'textarea'], ['Accent color', '#111827', 'color'],
  ];
  const at = (o: Opts, label: string) => o.args[args.findIndex((a) => a[0] === label)] ?? '';
  return {
    accept: '', min: 0, args,
    run: async (_, o) => {
      const L = await lib(), doc = await L.PDFDocument.create(), font = await doc.embedFont(L.StandardFonts.Helvetica), bold = await doc.embedFont(L.StandardFonts.HelveticaBold);
      doc.setTitle(`${K.title} ${at(o, 'Number')}`); doc.setProducer('DevSwiftTools'); doc.setCreator('DevSwiftTools');
      const hex = at(o, 'Accent color').replace('#', ''), n = parseInt(hex.length === 6 ? hex : '111827', 16), accent = L.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255), gray = L.rgb(0.42, 0.45, 0.5), ink = L.rgb(0.07, 0.09, 0.15);
      const cur = SYM[at(o, 'Currency')] ?? '', m = (v: number) => `${v < 0 ? '-' : ''}${cur}${money(Math.abs(v))}`;
      const { rows, amounts, qty } = docRows(K.cols, at(o, `Lines (${C.help})`), K.cols === 'hours' ? num(at(o, 'Hourly rate'), 'Hourly rate', 0) : 0);
      const W = 595.28, H = 841.89, M = 50;
      let page = doc.addPage([W, H]), y = H - M;
      const text = (s: string, x: number, yy: number, size = 10, f = font, color = ink, right = false) => { const t = safe(f, s); page.drawText(t, { x: right ? x - f.widthOfTextAtSize(t, size) : x, y: yy, size, font: f, color }); };
      const clip = (s: string, w: number, size = 10, f = font) => { let t = safe(f, s); while (t && f.widthOfTextAtSize(t, size) > w) t = t.slice(0, -1); return t.length < safe(f, s).length ? `${t.slice(0, -1)}…` : t; };
      const wrap = (s: string, w: number, size = 9) => s.split('\n').flatMap((p) => { const out: string[] = []; let cur2 = ''; for (const word of p.split(/\s+/)) { const nx = cur2 ? `${cur2} ${word}` : word; if (font.widthOfTextAtSize(safe(font, nx), size) > w && cur2) { out.push(cur2); cur2 = word; } else cur2 = nx; } out.push(cur2); return out; });
      // header
      text(K.title, M, y - 18, 24, bold, accent);
      const meta: [string, string][] = [['Number', at(o, 'Number')], ['Date', at(o, 'Date')], ...(K.due && at(o, K.due).trim() ? [[K.due, at(o, K.due)] as [string, string]] : [])];
      meta.forEach(([k2, v], i) => { text(k2, W - M - 110, y - 6 - i * 14, 9, font, gray); text(v, W - M, y - 6 - i * 14, 9, bold, ink, true); });
      y -= 70;
      // parties
      [0, 1].forEach((p) => {
        const x = M + p * ((W - 2 * M) / 2);
        text(K.party[p].toUpperCase(), x, y, 8, bold, gray);
        at(o, K.party[p]).split('\n').slice(0, 8).forEach((l, i) => text(clip(l, (W - 2 * M) / 2 - 16, 10, i ? font : bold), x, y - 15 - i * 13, 10, i ? font : bold));
      });
      y -= 15 + 13 * Math.min(8, Math.max(...[0, 1].map((p) => at(o, K.party[p]).split('\n').length))) + 25;
      // table
      const widths = C.head.length === 4 ? (K.cols === 'items' ? [0.55, 0.1, 0.17, 0.18] : [0.16, 0.5, 0.14, 0.2]) : [0.2, 0.65, 0.15], X = widths.reduce<number[]>((a, w, i) => [...a, (a[i - 1] ?? M) + (i ? widths[i - 1] * (W - 2 * M) : 0)], []).map((v, i) => (i ? v : M));
      const right = (i: number) => i > 0 && (K.cols === 'items' ? true : K.cols === 'ship' ? i === 2 : i >= 2) && !(K.cols === 'expenses' && i < 3);
      const headRow = () => {
        page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: accent });
        C.head.forEach((h, i) => text(h, right(i) ? X[i] + widths[i] * (W - 2 * M) - 6 : X[i] + 6, y, 9, bold, L.rgb(1, 1, 1), right(i)));
        y -= 22;
      };
      headRow();
      rows.forEach((r, ri) => {
        if (y < M + 140) { page = doc.addPage([W, H]); y = H - M; headRow(); }
        if (ri % 2) page.drawRectangle({ x: M, y: y - 5, width: W - 2 * M, height: 18, color: L.rgb(0.96, 0.96, 0.97) });
        r.forEach((c, i) => { const v = i === r.length - 1 && money3 ? m((K.minus ? -1 : 1) * amounts[ri]) : K.cols === 'items' && i === 2 ? m(parseFloat(c.replace(/,/g, ''))) : c; text(right(i) ? v : clip(v, widths[i] * (W - 2 * M) - 12), right(i) ? X[i] + widths[i] * (W - 2 * M) - 6 : X[i] + 6, y, 9.5, font, ink, right(i)); });
        y -= 18;
      });
      // totals
      y -= 8; page.drawLine({ start: { x: M, y: y + 10 }, end: { x: W - M, y: y + 10 }, thickness: 0.5, color: gray });
      const sub = amounts.reduce((a, b) => a + b, 0), disc = K.tax ? num(at(o, 'Discount'), 'Discount', 0) : 0, taxR = K.tax ? num(at(o, 'Tax rate (%)'), 'Tax rate', 0) : 0, tax = ((sub - disc) * taxR) / 100, total = sub - disc + tax, sg = K.minus ? -1 : 1;
      const tot: [string, string, boolean][] = money3 ? [['Subtotal', m(sg * sub), false], ...(disc ? [['Discount', `-${m(disc)}`, false] as [string, string, boolean]] : []), ...(taxR ? [[`Tax (${fmt(taxR)}%)`, m(sg * tax), false] as [string, string, boolean]] : []), [K.minus ? 'Total credit' : K.title === 'RECEIPT' ? 'Total paid' : K.cols === 'expenses' ? 'Total to reimburse' : 'Total', m(sg * total), true]]
        : [['Total items', fmt(qty, 3), true]];
      if (K.cols === 'hours') tot.unshift(['Hours', fmt(qty, 2), false]);
      tot.forEach(([k2, v, b]) => { text(k2, W - M - 200, y, b ? 11 : 9.5, b ? bold : font, b ? accent : gray); text(v, W - M - 6, y, b ? 11 : 9.5, b ? bold : font, ink, true); y -= b ? 20 : 15; });
      // notes
      y -= 14;
      const notes = wrap(at(o, 'Notes'), W - 2 * M);
      if (notes.join('').trim()) { text('NOTES', M, y, 8, bold, gray); notes.forEach((l, i) => text(l, M, y - 14 - i * 12, 9, font, gray)); }
      if (K.cols === 'expenses' || K.cols === 'ship') { const sy = M + 30; page.drawLine({ start: { x: M, y: sy }, end: { x: M + 180, y: sy }, thickness: 0.5, color: gray }); text(K.cols === 'ship' ? 'Received by (signature)' : 'Signature', M, sy - 12, 8, font, gray); }
      doc.getPages().forEach((p, i, all) => { if (all.length > 1) p.drawText(`Page ${i + 1} of ${all.length}`, { x: W - M - 60, y: 24, size: 8, font, color: gray }); });
      const bytes = await doc.save();
      return { files: [{ name: `${K.title.toLowerCase().replace(/\s+/g, '-')}-${at(o, 'Number').replace(/[^\w-]+/g, '') || 'doc'}.pdf`, blob: new Blob([bytes as BlobPart], { type: 'application/pdf' }), note: money3 ? `${rows.length} line${rows.length === 1 ? '' : 's'} · total ${m(sg * total)}` : `${rows.length} lines · ${fmt(qty, 3)} items` }] };
    },
  };
};

// ---------- unit converters: each unit's size in the category's base unit ----------
export const UNITS: Record<string, Record<string, number>> = {
  length: { 'millimetre (mm)': 1e-3, 'centimetre (cm)': 1e-2, 'metre (m)': 1, 'kilometre (km)': 1e3, 'inch (in)': 0.0254, 'foot (ft)': 0.3048, 'yard (yd)': 0.9144, 'mile (mi)': 1609.344, 'nautical mile (nmi)': 1852 },
  weight: { 'milligram (mg)': 1e-6, 'gram (g)': 1e-3, 'kilogram (kg)': 1, 'tonne (t)': 1e3, 'ounce (oz)': 0.028349523125, 'pound (lb)': 0.45359237, 'stone (st)': 6.35029318, 'US ton': 907.18474 },
  speed: { 'metre per second (m/s)': 1, 'kilometre per hour (km/h)': 1 / 3.6, 'mile per hour (mph)': 0.44704, 'foot per second (ft/s)': 0.3048, 'knot (kn)': 1852 / 3600 },
  area: { 'square metre (m²)': 1, 'square kilometre (km²)': 1e6, 'square foot (ft²)': 0.09290304, 'square yard (yd²)': 0.83612736, 'acre': 4046.8564224, 'hectare (ha)': 1e4, 'square mile (mi²)': 2589988.110336 },
  volume: { 'millilitre (ml)': 1e-3, 'litre (l)': 1, 'cubic metre (m³)': 1e3, 'teaspoon (US)': 0.00492892159375, 'tablespoon (US)': 0.01478676478125, 'fluid ounce (US)': 0.0295735295625, 'cup (US)': 0.2365882365, 'pint (US)': 0.473176473, 'gallon (US)': 3.785411784, 'pint (UK)': 0.56826125, 'gallon (UK)': 4.54609 },
  bytes: { 'bit': 1 / 8, 'byte (B)': 1, 'kilobyte (kB)': 1e3, 'megabyte (MB)': 1e6, 'gigabyte (GB)': 1e9, 'terabyte (TB)': 1e12, 'kibibyte (KiB)': 1024, 'mebibyte (MiB)': 1024 ** 2, 'gibibyte (GiB)': 1024 ** 3, 'tebibyte (TiB)': 1024 ** 4 },
};
/** Temperature is not a ratio scale, so it goes through Celsius. */
const TEMP: Record<string, [(v: number) => number, (c: number) => number]> = {
  'Celsius (°C)': [(v) => v, (c) => c], 'Fahrenheit (°F)': [(v) => (v - 32) * 5 / 9, (c) => c * 9 / 5 + 32], 'Kelvin (K)': [(v) => v - 273.15, (c) => c + 273.15],
};
export function convertUnit(cat: string, v: number, from: string): [string, number][] {
  if (cat === 'temperature') { const c = TEMP[from][0](v); return Object.entries(TEMP).map(([u, [, to]]) => [u, to(c)]); }
  const base = v * UNITS[cat][from];
  return Object.entries(UNITS[cat]).map(([u, k]) => [u, base / k]);
}
const unitTool = (cat: string, from: string, sample: string): Micro => {
  const names = cat === 'temperature' ? Object.keys(TEMP) : Object.keys(UNITS[cat]);
  return {
    sample, placeholder: 'One number per line', outLabel: 'Converted', args: [['From', from, `select:${names.join('|')}`]],
    run: (s, o) => s.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const v = Number(l.replace(/[,\s]/g, ''));
      if (!Number.isFinite(v)) throw new Error(`"${l}" is not a number.`);
      if (cat === 'temperature' && TEMP[o.args[0]][0](v) < -273.15) throw new Error(`${l} ${o.args[0]} is below absolute zero.`);
      const w = Math.max(...names.map((n) => n.length));
      return `${l} ${o.args[0]}\n${convertUnit(cat, v, o.args[0]).map(([u, x]) => `  ${u.padEnd(w)}  ${Math.abs(x) >= 1e15 || (x !== 0 && Math.abs(x) < 1e-6) ? x.toExponential(6) : fmt(x, 6)}`).join('\n')}`;
    }).join('\n\n'),
  };
};

// ---------- health: dates and body measures ----------
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const t = Date.parse(`${d}T00:00:00Z`); if (Number.isNaN(t)) throw new Error('Write the date as YYYY-MM-DD.'); return t + n * 864e5; };
/** Naegele's rule: first day of the last period + 280 days, shifted by how far the cycle is from 28 days. */
export const dueDate = (lmp: string, cycle: number) => iso(addDays(lmp, 280 + cycle - 28));
/** Ovulation about 14 days before the next period; the fertile window is the 5 days before it and the day itself. */
export function ovulation(lmp: string, cycle: number) { const d = cycle - 14; return { day: iso(addDays(lmp, d)), from: iso(addDays(lmp, d - 5)), to: iso(addDays(lmp, d)) }; }
/** 35 ml per kg of body weight, plus 350 ml for every 30 minutes of exercise. */
export const waterMl = (kg: number, exerciseMin: number) => Math.round(kg * 35 + (exerciseMin / 30) * 350);
/** US Navy body-fat estimate, all lengths in cm. */
export function navyBodyFat(sex: 'Male' | 'Female', heightCm: number, neckCm: number, waistCm: number, hipCm = 0): number {
  const l = Math.log10;
  return sex === 'Male'
    ? 495 / (1.0324 - 0.19077 * l(waistCm - neckCm) + 0.15456 * l(heightCm)) - 450
    : 495 / (1.29579 - 0.35004 * l(waistCm + hipCm - neckCm) + 0.221 * l(heightCm)) - 450;
}
const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const cycleArg = (g: Get) => g(1, 21);
const pregnancy = calc([['Last period (first day)', '2026-01-01', 'text'], ['Cycle length (days)', '28', 'number']], (g, o) => {
  const c = cycleArg(g), due = dueDate(o.args[0], c), wk = Math.floor((Date.now() - addDays(o.args[0], 0)) / 864e5);
  return [['Due date', longDate(due)], ['Conception about', longDate(iso(addDays(o.args[0], c - 14)))], ...(wk >= 0 && wk <= 294 ? [['Today', `${Math.floor(wk / 7)} weeks ${wk % 7} days`] as [string, string]] : [])];
});
const ovulationTool = calc([['Last period (first day)', '2026-01-01', 'text'], ['Cycle length (days)', '28', 'number']], (g, o) => {
  const r = ovulation(o.args[0], cycleArg(g));
  return [['Ovulation', longDate(r.day)], ['Fertile window', `${longDate(r.from)} to ${longDate(r.to)}`], ['Next period', longDate(iso(addDays(o.args[0], cycleArg(g))))]];
});
const water = calc([['Weight (kg)', '70', 'number'], ['Exercise (minutes a day)', '30', 'number']], (g) => {
  const ml = waterMl(g(0, 1), g(1, 0));
  return [['Water per day', `${fmt(ml / 1000, 2)} litres`], ['In millilitres', `${fmt(ml, 0)} ml`], ['In 250 ml glasses', fmt(ml / 250, 1)]];
});
const bodyFat = calc([['Sex', 'Male', 'select:Male|Female'], ['Height (cm)', '180', 'number'], ['Neck (cm)', '38', 'number'], ['Waist (cm)', '85', 'number'], ['Hip (cm, women)', '0', 'number']], (g, o) => {
  const sex = o.args[0] as 'Male' | 'Female', h = g(1, 1), n = g(2, 1), w = g(3, 1), hip = g(4, 0);
  if (sex === 'Female' && !hip) throw new Error('Women also need the hip measurement.');
  if (w <= n) throw new Error('Waist must be larger than neck.');
  const bf = navyBodyFat(sex, h, n, w, hip);
  if (!Number.isFinite(bf)) throw new Error('Check the measurements.');
  return [['Body fat', `${fmt(bf, 1)}%`]];
});

/** IBAN check: the shape, then the mod-97 checksum (ISO 13616). It does not check country-specific lengths or that the account exists. */
export function ibanValid(s: string): boolean {
  const t = s.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(t)) return false;
  const n = (t.slice(4) + t.slice(0, 4)).replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let r = 0;
  for (const d of n) r = (r * 10 + +d) % 97;
  return r === 1;
}

export const TOOLS: Record<string, Micro | FileTool> = {
  'pregnancy-due-date': pregnancy, 'ovulation-calculator': ovulationTool, 'water-intake-calculator': water, 'body-fat-calculator': bodyFat,
  'team-generator': { ...pick, args: [['How many teams', '2', 'number'], ['Mode', 'Make teams', 'select:Pick|Shuffle all|Make teams']] }, 'math-evaluator': scientific,
  'percentage-calculator': percentage, 'percentage-change': pctChange, 'ratio-calculator': ratio, 'compound-interest': compoundTool, 'cagr-calculator': cagr,
  'loan-calculator': loan(false), 'emi-calculator': loan(true), 'mortgage-calculator': mortgage, 'simple-interest': simple, 'sip-calculator': sip,
  'inflation-calculator': inflation, 'savings-goal': savingsGoal, 'rule-of-72': rule72, 'unit-price': unitPrice, 'vat-calculator': vat, 'weighted-average': weighted,
  'split-bill': splitBill, 'tip-calculator': tip, 'discount-calculator': discount, 'salary-calculator': salary, 'roi-calculator': roi, 'freelance-rate-calculator': freelance,
  'profit-margin': margin, 'markup-calculator': markup, 'break-even-calculator': breakEven, 'revenue-calculator': revenue, 'commission-calculator': commission,
  'roas-calculator': roas, 'conversion-rate': conversion, 'ctr-calculator': ctr, 'cpm-calculator': cpm, 'cpc-calculator': cpc,
  'bmi-calculator': bmi, 'calorie-calculator': calories, 'fuel-cost-calculator': fuel, 'electricity-cost-calculator': electricity, 'pace-calculator': pace, 'age-calculator': age,
  'prime-checker': prime, 'gcd-lcm': gcdLcm, 'factorial-calculator': factorial, 'exponent-calculator': exponent, 'logarithm-calculator': logarithm, 'modulo-calculator': modulo,
  'quadratic-solver': quad, 'fraction-calculator': fractionTool, 'proportion-calculator': proportion, 'scientific-calculator': scientific, 'scientific-calculator-pro': scientific,
  'number-to-words': numberWords, 'amount-in-words': amountTool, 'fancy-text-generator': fancyTool, 'length-converter': unitTool('length', 'metre (m)', '1\n42.195'), 'weight-converter': unitTool('weight', 'kilogram (kg)', '1\n70'), 'temperature-converter': unitTool('temperature', 'Celsius (°C)', '0\n37\n100'), 'speed-converter': unitTool('speed', 'kilometre per hour (km/h)', '50\n100'), 'area-converter': unitTool('area', 'square metre (m²)', '1\n100'), 'volume-converter': unitTool('volume', 'litre (l)', '1\n0.5'), 'bytes-converter': unitTool('bytes', 'megabyte (MB)', '1\n1500'), 'bold-text-generator': oneStyle('Bold'), 'italic-text-generator': oneStyle('Italic'), 'cursive-text-generator': oneStyle('Script'), 'strikethrough-text': oneStyle('Strikethrough'), 'upside-down-text': oneStyle('Upside down'), 'small-caps-text': oneStyle('Small caps'), 'bubble-text': oneStyle('Circled'), 'fancy-to-plain-text': plainTool, 'random-picker': pick, 'dice-roller': dice,
  'social-character-counter': socialCount, 'caption-formatter': caption, 'line-break-formatter': lineBreaks, 'hashtag-formatter': hashtags, 'thread-splitter': threadTool,
  'barcode-generator': barcode, 'ean-barcode': ean, 'upc-barcode': upc, 'countdown-timer': countdown,
  'invoice-generator': docTool('invoice'), 'receipt-generator': docTool('receipt'), 'quote-generator': docTool('quote'), 'bill-generator': docTool('bill'), 'proforma-invoice': docTool('proforma'),
  'credit-note': docTool('credit'), 'purchase-order': docTool('po'), 'expense-report': docTool('expenses'), 'packing-slip': docTool('slip'), 'invoice-hours': docTool('hours'),
  'iban-validator': {
    sample: 'GB82 WEST 1234 5698 7654 32\nDE89 3704 0044 0532 0130 00\nGB82 WEST 1234 5698 7654 33', placeholder: 'One IBAN per line', outLabel: 'Result',
    run: (s) => lines(s).map((l) => {
      const t = l.trim();
      if (!t) return '';
      const c = t.replace(/\s+/g, '').toUpperCase();
      return `${c.replace(/(.{4})/g, '$1 ').trim()}  ${ibanValid(c) ? `✓ valid (${c.slice(0, 2)})` : '✗ not a valid IBAN'}`;
    }).join('\n'),
  },
};
