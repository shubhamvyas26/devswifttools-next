'use client';

/** Speech to text with the browser's SpeechRecognition. Uses on-device recognition when the browser offers it. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { CopyButton } from '@/components/formatters/EditorLayout';
import { speechSupport, mediaErrorText } from '@/lib/tools/device';

/* eslint-disable @typescript-eslint/no-explicit-any -- SpeechRecognition is not in the DOM typings */
const LANGS: [string, string][] = [['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['en-IN', 'English (India)'], ['hi-IN', 'Hindi'], ['es-ES', 'Spanish'], ['fr-FR', 'French'], ['de-DE', 'German'], ['it-IT', 'Italian'], ['pt-BR', 'Portuguese (Brazil)'], ['ja-JP', 'Japanese'], ['ko-KR', 'Korean'], ['zh-CN', 'Chinese (Mandarin)']];
const ctor = (): any => (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export default function Tool() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [lang, setLang] = useState('en-US');
  const [local, setLocal] = useState(false);
  const [on, setOn] = useState(false);
  const [final, setFinal] = useState('');
  const [interim, setInterim] = useState('');
  const [err, setErr] = useState('');
  const rec = useRef<any>(null);

  useEffect(() => { setOk(speechSupport(window).stt); return () => rec.current?.abort(); }, []);
  // is on-device recognition available for this language? (Chrome only; never assumed)
  useEffect(() => {
    if (!ok) return;
    let live = true;
    const C = ctor();
    setLocal(false);
    Promise.resolve(C.available?.({ langs: [lang], processLocally: true })).then((r) => live && setLocal(r === 'available' || r === true)).catch(() => {});
    return () => { live = false; };
  }, [ok, lang]);

  const start = () => {
    setErr(''); setInterim('');
    const r = new (ctor())();
    r.lang = lang; r.continuous = true; r.interimResults = true;
    if (local) r.processLocally = true;
    r.onresult = (e: any) => {
      let fin = '', tmp = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript; else tmp += e.results[i][0].transcript; }
      if (fin) setFinal((t) => (t && !/\s$/.test(t) ? t + ' ' : t) + fin.trim());
      setInterim(tmp);
    };
    r.onerror = (e: any) => setErr(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? mediaErrorText({ name: 'NotAllowedError' }) : e.error === 'audio-capture' ? mediaErrorText({ name: 'NotFoundError' }) : e.error === 'no-speech' ? '' : `Could not start: ${e.error}`);
    r.onend = () => { setOn(false); setInterim(''); };
    rec.current = r;
    try { r.start(); setOn(true); } catch (e) { setErr(mediaErrorText(e as Error)); }
  };
  const stop = () => rec.current?.stop();

  return (
    <>
      <ToolHeader title="Speech to Text" description="Speak and watch your words appear as text. Copy the result when you are done." tail="Your browser does the listening." />
      <Workbench
        layout="free"
        badge={false}
        bar={ok === false ? <StateChip state="error" label="Speech recognition is not supported in this browser" /> : <>
          <StateChip state={err ? 'error' : on ? 'ready' : 'empty'} label={err || (on ? 'Listening' : 'Ready')} />
          {on ? <button type="button" className="wb-btn primary" onClick={stop}>Stop</button> : <button type="button" className="wb-btn primary" onClick={start} disabled={!ok}>Start</button>}
          <label className="bar-arg"><span className="wb-label">Language</span>
            <select className="ctl" value={lang} onChange={(e) => setLang(e.target.value)} disabled={on}>{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
          </label>
          <button type="button" className="wb-btn ghost" onClick={() => { setFinal(''); setInterim(''); }} disabled={!final && !interim}>Clear</button>
        </>}
        status={local ? 'Recognition runs on this device for this language' : 'Recognition is done by your browser'}
      >
        <div className="dv-form">
          {ok === false
            ? <p className="dv-notice" role="note">This browser has no speech recognition. Chrome, Edge and Safari do; Firefox does not yet. Open this page in one of those to use it.</p>
            : !local && <p className="dv-notice" role="note">On-device recognition is not available here. When you press Start, your browser&rsquo;s own speech service (run by its vendor, not this site) processes the audio. This site never receives it. You can still continue.</p>}
          <div className="pane dv-wide">
            <div className="pane-head"><b>Transcript</b><span className="meta"><CopyButton text={final} /></span></div>
            <div className="pane-body dv-text" aria-live="polite">
              {final || interim ? <p>{final}{interim && <span className="dv-interim"> {interim}</span>}</p> : <div className="pane-empty">Press Start and speak. Words appear here.</div>}
            </div>
          </div>
        </div>
      </Workbench>
    </>
  );
}
