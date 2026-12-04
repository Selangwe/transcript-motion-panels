# Scene catalogue

Every scene has these fields:

- `id`: a name, used for the `full_<id>.mp4` files and in warnings.
- `type`: one of the scene types below.
- `from` and `to`: times or cues. `to` defaults to the next scene's `from`.
- `full: true`: render the scene as its own 1080×1920 clip.
- `hud: false` or `band: false`: hide the HUD or the ASCII band on this scene.
- `rect: {x, y, w, h}`: move the card.

Every time field takes a word cue (`"@word"`; see SKILL.md). "Lands on" below means "write a cue for the word". Anything without a time is shown from the scene's start, so give everything readable a cue.

`references/examples/` has working stories:
- `gbp-demo.story.json` uses real cues on the user's footage.
- `gallery-all-scenes.json` uses every scene type with plain seconds. Render it with stills to see each type.

## Choosing a scene

| What the speaker is saying | Scene |
|---|---|
| Opening, "if you're starting X", naming the tool or business | `terminal` with a `welcome` block, then a `big` block for the headline number |
| A number ("five plugins", "75,000 francs", "3x") | `terminal` → `big` block, or a `big` scene |
| Doing steps: install, set up, verify, send | `terminal` → `checklist` (rows tick on their words) or `lines` |
| "Number one…", "the first…", "step two" | `chapter`, `full: true` (add a `card` when the item has a name and a stat) |
| A product, page, repo or listing plus a metric (stars, reviews, price, users) | `stat` |
| "Look at this page / profile / design", pointing out problems or parts | `annotate`: a mock or screenshot, marks with labels, a stamp, an `after` |
| Two or three things working together, handing off or checking each other | `nodes`, with `loop`, `links`, a `center` item and a `verdict` |
| Clicking, testing, a site or app doing something | `browser`: a page, a cursor path with clicks, side-panel results |
| A set of options, channels or features being named one by one | `grid`, where tiles appear or light on their words |
| Customers messaging, a reply, a DM | `chat` |
| How it works under the hood, code, a config | `code` |
| A recap of the list | `list`, `full: true` |
| The call to action at the end | `cta`, full or panel |

If nothing fits, follow the speaker's main noun: show that thing, lit, on its word. Every scene should show the idea working, not just a title for it.

---

## terminal

This is the main card. At the top sit an icon, a title (underlined in the accent on `underlineAt`) and an optional path. Below them a `>` prompt types a command, and below that one body block shows at a time.

```json
{ "id": "intro", "type": "terminal", "from": 0, "title": "Claude Code", "icon": "spark",
  "path": "~/new-project", "pathAt": 0.1, "underlineAt": "@code",
  "badge": { "text": "Free", "at": "@free", "style": "fill" },
  "command": { "text": "/plugin install", "at": "@install", "cps": 26 },
  "blocks": [
    { "type": "welcome", "at": 0.3, "text": "Welcome to\nClaude Code", "icon": "spark" },
    { "type": "big", "at": "@five", "num": "5", "word": "FREE", "wordAt": "@free", "sub": "plugins", "subAt": "@plugins" },
    { "type": "checklist", "at": "@install", "rows": [ { "at": "@install" }, { "at": "@install+0.15" }, { "at": "@10x" } ] }
  ] }
```

- `title`, `icon`, `path` and `pathAt` (the path types at 30 cps), `underlineAt`, `badge {text, at, style}`.
- `command {text, at, cps}`. Set `cursor: false` to hide the block cursor.
- `blocks`: the newest block whose `at` has passed replaces the one before it. A block can set `until`.

Blocks:
- **welcome**: `{at, text, icon, enter}`. `\n` breaks lines.
- **big**: `{at, count {value, from, dur, decimals, sep, prefix, suffix} | num, word, wordAt, sub, subAt, layout "stack"|"row", size, wordSize, numColor, enter}`. The number slams in (or counts up when it has `count`). The word fades in beside or under it. With `layout` unset, numbers longer than 2 characters stack. The size is worked out to fit.
- **checklist**: `{at, rows [{label | w, at, checkAt, status, statusColor: "accent"}], stagger, big, rowH}`. A row with no label is a grey skeleton bar, as in the reference's install log. Lists of 3 or fewer labelled rows draw large. Each row slides in on `at` and its box ticks on `checkAt`. `status` (like "verified") appears at the right when the row ticks.
- **lines**: `{at, lines [text | {text, at, cps, accent, dim}], cps, size, lineH}`. These are typed log lines, one after another.

## big

A plain card with one large number or word. It takes the `big` block's fields directly, plus:

