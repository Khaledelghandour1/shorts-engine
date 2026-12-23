import { THREE, TAU, rng, glow, mat, lerp } from './kit.js';
// Particles are closed-form functions of time: no simulation state, so any frame can be rendered alone.
const E = {
  confetti: { n: 130, geo: () => new THREE.PlaneGeometry(0.1, 0.16), colors: ['#ff4f79', '#ffd23f', '#3ddc97', '#4d96ff', '#a06cd5'], pos: (p, t) => { const y = 5.5 - ((t * (1.1 + p.b) + p.a * 6) % 6); return [p.x * 2.6 + Math.sin(t * 2 + p.a * 9) * 0.25, y, p.z * 2.2]; }, spin: 5 },
  snow: { n: 200, geo: () => new THREE.SphereGeometry(0.035, 8, 6), colors: ['#ffffff'], pos: (p, t) => [p.x * 4 + Math.sin(t + p.a * 9) * 0.4, 7 - ((t * (0.7 + p.b * 0.6) + p.a * 7) % 7), p.z * 4], spin: 0 },
  rain: { n: 260, geo: () => new THREE.CylinderGeometry(0.009, 0.009, 0.42, 4), colors: ['#bfe0ff'], pos: (p, t) => [p.x * 4, 8 - ((t * (11 + p.b * 3) + p.a * 8) % 8), p.z * 4], spin: 0 },
  sparkles: { n: 60, geo: () => new THREE.OctahedronGeometry(0.07), colors: ['#fff3b0', '#ffffff', '#ffd23f'], glow: 2, pos: (p, t) => [p.x * 1.9, 0.3 + p.b * 3.6 + Math.sin(t + p.a * 9) * 0.1, p.z * 1.4], size: (p, t) => Math.max(0, Math.sin(t * 3 + p.a * TAU)) ** 3, spin: 2 },
  bubbles: { n: 60, geo: () => new THREE.SphereGeometry(0.09, 14, 10), colors: ['#d8f7ff'], alpha: 0.45, pos: (p, t) => [p.x * 2.6 + Math.sin(t * 2 + p.a * 9) * 0.12, ((t * (0.6 + p.b * 0.8) + p.a * 6) % 6) - 0.2, p.z * 2.5], size: p => 0.4 + p.b, spin: 0 },
  fireflies: { n: 45, geo: () => new THREE.SphereGeometry(0.04, 8, 6), colors: ['#e6ff70', '#ffe066'], glow: 3, pos: (p, t) => [p.x * 2.8 + Math.sin(t * 0.8 + p.a * 9) * 0.5, 0.5 + p.b * 3.5 + Math.sin(t * 1.1 + p.b * 9) * 0.35, p.z * 2.5], size: (p, t) => 0.4 + 0.6 * Math.max(0, Math.sin(t * 2.5 + p.a * TAU)), spin: 0 },
  fire: { n: 90, geo: () => new THREE.SphereGeometry(0.09, 10, 8), colors: ['#ff5a1f', '#ff9d2e', '#ffd23f'], glow: 2.2, pos: (p, t) => { const u = (t * (0.6 + p.b * 0.6) + p.a) % 1; return [p.x * 2.2 + Math.sin(t * 3 + p.a * 9) * 0.1, u * 2.6, -1.6 + p.z * 0.6]; }, size: (p, t) => 1.7 * (1 - (t * (0.6 + p.b * 0.6) + p.a) % 1), spin: 0 },
  speed_lines: { n: 46, geo: () => new THREE.BoxGeometry(1.5, 0.018, 0.018), colors: ['#ffffff'], alpha: 0.65, pos: (p, t) => [5 - ((t * (13 + p.b * 6) + p.a * 10) % 10), 0.2 + p.b * 4.6, p.z * 2.5 - 0.6], spin: 0 },
};
export function buildEffect(name, seed) {
  const e = E[name]; if (!e) return null;
  const r = rng(seed), P = Array.from({ length: e.n }, () => ({ x: r() * 2 - 1, z: r() * 2 - 1, a: r(), b: r(), c: r() }));
  const M = e.glow ? glow('#ffffff', 0) : mat('#ffffff', { roughness: 0.4 }); M.side = THREE.DoubleSide;
  if (e.glow) { M.dispose(); }
  const material = e.glow ? new THREE.MeshBasicMaterial({ toneMapped: false }) : M;
  if (e.alpha) { material.transparent = true; material.opacity = e.alpha; material.depthWrite = false; }
  const mesh = new THREE.InstancedMesh(e.geo(), material, e.n), o = new THREE.Object3D(); mesh.frustumCulled = false;
  P.forEach((p, i) => mesh.setColorAt(i, new THREE.Color(e.colors[p.c * e.colors.length | 0])));
  return { root: mesh, update(t) { P.forEach((p, i) => { o.position.set(...e.pos(p, t)); o.rotation.set(e.spin * t * (p.a + 0.3), e.spin * t * (p.b + 0.3), 0); o.scale.setScalar(e.size ? Math.max(0.001, e.size(p, t)) : 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; } };
}
