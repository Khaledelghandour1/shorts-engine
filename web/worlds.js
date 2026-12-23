import { THREE, TAU, m, group, at, mat, glow, metal, ball, dome, box, cyl, cone, rng, shade, lerp } from './kit.js';
import { buildProp } from './props.js';
import { ROOMS } from './rooms.js';

const TIME = {
  day: { sun: '#fff1d8', si: 3.0, sky: '#cfe8ff', gnd: '#b7c4a0', hi: 1.15, dark: 0 },
  sunset: { sun: '#ffb070', si: 3.0, sky: '#ffc9b5', gnd: '#8a6a7a', hi: 0.95, dark: 0.15 },
  night: { sun: '#a9c2ff', si: 1.9, sky: '#7d8fd8', gnd: '#3a3a66', hi: 0.95, dark: 0.55 },
};
const SKY = { day: ['#3f9df5', '#cdeeff'], sunset: ['#5b3f9e', '#ffab76'], night: ['#0a0f2e', '#38458c'] };
// ground colour, scatter: [prop|function, count, min scale, max scale, colours]
const tuft = r => m(cone(0.06, 0.22, 5), ['#5fb84f', '#79cc5b', '#4ea548'][r() * 3 | 0], [0, 0.1, 0]);
const pine = (r, c) => { const g = group(m(cyl(0.05, 0.07, 0.3), '#7a5136', [0, 0.15, 0])); for (let i = 0; i < 3; i++) g.add(m(cone(0.34 - i * 0.08, 0.42, 12), shade(c, i * 0.08), [0, 0.42 + i * 0.24, 0])); return g; };
const cactus = () => { const M = mat('#4f9d5d'), c = (h, p, r = [0, 0, 0]) => m(new THREE.CapsuleGeometry(0.09, h, 6, 14), M, p, r); return group(c(0.8, [0, 0.45, 0]), c(0.16, [0.17, 0.45, 0], [0, 0, 1.57]), c(0.22, [0.28, 0.6, 0]), c(0.12, [-0.15, 0.34, 0], [0, 0, 1.57]), c(0.2, [-0.25, 0.48, 0])); };
const tower = (r, c) => { const h = 1.2 + r() * 1.6, g = group(m(box(0.7, h, 0.7, 0.03), c, [0, h / 2, 0])), W = glow('#ffe7a0', 0.7), G = mat('#9fc6e8'); for (let y = 0.2; y < h - 0.12; y += 0.22) for (const x of [-0.2, 0, 0.2]) g.add(m(box(0.11, 0.12, 0.02, 0.01), r() < 0.55 ? W : G, [x, y, 0.35])); return g; };
const coral = (r, c) => { const g = group(), M = mat(c); for (let i = 0; i < 6; i++) { const a = r() * TAU, h = 0.4 + r() * 0.5; g.add(m(new THREE.CapsuleGeometry(0.06, h, 6, 12), M, [Math.sin(a) * 0.14, h / 2, Math.cos(a) * 0.14], [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35])); } return g; };
const crater = () => m(new THREE.TorusGeometry(0.45, 0.1, 10, 28), '#a7abbd', [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.7]);
const shelf = r => { const g = group(m(box(1.5, 2.4, 0.4, 0.03), '#b9835a', [0, 1.2, 0])); for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) g.add(m(box(0.14, 0.3 + r() * 0.12, 0.1, 0.02), ['#ff6b6b', '#ffd23f', '#3ddc97', '#4d96ff', '#a06cd5'][r() * 5 | 0], [-0.55 + x * 0.22, 0.3 + y * 0.56, 0.2])); return g; };
const bench = (r, c) => { const g = group(m(box(1.5, 0.1, 0.6), '#eef2fa', [0, 0.85, 0]), m(box(1.3, 0.75, 0.5), '#9fb0cc', [0, 0.42, 0])); for (let i = 0; i < 3; i++) g.add(m(cone(0.14, 0.36), glow(['#3ddc97', '#ff6bd6', '#5ad1ff'][i], 0.55), [-0.45 + i * 0.45, 1.08, 0]), m(cyl(0.04, 0.04, 0.16), '#eef', [-0.45 + i * 0.45, 1.3, 0])); return g; };
const peak = (r, c) => group(m(cone(1, 1.3, 7), mat(c, { flatShading: true }), [0, 0.65, 0]), m(cone(0.36, 0.47, 7), mat('#fff', { flatShading: true }), [0, 1.08, 0]));

