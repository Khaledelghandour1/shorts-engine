import { THREE, TAU, rng, glow, mat, lerp, clamp, m, ball, group } from './kit.js';
import { buildProp } from './props.js';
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
// Soap bubbles that drift out from one point and turn into smiling stars, hearts and balls.
const FILM = { vertexShader: 'varying vec3 n,v; void main(){ n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: `uniform float h; varying vec3 n,v; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); vec3 c=.55+.45*cos(6.283*(h+f*.9+n.y*.35+vec3(0.,.33,.67))); float s=smoothstep(.93,.97,dot(normalize(n),normalize(vec3(-.45,.6,.65)))); gl_FragColor=vec4(mix(c,vec3(1.),s+.15),clamp(.16+pow(f,1.8)*.85+s*.8,0.,1.));
#include <colorspace_fragment>
}` };
function rainbow(seed, o) {
  const r = rng(seed), root = group(), N = o.count ?? 26, [X, Y, Z] = o.origin ?? [0, 1.6, 0.4], items = [], geo = ball(0.15, 24), dark = new THREE.MeshBasicMaterial({ color: '#4a2c3d' });
  for (let i = 0; i < N; i++) {
    const film = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...FILM, uniforms: { h: { value: r() } }, transparent: true, depthWrite: false })), c = ['#ff6fa5', '#ffd23f', '#57d9a3', '#5ab8ff', '#b58cff', '#ff9f5a'][i % 6];
    const toy = buildProp(['star', 'heart', 'star', 'ball'][i % 4], c), pivot = group(toy); toy.position.y = -0.5; if (i % 4 !== 3) for (const s of [-1, 1]) toy.add(m(ball(0.04, 10), dark, [s * 0.1, 0.55, 0.15], [0, 0, 0], [1, 1.4, 0.6])); if (i % 4 !== 3) toy.add(m(new THREE.TorusGeometry(0.07, 0.016, 8, 16, Math.PI), dark, [0, 0.49, 0.16], [0, 0, Math.PI])); if (i % 4 === 3) toy.position.y = -0.42;
    pivot.traverse(q => { q.castShadow = false; }); root.add(film, pivot); items.push({ film, pivot, a: r(), b: r(), d: r() * TAU, q: r(), born: i / N });
  }
  const L = o.life ?? 3.6;
  return { root, update(t) { for (const p of items) { const age = ((t + (o.warm ?? 0)) / L + p.born) % 1, seen = t + (o.warm ?? 0) - age * L >= -0.01, e = 1 - (1 - age) ** 2, R = e * (0.75 + p.a * 0.85) * (o.spread ?? 1), g = p.d + age * 2.2, x = X + Math.cos(g) * R + Math.sign(Math.cos(g)) * 0.55 * e * Math.max(0, Math.sin(g)), z = Z + Math.sin(g) * R * 0.75, y = Y + (p.b - 0.32) * 2.1 * e + age * 0.7 + Math.sin(t * 2 + p.d) * 0.05;
      const size = (0.55 + p.q * 0.75) * clamp(age * 7) * clamp((1 - age) * 7) * (seen ? 1 : 0), k = clamp((age - 0.42) / 0.07), pop = k > 0 && k < 1 ? 1 + Math.sin(k * Math.PI) * 0.35 : 1;
      p.film.position.set(x, y, z); p.film.scale.setScalar(Math.max(0.0001, size * (1 - k) * pop)); p.pivot.position.set(x, y, z); p.pivot.scale.setScalar(Math.max(0.0001, size * k * pop * 0.34)); p.pivot.rotation.set(0, (o.face ?? 0) + Math.sin(t * 1.5 + p.d) * 0.5, Math.sin(t * 2.3 + p.d) * 0.3); } } };
}
export function buildEffect(name, seed, opt = {}) {
  if (name === 'rainbow') return rainbow(seed, opt);
  const e = E[name]; if (!e) return null; const at0 = opt.at ?? [0, 0, 0];
  const r = rng(seed), P = Array.from({ length: e.n }, () => ({ x: r() * 2 - 1, z: r() * 2 - 1, a: r(), b: r(), c: r() }));
  const M = e.glow ? glow('#ffffff', 0) : mat('#ffffff', { roughness: 0.4 }); M.side = THREE.DoubleSide;
  if (e.glow) { M.dispose(); }
  const material = e.glow ? new THREE.MeshBasicMaterial({ toneMapped: false }) : M;
  if (e.alpha) { material.transparent = true; material.opacity = e.alpha; material.depthWrite = false; }
  const mesh = new THREE.InstancedMesh(e.geo(), material, e.n), o = new THREE.Object3D(); mesh.frustumCulled = false;
  P.forEach((p, i) => mesh.setColorAt(i, new THREE.Color(e.colors[p.c * e.colors.length | 0])));
  return { root: mesh, update(t) { P.forEach((p, i) => { o.position.set(...e.pos(p, t)); o.position.x += at0[0]; o.position.y += at0[1]; o.position.z += at0[2]; o.rotation.set(e.spin * t * (p.a + 0.3), e.spin * t * (p.b + 0.3), 0); o.scale.setScalar(e.size ? Math.max(0.001, e.size(p, t)) : 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.instanceMatrix.needsUpdate = true; } };
}
