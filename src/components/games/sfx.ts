/** Arcade sounds, all synthesised with Web Audio: no files to load. Muting is remembered in this browser. */
const KEY = "dst.games.sound";
let ac: AudioContext | null = null;

/** Off until the player turns it on. */
export const soundOn = () => { try { return localStorage.getItem(KEY) === "on"; } catch { return false; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* storage blocked: stays for this visit only */ } };

function audio() {
  if (!soundOn() || typeof window === "undefined") return null;
  if (!ac) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === "suspended") void ac.resume();
  return ac;
}

function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.1, slideTo?: number, delay = 0) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.2) {
  const a = audio(); if (!a) return;
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
  src.buffer = buf; g.gain.value = vol; f.type = "lowpass"; f.frequency.value = 1400;
  src.connect(f); f.connect(g); g.connect(a.destination); src.start();
}

const tune = (notes: number[], gap: number, dur = 0.16, type: OscillatorType = "square", vol = 0.1) => notes.forEach((n, i) => tone(n, dur, type, vol, undefined, i * gap));

export const sfx = {
  start: () => tune([523, 659, 784], 0.08, 0.1),
  blip: () => tone(660, 0.05, "square", 0.06),
  /** rises a little with each bite, so a streak climbs */
  eat: (n: number) => tone(440 * Math.pow(2, (n % 12) / 12), 0.08, "square", 0.1),
  flap: () => tone(360, 0.08, "triangle", 0.09, 620),
  point: () => tune([880, 1320], 0.06, 0.08, "square", 0.08),
  paddle: () => tone(196, 0.07, "square", 0.11),
  wall: () => tone(150, 0.05, "square", 0.07),
  brick: (note: number) => tone(note, 0.1, "square", 0.11),
  crack: () => tone(260, 0.06, "triangle", 0.1),
  open: (n: number) => tone(320 + n * 40, 0.04, "triangle", 0.07),
  flag: () => tone(520, 0.06, "triangle", 0.09, 820),
  lose: () => { noise(0.4, 0.2); tone(220, 0.5, "sawtooth", 0.1, 70); },
  boom: () => { noise(0.7, 0.32); tone(110, 0.7, "sawtooth", 0.12, 35); },
  level: () => tune([523, 659, 784, 1047], 0.11, 0.2),
  over: () => tune([392, 311, 196], 0.18, 0.32, "sawtooth", 0.1),
  best: () => tune([523, 659, 784, 1047, 784, 1047], 0.1, 0.18),
  /** quiz: a right answer climbs with the streak; a wrong one is a soft low buzz */
  right: (streak: number) => tune([660, 990].map((f) => f * Math.pow(2, Math.min(streak - 1, 7) / 12)), 0.07, 0.1, "triangle", 0.1),
  wrong: () => tone(196, 0.22, "sawtooth", 0.06, 140),
};
