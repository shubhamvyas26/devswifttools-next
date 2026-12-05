'use client';

/** The page every registry tool shares. It loads only this tool's module, then renders the text or the file layout. */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { ToolInput } from '@/components/tools/ToolInput';
import { Workbench, StateChip, bytes } from '@/components/tools/Workbench';
import { Tabs } from '@/components/tools/Tabs';
import { ArgField, FormPane, OutputPane, FileDrop, FileResults } from '@/components/tools/ToolBits';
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
  return isFileTool(tool) ? <FileView t={tool} site={site} /> : <TextView t={tool} site={site} />;
}

function useArgs(args: Arg[] | undefined) {
  const [values, setValues] = useState(() => (args ?? []).map(([, d]) => d));
  const set = (i: number, v: string) => setValues((a) => a.map((x, j) => (j === i ? v : x)));
  return [values, set] as const;
}

function Bar({ site, modes, mode, setMode, args, values, set, inBar, chip, extra }: {
  site: SiteTool; modes?: string[]; mode: string; setMode: (m: string) => void; args?: Arg[]; values: string[]; set: (i: number, v: string) => void; inBar: boolean; chip: React.ReactNode; extra?: React.ReactNode;
}) {
  return (
    <>
      {chip}
      {modes && <Tabs tabs={modes.map((m) => ({ id: m, label: m }))} activeTab={mode} onTabChange={setMode} label={`${site.name} mode`} />}
      {inBar && args?.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} inBar />)}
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

  return (
    <>
      <ToolHeader
        title={site.name}
        description={site.desc}
        onSample={t.noInput || !t.sample ? undefined : () => { setInput(sampleFor(t, mode)); if (t.input2?.sample !== undefined) setInput2(t.input2.sample); }}
        actions={t.random ? <button type="button" className="btn btn-primary" onClick={() => setSeed((n) => n + 1)}>Regenerate</button> : undefined}
      />
      <Workbench
        layout={t.noInput && !form ? 'one' : 'split'}
        bar={<Bar site={site} modes={t.modes} mode={mode} setMode={setMode} args={t.args} values={values} set={set} inBar={!form} chip={<StateChip state={state} label={label} />} />}
      >
        {form ? (
          <FormPane args={t.args!} values={values} set={set}>
            {!t.noInput && <label className="field"><span>{t.inLabel ?? 'Input'}</span><textarea className="ctl area" rows={8} value={input} spellCheck={false} placeholder={t.placeholder} onChange={(e) => setInput(e.target.value)} /></label>}
          </FormPane>
        ) : t.input2 ? (
          <div className="pane-stack">
            <ToolInput value={input} onChange={setInput} label={t.inLabel ?? 'Input'} placeholder={t.placeholder ?? 'Paste or type here, or press Load sample.'} />
            <ToolInput value={input2} onChange={setInput2} label={t.input2.label} placeholder={t.input2.placeholder ?? 'Paste or type here.'} />
          </div>
        ) : !t.noInput && <ToolInput value={input} onChange={setInput} label={t.inLabel ?? 'Input'} placeholder={t.placeholder ?? 'Paste or type here, or press Load sample.'} />}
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

  return (
    <>
      <ToolHeader title={site.name} description={site.desc} onSample={t.paste?.sample ? () => setText(t.paste!.sample!) : undefined} />
      <Workbench
        bar={<Bar site={site} modes={t.modes} mode={mode} setMode={setMode} args={t.args} values={values} set={set} inBar={!form} chip={chip}
          extra={t.manual ? <button type="button" className="wb-btn primary" disabled={!ready || busy} onClick={() => setRuns((r) => r + 1)}>{busy ? 'Working…' : 'Run'}</button> : undefined} />}
      >
        <div className="pane">
          <div className="pane-head"><b>{t.paste ? t.paste.label : !t.accept ? 'Options' : t.multiple ? 'Files' : 'File'}</b></div>
          <div className="pane-body">
            {t.paste && <label className="field form-pad"><textarea className="ctl area" rows={10} aria-label={t.paste.label} value={text} spellCheck={false} placeholder={t.paste.placeholder} onChange={(e) => setText(e.target.value)} /></label>}
            {t.accept && <FileDrop files={files} setFiles={(f) => { setFiles(f); setRuns(0); }} accept={t.accept} multiple={t.multiple} hint={t.hint} directory={t.directory} />}
            {form && <div className="fields form-pad">{t.args!.map((a, i) => <ArgField key={a[0]} arg={a} id={`arg-${i}`} value={values[i]} onChange={(v) => set(i, v)} />)}</div>}
          </div>
        </div>
        <FileResults files={res.files ?? []} text={res.text} busy={busy} err={err} />
      </Workbench>
    </>
  );
}
