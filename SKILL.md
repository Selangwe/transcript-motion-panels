---
name: transcript-motion-panels
description: Designs and renders the animated top half of a split-screen talking-head video in the HUD motion style of the chase_ai_ TikTok reference. The look is a dark charcoal ground with one orange accent, terminal cards that type, 01/05 chapter cards, a progress tracker that fills as items are named, cards that fill in from grey skeletons, marks and stamps on screenshots, and nodes that light up. Every element lands on the word that names it, cued straight from the video's transcript. Panels are rendered the way HyperFrames does it (HTML scenes, headless Chromium, frames, MP4), previewed on the speaker, and handed to CapCut through capcut-talking-head-style. Use this whenever the user wants animations, motion graphics, B-roll or panels for the top half or "top frame" of a video, "two frames on the screen", animations that follow the transcript, the Chase AI or chase_ai_ style, the orange-and-black, terminal or HyperFrames style, or chapter cards like 01 / 05, or says "the new style" for a talking-head video. Use it even if they don't say "skill".
---

# Transcript motion panels

The screen is split in two. The speaker sits in the bottom half. The top half is a designed, animated panel that follows what is being said, word by word. When the video counts through a list, a full-screen chapter card ("01 / 05") covers everything for a beat, then the split comes back. The reference is https://www.tiktok.com/@chase_ai_/video/7709023510118632718. Its creator says it was made with HyperFrames, an HTML-to-video tool. This skill works the same way: each scene is HTML drawn as a pure function of time, and Chromium photographs it frame by frame.

`references/reference-breakdown.md` walks through the reference second by second. Read it once to see how the parts fit together.

## The rules, and why

- **Nothing readable before its word.** This is the user's rule from earlier edits, and it is the core of this style. A label, a number, a tile or a node name appears on the word that says it, never before. Before that point, hold the place with things that can't be read: grey skeleton bars, empty slots, a blinking cursor. Take every time from the transcript as a word cue (`"@verify"`), not from guesses.
- **Iterate.** Build the stretch the user asked for, show a preview, then stop and wait. If they send timecoded guidance ("0-4s terminal typing the offer"), follow it exactly and invent nothing for stretches they haven't described. If they only give a video and say "follow the transcript", design the whole first pass from the transcript, then stop for review.
- **No captions unless asked.** The user adds captions in CapCut themselves. The reference has its own caption look (style guide, "Captions"), so if they ask for it, build it as a separate overlay.
- **Don't open CapCut and don't use computer use.** CapCut work goes through the draft files, using capcut-talking-head-style.
- **Generic icons, the user's brand.** The header title, accent colour and labels come from the user's business or the video's subject. Never draw a real company's logo. The icon set is plain line icons, and naming a product in text is fine when the video is about it.
- **Privacy.** Screenshots used in `annotate` or `browser` scenes get the same blur rules as capcut-talking-head-style: blur other people's names, numbers, chats and photos unless the user says otherwise.
- **Pronouns.** Say "the speaker".
- **Be honest about checks.** `compose.py preview` is ffmpeg putting the panel over the clip. It shows timing and look, not CapCut's render. Say what you looked at and what you didn't.

## Motion design principles (every animation)

