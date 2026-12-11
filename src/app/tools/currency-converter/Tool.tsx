'use client';

/** Currency converter: one fetch of the ECB reference-rate table per visit; the amounts never leave the tab. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { parseRates, convert, parseAmount, type Rates } from '@/lib/tools/live';

const URL_RATES = 'https://api.frankfurter.dev/v1/latest?from=EUR';
const FAIL = "Couldn't load rates. Check your connection and try again.";

const money = (n: number, code: string) => {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: code, maximumFractionDigits: n < 1 ? 6 : undefined }).format(n); }
  catch { return `${n.toLocaleString()} ${code}`; } // a code Intl does not know
};

export default function Tool() {
  const [rates, setRates] = useState<Rates | null>(null);
  const [err, setErr] = useState('');
  const [try_, setTry] = useState(0);
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('EUR');

  useEffect(() => {
    const ac = new AbortController();
    setErr('');
    fetch(URL_RATES, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('http'))))
      .then((j) => { const p = parseRates(j); if (p instanceof Error) throw p; setRates(p); })
      .catch((e) => { if (!ac.signal.aborted) setErr(FAIL); void e; });
    return () => ac.abort();
  }, [try_]);

  const codes = useMemo(() => (rates ? [rates.base, ...Object.keys(rates.rates)].sort() : []), [rates]);
  const names = useMemo(() => { try { return new Intl.DisplayNames(undefined, { type: 'currency' }); } catch { return null; } }, []);
  const label = (c: string) => { let n: string | undefined; try { n = names?.of(c); } catch { /* unknown code */ } return n && n !== c ? `${c} · ${n}` : c; };

  const n = parseAmount(amount);
  const out = rates ? convert(n, from, to, rates) : NaN;
  const unit = rates ? convert(1, from, to, rates) : NaN;
  const bad = amount.trim() !== '' && Number.isNaN(n);

  const swap = useCallback(() => { setFrom(to); setTo(from); }, [from, to]);
  const loading = !rates && !err;

  return (
    <>
      <ToolHeader title="Currency Converter" description="Convert between currencies using the European Central Bank's daily reference rates." tail="Only the rates table is downloaded; your amounts stay here." />
      <Workbench fill={false}
        layout="free"
        badge={false}
        bar={<>
          <StateChip state={err ? 'error' : rates ? 'ready' : 'empty'} label={err || (rates ? `ECB rates from ${rates.date}` : 'Loading rates')} />
          {err && <button type="button" className="wb-btn primary" onClick={() => setTry((x) => x + 1)}>Retry</button>}
        </>}
        status="Rates are published on working days and are for reference, not for trading"
        statusRight={rates ? 'Rates from frankfurter.dev, loaded once' : 'Fetches rates from frankfurter.dev'}
      >
        <div className="dv-form cc-form">
          <label className="dv-field"><span className="wb-label">Amount</span>
            <input className="ctl" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={bad} aria-describedby="cc-note" />
          </label>
          <label className="dv-field"><span className="wb-label">From</span>
            <select className="ctl" value={from} onChange={(e) => setFrom(e.target.value)} disabled={!rates}>{rates ? codes.map((c) => <option key={c} value={c}>{label(c)}</option>) : <option>{from}</option>}</select>
          </label>
          <button type="button" className="wb-btn cc-swap" onClick={swap} disabled={!rates} aria-label="Swap currencies" title="Swap currencies">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5.5h10M10.5 3l2.5 2.5-2.5 2.5M13 10.5H3M5.5 8 3 10.5 5.5 13" /></svg>
          </button>
          <label className="dv-field"><span className="wb-label">To</span>
            <select className="ctl" value={to} onChange={(e) => setTo(e.target.value)} disabled={!rates}>{rates ? codes.map((c) => <option key={c} value={c}>{label(c)}</option>) : <option>{to}</option>}</select>
          </label>
          <div className="dv-level">
            <div className="dv-level-head"><span className="wb-label">Result</span></div>
            <output className={`cc-out${rates ? '' : ' idle'}`} aria-live="polite">{loading ? 'Loading rates…' : err ? 'No rates yet' : Number.isNaN(out) ? '—' : money(out, to)}</output>
            <p id="cc-note" className="dv-hint">
              {bad ? 'Enter a number, such as 1500, 12.5 or 12,5.'
                : rates && Number.isNaN(unit) ? 'That currency is not in the rates table.'
                : rates ? `1 ${from} = ${new Intl.NumberFormat(undefined, { maximumSignificantDigits: 6 }).format(unit)} ${to}` : ''}
            </p>
          </div>
        </div>
      </Workbench>
    </>
  );
}
