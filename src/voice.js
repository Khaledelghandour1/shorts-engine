// Offline neural text-to-speech (Kokoro, Apache-2.0) + timing for captions and lip-sync.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { VOICES } from './schema.js';
import { resample, SR } from './audio.js';

export const MODEL = 'kokoro-multi-lang-v1_0';
let tts;
function load(root) {
  if (tts) return tts;
  const d = path.join(root, 'models', MODEL);
  if (!fs.existsSync(path.join(d, 'model.onnx'))) throw new Error('Voice model missing. Run: npm run setup');
  const sherpa = createRequire(import.meta.url)('sherpa-onnx-node');
  return tts = new sherpa.OfflineTts({
    model: { kokoro: { model: `${d}/model.onnx`, voices: `${d}/voices.bin`, tokens: `${d}/tokens.txt`, dataDir: `${d}/espeak-ng-data`, lexicon: `${d}/lexicon-us-en.txt`, lang: 'en-us' }, numThreads: 4, provider: 'cpu' },
    maxNumSentences: 1,
  });
}

function trim(x) {
  // judged on 10 ms averages, low enough to keep a soft closing "th", "f" or "s"
  const n = 240, e = i => { let s = 0; for (let k = i; k < i + n && k < x.length; k++) s += x[k] * x[k]; return Math.sqrt(s / n); }; let a = 0, b = x.length - n;
  while (a < b && e(a) < 0.0022) a += 60;
  while (b > a && e(b) < 0.0022) b -= 60;
  return x.slice(Math.max(0, a - 240), Math.min(x.length, b + n + 720));
}
// Rough spoken length of a word: vowel groups dominate, punctuation adds a pause.
const weight = w => 1 + 1.6 * (w.toLowerCase().match(/[aeiouy]+/g)?.length ?? 1) + 0.12 * w.length + (/[,;:\u2014-]$/.test(w) ? 1.6 : 0);

export function speak(root, text, voice, speed) {
  const engine = load(root), words = [], parts = [];
  let t = 0;
  // Speak phrase by phrase, so estimated word timing can never drift far.
  for (const phrase of text.match(/[^.!?]+(?:[.!?]+(?=\s|$)|[.!?]+(?=\S)[^.!?]*)*/g) ?? [text]) {
    if (!/[\p{L}\p{N}]/u.test(phrase)) continue;
    const raw = engine.generate({ text: phrase.trim(), sid: VOICES[voice], speed });
    const s = resample(trim(raw.samples), raw.sampleRate), len = s.length / SR;
    const ws = phrase.trim().split(/\s+/), total = ws.reduce((a, w) => a + weight(w), 0);
    let p = t;
    for (const w of ws) { const d = len * weight(w) / total; words.push({ w, s: p, e: p + d }); p += d; }
    parts.push(s); t += len + 0.12; parts.push(new Float32Array(Math.round(0.12 * SR)));
  }
  const samples = new Float32Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0; for (const p of parts) { samples.set(p, o); o += p.length; }
  return { samples, words, duration: samples.length / SR };
}

/** A word or phrase without captions, for singing. */
export function sayWord(root, text, voice, speed = 0.95) { const e = load(root), r = e.generate({ text: /[.!?]$/.test(text) ? text : text + '.', sid: VOICES[voice], speed }); return resample(trim(r.samples), r.sampleRate); }

export function envelope(samples, fps) {
  const n = Math.ceil(samples.length / SR * fps), h = SR / fps, out = [];
  for (let f = 0; f < n; f++) { let e = 0, c = 0; for (let i = Math.floor(f * h); i < (f + 1) * h && i < samples.length; i++, c++) e += samples[i] ** 2; out.push(Math.sqrt(e / Math.max(1, c))); }
  const max = Math.max(...out, 1e-4);
  return out.map(v => +Math.min(1, v / max * 1.5).toFixed(3));
}
