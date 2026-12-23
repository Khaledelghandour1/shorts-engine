#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { normalize } from './schema.js';
import { plotToScript } from './plot.js';
import { mix, SR } from './audio.js';
import { render, serve, launch, openPage, defaultWorkers } from './render.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELP = `
Usage
  npm run studio                                            do everything in a web page
  npm run make -- "why cats always land on their feet"      write, voice, animate and export
  npm run make -- --script examples/octopus.json            render a script you wrote or edited
  npm run make -- --plot story.txt                          Claude directs your written plot
  npm run make -- --plot story.txt --as-written             your exact words, no Claude needed
  npm run make -- "topic" --script-only                     only write the script, so you can edit it
  npm run preview -- output/<name>                          play in the browser without exporting

Options
  --seconds 35       target length          --style "funny, for kids"   tone for the writer
  --width 1080       720 is much faster     --bloom                     glow effect, best with a GPU
  --fps 30           frames per second      --music 1                   music level, 0 turns it off
  --speed 1.12       speaking speed         --workers 4                 parallel browsers
  --fur 18               fur layers: 0 is smooth and fast, 30 is lushest
  --stills           one image per scene instead of a video
  --model ID         Claude model           --out DIR                   output folder`;

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: {
  script: { type: 'string' }, plot: { type: 'string' }, 'as-written': { type: 'boolean' }, seconds: { type: 'string', default: '35' }, style: { type: 'string' }, width: { type: 'string', default: '1080' }, fps: { type: 'string', default: '30' },
  bloom: { type: 'boolean' }, fur: { type: 'string', default: '18' }, music: { type: 'string', default: '1' }, speed: { type: 'string', default: '1.12' }, workers: { type: 'string' }, stills: { type: 'boolean' }, preview: { type: 'boolean' },
  'script-only': { type: 'boolean' }, 'prepare-only': { type: 'boolean' }, model: { type: 'string', default: process.env.CLAUDE_MODEL || 'claude-opus-5-6' }, out: { type: 'string' }, help: { type: 'boolean' } } });
const num = (k, a, b) => { const v = Number(o[k]); if (!(v >= a && v <= b)) throw new Error(`--${k} must be between ${a} and ${b}`); return v; };
const slug = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50) || 'short';

/** Songs: scene lengths are fixed in seconds, and every line starts on a beat counted from the start of its scene. */
async function singScript({ script, dir, fps, envelope, sayWord }) {
  const { vocal, band, reverb, clear } = await import('./sing.js'), song = { ...script.song, voice: script.song.voice ?? script.narrator_voice, lines: [] }, B = 60 / song.bpm, scenes = [], cues = []; let at = 0;
  for (const [i, sc] of script.scenes.entries()) {
    if (!(sc.seconds > 0)) throw new Error(`Scene ${i + 1}: a song needs "seconds" for every scene`);
    for (const l of sc.sing ?? []) song.lines.push({ ...l, beat: at / B + l.beat, scene: i }); for (const c of sc.cues ?? []) cues.push({ kind: c.sfx, at: at + c.at }); scenes.push({ ...sc, start: at, duration: sc.seconds, voiceAt: 0, words: [] }); at += sc.seconds;
  }
  const { createHash } = await import('node:crypto'), { MODEL } = await import('./voice.js'), words = path.join(dir, 'words'); fs.mkdirSync(words, { recursive: true }); // spoken words are kept, so changing the tune is quick
  const { samples, words: sung } = vocal(song, at, (w, v) => { const f = path.join(words, createHash('md5').update([MODEL, song.voice, w, v].join('|')).digest('hex') + '.f32'); if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(sayWord(root, w, song.voice, v).slice().buffer)); return new Float32Array(new Uint8Array(fs.readFileSync(f)).buffer); });
  const env = envelope(samples, fps), end = l => l.beat * B + sung.filter(w => w.line === l).reduce((t, w) => t + w.e - w.s, 0);
  for (const sc of scenes) { const mine = song.lines.filter(l => l.who === sc.speaker).map(l => [l.beat * B - 0.1, end(l) + 0.12]); sc.envelope = Array.from({ length: Math.round(sc.duration * fps) }, (_, f) => { const t = sc.start + f / fps; return mine.some(([a, b]) => t >= a && t <= b) ? env[Math.round(t * fps)] ?? 0 : 0; }); sc.words = sung.filter(w => w.s >= sc.start && w.s < sc.start + sc.duration).map(({ w, s, e }) => ({ w, s: s - sc.start, e: e - sc.start })); }
  return { scenes, cues, duration: at, clips: [{ start: 0, samples: reverb(clear(samples), 0.08).map(v => v * 1.25) }], bed: band(song, at).map(v => v * 0.45) };
}

async function main() {
  const topic = positionals.join(' ').trim();
  if (o.preview) { const dir = path.resolve(topic); if (!fs.existsSync(path.join(dir, 'timeline.json'))) throw new Error('Nothing to preview there. Give the output folder of a video you already made.'); const s = await serve(root, dir, null, 4173); return console.log(`Open ${s.url}?w=720 and click the video to play. Ctrl+C to stop.`); }
  if (o.help || (!topic && !o.script && !o.plot)) return console.log(HELP);
  const fps = num('fps', 12, 60), width = 2 * Math.round(num('width', 180, 2160) / 2), fur = num('fur', 0, 48), speed = num('speed', 0.6, 1.6), musicGain = num('music', 0, 2), seconds = num('seconds', 10, 180);
  const workers = o.workers ? num('workers', 1, 16) : defaultWorkers();

  let script;
  if (o.script) script = normalize(JSON.parse(fs.readFileSync(o.script, 'utf8')));
  else if (o.plot && o['as-written']) script = plotToScript(fs.readFileSync(o.plot, 'utf8'));
  else { console.log('Writing the script with Claude...'); const { writeScript } = await import('./director.js'); script = await writeScript({ topic, plot: o.plot && fs.readFileSync(o.plot, 'utf8').trim(), seconds, style: o.style, model: o.model }); }
  const dir = path.resolve(o.out ?? path.join(root, 'output', slug(script.title))); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify(script, null, 2));
  console.log(`"${script.title}" - ${script.scenes.length} scenes`);
  if (o['script-only']) return console.log(`Script: ${path.join(dir, 'script.json')}\nEdit it, then run: npm run make -- --script "${path.join(dir, 'script.json')}"`);

  console.log('Recording voices...');
  const { speak, envelope, sayWord } = await import('./voice.js');
  const clips = [], cues = []; let at = 0, bed;
  const job = { fps, captionColor: '#ffe14d', cast: script.cast, captions: script.captions, scenes: [] };
  if (script.song) {
    const r = await singScript({ script, dir, fps, envelope, sayWord }); clips.push(...r.clips); cues.push(...r.cues); bed = musicGain > 0 ? r.bed.map(v => v * musicGain) : r.bed.fill(0); job.scenes = r.scenes; at = r.duration;
  } else for (const [i, sc] of script.scenes.entries()) {
    const voice = sc.speaker === 'narrator' ? script.narrator_voice : script.cast.find(c => c.id === sc.speaker).voice, v = speak(root, sc.narration, voice, speed), last = i === script.scenes.length - 1;
    const voiceAt = i ? 0.12 : 0.05, duration = Math.ceil((voiceAt + Math.max(v.duration, 1.2) + (last ? 0.5 : 0.1)) * fps) / fps;
    clips.push({ start: at + voiceAt, samples: v.samples }); cues.push({ kind: sc.sfx, at: at + 0.1 }); if (i && sc.transition !== 'cut') cues.push({ kind: 'whoosh', at: at - 0.15 });
    job.scenes.push({ ...sc, start: at, duration, voiceAt, words: v.words.map(w => ({ w: w.w, s: w.s + voiceAt, e: w.e + voiceAt })), envelope: envelope(v.samples, fps) }); at += duration;
  }
  job.duration = at; mix({ file: path.join(dir, 'audio.wav'), duration: at, mood: script.mood, clips, cues, musicGain, bed });
  fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify(job));
  fs.writeFileSync(path.join(dir, 'youtube.txt'), `${script.title}\n\n${script.description}\n\n${script.hashtags.map(h => '#' + h.replace(/^#+/, '')).join(' ')}\n`);

  if (o['prepare-only']) return console.log('Preview ready');

  if (o.stills) {
    const s = await serve(root, dir), b = await launch();
    try { const p = await openPage(b, s.url, `fur=${fur}&w=${width}&bloom=${o.bloom ? 1 : 0}`); for (const [i, sc] of job.scenes.entries()) { const d = await p.evaluate(t => window.still(t), sc.start + sc.duration * 0.55); fs.writeFileSync(path.join(dir, `scene-${String(i + 1).padStart(2, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64')); } if (p.errors.length) throw new Error(p.errors[0]); } finally { await b.close(); s.close(); }
    return console.log(`Stills are in ${dir}`);
  }
  console.log(`Rendering ${at.toFixed(1)}s at ${width}x${Math.round(width * 16 / 9)}, ${fps} fps, ${workers} workers`);
  const file = path.join(dir, 'short.mp4'), t0 = Date.now(); let shown = -1;
  await render({ root, jobDir: dir, job, out: file, width, fur, bloom: o.bloom, workers, onProgress: (d, n) => { const p = Math.floor(d / n * 100); if (p !== shown && (process.stdout.isTTY || process.env.SHORTS_STUDIO || p % 10 === 0)) { shown = p; const left = Math.round((Date.now() - t0) / d * (n - d) / 1000), line = `  ${p}%  about ${left}s left   `; process.stdout.isTTY ? process.stdout.write('\r' + line) : console.log(line); } } });
  console.log(`\nDone in ${Math.round((Date.now() - t0) / 1000)}s\nVideo:    ${file}\nMetadata: ${path.join(dir, 'youtube.txt')}`);
  if (at > 180) console.log('Note: this is over 3 minutes, so YouTube will not treat it as a Short.');
}
main().catch(e => { if (e.name === 'ZodError') console.error('The script file does not match the schema:\n' + e.issues.map(i => `  ${i.path.join('.')}: ${i.message}`).join('\n')); else console.error('Error: ' + e.message + (/authentication|apiKey/i.test(e.message) ? '\nSet ANTHROPIC_API_KEY, or use --script with a script file.' : '')); process.exitCode = 1; });
