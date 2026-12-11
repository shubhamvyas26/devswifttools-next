'use client';

/**
 * CSV Studio: open a CSV or TSV file as a table (sort by any column, search every cell), then take the same file
 * to the CSV tool that does the next job. Parsing happens in this tab.
 */

import { useEffect, useMemo, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { FileDrop } from '@/components/tools/ToolBits';
import { parseCsv } from '@/lib/tools/micro';
import { Shortcuts } from './Shortcuts';

const SHOW = 1000; // shortcut: renders the first 1,000 matching rows; switch to a virtual grid if people open huge files here
const NUM = /^-?\d[\d,]*(\.\d+)?$/;
const TOOLS = ['/tools/csv-sort-filter', '/tools/csv-cleaner', '/tools/csv-analyzer', '/tools/csv-group-by', '/tools/csv-chart', '/tools/csv-find-replace', '/tools/csv-duplicates', '/tools/csv-validator', '/tools/csv-to-json', '/tools/csv-to-excel', '/tools/csv-to-sql'];
const SAMPLE = 'name,team,city,salary,start\nAsha Rao,Platform,Pune,98000,2021-03-01\nBen Ortiz,Design,Austin,72000,2022-07-15\nChen Wei,Platform,Singapore,104000,2019-11-04\nDana Ivers,Data,Dublin,88000,2023-01-09\nEli Novak,Data,Prague,91000,2020-05-27\nFara Haddad,Support,Lisbon,61000,2024-02-12';

export default function CsvStudio() {
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<string[][] | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const file = files[0] ?? null;

  useEffect(() => {
    setRows(null); setErr(''); setQ(''); setSort(null);
    if (!file) return;
    let dead = false;
    file.text().then((s) => { if (!dead) setRows(parseCsv(s.replace(/^﻿/, ''))); }, (e: Error) => !dead && setErr(e.message));
    return () => { dead = true; };
  }, [file]);

  const head = useMemo(() => rows?.[0] ?? [], [rows]);
  const numeric = useMemo(() => head.map((_, c) => !!rows && rows.slice(1, 200).every((r) => !r[c] || NUM.test(r[c]))), [rows, head]);
  const body = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    const list = rows.slice(1).map((r, i) => ({ r, n: i + 1 })).filter(({ r }) => !needle || r.some((c) => c.toLowerCase().includes(needle)));
    if (sort) {
      const { col, dir } = sort, num = numeric[col];
      list.sort((a, b) => dir * (num ? (parseFloat((a.r[col] ?? '').replace(/,/g, '')) || 0) - (parseFloat((b.r[col] ?? '').replace(/,/g, '')) || 0) : (a.r[col] ?? '').localeCompare(b.r[col] ?? '', undefined, { numeric: true })));
    }
    return list;
  }, [rows, q, sort, numeric]);

  const cycle = (col: number) => setSort((s) => (s?.col !== col ? { col, dir: 1 } : s.dir === 1 ? { col, dir: -1 } : null));
  const total = rows ? rows.length - 1 : 0;

  return (
    <>
      <ToolHeader title="CSV Studio" description="" />
      <Workbench
        layout="free"
        optionsKind="studio"
        options={<Shortcuts file={file} hrefs={TOOLS} />}
        bar={<>
          <StateChip state={err ? 'error' : rows ? 'ready' : 'empty'} label={err || (rows ? `${total.toLocaleString()} rows × ${head.length} columns` : 'Waiting for a CSV')} />
          {rows ? <>
            <input className="ctl studio-q" type="search" placeholder="Search every cell" aria-label="Search every cell" value={q} onChange={(e) => setQ(e.target.value)} />
            {q && <span className="wb-label">{body.length.toLocaleString()} match{body.length === 1 ? '' : 'es'}</span>}
            <button type="button" className="wb-btn ghost" onClick={() => setFiles([])}>Close</button>
          </> : (
            <button type="button" className="wb-btn ghost" onClick={() => setFiles([new File([SAMPLE], 'team.csv', { type: 'text/csv' })])}>Load sample</button>
          )}
        </>}
        status={rows ? (sort ? `Sorted by ${head[sort.col]} ${sort.dir === 1 ? 'ascending' : 'descending'}; click the header again to change` : 'Click a column header to sort') : 'Ready'}
      >
        <div className="studio-body">{!rows ? (
          <div className="pdfv-drop"><FileDrop files={files} setFiles={setFiles} accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" hint="A CSV or TSV file" /></div>
        ) : (
          <div className="studio-grid">
            <table>
              <thead>
                <tr>
                  <th className="n" scope="col"><span className="sr-only">Row</span></th>
                  {head.map((h, c) => (
                    <th key={c} scope="col" className={numeric[c] ? 'num' : undefined} aria-sort={sort?.col === c ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                      <button type="button" onClick={() => cycle(c)}>{h || `Column ${c + 1}`}<i data-dir={sort?.col === c ? sort.dir : undefined} aria-hidden="true" /></button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.slice(0, SHOW).map(({ r, n }) => (
                  <tr key={n}><td className="n">{n}</td>{head.map((_, c) => <td key={c} className={numeric[c] ? 'num' : undefined}>{r[c]}</td>)}</tr>
                ))}
              </tbody>
            </table>
            {body.length > SHOW && <p className="studio-more">Showing the first {SHOW.toLocaleString()} of {body.length.toLocaleString()} rows. Search to narrow them, or open the file in CSV Sort &amp; Filter.</p>}
            {!body.length && <p className="studio-more">No row contains “{q}”.</p>}
          </div>
        )}</div>
      </Workbench>
    </>
  );
}
