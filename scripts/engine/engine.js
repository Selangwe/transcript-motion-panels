'use strict';
// Motion-panel engine. Every frame is a pure function of time: window.renderFrame(t) rebuilds the
// stage from the story, so any frame can be rendered in any order (render.mjs uses several pages).
// Times in the story are absolute seconds on the story clock (the clip's, unless the story says so).

const W = 1080;
let MODE = 'panel';          // 'panel' = 1080x960 top half, 'full' = 1080x1920 full screen,
                             // 'overlay' = 1080x1920 transparent, cards over the full-frame speaker (story "canvas": "overlay")
let H = 960;
let STORY = null;
let T = null;                // theme colours

const DEFAULT_THEME = {
  bg: '#1b1a18',      // warm charcoal ground
  card: '#141311',    // card fill, a step darker than the ground
  line: '#2a2927',    // card and slot borders
  line2: '#343331',   // dividers inside cards
  cream: '#e9e7df',   // main text
  dim: '#8a877f',     // secondary text (paths, captions under nodes)
  dim2: '#5c5a54',    // unlit icons and labels
  faint: '#393833',   // skeleton bars, the 0 in 0/5
  accent: '#f2603e',  // the one accent colour
  ink: '#141311',     // text on accent
  paper: '#f2f0eb',   // light mock pages
};
const SANS = "'Inter', system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";
const SERIF = "Georgia, 'Times New Roman', serif";

// Where things sit. Measured from the reference at 720 px wide and scaled by 1.5.
const LAYOUT = {
  panel: { card: { x: 66, y: 108, w: 948, h: 648 }, hud: 780, band: 893 },
  full:  { card: { x: 66, y: 560, w: 948, h: 700 }, hud: 1392, band: 1853 },
  // over the wall above the speaker's head; check the head top (matte.py tops) and move it with the story's "card" or a scene's "rect"
  overlay: { card: { x: 66, y: 60, w: 948, h: 470 }, hud: 560, band: null },
};

// ---------- small helpers ----------
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, k) => a + (b - a) * k;
const EASE = {
  lin: x => x,
  out: x => 1 - Math.pow(1 - x, 3),
  out5: x => 1 - Math.pow(1 - x, 5),
  inOut: x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  back: x => { const c1 = 1.6, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
};
function prog(t, at, dur = 0.3, ease = EASE.out) {
  if (at == null) return 1;
  if (t < at) return 0;
  if (dur <= 0) return 1;
  return ease(clamp((t - at) / dur));
}
const shown = (t, at) => at == null || t >= at;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const UNITLESS = new Set(['opacity', 'zIndex', 'fontWeight', 'lineHeight', 'flex', 'flexGrow', 'flexShrink', 'order']);
function css(o) {
  let s = '';
  for (const k in o) {
    const v = o[k];
    if (v == null || v === false) continue;
    s += k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()) + ':' + (typeof v === 'number' && !UNITLESS.has(k) ? v + 'px' : v) + ';';
  }
  return s;
}
const div = (style, html = '') => `<div style="${css(style)}">${html}</div>`;
const span = (style, html = '') => `<span style="${css(style)}">${html}</span>`;
const abs = (x, y, w, h, style = {}, html = '') => div({ position: 'absolute', left: x, top: y, width: w, height: h, ...style }, html);

// How an element comes in. Returns style to spread into the element.
function enter(t, at, kind = 'fade', dur) {
  if (at == null || kind === 'cut') return t >= (at ?? -1e9) ? {} : { opacity: 0 };
  if (t < at) return { opacity: 0 };
  let k;
  switch (kind) {
    case 'pop':   k = prog(t, at, dur ?? 0.34, EASE.back); return { opacity: clamp((t - at) / 0.08), transform: `scale(${lerp(0.6, 1, k)})` };
    case 'slam':  k = prog(t, at, dur ?? 0.26, EASE.out5); return { opacity: clamp((t - at) / 0.06), transform: `scale(${lerp(1.55, 1, k)})` };
    case 'rise':  k = prog(t, at, dur ?? 0.38); return { opacity: k, transform: `translateY(${(1 - k) * 46}px)` };
    case 'left':  k = prog(t, at, dur ?? 0.26); return { opacity: k, transform: `translateX(${(1 - k) * -26}px)` };
    case 'flash': return { opacity: clamp((t - at) / 0.05) };
    default:      k = prog(t, at, dur ?? 0.22); return { opacity: k, transform: `translateY(${(1 - k) * 14}px)` };
  }
}

