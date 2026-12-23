# Shorts Engine

Topic in, 3D animated YouTube Short out: vertical 1080x1920 MP4 with characters, voices, lip-sync, captions, music and sound effects.

```
topic -> Claude writes and directs -> Kokoro speaks -> Three.js animates -> FFmpeg exports
```

Voice, animation, music and export run on your machine. Only the script step calls an API, and you can skip it with `--script`.

## Install

Needs Node.js 20 or newer.

```bash
npm install
npm run setup        # voice model (about 350 MB) and a browser for rendering
```

For automatic scripts, sign in to Claude:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

## Studio (web page)

```bash
npm run studio
```

Opens on http://127.0.0.1:4180. Write or load a script, edit characters and scenes, watch a live preview, then export the MP4. The page needs this command running; opening the HTML file on its own does not work.

## Write your own plot

Type it in the studio's plot box, or save it as a text file. See `examples/plot.txt`.

- `Title: ...` names the video, and `Scene: forest at night` sets the place and time.
- `Barnaby: Hello!` makes a character speak. Everything else is read by the narrator.
- Say what a character is once: "a bear named Barnaby". Up to 4 characters.
- About 75 words make a 30 second video.

"Use my words" matches English keywords to characters, places, objects and actions. Check the result in the editor and change anything you like. "Let Claude direct it" understands the story and stages it itself.

## Songs and hand-directed scenes

`examples/brush.json` is a full 60 second nursery rhyme. It adds these optional parts to a script:

- `song`: tempo, key and singing voice. Each scene then has `seconds` and `sing` lines written as `word/note:beats`, for example `Good/60:1 morning/64:.5,64:.5` (60 is middle C).
- `shots`: camera moves given as `from`, `to` and `look` points. `keys`: timed acting and movement for actors and props.
- `captions: false` turns captions off, and `cues` places sound effects.

## Make a video from the command line

```bash
npm run make -- --script examples/teddy.json                  # no API key needed
npm run make -- "why do cats purr" --seconds 30 --style "cosy, for kids"
npm run make -- --plot examples/plot.txt --as-written         # your plot, no API key needed
npm run make -- --plot examples/plot.txt                      # your plot, directed by Claude
npm run make -- "why do cats purr" --script-only              # write, edit, then render with --script
npm run preview -- output/teddy                               # play in the browser
```

Each video gets a folder in `output/` with `short.mp4`, `youtube.txt` (title, description, hashtags) and `script.json`. Edit the script and render again as often as you like.

Useful options: `--width 720` and `--fur 8` for quick drafts, `--fur 30 --bloom` for the best look, `--stills` for one image per scene. `npm run make` lists them all.

## Characters

Furry (best looking): bear, cat, dog, fox, bunny, panda, monster. Smooth: human, robot, penguin, alien, dino.
In a script, each cast member has a `color` (fur), `accent` (clothes), `outfit` (none, pajamas, tshirt, hoodie), `pattern` (plain, stars, stripes, dots, hearts), `accessory` and `voice`. All allowed values are in `src/schema.js`.

### Use your own 3D model

Put a rigged `.glb` in `assets/models/` and add `"model": "file.glb"` to a cast member. The engine picks animation clips by name (idle, walk, run, dance, wave...) and drives lip-sync if the model has a `mouthOpen`, `jawOpen` or `viseme_aa` shape.

## Code map

| File | Job |
|---|---|
| `src/studio.js`, `web/studio.html` | Web page and its local server |
| `src/director.js` | Claude prompt and request |
| `src/schema.js` | Script format and checks |
| `src/voice.js`, `src/audio.js` | Speech, word timing, music, effects, mixing |
| `src/render.js` | Parallel frame rendering and FFmpeg |
| `web/characters.js`, `web/fur.js`, `web/clothes.js` | Characters |
| `web/worlds.js`, `web/props.js`, `web/effects.js` | Sets, objects, particles |
| `web/stage.js`, `web/overlay.js` | Staging, camera, captions |

Voices are English only. The voice model is Kokoro (Apache-2.0); music and effects are synthesised by the engine, not sampled.

## Licence

MIT, see [LICENSE](LICENSE). Dependencies and the voice model keep their own licences.
