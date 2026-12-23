// Turns a written plot into a script without any AI: your words are spoken as written, and
// characters, places, objects, actions and moods are picked by the words that mention them.
import { KINDS, PROPS, ENVIRONMENTS, normalize } from './schema.js';

const re = words => new RegExp(`\\b(?:${words})\\b`, 'i');
const KIND_WORDS = { bear: 'bears?|teddy|cubs?', cat: 'cats?|kittens?|kitty', dog: 'dogs?|pupp(?:y|ies)', fox: 'fox(?:es)?', bunny: 'bunn(?:y|ies)|rabbits?', panda: 'pandas?', penguin: 'penguins?', robot: 'robots?', alien: 'aliens?', dino: 'dinos?|dinosaurs?|dragons?', monster: 'monsters?', human: 'boys?|girls?|m[ae]n|wom[ae]n|kids?|child(?:ren)?|humans?' };
const LOOK = { bear: ['#cf8c45', '#4a80dc', 'pajamas', 'stars'], cat: ['#8d93a8', '#e8638b', 'none', 'plain'], dog: ['#c99a5b', '#e0533d', 'tshirt', 'stripes'], fox: ['#e87b35', '#2ec4b6', 'hoodie', 'plain'], bunny: ['#f1e6df', '#a78bfa', 'pajamas', 'hearts'], panda: ['#f5f3ef', '#3ba776', 'none', 'plain'], penguin: ['#2f3e63', '#ff9f1c', 'none', 'plain'], robot: ['#7cc6fe', '#ff4d6d', 'none', 'plain'], alien: ['#8fd14f', '#a06cd5', 'none', 'plain'], dino: ['#4fc38a', '#ffb703', 'none', 'plain'], monster: ['#9d7be0', '#ffd23f', 'none', 'plain'], human: ['#f0c39c', '#e63946', 'none', 'plain'] };
const SPOKEN = ['male_friendly', 'female_young', 'male_british', 'female_bright'];
const PLACE = { ocean: 'ocean|sea|underwater|reef|beach', space: 'space|galaxy|spaceship|outer space', moon: 'moon', forest: 'forest|woods?|jungle', city: 'city|streets?|town|road', desert: 'desert|sand|dunes?', snow: 'snowy?|ice|winter|mountains?|north pole', lab: 'lab|laboratory|science|experiment', volcano: 'volcano|lava', bathroom: 'bathroom|toothbrush|toothpaste', bedroom: 'bedroom', room: 'rooms?|kitchen|school|classroom|library', meadow: 'meadow|garden|park|field|farm|outside', dream: 'dreams?|dreaming|dreamed|magic(?:al)?' };
const TIME = { night: 'night|midnight|dark|stars|moonlight|bedtime', sunset: 'sunset|evening|dusk', day: 'morning|day|sunny|noon|sunrise' };
const ACT = { sleep: 'sleeps?|sleeping|slept|asleep|naps?', run: 'runs?|running|ran|chas(?:es?|ed|ing)|races?|escap(?:es?|ed)', fly: 'fl(?:y|ies|ew|ying)', dance: 'danc(?:es?|ed|ing)', jump: 'jump(?:s|ed|ing)?|leaps?|leapt', walk: 'climb(?:s|ed|ing)?|walk(?:s|ed|ing)?|wander(?:s|ed)?|goes|went|travel(?:s|ed|led)?|follow(?:s|ed)?', celebrate: 'celebrat\\w*|cheer(?:s|ed)?|wins?|won|hooray|yay|party', wave: 'wav(?:es?|ed|ing)|hello|goodbye|bye|hi', think: 'think(?:s|ing)?|thought|wonder(?:s|ed)?|why|idea', scared: 'scared|afraid|frighten\\w*|terrified|trembl\\w*', sad: 'sad|cr(?:y|ies|ied|ying)|lonely|lost', point: 'look(?:s|ed)?|points?|pointed|found|finds?|sees?|saw', sit: 'sits?|sat|sitting', present: 'welcome|ta-?da|surprise' };
const MOOD = { scared: 'scared|afraid|frighten\\w*|terrified|dark|trembl\\w*', sad: 'sad|cr(?:y|ies|ied|ying)|lonely|lost|sorry|miss(?:es|ed)?', angry: 'angry|mad|furious|shout(?:s|ed)?', surprised: 'surpris\\w*|sudden(?:ly)?|wow|gasp(?:s|ed)?|what|strange', sleepy: 'sleepy|tired|yawn\\w*|asleep', happy: 'happy|happily|laugh\\w*|smil\\w*|friends?|love[sd]?|won|yay|hooray|fun|glad' };
const PROP_WORDS = { chest: 'chest|treasure', gift: 'gifts?|presents?', lightbulb: 'lightbulb|light bulb|idea', computer: 'computers?|laptop', campfire: 'campfire|bonfire|fire', house: 'house|cottage', gem: 'gems?|diamonds?|crystals?|jewels?', coin: 'coins?|gold|money', egg: 'eggs?', fish: 'fish(?:es)?', clock: 'clocks?|watch', heart: 'hearts?', trophy: 'troph(?:y|ies)|prize', rocket: 'rockets?|spaceship', skull: 'skulls?|skeleton', flower: 'flowers?|roses?', planet: 'planets?', sun: 'sun', car: 'cars?', phone: 'phones?', book: 'books?|story' };
const SOUND = { boom: 'boom|explo\\w*|crash\\w*|thunder', splash: 'splash\\w*|dives?', boing: 'jump\\w*|bounc\\w*', sparkle: 'magic\\w*|glow\\w*|shin(?:y|ing|es?)|sparkl\\w*|treasure', ding: 'idea|found|finds?', whoosh: 'fl(?:y|ew|ies)|runs?|ran' };
const FX = { rain: 'rain\\w*|storm\\w*', snow: 'snow(?:ing|s|ed)?', fire: 'fire|flames?|burn\\w*', confetti: 'celebrat\\w*|party|won|birthday|hooray', sparkles: 'magic\\w*|glow\\w*|sparkl\\w*|treasure|shin(?:y|ing)', bubbles: 'underwater|ocean|sea' };
const first = (table, text) => Object.keys(table).find(k => re(table[k]).test(text));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const count = s => s.trim().split(/\s+/).length;

