import { z } from 'zod';

// Everything the director may use. Each value is implemented in web/ or src/audio.js.
export const KINDS = ['human', 'robot', 'cat', 'dog', 'fox', 'bear', 'bunny', 'panda', 'penguin', 'alien', 'dino', 'monster'];
export const ACCESSORIES = ['none', 'cap', 'top_hat', 'crown', 'glasses', 'scarf', 'cape', 'space_helmet', 'backpack'];
export const OUTFITS = ['none', 'pajamas', 'tshirt', 'hoodie'];
export const PATTERNS = ['plain', 'stars', 'stripes', 'dots', 'hearts'];
export const ENVIRONMENTS = ['meadow', 'forest', 'city', 'space', 'moon', 'ocean', 'desert', 'snow', 'lab', 'room', 'volcano', 'studio', 'dream', 'bathroom', 'bedroom'];
export const TIMES = ['day', 'sunset', 'night'];
export const ACTIONS = ['idle', 'talk', 'walk', 'run', 'jump', 'wave', 'dance', 'point', 'think', 'celebrate', 'present', 'sad', 'scared', 'sleep', 'fly', 'float', 'sit', 'stretch', 'rub_eyes', 'smell', 'brush', 'brush_back', 'spit', 'sing', 'show'];
export const EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'scared', 'sleepy', 'yawn'];
export const POSITIONS = ['center', 'left', 'right', 'front_left', 'front_right', 'back', 'back_left', 'back_right'];
export const ENTRANCES = ['none', 'pop', 'drop', 'slide_left', 'slide_right'];
export const PROPS = ['tree', 'rock', 'house', 'car', 'rocket', 'planet', 'sun', 'star', 'heart', 'coin', 'gem', 'chest', 'book', 'lightbulb', 'clock', 'brain', 'phone', 'computer', 'pizza', 'apple', 'ball', 'balloon', 'gift', 'trophy', 'mushroom', 'flower', 'fish', 'egg', 'campfire', 'cloud', 'skull', 'question_mark', 'exclamation_mark', 'toothbrush', 'toothpaste', 'tooth', 'water'];
export const PROP_POSITIONS = [...POSITIONS, 'above', 'above_left', 'above_right'];
export const PROP_ANIMATIONS = ['none', 'float', 'spin', 'bounce', 'pulse', 'orbit', 'shake', 'launch'];
export const CAMERA_MOVES = ['static', 'push_in', 'pull_out', 'orbit_left', 'orbit_right', 'pan_left', 'pan_right', 'crane_up', 'handheld'];
export const SHOTS = ['wide', 'medium', 'close_up', 'low_angle', 'high_angle'];
export const EFFECTS = ['none', 'confetti', 'sparkles', 'rain', 'snow', 'fire', 'bubbles', 'fireflies', 'speed_lines', 'rainbow'];
export const SFX = ['none', 'pop', 'whoosh', 'boom', 'ding', 'sparkle', 'boing', 'splash', 'thud', 'birds', 'alarm', 'footsteps', 'brushing', 'bubbles', 'water', 'giggle', 'chime', 'squeak', 'yawn'];
export const TRANSITIONS = ['cut', 'flash', 'fade', 'zoom', 'dissolve'];
export const MOODS = ['upbeat', 'epic', 'mysterious', 'calm', 'spooky', 'sad'];
export const VOICES = {
  female_warm: 3, female_soft: 9, female_bright: 2, female_young: 10, female_british: 21, female_british_soft: 22,
  male_deep: 17, male_friendly: 16, male_british: 25, male_british_deep: 26,
};