// Typewriter. While typing, the cursor is solid; after, it blinks about once a second.
function typed(text, t, at, cps = 32) {
  text = String(text ?? '');
  if (at == null) return { s: text, typing: false, doneAt: -1e9 };
  const doneAt = at + text.length / cps;
  if (t < at) return { s: '', typing: false, doneAt: at, waiting: true };
  const n = Math.floor((t - at) * cps);
  return { s: text.slice(0, Math.min(n, text.length)), typing: n < text.length, doneAt };
}
function cursorOn(t, ty) {
  if (ty && ty.typing) return true;
  const since = t - (ty && ty.doneAt > -1e8 ? ty.doneAt : 0);
  return Math.floor(since / 0.53) % 2 === 0;
}

// Numbers that count up: {value, decimals, sep, prefix, suffix, from, dur}
function fmtNum(v, spec = {}) {
  const d = spec.decimals ?? 0;
  let s = Math.abs(v).toFixed(d);
  const sep = spec.sep ?? ',';
  if (sep) { const [a, b] = s.split('.'); s = a.replace(/\B(?=(\d{3})+(?!\d))/g, sep) + (b ? '.' + b : ''); }
  return (v < 0 ? '-' : '') + (spec.prefix ?? '') + s + (spec.suffix ?? '');
}
function countUp(t, at, spec) {
  if (spec == null) return '';
  if (typeof spec !== 'object') return String(spec);
  const k = prog(t, at, spec.dur ?? 0.75, EASE.out);
  return fmtNum(lerp(spec.from ?? 0, spec.value, k), spec);
}

// The latest item whose `at` has passed (items replace each other).
function current(list, t) {
  let cur = null;
  for (const it of list || []) if (it.at == null || t >= it.at) { if (it.until == null || t < it.until) cur = it; else cur = null; }
  return cur;
}

// ---------- chips, icons, bits ----------
function chip(text, style = 'fill', size = 18, extra = {}) {
  const fill = style === 'fill';
  return span({
    display: 'inline-block', fontFamily: MONO, fontSize: size, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase',
    lineHeight: 1, padding: `${Math.round(size * 0.42)}px ${Math.round(size * 0.6)}px`, whiteSpace: 'nowrap',
    background: fill ? T.accent : 'transparent', color: fill ? T.ink : T.accent, border: `2px solid ${T.accent}`, ...extra,
  }, esc(text));
}