const W = {
  meadow: { ground: '#7fcf62', near: [[tuft, 70, 0.7, 1.3], ['flower', 16, 0.3, 0.5, ['#ff7eb6', '#fff', '#b28dff', '#ffd23f']]], far: [['tree', 12, 2, 3.2, ['#4caf6a', '#64bf58', '#3e9e72']]], hills: '#69b955', clouds: 7 },
  forest: { ground: '#5a9e4b', near: [[tuft, 50, 0.7, 1.3], ['mushroom', 10, 0.25, 0.5], ['rock', 6, 0.4, 0.8]], far: [[pine, 26, 2.6, 4.6, ['#2f7d4f', '#3c8f55', '#266b4c']]], hills: '#3f7f4d', clouds: 3 },
  city: { ground: '#8d93a3', near: [], far: [[tower, 16, 1.8, 2.6, ['#e98a6d', '#7aa5d8', '#f0c674', '#9c8ad6', '#6fc3b0']]], road: true, clouds: 5, wall: 5 },
  space: { sky: ['#05041a', '#3a1c71'], stars: 500, planets: true, none: true },
  moon: { sky: ['#03030f', '#1c1c48'], ground: '#c9ccd9', near: [[crater, 14, 0.4, 1.3], ['rock', 12, 0.2, 0.6, ['#a5a9bb']]], far: [['rock', 8, 2, 4, ['#9296aa']]], stars: 400, earth: true },
  ocean: { sky: ['#0b5fa5', '#39c0d8'], ground: '#e9d5a1', near: [['rock', 10, 0.3, 0.8, ['#7d8aa5']], [coral, 16, 0.6, 1.2, ['#ff6f91', '#ff9671', '#c56cf0', '#ffc75f']]], far: [[coral, 12, 2, 3.4, ['#d65db1', '#ff8066', '#845ec2']]], fish: true, fog: [6, 24] },
  desert: { ground: '#edc27c', near: [['rock', 10, 0.2, 0.6, ['#c98f5a']]], far: [[cactus, 12, 1.4, 2.8], ['rock', 6, 2, 3.5, ['#cf8a56']]], hills: '#e0a964', clouds: 2 },
  snow: { ground: '#f1f7ff', near: [['rock', 8, 0.2, 0.6, ['#b8c6da']]], far: [[pine, 14, 2.2, 3.8, ['#4f8f86', '#5d9f92']], [peak, 6, 3.5, 5.5, ['#8fa6cb']]], hills: '#dce9f8', clouds: 4 },
  lab: { indoor: ['#dfe9f7', '#b9c9e2'], ground: '#cdd8ea', far: [[bench, 5, 1, 1]], wall: 3.6 },
  room: { indoor: ['#ffdcb8', '#e9a98a'], ground: '#c68a5d', far: [[shelf, 4, 1, 1]], wall: 3.6, rug: true },
  volcano: { sky: ['#2b0a1f', '#ff5b2e'], ground: '#4a3a44', near: [['rock', 18, 0.3, 0.9, ['#352a33']]], far: [['rock', 10, 2, 4, ['#3a2c36']]], lava: true, fog: [9, 34] },
  studio: { indoor: null, ground: null },
  bathroom: { indoor: ['#fbe3ee', '#e8d6f5'], ground: '#d9cdf6', furnished: true },
  bedroom: { indoor: ['#dcecff', '#bcd6fb'], ground: '#eac596', furnished: true },
  dream: { sky: ['#8db4fa', '#d6c9f7'], ground: '#c9bdf2', soft: true, fog: [7, 22] },
};

