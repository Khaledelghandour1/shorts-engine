import { THREE, clamp, ease } from './kit.js';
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
let stage, cur = -1, composer;

function draw(time) {
  let i = job.scenes.findLastIndex(s => time >= s.start - 1e-6); i = Math.max(0, i); const sc = job.scenes[i], t = time - sc.start;
  if (i !== cur) {
    stage?.dispose(); stage = new Stage(job, i, models); stage.scene.environment = envMap; stage.scene.environmentIntensity = 0.3; cur = i;
    if (bloom) { composer?.dispose(); composer = new EffectComposer(R, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(stage.scene, stage.camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.28, 0.5, 0.92)); composer.addPass(new OutputPass()); }
  }
  const v = t - sc.voiceAt, env = sc.envelope[Math.floor(v * job.fps)] ?? 0;
  stage.update(t, v >= 0 ? env : 0);
  if (sc.transition === 'zoom' && t < 0.3) { stage.camera.zoom = 1 + (1 - ease(t / 0.3)) * 0.9; stage.camera.updateProjectionMatrix(); } else if (stage.camera.zoom !== 1) { stage.camera.zoom = 1; stage.camera.updateProjectionMatrix(); }
  bloom ? composer.render() : R.render(stage.scene, stage.camera);
  g.drawImage(R.domElement, 0, 0, W, H); drawOverlay(g, W, H, sc, t, job.captionColor);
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