const ICONS = {
  spark: '<path d="M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6M5.3 5.3l4.2 4.2M14.5 14.5l4.2 4.2M5.3 18.7l4.2-4.2M14.5 9.5l4.2-4.2"/>',
  terminal: '<path d="M4 7l5 5-5 5M12 18h8"/>',
  loop: '<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  cursor: '<path d="M5 3l14 7.5-6.2 1.7L10.5 19z" fill="currentColor"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10.5l6-3.5v10l-6-3.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.6-4.6"/>',
  pin: '<path d="M12 22s7-6.4 7-12a7 7 0 1 0-14 0c0 5.6 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="M21 16l-5-5-9.5 8"/>',
  chat: '<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.4-4.8A8.5 8.5 0 1 1 21 11.5z"/>',
  phone: '<path d="M5 3h3.5l2 5-2.4 1.6a11 11 0 0 0 6.3 6.3L16 13.5l5 2V19a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  doc: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  store: '<path d="M3 9l1.6-5h14.8L21 9"/><path d="M4 9v11h16V9"/><path d="M3 9h18"/><path d="M9.5 20v-6h5v6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  chart: '<path d="M4 20V11M10 20V4M16 20v-7M2 20h20"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  repo: '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H20v16H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 23H20v-5"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 2-1.6L22 7H6"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 6.5l10 7 10-7"/>',
  link: '<path d="M10 13.5a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10.5a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  tag: '<path d="M20.6 13.4L13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  truck: '<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  code: '<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
};
function icon(name, size = 32, color = 'currentColor', sw = 2.1) {
  const body = ICONS[name] || ICONS.spark;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" color="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${body}</svg>`;
}
const skel = (w, h = 14, extra = {}) => div({ width: w, height: h, background: T.faint, flex: 'none', ...extra });

// Text that types on, with an optional block cursor.
function typeLine(text, t, at, { cps = 32, cursor = false, color, cursorColor, size } = {}) {
  const ty = typed(text, t, at, cps);
  let cur = '';
  if (cursor) {
    const vis = cursorOn(t, ty);
    cur = span({ display: 'inline-block', width: Math.round(size * 0.58), height: Math.round(size * 1.08), background: cursorColor || T.cream, verticalAlign: `-${Math.round(size * 0.2)}px`, marginLeft: ty.s ? Math.round(size * 0.22) : 0, visibility: vis ? 'visible' : 'hidden' });
  }
  return { html: esc(ty.s) + cur, ty };
}

// ---------- HUD: the progress tracker under the card ----------
function renderHud(t, scene) {
  const h = STORY.hud;
  if (!h || scene?.hud === false) return '';
  if (h.show != null && t < h.show) return '';
  const steps = h.steps || [];
  const total = h.total || steps.length || 5;
  const slotW = 82, slotH = 74, gap = 23, leftW = 186, pad = 12;
  const boxW = leftW + total * slotW + (total - 1) * gap + pad;
  const x0 = Math.round((W - boxW) / 2), y0 = LAYOUT[MODE].hud;
  const n = steps.filter(s => t >= s.at).length;
  const showK = prog(t, h.show, 0.25);
  let o = '';
  o += abs(x0, y0, boxW, 98, { border: `1.5px solid ${T.line}`, background: T.card, opacity: showK });
  o += abs(x0 + 22, y0 + 16, leftW, 20, { display: 'flex', alignItems: 'center', gap: '9px', opacity: showK },
    div({ width: 14, height: 14, background: T.accent }) +
    span({ fontFamily: MONO, fontSize: 13, letterSpacing: '0.06em', textTransform: 'uppercase', color: '#bdbab1', whiteSpace: 'nowrap' }, esc(h.label || '')));
  o += abs(x0 + 22, y0 + 44, leftW, 44, { display: 'flex', alignItems: 'flex-end', gap: '2px', fontFamily: MONO, fontSize: 36, lineHeight: 1, color: T.cream, opacity: showK },
    span({ color: n === 0 ? T.faint : T.cream }, String(n)) + span({}, '/' + total) +
    div({ width: 11, height: 11, background: T.faint, marginLeft: 26, marginBottom: 6 }));
  for (let k = 0; k < total; k++) {
    const sx = x0 + leftW + pad + k * (slotW + gap) - 8, sy = y0 + 12;
    const st = steps[k];
    if (st && t >= st.at) {
      const kk = prog(t, st.at, 0.34, EASE.back);
      o += abs(sx, sy, slotW, slotH, { background: T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${lerp(0.55, 1, kk)})`, opacity: clamp((t - st.at) / 0.06) },
        icon(st.icon || 'spark', 30, T.ink, 2.4));
    } else {
      o += abs(sx, sy, slotW, slotH, { border: `1.5px solid ${T.line}`, opacity: showK });
    }
  }
  return o;
}

