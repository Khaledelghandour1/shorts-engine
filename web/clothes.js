import { THREE, TAU, m, group, at, mat, ball, box, cyl, ring, lathe, pill, rng, shade } from './kit.js';

const cache = {};
function fabric(color, pattern) { // one tile covers 0.5 x 0.5 units of cloth
  const key = color + pattern; if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rng(5);
  g.fillStyle = color; g.fillRect(0, 0, 512, 512); g.fillStyle = g.strokeStyle = '#fbfbff';
  const spots = [[90, 110, 52], [330, 60, 38], [230, 250, 46], [440, 260, 54], [80, 390, 40], [330, 440, 50]];
  if (pattern === 'stripes') for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 40, 512);
  else if (pattern !== 'plain') for (const [x, y, s] of spots) { g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.7); g.beginPath();
    if (pattern === 'dots') g.arc(0, 0, s * 0.6, 0, TAU);
    else if (pattern === 'hearts') { g.moveTo(0, s * 0.8); g.bezierCurveTo(-s * 1.5, -s * 0.2, -s * 0.8, -s * 1.2, 0, -s * 0.4); g.bezierCurveTo(s * 0.8, -s * 1.2, s * 1.5, -s * 0.2, 0, s * 0.8); }
    else for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? s * 0.46 : s; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    g.closePath(); g.lineWidth = 9; g.lineJoin = 'round'; g.fill(); g.stroke(); g.restore(); }
  const b = document.createElement('canvas'); b.width = b.height = 256; const h = b.getContext('2d'), d = h.createImageData(256, 256); // woven felt bump
  for (let i = 0; i < 65536; i++) { const v = 120 + r() * 90 + ((i % 4 < 2) !== ((i >> 8) % 4 < 2) ? 30 : 0); d.data.set([v, v, v, 255], i * 4); } h.putImageData(d, 0, 0);
  return cache[key] = { map: c, bump: b };
}
const tex = (canvas, x, y, color) => { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };

/** Dresses a rig. Returns true for the parts the outfit covers, so the body underneath can be skipped. */
export function dress(r, outfit, color, pattern) {
  const f = fabric(color, pattern), white = mat('#f7f7fb', { roughness: 0.9 });
  const cloth = (x, y) => mat('#ffffff', { map: tex(f.map, x, y, true), bumpMap: tex(f.bump, x * 2, y * 2), bumpScale: 0.6, roughness: 1, side: THREE.DoubleSide });
  const trim = (rad, y, t = 0.017, sz = 1) => m(ring(rad, t), white, [0, y, 0], [Math.PI / 2, 0, 0], [1, sz, 1]);
  const D = 0.9, prof = [[0.1, 0.665], [0.2, 0.655], [0.29, 0.6], [0.345, 0.5], [0.37, 0.36], [0.395, 0.2], [0.42, 0.04], [0.4, 0.035]];
  const zAt = y => { for (let i = 1; i < prof.length; i++) if (y >= prof[i][1]) { const [a, b] = [prof[i - 1], prof[i]], k = (y - b[1]) / (a[1] - b[1]); return (b[0] + (a[0] - b[0]) * k) * D; } return 0.4 * D; };
  r.torso.add(m(new THREE.LatheGeometry(new THREE.CatmullRomCurve3(prof.slice().reverse().map(([x, y]) => new THREE.Vector3(x, y, 0))).getSpacedPoints(28).map(v => new THREE.Vector2(v.x, v.y)), 48), cloth(5, 1.9), [0, 0, 0], [0, 0, 0], [1, 1, D]), trim(0.42, 0.045, 0.017, D));
  const long = outfit === 'pajamas' || outfit === 'hoodie';
  if (outfit === 'pajamas') { // button placket, collar and pocket
    const pts = [0.56, 0.45, 0.3, 0.15, 0.05].map(y => new THREE.Vector3(0.035, y, zAt(y) + 0.006)); r.torso.add(m(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.013, 8), white));
    for (const y of [0.42, 0.28, 0.14]) { const b = at(group(m(cyl(0.032, 0.032, 0.016), white, [0, 0, 0], [Math.PI / 2, 0, 0])), 0.085, y, zAt(y) + 0.008); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add(m(ball(0.004, 6), '#77809a', [i * 0.009, j * 0.009, 0.01])); r.torso.add(b); }
    for (const s of [-1, 1]) { const sh = new THREE.Shape(); sh.moveTo(0.015, 0.02); sh.lineTo(0.2, 0.05); sh.lineTo(0.25, -0.05); sh.lineTo(0.165, -0.09); sh.lineTo(0.145, -0.05); sh.lineTo(0.05, -0.17); sh.closePath();
      const e = (d, b) => new THREE.ExtrudeGeometry(sh, { depth: d, bevelSize: b, bevelThickness: 0.006, bevelSegments: 2 });
      const c = at(group(m(e(0.012, 0.004), mat(color, { roughness: 1 }), [0, 0, 0.008]), m(e(0.008, 0.015), white)), 0.03, 0.565, zAt(0.515) + 0.035); c.scale.x = s; c.rotation.set(-0.34, s * 0.5, 0); if (s < 0) c.children.forEach(x => { x.material = x.material.clone(); x.material.side = THREE.DoubleSide; }); r.torso.add(c); }
    r.torso.add(at(group(m(box(0.13, 0.14, 0.02, 0.01), mat(shade(color, 0.08), { roughness: 1 })), m(box(0.135, 0.014, 0.026, 0.006), white, [0, 0.06, 0])), Math.sin(0.66) * 0.392, 0.3, Math.cos(0.66) * 0.392 * D + 0.012)); r.torso.children.at(-1).rotation.y = 0.7;
  }
  if (outfit === 'hoodie') r.torso.add(m(ring(0.26, 0.085), mat(shade(color, -0.1), { roughness: 1 }), [0, 0.63, -0.06], [Math.PI / 2 - 0.25, 0, 0]), m(box(0.36, 0.17, 0.05, 0.05), mat(shade(color, -0.12), { roughness: 1 }), [0, 0.17, zAt(0.17) - 0.005], [-0.08, 0, 0]), ...[-1, 1].map(s => m(cyl(0.01, 0.01, 0.17), white, [s * 0.07, 0.47, zAt(0.47) + 0.015], [-0.2, 0, 0])));
  for (const a of r.arms) { a.sh.add(m(ball(0.15), cloth(2, 1), [0, -0.01, 0]), m(new THREE.CylinderGeometry(0.15, 0.178, 0.25, 28, 1, true), cloth(2, 0.5), [0, -0.13, 0]), trim(0.178, -0.25, 0.015)); }
  if (long) {
    r.hips.add(m(ball(0.35), cloth(4, 1.4), [0, 0.02, 0], [0, 0, 0], [1.08, 0.62, 0.98]));
    for (const l of r.legs) { l.hp.add(m(new THREE.CylinderGeometry(0.185, 0.2, 0.26, 28, 1, true), cloth(2, 0.5), [0, -0.11, 0])); l.kn.add(m(cyl(0.212, 0.212, 0.085, 28), cloth(2, 0.17), [0, -0.035, 0]), trim(0.214, 0.01, 0.014)); }
  }
}
