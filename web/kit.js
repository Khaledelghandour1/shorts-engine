import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE };
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const backOut = t => { t = clamp(t) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t ** 2; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...o });
export const glow = (color, i = 1.2) => mat(color, { emissive: color, emissiveIntensity: i });
export const metal = color => mat(color, { roughness: 0.28, metalness: 0.75 });

/** mesh helper: m(geometry, material|colour, [x,y,z], [rx,ry,rz], scale) */
export function m(geo, material, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const o = new THREE.Mesh(geo, material.isMaterial ? material : mat(material));
  o.position.set(...p); o.rotation.set(...r); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s);
  o.castShadow = o.receiveShadow = true; return o;
}
export const group = (...c) => { const g = new THREE.Group(); if (c.length) g.add(...c); return g; };
export const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
export const ball = (r, d = 28) => new THREE.SphereGeometry(r, d, d * 0.75 | 0);
export const dome = r => new THREE.SphereGeometry(r, 28, 14, 0, TAU, 0, Math.PI / 2);
export const box = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2));
export const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
export const cone = (r, h, n = 24) => new THREE.ConeGeometry(r, h, n);
export const pill = (r, h) => new THREE.CapsuleGeometry(r, h, 8, 20);
export const ring = (r, t, arc = TAU) => new THREE.TorusGeometry(r, t, 12, 36, arc);
export const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 36);
export function extrude(draw, depth = 0.2, bevel = 0.05) {
  const s = new THREE.Shape(); draw(s);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 20 });
  g.center(); return g;
}
export const shade = (c, k) => { const x = new THREE.Color(c); return k > 0 ? x.lerp(new THREE.Color('#fff'), k) : x.multiplyScalar(1 + k); };
