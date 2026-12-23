// Turns the speaking voice into a singing one: each word is spoken once, then re-pitched and stretched
// onto its notes (TD-PSOLA), which keeps the voice's own timbre. Also plays the nursery-rhyme band.
import { SR, rng } from './audio.js';

const TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SAY = { a: 'uh', the: 'thuh' }; // unstressed forms

/** "Good/60:.5 morning/64:.5,64:.5" -> [{ word, notes: [{ midi, beats }] }] */
export const parseLine = s => s.trim().split(/\s+/).map(tok => { const i = tok.lastIndexOf('/'), notes = tok.slice(i + 1).split(',').map(n => { const [m, b] = n.split(':').map(Number); return { midi: m, beats: b }; }); if (i < 1 || notes.some(n => !(n.midi > 30 && n.midi < 100 && n.beats > 0))) throw new Error(`Bad lyric "${tok}". Write word/note:beats, for example Good/60:.5`); return { word: tok.slice(0, i), notes }; });

function pitchTrack(x) { // one value per 5 ms: 0 where there is no clear pitch
  const hop = SR * 0.005, W = Math.round(SR * 0.02), lo = Math.floor(SR / 420), hi = Math.ceil(SR / 120), out = []; let peak = 0; for (const v of x) peak = Math.max(peak, Math.abs(v));
  for (let c = 0; c < x.length; c += hop) {
    const s = Math.max(0, Math.round(c - W / 2)); let e0 = 0, bestR = 0, bestL = 0; for (let i = 0; i < W; i += 3) e0 += (x[s + i] ?? 0) ** 2;
    if (Math.sqrt(e0 / (W / 3)) > peak * 0.035) for (let L = lo; L <= hi; L += 2) { let r = 0, e1 = 0; for (let i = 0; i < W; i += 3) { const b = x[s + i + L] ?? 0; r += (x[s + i] ?? 0) * b; e1 += b * b; } r /= Math.sqrt(e0 * e1) + 1e-9; if (r > bestR + 0.03) { bestR = r; bestL = L; } }
    out.push(bestR > 0.6 ? SR / bestL : 0);
  }
  const voiced = out.filter(Boolean).sort((a, b) => a - b), med = voiced[voiced.length >> 1] ?? 200; // fold octave slips
  return out.map((f, i) => { if (!f || (!out[i - 1] && !out[i + 1])) return 0; while (f > med * 1.6) f /= 2; while (f < med / 1.6) f *= 2; return f; });
}

function marks(x, f0) {
  const at = t => f0[clamp(Math.floor(t / (SR * 0.005)), 0, f0.length - 1)], out = []; let t = 0;
  while (t < x.length) {
    const f = at(t); if (!f) { out.push({ t: Math.round(t), p: SR * 0.005, v: false }); t += SR * 0.005; continue; }
    const p = SR / f, r = out.at(-1)?.v ? p * 0.22 : p * 0.5; let best = Math.round(t), bv = -Infinity;
    for (let i = Math.max(0, Math.round(t - r)); i < Math.min(x.length, t + r); i++) if (x[i] > bv) { bv = x[i]; best = i; }
    if (out.length && best <= out.at(-1).t) best = Math.round(out.at(-1).t + p);
    out.push({ t: best, p, v: true }); t = best + p;
  }
  return out;
}

