#!/usr/bin/env node
// Local web page for the engine. Every job runs the CLI in a child process, so page and command line behave the same.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as S from './schema.js';
import { plotToScript } from './plot.js';
import { serve } from './render.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'output'), port = Number(process.env.PORT) || 4180;
const ID = /^[\p{L}\p{N}][\p{L}\p{N}-]{0,63}$/u, GLB = /^[\w-]+\.glb$/i;
fs.mkdirSync(out, { recursive: true });
let job = null; // { kind, id, state: running|done|failed|cancelled, percent, left, message, child }

const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const freshId = title => { const base = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50) || 'short'; let id = base, n = 2; while (fs.existsSync(path.join(out, id))) id = `${base}-${n++}`; return id; };
const models = () => fs.readdirSync(path.join(root, 'assets', 'models')).filter(f => GLB.test(f));
const videos = () => fs.readdirSync(out, { withFileTypes: true }).filter(d => d.isDirectory() && ID.test(d.name) && fs.existsSync(path.join(out, d.name, 'script.json')))
  .map(d => { const dir = path.join(out, d.name), mp4 = path.join(dir, 'short.mp4'); let title = d.name; try { title = json(path.join(dir, 'script.json')).title; } catch {} return { id: d.name, title, time: fs.statSync(path.join(dir, 'script.json')).mtimeMs, video: fs.existsSync(mp4) }; }).sort((a, b) => b.time - a.time);

function run(kind, id, args) {
  if (job?.state === 'running') throw new Error('Another job is still running. Wait for it or cancel it.');
  const child = spawn(process.execPath, [path.join(root, 'src', 'cli.js'), ...args], { cwd: root, env: { ...process.env, SHORTS_STUDIO: '1' } });
  const j = job = { kind, id, state: 'running', percent: 0, left: null, message: '', child }; let err = '';
  child.stdout.on('data', d => { for (const line of String(d).split('\n')) { const m = /(\d+)%\s+about (\d+)s/.exec(line); if (m) { j.percent = +m[1]; j.left = +m[2]; } else if (line.trim()) j.message = line.trim(); } });
  child.stderr.on('data', d => { err += d; });
  child.on('error', e => { j.state = 'failed'; j.message = e.message; });
  child.on('close', code => { if (j.state !== 'running') return; j.state = code ? 'failed' : 'done'; if (code) j.message = err.slice(err.lastIndexOf('Error: ') + 1 ? err.lastIndexOf('Error: ') + 7 : 0).trim() || 'Something went wrong';
    if (code && /authentication|apiKey/i.test(j.message)) j.message = 'Writing scripts needs a Claude sign-in or API key. Set ANTHROPIC_API_KEY in the terminal, then start the studio again. The README has the steps.'; });
}
const num = (v, d, a, b) => { const n = Number(v ?? d); return String(Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d); };
const checkId = id => { if (typeof id !== 'string' || !ID.test(id)) throw new Error('Unknown video'); return id; };
function save(script, id) {
  let s; try { s = S.normalize(script); } catch (e) { throw new Error(e.name === 'ZodError' ? 'Please check: ' + e.issues.map(i => `${i.path.join(' ')} (${i.message})`).slice(0, 3).join(', ') : e.message); }
  for (const c of s.cast) if (c.model && !models().includes(c.model)) throw new Error(`3D model ${c.model} is not in assets/models`);
  id = id ? checkId(id) : freshId(s.title); const dir = path.join(out, id); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify(s, null, 2)); return { id, dir };
}

