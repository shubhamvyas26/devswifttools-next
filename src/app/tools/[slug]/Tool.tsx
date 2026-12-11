'use client';

/** The page every registry tool shares. It loads only this tool's module, then renders the text or the file layout. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { Workbench, StateChip, bytes } from '@/components/tools/Workbench';
import { Tabs } from '@/components/tools/Tabs';
import { ArgField, FormPane, OutputPane, FileDrop, FileResults, Stat3, saveBlob } from '@/components/tools/ToolBits';
import { TableInput, TABLE_ACCEPT, type Pick } from '@/components/tools/table/TableInput';
import { TableOutput, Truncated } from '@/components/tools/table/TableOutput';
import { useTableWorker } from '@/lib/table/client';
import type { Source } from '@/lib/table/engine';
import { takeHandoff } from '@/lib/tools/handoff';
import { recordFile } from '@/lib/usage';
import { fitArgs } from '@/lib/table/fit';
import { parseCsv } from '@/lib/tools/micro';
import { SITE_TOOLS, type SiteTool } from '@/data/site-tools';
import { LOADERS } from '@/lib/tools/loaders';
import { isFileTool, sampleFor, type AnyTool, type Micro, type FileTool, type FileResult, type Arg } from '@/lib/tools/types';

export default function ToolClient({ slug, mod }: { slug: string; mod: string }) {
  const site = SITE_TOOLS.find((x) => x.href === `/tools/${slug}`)!;
  const [tool, setTool] = useState<AnyTool | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { LOADERS[mod]().then((t) => setTool(t[slug]), () => setFailed(true)); }, [slug, mod]);

  if (!tool) {
    return (
      <>
        <ToolHeader title={site.name} description={site.desc} />
        <Workbench layout="one" bar={<StateChip state={failed ? 'error' : 'empty'} label={failed ? 'Could not load the tool. Check your connection and reload.' : 'Loading…'} />}>
          <div className="pane"><div className="pane-empty">{failed ? 'The tool code did not load.' : 'Loading the tool…'}</div></div>
        </Workbench>
      </>
    );
  }
  return isFileTool(tool) ? <FileView t={tool} site={site} /> : tool.table ? <TableView t={tool} site={site} slug={slug} mod={mod} /> : <TextView t={tool} site={site} />;
}

function useArgs(args: Arg[] | undefined) {
  const [values, setValues] = useState(() => (args ?? []).map(([, d]) => d));
  const set = (i: number, v: string) => setValues((a) => a.map((x, j) => (j === i ? v : x)));
  return [values, set] as const;
}

function Bar({ site, modes, mode, setMode, args, values, set, inBar, chip, extra, columns }: {
  site: SiteTool; modes?: string[]; mode: string; setMode: (m: string) => void; args?: Arg[]; values: string[]; set: (i: number, v: string) => void; inBar: boolean; chip: React.ReactNode; extra?: React.ReactNode; columns?: string[];
}) {
  return (
    <>
      {chip}
      {modes && <Tabs tabs={modes.map((m) => ({ id: m, label: m }))} activeTab={mode} onTabChange={setMode} label={`${site.name} mode`} />}
      {inBar && args?.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} inBar columns={columns} />)}
      {extra}
    </>
  );
}

function TextView({ t, site }: { t: Micro; site: SiteTool }) {
  const [input, setInput] = useState('');
  const [input2, setInput2] = useState('');
  const [mode, setMode] = useState(t.modes?.[0] ?? '');
  const [values, set] = useArgs(t.args);
  const [seed, setSeed] = useState(0);
  const [res, setRes] = useState<{ out: string; err?: string; busy?: boolean }>({ out: '' });
  const form = !!t.form || (!!t.noInput && (t.args?.length ?? 0) > 2);

  useEffect(() => {
    if (!t.tick) return;
    const id = setInterval(() => setSeed((n) => n + 1), t.tick);
    return () => clearInterval(id);
  }, [t.tick]);

  // Runs after mount only, so random or clock output never renders on the server (no hydration mismatch).
  useEffect(() => {
    if (!t.noInput && !input.trim()) { setRes({ out: '' }); return; }
    let live = true;
    const go = () => {
      try {
        const r = t.run(input, { mode, args: values, input2 });
        if (typeof r === 'string') setRes({ out: r });
        else {
          setRes((p) => ({ ...p, busy: true }));
          r.then((out) => live && setRes({ out }), (e: Error) => live && setRes({ out: '', err: e.message || String(e) }));
        }
      } catch (e) {
        setRes({ out: '', err: (e as Error).message });
      }
    };
    const timer = t.slow ? setTimeout(go, 350) : (go(), undefined);
    return () => { live = false; clearTimeout(timer); };
  }, [t, input, input2, mode, values, seed]);

  const state = res.err ? 'error' : res.out ? 'ready' : 'empty';
  const label = res.err ? res.err : res.busy ? 'Working…' : res.out ? `${res.out.split('\n').length} lines · ${bytes(res.out)}` : t.noInput ? 'Working…' : 'Waiting for input';
  const opts = { mode, args: values, input2, input };
  const wide = !form && !t.noInput; // fills the window; its options fold into the side panel
  const sample = () => { setInput(sampleFor(t, mode)); if (t.input2?.sample !== undefined) setInput2(t.input2.sample); };

  return (
    <>
      <ToolHeader
        title={site.name}
        description={site.desc}
        onSample={wide || t.noInput || !t.sample ? undefined : sample}
        actions={t.random ? <button type="button" className="btn btn-primary" onClick={() => setSeed((n) => n + 1)}>Regenerate</button> : undefined}
      />
      <Workbench
        layout={t.noInput && !form ? 'one' : 'split'}
        fill={wide}
        options={wide && t.args?.length ? <div className="fields">{t.args.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} />)}</div> : undefined}
        bar={<Bar site={site} modes={t.modes} mode={mode} setMode={setMode} args={t.args} values={values} set={set} inBar={!form && !wide} chip={<StateChip state={state} label={label} />} />}
      >
        {form ? (
          <FormPane args={t.args!} values={values} set={set}>
            {!t.noInput && <label className="field"><span>{t.inLabel ?? 'Input'}</span><textarea className="ctl area" rows={8} value={input} spellCheck={false} placeholder={t.placeholder} onChange={(e) => setInput(e.target.value)} /></label>}
          </FormPane>
        ) : t.input2 ? (
          <div className="pane-stack">
            <ToolInput value={input} onChange={setInput} label={t.inLabel ?? 'Input'} placeholder={t.placeholder ?? 'Paste or type here, or press Load sample.'} onSample={t.sample ? sample : undefined} />
            <ToolInput value={input2} onChange={setInput2} label={t.input2.label} placeholder={t.input2.placeholder ?? 'Paste or type here.'} />
          </div>
        ) : !t.noInput && <ToolInput value={input} onChange={setInput} label={t.inLabel ?? 'Input'} placeholder={t.placeholder ?? 'Paste or type here, or press Load sample.'} onSample={t.sample ? sample : undefined} />}
        <OutputPane
          value={res.out}
          label={t.outLabel ?? 'Output'}
          placeholder={res.err ?? (t.noInput ? 'Set the options to see the result.' : 'The result appears here as you type.')}
          preview={t.preview && res.out ? t.preview(res.out, opts) : t.preview ? '' : undefined}
          scripts={t.scripts}
          download={t.download}
          png={t.png}
        />
      </Workbench>
    </>
  );
}

function FileView({ t, site }: { t: FileTool; site: SiteTool }) {
  const [files, setFiles] = useState<File[]>([]);
  const [text, setText] = useState('');
  const [mode, setMode] = useState(t.modes?.[0] ?? '');
  const [values, set] = useArgs(t.args);
  const [res, setRes] = useState<FileResult>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [runs, setRuns] = useState(0);
  const gen = useRef(0);
  const form = (t.args?.length ?? 0) > 3 || !t.accept; // generators: the options are the whole input
  // typed text joins the run as a file, ahead of any dropped files
  const all = useMemo(() => (t.paste && text.trim() ? [new File([text], `pasted.${t.paste.ext}`, { type: 'text/plain' }), ...files] : files), [t.paste, text, files]);
  const ready = all.length >= (t.min ?? 1);

  useEffect(() => {
    if (!ready) { setRes({}); setErr(undefined); return; }
    if (t.manual && !runs) return;
    const id = ++gen.current;
    // a short pause so dragging a slider doesn't re-encode on every step
    const timer = setTimeout(async () => {
      setBusy(true); setErr(undefined);
      try {
        const r = await t.run(all, { mode, args: values });
        if (id === gen.current) setRes(r);
      } catch (e) {
        if (id === gen.current) { setRes({}); setErr((e as Error).message || String(e)); }
      } finally {
        if (id === gen.current) setBusy(false);
      }
    }, 250);
    return () => clearTimeout(timer);
    // manual tools re-run only when Run is pressed (runs), not on every option change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, t.manual ? [runs, all] : [t, all, mode, values, ready]);

  const n = res.files?.length ?? 0;
  const chip = <StateChip state={err ? 'error' : n || res.text ? 'ready' : 'empty'} label={err ? 'Check the file' : busy ? 'Working…' : n ? `${n} file${n > 1 ? 's' : ''} ready` : res.text ? 'Done' : ready ? (t.manual ? 'Press Run' : 'Ready') : t.min && t.min > 1 ? `Add at least ${t.min} files` : 'Waiting for a file'} />;

  // one job per screen: a single drop zone, then the result gets the whole pane and the files shrink to a row of names
  const roomy = !!t.accept && !t.paste && !form;
  const pick = (f: File[]) => { setFiles(f); setRuns(0); };
  const fields = t.args?.length ? <div className="fields">{t.args.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} />)}</div> : null;
  const one = roomy && files.length === 1 && n === 1 && files[0].type.startsWith('image/') && res.files![0].blob.type.startsWith('image/');
  const runBtn = t.manual ? <button type="button" className="wb-btn primary" disabled={!ready || busy} onClick={() => setRuns((r) => r + 1)}>{busy ? 'Working…' : 'Run'}</button> : undefined;

  return (
    <>
      <ToolHeader title={site.name} description={site.desc} onSample={t.paste?.sample ? () => setText(t.paste!.sample!) : undefined} />
      {roomy ? (
        <Workbench
          layout="one"
          optionsKind="file"
          options={fields || one ? <>{one && <Stat3 before={files[0].size} after={res.files![0].blob.size} />}{fields}</> : undefined}
          bar={<Bar site={site} modes={t.modes} mode={mode} setMode={setMode} values={values} set={set} inBar={false} chip={chip} extra={runBtn} />}
        >
          {files.length ? (
            <FileResults files={res.files ?? []} text={res.text} busy={busy} err={err} sources={files}
              head={<FileDrop files={files} setFiles={pick} accept={t.accept!} multiple={t.multiple} hint={t.hint} directory={t.directory} compact global />} />
          ) : (
            <div className="pane"><div className="pane-body"><FileDrop files={files} setFiles={pick} accept={t.accept!} multiple={t.multiple} hint={t.hint} directory={t.directory} global /></div></div>
          )}
        </Workbench>
      ) : (
        <Workbench
          bar={<Bar site={site} modes={t.modes} mode={mode} setMode={setMode} args={t.args} values={values} set={set} inBar={!form} chip={chip} extra={runBtn} />}
        >
          <div className="pane">
            <div className="pane-head"><b>{t.paste ? t.paste.label : !t.accept ? 'Options' : t.multiple ? 'Files' : 'File'}</b></div>
            <div className="pane-body">
              {t.paste && <label className="field form-pad"><textarea className="ctl area" rows={10} aria-label={t.paste.label} value={text} spellCheck={false} placeholder={t.paste.placeholder} onChange={(e) => setText(e.target.value)} /></label>}
              {t.accept && <FileDrop files={files} setFiles={pick} accept={t.accept} multiple={t.multiple} hint={t.hint} directory={t.directory} />}
              {form && <div className="fields form-pad">{t.args!.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} />)}</div>}
            </div>
          </div>
          <FileResults files={res.files ?? []} text={res.text} busy={busy} err={err} />
        </Workbench>
      )}
    </>
  );
}

/** CSV tools: paste or drop files; parsing and the run happen in the table worker, and table output scrolls in a windowed grid. */
function TableView({ t, site, slug, mod }: { t: Micro; site: SiteTool; slug: string; mod: string }) {
  const w = useTableWorker();
  const [tab, setTab] = useState<'paste' | 'files'>(t.filesFirst ? 'files' : 'paste');
  const [text, setText] = useState('');
  const [pick, setPick] = useState<Pick>({ file: 0, sheet: 0 });
  // multi tools read every file, in this order
  const [order, setOrder] = useState<Pick[]>([]);
  const [mode, setMode] = useState(t.modes?.[0] ?? '');
  // options the visitor hasn't changed follow the open input's columns (see fitArgs); the ones they set stay put
  const [values, setValues] = useState(() => (t.args ?? []).map(([, d]) => d));
  const touched = useRef(new Set<number>());
  const set = (i: number, v: string) => { touched.current.add(i); setValues((a) => a.map((x, j) => (j === i ? v : x))); };
  const [res, setRes] = useState<{ text: string; truncated?: boolean; table?: { head: string[]; rows: number }; err?: string; cancelled?: boolean }>({ text: '' });
  const [version, setVersion] = useState(0);
  const [addErr, setAddErr] = useState<string>();
  const form = !!t.form;
  const lead = t.multi ? order[0] ?? pick : pick;
  const file = tab === 'files' ? w.files[lead.file] : undefined;
  const sources: Source[] | undefined = t.multi && tab === 'files' ? order.map((p) => ({ kind: 'file', ...p })) : undefined;
  const source: Source | null = tab === 'paste' ? (text.trim() ? { kind: 'text', text } : null) : file ? { kind: 'file', file: lead.file, sheet: lead.sheet } : null;
  const outTable = !!t.outTable?.({ mode, args: values });

  const add = async (list: File[]) => {
    setAddErr(undefined);
    const had = w.files.length;
    try { await w.add(list); recordFile(location.pathname, list); setTab('files'); setPick({ file: had, sheet: 0 }); setOrder((o) => [...o, ...list.map((_, j) => ({ file: had + j, sheet: 0 }))]); } catch (e) { setAddErr((e as Error).message); }
  };
  // files dropped on the landing page arrive here
  useEffect(() => { void takeHandoff(TABLE_ACCEPT, true).then((got) => { if (got.length) void add(got); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the header row of the active input, for the column pickers
  const columns = useMemo(() => {
    const first = (s: string) => { const nl = s.indexOf('\n'); return s.trim() ? parseCsv(nl < 0 ? s : s.slice(0, nl))[0] ?? [] : []; };
    if (!t.multi) return tab === 'files' ? file?.sheets[pick.sheet]?.head ?? [] : first(text);
    // a multi tool's pickers offer every table's columns
    const heads = tab === 'files' ? order.flatMap((p) => w.files[p.file]?.sheets[p.sheet]?.head ?? []) : text.split(/^\s*-{3,}\s*$/m).flatMap((b) => first(b.trimStart()));
    return heads.filter((h, i) => heads.findIndex((x) => x.toLowerCase() === h.toLowerCase()) === i);
  }, [tab, file, pick.sheet, text, order, w.files]); // eslint-disable-line react-hooks/exhaustive-deps
  const sampleHead = useMemo(() => (t.sample ? parseCsv(sampleFor(t, mode).split('\n')[0])[0] ?? [] : []), [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const colKey = columns.join('\u0001');
  useEffect(() => {
    if (!t.args) return;
    const fit = fitArgs(t.args, sampleHead, columns);
    setValues((vs) => vs.map((v, i) => (touched.current.has(i) ? v : fit[i])));
  }, [colKey, sampleHead]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!source) { setRes({ text: '' }); return; }
    const timer = setTimeout(async () => {
      const r = await w.run(mod, slug, source, { mode, args: values }, outTable, sources);
      if (!r) return; // a newer run or Cancel replaced this one
      if (r.type === 'result') { setRes({ text: r.text, truncated: r.truncated, table: r.table }); setVersion((v) => v + 1); }
      else if (r.type === 'error') setRes({ text: '', err: r.message });
    }, 350);
    return () => clearTimeout(timer);
  }, [tab, text, pick.file, pick.sheet, w.files, mode, values, order]); // eslint-disable-line react-hooks/exhaustive-deps

  const base = `${tab === 'files' && file ? file.name.replace(/\.[^.]+$/, '') : 'pasted'}-${slug}`;
  const full = async () => { const b = await w.full(t.download?.[1] ?? 'text/plain'); if (b) saveBlob(b, t.download?.[0] ? `${base}.${t.download[0].split('.').pop()}` : `${base}.txt`); };
  const n = (x: number) => x.toLocaleString('en-US');
  const state = res.err ? 'error' : res.table || res.text ? 'ready' : 'empty';
  const label = w.busy ? 'Working…' : res.err ? res.err : res.cancelled ? 'Cancelled. Change an option to run again.' : res.table ? `${n(res.table.rows)} rows × ${n(res.table.head.length)} columns` : res.text ? `${n(res.text.split('\n').length)} lines · ${bytes(res.text)}` : 'Waiting for input';
  const cancel = <button type="button" className="wb-btn" onClick={async () => { setRes({ text: '', cancelled: true }); await w.cancel(); }}>Cancel</button>;
  const input = (
    <TableInput
      tab={tab} setTab={setTab} text={text} setText={setText} files={w.files} pick={pick} setPick={setPick}
      order={t.multi ? order : undefined} setOrder={setOrder}
      onAdd={add}
      onSample={t.sample ? () => { setTab('paste'); setText(sampleFor(t, mode)); } : undefined}
      onRemove={(i) => { void w.remove(i); setOrder((o) => o.filter((p) => p.file !== i).map((p) => (p.file > i ? { ...p, file: p.file - 1 } : p))); setPick((p) => ({ file: i < p.file ? p.file - 1 : i === p.file ? 0 : p.file, sheet: i === p.file ? 0 : p.sheet })); }}
      label={t.inLabel ?? 'CSV'} placeholder={t.placeholder ?? 'Paste CSV or TSV here, drop files, or press Load sample.'} error={addErr}
    />
  );

  return (
    <>
      <ToolHeader title={site.name} description={site.desc} />
      <Workbench bar={<Bar site={site} modes={t.modes} mode={mode} setMode={setMode} args={t.args} values={values} set={set} inBar={!form} columns={columns} chip={<StateChip state={state} label={label} />} extra={w.busy ? cancel : undefined} />}>
        {form ? <div className="pane-stack">{input}<FormPane args={t.args!} values={values} set={set} columns={columns} /></div> : input}
        {res.table ? (
          <TableOutput label={t.outLabel ?? 'CSV'} text={res.text} truncated={res.truncated} table={res.table} version={version} fetch={w.page} onExport={w.exportAs} onFull={full} base={base} />
        ) : (
          <div className="tout">
            <OutputPane
              value={res.text}
              label={t.outLabel ?? 'Output'}
              placeholder={res.err ?? 'The result appears here as you type.'}
              preview={t.preview && !t.outTable ? (res.text ? t.preview(res.text, { mode, args: values }) : '') : undefined}
              download={res.truncated ? undefined : t.download}
              png={t.png}
            />
            {res.truncated && <Truncated onFull={full} />}
          </div>
        )}
      </Workbench>
    </>
  );
}