/** Sing one word. Returns samples and `lead`: seconds of opening consonant that belong before the beat. */
function singWord(x, durs, midis, seed) {
  const f0 = pitchTrack(x), M = marks(x, f0), r = rng(seed), k = SR * 0.005; let va = f0.findIndex(Boolean), vb = f0.findLastIndex(Boolean);
  if (va < 0) { va = 0; vb = f0.length - 1; } va *= k; vb = Math.min(x.length, (vb + 1) * k);
  const lead = Math.min(va, SR * 0.13), tail = Math.min(x.length - vb, SR * 0.14), n = durs.length, cuts = [va];
  const energy = c => { let e = 0; for (let i = Math.round(c - SR * 0.012); i < c + SR * 0.012; i += 4) e += (x[i] ?? 0) ** 2; return e; };
  for (let i = 1; i < n; i++) { const mid = va + (vb - va) * i / n, span = (vb - va) / n * 0.3; let b = mid, be = Infinity; for (let c = mid - span; c <= mid + span; c += SR * 0.004) { const e = energy(c) * (1 + Math.abs(c - mid) / span * 0.5); if (e < be) { be = e; b = c; } } cuts.push(b); } cuts.push(vb);
  // time map: consonants keep their natural length, vowels take up the rest of the note
  const map = [[0, va - lead], [lead, va]]; let o = lead;
  for (let i = 0; i < n; i++) { const s = cuts[i + 1] - cuts[i], d = durs[i] * SR - (i === n - 1 ? Math.min(tail * 0.8, durs[i] * SR * 0.35) : 0), e = Math.min(SR * 0.055, s * 0.3, d * 0.25); map.push([o + e, cuts[i] + e], [o + d - e, cuts[i + 1] - e], [o + d, cuts[i + 1]]); o += d; }
  map.push([o + tail, vb + tail]);
  const len = Math.ceil(o + tail), y = new Float32Array(len + 2000); let seg = 0, mi = 0, t = 0;
  const starts = durs.reduce((a, d) => [...a, a.at(-1) + d], [0]);
  while (t < len) {
    while (seg < map.length - 2 && t >= map[seg + 1][0]) seg++;
    const [[a, A], [b, B]] = [map[seg], map[seg + 1]], src = A + (B - A) * clamp((t - a) / Math.max(1, b - a), 0, 1);
    while (mi < M.length - 1 && Math.abs(M[mi + 1].t - src) <= Math.abs(M[mi].t - src)) mi++; while (mi > 0 && Math.abs(M[mi - 1].t - src) < Math.abs(M[mi].t - src)) mi--;
    const q = M[mi]; let step, gain = 1, c = q.t;
    if (q.v) {
      const s = (t - lead) / SR, i = clamp(starts.findLastIndex(z => s >= z), 0, n - 1), u = s - starts[i], glide = Math.min(1, Math.max(0, u) / 0.05), from = i ? midis[i - 1] : midis[0] - 0.8;
      const vib = u > 0.28 ? Math.sin(TAU * 5.4 * u) * 0.22 * Math.min(1, (u - 0.28) * 4) : 0; step = SR / hz(from + (midis[i] - from) * glide + vib); gain = Math.min(1.15, step / q.p + 0.12);
    } else { step = SR * 0.005; c = clamp(src + (r() - 0.5) * SR * 0.004, 0, x.length - 1); }
    const P = q.p; for (let j = -Math.floor(P); j < P; j++) { const d = Math.round(t) + j, z = Math.round(c) + j; if (d >= 0 && d < y.length && z >= 0 && z < x.length) y[d] += x[z] * gain * (0.5 + 0.5 * Math.cos(Math.PI * j / P)); }
    t += step;
  }
  const f = SR * 0.012; for (let i = 0; i < f; i++) { y[i] *= i / f; } for (let i = 0; i < f; i++) if (len - i > 0) y[len - i] *= i / f; for (let i = len; i < y.length; i++) y[i] = 0;
  return { y, lead: lead / SR };
}

function normalise(x, target) { let e = 0, c = 0; for (const v of x) if (Math.abs(v) > 0.01) { e += v * v; c++; } const g = target / Math.sqrt(e / Math.max(1, c) + 1e-9); return x.map(v => v * g); }

