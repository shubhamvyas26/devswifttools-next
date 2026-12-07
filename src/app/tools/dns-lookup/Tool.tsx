'use client';

/** DNS lookup over HTTPS. The name you type is sent to Cloudflare's public resolver; nothing goes to this site. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { parseDoh, dnsName, type DnsAnswer } from '@/lib/tools/live';

const TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'CAA'];
const TIMEOUT = 8000;

export default function Tool() {
  const [name, setName] = useState('example.com');
  const [type, setType] = useState('A');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [res, setRes] = useState<{ status: string; answers: DnsAnswer[]; q: string } | null>(null);
  const ac = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => { ac.current?.abort(); clearTimeout(timer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- refs only

  const lookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const host = dnsName(name);
    if (host instanceof Error) { ac.current?.abort(); clearTimeout(timer.current); setBusy(false); setErr(host.message); setRes(null); return; }
    ac.current?.abort(); // a slow older lookup must not overwrite this one
    const mine = (ac.current = new AbortController());
    let timedOut = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { timedOut = true; mine.abort(); }, TIMEOUT);
    setBusy(true); setErr('');
    try {
      const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${encodeURIComponent(type)}`, { headers: { Accept: 'application/dns-json' }, signal: mine.signal });
      if (!r.ok) { setRes(null); setErr(`The resolver rejected that request (HTTP ${r.status}).`); return; }
      const p = parseDoh(await r.json());
      if (p instanceof Error) throw p;
      setRes({ ...p, q: `${host} ${type}` });
    } catch {
      if (mine.signal.aborted && !timedOut) return; // replaced by a newer lookup, or left the page
      setRes(null);
      setErr(timedOut ? 'The lookup took too long. Try again.' : "Couldn't reach the DNS resolver. Check your connection and try again.");
    } finally {
      if (ac.current === mine) clearTimeout(timer.current);
      if (ac.current === mine) setBusy(false);
    }
  };

  const ok = res?.status === 'NOERROR';
  return (
    <>
      <ToolHeader title="DNS Lookup" description="Look up A, AAAA, MX, TXT and other DNS records for a domain." tail="The domain you type is sent to Cloudflare's DNS resolver." />
      <Workbench
        layout="free"
        badge={false}
        bar={<StateChip state={err || (res && !ok) ? 'error' : res ? 'ready' : 'empty'} label={err || (res ? `${res.status}, ${res.answers.length} record${res.answers.length === 1 ? '' : 's'}` : busy ? 'Looking up' : 'Enter a domain')} />}
        status={res ? `Answer for ${res.q}` : 'Asks cloudflare-dns.com over HTTPS'}
        statusRight="Sent to Cloudflare, not to this site"
      >
        <form className="dv-form dns-form" onSubmit={lookup}>
          <label className="dv-field"><span className="wb-label">Domain</span>
            <input className="ctl" value={name} onChange={(e) => setName(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off" placeholder="example.com" />
          </label>
          <label className="dv-field"><span className="wb-label">Record type</span>
            <select className="ctl" value={type} onChange={(e) => setType(e.target.value)}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <button type="submit" className="wb-btn primary dns-go" disabled={busy}>{busy ? 'Looking up…' : 'Look up'}</button>
        </form>
        {res && (res.answers.length ? (
          <div className="dns-wrap">
            <table className="dns-table">
              <thead><tr><th>Name</th><th>Type</th><th>TTL</th><th>Data</th></tr></thead>
              <tbody>{res.answers.map((a, i) => <tr key={i}><td>{a.name}</td><td>{a.type}</td><td>{Number.isFinite(a.ttl) ? `${a.ttl}s` : '—'}</td><td>{a.data}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p className="dv-hint dns-none">{ok ? `The name exists but has no ${type} records.` : res.status === 'NXDOMAIN' ? 'That name does not exist.' : `The resolver answered ${res.status}.`}</p>)}
      </Workbench>
    </>
  );
}
