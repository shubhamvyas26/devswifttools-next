'use client';

/**
 * Record the screen, the webcam or the microphone, or take a webcam photo, with the browser's own capture APIs.
 * Recordings stay in this tab until you download them. Shared by screen-recorder, webcam-recorder, voice-recorder
 * and webcam-photo.
 */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { FileResults } from '@/components/tools/ToolBits';
import { pickMime, fmtTime } from '@/lib/tools/media';
import type { FileOut } from '@/lib/tools/types';

type Kind = 'screen' | 'webcam' | 'voice' | 'photo';
const TITLE: Record<Kind, string> = { screen: 'Screen Recorder', webcam: 'Webcam Recorder', voice: 'Voice Recorder', photo: 'Webcam Photo' };
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
const clock = (ms: number) => fmtTime(ms / 1000).replace(/\.\d+$/, '');
const why = (e: unknown) => {
  const n = (e as Error).name;
  return n === 'NotAllowedError' ? 'Permission was refused. Allow access in the address bar and try again.'
    : n === 'NotFoundError' ? 'No camera or microphone was found.'
    : n === 'NotReadableError' ? 'The device is busy in another app.'
    : (e as Error).message || String(e);
};

export default function MediaCapture({ kind }: { kind: Kind }) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [t0, setT0] = useState(0);
  const [now, setNow] = useState(0);
  const [out, setOut] = useState<FileOut[]>([]);
  const [err, setErr] = useState('');
  const [mic, setMic] = useState(true);
  const [mirror, setMirror] = useState(true);
  const [timer, setTimer] = useState(0);
  const [count, setCount] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const level = useRef<HTMLSpanElement>(null);

  // show the live picture, and a level meter for sound
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
    if (!stream?.getAudioTracks().length) return;
    const ac = new AudioContext(), an = ac.createAnalyser(), buf = new Float32Array(an.fftSize);
    ac.createMediaStreamSource(stream).connect(an);
    let raf = 0;
    const loop = () => { an.getFloatTimeDomainData(buf); const p = buf.reduce((m, s) => Math.max(m, Math.abs(s)), 0); if (level.current) level.current.style.width = `${Math.min(100, p * 140)}%`; raf = requestAnimationFrame(loop); };
    loop();
    return () => { cancelAnimationFrame(raf); ac.close(); };
  }, [stream]);
  useEffect(() => { if (!rec) return; const i = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(i); }, [rec]);
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  const stop = () => setRec((r) => { if (r && r.state !== 'inactive') r.stop(); return r; });
  const close = () => setStream(null); // the effect above stops the tracks

  const open = async () => {
    setErr('');
    try {
      const md = navigator.mediaDevices;
      if (!md) throw new Error('This page needs a secure (https) connection to use the camera, microphone or screen.');
      let s: MediaStream;
      if (kind === 'screen') {
        s = await md.getDisplayMedia({ video: { frameRate: 30 }, audio: true });
        if (mic) { try { (await md.getUserMedia({ audio: true })).getAudioTracks().forEach((t) => s.addTrack(t)); } catch { /* record without the mic */ } }
        s.getVideoTracks()[0].onended = stop; // the browser's own "Stop sharing" button
      } else s = await md.getUserMedia({ video: kind !== 'voice' ? { width: { ideal: 1920 }, height: { ideal: 1080 } } : false, audio: kind !== 'photo' });
      setStream(s);
      return s;
    } catch (e) { setErr(why(e)); return null; }
  };

  const start = async () => {
    const s = stream ?? (await open());
    if (!s) return;
    try {
      // a screen share can carry two sound tracks (tab + mic); a recorder takes one, so mix them
      let rs = s;
      if (s.getAudioTracks().length > 1) {
        const ac = new AudioContext(), dst = ac.createMediaStreamDestination();
        s.getAudioTracks().forEach((t) => ac.createMediaStreamSource(new MediaStream([t])).connect(dst));
        rs = new MediaStream([...s.getVideoTracks(), ...dst.stream.getAudioTracks()]);
      }
      const voice = kind === 'voice';
      const mime = voice ? ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '' : pickMime('webm', rs.getAudioTracks().length > 0);
      const r = new MediaRecorder(rs, mime ? { mimeType: mime } : undefined), chunks: Blob[] = [], started = Date.now();
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        const type = (r.mimeType || mime || 'video/webm').split(';')[0], blob = new Blob(chunks, { type });
        const ext = type.includes('mp4') ? (voice ? 'm4a' : 'mp4') : type.includes('ogg') ? 'ogg' : 'webm';
        setOut((l) => [{ name: `${kind}-${stamp()}.${ext}`, blob, note: `${clock(Date.now() - started)} · ${(blob.size / 1e6).toFixed(1)} MB` }, ...l]);
        setRec(null);
        if (kind === 'screen') close();
      };
      r.start(1000); setRec(r); setT0(started); setNow(started);
    } catch (e) { setErr(why(e)); }
  };

  const snap = async () => {
    const s = stream ?? (await open());
    if (!s) return;
    for (let i = timer; i > 0; i--) { setCount(i); await new Promise((ok) => setTimeout(ok, 1000)); }
    setCount(0);
    const v = video.current!;
    if (!v.videoWidth) await new Promise((ok) => (v.onloadeddata = ok));
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext('2d')!;
    if (mirror) { x.translate(c.width, 0); x.scale(-1, 1); }
    x.drawImage(v, 0, 0);
    c.toBlob((b) => b && setOut((l) => [{ name: `photo-${stamp()}.jpg`, blob: b, note: `${c.width} × ${c.height}` }, ...l]), 'image/jpeg', 0.92);
  };

  const live = !!stream, recording = !!rec;
  const label = err || (recording ? `Recording ${clock(now - t0)}` : live ? (kind === 'photo' ? 'Camera on' : 'Ready to record') : out.length ? `${out.length} saved` : kind === 'screen' ? 'Pick a screen, window or tab' : 'Allow access to start');
  return (
    <>
      <ToolHeader title={TITLE[kind]} description="" />
      <Workbench
        bar={<>
          <StateChip state={err ? 'error' : recording || out.length ? 'ready' : 'empty'} label={label} />
          {kind === 'photo' ? <>
            <button type="button" className="wb-btn primary" onClick={snap} disabled={count > 0}>{count ? `${count}…` : 'Take photo'}</button>
            <label className="bar-arg"><span className="wb-label">Timer</span><select className="ctl" value={timer} onChange={(e) => setTimer(+e.target.value)}><option value={0}>Off</option><option value={3}>3 s</option><option value={10}>10 s</option></select></label>
          </> : recording
            ? <button type="button" className="wb-btn primary" onClick={stop}>Stop</button>
            : <button type="button" className="wb-btn primary" onClick={start}>{kind === 'screen' ? 'Choose screen & record' : 'Start recording'}</button>}
          {(kind === 'photo' || kind === 'webcam') && <label className="bar-arg"><input type="checkbox" className="chk" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /><span className="wb-label">Mirror preview{kind === 'photo' ? ' & photo' : ''}</span></label>}
          {kind === 'screen' && !recording && <label className="bar-arg"><input type="checkbox" className="chk" checked={mic} onChange={(e) => setMic(e.target.checked)} /><span className="wb-label">Include microphone</span></label>}
          {live && !recording && kind !== 'screen' && <button type="button" className="wb-btn ghost" onClick={close}>Turn off</button>}
        </>}
        status={kind === 'screen' ? 'To record a tab\'s sound, pick the tab and turn on "Share tab audio"' : 'Nothing leaves this tab until you download it'}
      >
        <div className="pane">
          <div className="pane-head"><b>{kind === 'voice' ? 'Microphone' : 'Live'}</b>{stream?.getAudioTracks().length ? <span className="cap-meter" aria-hidden="true"><span ref={level} /></span> : null}</div>
          <div className="pane-body cap-live">
            {kind !== 'voice' && <video ref={video} autoPlay muted playsInline className={kind !== 'screen' && mirror ? 'mirror' : undefined} hidden={!live} />}
            {(kind === 'voice' || !live) && <p className="cap-note">{
              kind === 'voice' ? (recording ? 'Recording. Speak normally; the bar above shows your level.' : live ? 'Microphone on. Press Start recording.' : 'Press Start recording and allow the microphone.')
                : kind === 'screen' ? 'Your browser will ask which screen, window or tab to share.' : 'Your browser will ask for the camera first.'}</p>}
            {count > 0 && <span className="cap-count" aria-live="assertive">{count}</span>}
          </div>
        </div>
        <FileResults files={out} busy={false} />
      </Workbench>
    </>
  );
}