/** song: { bpm, transpose, lines: [{ beat, sing }] }. say(word, speed) returns samples at SR. */
export function vocal(song, duration, say) {
  const out = new Float32Array(Math.ceil(duration * SR)), B = 60 / song.bpm, words = [], cache = {}; let seed = 1;
  for (const line of song.lines) { let t = line.beat * B;
    for (const { word, notes } of parseLine(line.sing)) {
      const plain = word.toLowerCase().replace(/-/g, ' ').replace(/[^\p{L}' ]/gu, '').trim(), durs = notes.map(n => n.beats * B), total = durs.reduce((a, b) => a + b, 0), speed = total / notes.length < 0.3 ? 1.2 : 0.95;
      const clip = cache[plain + speed] ??= normalise(say(SAY[plain] ?? plain, speed), 0.13);
      const { y, lead } = singWord(clip, durs, notes.map(n => n.midi + (song.transpose ?? 0)), seed++), at = Math.round((t - lead) * SR);
      for (let i = 0; i < y.length; i++) if (at + i >= 0 && at + i < out.length) out[at + i] += y[i]; words.push({ w: word, s: t, e: t + total, line }); t += total;
    } }
  return { samples: out, words };
}

/** A small room around the voice. */
export function reverb(x, wet = 0.16) {
  const y = Float32Array.from(x); for (const [d, g] of [[0.0297, 0.74], [0.0371, 0.72], [0.0411, 0.7], [0.0437, 0.68]]) { const n = Math.round(d * SR), b = new Float32Array(n); let lp = 0; for (let i = 0; i < x.length; i++) { const v = b[i % n]; lp += 0.45 * (v - lp); b[i % n] = x[i] + lp * g; y[i] += v * wet * 0.35; } }
  return y;
}

const CHORD = { I: [0, 4, 7], ii: [2, 5, 9], IV: [5, 9, 12], V: [7, 11, 14], vi: [9, 12, 16] };
/** Ukulele, xylophone, bells, bass and light percussion, following the song's own chords and melody. */
export function band(song, duration) {
  const out = new Float32Array(Math.ceil(duration * SR)), B = 60 / song.bpm, key = 60 + (song.transpose ?? 0), beats = Math.round(duration / B), r = rng(11);
  const add = (t, len, f) => { const s = Math.round(t * SR), n = Math.round(len * SR); for (let i = 0; i < n && s + i < out.length; i++) if (s + i >= 0) out[s + i] += f(i / SR); };
  const pluck = (t, m, g) => { const n = Math.round(SR / hz(m)), b = Float32Array.from({ length: n }, () => r() * 2 - 1); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) b[i] = (b[i] + b[(i + 1) % n]) / 2; const s = Math.round(t * SR), L = SR * 0.7; for (let i = 0; i < L; i++) { const j = i % n, v = b[j]; b[j] = (v + b[(j + 1) % n]) * 0.4965; if (s + i < out.length && s + i >= 0) out[s + i] += v * g * Math.min(1, (L - i) / 2000); } };
  const xylo = (t, m, g) => add(t, 0.5, x => g * Math.exp(-x * 11) * (Math.sin(TAU * hz(m) * x) + 0.35 * Math.exp(-x * 25) * Math.sin(TAU * hz(m) * 3.9 * x)));
  const bell = (t, m, g) => add(t, 1.4, x => g * Math.exp(-x * 3.6) * (Math.sin(TAU * hz(m) * x) + 0.4 * Math.sin(TAU * hz(m) * 2.76 * x) * Math.exp(-x * 5)));
  const weight = Array.from({ length: beats >> 1 }, () => new Float32Array(12)); // pick each two-beat chord from the notes sung over it
  for (const l of song.lines) { let b = l.beat; for (const n of parseLine(l.sing).flatMap(w => w.notes)) { for (let q = 0; q < n.beats; q += 0.25) { const x = b + q, slot = weight[x >> 1]; if (slot) slot[(n.midi - 60 + 120) % 12] += x % 2 < 0.5 ? 2 : 1; } b += n.beats; } }
  const chordAt = Array.from({ length: beats }, (_, b) => { const w = weight[b >> 1]; if (!w || !w.some(Boolean)) return b % 4 < 2 ? 'I' : 'V'; return ['I', 'V', 'IV', 'vi'].map((c, i) => [CHORD[c].reduce((t, n) => t + w[n % 12], 0) - i * 0.3, c]).sort((x, y) => y[0] - x[0])[0][1]; }), busy = new Set();
  for (const l of song.lines) { let b = l.beat; const tune = parseLine(l.sing).flatMap(w => w.notes); for (const n of tune) { xylo(b * B, n.midi + key - 60 + 12, 0.045); busy.add(Math.floor(b)); b += n.beats; } l.end = b; }
  song.lines.forEach((l, i) => { const next = song.lines[i + 1]?.beat ?? beats, gap = Math.floor(next) - Math.ceil(l.end); // the xylophone answers in the gaps
    if (gap >= 1) { const c = CHORD[chordAt[Math.ceil(l.end)] ?? 'I']; for (let k = 0; k < Math.min(gap, 4) * 2; k++) if (Math.ceil(l.end) + k / 2 < beats - 1) xylo((Math.ceil(l.end) + k / 2) * B, key + 12 + c[[0, 1, 2, 1, 2, 1, 2, 0][k]] + (k === 6 ? 12 : 0), 0.075); } delete l.end; });
  for (let b = 0; b < beats; b++) { const t = b * B, c = CHORD[chordAt[b] ?? 'I'], last = b >= beats - 2; if (last) { if (b === beats - 2) { [0, 4, 7, 12, 16].forEach((n, i) => { pluck(t + i * 0.03, key + n, 0.16); bell(t + i * 0.06, key + 12 + n, 0.05); }); } continue; }
    [c[0], c[1], c[2], c[0] + 12].forEach((n, i) => { pluck(t + i * 0.012, key + n, b % 2 ? 0.075 : 0.1); pluck(t + B / 2 + (3 - i) * 0.01, key + n, 0.055); });
    if (b % 2 === 0) { const f = hz(key - 24 + c[0]); add(t, B * 1.6, x => 0.15 * Math.min(1, x * 90) * Math.exp(-x * 3.2) * (Math.sin(TAU * f * x) + 0.35 * Math.sin(TAU * 2 * f * x))); add(t, 0.22, x => 0.2 * Math.exp(-x * 18) * Math.sin(TAU * (52 * x + 3 * (1 - Math.exp(-x * 35))))); }
    else add(t, 0.12, x => 0.07 * Math.exp(-x * 38) * (r() * 2 - 1));
    for (const h of [0, 0.5]) { let p = 0; add(t + h * B, 0.05, x => { const v = r() * 2 - 1, y = v - p; p = v; return (h ? 0.028 : 0.016) * Math.exp(-x * 60) * y; }); }
    if (b % 8 === 0) bell(t, key + 24 + c[0], 0.03); }
  return out;
}
/** Lifts consonants (2 kHz and up) and evens out loudness, so lyrics stay clear over the band. */
export function clear(x) {
  const k = 1 - Math.exp(-TAU * 2200 / SR), y = new Float32Array(x.length); let lp = 0, lp2 = 0, env = 0;
  for (let i = 0; i < x.length; i++) { lp += k * (x[i] - lp); lp2 += k * (lp - lp2); const v = x[i] + (x[i] - lp2) * 0.9, a = Math.abs(v); env += (a > env ? 0.004 : 0.0002) * (a - env); y[i] = v * Math.min(2.2, (0.12 / Math.max(0.03, env)) ** 0.45); }
  return y;
}
