# transcript-motion-panels

A Claude Code skill that designs and renders the animated **top half** of a split-screen talking-head video, synced word by word to the speaker's transcript. The speaker sits in the bottom half.

The look is a dark charcoal ground with one orange accent, terminal cards that type, full-screen `01 / 05` chapter cards, a progress tracker that fills as items are named, cards that fill in from grey skeletons, marks and stamps on screenshots, and nodes that light up. Every label, number and tile appears on the word that says it, and never before.

![Stills from every scene type](docs/preview.png)

## How it works

Scenes are HTML drawn as a pure function of time (`window.renderFrame(t)`). Headless Chromium (Playwright) photographs each frame across several pages in parallel, and ffmpeg encodes the frames to MP4. This is the same approach HyperFrames uses.

- `scripts/render.mjs` resolves word cues such as `"@verify"` against a word-timed transcript and prints a cue table and warnings. It renders stills, a 1080×960 panel video, and a 1080×1920 clip for each full-screen scene.
- `scripts/compose.py preview` stacks the panel over the speaker's clip and lays the full-screen clips on top, for a quick check of timing and look.
- `scripts/engine/` holds the engine (helpers, HUD tracker, ASCII seam band) and the scene library: terminal, big, chapter, stat, annotate, nodes, browser, grid, list, cta, chat and code.

## Install

Clone into your Claude Code skills folder:

```
git clone https://github.com/Selangwe/transcript-motion-panels ~/.claude/skills/transcript-motion-panels
```

Requirements:
- Node 18+ with Playwright installed globally (`npm i -g playwright`, then `npx playwright install chromium`)
- Python 3 with `imageio-ffmpeg` and `Pillow`, or set `MOTION_FFMPEG` to an ffmpeg binary
- A word-level transcript, `words.tsv`, with one word per line: `start<TAB>end<TAB>prob<TAB>word` (times in seconds). Any Whisper setup with word timestamps can produce it. The skill expects the companion `capcut-talking-head-style` skill's `transcribe.py`, but it isn't required.
- The [motion-design skill](https://github.com/LottieFiles/motion-design-skill) by LottieFiles (`npx skills add LottieFiles/motion-design-skill`). Every animation this skill makes is planned with its timing, easing, choreography and motion-psychology principles, as guidance on top of each style's own look. See "Motion design principles" in [SKILL.md](SKILL.md).

## Use

Ask Claude Code for animations that follow your transcript in the top half of a video. The skill's workflow is in [SKILL.md](SKILL.md). To run it by hand:

```
node scripts/render.mjs story.json --check          # resolve cues, print warnings
node scripts/render.mjs story.json --still 2,5.5,9  # stills + stills_sheet.png
node scripts/render.mjs story.json --workers 6      # panel + full-screen clips
py -I scripts/compose.py preview render/story.resolved.json --video clip.mov --top 401
```

The story format is described in [SKILL.md](SKILL.md) and every scene's fields are in [references/scenes.md](references/scenes.md). The colours, sizes and timings are in [references/style-guide.md](references/style-guide.md). [references/examples/gallery-all-scenes.json](references/examples/gallery-all-scenes.json) renders every scene type without a transcript.

## Credits

- Motion principles come from LottieFiles' [motion-design skill](https://github.com/LottieFiles/motion-design-skill) (MIT).
- The style is modelled on a [chase_ai_ TikTok](https://www.tiktok.com/@chase_ai_/video/7709023510118632718), which its creator made with HyperFrames. The reference video is not included in this repo.
- [Inter](https://github.com/rsms/inter) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) are bundled under the SIL Open Font License 1.1 (see `scripts/engine/fonts/`).
