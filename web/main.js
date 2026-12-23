import { THREE, TAU, clamp, ease } from './kit.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Stage, loadModels } from './stage.js';
import { FUR } from './fur.js';
import { drawOverlay } from './overlay.js';

const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 720), H = Math.round(W * 16 / 9), bloom = q.get('bloom') === '1';
FUR.shells = +(q.get('fur') ?? 18);
const base = q.get('job') ?? '/job', job = await (await fetch(base + '/timeline.json')).json();
await document.fonts.load('900 90px Montserrat');
const out = document.getElementById('out'); out.width = W; out.height = H; const g = out.getContext('2d');
const R = new THREE.WebGLRenderer({ antialias: !bloom, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setSize(W, H, false); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 0.82;
const envMap = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const models = await loadModels(job.cast);
let stage, cur = -1, composer, last;
const SOFT = 0.45, render = () => bloom ? composer.render() : R.render(stage.scene, stage.camera);
function show(i) {
  stage?.dispose(); stage = new Stage(job, i, models); stage.scene.environment = envMap; stage.scene.environmentIntensity = 0.3; cur = i;
  if (bloom) { composer?.dispose(); composer = new EffectComposer(R); composer.setSize(W, H); composer.addPass(new RenderPass(stage.scene, stage.camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.28, 0.5, 0.9)); composer.addPass(new OutputPass()); }
}
// closing burst of light and stars
function finish(g, sc, t) {
  if (sc.outro !== 'sparkle') return; const u = clamp((t - (sc.duration - 0.75)) / 0.75); if (u <= 0) return; g.save();
  for (let i = 0; i < 46; i++) { const a = i * 2.4, d = (0.08 + (i * 37 % 100) / 100 * 0.75) * (0.4 + u * 0.8) * H * 0.6, s = Math.max(0, Math.sin(clamp(u * 1.6 - (i % 7) * 0.08) * Math.PI)) * W * (0.03 + (i % 5) * 0.012); g.save(); g.translate(W / 2 + Math.cos(a) * d * 0.62, H / 2 + Math.sin(a) * d); g.rotate(u + i); g.fillStyle = ['#ffffff', '#fff3a8', '#ffd1ea', '#c9ecff'][i % 4]; g.beginPath(); for (let k = 0; k < 8; k++) { const b = k / 8 * TAU, q = k % 2 ? s * 0.16 : s; g.lineTo(Math.cos(b) * q, Math.sin(b) * q); } g.fill(); g.restore(); }
  const f = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.75); f.addColorStop(0, `rgba(255,255,255,${ease(u) * 0.25})`); f.addColorStop(1, `rgba(255,244,205,${ease(u) * 0.85})`); g.fillStyle = f; g.fillRect(0, 0, W, H); g.restore();
}

function draw(time) {
  let i = job.scenes.findLastIndex(s => time >= s.start - 1e-6); i = Math.max(0, i); const sc = job.scenes[i], t = time - sc.start;
  if (i !== cur) {
    const old = job.scenes[i - 1]; last = null; if (sc.transition === 'dissolve' && old && t < SOFT) { show(i - 1); stage.update(old.duration, 0); render(); last = document.createElement('canvas'); last.width = W; last.height = H; last.getContext('2d').drawImage(R.domElement, 0, 0, W, H); finish(last.getContext('2d'), old, old.duration); }
    show(i);
  }
  const v = t - sc.voiceAt, env = sc.envelope[Math.floor(v * job.fps)] ?? 0;
  stage.update(t, v >= 0 ? env : 0);
  if (sc.transition === 'zoom' && t < 0.3) { stage.camera.zoom = 1 + (1 - ease(t / 0.3)) * 0.9; stage.camera.updateProjectionMatrix(); } else if (stage.camera.zoom !== 1) { stage.camera.zoom = 1; stage.camera.updateProjectionMatrix(); }
  render(); g.drawImage(R.domElement, 0, 0, W, H); finish(g, sc, t); if (last && t < SOFT) { g.globalAlpha = 1 - ease(t / SOFT); g.drawImage(last, 0, 0); g.globalAlpha = 1; }
  drawOverlay(g, W, H, sc, t, job.captionColor, job.captions !== false);
}
// used by the exporter
window.frame = async n => { draw(n / job.fps); const b = await new Promise(r => out.toBlob(r, 'image/jpeg', 0.95)); return fetch(`/frame/${n}`, { method: 'POST', body: b }).then(r => r.ok); };
window.still = time => { draw(time); return out.toDataURL('image/jpeg', 0.92); };
window.ready = true;
if (!q.has('export')) { 
  const a = document.getElementById('audio'), btn = document.getElementById('play'); a.src = `${base}/audio.wav?v=${q.get('v') ?? 0}`; let last = -1;
  const toggle = () => a.paused ? a.play() : a.pause(); out.onclick = btn.onclick = toggle; a.onplay = () => { btn.hidden = true; }; a.onpause = a.onended = () => { btn.hidden = false; }; btn.hidden = false;
  const loop = () => { const poster = a.paused && !a.currentTime, t = clamp(poster ? 1.2 : a.currentTime, 0, job.duration - 0.01); if (t !== last) draw(last = t); requestAnimationFrame(loop); }; loop();
  window.seekScene = i => { if (job.scenes[i]) { a.currentTime = job.scenes[i].start; a.play(); } };
}
