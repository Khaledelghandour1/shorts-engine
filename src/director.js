import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Script, normalize } from './schema.js';

const SYSTEM = `You write and direct 3D animated YouTube Shorts. Your script is rendered automatically by a 3D engine, so everything on screen must come from the schema's options.

Story
- Scene 1 is the hook: a surprising claim, question or moment that makes sense with no context. No greetings or "in this video".
- Each scene moves the story forward or raises a question that the next one answers. End on a payoff, ideally one that flows back into the first line so the Short loops.
- Write for the ear: short spoken sentences, concrete words, numbers spelled out. No emoji, markdown or stage directions in narration.
- Facts must be true. If a popular claim is disputed or a myth, choose another one.

Directing
- Give each scene one clear visual idea that shows what the narration says. Pick props that match the words being spoken.
- Change shot, camera move or environment between scenes so something new happens every three to five seconds.
- Use one to three recurring characters with distinct kinds and colours. When a character speaks, put them in the scene; use their id as speaker.
- cat, dog, fox, bear, bunny, panda and monster are soft plush toys with real fur and give the most polished look; a pastel "dream" environment flatters them. Warm natural fur colours work best. An outfit is coloured by accent.
- "present" is a welcoming open-armed pose, good for hooks and payoffs.
- "walk" and "run" scroll the world past the character. "center" is the strongest position for one subject; use left and right for two.
- A scene can have no actors if props carry it. Do not give an actor and a prop the same position.
- Use headline, effect and sfx for emphasis, not in every scene.

Metadata: title under 70 characters, description of one or two sentences, 3 to 5 hashtags including #shorts.`;

export async function writeScript({ topic, plot, seconds, style, model }) {
  const client = new Anthropic();
  const words = Math.round(seconds * 2.6); // Kokoro at the engine's speaking rate
  const stream = client.beta.messages.stream({
    model, max_tokens: 64000, system: SYSTEM,
    output_config: { effort: 'medium', format: betaZodOutputFormat(Script) },
    // If a safety classifier declines, retry on the recommended fallback model.
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
    messages: [{
      role: 'user',
      content: `${plot ? `Turn this plot into the video. Keep its characters, events, order and ending, and keep any dialogue it quotes word for word. It is the user's own story, so it need not be factual, and the opening should still hook the viewer.\n<plot>\n${plot}\n</plot>` : `Topic: ${topic}`}\nTarget length: ${seconds} seconds, about ${words} words of narration in total, ${Math.max(3, Math.round(seconds / 5))} scenes or so.${style ? `\nStyle: ${style}` : ''}`,
    }],
  });
  const res = await stream.finalMessage();
  if (res.stop_reason === 'refusal') throw new Error('Claude declined to write a script for this topic. Try rewording it.');
  if (res.stop_reason !== 'end_turn') throw new Error(`Script generation stopped early (${res.stop_reason}). Run it again.`);
  if (!res.parsed_output) throw new Error('Claude returned no script. Run it again.');
  return normalize(res.parsed_output);
}
