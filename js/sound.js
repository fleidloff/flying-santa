const KEY = 'flying-santa-muted';

let muted = false;
try {
  muted = localStorage.getItem(KEY) === '1';
} catch {}

let context = null;
let master = null;
let awake = false;

export const isMuted = () => muted;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  try {
    localStorage.setItem(KEY, muted ? '1' : '0');
  } catch {}
}

export function wake() {
  if (!context) {
    if (!window.AudioContext) return;
    context = new AudioContext();
    master = context.createGain();
    master.connect(context.destination);
    setMuted(muted);
  }
  awake = true;
  if (context.state !== 'running') context.resume().catch(() => {});
}

export function sleep() {
  awake = false;
  if (context?.state === 'running') context.suspend().catch(() => {});
}

function note(frequency, at, length, { type = 'triangle', volume = 0.3, slide = frequency } = {}) {
  if (!awake || muted) return;
  const start = context.currentTime + at;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(slide, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(master);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
}

const bell = (frequency, at, volume = 0.25) => {
  note(frequency, at, 0.5, { volume });
  note(frequency * 2.01, at, 0.3, { type: 'sine', volume: volume * 0.4 });
};

const [C, D, E, G, HIGH_C] = [523.25, 587.33, 659.25, 783.99, 1046.5];

export const play = {
  near: () => [E, G].forEach((f, i) => bell(f, i * 0.09, 0.14)),
  drop: () => note(1100, 0, 0.5, { type: 'sine', slide: 320 }),
  delivered: () => [C, E, G, HIGH_C].forEach((f, i) => bell(f, i * 0.08)),
  star: () => bell(1568, 0, 0.12),
  start: () => [G, HIGH_C].forEach((f, i) => bell(f, i * 0.12)),
  party: () => {
    let at = 0;
    for (const [f, beats] of [[E, 1], [E, 1], [E, 2], [E, 1], [E, 1], [E, 2], [E, 1], [G, 1], [C, 1.5], [D, 0.5], [E, 4]]) {
      bell(f, at, 0.3);
      at += beats * 0.2;
    }
  },
};