/** Sentences joined into scenes of up to 18 words; very long sentences are split at commas. */
function beats(text) {
  const parts = (text.match(/[^.!?]+(?:[.!?]+["'\u201d\u2019]*|$)/g) ?? []).map(s => s.trim()).filter(s => /[\p{L}\p{N}]/u.test(s)).flatMap(s => count(s) > 28 ? s.split(/(?<=[,;:])\s+/) : [s]), out = [];
  for (const p of parts) if (out.length && count(out.at(-1)) + count(p) <= 18) out[out.length - 1] += ' ' + p; else out.push(p);
  return out;
}

export function plotToScript(plot) {
  let lines = String(plot).replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean), title = '';
  lines = lines.filter(l => { const m = /^title\s*:\s*(.+)$/i.exec(l); if (m) title = m[1]; return !m; });
  // "Scene 3", "Scene 3: The bear wakes up." and "Scene: forest at night" are all fine. Short text without a full stop only sets the stage.
  lines = lines.map(l => { const m = /^\W*scene\s*\d*\s*(?:[:.)\-\u2013\u2014]\s*(.*)|)\W*$/i.exec(l); if (!m) return l; const t = (m[1] ?? '').replace(/^\*+\s*/, ''); return !t ? '' : count(t) <= 6 && !/[.!?]["'\u201d\u2019]*$/.test(t) ? 'Scene: ' + t : t; }).filter(Boolean);
  const all = lines.filter(l => !/^Scene: /.test(l)).join(' '); if (!/\p{L}/u.test(all)) throw new Error('Write your plot first');

  // cast: "a fox named Rusty", "Rusty: Hello!", or simply "a fox"
  const cast = [], add = (id, kind) => { if (cast.length < 4 && !cast.some(c => c.id.toLowerCase() === id.toLowerCase())) { const [color, accent, outfit, pattern] = LOOK[kind]; cast.push({ id, kind, color, accent, outfit, pattern, accessory: 'none', voice: SPOKEN[cast.length], size: 1 }); } };
  for (const k of KINDS) for (const m of all.matchAll(new RegExp(`\\b(?:${KIND_WORDS[k]})\\s*,?\\s+(?:is\\s+|was\\s+)?(?:named|called)\\s+(\\p{Lu}[\\p{L}'-]*)`, 'giu'))) if (/^\p{Lu}/u.test(m[1])) add(m[1], k);
  const TALK = /^([\p{L}][\p{L}\p{N}' -]{0,24}?)\s*:\s*(.+)$/u, isName = n => count(n) <= 3 && !/^(narrator|scene|note)\b/i.test(n);
  const rest = KINDS.filter(k => re(KIND_WORDS[k]).test(all) && !cast.some(c => c.kind === k)).sort((a, b) => all.search(re(KIND_WORDS[a])) - all.search(re(KIND_WORDS[b])));
  for (const l of lines) { const m = TALK.exec(l); if (m && isName(m[1]) && !cast.some(c => c.id.toLowerCase() === m[1].toLowerCase())) { const own = first(KIND_WORDS, m[1]); const kind = own ?? rest[0] ?? ['bear', 'bunny', 'fox', 'cat'].find(k => !cast.some(c => c.kind === k)); const i = rest.indexOf(kind); if (i >= 0) rest.splice(i, 1); add(m[1], kind); } }
  for (const k of rest) add(cap(k), k);
  if (!cast.length) add('Teddy', 'bear');

  let place = first(PLACE, lines.join(' ')) ?? 'dream', time = 'day', fixed = false, here = [cast[0].id]; const scenes = [];
  const SHOTS = [['medium', 'push_in'], ['medium', 'orbit_right'], ['close_up', 'handheld'], ['wide', 'pull_out'], ['medium', 'orbit_left'], ['low_angle', 'push_in']];
  for (const line of lines) {
    const m = TALK.exec(line), label = m?.[1] ?? '', who = m && cast.find(c => c.id.toLowerCase() === label.toLowerCase());
    if (/^scene\b/i.test(label)) { fixed = !!first(PLACE, m[2]); place = first(PLACE, m[2]) ?? place; time = first(TIME, m[2]) ?? time; continue; } // a stated place holds until the next scene line
    for (const text of beats(who || /^narrator$/i.test(label) ? m[2] : line)) {
      const felt = text.replace(/\b(?:don['\u2019]t|do not|not|never|no longer|isn['\u2019]t|wasn['\u2019]t)\s+(?:be\s+)?\w+/gi, ''); // "don't be sad" is not sad
      if (!fixed) place = first(PLACE, text) ?? place; time = first(TIME, text) ?? time;
      const named = cast.filter(c => re(c.id.replace(/[^\p{L}\p{N}' -]/gu, '')).test(text) || re(KIND_WORDS[c.kind]).test(text)).map(c => c.id);
      if (who) here = [who.id, ...here.filter(i => i !== who.id)].slice(0, 2); else if (named.length) here = named.slice(0, 2);
      if (!who && named.length < 2 && /\b(?:they|together|both|friends)\b/i.test(text)) here = [...new Set([...here, ...cast.map(c => c.id)])].slice(0, 2);
      const emotion = first(MOOD, felt) ?? 'happy', [shot, camera] = SHOTS[scenes.length % SHOTS.length], two = here.length > 1;
      const thing = PROPS.find(p => ['star', 'rocket', 'balloon', 'planet'].includes(p) && re(PROP_WORDS[p] ?? p + 's?').test(text)), flies = thing && new RegExp(`(?:${PROP_WORDS[thing] ?? thing + 's?'})\\s+(?:\\w+\\s+)?(?:${ACT.fly})\\b`, 'i').test(text); // the star flies, not the bear
      const act = first(ACT, flies ? felt.replace(re(ACT.fly), '') : felt) ?? (who ? 'talk' : 'idle'), slots = two ? ['left', 'right'] : ['center'];
      const actors = here.map((id, i) => ({ id, position: slots[i], action: i && who ? 'idle' : act, emotion, entrance: scenes.length ? 'none' : 'pop' }));
      const props = PROPS.filter(p => p !== 'moon' && re(PROP_WORDS[p] ?? p.replace('_', ' ') + 's?').test(text)).slice(0, 2).map((kind, i) => ({ kind, position: (two ? ['above', 'back'] : ['above_right', 'above_left'])[i], animation: flies && kind === thing ? 'launch' : 'float', scale: 0.9, color: 'default' }));
      scenes.push({ narration: text, speaker: who ? who.id : 'narrator', environment: ENVIRONMENTS.includes(place) ? place : 'dream', time, shot: shot === 'close_up' && (two || props.length) ? 'medium' : shot, camera, actors, props, headline: '', effect: first(FX, text) ?? 'none', sfx: first(SOUND, text) ?? 'none', transition: scenes.length && scenes.at(-1).environment !== place ? 'fade' : 'cut' });
    }
  }
  if (!scenes.length) throw new Error('Your plot has no story text yet');
  title ||= all.split(/[.!?\n]/)[0].replace(TALK, '$2').split(/\s+/).slice(0, 9).join(' ');
  const mood = { spooky: 'ghosts?|haunted|spooky|monster', epic: 'battle|hero|adventure|dragon|save[sd]?|volcano', calm: 'sleep\\w*|bedtime|dreams?|night', sad: 'sad|lonely|goodbye' };
  return normalize({ title: cap(title), description: cap(title) + '.', hashtags: ['shorts', '3danimation', 'story'], mood: first(mood, all) ?? 'upbeat', narrator_voice: 'female_warm', cast, scenes });
}
