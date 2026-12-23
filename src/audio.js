// Procedural music + sound effects, mixed with the narration. No samples, so no copyright claims.
import fs from 'node:fs';
export const SR = 48000;

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hz = m => 440 * 2 ** ((m - 69) / 12);

export function resample(x, from) {
  const n = Math.floor(x.length * SR / from), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * from / SR, j = p | 0, f = p - j; y[i] = x[j] * (1 - f) + (x[j + 1] ?? 0) * f; }
  return y;
}

const add = (buf, at, len, fn) => {
  const s = Math.floor(at * SR), n = Math.floor(len * SR);
  for (let i = 0; i < n && s + i < buf.length; i++) if (s + i >= 0) buf[s + i] += fn(i / SR, i / n);
};
const TAU = Math.PI * 2;
const MOODS = {
  upbeat:     { bpm: 118, root: 60, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], drums: 1, arp: 2 },
  epic:       { bpm: 96,  root: 57, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], drums: 1.2, arp: 2 },
  mysterious: { bpm: 84,  root: 57, chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]], drums: 0.35, arp: 1 },
  calm:       { bpm: 76,  root: 60, chords: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]], drums: 0, arp: 1 },
  spooky:     { bpm: 80,  root: 55, chords: [[0, 3, 6], [-1, 2, 6], [0, 3, 6], [1, 4, 8]], drums: 0.3, arp: 1 },
  sad:        { bpm: 68,  root: 57, chords: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-2, 2, 5]], drums: 0, arp: 1 },
};

function music(mood, dur) {
  const m = MOODS[mood], out = new Float32Array(Math.ceil(dur * SR)), r = rng(7), beat = 60 / m.bpm;
  const beats = Math.ceil(dur / beat);
  for (let b = 0; b < beats; b++) {
    const t = b * beat, c = m.chords[Math.floor(b / 4) % 4];
    if (b % 4 === 0) for (const n of c) { // pad
      const f = hz(m.root + n - 12), L = beat * 4.3;
      add(out, t, L, (x, u) => 0.035 * Math.min(1, x * 3, (1 - u) * 6) * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 1.004 * x) + 0.3 * Math.sin(TAU * f * 2 * x)));
    }
    if (m.drums > 0.5 || b % 2 === 0) { // bass
      const f = hz(m.root + c[0] - 24);
      add(out, t, beat * 0.9, x => 0.13 * Math.exp(-x * 3) * Math.tanh(2 * Math.sin(TAU * f * x)));
    }
    for (let k = 0; k < m.arp; k++) { // pluck
      const n = c[(b * m.arp + k * 2) % 3] + (r() < 0.25 ? 12 : 0), f = hz(m.root + n + 12);
      add(out, t + k * beat / m.arp, 0.5, x => 0.05 * Math.exp(-x * 9) * (Math.sin(TAU * f * x) + 0.4 * Math.sin(TAU * f * 3 * x)));
    }
    if (m.drums) {
      if (b % 2 === 0) add(out, t, 0.28, x => 0.3 * m.drums * Math.exp(-x * 14) * Math.sin(TAU * (48 * x + 5 * (1 - Math.exp(-x * 30)))));
      else add(out, t, 0.18, x => 0.1 * m.drums * Math.exp(-x * 22) * (r() * 2 - 1));
      add(out, t + beat / 2, 0.05, x => 0.045 * m.drums * Math.exp(-x * 80) * (r() * 2 - 1));
    }
  }
  return out;
}

