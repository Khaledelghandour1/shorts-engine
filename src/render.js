import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import ffmpegStatic from 'ffmpeg-static';

export const FFMPEG = process.env.FFMPEG_PATH || (ffmpegStatic && fs.existsSync(ffmpegStatic) ? ffmpegStatic : 'ffmpeg');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8' };

/** Local-only server for the 3D page. Frames are POSTed back to onFrame. */
export async function serve(root, jobDir, onFrame, port = 0, handler) {
  const bases = { ...(jobDir && { job: jobDir }), output: path.join(root, 'output'), node_modules: path.join(root, 'node_modules'), assets: path.join(root, 'assets'), web: path.join(root, 'web') };
  const server = http.createServer((req, res) => {
    let parts; try { parts = decodeURIComponent(new URL(req.url, 'http://x').pathname).split('/').filter(Boolean); } catch { res.statusCode = 400; return res.end(); }
    if (req.method === 'POST' && parts[0] === 'frame' && onFrame) {
      const c = []; req.on('data', d => c.push(d)).on('end', async () => { await onFrame(+parts[1], Buffer.concat(c)); res.end('ok'); }); return;
    }
    if (handler?.(req, res, parts)) return;
    const base = bases[parts[0]], file = base && path.join(base, ...parts.slice(1));
    if (!file || !(file + path.sep).startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.statusCode = 404; return res.end(); }
    const size = fs.statSync(file).size, range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? '');
    res.setHeader('Cache-Control', 'no-cache'); res.setHeader('Content-Type', MIME[path.extname(file)] ?? 'application/octet-stream'); res.setHeader('Accept-Ranges', 'bytes');
    if (range) { const a = +range[1], b = range[2] ? +range[2] : size - 1; res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${size}`, 'Content-Length': b - a + 1 }); return fs.createReadStream(file, { start: a, end: b }).pipe(res); }
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r, no) => { server.once('error', no); server.listen(port, '127.0.0.1', r); });
  return { url: `http://127.0.0.1:${server.address().port}/web/index.html`, close: () => { server.close(); server.closeAllConnections(); } };
}

export async function launch() {
  const args = ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'];
  const tries = [process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }, { channel: 'chromium' }, {}, { channel: 'chrome' }, { channel: 'msedge' }].filter(Boolean);
  let last; for (const o of tries) try { return await chromium.launch({ ...o, args }); } catch (e) { last = e; }
  throw new Error(`No browser found. Run: npm run setup\n${last.message.split('\n')[0]}`);
}
export async function openPage(browser, url, query) {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
  await page.goto(`${url}?export=1&${query}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 90000 }).catch(() => { throw new Error('3D page failed to start: ' + (errors[0] ?? 'timeout')); });
  page.errors = errors; return page;
}

/** Render every frame with several browser tabs in parallel and pipe them, in order, into ffmpeg. */
export async function render({ root, jobDir, job, out, width, fur, bloom, workers, onProgress }) {
  const total = Math.round(job.duration * job.fps), pending = new Map(); let next = 0, done = 0, failure;
  const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', job.fps, '-c:v', 'mjpeg', '-i', '-', '-i', path.join(jobDir, 'audio.wav'),
    '-map', '0:v', '-map', '1:a', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,alimiter=limit=0.7:level=0', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-t', job.duration, '-movflags', '+faststart', out].map(String), { stdio: ['pipe', 'inherit', 'pipe'] });
  let err = ''; ff.stderr.on('data', d => err += d); ff.stdin.on('error', () => {});
  const closed = new Promise((res, rej) => { ff.on('error', e => { failure = e; rej(e); }); ff.on('close', c => { if (c) { failure = new Error('ffmpeg failed: ' + err); rej(failure); } else res(); }); }); closed.catch(() => {});
  const flush = async () => { while (pending.has(next)) { const b = pending.get(next); pending.delete(next++); if (!ff.stdin.write(b)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), closed.catch(() => {})]); } };
  let chain = Promise.resolve();
  const srv = await serve(root, jobDir, (n, b) => { pending.set(n, b); onProgress?.(++done, total); return chain = chain.then(flush); });
  // One browser per worker: tabs of the same browser would queue for a single GPU process.
  const browsers = [];
  try {
    // Workers take runs of frames, so memory stays bounded and scenes are rarely rebuilt.
    const RUN = 45; let cursor = 0;
    await Promise.all(Array.from({ length: workers }, async () => {
      const browser = await launch(); browsers.push(browser);
      const page = await openPage(browser, srv.url, `fur=${fur}&w=${width}&bloom=${bloom ? 1 : 0}`);
      while (cursor < total) { if (failure) throw failure; const a = cursor; cursor += RUN;
        const ok = await page.evaluate(async ([a, b]) => { for (let n = a; n < b; n++) if (!await window.frame(n)) return false; return true; }, [a, Math.min(total, a + RUN)]);
        if (!ok || page.errors.length) throw new Error('Rendering failed: ' + (page.errors[0] ?? 'frame rejected')); }
    }));
    await chain; ff.stdin.end(); await closed;
  } catch (e) { ff.kill(); throw e; } finally { await Promise.all(browsers.map(b => b.close())); srv.close(); }
}
export const defaultWorkers = () => Math.max(1, Math.min(4, os.cpus().length));
