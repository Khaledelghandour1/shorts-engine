import { furry } from './fur.js';
import { dress } from './clothes.js';
import { buildProp } from './props.js';
import { THREE, TAU, m, group, at, mat, glow, metal, ball, dome, box, cyl, cone, pill, ring, shade, clamp, lerp, ease, rng } from './kit.js';

const DARK = '#1d1b26';

// The iris is painted on the eyeball, so the character looks around by rotating it.
const irisCache = {};
function irisTexture(color) {
  if (irisCache[color]) return irisCache[color];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), X = 256, Y = 256, R = 136, r = rng(2);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 1024, 512);
  const hex = k => '#' + shade(color, k).getHexString(), f = g.createRadialGradient(X, Y, 30, X, Y, R);
  f.addColorStop(0, hex(-0.75)); f.addColorStop(0.55, hex(-0.35)); f.addColorStop(0.86, hex(0.12)); f.addColorStop(1, hex(-0.8)); g.fillStyle = f; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill();
  for (let i = 0; i < 130; i++) { const a = r() * TAU; g.strokeStyle = `rgba(255,${190 + r() * 50 | 0},140,${0.05 + r() * 0.16})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X + Math.cos(a) * 78, Y + Math.sin(a) * 78); g.lineTo(X + Math.cos(a) * 124, Y + Math.sin(a) * 124); g.stroke(); }
  g.fillStyle = '#08060a'; g.beginPath(); g.arc(X, Y, 84, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X + 36, Y - 52, 24, 0, TAU); g.fill(); g.globalAlpha = 0.5; g.beginPath(); g.arc(X - 34, Y + 44, 10, 0, TAU); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return irisCache[color] = t;
}

function face(head, o) {
  const f = group(); head.add(f);
  const dark = mat(DARK, { roughness: 0.12 }), browM = mat(o.brow ?? '#4a2c1d', { roughness: 0.9 }), eyes = [], brows = [];
  for (const s of o.cyclops ? [0] : [-1, 1]) {
    const k = o.cyclops ? 1.8 : 1, e = at(group(), s * o.eyeX, o.eyeY ?? 0.06, o.z), R = 0.138 * k; e.rotation.set(-0.05, s * 0.3, s * -0.06);
    if (o.flat) { const p = group(m(ball(0.085), dark, [0, 0, 0], [0, 0, 0], [1, 1.2, 0.5]), m(ball(0.028, 12), new THREE.MeshBasicMaterial({ color: '#fff' }), [0.028, 0.045, 0.04])); e.add(p); e.userData.flat = p; }
    else {
      const eye = group(); eye.scale.set(0.95, 1.14, 0.56); e.add(eye);
      const orb = m(ball(R, 40), new THREE.MeshPhysicalMaterial({ map: irisTexture(o.iris ?? '#a8541c'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
      const lid = group(o.fur ? furry(dome(R * 1.03), o.lid, [0, 0, 0], [0, 0, 0], 1, { len: 0.02, density: 135 }) : m(dome(R * 1.07), mat(shade(o.lid, -0.12), { roughness: 1, side: THREE.DoubleSide })), m(ring(R * 1.075, 0.0085), dark, [0, 0, 0], [Math.PI / 2, 0, 0]));
      eye.add(orb, lid); Object.assign(e.userData, { orb, lid, s });
    }
    e.traverse(x => { x.castShadow = false; }); eyes.push(e); f.add(e);
    const by = (o.eyeY ?? 0.06) + (o.cyclops ? 0.33 : 0.235), bz = o.flat ? o.z + 0.02 : Math.sqrt(Math.max(0.02, 0.25 - o.eyeX ** 2 - by ** 2)) * 0.94 + (o.fur ?? 0) + 0.012;
    const arc = m(new THREE.TorusGeometry(0.11, 0.0165, 10, 20, 1.35), browM, [0, -0.1, 0], [0, 0, Math.PI / 2 - 0.675]), b = at(group(arc), s * o.eyeX, by, bz); b.rotation.x = -0.35; brows.push(b); f.add(b);
  }
  const mouth = at(group(), 0, o.mouthY ?? -0.17, o.mouthZ ?? o.z + 0.03), W = o.mouthW ?? 1; mouth.scale.setScalar(W); mouth.rotation.x = o.mouthTilt ?? 0.08;
  const smile = m(new THREE.TorusGeometry(0.115, 0.0075, 10, 30, 2.2), dark, [0, 0.085, 0], [0, 0, -Math.PI / 2 - 1.1]);
  // open mouth: a D shape with teeth-free dark interior and a tongue
  const open = group(m(dome(0.115), mat('#4a0f18', { roughness: 0.7 }), [0, 0, 0], [Math.PI, 0, 0], [1, 1.05, 0.3]), m(ball(0.07), mat('#f0626e', { roughness: 0.45 }), [0, -0.077, 0.012], [0, 0, 0], [1, 0.5, 0.42]), m(new THREE.TorusGeometry(0.2, 0.0075, 10, 30, 1.25), dark, [0, 0.168, 0.012], [0, 0, -Math.PI / 2 - 0.625]));
  let teeth; if (o.teeth) { // a gently curved row of small, rounded milk teeth
    const M = new THREE.MeshPhysicalMaterial({ color: '#fffdf6', roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15, emissive: '#fff6e6', emissiveIntensity: 0.1 }); teeth = group(); open.add(teeth);
    for (const [x, w, h] of [[0.0148, 0.0262, 0.036], [0.0432, 0.0242, 0.034], [0.0692, 0.0215, 0.03]]) for (const s of [-1, 1]) { const g = new THREE.Shape(), q = w / 2, c = w * 0.27; g.moveTo(-q, 0.012); g.lineTo(q, 0.012); g.lineTo(q, -h + c); g.quadraticCurveTo(q, -h, q - c, -h); g.lineTo(-q + c, -h); g.quadraticCurveTo(-q, -h, -q, -h + c); g.closePath();
      teeth.add(m(new THREE.ExtrudeGeometry(g, { depth: 0.006, bevelSize: 0.0022, bevelThickness: 0.005, bevelSegments: 4, curveSegments: 8 }), M, [s * x, -0.004, 0.031 - x * x * 1.1], [0, s * x * 1.8, 0])); }
  }
  mouth.add(smile, open); mouth.traverse(x => { x.castShadow = false; }); f.add(mouth);
  return { eyes, brows, smile, open, teeth, mouth, width: W };
}

const ears = (mk, x, y, tilt) => [-1, 1].map(s => { const e = mk(s); e.position.set(s * x, y, 0); e.rotation.z = -s * tilt; return e; });
export const FURRY = new Set(['cat', 'dog', 'fox', 'bear', 'bunny', 'panda', 'monster']);

function buildHead(kind, C, A, teeth) {
  const h = group(), plush = FURRY.has(kind), cream = '#' + shade(C, 0.62).getHexString(), light = mat(cream), pink = mat('#f2a0a4', { roughness: 0.9 }), nose = mat('#3a2320', { roughness: 0.3 }), dark = mat(DARK), fur = mat(C);
  const F = (g, c, p, r, s, o) => plush ? furry(g, c, p, r, s, o) : m(g, c, p, r, s), L = { len: 0.024, density: 135, bald: [[0, -0.185, 0.52, 0.1]] };
  const bald = [[-0.21, 0.09, 0.43, 0.15], [0.21, 0.09, 0.43, 0.15]], coat = kind === 'panda' || kind === 'monster' ? { bald } : { bald, tint: { at: [0, -0.2, 0.42, 0.29], color: cream } };
  const round = (sx = 1, sy = 0.94, sz = 0.94) => { h.add(F(ball(0.5, 56), C, [0, 0, 0], [0, 0, 0], [sx, sy, sz], coat)); if (plush) h.add(...[-1, 1].map(s => F(ball(0.27), C, [s * 0.27, -0.17, 0.16], [0, 0, 0], [1, 0.85, 0.95], coat)), F(ball(0.11, 18), C, [0.02, 0.43, 0.08], [0, 0, 0], [1.3, 0.6, 1], { len: 0.12, density: 95 })); };
  const pointy = (r, l) => ears(() => group(F(cone(r, l, 32), C, [0, 0, 0], [0, 0, 0], [1, 1, 0.75]), m(cone(r * 0.62, l * 0.72), pink, [0, -0.03, r * 0.47])), 0.31, 0.45, 0.35);
  const earC = kind === 'panda' ? '#2b2930' : C, disc = r => ears(s => group(F(ball(r, 36), earC, [0, 0, 0], [0, 0, 0], [1, 1, 0.55], { len: 0.045, tint: { at: [-s * r * 0.1, -r * 0.12, r * 0.55, r * 0.68], color: kind === 'panda' ? '#4a4550' : cream } })), 0.42, 0.36, 0.2);
  const muzzle = (c = cream) => h.add(F(ball(0.27, 32), c, [0, -0.17, 0.34], [0, 0, 0], [1.06, 0.86, 0.62], L), m(ball(0.068), nose, [0, -0.045, 0.5], [0.2, 0, 0], [1.25, 0.8, 0.75]), m(cyl(0.006, 0.006, 0.07, 6), nose, [0, -0.125, 0.522]));
  const FACE = { eyeX: 0.21, eyeY: 0.09, z: 0.405, lid: C, fur: 0.05, mouthY: -0.17, mouthZ: 0.518 }; let o = { ...FACE };
  switch (kind) {
    case 'human': {
      h.add(m(ball(0.47, 40), fur, [0, 0, 0], [0, 0, 0], [0.98, 1, 0.94]), m(ball(0.055), fur, [0, -0.07, 0.45]), ...ears(() => m(ball(0.09), fur), 0.46, -0.02, 0));
      const hair = '#4a2c1d', hs = { len: 0.09, density: 70 };
      h.add(furry(dome(0.49), hair, [0, 0.05, -0.05], [-0.38, 0, 0], 1, hs));
      for (let i = 0; i < 5; i++) h.add(furry(ball(0.12, 16), hair, [-0.26 + i * 0.13, 0.4 - Math.abs(i - 2) * 0.035, 0.22], [0, 0, 0], [1, 0.7, 0.9], hs));
      o = { eyeX: 0.17, eyeY: 0.03, z: 0.385, lid: C, mouthY: -0.2, mouthZ: 0.415, iris: '#4a7fb5', fur: 0.0 }; break;
    }
    case 'robot': {
      h.add(m(box(0.95, 0.76, 0.76, 0.16), mat(C, { roughness: 0.3, metalness: 0.35 })), m(box(0.78, 0.54, 0.1, 0.05), mat('#dff6ff', { roughness: 0.15 }), [0, -0.02, 0.36]));
      h.add(m(cyl(0.025, 0.025, 0.25), metal('#99a'), [0, 0.48, 0]), m(ball(0.08), glow(A, 1.5), [0, 0.63, 0]), ...[-1, 1].map(s => m(cyl(0.13, 0.13, 0.12), mat(A), [s * 0.52, 0, 0], [0, 0, Math.PI / 2])));
      o = { eyeX: 0.19, z: 0.42, flat: true, brow: DARK, mouthY: -0.13 }; break;
    }
    case 'cat': round(1.04); h.add(...pointy(0.19, 0.36)); muzzle(); o.iris = '#6aa84f';
      for (const s of [-1, 1]) for (const y of [-0.02, 0.05]) h.add(m(cyl(0.005, 0.005, 0.34, 6), light, [s * 0.38, -0.15 + y, 0.45], [0, s * 0.4, Math.PI / 2 + s * y * 3])); break;
    case 'fox': round(1.04); h.add(...pointy(0.21, 0.46), F(cone(0.23, 0.42, 32), cream, [0, -0.15, 0.52], [Math.PI / 2, 0, 0], 1, L), m(ball(0.06), nose, [0, -0.15, 0.74])); Object.assign(o, { mouthY: -0.3, mouthZ: 0.485, mouthW: 0.85, mouthTilt: 0.35 }); break;
    case 'dog': round(); h.add(...ears(() => F(pill(0.13, 0.26), '#' + shade(C, -0.35).getHexString(), [0, 0, 0], [0, 0, 0], [1, 1, 0.5]), 0.52, 0.08, -0.25)); muzzle(); break;
    case 'bear': round(1.07, 0.95); h.add(...disc(0.21)); muzzle(); break;
    case 'panda': round(1.05); h.add(...disc(0.2)); muzzle('#ffffff'); for (const s of [-1, 1]) h.add(F(ball(0.17), '#2b2930', [s * 0.22, 0.07, 0.34], [0, s * 0.3, s * 0.5], [1.05, 1.28, 0.4], L)); o.lid = '#2b2930'; o.z = 0.42; break;
    case 'bunny': round(); h.add(...ears(() => group(F(pill(0.115, 0.5), C, [0, 0.2, 0], [0, 0, 0], [1, 1, 0.6]), m(pill(0.06, 0.42), pink, [0, 0.2, 0.075], [0, 0, 0], [1, 1, 0.5])), 0.2, 0.5, 0.14)); muzzle(); break;
    case 'penguin': round(); h.add(m(ball(0.42), mat('#fff'), [0, -0.05, 0.13], [0, 0, 0], [1, 0.95, 0.9]), m(cone(0.1, 0.22), mat('#ff9f1c'), [0, -0.08, 0.57], [Math.PI / 2, 0, 0])); Object.assign(o, { z: 0.44, eyeX: 0.18, lid: '#ffffff', mouthY: -0.2, mouthZ: 0.49, mouthW: 0.8 }); break;
    case 'alien': h.add(m(ball(0.52, 40), fur, [0, 0.04, 0], [0, 0, 0], [1.08, 1, 0.9])); h.add(...ears(() => group(m(cyl(0.02, 0.03, 0.34), fur), m(ball(0.075), glow(A, 1.2), [0, 0.2, 0])), 0.2, 0.62, 0.3)); Object.assign(o, { z: 0.42, iris: '#8e44ad', mouthY: -0.2, mouthZ: 0.43, fur: 0 }); break;
    case 'dino': round(1, 0.92, 0.95); h.add(m(ball(0.3), fur, [0, -0.15, 0.33], [0, 0, 0], [1.15, 0.75, 1])); for (const s of [-1, 1]) h.add(m(ball(0.022, 10), dark, [s * 0.09, -0.03, 0.605]));
      for (let i = 0; i < 4; i++) h.add(m(cone(0.1, 0.22, 4), mat(A), [0, 0.5 - i * i * 0.05, 0.12 - i * 0.18], [-0.25 - i * 0.42, 0, 0])); Object.assign(o, { eyeX: 0.23, eyeY: 0.12, iris: '#d98e04', fur: 0, mouthY: -0.17, mouthZ: 0.64 }); break;
    case 'monster': round(1.08, 0.96); h.add(...ears(() => m(cone(0.1, 0.32), mat('#fff3d0')), 0.32, 0.52, 0.45)); Object.assign(o, { eyeX: 0, eyeY: 0.1, cyclops: true, iris: '#2a9d8f', mouthY: -0.24, mouthZ: 0.5, mouthW: 1.15 }); break;
  }
  o.teeth = teeth; return { head: h, face: face(h, o) };
}

function accessorise(r, kind, A) {
  const gold = metal('#ffc83d'), H = r.head;
  switch (kind) {
    case 'cap': H.add(m(dome(0.53), mat(A), [0, 0.2, -0.06], [-0.22, 0, 0]), m(cyl(0.3, 0.3, 0.04), mat(shade(A, -0.2)), [0, 0.34, 0.4], [-0.12, 0, 0], [1, 1, 0.9])); break;
    case 'top_hat': H.add(m(cyl(0.46, 0.46, 0.05), mat(DARK), [0, 0.42, 0]), m(cyl(0.31, 0.28, 0.5), mat(DARK), [0, 0.68, 0]), m(cyl(0.292, 0.29, 0.1), mat(A), [0, 0.5, 0])); break;
    case 'crown': H.add(m(new THREE.CylinderGeometry(0.31, 0.28, 0.2, 28, 1, true), Object.assign(gold.clone(), { side: THREE.DoubleSide }), [0, 0.54, 0])); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; H.add(m(cone(0.075, 0.18, 12), gold, [Math.sin(a) * 0.29, 0.7, Math.cos(a) * 0.29]), m(ball(0.035, 12), glow(A, 0.5), [Math.sin(a) * 0.31, 0.54, Math.cos(a) * 0.31])); } break;
    case 'glasses': for (const s of [-1, 1]) H.add(m(ring(0.165, 0.022), mat(DARK), [s * 0.2, 0.05, 0.52])); H.add(m(cyl(0.018, 0.018, 0.1), mat(DARK), [0, 0.07, 0.53], [0, 0, Math.PI / 2])); break;
    case 'scarf': r.torso.add(m(ring(0.27, 0.095), mat(A), [0, 0.66, 0], [Math.PI / 2, 0, 0]), m(box(0.16, 0.42, 0.08), mat(A), [0.16, 0.42, 0.34], [0.05, 0, 0.12])); break;
    case 'cape': { const g = new THREE.CylinderGeometry(0.3, 0.62, 0.95, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76); r.cape = m(g, mat(A, { side: THREE.DoubleSide }), [0, -0.44, 0]); const p = at(group(r.cape), 0, 0.68, -0.06); r.torso.add(p); r.capePivot = p; break; }
    case 'space_helmet': H.add(m(ball(0.72, 40), new THREE.MeshPhysicalMaterial({ color: '#bfe8ff', roughness: 0.04, transparent: true, opacity: 0.2, depthWrite: false }), [0, 0.06, 0]), m(ring(0.4, 0.07), mat('#e8ecf5'), [0, -0.5, 0], [Math.PI / 2, 0, 0])); H.children.at(-2).castShadow = false; break;
    case 'backpack': r.torso.add(m(box(0.46, 0.52, 0.26, 0.1), mat(A), [0, 0.38, -0.36]), ...[-1, 1].map(s => m(ring(0.24, 0.03, Math.PI), mat(shade(A, -0.3)), [s * 0.2, 0.42, 0.02], [0, Math.PI / 2, Math.PI / 2]))); break;
  }
}

// Two-bone reach: turns shoulder and elbow so the hand lands on a point in the torso's space. Short arms may stretch a little.
function reach(from, to, k) {
  const T = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)), a = 0.26 * k, b = 0.25 * k, d = clamp(T.length(), 0.12, a + b - 0.004), bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  return { sh: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -a - b * Math.cos(bend), b * Math.sin(bend)).normalize(), T.normalize()), el: new THREE.Quaternion().setFromEuler(new THREE.Euler(-bend, 0, 0)), k };
}
/** Brush head at `tip`, handle running back along `dir`, bristles towards the face. */
function brushPose(tip, dir) {
  const y = new THREE.Vector3(...dir).normalize(), z = new THREE.Vector3(0, 0, -1).addScaledVector(y, y.z).normalize(), x = new THREE.Vector3().crossVectors(y, z);
  return { hand: tip.map((v, i) => v - y.getComponent(i) * 0.5), rot: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) };
}

/** Procedural character. Every pose is a pure function of time, so frames can render in any order. */
export class Character {
  constructor(c) {
    const { kind, color: C, accent: A } = c; this.c = c; this.seed = [...c.id].reduce((a, x) => a * 31 + x.charCodeAt(0) | 0, 7);
    const outfit = c.outfit ?? 'none', dressed = outfit !== 'none', plush = FURRY.has(kind), animal = !['human', 'robot'].includes(kind), long = ['pajamas', 'hoodie'].includes(outfit);
    const F = (g, col, p, q, s, o) => plush ? furry(g, col, p, q, s, o) : m(g, col, p, q, s), shell = mat(C, { roughness: 0.3, metalness: 0.35 });
    const main = kind === 'human' ? (dressed ? C : A) : kind === 'robot' ? shell : C, limb = kind === 'panda' ? '#2b2930' : main, hand = kind === 'human' ? C : limb, foot = kind === 'human' ? '#ffffff' : kind === 'penguin' ? '#ff9f1c' : limb, trouser = kind === 'human' ? '#34405e' : limb;
    const r = this, k = plush ? 1.3 : 1; r.root = group(); r.hips = at(group(), 0, 0.5, 0); r.torso = group(); r.root.add(r.hips); r.hips.add(r.torso);
    if (!dressed) r.torso.add(kind === 'robot' ? m(box(0.74, 0.72, 0.52, 0.14), main, [0, 0.32, 0]) : F(pill(0.34, 0.24), main, [0, 0.31, 0], [0, 0, 0], [1, 1, 0.88]));
    else r.torso.add(F(ball(0.2, 20), hand, [0, 0.6, 0.06], [0, 0, 0], [1, 0.6, 0.9])); // neck
    if (animal && !dressed) r.torso.add(F(ball(0.3, 36), kind === 'panda' || kind === 'penguin' ? '#ffffff' : '#' + shade(C, 0.6).getHexString(), [0, 0.28, 0.125], [0, 0, 0], [0.92, 1.1, 0.78], { len: 0.03, density: 115 }));
    if (kind === 'robot' && !dressed) r.torso.add(m(ball(0.1), glow(A, 1.3), [0, 0.42, 0.25], [0, 0, 0], [1, 1, 0.4]));
    const b = buildHead(kind, C, A, c.teeth); r.head = b.head; r.face = b.face; r.neck = at(group(b.head), 0, 0.72, 0); b.head.position.y = plush ? 0.42 : 0.36; if (plush) b.head.scale.setScalar(1.2); r.torso.add(r.neck);
    r.arms = [-1, 1].map(s => { const sh = at(group(), s * 0.35, 0.52, 0), el = at(group(), 0, -0.26, 0); sh.add(el); if (!dressed) sh.add(F(pill(0.092 * k, 0.2), limb, [0, -0.13, 0])); el.add(F(pill(0.085 * k, 0.16), kind === 'human' ? C : limb, [0, -0.1, 0]), F(ball(0.115 * k), hand, [0, -0.25, 0]), F(ball(0.05 * k, 14), hand, [-s * 0.085 * k, -0.2, 0.05], [0, 0, -s * 0.6], [0.8, 1.35, 0.9])); r.torso.add(sh); return { sh, el, s }; });
    r.legs = [-1, 1].map(s => { const hp = at(group(), s * (plush ? 0.205 : 0.17), 0.04, 0), kn = at(group(), 0, -0.23, 0); hp.add(kn); if (!long) hp.add(F(pill(0.115 * k, 0.15), trouser, [0, -0.1, 0])); if (!long || !plush) kn.add(F(pill(0.105 * k, 0.1), long ? hand : trouser, [0, -0.07, 0])); kn.add(F(ball(0.15 * k), foot, [0, -0.205, 0.06], [0, 0, 0], plush ? [0.95, 0.66, 1.2] : [0.9, 0.6, 1.3])); r.hips.add(hp); return { hp, kn, s }; });
    if (dressed) dress(r, outfit, A, c.pattern ?? 'plain');
    const tail = { cat: [0.055, 0.6, 1.0], fox: [0.15, 0.42, 0.9], dog: [0.07, 0.3, 0.8], bunny: [0.12, 0.02, 1.5], bear: [0.1, 0.02, 1.5], panda: [0.1, 0.02, 1.5], dino: [0.16, 0.5, 1.9], monster: [0.08, 0.4, 1.2] }[kind];
    if (tail) { r.tail = at(group(F(pill(tail[0], tail[1]), limb, [0, tail[1] / 2, 0], [0, 0, 0], 1)), 0, 0.1, -0.26); r.tail.userData.rx = -tail[2]; if (kind === 'fox') r.tail.add(F(ball(0.15), '#ffffff', [0, 0.46, 0], [0, 0, 0], 1)); r.torso.add(r.tail); }
    if (c.teeth) { // toothbrush, foam and the sparkle on a clean smile
      r.brush = buildProp('toothbrush', '#2f8cff'); r.brush.children.forEach(x => { x.position.y -= 0.16; }); r.torso.add(r.brush); const M = mat('#ffffff', { roughness: 0.35, emissive: '#dff4ff', emissiveIntensity: 0.25 }), q = rng(3);
      r.foam = at(group(...Array.from({ length: 30 }, (_, i) => { const a = -0.3 + i / 29 * (Math.PI + 0.6), b = m(ball(0.013 + q() ** 2 * 0.036, 12), M, [Math.cos(a) * (0.128 + q() * 0.05), -0.02 - Math.sin(a) * (0.108 + q() * 0.05), 0.012 + q() * 0.02]); b.castShadow = false; b.userData.q = q(); return b; })), 0, -0.17, 0.525); r.head.add(r.foam);
      const G = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, d = i % 2 ? 0.13 : 1; G[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } const gm = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, side: THREE.DoubleSide });
      r.glints = [[0.07, -0.19, 0.66, 0.24], [-0.13, -0.15, 0.66, 0.16], [0.2, -0.31, 0.62, 0.11], [-0.26, -0.27, 0.64, 0.11]].map(([x, y, z, k]) => { const g = new THREE.Mesh(new THREE.ShapeGeometry(G), gm); g.position.set(x, y, z); g.userData.k = k; r.head.add(g); return g; });
    }
    accessorise(r, c.accessory, A); r.root.scale.setScalar(c.size * (plush ? 0.9 : 1));
  }

  #pose(w, action, talk, still) {
    const r = this, S = Math.sin; r.wave = 0;
    // defaults
    let y = 0, hipX = 0, hipZ = 0, tx = 0, ty = S(w * 0.9) * 0.05, tz = 0, hx = S(w * 1.1) * 0.04, hy = S(w * 0.7) * 0.12, hz = S(w * 0.8) * 0.03, sq = 1 + S(w * 2.4) * 0.012, spin = 0;
    let ik = null, brush = null, armK = 1; const arm = [[0.05, 0.16, -0.25], [0.05, 0.16, -0.25]], leg = [[0, 0], [0, 0]]; // [swing, outward, elbow], [swing, knee]
    const gait = (f, a, k, lean, bob) => { const p = w * f; leg[0] = [S(p) * a, Math.max(0, S(p - 1.2)) * k]; leg[1] = [-S(p) * a, Math.max(0, -S(p - 1.2)) * k]; arm[0] = [-S(p) * a, 0.18, -0.4 - lean * 2]; arm[1] = [S(p) * a, 0.18, -0.4 - lean * 2]; y = Math.abs(S(p)) * bob; tx = lean; tz = S(p) * 0.05; hx -= lean * 0.7; };
    switch (action) {
      case 'talk': break; // gestures added below
      case 'walk': gait(7, 0.6, 0.7, 0.06, 0.05); break;
      case 'run': gait(13, 1.05, 1.3, 0.24, 0.13); break;
      case 'jump': { const p = (w * 1.25) % 1, a = Math.max(0, S(clamp((p - 0.2) / 0.65) * Math.PI)); y = a * 0.75; sq = p < 0.2 ? 1 - 0.16 * S(p / 0.2 * Math.PI) : 1 + a * 0.07; for (const i of [0, 1]) { arm[i] = [0, lerp(0.3, 2.5, a), -0.2]; leg[i] = [-a * 0.5, a * 0.9]; } break; }
      case 'wave': if (still) armK = 1.3; arm[1] = [-0.2, still ? 1.95 : 2.35, -0.25 + S(w * 9) * 0.1]; r.wave = S(w * 9) * 0.45; hz += 0.08; break;
      case 'dance': { const p = w * 6.2; y = Math.abs(S(p)) * 0.1; tz = S(p) * 0.16; ty = S(p / 2) * 0.45; hz = -S(p) * 0.18; arm[0] = [-0.7 - S(p) * 0.7, 0.7 + S(p) * 0.4, -1.2]; arm[1] = [-0.7 + S(p) * 0.7, 0.7 - S(p) * 0.4, -1.2]; leg[0] = [-Math.max(0, S(p)) * 0.5, Math.max(0, S(p)) * 0.8]; leg[1] = [-Math.max(0, -S(p)) * 0.5, Math.max(0, -S(p)) * 0.8]; break; }
      case 'point': arm[1] = [-1.35 + S(w * 3) * 0.05, 0.75, -0.05]; ty += 0.12; hy += 0.2; break;
      case 'present': for (const i of [0, 1]) arm[i] = [-0.25 + S(w * 1.7 + i) * 0.08, 1.32 + S(w * 2.1 + i * 0.6) * 0.08, -0.25]; hz += 0.13; break;
      case 'think': arm[1] = [-1.05, -0.12, -1.95]; arm[0] = [-0.55, -0.1, -1.35]; hz = 0.14 + S(w) * 0.04; hx = -0.1; hy = 0.22; break;
      case 'celebrate': y = Math.abs(S(w * 6)) * 0.26; for (const i of [0, 1]) arm[i] = [S(w * 12 + i) * 0.12, 2.5 + S(w * 12) * 0.15, -0.2]; hx = -0.14; break;
      case 'sad': tx = 0.16; hx = 0.38 + S(w) * 0.04; hy *= 0.4; arm[0] = arm[1] = [-0.12, 0.05, -0.1]; break;
      case 'scared': tx = -0.08; tz = S(w * 45) * 0.014; hy = S(w * 38) * 0.03; for (const i of [0, 1]) arm[i] = [-1.45, -0.1, -1.75]; leg[0] = leg[1] = [-0.15, 0.3]; y = -0.02; break;
      case 'sleep': hipX = -Math.PI / 2; y = -0.18; hx = 0.05; hy = 0.3; sq = 1 + S(w * 1.6) * 0.03; arm[0] = arm[1] = [0, 0.35, -0.3]; ty = 0; break;
      case 'fly': y = 0.75 + S(w * 2.2) * 0.12; hipX = 0.75; hx = -0.6; arm[0] = [-0.1, 0.35, -0.1]; arm[1] = [-2.85, 0.05, 0]; leg[0] = [0.15 + S(w * 6) * 0.08, 0.15]; leg[1] = [0.15 - S(w * 6) * 0.08, 0.25]; break;
      case 'float': y = 0.5 + S(w * 1.5) * 0.16; tz = S(w * 0.9) * 0.14; spin = S(w * 0.5) * 0.35; for (const i of [0, 1]) { arm[i] = [S(w + i * 2) * 0.35 - 0.2, 0.95 + S(w * 1.2 + i) * 0.2, -0.4]; leg[i] = [S(w * 1.1 + i * 2) * 0.35 - 0.2, 0.5]; } break;
      case 'stretch': for (const i of [0, 1]) arm[i] = [S(w * 5 + i) * 0.05, 2.1 + S(w * 2.2) * 0.14, -0.3]; hx = -0.16; armK = 1.25; sq = 1.05 + S(w * 2.2) * 0.015; tz = S(w * 1.4) * 0.09; ty = 0; hy *= 0.3; break;
      case 'rub_eyes': hx = 0.34; hy = S(w * 7) * 0.05; ik = [-1, 1].map(s => ({ to: [s * (0.29 + S(w * 14 + s) * 0.03), 1.1 + Math.cos(w * 14 + s) * 0.035, 0.66], k: 1.55 })); break;
      case 'smell': hx = -0.06; hy = 0.06; tx = -0.05; ik = [null, { to: [0.13, 0.74, 0.72], k: 1.2 }]; arm[0] = [-0.1, 0.7, -0.6]; break;
      case 'brush': case 'brush_back': { const back = action === 'brush_back', p = S(w * 11), side = back ? 0.17 : 0.03; hx = back ? -0.06 : 0.02 + S(w * 5.5) * 0.015; hy = back ? -0.3 : 0; hz = back ? 0.1 : S(w * 2) * 0.03; tz = S(w * 2.75) * 0.03; const M = [side + p * (back ? 0.03 : 0.06), 0.925 + (back ? p * 0.02 : S(w * 2.1) * 0.022), 0.7 - (back ? 0.03 : 0)], D = back ? [-0.8, 0.42, 0.12] : [-0.86, 0.42, 0.28]; brush = brushPose(M, D); ik = [null, { to: brush.hand, k: 1.2 }]; arm[0] = [-0.35, 0.25, -1.0 + S(w * 5.5) * 0.08]; break; }
      case 'sing': { const p = w * TAU; y = Math.abs(S(p)) * 0.09; tz = S(p) * 0.12; ty = S(p / 2) * 0.3; hz = -S(p) * 0.12; hx = -0.04; brush = brushPose([0.1, 0.74, 0.86], [-0.2, 0.75, 0.55]); ik = [null, { to: brush.hand, k: 1.15 }]; arm[0] = [-0.2, 1.5 + S(p) * 0.55, -0.35]; leg[0] = [-Math.max(0, S(p)) * 0.5, Math.max(0, S(p)) * 0.8]; leg[1] = [-Math.max(0, -S(p)) * 0.5, Math.max(0, -S(p)) * 0.8]; break; }
      case 'show': { const q = S(w * 3) * 0.05; brush = brushPose([0.62 + q, 1.12, 0.62], [0.1 + q, 1, 0.12]); ik = [null, { to: brush.hand, k: 1.15 }]; arm[0] = [-0.15, 0.35, -0.5]; hz = -0.06; hy *= 0.4; break; }
      case 'spit': tx = 0.3; hx = 0.1; hy = 0; hz = 0; ty = 0; arm[0] = arm[1] = [-0.75, 0.25, -0.5]; break;
      case 'sit': y = -0.3; for (const i of [0, 1]) { leg[i] = [-1.5, 0.15]; arm[i] = [-0.45, 0.12, -0.6]; } break;
    }
    if (!still && talk > 0.02 && ['idle', 'talk', 'sit', 'float'].includes(action) || action === 'talk') { arm[0] = [-0.5 + S(w * 3.1) * 0.25, 0.3, -1.1 + S(w * 4.3) * 0.35]; arm[1] = [-0.5 + S(w * 2.7 + 2) * 0.3, 0.3, -1.1 + S(w * 3.7 + 1) * 0.4]; }
    hx -= talk * 0.07;
    return { v: { y, hipX, hipZ, tx, ty, tz, hx, hy, hz, sq, spin, l0: leg[0][0], l1: leg[0][1], l2: leg[1][0], l3: leg[1][1] }, brush,
      arms: [0, 1].map(i => { const s = i ? 1 : -1; if (ik?.[i]) return reach([s * 0.35, 0.52, 0], ik[i].to, ik[i].k); return { sh: new THREE.Quaternion().setFromEuler(new THREE.Euler(arm[i][0], 0, s * arm[i][1])), el: new THREE.Quaternion().setFromEuler(new THREE.Euler(arm[i][2], 0, i ? r.wave : 0)), k: armK }; }) };
  }

  /** `was` and `mix` blend out of the previous action; `still` keeps the hands out of automatic talking gestures. */
  update(t, { action, emotion, talk, was, mix = 1, still, look = [0, 0], foam = 0, shine = 0, holding = false }) {
    const r = this, S = Math.sin, w = still ? t : t + (Math.abs(r.seed) % 100) / 16; let p = r.#pose(w, action, talk, still);
    if (was && mix < 1) { const q = r.#pose(w, was.action, talk, still), e = ease(mix); for (const k in p.v) p.v[k] = lerp(q.v[k], p.v[k], e); p.arms.forEach((a, i) => { a.sh = q.arms[i].sh.slerp(a.sh, e); a.el = q.arms[i].el.slerp(a.el, e); a.k = lerp(q.arms[i].k, a.k, e); }); p.was = q.brush; p.mix = e; }
    const v = p.v; r.hips.position.y = 0.5 + v.y; r.hips.rotation.set(v.hipX, v.spin, v.hipZ); r.torso.rotation.set(v.tx, v.ty, v.tz); r.torso.scale.set(2 - v.sq, v.sq, 2 - v.sq); r.neck.rotation.set(v.hx + look[1], v.hy + look[0], v.hz);
    r.arms.forEach((a, i) => { a.sh.quaternion.copy(p.arms[i].sh); a.el.quaternion.copy(p.arms[i].el); a.sh.scale.setScalar(p.arms[i].k); });
    r.legs.forEach((l, i) => { l.hp.rotation.x = v[i ? 'l2' : 'l0']; l.kn.rotation.x = v[i ? 'l3' : 'l1']; });
    if (r.tail) r.tail.rotation.set(r.tail.userData.rx + S(w * 2) * 0.08, 0, S(w * (action === 'celebrate' ? 12 : 3.5)) * 0.35);
    if (r.capePivot) r.capePivot.rotation.x = { run: 0.75, fly: 0.35, walk: 0.25 }[action] ?? 0.06 + S(w * 2.5) * 0.04;
    if (r.brush) { // in the fist by default, or aimed at the mouth
      const { sh, el } = r.arms[1]; sh.updateMatrix(); el.updateMatrix(); const M = sh.matrix.clone().multiply(el.matrix), pos = new THREE.Vector3(0, -0.25, 0.02).applyMatrix4(M), rot = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(M)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, -Math.PI / 2 + 0.25)));
      const to = p.brush?.rot ?? rot, from = p.mix === undefined ? to : p.was?.rot ?? rot; r.brush.quaternion.copy(from).slerp(to, p.mix ?? 1); r.brush.position.copy(pos); r.brush.visible = holding;
      r.foam.visible = foam > 0.02; r.foam.children.forEach((b, i) => b.scale.setScalar(Math.max(0.001, clamp(foam * 1.6 - b.userData.q * 0.6) * (1 + S(w * 5 + i * 1.7) * 0.13))));
      r.glints.forEach((g, i) => { const u = Math.max(0, S(w * 2.6 - i * 1.5)) ** 3 * shine; g.visible = u > 0.02; g.scale.setScalar(Math.max(0.001, g.userData.k * u)); g.rotation.z = w * 0.5 + i; });
    }
    const mouth = { brush: 0.75, brush_back: 0.9, spit: 0.45 }[action], sleepy = action === 'sleep' ? 'sleepy' : emotion;
    this.#emote(w, sleepy, mouth ? mouth + talk * 0.15 : talk, was && mix < 1 ? was.emotion : sleepy, ease(mix)); r.face.mouth.scale.setScalar(r.face.width * (mouth || shine > 0.3 ? 1.22 : 1));
  }

  #emote(w, e, talk, from = e, k = 1) {
    const { eyes, brows, smile, open, teeth } = this.face, bp = (w * 0.31 + Math.floor(w * 0.31) * 0.37) % 1 / 0.06, shut = bp < 1 ? Math.min(1, Math.sin(bp * Math.PI) * 1.4) : 0, blinking = shut > 0.6;
    const mixed = f => lerp(f(from), f(e), k), lid0 = mixed(x => ({ surprised: -1.25, scared: -1.2, sad: -0.62, angry: -0.5, sleepy: 1.05, yawn: 0.85, happy: -1.02, neutral: -0.98 })[x]), lid = lerp(lid0, 1.15, shut);
    const gx = Math.sin(w * 0.7) * 0.14, gy = Math.sin(w * 0.43 + 1) * 0.07;
    for (const { userData: d } of eyes) {
      if (d.flat) { d.flat.scale.y = e === 'sleepy' || blinking ? 0.12 : { surprised: 1.3, scared: 1.25, angry: 0.75 }[e] ?? 1; continue; }
      d.orb.rotation.set(gy, gx - d.s * 0.22, 0); d.lid.rotation.set(lid, 0, 0);
      const tilt = { sad: 0.22, scared: 0.12, angry: -0.3 }[e] ?? 0; d.lid.rotation.z = -d.s * tilt;
    }
    const B = { surprised: [0.06, 0], scared: [0.045, 0.3], sad: [0, 0.35], angry: [-0.05, -0.42], sleepy: [-0.03, 0.1], happy: [0.02, 0], neutral: [0, 0], yawn: [0.05, 0.12] }, dy = mixed(x => B[x][0]), tilt = mixed(x => B[x][1]);
    brows.forEach((b, i) => { b.userData.y ??= b.position.y; b.position.y = b.userData.y + dy; b.rotation.z = brows.length === 1 ? 0 : (i ? -1 : 1) * tilt; });
    const down = ['sad', 'angry', 'scared'].includes(e), o = Math.max(talk, mixed(x => ({ happy: 0.55, surprised: 0.7, scared: 0.4, yawn: 1.15 })[x] ?? 0));
    open.visible = o > 0.12; smile.visible = !open.visible;
    open.scale.set(mixed(x => x === 'happy' ? 1.05 : x === 'surprised' ? 0.62 : 0.8) + (1 - o) * 0.1, 0.25 + o * 0.85, 1); open.children[2].visible = !down && e !== 'surprised' && e !== 'yawn';
    if (teeth) teeth.scale.set(1.12, Math.min(1.15, 0.75 / open.scale.y + 0.15), 1); // teeth keep their shape while the jaw moves
    smile.rotation.z = (down ? Math.PI / 2 : -Math.PI / 2) - 1.1; smile.position.y = down ? -0.13 : 0.085;
  }
}

/** A rigged .glb from assets/models. Uses whichever of its clips best matches the action. */
export class ModelCharacter {
  constructor(c, gltf, clone) {
    const o = clone(gltf.scene); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), k = 2.1 / (b.max.y - b.min.y);
    o.scale.multiplyScalar(k); o.position.y -= b.min.y * k; o.traverse(x => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; } });
    this.root = group(o); this.root.scale.setScalar(c.size); this.mixer = new THREE.AnimationMixer(o); this.clips = gltf.animations;
    this.jaws = []; o.traverse(x => { for (const [n, i] of Object.entries(x.morphTargetDictionary ?? {})) if (/jaw_?open|mouth_?open|viseme_aa|^a{1,2}$/i.test(n)) this.jaws.push([x, i]); });
  }
  update(t, { action, talk }) {
    for (const [x, i] of this.jaws) x.morphTargetInfluences[i] = talk;
    const alt = { talk: ['talk', 'yes', 'gesture', 'idle'], celebrate: ['celebrat', 'cheer', 'thumbs', 'dance', 'jump'], run: ['run', 'sprint', 'walk'], sleep: ['sleep', 'death'], sit: ['sit'], sad: ['sad', 'no'], point: ['point', 'punch'], walk: ['walk'], fly: ['fly', 'jump'], float: ['float', 'idle'] }[talk > 0.02 && action === 'idle' ? 'talk' : action] ?? [action];
    const find = k => this.clips.find(c => c.name.toLowerCase().includes(k));
    const clip = [...alt, 'idle'].map(find).find(Boolean) ?? this.clips[0];
    if (!clip) return;
    if (clip !== this.current) { this.mixer.stopAllAction(); this.mixer.clipAction(clip).play(); this.current = clip; }
    this.mixer.setTime(t % clip.duration);
  }
}