export function sfx(buf, kind, at) {
  const r = rng(kind.length * 99 + 3), noise = () => r() * 2 - 1; let lp = 0;
  const bell = (f, d, g, o = 0) => add(buf, at + o, d, x => g * Math.exp(-x * 6 / d) * (Math.sin(TAU * f * x) + 0.4 * Math.sin(TAU * f * 2.76 * x)));
  switch (kind) {
    case 'pop': return add(buf, at, 0.12, x => 0.4 * Math.exp(-x * 30) * Math.sin(TAU * (400 * x + 2500 * x * x)));
    case 'whoosh': return add(buf, at, 0.45, (x, u) => { const e = Math.sin(Math.PI * u) ** 2; lp += (0.03 + 0.3 * e) * (noise() - lp); return 0.5 * e * lp; });
    case 'boom': return add(buf, at, 1.4, x => { lp += 0.05 * (noise() - lp); return Math.exp(-x * 3.5) * (0.6 * Math.sin(TAU * (38 * x + 4 * (1 - Math.exp(-x * 12)))) + lp); });
    case 'ding': return bell(1320, 1.1, 0.22);
    case 'sparkle': return [0, 4, 7, 12, 16, 19].forEach((n, i) => bell(hz(84 + n), 0.5, 0.08, i * 0.06));
    case 'boing': return add(buf, at, 0.6, x => 0.3 * Math.exp(-x * 5) * Math.sin(TAU * (180 * x + 40 * x * x) + 6 * Math.sin(TAU * 9 * x)));
    case 'splash': return add(buf, at, 0.8, x => { lp += 0.25 * (noise() - lp); return 0.5 * Math.exp(-x * 6) * lp; });
    case 'chime': return [0, 7, 12, 16, 24].forEach((n, i) => bell(hz(79 + n), 1.2, 0.09, i * 0.09));
    case 'birds': return [0, 0.22, 0.38, 1.1, 1.25, 1.42, 2.3, 2.46].forEach((o, i) => { const f = 3100 + (i * 613) % 900; add(buf, at + o, 0.11, (x, u) => 0.1 * Math.sin(Math.PI * u) * Math.sin(TAU * (f * x + 5200 * x * x * (i % 2 ? 1 : -0.6)))); });
    case 'alarm': return [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.75, 0.84, 0.93, 1.02, 1.11, 1.2].forEach((o, i) => bell(i % 2 ? 2093 : 1760, 0.16, 0.055, o));
    case 'footsteps': return Array.from({ length: 8 }, (_, i) => add(buf, at + i * 0.215, 0.07, x => 0.3 * Math.exp(-x * 55) * (Math.sin(TAU * (i % 2 ? 210 : 170) * x) + 0.3 * noise())));
    case 'brushing': return Array.from({ length: 8 }, (_, i) => { let p = 0; add(buf, at + i * 0.25, 0.19, (x, u) => { const n = noise(), y = n - p; p = n; lp += 0.5 * (y - lp); return 0.085 * Math.sin(Math.PI * u) ** 1.5 * lp * (i % 2 ? 1 : 0.8); }); });
    case 'bubbles': return Array.from({ length: 7 }, (_, i) => { const f = 480 + (i * 397) % 700; add(buf, at + i * 0.27 + r() * 0.1, 0.09, x => 0.16 * Math.exp(-x * 34) * Math.sin(TAU * (f * x + 5200 * x * x))); });
    case 'water': return add(buf, at, 1.7, (x, u) => { lp += 0.35 * (noise() - lp); return 0.12 * Math.min(1, u * 8, (1 - u) * 5) * lp * (0.75 + 0.25 * Math.sin(TAU * 13 * x + 3 * Math.sin(x * 21))); });
    case 'giggle': return Array.from({ length: 5 }, (_, i) => add(buf, at + i * 0.13, 0.1, (x, u) => { const f = 560 - i * 26, q = TAU * (f * x - 420 * x * x); return 0.13 * Math.sin(Math.PI * u) * (Math.sin(q) + 0.5 * Math.sin(2 * q) + 0.25 * Math.sin(3 * q)); }));
    case 'squeak': return [0, 0.16].forEach(o => add(buf, at + o, 0.11, (x, u) => 0.1 * Math.sin(Math.PI * u) * Math.sin(TAU * (1150 * x + 3600 * x * x))));
    case 'yawn': return add(buf, at, 0.9, (x, u) => { const q = TAU * (430 * x - 110 * x * x + 20 * Math.sin(x * 5)); return 0.09 * Math.sin(Math.PI * u) ** 1.4 * (Math.sin(q) + 0.35 * Math.sin(2 * q) + 0.12 * Math.sin(3 * q)); });
    case 'thud': return add(buf, at, 0.3, x => 0.6 * Math.exp(-x * 16) * Math.sin(TAU * 70 * x));
  }
}

/** voice clips: [{start, samples}] at SR. Returns nothing; writes a 16-bit mono WAV. */
export function mix({ file, duration, mood, clips, cues, musicGain, bed: own }) {
  const N = Math.ceil(duration * SR), voice = new Float32Array(N), fx = new Float32Array(N);
  for (const c of clips) { const s = Math.floor(c.start * SR); for (let i = 0; i < c.samples.length && s + i < N; i++) voice[s + i] += c.samples[i]; }
  for (const c of cues) if (c.kind !== 'none') sfx(fx, c.kind, c.at);
  const bed = own ?? (musicGain > 0 ? music(mood, duration) : new Float32Array(N));
  const pcm = Buffer.alloc(44 + N * 2); let env = 0;
  for (let i = 0; i < N; i++) {
    const v = Math.abs(voice[i]); env = v > env ? env + (v - env) * 0.002 : env * 0.99996; // duck music under speech
    const duck = own ? 1 - 0.6 * Math.min(1, env * 12) : 1 - 0.65 * Math.min(1, env * 12), t = i / SR;
    const fade = own ? Math.min(1, (duration - t) * 5) : Math.min(1, t * 4, (duration - t) * 1.5);
    const y = Math.tanh(voice[i] * 1.3 + fx[i] * (own ? 0.6 * (1 - 0.55 * Math.min(1, env * 12)) : 0.6) + bed[i] * musicGain * duck * fade);
    pcm.writeInt16LE(Math.round(y * 32000), 44 + i * 2);
  }
  pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 2, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28);
  pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 2, 40);
  fs.writeFileSync(file, pcm);
}
