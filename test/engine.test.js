import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { normalize } from '../src/schema.js';
import { chunk } from './overlay-chunk.js';
import { mix, SR } from '../src/audio.js';

import { plotToScript } from '../src/plot.js';

const load = n => JSON.parse(fs.readFileSync(new URL(`../examples/${n}.json`, import.meta.url)));

test('example scripts are valid', () => { for (const n of ['octopus', 'teddy', 'brush']) assert.ok(normalize(load(n)).scenes.length > 3); });
test('unknown speaker is rejected', () => { const s = load('teddy'); s.scenes[0].speaker = 'nobody'; assert.throws(() => normalize(s), /unknown speaker/); });
test('bad values are repaired and collisions separated', () => {
  const s = load('octopus'); s.cast[0].color = 'orange'; s.scenes[5].actors[1].position = 'left'; s.scenes[2].props[0].position = 'left'; s.scenes[2].props[0].scale = 99;
  const n = normalize(s); assert.match(n.cast[0].color, /^#/); assert.notEqual(n.scenes[5].actors[0].position, n.scenes[5].actors[1].position);
  assert.notEqual(n.scenes[2].props[0].position, 'left'); assert.equal(n.scenes[2].props[0].scale, 2.5);
});
test('a written plot becomes scenes with the exact words', () => {
  const s = plotToScript(fs.readFileSync(new URL('../examples/plot.txt', import.meta.url), 'utf8'));
  assert.equal(s.title, 'The lost star'); assert.deepEqual(s.cast.map(c => [c.id, c.kind]), [['Barnaby', 'bear'], ['Pip', 'bunny']]);
  assert.equal(s.scenes[0].narration, 'One night, a little bear named Barnaby found a star in the grass.'); assert.deepEqual([s.scenes[0].environment, s.scenes[0].time], ['forest', 'night']);
  assert.ok(s.scenes.some(x => x.speaker === 'Pip')); assert.ok(s.scenes[0].props.some(p => p.kind === 'star'));
  const n = plotToScript('Scene 1: A cat sat by the sea.\nScene 2\nThe cat was happy.\nScene 3 - city at night\nThe cat went home.').scenes;
  assert.deepEqual(n.map(x => x.narration), ['A cat sat by the sea.', 'The cat was happy.', 'The cat went home.']); assert.deepEqual([n[0].environment, n[2].environment, n[2].time], ['ocean', 'city', 'night']);
  assert.throws(() => plotToScript('  '), /plot/); assert.equal(plotToScript('It was quiet.').cast[0].kind, 'bear');
});
test('songs: lyrics fit their scenes, notes land on pitch, and the band fills the video', async () => {
  const { parseLine, vocal, band } = await import('../src/sing.js'), s = normalize(load('brush')), B = 60 / s.song.bpm; assert.equal(s.scenes.reduce((a, x) => a + x.seconds, 0), 60); let at = 0, end = 0;
  for (const sc of s.scenes) { for (const l of sc.sing) { const t = at + l.beat * B, d = parseLine(l.sing).flatMap(w => w.notes).reduce((a, n) => a + n.beats * B, 0); assert.ok(t >= end - 1e-6, 'lines overlap'); end = t + d; assert.ok(end <= at + sc.seconds + 0.01, 'line runs past its scene'); } at += sc.seconds; }
  assert.throws(() => parseLine('Hello'), /Bad lyric/);
  const hum = Float32Array.from({ length: SR * 0.5 }, (_, i) => { const p = i / SR * 200 % 1; return 0.4 * Math.exp(-p * 6) * Math.sin(p * 30); }), song = { bpm: 120, lines: [{ beat: 1, sing: 'la/69:2' }] }, { samples: v } = vocal(song, 3, () => hum); // a 200 Hz hum sung as A4
  let best = 0, lag = 0; for (let L = 80; L < 300; L++) { let c = 0; for (let i = 0; i < 4800; i++) c += v[SR * 0.65 + i | 0] * v[(SR * 0.65 | 0) + i + L]; if (c > best) { best = c; lag = L; } } assert.ok(Math.abs(SR / lag - 440) < 9, `sang ${SR / lag} Hz`);
  assert.ok(band(song, 3).every(Number.isFinite));
});
test('captions keep every word in order', () => { const w = 'Wait, three? Why would anyone need three hearts?'.split(' ').map(w => ({ w })); assert.deepEqual(chunk(w).flat(), w); });
test('audio has the right length and does not clip', () => {
  const f = new URL('./tmp.wav', import.meta.url); mix({ file: f, duration: 3, mood: 'epic', clips: [{ start: 0.5, samples: new Float32Array(SR).fill(0.5) }], cues: [{ kind: 'boom', at: 1 }], musicGain: 1 });
  const b = fs.readFileSync(f); fs.rmSync(f); assert.equal(b.length, 44 + 3 * SR * 2); let max = 0; for (let i = 44; i < b.length; i += 2) max = Math.max(max, Math.abs(b.readInt16LE(i))); assert.ok(max > 1000 && max <= 32000);
});
test('director sends a valid request and parses the streamed script (mock API)', async () => {
  let body; const ex = normalize(load('teddy'));
  const srv = http.createServer((q, r) => { let d = ''; q.on('data', x => d += x).on('end', () => { body = JSON.parse(d); r.writeHead(200, { 'content-type': 'text/event-stream' }); const ev = o => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
    ev({ type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }); ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } });
    ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: JSON.stringify(ex) } }); ev({ type: 'content_block_stop', index: 0 }); ev({ type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 9 } }); ev({ type: 'message_stop' }); r.end(); }); });
  await new Promise(r => srv.listen(0, r)); process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${srv.address().port}`; process.env.ANTHROPIC_API_KEY = 'test';
  const { writeScript } = await import('../src/director.js'); const s = await writeScript({ topic: 'dreams', seconds: 30, model: 'claude-opus-5-6' });
  srv.close(); srv.closeAllConnections(); assert.deepEqual(s, ex); assert.equal(body.output_config.format.type, 'json_schema'); assert.match(body.messages[0].content, /dreams/);
});
