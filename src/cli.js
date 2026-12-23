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
  const { speak, envelope } = await import('./voice.js');
  const clips = [], cues = []; let at = 0;
  const job = { fps, captionColor: '#ffe14d', cast: script.cast, scenes: [] };
  for (const [i, sc] of script.scenes.entries()) {
    const voice = sc.speaker === 'narrator' ? script.narrator_voice : script.cast.find(c => c.id === sc.speaker).voice, v = speak(root, sc.narration, voice, speed), last = i === script.scenes.length - 1;
    const voiceAt = i ? 0.12 : 0.05, duration = Math.ceil((voiceAt + Math.max(v.duration, 1.2) + (last ? 0.5 : 0.1)) * fps) / fps;
    clips.push({ start: at + voiceAt, samples: v.samples }); cues.push({ kind: sc.sfx, at: at + 0.1 }); if (i && sc.transition !== 'cut') cues.push({ kind: 'whoosh', at: at - 0.15 });
    job.scenes.push({ ...sc, start: at, duration, voiceAt, words: v.words.map(w => ({ w: w.w, s: w.s + voiceAt, e: w.e + voiceAt })), envelope: envelope(v.samples, fps) }); at += duration;
  }
  job.duration = at; mix({ file: path.join(dir, 'audio.wav'), duration: at, mood: script.mood, clips, cues, musicGain });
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
