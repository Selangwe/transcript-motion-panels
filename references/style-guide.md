# Style guide

These values are measured from the reference (`Documents\CapCut Assets\_refs\chase_ai_7709023510118632718\ref.mp4`, 720×1280) and scaled ×1.5 to 1080 wide. The engine already uses them, so change them only when the user asks for a different look.

## Canvas

- 1080×1920, 9:16. The panel is the top half (1080×960) and the speaker is the bottom half. The seam is a hard edge at y 960, with no border or shadow.
- Full-screen moments (chapters, the recap list, the closing line) cover the whole 1080×1920 canvas. The speaker is hidden during them.

## Colour

One warm charcoal ground and one accent. Nothing else is coloured.

| Token | Hex | Used for |
|---|---|---|
| bg | `#1b1a18` | the ground everywhere |
| card | `#141311` | cards, HUD box, node boxes (a step darker than the ground) |
| line | `#2a2927` | card borders, empty slots |
| line2 | `#343331` | dividers inside cards, unlit tile borders |
| cream | `#e9e7df` | main text |
| dim | `#8a877f` | paths, captions under nodes, secondary text |
| dim2 | `#5c5a54` | unlit icons |
| faint | `#393833` | skeleton bars, the "0" in 0/5 |
| accent | `#f2603e` | the one accent: chapter squares, lit slots, marks, stamps, the cursor prompt |
| ink | `#141311` | text and icons on the accent |
| paper | `#f2f0eb` | light mock pages and screenshots inside cards |

Change `theme.accent` to the user's brand colour if they have one. Keep the rest. Light mock pages inside cards may use their own colours, the way the reference's landing page is purple. That shows "someone else's screen", not the style.

## Type

- **Inter** (sans): titles, big numbers, node labels, the recap list, the closing line. Weight 500 for most, 600–700 for mock-page headings. Big numbers use tight tracking (-0.045em).
- **JetBrains Mono** (mono): commands, paths, chips, uppercase labels (tracking 0.14–0.2em), checklist rows, the HUD, the ASCII band.
- **Georgia** (serif): only inside editorial mock pages.

Sizes at 1080 wide:

| Element | Size |
|---|---|
| Terminal title / command | 40 |
| Terminal path | 24 mono, dim |
| Chapter number (full, hero) | 250 inside a 480 square |
| Chapter title | 40 mono 600, uppercase, tracking 0.06em |
| Big number | up to 250 (stacked) or 340 (beside its word); sized to fit |
| Stat number | 150 Inter 400 |
| Chips | 17–22 mono 600 uppercase, padding 0.42em / 0.6em |
| Node label | 30 |
| Uppercase labels | 15–22 mono, tracking 0.14–0.2em |

## Layout

The **panel** (1080×960):
- card x 66, y 108, w 948, h 648, with a 1.5 px `line` border, square corners and no shadow
- HUD box at y 780, centred
- ASCII band at y 893, two rows, running to the seam

The **full** canvas (1080×1920):
- card x 66, y 560, w 948, h 700
- HUD at y 1392
- band at y 1853
- Chapter, hero version: orange square 480 at y 330, small label at y 248, title at y 900
- Chapter with a card: square 300 at y 150, title at y 492, card at y 600 (h 560)

Everything has square corners, except chat bubbles and the profile mock's pill buttons. Borders are 1.5–3 px. There are no gradients and no drop shadows, apart from the scan line's glow.

## The HUD tracker

- A box under the card. Inside it: a small accent square, then the mono label (13 px, uppercase, `#bdbab1`).
- Under the label, the count "n/5" at 36 px, with n in `faint` while it is still 0, then a small faint square.
- After that come `total` slots, 82×74 with a 23 px gap. An empty slot is a `line` outline. A filled slot is solid accent with the step's icon in ink. It pops in on its word (scale 0.55→1 with back easing over 0.34 s).
- It appears on the word that announces the count ("five free plugins") and stays for the whole video, chapters included.

## The ASCII band

Two rows of `= + #` runs in mono 20 px, colour `#55534d`, along the bottom of the panel. A few runs change every 0.45 s, so it flickers slightly. A short accent dash sits at x 792 under it. Turn it off with `story.band: false` if the user doesn't want it.

## Motion

Scenes change on **hard cuts**: no slides, wipes or crossfades between scenes. Inside a scene, elements come in fast, and most entrances finish in 0.2–0.35 s.

| Entrance | What it does | Use for |
|---|---|---|
| `slam` | scale 1.55→1 (out-quint, 0.26 s), opacity in over 0.06 s | big numbers, stamps |
| `pop` | scale 0.6→1 (back, 0.34 s) | chips, tiles, labels on marks, HUD slots |
| `fade` | opacity with a 14 px rise (0.22 s) | words beside numbers, node boxes |
| `rise` | 46 px rise (0.38 s) | the closing line, doc cards |
| `left` | slide in from -26 px (0.26 s) | checklist rows, list rows, side-panel lines |
| `flash` | opacity in 0.05 s | description lines replacing skeletons |
| `cut` | just appears | chapter squares |

Other motion:
- **Typewriter.** Commands type at 26–30 characters per second, titles at 42–55, paths at 30. The block cursor is solid while typing and blinks every 0.53 s after.
- **Count-up.** Numbers count from 0 over 0.55–0.75 s (out-cubic) on the word that says them.
- **Skeleton to content.** Grey bars hold the shape of a card, and the real text replaces them on its word, with no fade between the two.
- **Lit state.** A tile or node turns from outline to accent on its word, with a small 6% pulse.
- **Marks.** An accent outline fades in over 0.16 s. Its label chip pops in beside it.
- **Arcs.** The loop draws on with dashoffset over 0.55 s, and its second half starts 85% of the way through the first.
- **Cursor.** It moves with in-out easing over 0.55 s. A click shrinks it to 0.86 for 0.12 s and puts out a ring of 68 px over 0.4 s.

## Pacing (measured in the reference)

- The full 81 s has 15 scenes, a new picture every 5.4 s on average. Chapters last 2–4 s.
- Inside a scene something new happens about every **1–2 s**. The longest scenes (nodes at 23–36 s, grid at 63–77 s) hold attention because a node lights, a doc appears, an arc draws, or a verdict changes every second or two.
- Each item in a list or count gets the same treatment: chapter card, then repo card, then a demo of what it does. Repeating that pattern is part of why the video is easy to follow.
- The demo scene for each item shows the idea working, not a description of it: a slop detector marking a page, two models reviewing a plan, a cursor testing a form.
- `--check` warns when nothing new happens for 3.5 s or more. In the reference the longest gap is about 3 s.

## Captions (only when asked)

In the reference, captions are 2–4 words in a light box (`#f2f0eb`) with black mono uppercase, bold, about 26 px at 1080 wide. One stressed word ("FREE", "IMPECCABLE", "AI SLOP") is filled in the accent, and a word that is a name may fill the whole box. In split shots they sit centred on the seam. In full-screen shots they sit under the HUD, around y 1520. The user adds their own captions in CapCut, so build this only when asked, as its own overlay track.