const gradient = (top, bottom) => { const c = document.createElement('canvas'); c.width = 2; c.height = 256; const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0.1, top); f.addColorStop(0.56, bottom); g.fillStyle = f; g.fillRect(0, 0, 2, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export const TILE = 26;

/** Returns { group, update(t), light } for one scene. `speed` > 0 scrolls the scenery past a walking character. */
export function buildWorld(name, time, seed, speed) {
  const d = W[name], T = TIME[time], r = rng(seed), root = group(), ticks = [], tile = group();
  const studio = ['#6c5ce7', '#ff6b81', '#00b8a9', '#ff9f43', '#3d7eff'][seed % 5];
  let [top, bottom] = d.sky ?? (name === 'studio' ? [shade(studio, -0.15), shade(studio, 0.35)] : d.indoor ? [d.indoor[1], d.indoor[0]] : SKY[time]);
  const hex = c => '#' + new THREE.Color(c).getHexString();
  if (!d.none && name !== 'studio' && !d.indoor && d.sky && time === 'night') bottom = shade(bottom, -0.3);
  const sky = m(new THREE.SphereGeometry(70, 32, 24), new THREE.MeshBasicMaterial({ map: gradient(hex(top), hex(bottom)), side: THREE.BackSide, fog: false, toneMapped: false })); sky.castShadow = sky.receiveShadow = false; root.add(sky);
  const fogC = new THREE.Color(bottom), fog = d.none ? null : new THREE.Fog(fogC, ...(d.fog ?? [12, 42]));

  if (!d.none && !d.furnished) {
    const G = m(new THREE.CircleGeometry(68, 48), mat(name === 'studio' ? shade(studio, 0.25) : d.ground, { roughness: 0.95 }), [0, 0, 0], [-Math.PI / 2, 0, 0]); G.castShadow = false; root.add(G);
  }
  const mk = (f, c) => typeof f === 'string' ? buildProp(f, c ?? 'default') : f(r, c);
  const scatter = (list, z0, z1, clear) => { for (const [f, n, a, b, cols] of list ?? []) for (let i = 0; i < n; i++) {
    const o = mk(f, cols?.[r() * cols.length | 0]); let x = (i + r()) / n * TILE - TILE / 2, z = lerp(z0, z1, r());
    if (clear && Math.abs(x) < 2 && z > -2.8 && z < 2 && f !== tuft && f !== crater) z = -3 - r() * 2;
    if (f === shelf || f === bench) { x = (i - (n - 1) / 2) * 2.3; z = -3.1; }
    if (f === tower) { x = (i % 8 - 3.5) * TILE / 8; z = i < 8 ? -5.5 : -8.5; }
    o.position.set(x, f === crater ? 0.02 : 0, z); if (f !== tower && f !== shelf && f !== bench) o.rotation.y = r() * TAU; o.scale.setScalar(lerp(a, b, r())); if (z < -9) o.traverse(q => { q.castShadow = false; }); tile.add(o);
  } };
  scatter(d.near, -5, 3.5, true); scatter(d.far, d.wall ? -8 : -13, d.wall ? -4 : -5);
  if (d.hills) for (let i = 0; i < 6; i++) { const h = m(dome(5), d.hills, [(i + r()) / 6 * TILE - TILE / 2, -0.4, -17 - r() * 4], [0, 0, 0], [1.3, 0.45 + r() * 0.35, 1]); h.castShadow = false; tile.add(h); }
  if (d.road) { const road = m(new THREE.PlaneGeometry(TILE, 2.6), mat('#4a4e5c', { roughness: 0.95 }), [0, 0.01, 0], [-Math.PI / 2, 0, 0]); road.castShadow = false; tile.add(road); for (let i = 0; i < 13; i++) { const s = m(new THREE.PlaneGeometry(1, 0.1), '#ffe27a', [i * 2 - 12.5, 0.02, 1.0], [-Math.PI / 2, 0, 0]); s.castShadow = false; tile.add(s); } }
  if (d.lava) { const L = glow('#ff5a1f', 1.8); for (let i = 0; i < 7; i++) tile.add(m(cyl(0.5 + r(), 0.6 + r(), 0.03, 20), L, [(i + r()) / 7 * TILE - TILE / 2, 0.01, -3 - r() * 4], [0, 0, 0], [1.6, 1, 0.7])); for (const x of [-6, 7]) root.add(m(cyl(0.9, 5, 6, 9), mat('#3a2730', { flatShading: true }), [x, 3, -22]), m(cyl(0.95, 0.85, 0.3, 9), glow('#ff7a2e', 2), [x, 6, -22])); ticks.push(t => { L.emissiveIntensity = 1.7 + Math.sin(t * 2) * 0.4; }); }
  if (d.furnished) ROOMS[name](root, ticks);
  else if (d.indoor) { const w = m(new THREE.PlaneGeometry(TILE, 14), mat(d.indoor[0], { roughness: 1 }), [0, 7, -3.5]); w.castShadow = false; tile.add(w, m(box(TILE, 0.28, 0.08, 0.02), '#fff', [0, 0.14, -3.44])); }
  if (d.rug) { const g = m(cyl(1.7, 1.7, 0.03, 48), '#e4576e', [0, 0.015, 0]), g2 = m(cyl(1.35, 1.35, 0.035, 48), '#ffd9a0', [0, 0.018, 0]); root.add(g, g2); }
  root.add(tile);
  if (speed) { const twin = tile.clone(); root.add(twin); ticks.push(t => { const x = (speed * t) % TILE; tile.position.x = -x; twin.position.x = TILE - x; }); }

  if (d.clouds) for (let i = 0; i < d.clouds; i++) { const c = buildProp('cloud', time === 'night' ? '#6c79b8' : time === 'sunset' ? '#ffd3c2' : '#ffffff'), x0 = (i + r()) / d.clouds * 26 - 13, v = 0.15 + r() * 0.2 + speed * 0.1; c.scale.set(3.2, 2.2, 2.2).multiplyScalar(0.8 + r() * 0.6); c.position.set(x0, 6 + r() * 6, -16 - r() * 5); c.traverse(q => { q.castShadow = false; }); root.add(c); ticks.push(t => { c.position.x = ((x0 - v * t + 13) % 26 + 26) % 26 - 13; }); }
  const nStars = d.stars ?? (time === 'night' && d.clouds ? 250 : 0);
  if (nStars) { const p = new Float32Array(nStars * 3); for (let i = 0; i < nStars; i++) { const a = r() * TAU, y = d.none ? r() * 2 - 1 : r() * 0.95 + 0.05, q = Math.sqrt(1 - y * y); p.set([Math.cos(a) * q * 60, y * 60, Math.sin(a) * q * 60], i * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); root.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: 0.42, fog: false, transparent: true, opacity: 0.9 }))); }
  if (d.planets) [['#ff9d5c', -4.5, 6.5, -14, 4], ['#5ad1a8', 5.5, -2, -17, 5], ['#7b8cff', 4, 9.5, -20, 3]].forEach(([c, x, y, z, s], i) => { const p = buildProp('planet', c); p.position.set(x, y, z); p.scale.setScalar(s); root.add(p); ticks.push(t => { p.rotation.y = t * 0.15 * (i + 1); p.position.x = x - speed * t * 0.1; }); });
  if (d.earth) root.add(m(ball(2.6, 40), mat('#3f8fe0', { emissive: '#1c4f9a', emissiveIntensity: 0.4, fog: false }), [-4.2, 9, -20]), ...[...Array(8)].map(() => { const v = new THREE.Vector3(r() - 0.5, r() - 0.5, 0.35 + r() * 0.5).normalize().multiplyScalar(2.15); return m(ball(0.65, 18), mat('#58b368', { fog: false }), [v.x - 4.2, v.y + 9, v.z - 20]); }));
  if (d.fish) for (let i = 0; i < 9; i++) { const f = buildProp('fish', ['#ff9f1c', '#ffd23f', '#ff5d8f', '#7be0ff'][i % 4]), dir = r() < 0.5 ? 1 : -1, x0 = r() * 14, y = 1.5 + r() * 5, z = -4 - r() * 6, v = 0.6 + r() * 0.8; f.scale.setScalar(0.5 + r() * 0.6); f.rotation.y = dir > 0 ? 0 : Math.PI; root.add(f); ticks.push(t => { f.position.set(dir * ((x0 + v * t) % 14 - 7), y + Math.sin(t * 1.5 + i) * 0.2, z); const q = f.getObjectByName('fishtail'); if (q) q.rotation.y = Math.sin(t * 12 + i) * 0.5; }); }

  const inside = d.indoor || d.soft || name === 'studio', L = inside ? TIME.day : T;
  const sun = new THREE.DirectionalLight(name === 'volcano' ? '#ffb38a' : L.sun, L.si); sun.position.set(3.2, 7, 5.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 9; sun.shadow.intensity = 0.82; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 7, bottom: -5, near: 0.5, far: 26 });
  const rim = new THREE.DirectionalLight({ sunset: '#ff7b54', night: '#6f8cff', day: '#ffffff' }[time], d.soft ? 3.2 : 2.2); rim.position.set(-4, 4, -6);
  root.add(sun, sun.target, rim, new THREE.HemisphereLight(name === 'ocean' ? '#a8ecff' : L.sky, L.gnd, L.hi));
  return { root, fog, sun, rim, floating: !!d.none, update: t => ticks.forEach(f => f(t)) };
}