// ---------- the ASCII band along the seam ----------
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const BAND_CACHE = {};
function bandRow(r, tick) {
  const key = r + ':' + tick;
  if (BAND_CACHE[key]) return BAND_CACHE[key];
  const N = 92, rnd = mulberry32(4242 + r * 977);
  const pick = () => { const x = rnd(); return x < 0.34 ? '=' : x < 0.6 ? '+' : x < 0.86 ? '#' : ' '; };
  let a = [];
  while (a.length < N) { const c = pick(); const len = c === ' ' ? 1 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 16); for (let i = 0; i < len; i++) a.push(c); }
  a = a.slice(0, N);
  const m = mulberry32(tick * 131 + r * 7 + 1);
  for (let k = 0; k < 3; k++) {
    const p = Math.floor(m() * N), len = 2 + Math.floor(m() * 7), x = m(), c = x < 0.33 ? '=' : x < 0.62 ? '+' : x < 0.9 ? '#' : ' ';
    for (let i = p; i < Math.min(N, p + len); i++) a[i] = c;
  }
  return (BAND_CACHE[key] = a.join(''));
}
function renderBand(t, scene) {
  if (MODE === 'overlay' || STORY.band === false || scene?.band === false) return '';
  const y = LAYOUT[MODE].band, tick = Math.floor(t / 0.45);
  const row = r => esc(bandRow(r, tick)).replace(/ /g, '&nbsp;');
  return abs(0, y, W, 56, { fontFamily: MONO, fontSize: 20, lineHeight: '25px', color: '#55534d', whiteSpace: 'nowrap', overflow: 'hidden', letterSpacing: '-0.2px' },
    div({}, row(0)) + div({}, row(1))) +
    abs(792, y + 54, 150, 2, { background: T.accent, opacity: 0.85 });
}

// ---------- frame ----------
function activeScene(t) {
  const list = STORY.scenes;
  if (MODE === 'full') return null;
  let cur = null;
  for (const s of list) if (!s.full && t >= s.from - 1e-6) cur = s;
  if (!cur) cur = list.find(s => !s.full) || null;
  return cur;
}

window.loadStory = async function (story, mode) {
  STORY = story;
  MODE = mode || 'panel';
  H = MODE === 'panel' ? 960 : 1920;
  T = { ...DEFAULT_THEME, ...(story.theme || {}) };
  if (MODE === 'overlay' && story.card) LAYOUT.overlay.card = { ...LAYOUT.overlay.card, ...story.card };
  const st = document.getElementById('stage');
  st.style.height = H + 'px';
  const ground = MODE === 'overlay' ? 'transparent' : T.bg;   // overlay: render.mjs screenshots with omitBackground
  st.style.background = ground;
  st.style.color = T.cream;
  document.body.style.background = ground;
  document.documentElement.style.background = ground;
  // load every image the story uses before the first frame
  const urls = [];
  JSON.stringify(story, (k, v) => { if ((k === 'image' || k === 'src') && typeof v === 'string') urls.push(v); return v; });
  await Promise.all(urls.map(u => new Promise(res => { const im = new Image(); im.onload = im.onerror = () => res(); im.src = u; })));
  await document.fonts.load('500 40px Inter');
  await document.fonts.load('400 40px "JetBrains Mono"');
  await document.fonts.ready;
  return { w: W, h: H };
};

window.renderFrame = function (t, sceneId) {
  const st = document.getElementById('stage');
  let scene;
  if (MODE === 'full') scene = STORY.scenes.find(s => s.id === sceneId) || STORY.scenes.find(s => s.full && t >= s.from && t < s.to);
  else scene = activeScene(t);
  let html = '';
  if (scene) {
    const fn = SCENES[scene.type];
    if (!fn) throw new Error('unknown scene type: ' + scene.type);
    const r = { ...(scene.rect || LAYOUT[MODE].card) };
    let body = fn(scene, t, r);
    if (MODE === 'overlay') {
      // over live video the card itself comes and goes: cardIn (an enter kind) at the scene's start, out from cardOutAt
      const inn = scene.cardIn ? enter(t, scene.from, scene.cardIn) : {};
      const out = scene.cardOutAt != null ? prog(t, scene.cardOutAt, scene.cardOutDur ?? 0.26, EASE.inOut) : 0;
      const op = (inn.opacity ?? 1) * (1 - out);
      body = div({ position: 'absolute', left: 0, top: 0, width: W, height: H, opacity: op, transformOrigin: `${r.x + r.w / 2}px ${r.y + r.h / 2}px`,
        transform: `${inn.transform || ''} translateY(${-out * 34}px) scale(${1 - out * 0.04})` }, body);
    }
    html += body;
  }
  html += renderHud(t, scene);
  html += renderBand(t, scene);
  st.innerHTML = html;
  return scene ? scene.id : null;
};