const Actor = z.object({
  id: z.string().describe('id of a cast member'),
  position: z.enum(POSITIONS), action: z.enum(ACTIONS), emotion: z.enum(EMOTIONS), entrance: z.enum(ENTRANCES),
});
const Prop = z.object({
  kind: z.enum(PROPS), position: z.enum(PROP_POSITIONS), animation: z.enum(PROP_ANIMATIONS),
  scale: z.number().describe('1 = roughly half a character tall; useful range 0.5 to 2.5'),
  color: z.string().describe('hex colour such as #ff5533, or "default"'),
});
const Scene = z.object({
  narration: z.string().describe('What is spoken in this scene. One or two short sentences.'),
  speaker: z.string().describe('"narrator", or the id of a cast member present in the scene'),
  environment: z.enum(ENVIRONMENTS), time: z.enum(TIMES),
  shot: z.enum(SHOTS), camera: z.enum(CAMERA_MOVES),
  actors: z.array(Actor), props: z.array(Prop),
  headline: z.string().describe('Big on-screen title, at most 4 words, or empty string'),
  effect: z.enum(EFFECTS), sfx: z.enum(SFX), transition: z.enum(TRANSITIONS),
});
export const Script = z.object({
  title: z.string(), description: z.string(), hashtags: z.array(z.string()),
  mood: z.enum(MOODS), narrator_voice: z.enum(Object.keys(VOICES)),
  cast: z.array(z.object({
    id: z.string(), kind: z.enum(KINDS),
    color: z.string().describe('main hex colour'), accent: z.string().describe('clothing/secondary hex colour'),
    accessory: z.enum(ACCESSORIES), outfit: z.enum(OUTFITS), pattern: z.enum(PATTERNS), voice: z.enum(Object.keys(VOICES)),
    size: z.number().describe('0.6 (tiny) to 1.4 (huge)'),
  })),
  scenes: z.array(Scene),
});

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HEX = /^#[0-9a-f]{6}$/i;

/** Validate a script and repair what is safe to repair. Throws on real errors. */
export function normalize(raw) {
  // outfit and pattern are optional in hand-written scripts
  raw = { ...raw, cast: (raw.cast ?? []).map(c => ({ outfit: 'none', pattern: 'plain', ...c })) };
  const s = Script.parse(raw);
  if (!s.scenes.length) throw new Error('Script has no scenes');
  const ids = new Set(s.cast.map(c => c.id));
  if (ids.size !== s.cast.length) throw new Error('Two cast members share the same id');
  for (const c of s.cast) {
    // cast entries in hand-written scripts may add "model": "file.glb"
    const src = raw.cast.find(r => r.id === c.id);
    if (src.model) c.model = src.model;
    c.size = clamp(c.size, 0.6, 1.4);
    if (!HEX.test(c.color)) c.color = '#ffb347';
    if (!HEX.test(c.accent)) c.accent = '#3478f6';
  }
  // Hand-directed scripts may add a song, fixed lengths, camera shots and timed acting. They pass straight through.
  if (raw.song) { if (!(raw.song.bpm >= 60 && raw.song.bpm <= 200)) throw new Error('song.bpm must be between 60 and 200'); if (raw.song.voice && !(raw.song.voice in VOICES)) throw new Error(`Unknown singing voice "${raw.song.voice}"`); s.song = raw.song; }
  if (raw.captions === false) s.captions = false;
  s.cast.forEach((c, i) => { if (raw.cast[i].teeth) c.teeth = true; });
  s.scenes.forEach((sc, i) => { const r = raw.scenes[i]; for (const k of ['seconds', 'sing', 'shots', 'cues', 'fx', 'outro']) if (r[k] !== undefined) sc[k] = r[k];
    for (const c of sc.cues ?? []) if (!SFX.includes(c.sfx)) throw new Error(`Scene ${i + 1}: unknown sound "${c.sfx}"`);
    sc.actors.forEach((a, j) => { const keys = r.actors[j].keys; if (keys) { a.keys = keys; for (const k of keys) { if (k.action && !ACTIONS.includes(k.action)) throw new Error(`Scene ${i + 1}: unknown action "${k.action}"`); if (k.emotion && !EMOTIONS.includes(k.emotion)) throw new Error(`Scene ${i + 1}: unknown emotion "${k.emotion}"`); } } });
    sc.props.forEach((p, j) => { if (r.props[j].keys) p.keys = r.props[j].keys; }); });
  s.scenes = s.scenes.filter(sc => sc.narration.trim());
  if (!s.scenes.length) throw new Error('No scene has any narration');
  for (const [i, sc] of s.scenes.entries()) {
    const taken = new Set();
    sc.actors = sc.actors.filter(a => ids.has(a.id)).slice(0, 4);
    for (const a of sc.actors) {
      if (taken.has(a.position)) a.position = POSITIONS.find(p => !taken.has(p));
      taken.add(a.position);
    }
    if (sc.speaker !== 'narrator' && !ids.has(sc.speaker)) throw new Error(`Scene ${i + 1}: unknown speaker "${sc.speaker}"`);
    sc.props = sc.props.slice(0, 6);
    for (const p of sc.props) {
      p.scale = clamp(p.scale, 0.3, 2.5);
      if (!HEX.test(p.color)) p.color = 'default';
      // never put a prop inside a character
      if (!p.keys && taken.has(p.position)) p.position = PROP_POSITIONS.find(q => !taken.has(q)) ?? p.position;
      taken.add(p.position);
    }
  }
  return s;
}
