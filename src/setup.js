// Downloads the voice model (about 350 MB) and a browser for rendering.
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { MODEL } from './voice.js';
import { launch } from './render.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), models = path.join(root, 'models');
if (!fs.existsSync(path.join(models, MODEL, 'model.onnx'))) {
  console.log('Downloading the voice model...'); fs.mkdirSync(models, { recursive: true });
  const f = path.join(models, 'voice.tar.bz2'), r = await fetch(`https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${MODEL}.tar.bz2`);
  if (!r.ok) throw new Error(`Download failed: HTTP ${r.status}`);
  await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(f));
  const t = spawnSync('tar', ['xjf', 'voice.tar.bz2'], { cwd: models, stdio: 'inherit' }); if (t.error || t.status) throw new Error('Could not unpack the voice model (needs tar with bzip2 support)');
  fs.rmSync(f);
}
try { await (await launch()).close(); } catch { console.log('Installing Chromium...'); const cli = path.join(path.dirname(createRequire(import.meta.url).resolve('playwright-core/package.json')), 'cli.js'); if (spawnSync(process.execPath, [cli, 'install', 'chromium'], { stdio: 'inherit' }).status) throw new Error('Chromium install failed'); }
console.log('Ready. Try: npm run make -- --script examples/octopus.json --width 720');
