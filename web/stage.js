import { THREE, TAU, clamp, lerp, ease, backOut, group } from './kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Character, ModelCharacter } from './characters.js';
import { buildProp } from './props.js';
import { buildWorld } from './worlds.js';
import { buildEffect } from './effects.js';

const SLOT = { center: [0, 0, 0], left: [-0.92, 0, 0], right: [0.92, 0, 0], front_left: [-0.85, 0, 1.2], front_right: [0.85, 0, 1.2], back: [0, 0, -2], back_left: [-1.5, 0, -1.8], back_right: [1.5, 0, -1.8], above: [0, 2.55, 0], above_left: [-0.95, 2.3, -0.2], above_right: [0.95, 2.3, -0.2] };
const FOV = 42, HALF = Math.tan(FOV / 2 * Math.PI / 180) * 9 / 16; // half screen width per unit of distance

export const loadModels = async cast => {
  const out = {}, L = new GLTFLoader();
  for (const c of cast) if (c.model) out[c.model] ??= await L.loadAsync('/assets/models/' + encodeURIComponent(c.model));
  return out;
};

/** Builds one scene and exposes update(t) where t is seconds since the scene began. */
export class Stage {
  constructor(job, index, models) {
    const sc = job.scenes[index]; this.sc = sc; this.dur = sc.duration; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(FOV, 9 / 16, 0.1, 160);
    this.speed = sc.actors.some(a => a.action === 'run') ? 5.5 : sc.actors.some(a => a.action === 'walk') ? 1.9 : 0;
    // same environment keeps the same layout across scenes
    const seed = [...sc.environment].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 11);
    this.world = buildWorld(sc.environment, sc.time, sc.environment === 'studio' ? index : seed, this.speed); this.scene.add(this.world.root); this.scene.fog = this.world.fog;
    this.actors = sc.actors.map((a, i) => {
      const c = job.cast.find(x => x.id === a.id), ch = c.model ? new ModelCharacter(c, models[c.model], clone) : new Character(c);
      const p = SLOT[a.position], moving = ['walk', 'run', 'fly'].includes(a.action), two = sc.actors.length > 1;
      const yaw = moving ? 0.95 : two ? clamp(-p[0] * 0.5, -0.5, 0.5) : p[0] ? -p[0] * 0.25 : 0; // turn towards the group
      this.scene.add(ch.root); return { a, ch, p, yaw, size: c.size, delay: i * 0.12 };
    });
    const tall = Math.max(0, ...this.actors.map(x => (2.35 + ({ none: 0, top_hat: 0.5, crown: 0.4, cap: 0.15 }[job.cast.find(c => c.id === x.a.id).accessory] ?? 0)) * x.size));
    this.props = sc.props.map((p, i) => { const o = buildProp(p.kind, p.color), pivot = group(o); pivot.scale.setScalar(p.scale); this.scene.add(pivot); return { p, o, pivot, at: SLOT[p.position].map((v, k) => k === 1 && v ? Math.max(v, SLOT[p.position][0] ? tall * 0.84 : tall + 0.2) : v), i, base: p.scale }; });
    this.fx = buildEffect(sc.effect, index + 5, sc.fx); if (this.fx) this.scene.add(this.fx.root);
    this.#frame();
  }

  #frame() {
    const { sc } = this, speaker = this.actors.find(x => x.a.id === sc.speaker), A = this.actors;
    let half = 0.75, top = 1.6;
    const lift = a => ({ fly: 0.6, float: 0.5, jump: 0.55, celebrate: 0.35 })[a.a.action] ?? 0;
    for (const x of A) { half = Math.max(half, Math.abs(x.p[0]) + 0.62 * x.size + ({ fly: 0.7, sleep: 0.35 }[x.a.action] ?? 0)); top = Math.max(top, 2.35 * x.size + lift(x)); }
    for (const x of this.props) { half = Math.max(half, (Math.abs(x.at[0]) + 0.5 * x.base) * (x.at[2] < -1 ? 0.8 : 1)); top = Math.max(top, x.at[1] + x.base * 1.05); }
    const need = Math.max(half / HALF, top / 2 / Math.tan(FOV / 2 * Math.PI / 180) / (sc.headline ? 0.45 : 0.56)) + 0.4;
    this.dist = { wide: need * 1.28, medium: need, close_up: need, low_angle: need * 1.05, high_angle: need * 1.12 }[sc.shot];
    this.target = new THREE.Vector3(0, top * 0.5, 0); this.height = { low_angle: 0.45, high_angle: top * 0.5 + this.dist * 0.42 }[sc.shot] ?? top * 0.5 + 0.55;
    const hero = speaker ?? (A.length === 1 && !this.props.length ? A[0] : null);
    if (sc.shot === 'close_up' && hero) { const y = 1.55 * hero.size + lift(hero) * 0.6; this.target.set(hero.p[0], y - 0.1, hero.p[2]); this.dist = 3.1 * Math.max(0.85, hero.size); this.height = y + 0.15; this.close = true; }
  }

  // ---- hand-directed scenes: timed keys for actors and props, explicit camera shots ----
  #at(keys, t, field, start, move) { // value of a moving field: each key glides from the one before it
    let v = start; for (const k of keys) { if (t < k.at) break; if (k[field] === undefined) continue; const e = ease((t - k.at) / Math.max(0.001, k.move ?? move)); v = Array.isArray(v) ? v.map((x, i) => lerp(x, k[field][i], e)) : lerp(v, k[field], e); } return v;
  }
  #direct(t, env) {
    const S = Math.sin;
    for (const { a, ch, p, size } of this.actors) {
      const K = a.keys ?? [{ at: 0 }], i = Math.max(0, K.findLastIndex(k => t >= k.at)), state = n => { const q = { action: a.action, emotion: a.emotion, holding: false }; for (const k of K.slice(0, n + 1)) for (const f of ['action', 'emotion', 'holding']) if (k[f] !== undefined) q[f] = k[f]; return q; };
      const now = state(i), was = i ? state(i - 1) : null, first = K[0], pos = this.#at(K, t, 'pos', first.pos ?? p, 0.4), r = ch.root, base = r.userData.s ??= r.scale.x, hop = K.reduce((h, k) => { const u = (t - k.at) / (k.move ?? 0.4); return k.hop && u > 0 && u < 1 ? S(u * Math.PI) * k.hop : h; }, 0);
      r.position.set(pos[0], pos[1] + hop, pos[2]); r.rotation.y = this.#at(K, t, 'yaw', first.yaw ?? 0, 0.4); r.scale.setScalar(base);
      ch.update(t, { ...now, was, mix: was ? clamp((t - K[i].at) / (K[i].blend ?? 0.32)) : 1, still: true, talk: this.sc.speaker === a.id ? env : 0, look: this.#at(K, t, 'look', first.look ?? [0, 0], 0.35), foam: this.#at(K, t, 'foam', first.foam ?? 0, 0.8), shine: this.#at(K, t, 'shine', first.shine ?? 0, 0.4) });
    }
    for (const { p, o, pivot, i, base, at: slot } of this.props) {
      const K = p.keys ?? [{ at: 0 }], f = K[0], [x, y, z] = this.#at(K, t, 'pos', f.pos ?? slot, 0.4), s = this.#at(K, t, 'size', f.size ?? 1, 0.3), w = t + i * 1.7, soft = p.animation === 'float' ? S(w * 2) * 0.04 : p.animation === 'bounce' ? Math.abs(S(w * TAU)) * 0.1 : 0;
      pivot.visible = s > 0.01; pivot.position.set(x, y + soft, z); pivot.rotation.set(this.#at(K, t, 'tilt', f.tilt ?? 0, 0.4), this.#at(K, t, 'yaw', f.yaw ?? 0, 0.4), this.#at(K, t, 'roll', f.roll ?? 0, 0.4) + (p.kind === 'tooth' ? S(w * TAU) * 0.05 : 0)); pivot.scale.setScalar(Math.max(0.001, base * s));
      const act = K.findLast(k => t >= k.at && k.action)?.action, R = o.getObjectByName('armR'), L = o.getObjectByName('armL'); if (R) { R.rotation.z = act === 'wave' ? 2.4 + S(w * 9) * 0.4 : act === 'cheer' ? 2.5 + S(w * 12) * 0.2 : 0.7; L.rotation.z = act === 'point' ? -1.75 + S(w * 9) * 0.14 : act === 'cheer' ? -2.5 - S(w * 12) * 0.2 : -0.7; }
      o.traverse(q => { if (q.name === 'drop') { const u = (t * 2.2 + q.userData.a) % 1, d = q.userData.a * TAU * 3; q.position.set(Math.cos(d) * u * 0.16, 0.02 + u * 0.18 - u * u * 0.2, S(d) * u * 0.12); } });
    }
    const L = this.sc.shots, n = Math.max(0, L.findLastIndex(q => t >= q.at - 1e-6)), q = L[n], end = L[n + 1]?.at ?? this.dur, e = ease((t - q.at) / (end - q.at) * (q.settle ? 1.25 : 1)), mix = (a, b = a) => a.map((v, i) => lerp(v, b[i], e)), C = this.camera, look = mix(q.look, q.lookTo);
    let from = mix(q.from, q.to); if (q.orbit) { const g = lerp(q.orbit[0], q.orbit[1], e), d = lerp(q.from[2], (q.to ?? q.from)[2], e); from = [look[0] + S(g) * d, from[1], look[2] + Math.cos(g) * d]; }
    C.position.set(from[0] + S(t * 1.1) * 0.012, from[1] + S(t * 1.4) * 0.01, from[2]); C.lookAt(...look); const fov = q.fov ?? 40; if (C.fov !== fov) { C.fov = fov; C.updateProjectionMatrix(); }
    this.scene.traverse(o => { if (o.name === 'front') o.visible = q.look[2] + (q.orbit ? q.from[2] : q.from[2] - q.look[2]) < 2.2; else if (o.name === 'behind') o.visible = q.from[2] > -3.2; else if (o.name === 'side') o.visible = q.from[0] < 2.6; }); this.scene.environmentRotation.y = q.orbit ? 0 : Math.atan2(q.from[0] - q.look[0], q.from[2] - q.look[2]);
    this.sharp = new THREE.Vector3(...(q.focus ?? look));
    // key light sits over the camera's right shoulder for each shot, as on a film set
    const dx = (q.orbit ? S(q.orbit[0] * 0.4) : q.from[0] - q.look[0]), dz = q.orbit ? Math.cos(q.orbit[0] * 0.4) : q.from[2] - q.look[2], g = Math.atan2(dx, dz) + 0.55, { sun, rim } = this.world; sun.position.set(S(g) * 6.5, 7, Math.cos(g) * 6.5); sun.target.position.set(q.look[0], 0.5, q.look[2]); rim.position.set(-S(g) * 6 - 2, 5, -Math.cos(g) * 6);
  }

  update(t, env, live) {
    if (this.sc.shots) { this.world.update(t); this.fx?.update(t); return this.#direct(t, env); }
    const u = clamp(t / this.dur), S = Math.sin;
    this.world.update(t); this.fx?.update(t);
    for (const { a, ch, p, yaw, delay } of this.actors) {
      const talk = this.sc.speaker === a.id ? env : 0, k = clamp((t - delay) / 0.5), r = ch.root, base = ch.root.userData.s ??= r.scale.x;
      let [x, y, z] = p, s = 1;
      if (a.entrance === 'pop') s = Math.max(0.001, backOut(k)); else if (a.entrance === 'drop') { const q = k; y += (1 - q * q) * 4; if (t - delay > 0.5) s = 1 - 0.12 * Math.exp(-(t - delay - 0.5) * 9) * Math.cos((t - delay - 0.5) * 22); }
      else if (a.entrance === 'slide_left') x -= (1 - ease(k)) * 4; else if (a.entrance === 'slide_right') x += (1 - ease(k)) * 4;
      let act = a.action; if (this.world.floating && ['idle', 'talk'].includes(act)) act = 'float';
      r.position.set(x, y, z); r.rotation.y = yaw; r.scale.set(base, base * s, base); if (a.entrance === 'pop') r.scale.setScalar(base * s);
      ch.update(t, { action: act, emotion: a.emotion, talk });
    }
    for (const { p, o, pivot, at: q, i, base } of this.props) {
      const w = t + i * 1.7, k = clamp((t - 0.1 - i * 0.12) / 0.4); let [x, y, z] = q, ry = q[1] ? S(w * 0.8) * 0.25 : -x * 0.2, rz = 0, s = Math.max(0.001, backOut(k));
      // things that hang in the air should drift even when no animation was asked for
      if (q[1] || p.animation === 'float' || this.world.floating) y += (q[1] ? 0 : 0.25) + S(w * 1.8) * 0.1;
      switch (p.animation) {
        case 'spin': ry = w * 2.2; break; case 'bounce': y += Math.abs(S(w * 4.2)) * 0.45; break; case 'pulse': s *= 1 + S(w * 6) * 0.08; break;
        case 'orbit': { const c = this.actors[0]?.p ?? [0, 0, 0]; x = c[0] + Math.cos(w * 1.5) * 1.15; z = c[2] + S(w * 1.5) * 1.15; y = 1.1 + S(w * 2) * 0.2; ry = w; break; }
        case 'shake': rz = S(w * 32) * 0.05; x += S(w * 41) * 0.025; break;
        case 'launch': { const l = Math.max(0, t - this.dur * 0.35); y += l * l * 2.4; x += l ? S(t * 60) * 0.02 : S(t * 60) * 0.012; break; }
      }
      pivot.position.set(x, y, z); pivot.rotation.set(0, ry, rz); pivot.scale.setScalar(base * s);
      const f = o.getObjectByName('flame'); if (f) f.scale.set(1 + S(w * 13) * 0.08, 1 + S(w * 17) * 0.15, 1);
      const h = o.getObjectByName('hand'); if (h) h.rotation.z = -w * 1.5;
      const ft = o.getObjectByName('fishtail'); if (ft) ft.rotation.y = S(w * 11) * 0.5;
    }
    // camera
    let d = this.dist, ang = 0, x = 0, y = this.height, e = ease(u), m = this.close ? 0.5 : 1;
    switch (this.sc.camera) {
      case 'push_in': d *= lerp(1.16, 0.97, e); break; case 'pull_out': d *= lerp(0.95, 1.2, e); break;
      case 'orbit_left': ang = lerp(0.38, -0.38, e) * m; break; case 'orbit_right': ang = lerp(-0.38, 0.38, e) * m; break;
      case 'pan_left': x = lerp(0.45, -0.45, e) * m; d *= 1.08; break; case 'pan_right': x = lerp(-0.45, 0.45, e) * m; d *= 1.08; break;
      case 'crane_up': y = lerp(0.6, y + 1.6 * m, e); d *= 1.05; break;
      case 'handheld': x = S(t * 1.7) * 0.07; y += S(t * 2.3) * 0.05; break;
    }
    const T = this.target, C = this.camera;
    C.position.set(T.x + x + Math.sin(ang) * d, Math.max(0.3, y), T.z + Math.cos(ang) * d); C.lookAt(T.x + x * 0.5, T.y, T.z);
    // raise the subject so the captions and the Shorts buttons do not cover it
    C.setViewOffset(1080, 1920, 0, this.close ? 190 : 130, 1080, 1920);
  }
  /** Distance from the camera to what should be sharp. */
  focus() { const C = this.camera, d = new THREE.Vector3(); C.getWorldDirection(d); return this.sharp ? this.sharp.clone().sub(C.position).dot(d) : this.target.clone().sub(C.position).dot(d); }
  dispose() { this.scene.traverse(o => { if (o.type === 'Reflector' || o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); if (o.isMesh || o.isPoints) for (const q of [o.material].flat()) { q.map?.dispose(); q.dispose(); } o.shadow?.map?.dispose(); }); }
}