const api = {
  'GET options': () => ({ ...Object.fromEntries(['KINDS', 'ACCESSORIES', 'OUTFITS', 'PATTERNS', 'ENVIRONMENTS', 'TIMES', 'ACTIONS', 'EMOTIONS', 'POSITIONS', 'ENTRANCES', 'PROPS', 'PROP_POSITIONS', 'PROP_ANIMATIONS', 'CAMERA_MOVES', 'SHOTS', 'EFFECTS', 'SFX', 'TRANSITIONS', 'MOODS'].map(k => [k, S[k]])), VOICES: Object.keys(S.VOICES), models: models(), examples: fs.readdirSync(path.join(root, 'examples')).filter(f => f.endsWith('.json')).map(f => { const s = json(path.join(root, 'examples', f)); return { title: s.title, script: { ...s, cast: s.cast.map(c => ({ outfit: 'none', pattern: 'plain', ...c })) } }; }) }),
  'GET videos': videos,
  'GET status': () => job ? { ...job, child: undefined } : { state: 'idle' },
  'POST write': b => { const plot = String(b.plot ?? '').trim(); if (!plot) throw new Error('Write a plot or a topic first'); const id = freshId(plot.split(/\s+/).slice(0, 8).join(' ')), dir = path.join(out, id), file = path.join(dir, 'plot.txt'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, plot); run('write', id, ['--script-only', '--seconds', num(b.seconds, 35, 10, 180), ...(b.style ? [`--style=${String(b.style)}`] : []), `--out=${dir}`, ...(plot.split(/\s+/).length > 15 ? ['--plot', file] : ['--', plot.replace(/\s+/g, ' ')])]); return { id }; },
  'POST plot': b => ({ script: plotToScript(b.plot ?? '') }),
  'POST prepare': b => { const { id, dir } = save(b.script, b.id); run('prepare', id, ['--script', path.join(dir, 'script.json'), '--prepare-only', '--speed', num(b.speed, 1.12, 0.6, 1.6), '--music', num(b.music, 1, 0, 2), `--out=${dir}`]); return { id }; },
  'POST export': b => { const { id, dir } = save(b.script, b.id); run('export', id, ['--script', path.join(dir, 'script.json'), '--width', num(b.width, 1080, 360, 2160), '--fur', num(b.fur, 18, 0, 48), '--speed', num(b.speed, 1.12, 0.6, 1.6), '--music', num(b.music, 1, 0, 2), ...(b.bloom ? ['--bloom'] : []), `--out=${dir}`]); return { id }; },
  'POST cancel': () => { if (job?.state === 'running') { job.state = 'cancelled'; job.message = 'Cancelled'; job.child.kill(); } return {}; },
};

function handler(req, res, parts) {
  if (!parts.length) { res.writeHead(302, { Location: '/web/studio.html' }); res.end(); return true; }
  if (parts[0] !== 'api') return false;
  const reply = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  // Only this page may use the API: blocks other websites open in the same browser.
  const hosts = [`127.0.0.1:${port}`, `localhost:${port}`], origin = req.headers.origin;
  if (!hosts.includes(req.headers.host) || (origin && !hosts.some(h => origin === `http://${h}`))) { reply(403, { error: 'Not allowed' }); return true; }
  const chunks = []; let size = 0; const upload = req.method === 'PUT' && parts[1] === 'model', limit = upload ? 200e6 : 2e6;
  req.on('data', d => { size += d.length; if (size <= limit) chunks.push(d); });
  req.on('end', () => { try {
    if (size > limit) throw new Error('That file is too large');
    const body = Buffer.concat(chunks);
    if (upload) { const name = parts[2] ?? ''; if (!GLB.test(name)) throw new Error('Use a .glb file with a simple name: letters, numbers, - and _'); if (body.toString('latin1', 0, 4) !== 'glTF') throw new Error('That is not a valid .glb file'); if (models().includes(name)) throw new Error(`${name} already exists. Rename your file first.`); fs.writeFileSync(path.join(root, 'assets', 'models', name), body); return reply(200, { models: models() }); }
    const f = api[`${req.method} ${parts[1]}`]; if (!f) return reply(404, { error: 'Not found' });
    reply(200, f(body.length ? JSON.parse(body) : {}));
  } catch (e) { reply(400, { error: e.message }); } });
  return true;
}

try { await serve(root, null, null, port, handler); console.log(`Shorts Studio is running. Open http://127.0.0.1:${port}\nKeep this window open. Press Ctrl+C to stop.`); }
catch (e) { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. The studio may already be open at http://127.0.0.1:${port}, or set PORT to another number.` : e.message); process.exitCode = 1; }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { job?.child?.kill(); process.exit(); });
