'use client';

/** Microphone test: live level meter, and a 5-second recording to play back. Nothing leaves the tab. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { mediaErrorText } from '@/lib/tools/device';

const SECS = 5;

export default function Tool() {
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const [db, setDb] = useState<number | null>(null);
  const [left, setLeft] = useState(0);
  const [clip, setClip] = useState('');
  const [name, setName] = useState('');
  const bar = useRef<HTMLSpanElement>(null);
  const s = useRef<{ stream: MediaStream; ac: AudioContext; raf: number; tick: number; rec?: MediaRecorder; end?: number } | null>(null);

  const stop = () => {
    const c = s.current; s.current = null;
    if (!c) return;
    cancelAnimationFrame(c.raf); clearInterval(c.tick); clearTimeout(c.end);
    if (c.rec && c.rec.state !== 'inactive') c.rec.stop();
    c.stream.getTracks().forEach((t) => t.stop());
    c.ac.close();
    if (bar.current) bar.current.style.width = '0%';
    setOn(false); setLeft(0); setDb(null);
  };
  useEffect(() => stop, []); // eslint-disable-line react-hooks/exhaustive-deps -- stop only touches refs and setters
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip); }, [clip]);

  const start = async () => {
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = stream.getAudioTracks()[0];
      setName(track?.label || 'Default microphone');
      const ac = new AudioContext(), an = ac.createAnalyser(), buf = new Float32Array(an.fftSize);
      ac.createMediaStreamSource(stream).connect(an);
      const c: NonNullable<typeof s.current> = { stream, ac, raf: 0, tick: 0 };
      let peak = 0;
      const loop = () => {
        an.getFloatTimeDomainData(buf);
        let sum = 0; for (const x of buf) sum += x * x;
        peak = Math.sqrt(sum / buf.length);
        // -60 dB (silence) to 0 dB (full scale) across the bar
        const d = peak > 0 ? 20 * Math.log10(peak) : -Infinity;
        if (bar.current) bar.current.style.width = `${Math.max(0, Math.min(100, ((d + 60) / 60) * 100))}%`;
        c.raf = requestAnimationFrame(loop);
      };
      loop();
      c.tick = window.setInterval(() => setDb(peak > 0 ? Math.max(-60, Math.round(20 * Math.log10(peak))) : -60), 250);
      s.current = c; setOn(true);
    } catch (e) { setErr(mediaErrorText(e as Error)); }
  };

  const record = () => {
    const c = s.current; if (!c) return;
    const chunks: Blob[] = [], r = new MediaRecorder(c.stream);
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => { setClip(URL.createObjectURL(new Blob(chunks, { type: r.mimeType || 'audio/webm' }))); setLeft(0); };
    r.start(); c.rec = r; setLeft(SECS); setClip('');
    let n = SECS;
    const t = window.setInterval(() => { n--; setLeft(n); if (n <= 0) clearInterval(t); }, 1000);
    c.end = window.setTimeout(() => r.state !== 'inactive' && r.stop(), SECS * 1000);
  };

  const text = db === null ? 'No signal yet' : db <= -60 ? 'Silent' : `${db} dB`;
  return (
    <>
      <ToolHeader title="Mic Test" description="Check that your microphone works: watch the live level, then record five seconds and play it back." />
      <Workbench
        layout="free"
        bar={<>
          <StateChip state={err ? 'error' : on ? 'ready' : 'empty'} label={err || (on ? (left ? `Recording, ${left} s left` : 'Microphone on') : 'Allow the microphone to start')} />
          {on ? <>
            <button type="button" className="wb-btn primary" onClick={record} disabled={left > 0}>Record {SECS} s</button>
            <button type="button" className="wb-btn ghost" onClick={stop}>Stop</button>
          </> : <button type="button" className="wb-btn primary" onClick={start}>Start test</button>}
        </>}
        status="Audio stays in this tab; the recording is gone when you close it"
      >
        <div className="dv-form">
          <div className="dv-level">
            <div className="dv-level-head"><span className="wb-label">Level</span><output className="dv-read" aria-live="off">{text}</output></div>
            <span className="dv-bar" role="meter" aria-label="Microphone level" aria-valuemin={-60} aria-valuemax={0} aria-valuenow={db ?? -60} aria-valuetext={text}><span ref={bar} /></span>
            <p className="dv-hint">{on ? <>Using <b>{name}</b>. Speak and the bar should move.</> : 'Press Start test and allow the microphone.'}</p>
          </div>
          {clip && <div className="dv-field dv-wide"><span className="wb-label">Your recording</span><audio controls src={clip} className="dv-audio" /></div>}
        </div>
      </Workbench>
    </>
  );
}
