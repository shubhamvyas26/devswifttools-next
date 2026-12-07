'use client';

/** Text to speech with the browser's own voices. Nothing is recorded or saved: browsers cannot capture speech output. */

import { useEffect, useRef, useState } from 'react';
import { ToolHeader } from '@/components/tools/ToolHeader';
import { Workbench, StateChip } from '@/components/tools/Workbench';
import { speechSupport } from '@/lib/tools/device';

type St = 'idle' | 'playing' | 'paused';

export default function Tool() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voice, setVoice] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [text, setText] = useState('');
  const [st, setSt] = useState<St>('idle');
  const run = useRef(0);

  useEffect(() => {
    const sup = speechSupport(window).tts;
    setOk(sup);
    if (!sup) return;
    const load = () => {
      // on-device voices first: cloud voices send the text to the browser vendor
      const v = [...speechSynthesis.getVoices()].sort((a, b) => Number(b.localService) - Number(a.localService) || a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
      setVoices(v);
      setVoice((cur) => cur || (v.find((x) => x.default && x.localService) ?? v[0])?.voiceURI || '');
    };
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => { speechSynthesis.removeEventListener('voiceschanged', load); speechSynthesis.cancel(); };
  }, []);

  const chosen = voices.find((v) => v.voiceURI === voice);
  const play = () => {
    if (st === 'paused') { speechSynthesis.resume(); setSt('playing'); return; }
    if (!text.trim()) return;
    speechSynthesis.cancel();
    const id = ++run.current, u = new SpeechSynthesisUtterance(text);
    if (chosen) { u.voice = chosen; u.lang = chosen.lang; }
    u.rate = rate; u.pitch = pitch;
    u.onend = u.onerror = () => { if (run.current === id) setSt('idle'); };
    speechSynthesis.speak(u);
    setSt('playing');
  };
  const pause = () => { speechSynthesis.pause(); setSt('paused'); };
  const stop = () => { run.current++; speechSynthesis.cancel(); setSt('idle'); };

  return (
    <>
      <ToolHeader title="Text to Speech" description="Type or paste text and hear it read aloud with the voices already on your device." tail="Pick an on-device voice to keep text local." />
      <Workbench
        layout="free"
        badge={false}
        bar={ok === false ? <StateChip state="error" label="Speech is not supported in this browser" /> : <>
          <StateChip state={st === 'idle' ? 'empty' : 'ready'} label={st === 'playing' ? 'Speaking' : st === 'paused' ? 'Paused' : 'Ready'} />
          <button type="button" className="wb-btn primary" onClick={play} disabled={st === 'playing' || (st === 'idle' && !text.trim())}>{st === 'paused' ? 'Resume' : 'Play'}</button>
          <button type="button" className="wb-btn" onClick={pause} disabled={st !== 'playing'}>Pause</button>
          <button type="button" className="wb-btn ghost" onClick={stop} disabled={st === 'idle'}>Stop</button>
        </>}
        status="Audio plays through your speakers and cannot be saved: browsers do not let a page capture speech output"
      >
        <div className="dv-form">
          <label className="dv-field dv-wide"><span className="wb-label">Text</span>
            <textarea className="ctl area" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type or paste what you want to hear." />
          </label>
          <label className="dv-field"><span className="wb-label">Voice</span>
            <select className="ctl" value={voice} onChange={(e) => setVoice(e.target.value)} disabled={!voices.length}>
              {!voices.length && <option value="">{ok === false ? 'No voices' : 'Loading voices…'}</option>}
              {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang}) {v.localService ? '· on this device' : '· online'}</option>)}
            </select>
          </label>
          <label className="dv-field"><span className="wb-label">Speed</span>
            <span className="range"><input type="range" min={0.5} max={2} step={0.1} value={rate} onChange={(e) => setRate(+e.target.value)} /><output>{rate.toFixed(1)}×</output></span>
          </label>
          <label className="dv-field"><span className="wb-label">Pitch</span>
            <span className="range"><input type="range" min={0} max={2} step={0.1} value={pitch} onChange={(e) => setPitch(+e.target.value)} /><output>{pitch.toFixed(1)}</output></span>
          </label>
          {chosen && !chosen.localService && <p className="dv-notice" role="note">This is an online voice. Your browser sends the text to its vendor&rsquo;s speech service to read it. Pick a voice marked &ldquo;on this device&rdquo; to keep it local.</p>}
        </div>
      </Workbench>
    </>
  );
}
