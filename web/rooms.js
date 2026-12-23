// Furnished rooms with four walls. Walls only show their inside, so a camera may stand outside and look through.
import { THREE, TAU, m, group, at, mat, glow, metal, ball, box, cyl, pill, ring, lathe, dome, shade, rng, extrude } from './kit.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { buildProp } from './props.js';

export const ROOM = { x: 3.4, back: -3.2, front: 3.6, h: 5.6 };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const rounded = (s, w, h, r) => { const x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); };
const frame = (w, h, r, t, color) => { const s = new THREE.Shape(), k = new THREE.Path(); rounded(s, w + t * 2, h + t * 2, r + t); rounded(k, w, h, r); s.holes.push(k); return m(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 16 }), mat(color, { roughness: 0.35 })); };
const still = o => { o.castShadow = false; return o; };

function shell(root, wall, floor, repeat) {
  const { x, back, front, h } = ROOM, d = front - back, mid = (front + back) / 2;
  const W = (w, px, pz, ry) => { const t = wall.clone(); t.needsUpdate = true; t.repeat.set(w / 1.4, 1); root.add(still(m(new THREE.PlaneGeometry(w, h), mat('#ffffff', { map: t, roughness: 0.75 }), [px, h / 2, pz], [0, ry, 0]))); const s = m(box(w, 0.2, 0.07, 0.02), '#ffffff', [px + Math.sin(ry) * 0.035, 0.1, pz + Math.cos(ry) * 0.035], [0, ry, 0]); root.add(still(s)); s.material.side = THREE.FrontSide; };
  W(x * 2, 0, back, 0); W(x * 2, 0, front, Math.PI); W(d, -x, mid, Math.PI / 2); W(d, x, mid, -Math.PI / 2);
  floor.repeat.set(x * 2 / repeat, d / repeat); root.add(still(m(new THREE.PlaneGeometry(x * 2, d), mat('#ffffff', { map: floor, roughness: 0.55 }), [0, 0, mid], [-Math.PI / 2, 0, 0])));
}
const windowPane = (w, h) => { const sky = canvas(64, 256, g => { const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#8fd0ff'); f.addColorStop(0.6, '#fff0c9'); f.addColorStop(1, '#ffd98f'); g.fillStyle = f; g.fillRect(0, 0, 64, 256); }); return group(still(m(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }))), frame(w, h, 0.12, 0.08, '#ffffff'), still(m(box(0.05, h, 0.05), '#ffffff', [0, 0, 0.04])), still(m(box(w, 0.05, 0.05), '#ffffff', [0, 0, 0.04]))); };

function bathroom(root, ticks) {
  const front = group(); front.name = 'front'; root.add(front); // things on the near wall step aside when the camera stands behind them
  shell(root, canvas(256, 1024, g => { // pastel tiles below, soft paint with bubbles above
    g.fillStyle = '#fbe3ee'; g.fillRect(0, 0, 256, 1024); g.fillStyle = '#ffffff66'; for (const [x, y, r] of [[60, 90, 22], [190, 180, 30], [70, 300, 16], [210, 370, 20], [120, 440, 26]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) { g.fillStyle = '#ffffff'; g.fillRect(x * 85.33, 560 + y * 78, 86, 78); g.fillStyle = (x + y) % 3 ? '#a9e3df' : '#c4efe6'; g.beginPath(); g.roundRect(x * 85.33 + 3, 563 + y * 78, 79, 72, 12); g.fill(); g.fillStyle = '#ffffff55'; g.fillRect(x * 85.33 + 12, 570 + y * 78, 40, 7); }
    g.fillStyle = '#ffffff'; g.fillRect(0, 540, 256, 22); g.fillStyle = '#ff9fbc'; g.fillRect(0, 546, 256, 8); }),
  canvas(256, 256, g => { for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.fillStyle = '#ffffff'; g.fillRect(x * 128, y * 128, 128, 128); g.fillStyle = (x + y) % 2 ? '#d9cdf6' : '#f7f2ff'; g.beginPath(); g.roundRect(x * 128 + 3, y * 128 + 3, 122, 122, 10); g.fill(); } }), 1.3);
  const white = mat('#ffffff', { roughness: 0.18 }), gold = metal('#ffd27a');
  // mirror, with a true reflection
  const shape = new THREE.Shape(); rounded(shape, 2.3, 2.05, 0.45);
  const mirror = new Reflector(new THREE.ShapeGeometry(shape, 16), { textureWidth: 720, textureHeight: 640, clipBias: 0.003, color: new THREE.Color().setRGB(0.5, 0.51, 0.525) }); mirror.position.set(0, 2.33, ROOM.back + 0.05); root.add(mirror); const edge = at(frame(2.3, 2.05, 0.45, 0.13, '#ffd76e'), 0, 2.33, ROOM.back + 0.02); edge.name = 'behind'; root.add(edge);
  // sink and cupboard
  root.add(m(box(2.1, 0.86, 0.72, 0.1), '#ff9f9a', [0, 0.45, -2.78]), m(box(2.24, 0.1, 0.84, 0.05), white, [0, 0.93, -2.76]), ...[-1, 1].flatMap(s => [m(box(0.88, 0.6, 0.04, 0.02), '#ffb7b0', [s * 0.49, 0.46, -2.41]), m(ball(0.045), gold, [s * 0.12, 0.5, -2.37])]));
  root.add(m(lathe([[0.05, 0.02], [0.3, 0.04], [0.45, 0.14], [0.5, 0.27], [0.54, 0.28], [0.54, 0.25], [0.5, 0.12], [0.34, 0], [0, 0]]), mat('#ffffff', { roughness: 0.15, side: THREE.DoubleSide }), [0, 0.95, -2.7], [0, 0, 0], [1.05, 1, 0.68]), m(cyl(0.05, 0.05, 0.01), gold, [0, 0.985, -2.7]));
  root.add(m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.96, -3.06], [0, 1.24, -3.06], [0, 1.35, -2.97], [0, 1.31, -2.84], [0, 1.25, -2.82]].map(p => new THREE.Vector3(...p))), 24, 0.035, 12), gold), ...[-1, 1].map(s => m(ball(0.055), gold, [s * 0.17, 1.02, -3.04])));
  root.add(at(group(m(new THREE.CylinderGeometry(0.13, 0.11, 0.26, 28, 1, true), mat('#8fd3ff', { roughness: 0.2, side: THREE.DoubleSide }), [0, 0.13, 0]), m(cyl(0.11, 0.11, 0.02), '#8fd3ff', [0, 0.02, 0])), 0.78, 0.98, -2.62), at(group(m(box(0.3, 0.05, 0.2, 0.025), white), m(box(0.2, 0.09, 0.13, 0.045), '#ffb3d1', [0, 0.05, 0])), -0.8, 1.0, -2.62));
  // step stool
  root.add(m(box(1.0, 0.1, 0.62, 0.05), '#ffd23f', [0, 0.3, -1.78]), m(box(0.86, 0.26, 0.46, 0.05), '#ffe58a', [0, 0.13, -1.78]), ...[-1, 1].map(s => m(buildStar(), glow('#ffffff', 0.1), [s * 0.25, 0.15, -1.54])));
  // bathtub with foam and a duck
  front.add(m(lathe([[0, 0.12], [0.5, 0.12], [0.66, 0.3], [0.72, 0.78], [0.78, 0.8], [0.78, 0.74], [0.72, 0.24], [0.55, 0.05], [0, 0.05]]), mat('#ffffff', { roughness: 0.15, side: THREE.DoubleSide }), [1.75, 0, 2.72], [0, 0, 0], [1.75, 1.05, 0.95]));
  const r = rng(4), foam = mat('#ffffff', { roughness: 0.4 }); for (let i = 0; i < 26; i++) { const a = r() * TAU, q = Math.sqrt(r()); front.add(m(ball(0.1 + r() * 0.12, 14), foam, [1.75 + Math.cos(a) * q * 1.05, 0.74 + r() * 0.12, 2.72 + Math.sin(a) * q * 0.5])); }
  const duck = at(group(m(ball(0.16), '#ffd23f', [0, 0, 0], [0, 0, 0], [1.2, 0.85, 1]), m(ball(0.11), '#ffd23f', [0.1, 0.18, 0]), m(ball(0.05), '#ff8c42', [0.21, 0.17, 0], [0, 0, 0], [1.3, 0.5, 1]), ...[-1, 1].map(s => m(ball(0.018, 8), '#1d1b26', [0.17, 0.21, s * 0.06]))), 1.3, 1.02, 2.5); duck.rotation.y = 2.2; front.add(duck); ticks.push(t => { duck.position.y = 1.02 + Math.sin(t * 2) * 0.02; duck.rotation.z = Math.sin(t * 1.7) * 0.06; });
  // towels, doorway, window, plant, shelf, rug
  front.add(m(cyl(0.03, 0.03, 1.5), gold, [-1.5, 2.2, 3.45], [0, 0, Math.PI / 2]), ...[['#ff9fbc', -1.85], ['#8fd3ff', -1.2]].flatMap(([c, x]) => [m(box(0.52, 0.95, 0.09, 0.04), mat(c, { roughness: 1 }), [x, 1.77, 3.43]), m(box(0.525, 0.07, 0.1, 0.02), '#ffffff', [x, 1.45, 3.43])]));
  // the wall behind the camera is the backdrop of every mirror shot: pictures, a shelf, a garland and warm lights
  const pic = (x, y, w, h, bg, o) => front.add(at(group(still(m(new THREE.PlaneGeometry(w, h), mat(bg, { roughness: 1 }))), frame(w, h, 0.1, 0.06, '#ffffff'), o), x, y, 3.54).rotateY(Math.PI)), icon = (k, c, s) => { const o = buildProp(k, c); o.scale.set(s, s, s * 0.3); o.position.set(0, -s / 2, 0.05); return o; };
  pic(0.55, 3.2, 0.95, 0.95, '#ffe7a6', icon('heart', '#ff7fa6', 0.62)); pic(-0.75, 3.45, 0.8, 1.0, '#c4e8ff', icon('star', '#ffc93d', 0.6)); pic(1.75, 3.35, 0.75, 0.75, '#d8f5dc', icon('flower', '#ff8fc0', 0.55)); pic(-2.35, 3.3, 0.85, 0.85, '#e8dcff', icon('cloud', '#ffffff', 0.62));
  for (let i = 0; i < 15; i++) { const u = i / 14, x = -3.1 + u * 6.2, y = 4.75 - Math.abs(Math.sin(u * Math.PI * 3)) * 0.42; front.add(m(cyl(0.02, 0.02, 0.09), '#ffffff', [x, y + 0.1, 3.42]), still(m(ball(0.075, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(['#ffe08a', '#ffb0cf', '#a8e4ff', '#c9f5c4'][i % 4]).multiplyScalar(2.2) }), [x, y, 3.42]))); }
  front.add(m(box(1.5, 0.07, 0.3, 0.03), '#ffffff', [0.2, 2.35, 3.42]), ...['#ff9fbc', '#ffd76e', '#8fd3ff', '#b9a4f5'].map((c, i) => m(i % 2 ? cyl(0.09, 0.09, 0.34) : ball(0.14), c, [-0.32 + i * 0.35, i % 2 ? 2.56 : 2.52, 3.4])));
  root.add(at(frame(1.35, 2.7, 0.25, 0.1, '#ffffff'), -3.36, 1.4, 0.5).rotateY(Math.PI / 2), still(m(new THREE.PlaneGeometry(1.4, 2.7), mat('#ffe9bf', { emissive: '#ffe2a8', emissiveIntensity: 0.35 }), [-3.38, 1.38, 0.5], [0, Math.PI / 2, 0])));
  root.add(at(windowPane(1.5, 1.6), 3.36, 3.0, -0.4).rotateY(-Math.PI / 2));
  root.add(at(group(m(cyl(0.24, 0.17, 0.4), '#ffffff', [0, 0.2, 0]), ...Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU; return m(ball(0.2), i % 2 ? '#6fce8c' : '#4fb974', [Math.sin(a) * 0.2, 0.72 + (i % 3) * 0.14, Math.cos(a) * 0.2], [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6], [0.45, 1.5, 0.45]); })), -2.55, 0, -2.6));
  const side = group(); side.name = 'side'; root.add(side); side.add(m(box(1.1, 0.07, 0.3, 0.03), '#ffffff', [2.45, 2.2, -3.03]), ...['#ff9fbc', '#ffd76e', '#8fd3ff'].map((c, i) => group(m(cyl(0.09, 0.09, 0.3 + i % 2 * 0.1), c, [2.12 + i * 0.32, 2.4 + i % 2 * 0.05, -3.03]), m(cyl(0.05, 0.05, 0.08), '#ffffff', [2.12 + i * 0.32, 2.6 + i % 2 * 0.1, -3.03]))));
  root.add(m(cyl(1.15, 1.15, 0.04, 48), mat('#ffb3d1', { roughness: 1 }), [0, 0.02, 0.45]), m(cyl(0.85, 0.85, 0.045, 48), mat('#fff3f8', { roughness: 1 }), [0, 0.022, 0.45]));
}
const buildStar = () => extrude(s => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.05 : 0.1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); }, 0.02, 0.008);