- `label` and `labelAt`: a typed accent label.
- `chips [{text, style, at, size}]`: they pop in along the bottom, the first on the left and the second on the right. `size` is the font size (20 by default; 27 reads well over video).
- `size` sets the number's size. In a card shorter than the panel's (the overlay canvas's 470 px), keep it at 280 or below so the chips clear the number.

```json
{ "id": "price", "type": "big", "from": "@only", "label": "Monthly price", "labelAt": "@only",
  "at": "@15", "count": { "value": 15000, "dur": 0.6 }, "word": "FCFA", "wordAt": "@francs" }
```

## chapter

The orange number square, "/ 05" beside it, and a typed uppercase title. Use `full: true` for the reference look, where it covers the whole screen.

```json
{ "id": "ch2", "type": "chapter", "full": true, "from": "@number two", "n": 2, "title": "Plan review", "titleAt": "@claudex",
  "card": { "type": "stat", "icon": "repo", "title": "chaseai-yt/claudex-loop", "titleAt": "@claudex",
            "number": { "at": "@claudex+0.3", "value": 3.4, "decimals": 1, "suffix": "k", "label": "GitHub stars" } } }
```

- `n`, `total` (defaults to `hud.total`), `title`, `titleAt` (defaults to just after `from`), `cps` (55), `label` (small mono text above the square, like "Tool"), `squareAt`, `enter` (`cut`).
- With `card`, the square sits higher and a card (any card scene, `stat` by default) fills the space below. The reference shows the item's repo card this way.
- Without `full`, it draws in the panel and the speaker stays on screen.
- `n: false` drops the number square for a video that names its items without counting them on screen: a large typed title with an accent bar that grows under it once typing ends (`barAt` to move it), an optional small accent `label` above (it appears at `squareAt`), and an optional typed `sub` line under the bar (`subAt`).

```json
{ "id": "ch_play", "type": "chapter", "from": "@No matter", "n": false, "title": "Playwright", "titleAt": "@playwright", "cps": 22,
  "sub": "uses your web browser", "subAt": "@use your" }
```

## stat

An info card that fills in from skeletons: a title, a description, a big number, stars and chips. The card is 520 tall and centred in the panel.

```json
{ "id": "repo", "type": "stat", "from": "@impeccable", "icon": "repo",
  "title": "pbakaus/impeccable", "titleAt": "@impeccable", "desc": "The design vocabulary for your coding agent", "descAt": "@design",
  "number": { "at": "@impeccable+0.2", "value": 110, "suffix": "k", "label": "GitHub stars" },
  "chips": [ { "text": "Apache-2.0", "style": "outline", "at": "@free" }, { "text": "Free · open source", "at": "@free+0.2" } ] }
```

- `icon` (`repo`), `title`, `titleAt` (a skeleton bar until then), `cps`.
- `desc` and `descAt`. Leave `desc` out to show a skeleton line, or set `false` for no line.
- `number {at, value, from, dur, decimals, prefix, suffix, size, label, labelAt}`: a skeleton block until `at`, then a count-up.
- `stars {at, dur, count, size, label, labelAt}`: the stars fill one after another over `dur`.
- `chips [{text, style "outline"|"fill", at}]`: they sit on the right. The first is outline and the rest are filled, unless set.
- `h`: the card height (520).

## annotate

A light screen inside the card, which can be a mock page or a screenshot. On it go a scan line, accent marks with label chips, an orange stamp, and then an optional "after" screen.

```json
{ "id": "slop", "type": "annotate", "from": "@identifying", "label": "Slop detector · 62 rules", "labelAt": "@identifying",
  "mock": { "kind": "landing", "heading": "Build faster with AI" },
  "scan": { "at": "@identifying", "dur": 0.9 }, "dim": { "at": "@rid" },
  "marks": [ { "box": "heading", "label": "Inter everywhere", "side": "left", "at": "@rid" },
             { "box": "icon", "label": "Icon tile on every heading", "at": "@rid+0.3" },
             { "box": "button", "label": "Purple gradient", "at": "@ai" },
             { "box": "cards", "label": "Cards in cards", "side": "bottom", "at": "@slop" } ],
  "stamp": { "text": "AI SLOP", "at": "@slop" },
  "after": { "at": "@designs", "mock": { "kind": "editorial" }, "chip": "✓ Polished", "chipAt": "@best" } }
```

- `label` and `labelAt`.
- `image` (a path relative to the story file; blur private details first) with `position` (`top`). Or use `mock {kind, ...}`.
- `scan {at, dur}`: one accent line sweeps down the screen.
- `dim {at}`: darkens everything except the marked boxes. Use it to show only what is being named.
- `marks [{box, label, side, at, size}]`. `box` is an anchor name (below) or `[x, y, w, h]` as fractions of the screen. `side` is `right` (default), `left`, `top` or `bottom`.
- `stamp`: `{text, at, y}` or a list. A list works like states, where each one replaces the last. The stamp sits at the bottom right. Use `y` (a fraction of the screen height, for example 0.36) to move it up when labels low on the right would be covered.
- `after {at, image | mock, chip, chipAt}`: cuts to a second screen and drops the marks. The chip pops in at the top right.

Mock kinds and their anchors:
- `landing` (`heading`, `sub`, `button`): a light SaaS-style page. Anchors: `nav`, `icon`, `heading`, `sub`, `button`, `cards`, `card1`.
- `editorial` (`label`, `heading`, `link`, `imageColor`): a cream page with a serif heading. Anchors: `label`, `heading`, `image`, `link`.
- `profile` (`name`, `rating`, `reviews`, `category`, `address`, `hours`, `phone`, `buttons[3]`): a generic business listing with photos, name, stars, category, info rows and pill buttons. An info row without a value shows a skeleton. Anchors: `photos`, `name`, `rating`, `category`, `info`, `address`, `hours`, `phone`, `details`, `buttons`.
- `form` (`nav[]`, `heading`, `fields[]`, `button`, `pressAt`): a sign-up form. Anchors: `nav`, `heading`, `field1`, `field2`, `button`.

When a real screenshot would explain the point better than a mock, use `image`. Blur names, numbers and faces that aren't the user's, and give marks `[x, y, w, h]` boxes measured on the image.

**Crop screenshots to the screen's shape first.** The image fills the card's screen with `object-fit: cover`: 900×562 (1.6:1) in the panel, 900×384 on the overlay canvas (a 470 tall card). A wider or taller image gets its edges cut off, and marks (fractions of the screen, not of the image) then miss their targets. To make a small detail readable, like a star count or one button, crop close around it rather than showing the whole page. A full GitHub page at 900 px wide is too small to read on a phone. Check the boxes on a debug copy before you render.

## nodes

Two or three boxes, each with an icon and a label, that appear and light up on their words. They can be joined by a loop or by arrows, with an item in the centre and a changing verdict.

```json
{ "id": "loop", "type": "nodes", "from": "@this allows",
  "nodes": [ { "icon": "spark", "label": "Claude", "caption": "Plans", "at": "@this", "litAt": "@claude" },
             { "icon": "terminal", "label": "Codex", "caption": "Reviews", "at": "@this", "litAt": "@chatgpt" } ],
  "center": { "kind": "doc", "text": "PLAN.md", "at": "@plan" },
  "loop": { "at": "@adversarial", "dur": 0.55 },
  "verdict": { "label": "Verdict", "states": [ { "text": "Revise", "at": "@until", "style": "outline" }, { "text": "Approved", "at": "@agree", "style": "fill" } ] } }
```

- `nodes [{icon, label, caption, captionAt, at, litAt, lit, size}]`. Before `at` an empty outline slot holds the place (set `slots: false` to hide it). After `at` the box is dim. At `litAt` it turns accent with a small pulse.
- `boxSize` (172), `cy` (40% of the card height).
- `loop {at, dur, ry}`: two arcs that draw on, one after the other.
- `links [{from, to, at, dur}]`: straight arrows between node indexes.
- `center {kind "chip" | "doc", text, at, w, h, style}`.
- `verdict {label, states [{text, at, style}]}`: a chip at the bottom left that changes state.

## browser

A window with a typed URL, a page on the left, a cursor that moves and clicks, and a side panel of results.

```json
{ "id": "test", "type": "browser", "from": "@claude the", "url": "localhost:3000", "urlAt": "@claude",
  "page": { "heading": "Create your account", "fields": ["Email", "Password"], "button": "Sign up", "pressAt": "@testing" },
  "cursor": { "tag": "Claude", "path": [ { "x": 0.6, "y": 0.1, "at": "@control" }, { "x": 0.2, "y": 0.62, "at": "@testing", "click": true } ] },
  "side": [ { "title": "Accessibility tree", "at": "@internet", "lines": [ "navigation", { "text": "link \"Docs\"", "indent": 1 }, { "text": "not pixels", "dim": true } ] },
            { "title": "Tests", "at": "@testing", "items": [ { "text": "nav links" }, { "text": "form fields" },
              { "text": "sign-up button", "states": [ { "at": "@testing", "state": "fail" }, { "at": "@testing+1.2", "state": "fixed" } ] } ] } ] }
```

- `url` and `urlAt`.
- `page`: form-mock fields, or `image`. `pageW` is the page's share of the card width (0.56).
- `cursor {tag, path [{x, y, at, move, click}]}`. `x` and `y` are fractions of the page. Each point is reached at `at` after a `move`-second glide (0.55). `click` adds a press and a ring.
- `side [{title, at, lines [...], items [{text, at, state | states, fixedText}], stagger}]`. Item states are `ok` (✓), `fail` (✗ in red), `fixed` (accent, with "fixed" after the text) and `wait` (·).

## grid

An optional typed command, then a grid of tiles that appear or light on their words, then typed footer lines.

```json
{ "id": "sources", "type": "grid", "from": "@to figure", "command": { "text": "/last30days claude code", "at": "@saying" },
  "cols": 3, "tiles": [ { "text": "Reddit", "at": "@social", "litAt": "@reddit" }, { "text": "X", "at": "@social", "litAt": "@twitter" } ],
  "footer": [ { "text": "Google aggregates editors.", "at": "@google" }, { "text": "/last30days searches people.", "at": "@google+0.6" } ] }
```

- `command {text, at, cps}`, or `false` for no command line.
- `cols` (3), `tileH` (100).
- `tiles [{text, icon, at, litAt, enter, size}]`: an empty slot until `at`, then a tile, which turns solid accent at `litAt`. Set `slots: false` to hide the empty slots. To make a tile appear already lit, use the same cue for `at` and `litAt`.
- `footer [{text, at, accent, cps, size}]`: typed lines at the bottom (size 24 by default). When there are two or more, the first is dim.

## list

A recap: a title, then numbered rows that slide in and whose number squares light in turn. Usually `full: true`.

```json
{ "id": "recap", "type": "list", "full": true, "from": "@now if", "title": "These five tools", "titleAt": "@these",
  "rows": [ { "text": "Impeccable", "at": "@five", "litAt": "@tools" }, { "text": "Claudex Loop", "at": "@five+0.1", "litAt": "@tools+0.2" } ] }
```

- `title`, `titleAt`.
- `rows [{text, n, at, litAt}]`, `at`, `stagger` (0.12). `n` defaults to 01, 02, …

## cta

One or two big centred lines rising in, with the second usually in the accent, and an optional bobbing down arrow.

```json
{ "id": "end", "type": "cta", "full": true, "from": "@just check",
  "lines": [ { "text": "check the", "at": "@check" }, { "text": "description below", "at": "@description", "accent": true } ],
  "arrow": { "at": "@below" } }
```

- `lines [{text, at, accent}]`, `size` (78 full / 70 panel), `cy`, `arrow {at}`.

## chat

A message thread in the dark style. Messages from others are dark bubbles on the left. Messages from the user are accent bubbles on the right, with typing dots before each one.

```json
{ "id": "dm", "type": "chat", "from": "@customers", "name": "New customer", "icon": "user", "status": "online",
  "badge": { "text": "WhatsApp", "at": "@whatsapp" },
  "messages": [ { "from": "them", "text": "Hi, is this still available?", "typingAt": "@customers", "at": "@message" },
               { "from": "me", "text": "Yes! Delivery today.", "typingAt": "@reply", "at": "@reply+0.6", "time": "10:42" } ] }
```

- `name`, `initials` or `icon`, `avatarColor`, `status`, `badge {text, at, style}`.
- `messages [{from "them" | "me", text, at, typingAt, time}]`. While their message is being typed, the header status reads "typing…".
- Use made-up names and messages unless the user gives real ones. Never put a real person's number or chat on screen.

## code

An editor whose lines type on, one after another. Wrap a word in `[[double brackets]]` to show it in the accent.

```json
{ "id": "how", "type": "code", "from": "@edit", "file": "index.html", "at": "@edit", "cps": 55,
  "lines": [ "<div class=\"scene\">", { "text": "<h1>[[Hello]]</h1>", "indent": 1 }, "</div>", { "text": "gsap.to(\"h1\", { y: 0 })", "at": "@videos" } ] }
```

- `file`, `at`, `cps`.
- `lines [text | {text, at, cps, indent, dim}]`. A line without `at` starts right after the line before it finishes.

## Icons

`icon` fields take these names: spark, terminal, loop, cursor, video, search, pin, clock, photo, chat, phone, star, check, cross, doc, user, users, store, globe, bolt, chart, trend, repo, money, shield, cart, bell, mail, link, heart, lock, tag, calendar, gear, arrow, down, play, box, truck, card, code, eye. They are plain line icons. To add one, put a 24×24 stroke path in `ICONS` in engine.js. Don't add company logos.
