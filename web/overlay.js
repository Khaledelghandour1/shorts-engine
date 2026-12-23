import { clamp, backOut } from './kit.js';
const F = '"Montserrat", "Noto Sans", sans-serif';
/** Group words into caption chunks of up to 3 words / 18 letters, breaking at punctuation. */
export function chunk(words) {
  const out = []; let c = [];
  for (const w of words) { const len = [...c, w].map(x => x.w).join(' ').length; if (c.length && (c.length >= 3 || len > 18)) { out.push(c); c = []; } c.push(w); if (/[.!?,:;]$/.test(w.w)) { out.push(c); c = []; } }
  if (c.length) out.push(c); return out;
}
function outlined(g, s, x, y, fill, w) { g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = '#0b0b12'; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); }

export function drawOverlay(g, W, H, sc, t, color, captions = true) {
  const k = W / 1080; g.save(); g.scale(k, k); g.textBaseline = 'middle'; g.textAlign = 'center';
  // headline
  if (sc.headline) {
    const a = clamp((t - 0.1) / 0.35), words = sc.headline.toUpperCase().split(/\s+/); let size = 128, lines;
    for (; size > 60; size -= 6) { g.font = `900 ${size}px ${F}`; lines = [[]]; for (const w of words) { if (lines.at(-1).length && g.measureText([...lines.at(-1), w].join(' ')).width > 900) lines.push([]); lines.at(-1).push(w); } if (lines.length <= 2 && lines.every(l => g.measureText(l.join(' ')).width <= 920)) break; }
    g.save(); g.translate(540, 300); g.scale(backOut(a), backOut(a)); g.rotate(-0.025);
    if (a > 0) lines.forEach((l, i) => outlined(g, l.join(' '), 0, (i - (lines.length - 1) / 2) * size * 1.08, color, size * 0.22)); g.restore();
  }
  // karaoke captions, inside the Shorts safe area
  const cs = sc.chunks ??= chunk(sc.words), i = cs.findLastIndex(c => t >= c[0].s - 0.04);
  if (captions && i >= 0 && t < cs[i].at(-1).e + 0.35) {
    const c = cs[i], text = c.map(w => w.w.toUpperCase()); let size = 92; g.font = `900 ${size}px ${F}`; const full = g.measureText(text.join(' ')).width; if (full > 880) { size *= 880 / full; g.font = `900 ${size}px ${F}`; }
    const gap = g.measureText(' ').width, ws = text.map(s => g.measureText(s).width), tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1), p = clamp((t - c[0].s + 0.04) / 0.14);
    g.save(); g.translate(540, 1400); g.scale(0.82 + 0.18 * backOut(p), 0.82 + 0.18 * backOut(p)); let x = -tot / 2; const at = c.findLastIndex(w => t >= w.s - 0.02);
    c.forEach((w, j) => { outlined(g, text[j], x + ws[j] / 2, 0, j === Math.max(0, at) ? color : '#fff', size * 0.24); x += ws[j] + gap; }); g.restore();
  }
  g.restore();
  // transition in
  const a = { flash: 1 - t / 0.22, fade: 1 - t / 0.35 }[sc.transition] ?? 0;
  if (a > 0) { g.fillStyle = sc.transition === 'flash' ? `rgba(255,255,255,${a * 0.9})` : `rgba(0,0,0,${a})`; g.fillRect(0, 0, W, H); }
}