function bedroom(root, ticks) {
  shell(root, canvas(256, 1024, g => { g.fillStyle = '#cfe4ff'; g.fillRect(0, 0, 256, 1024); g.fillStyle = '#ffffff'; for (let i = 0; i < 14; i++) { const x = (i * 97) % 256, y = 40 + i * 48; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, q = k % 2 ? 7 : 15; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); } g.fillStyle = '#ffe6f0'; g.fillRect(0, 720, 256, 304); g.fillStyle = '#ffffff'; g.fillRect(0, 708, 256, 18); for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 28, 726, 8, 300); }),
  canvas(256, 256, g => { ['#eac596', '#e3bb8a', '#efcda2', '#e6c092'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 64, 256, 62); g.fillStyle = '#cda273'; g.fillRect(0, i * 64 + 62, 256, 2); g.fillRect((i * 90 + 30) % 256, i * 64, 2, 62); }); }), 1.6);
  // bed
  const star = canvas(256, 256, g => { g.fillStyle = '#b79cf2'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ffffff'; for (const [x, y, q] of [[60, 60, 20], [190, 100, 15], [90, 190, 16], [215, 215, 20]]) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, z = k % 2 ? q * 0.48 : q; g.lineTo(x + Math.cos(a) * z, y + Math.sin(a) * z); } g.fill(); } }); star.repeat.set(2, 2);
  root.add(m(box(2.5, 1.5, 0.2, 0.18), '#ffb86b', [0, 1.0, -3.05]), ...[-1, 1].map(s => m(ball(0.17), '#ffd23f', [s * 1.2, 1.78, -3.05])), m(box(2.35, 0.35, 3.0, 0.1), '#ffb86b', [0, 0.32, -1.6]), m(box(2.2, 0.35, 2.85, 0.14), '#ffffff', [0, 0.6, -1.6]), m(box(1.15, 0.75, 0.34, 0.16), mat('#fff7fb', { roughness: 1 }), [0, 1.13, -2.76], [-0.18, 0, 0]));
  root.add(m(box(2.42, 0.42, 1.62, 0.2), mat('#ffffff', { map: star, roughness: 1 }), [0, 0.86, -0.92]), m(box(2.44, 0.3, 0.34, 0.15), mat('#f3ecff', { roughness: 1 }), [0, 0.98, -1.68]), m(box(2.3, 0.4, 0.12, 0.06), '#ffb86b', [0, 0.42, -0.06]));
  // window, curtains and sunbeams
  root.add(at(windowPane(1.5, 1.9), -2.2, 3.25, ROOM.back + 0.03), m(cyl(0.035, 0.035, 2.4), metal('#ffd27a'), [-2.2, 4.42, -3.08], [0, 0, Math.PI / 2]), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => m(pill(0.1, 1.95), mat('#ff9fbc', { roughness: 1 }), [-2.2 + s * (0.78 + i * 0.14), 3.3, -3.03]))));
  for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(0.5, 6.4), c = canvas(8, 128, q => { const f = q.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, '#fff2c0ff'); f.addColorStop(1, '#fff2c000'); q.fillStyle = f; q.fillRect(0, 0, 8, 128); }); const b = still(m(g, new THREE.MeshBasicMaterial({ map: c, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), [-0.5 + i * 0.36, 2.0 - i * 0.08, -2.4 + i * 0.12], [0.3, 0, 0.92])); b.receiveShadow = false; root.add(b); ticks.push(t => { b.material.opacity = (0.1 + 0.12 * Math.min(1, t / 1.5)) * (1 + Math.sin(t * 0.8 + i) * 0.2); }); }
  // nightstand and ringing alarm clock
  root.add(m(box(0.75, 0.85, 0.6, 0.08), '#8fd3ff', [1.72, 0.43, -2.7]), m(box(0.6, 0.28, 0.04, 0.02), '#b7e4ff', [1.72, 0.58, -2.39]), m(ball(0.04), '#ffffff', [1.72, 0.58, -2.35]));
  const clock = at(group(buildProp('clock', '#ff6b8a'), ...[-1, 1].map(s => m(dome(0.17), metal('#ffd27a'), [s * 0.28, 0.9, 0], [0, 0, -s * 0.6])), ...[-1, 1].map(s => m(cyl(0.035, 0.035, 0.2), metal('#ffd27a'), [s * 0.24, 0.05, 0], [0, 0, s * 0.4]))), 1.72, 0.87, -2.62); clock.scale.setScalar(0.62); clock.rotation.y = -0.3; root.add(clock); ticks.push(t => { const k = t > 0.15 && t < 1.7 ? 1 : 0; clock.rotation.z = Math.sin(t * 60) * 0.07 * k; clock.position.y = 0.87 + Math.abs(Math.sin(t * 30)) * 0.02 * k; });
  // star garland, toy shelf, ball, rug
  for (let i = 0; i < 9; i++) { const x = -0.85 + i * 0.43, s = buildProp('star', ['#ffd23f', '#ff9fbc', '#8fd3ff', '#9be7b8'][i % 4]), y = 4.1 - Math.sin((i + 0.5) / 9 * Math.PI) * 0.45; s.scale.setScalar(0.34); s.position.set(x, y, -3.05); s.traverse(q => { q.castShadow = false; }); root.add(s); ticks.push(t => { s.rotation.z = Math.sin(t * 1.6 + i) * 0.15; }); }
  root.add(m(box(1.3, 0.08, 0.36, 0.03), '#ffffff', [2.5, 2.5, -3.0])); const toys = [['ball', 2.1, 0.42], ['rocket', 2.5, 0.5], ['book', 2.9, 0.4]]; for (const [k, x, s] of toys) { const o = buildProp(k); o.scale.setScalar(s); o.position.set(x, 2.54, -2.98); root.add(o); }
  root.add(m(cyl(1.3, 1.3, 0.04, 48), mat('#9be7b8', { roughness: 1 }), [0.2, 0.02, 1.3]), m(cyl(0.95, 0.95, 0.045, 48), mat('#eafff2', { roughness: 1 }), [0.2, 0.022, 1.3])); const b = buildProp('ball', '#ff7a7a'); b.position.set(-2.1, 0, -0.4); root.add(b);
}
export const ROOMS = { bathroom, bedroom };