Every animation this skill produces, in any style, is planned with the **motion-design** skill by LottieFiles (https://github.com/LottieFiles/motion-design-skill, MIT). This holds for any Claude session and anyone who uses this repo. If it isn't installed, install it (`npx skills add LottieFiles/motion-design-skill`, after the user OKs it) or read its `SKILL.md` and `reference/quality-checklist.md` from GitHub before planning motion.

Use it as **guidance, not as a rulebook**. It teaches how good motion is built and why it feels the way it does. A style's own signature always wins: this style's hard cuts between scenes, skeleton-to-content swaps, slams and pops all stay. Use the skill to refine motion slightly inside a style, never to replace it.

What to take from it:
- **Intent first.** Before choosing an entrance, name what the viewer should feel at that beat (urgency, calm, surprise) and which element is the hero. Only the hero gets the biggest motion and the accent.
- **One personality per style.** This style is *Energetic*: short entrances (0.1–0.35 s), out-expo and out-back easing, visible overshoot on slams and pops. Keep one signature easing, a palette of three durations, and one main entrance pattern so the video feels consistent.
- **Directional easing.** Ease out on the way in, ease in on the way out, and make exits about 65–75% as long as entrances. Never move anything in space at a constant speed; linear is only for progress bars and spinners.
- **Choreography.** Lead with the hero. Things that enter together come from the same direction. With three or more elements, keep no more than about a third of them moving at once, and keep a stagger under 0.5 s in total.
- **Layers.** A beat feels richer with a primary action, a small secondary reaction (a chip settling after its mark, a slot pulsing as the HUD fills) and some quiet ambient life (the ASCII band). Add the secondary layer where it costs nothing; don't add motion that pulls focus from the word being said.
- **Slight refinements, not rewrites.** For example, an important label that replaces a skeleton can rise a few pixels as it appears instead of only fading, and a lit tile can settle with a small overshoot. The hard cuts stay hard.

At the stills and preview steps, also check the motion against the skill's quality checklist (easing direction, durations, stagger budget, one hero at a time) and say in the report what you changed because of it.

## Tools

Scripts are in `scripts/` next to this file (`%USERPROFILE%\.claude\skills\transcript-motion-panels\scripts`).

- `render.mjs`: Node plus the global Playwright install, which came with the animate skill (`npm root -g` has `playwright`; Chromium sits in `%LOCALAPPDATA%\ms-playwright`). It resolves cues, prints the cue table and warnings, and renders stills or video. It uses ffmpeg from Python's imageio_ffmpeg.
- `compose.py`: run with `py -I`. `preview` puts the panel and full-screen clips over the speaker. `bake` lays an overlay-canvas render over the full-frame speaker, frame-exact, as a clip for CapCut's overlay track. `sheet` makes labelled contact sheets.
- `matte.py`: a speaker cutout (alpha matte) with RobustVideoMatting, run on this laptop with the whisper env's python. Use it for anything that goes behind the speaker, such as a full-frame opener with big type tucked behind the head, and with `--sample 0.67` to find how high the head rises across a whole take before choosing the split framing. The model download (about 15 MB) needs the user's OK the first time. RVM leaves a light rim of the wall around hair on a darkened background; tighten the alpha (contrast curve 70–215, 1 px choke, 0.8 px blur) before compositing. "claude code tools" `motion\opener\opener.py` is a worked example of a hand-made opener using it.
- `engine/`: the HTML engine. `engine.js` holds the helpers, HUD, seam band and frame loop. `scenes.js` holds the scene library and mock pages. Inter and JetBrains Mono are bundled under the OFL.
- Transcripts come from capcut-talking-head-style: `py "%USERPROFILE%\.claude\skills\capcut-talking-head-style\scripts\transcribe.py" <clip> "<assets>\_work" --hint "..."`. It writes `words.tsv` (start, end, prob, word), which `render.mjs` reads directly. If Whisper isn't set up there, follow that skill's setup notes and ask before downloading.

If Playwright is missing, `npm i -g playwright` and then `npx playwright install chromium`. Ask the user first, because it is a download.

## One round

1. **Get the words.** Transcribe the clip once (above) and read `transcript.txt`. Where Whisper misheard a word ("Goku" for "Google", "fans" for "francs"), cue the word as transcribed, write the right word on screen, and ask the user only when the meaning is unclear.
2. **Plan the beats.** Split the speech into ideas of one sentence or one clause each. Give each idea a scene from the "Choosing a scene" table in `references/scenes.md`. Aim for a new picture every 2–5 s, with 2–5 things landing on words inside each one. If the video counts through items ("five tools", "three steps"), add the HUD tracker and a full-screen `chapter` at each item. A recap at the end is a full-screen `list`, and the last line is a `cta`. Pick what lands on which word: nouns and numbers the speaker stresses. For each beat, name the feeling and the hero element (see "Motion design principles").
3. **Write `story.json`** in `Documents\CapCut Assets\<video>\motion\` (shape below; full examples in `references/examples/`). Use cues for every time.
4. **Check the cues:** `node render.mjs story.json --check`. Read the cue table: does each cue land on the word you meant? Read the warnings too: a cue outside its scene, or dead air (nothing new on screen for 3.5 s or more). Fix them.
5. **Look at stills:** `node render.mjs story.json --still t1,t2,...` at the moments just after the main words. Open `render/stills_sheet.png` and look at it. Check for text that overflows, marks that miss their target, anything readable too early, and anything that crowds the HUD. Then run through the motion-design quality checklist for the entrances in those stills.
6. **Render:** `node render.mjs story.json --workers 6`. On this laptop it takes about 3–5 s per second of panel, so run anything over about 20 s in the background. It writes `render/panel_<from>-<to>s.mp4`, one `full_<id>.mp4` per full-screen scene, `story.resolved.json`, `cues.txt` and `capcut.json`.
7. **Preview on the speaker:** `py -I compose.py preview render/story.resolved.json --video <clip> --top <px>`. `--top` frames the speaker in the bottom half: the head must sit clearly below the seam (the capcut skill's framing rule). If the video already has a capcut-talking-head-style project.json with pause cuts and speeds, also run `py -I compose.py edit <preview.mp4> <project.json> --start <clip s at preview 0>`, and send the user that version, because it plays like their edit. Make the sheets from the uncut preview, where the times are clip seconds. Then make a `compose.py sheet` of the preview at the key word times, and look at it. For one or two transitions, look at every frame too (`ffmpeg ... -vf fps=30,tile=7x2`) to make sure nothing flickers or jumps.
8. **Hand off.**
   - **CapCut:** copy `capcut.json`'s beats and overlays into the video's project.json for capcut-talking-head-style, then follow that skill from "Bake the zooms" on. In this style the speaker is always in the split and never full frame. Make the beats touch, with hard cuts and no zooms. The full-screen chapters are overlays that cover the whole canvas, so they need no speaker inside. Split the panel beat wherever project.json has a cut, and set `panel_at` to the panel's start. If the user also wants the benkimball-style zooms to full frame, ask first, because the two styles handle the speaker differently. When they ask for a full-frame opener first ("overlays for the first 3–5 seconds, then the split"), make it with this skill too: a second story with `"canvas": "overlay"` (below) for the opener, rendered, then `compose.py bake` over the speaker. Start the split story at the opener's last frame, put the baked opener and a 0.6 s zoom into the split on the overlay track, and split the main track's look there ("claude code tools": `motion\opener_story.json`, `_work\apply\`).
   - **No CapCut:** the preview MP4 is already a full video with the clip's sound.
9. **Report and stop.** Send the preview. List each beat: what it shows, and on which words. Name your choices, open questions and placeholders (prices, names, made-up mock text). Say what wasn't checked. Then wait.

## story.json

```json
{
  "fps": 30,
  "from": 49.3, "to": 75.3,
  "words": "../_work/words.tsv",
  "speaker": { "video": "C:/Users/user/Videos/My Videos/CLIP.MOV", "top": 401, "offset": 0 },
  "theme": { "accent": "#f2603e" },
  "hud": { "label": "Profile setup", "total": 5, "show": "@set",
           "steps": [ { "at": "@location", "icon": "pin" }, { "at": "@opening", "icon": "clock" } ] },
  "scenes": [
    { "id": "fix", "type": "terminal", "from": 49.3, "title": "Your Business", "icon": "store",
      "command": { "text": "/fix my-profile", "at": "@help" },
      "blocks": [ { "type": "big", "at": "@75*", "count": { "value": 75000 }, "word": "FCFA", "wordAt": "@fans" } ] },
    { "id": "ch1", "type": "chapter", "full": true, "from": "@number one", "n": 1, "title": "Front-end design", "titleAt": "@design" }
  ]
}
```

- Times are seconds on the story clock, which is the clip's clock unless `speaker.offset` says otherwise. The capcut skill's project.json uses clip seconds too.
- **Word cues** can go in any time field: a scene's `from` and `to`, and anywhere `at`, `until`, or a key ending in `At`. Inside a scene, `from` and `to` are not times: links use them for node numbers. Formats: `"@word"`, `"@two words"` (a sequence), `"@word#2"` (the second one), `"@word$"` (when it ends), `"@word+0.2"` (an offset), `"@75*"` (a prefix match, because Whisper splits "75,000" into "75" and ",000"). A scene's `from` is searched after the previous scene's start. Cues inside a scene are searched only within that scene, so a repeated word finds the right one.
- A scene runs from its `from` to the next scene's `from` unless it sets `to`. `"full": true` renders it as its own 1080×1920 clip, and the panel underneath holds the previous scene. `"hud": false` or `"band": false` hide those on one scene. `"rect"` moves the card.
- `hud` is the tracker under the card. `show` is when it appears, and each step fills a slot with its icon on its word. Leave `hud` out when the video doesn't count through anything.
- `theme` can override any colour in `DEFAULT_THEME` (engine.js). Usually only `accent` changes, to the user's brand colour.
- Images (`"image"` in `annotate`, `page.image` in `browser`) are paths relative to the story file. Blur private details first.

**Overlay canvas** (cards over the full-frame speaker, no split): set `"canvas": "overlay"` on the story. The page is 1080×1920 and transparent, with no seam band. Split scenes draw as cards in the wall above the head: the default card is `{x 66, y 60, w 948, h 470}`, and the story's `"card"` or a scene's `"rect"` moves it. Check the head top first (`matte.py --sample`); the card must end above it. Cards get a soft shadow. `"cardIn": "rise"` (any enter kind) brings the card in at the scene's start. Leave it off on the scenes after, so the frame stays and only the contents change. `"cardOutAt": "@word+0.4"` takes it out over 0.26 s; end it before any zoom. The render is `render/overlay_<from>-<to>s.mov` (PNG with alpha). Then run `py -I compose.py bake <render>/story.resolved.json --video <speaker on the story clock>`: the clip is written like the speaker's own coding, so it meets the main track without a colour step. Check the last frame against the clip underneath (about 45 dB).

All the scene types and their fields are in `references/scenes.md`. Exact colours, sizes, motion timings and pacing are in `references/style-guide.md`.

## Adding a scene type

Add a function to `SCENES` in `engine/scenes.js`: `(scene, t, rect) => html`. Build its look from the helpers in engine.js: `abs`, `div`, `span`, `chip`, `icon`, `skel`, `typeLine`, `enter(t, at, 'fade'|'pop'|'slam'|'rise'|'left'|'flash')`, `prog`, `countUp`, and `current`. Every frame is drawn from `t` alone, with no CSS transitions and no state kept between frames. That is what lets frames render out of order across workers. Add the new type to `references/scenes.md` with an example, and render a still before you use it in a video.

## When it goes wrong

- `cue "..." not found`: the word isn't in that scene's span, or Whisper wrote it differently. Search `words.tsv` for how it was transcribed, or move the cue to the scene where the word actually falls.
- Text runs off a card: shorten it, or set `size` on that element. Big numbers size themselves to fit, and so does `layout: "stack"`.
- A blank or black panel: open the engine in a browser with a story to see the error. `render.mjs` also prints `page error:` lines from the page.
- A baked clip comes out a little darker than the footage (about 28 dB against it): something routed it through planar `gbrp`. Keep the ffmpeg graph in packed `rgb24` (`overlay=format=rgb`), which round-trips at about 46 dB.
- A baked clip shows one frozen frame: frames were read with `select` into a constant-rate output, which fills the skipped stretch with copies. Use `trim=start_frame=` + `setpts=PTS-STARTPTS`, `-ss` before `-i`, or `-fps_mode passthrough`.
- Fonts look wrong: `engine/fonts` must be next to `engine.css`. The renderer waits for both fonts before the first frame.
