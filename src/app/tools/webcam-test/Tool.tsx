'use client';

/** Webcam test: live preview, the resolution and frame rate the camera reports, and a snapshot. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { mediaErrorText } from '@/lib/tools/device';

export default function Tool() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState<MediaTrackSettings | null>(null);
  const [label, setLabel] = useState('');
  const [shot, setShot] = useState('');
  const [starting, setStarting] = useState(false);
  const alive = useRef(true);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => { if (video.current) video.current.srcObject = stream; return () => stream?.getTracks().forEach((t) => t.stop()); }, [stream]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot); }, [shot]);

  const start = async () => {
    setErr('');
    if (!navigator.mediaDevices) { setErr('This page needs a secure (https) connection to use the camera.'); return; }
    setStarting(true);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (!alive.current) { s.getTracks().forEach((t) => t.stop()); return; }
      const t = s.getVideoTracks()[0];
      t.onended = () => { setStream(null); setInfo(null); setErr('The camera was disconnected or stopped.'); };
      setInfo(t.getSettings()); setLabel(t.label);
      setStream(s);
    } catch (e) { if (alive.current) setErr(mediaErrorText(e as Error)); }
    finally { if (alive.current) setStarting(false); }
  };
  const stop = () => { setStream(null); setInfo(null); };
  const snap = () => {
    const v = video.current; if (!v?.videoWidth) return;
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((b) => b && setShot(URL.createObjectURL(b)), 'image/png');
  };

  const w = info?.width, h = info?.height, fps = info?.frameRate;
  return (
    <>
      <ToolHeader title="Webcam Test" description="Check that your camera works and see the resolution and frame rate it delivers." />
      <Workbench
        layout="free"
        bar={<>
          <StateChip state={err ? 'error' : stream ? 'ready' : 'empty'} label={err || (stream ? 'Camera on' : 'Allow the camera to start')} />
          {stream ? <>
            <button type="button" className="wb-btn primary" onClick={snap}>Take snapshot</button>
            <button type="button" className="wb-btn ghost" onClick={stop}>Turn off</button>
          </> : <button type="button" className="wb-btn primary" onClick={start} disabled={starting}>Start camera</button>}
        </>}
        status="The picture stays in this tab; nothing is recorded"
      >
        <div className="dv-form">
          <div className="pane dv-wide">
            <div className="pane-head"><b>Preview</b></div>
            <div className="pane-body cap-live">
              <video ref={video} autoPlay muted playsInline hidden={!stream} aria-label="Camera preview" />
              {!stream && <p className="cap-note">Press Start camera. Your browser will ask for permission first.</p>}
            </div>
          </div>
          <dl className="kb-now dv-wide">
            {([['Camera', label || '–'], ['Resolution', w && h ? `${w} × ${h}` : '–'], ['Frame rate', fps ? `${Math.round(fps)} fps` : '–']] as const).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
          {shot && <div className="dv-field dv-wide"><span className="wb-label">Snapshot</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- blob: URL */}
            <img src={shot} alt="Snapshot from your camera" className="dv-shot" />
            <a className="wb-btn" href={shot} download="webcam-snapshot.png">Download PNG</a></div>}
        </div>
      </Workbench>
    </>
  );
}
