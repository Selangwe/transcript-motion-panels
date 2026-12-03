'use strict';
// Scene library. Each scene is (scene, t, rect) -> HTML. `rect` is the card box for the mode
// (LAYOUT in engine.js); full-screen scenes position themselves on the 1080x1920 stage.
// Every time field (at, litAt, checkAt, ...) is absolute seconds, already resolved from word cues.

const SCENES = {};
const BLOCKS = {};

function cardFrame(r, inner, extra = {}) {
  // over live video (overlay canvas) the card needs a shadow to sit off the wall behind it
  const shadow = MODE === 'overlay' ? { boxShadow: '0 22px 60px rgba(0,0,0,0.5), 0 4px 14px rgba(0,0,0,0.35)' } : {};
  return abs(r.x, r.y, r.w, r.h, { background: T.card, border: `1.5px solid ${T.line}`, overflow: 'visible', ...shadow, ...extra }, inner);
}
function starSvg(size, filled, color) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;flex:none"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="${filled ? color : 'none'}" stroke="${filled ? color : T.faint}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
}

// ---------- mock pages (light screens inside cards) ----------
// Each kind draws at the given pixel size and names a few boxes (fractions of the screen)
// that annotation marks can point at: "box": "heading" instead of [x, y, w, h].
const ANCHORS = {
  landing: { nav: [0.02, 0.02, 0.96, 0.1], icon: [0.452, 0.088, 0.092, 0.145], heading: [0.245, 0.25, 0.51, 0.125], sub: [0.24, 0.37, 0.52, 0.07], button: [0.4, 0.462, 0.2, 0.108], cards: [0.03, 0.635, 0.94, 0.345], card1: [0.03, 0.635, 0.3, 0.345] },
  editorial: { label: [0.04, 0.05, 0.3, 0.06], heading: [0.04, 0.13, 0.6, 0.3], image: [0.04, 0.5, 0.46, 0.4], link: [0.54, 0.56, 0.3, 0.08] },
  profile: { photos: [0, 0, 1, 0.3], name: [0.03, 0.335, 0.56, 0.1], rating: [0.03, 0.455, 0.42, 0.07], category: [0.03, 0.525, 0.5, 0.06], info: [0.025, 0.33, 0.57, 0.265], address: [0.03, 0.62, 0.56, 0.08], hours: [0.03, 0.71, 0.56, 0.08], phone: [0.03, 0.8, 0.56, 0.08], details: [0.025, 0.61, 0.57, 0.28], buttons: [0.64, 0.34, 0.33, 0.5] },
  form: { nav: [0.04, 0.03, 0.75, 0.08], heading: [0.04, 0.12, 0.92, 0.1], field1: [0.05, 0.27, 0.9, 0.1], field2: [0.05, 0.4, 0.9, 0.1], button: [0.05, 0.55, 0.45, 0.1] },
};
function resolveBox(box, mock) {
  if (Array.isArray(box)) return box;
  const a = ANCHORS[(mock && mock.kind) || 'landing'] || {};
  return a[box] || [0.1, 0.1, 0.3, 0.2];
}
const grad = 'linear-gradient(135deg,#8b5cf6,#4f46e5)';
function mockPage(spec, w, h) {
  const kind = spec.kind || 'landing';
  const f = (x, y, ww, hh, style, html = '') => abs(Math.round(x * w), Math.round(y * h), ww == null ? null : Math.round(ww * w), hh == null ? null : Math.round(hh * h), style, html);
  let o = '';
  if (kind === 'landing') {
    o += abs(0, 0, w, h, { background: '#f6f5fa' });
    o += f(0.035, 0.045, null, null, { width: 30, height: 30, borderRadius: 8, background: grad });
    for (let i = 0; i < 3; i++) o += f(0.68 + i * 0.1, 0.06, 0.075, null, { height: 11, borderRadius: 6, background: '#e3e1ea' });
    o += f(0.46, 0.1, null, null, { width: Math.round(w * 0.075), height: Math.round(w * 0.075), borderRadius: 16, background: grad });
    o += f(0, 0.255, 1, 0.12, { textAlign: 'center', fontFamily: SANS, fontWeight: 700, fontSize: Math.round(w * 0.058), color: '#1e1b3a', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }, esc(spec.heading ?? 'Build faster with AI'));
    o += f(0, 0.375, 1, 0.07, { textAlign: 'center', fontFamily: SANS, fontSize: Math.round(w * 0.025), color: '#6b6880', whiteSpace: 'nowrap' }, esc(spec.sub ?? 'The all-in-one platform for modern teams'));
    o += f(0, 0.47, 1, 0.1, { display: 'flex', justifyContent: 'center' }, span({ background: grad, color: '#fff', fontFamily: SANS, fontWeight: 600, fontSize: Math.round(w * 0.023), padding: `${Math.round(w * 0.011)}px ${Math.round(w * 0.03)}px`, borderRadius: 999 }, esc(spec.button ?? 'Get started')));
    for (let i = 0; i < 3; i++) {
      o += f(0.03 + i * 0.32, 0.645, 0.3, 0.37, { background: '#fff', border: '1px solid #ebe9f2', borderRadius: 14 },
        div({ position: 'absolute', left: 18, top: 18, width: 26, height: 26, borderRadius: 7, background: grad }) +
        div({ position: 'absolute', left: 18, right: 18, top: 60, height: 70, borderRadius: 8, background: '#f3f2f7' }));
    }
  } else if (kind === 'editorial') {
    o += abs(0, 0, w, h, { background: '#f3efe6' });
    o += f(0.045, 0.06, 0.6, 0.06, { fontFamily: MONO, fontSize: Math.round(w * 0.014), letterSpacing: '0.18em', color: '#8a7f6a', textTransform: 'uppercase' }, esc(spec.label ?? 'Villa · Liguria'));
    o += f(0.045, 0.14, 0.62, 0.3, { fontFamily: SERIF, fontSize: Math.round(w * 0.052), lineHeight: 1.12, color: '#2a2520', letterSpacing: '-0.01em' }, esc(spec.heading ?? 'Fourteen rooms on the Ligurian coast'));
    o += f(0.045, 0.52, 0.45, 0.36, { background: spec.imageColor || '#b4532a' });
    o += f(0.56, 0.58, 0.4, 0.06, { fontFamily: SERIF, fontStyle: 'italic', fontSize: Math.round(w * 0.022), color: '#2a2520', textDecoration: 'underline', textUnderlineOffset: '6px' }, esc(spec.link ?? 'Book a room'));
    o += f(0.56, 0.7, 0.38, null, { height: 1.5, background: '#d6cfbf' });
  } else if (kind === 'profile') {
    o += abs(0, 0, w, h, { background: '#ffffff' });
    const ph = ['#d9d3c7', '#cdc5b6', '#e4ded3'];
    for (let i = 0; i < 3; i++) o += f(i / 3, 0, 1 / 3 - 0.004, 0.3, { background: ph[i] }, spec.photos ? '' : div({ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', opacity: 0.45 }, icon('photo', 42, '#8f8778', 1.8)));
    o += f(0.045, 0.345, 0.56, 0.1, { fontFamily: SANS, fontWeight: 700, fontSize: Math.round(w * 0.05), color: '#1d1c1a', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }, esc(spec.name ?? 'Your Business'));
    let stars = '';
    for (let i = 0; i < 5; i++) stars += starSvg(Math.round(w * 0.026), true, '#e9a23b');
    o += f(0.045, 0.46, 0.5, 0.06, { display: 'flex', alignItems: 'center', gap: '4px', fontFamily: SANS, fontSize: Math.round(w * 0.024), color: '#55524c' }, (spec.rating ? span({ fontWeight: 600, marginRight: 8 }, esc(spec.rating)) : '') + stars + (spec.reviews ? span({ marginLeft: 10, color: '#8c887f' }, esc(spec.reviews)) : ''));
    o += f(0.045, 0.53, 0.55, 0.06, { fontFamily: SANS, fontSize: Math.round(w * 0.023), color: '#77736b', whiteSpace: 'nowrap' }, esc(spec.category ?? 'Shop'));
    const rows = [['pin', spec.address], ['clock', spec.hours], ['phone', spec.phone]];
    rows.forEach(([ic, txt], i) => {
      o += f(0.045, 0.635 + i * 0.09, 0.55, 0.06, { display: 'flex', alignItems: 'center', gap: '16px', fontFamily: SANS, fontSize: Math.round(w * 0.023), color: '#3f3d39', whiteSpace: 'nowrap' },
        icon(ic, Math.round(w * 0.028), '#6f6b63', 2) + (txt ? esc(txt) : skel([260, 210, 180][i], 12, { background: '#e4e0d8' })));
    });
    ['Call', 'Directions', 'Website'].forEach((b, i) => {
      o += f(0.66, 0.37 + i * 0.15, 0.3, 0.11, { border: '1.5px solid #d7d2c7', borderRadius: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontFamily: SANS, fontWeight: 600, fontSize: Math.round(w * 0.021), color: '#2d2b27' },
        icon(['phone', 'arrow', 'globe'][i], Math.round(w * 0.022), '#2d2b27', 2) + esc((spec.buttons || [])[i] ?? b));
    });
  } else if (kind === 'form') {
    o += abs(0, 0, w, h, { background: '#f1efea' });
    o += f(0.06, 0.045, 0.9, 0.06, { display: 'flex', gap: '34px', fontFamily: SANS, fontSize: Math.round(w * 0.04), color: '#3b3a36', whiteSpace: 'nowrap' }, (spec.nav || ['Home', 'Pricing', 'Docs']).map(x => span({}, esc(x))).join(''));
    o += f(0.06, 0.15, 0.9, 0.1, { fontFamily: SANS, fontWeight: 700, fontSize: Math.round(w * 0.072), color: '#1b1a18', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }, esc(spec.heading ?? 'Create your account'));
    const fields = spec.fields || ['Email', 'Password'];
    fields.forEach((fl, i) => {
      o += f(0.06, 0.28 + i * 0.13, 0.88, 0.1, { border: '1.5px solid #d6d2c8', background: '#fbfaf7', display: 'flex', alignItems: 'center', padding: '0 18px', fontFamily: SANS, fontSize: Math.round(w * 0.04), color: '#8f8b82' }, esc(fl));
    });
    const by = 0.3 + fields.length * 0.13;
    const pressed = spec.pressAt != null && spec._t >= spec.pressAt;
    o += f(0.06, by, null, null, { background: pressed ? T.accent : '#1b1a18', color: pressed ? T.ink : '#f4f2ec', fontFamily: SANS, fontWeight: 600, fontSize: Math.round(w * 0.042), padding: `${Math.round(w * 0.025)}px ${Math.round(w * 0.075)}px` }, esc(spec.button ?? 'Sign up'));
  }
  return o;
}

// ---------- blocks used inside the terminal (and the big scene) ----------
BLOCKS.welcome = (b, t, r) =>
  abs(r.x, r.y + 8, r.w, 140, { display: 'flex', gap: '26px', alignItems: 'flex-start', ...enter(t, b.at, b.enter || 'fade') },
    icon(b.icon || 'spark', 56, T.accent, 2.6) +
    div({ fontFamily: SANS, fontWeight: 500, fontSize: 40, lineHeight: 1.26, color: T.cream, whiteSpace: 'pre-line' }, esc(b.text)));

BLOCKS.big = (b, t, r) => {
  const final = b.count ? fmtNum(b.count.value, b.count) : String(b.num ?? '');
  const now = b.count ? countUp(t, b.at, b.count) : final;
  const stack = b.layout ? b.layout === 'stack' : final.length > 2;
  const avail = stack ? r.w : r.w * 0.44;
  const size = b.size || Math.min(stack ? 250 : 340, Math.floor(avail / (final.length * 0.6)));
  let o = '';
  const numStyle = { fontFamily: SANS, fontWeight: 500, fontSize: size, lineHeight: 0.8, letterSpacing: '-0.045em', color: b.numColor || T.accent, whiteSpace: 'nowrap', transformOrigin: 'left center' };
  const wordSize = b.wordSize || Math.round(stack ? Math.min(110, size * 0.5) : size * 0.42);
  const word = b.word ? div({ fontFamily: SANS, fontWeight: 600, fontSize: wordSize, lineHeight: 0.9, letterSpacing: '-0.02em', color: T.cream, whiteSpace: 'nowrap', ...enter(t, b.wordAt ?? b.at, 'fade') }, esc(b.word)) : '';
  const sub = b.sub ? div({ fontFamily: MONO, fontSize: Math.round(wordSize * 0.36), letterSpacing: '0.16em', textTransform: 'uppercase', color: T.cream, whiteSpace: 'nowrap', ...enter(t, b.subAt ?? b.wordAt ?? b.at, 'fade') }, esc(b.sub)) : '';
  if (stack) {
    o += abs(r.x, r.y + 6, r.w, size, { ...numStyle, ...enter(t, b.at, b.enter || 'slam') }, esc(now));
    o += abs(r.x + 6, r.y + size * 0.86 + 22, r.w, wordSize * 1.6, { display: 'flex', alignItems: 'baseline', gap: '28px' }, word + sub);
  } else {
    o += abs(r.x - 6, r.y, size * final.length * 0.62, size * 0.9, { ...numStyle, ...enter(t, b.at, b.enter || 'slam') }, esc(now));
    o += abs(r.x + size * final.length * 0.6 + 34, r.y + size * 0.03, r.w - size * final.length * 0.6, size * 0.76,
      { display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }, word + sub);
  }
  return o;
};

BLOCKS.checklist = (b, t, r) => {
  let o = '';
  const widths = [210, 300, 160, 270, 190, 240];
  const rows = b.rows || [];
  // short lists draw large so the card doesn't look empty; long lists (like the install log) stay small
  const big = b.big ?? (rows.length <= 3 && rows.some(x => x.label));
  const bx = big ? 50 : 30, fs = big ? 46 : 27, ss = big ? 30 : 22;
  const gapY = b.rowH || (big ? 96 : 54);
  rows.forEach((row, k) => {
    const at = row.at ?? (b.at + k * (b.stagger ?? 0.12));
    if (t < at) return;
    const checkAt = row.checkAt ?? at;
    const checked = t >= checkAt;
    const ck = prog(t, checkAt, 0.28, EASE.back);
    const y = r.y + (big ? 14 : 0) + k * gapY;
    const box = checked
      ? div({ width: bx, height: bx, background: T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${lerp(0.5, 1, ck)})`, flex: 'none' }, icon('check', Math.round(bx * 0.8), T.ink, 3))
      : div({ width: bx, height: bx, border: `2px solid ${T.faint}`, flex: 'none' });
    const label = row.label ? span({ fontFamily: MONO, fontSize: fs, color: T.cream, whiteSpace: 'nowrap' }, esc(row.label)) : skel(row.w || widths[k % widths.length], 15);
    const status = row.status && checked ? span({ marginLeft: 'auto', fontFamily: MONO, fontSize: ss, letterSpacing: big ? '0.08em' : 0, textTransform: big ? 'uppercase' : 'none', color: row.statusColor === 'accent' ? T.accent : T.dim, whiteSpace: 'nowrap', ...enter(t, checkAt, 'fade', 0.15) }, esc(row.status)) : '';
    o += abs(r.x, y, r.w, bx + 10, { display: 'flex', alignItems: 'center', gap: big ? '30px' : '22px', ...enter(t, at, 'left', 0.2) }, box + label + status);
  });
  return o;
};

BLOCKS.lines = (b, t, r) => {
  let o = '', at = b.at;
  (b.lines || []).forEach((ln, k) => {
    const L = typeof ln === 'string' ? { text: ln } : ln;
    const start = L.at ?? at;
    const cps = L.cps ?? b.cps ?? 40;
    at = start + L.text.length / cps + 0.08;
    o += abs(r.x, r.y + k * (b.lineH || 48), r.w, 44, { fontFamily: MONO, fontSize: b.size || 28, color: L.accent ? T.accent : L.dim ? T.dim : T.cream, whiteSpace: 'nowrap' }, typeLine(L.text, t, start, { cps }).html);
  });
  return o;
};

// ---------- terminal: header, path, prompt with a typed command, then a body block ----------
SCENES.terminal = (s, t, r) => {
  const P = 42;
  let o = '';
  const ul = prog(t, s.underlineAt ?? s.from, 0.4);
  o += abs(P, 30, r.w - 2 * P - 220, 60, { display: 'flex', alignItems: 'center', gap: '18px' },
    icon(s.icon || 'spark', 40, T.accent, 2.6) +
    div({ position: 'relative', fontFamily: SANS, fontWeight: 500, fontSize: 40, color: T.cream, letterSpacing: '-0.01em', whiteSpace: 'nowrap' },
      esc(s.title ?? '') + div({ position: 'absolute', left: 0, bottom: -7, height: 3, width: (ul * 100) + '%', background: T.accent })));
  if (s.path) o += abs(P, 102, r.w - 2 * P, 34, { fontFamily: MONO, fontSize: 24, color: T.dim, whiteSpace: 'nowrap' }, typeLine(s.path, t, s.pathAt, { cps: 30 }).html);
  o += abs(P, 150, r.w - 2 * P, 1.5, { background: T.line2 });
  if (s.badge) o += abs(r.w - P - 260, 36, 260, 46, { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', transformOrigin: 'right center', ...enter(t, s.badge.at, 'pop') }, chip(s.badge.text, s.badge.style || 'fill', 18));
  const cmd = s.command || {};
  const tl = typeLine(cmd.text ?? '', t, cmd.at, { cps: cmd.cps ?? 26, cursor: s.cursor !== false, size: 40 });
  o += abs(P, 174, r.w - 2 * P, 60, { display: 'flex', alignItems: 'center', gap: '22px', fontFamily: MONO, fontSize: 40, color: T.cream, whiteSpace: 'nowrap' },
    span({ color: T.accent }, '&gt;') + span({}, tl.html));
  const blk = current(s.blocks, t);
  if (blk) o += BLOCKS[blk.type](blk, t, { x: P, y: 262, w: r.w - 2 * P, h: r.h - 262 - 36 }, s);
  return cardFrame(r, o);
};

// ---------- big: one number or word, large, in a plain card ----------
SCENES.big = (s, t, r) => {
  let o = '';
  if (s.label) o += abs(44, 34, r.w - 88, 30, { fontFamily: MONO, fontSize: 22, letterSpacing: '0.14em', textTransform: 'uppercase', color: T.accent, whiteSpace: 'nowrap' }, typeLine(s.label, t, s.labelAt, { cps: 50 }).html);
  o += BLOCKS.big(s, t, { x: 52, y: s.label ? 120 : 90, w: r.w - 104, h: r.h - 200 });
  (s.chips || []).forEach((c, k) => {
    o += abs(52 + k * 0, r.h - 96 - k * 0, r.w - 104, 50, { display: 'flex', justifyContent: k === 0 ? 'flex-start' : 'flex-end', ...enter(t, c.at, 'pop') }, chip(c.text, c.style || 'fill', c.size || 20));
  });
  return cardFrame(r, o);
};

// ---------- chapter: the orange number square, "/ 05", a typed title ----------
SCENES.chapter = (s, t) => {
  if (s.n === false) {
    // No number: for a video that names its items without counting them (or skips one). A small accent label,
    // the name typed large on its word, and an accent bar that draws under it as the last letter lands.
    const e = enter(t, s.squareAt ?? s.from, s.enter || 'cut');
    const at = s.titleAt ?? s.from + 0.08, cps = s.cps ?? 30, size = s.size ?? (MODE === 'full' ? 104 : 92);
    const ly = MODE === 'full' ? 800 : 330, ty = ly + 58;
    let o = '';
    if (s.label) o += abs(0, ly, W, 34, { textAlign: 'center', fontFamily: MONO, fontSize: 24, letterSpacing: '0.26em', textTransform: 'uppercase', color: T.accent, ...e }, esc(s.label));
    o += abs(0, ty, W, Math.round(size * 1.3), { textAlign: 'center', fontFamily: SANS, fontWeight: 600, fontSize: size, letterSpacing: '-0.025em', color: T.cream, whiteSpace: 'nowrap', lineHeight: 1.2 },
      typeLine(s.title, t, at, { cps }).html);
    const done = at + String(s.title || '').length / cps;
    const bw = Math.min(W - 160, Math.round(String(s.title || '').length * size * 0.56));
    o += abs(Math.round((W - bw) / 2), ty + Math.round(size * 1.34), Math.round(bw * prog(t, s.barAt ?? done, 0.35)), 6, { background: T.accent });
    if (s.sub) o += abs(0, ty + Math.round(size * 1.34) + 34, W, 40, { textAlign: 'center', fontFamily: MONO, fontSize: 26, color: T.dim, whiteSpace: 'nowrap' },
      typeLine(s.sub, t, s.subAt ?? done + 0.2, { cps: 40 }).html);
    return o;
  }
  const total = String(s.total ?? STORY.hud?.total ?? 5).padStart(2, '0');
  const n = String(s.n ?? 1).padStart(2, '0');
  const withCard = !!s.card;
  let sq, sy, titleY, labelY;
  if (MODE === 'full') {
    if (withCard) { sq = 300; sy = 150; titleY = 492; labelY = null; }
    else { sq = 480; sy = 330; titleY = 900; labelY = 248; }
  } else { sq = 320; sy = 150; titleY = 520; labelY = 90; }
  const sx = Math.round((W - sq) / 2);
  const e = enter(t, s.squareAt ?? s.from, s.enter || 'cut');
  let o = '';
  if (labelY != null && s.label) o += abs(0, labelY, W, 30, { textAlign: 'center', fontFamily: MONO, fontSize: 21, letterSpacing: '0.2em', textTransform: 'uppercase', color: T.dim, ...e }, esc(s.label));
  o += abs(sx, sy, sq, sq, { background: T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', ...e },
    span({ fontFamily: SANS, fontWeight: 500, fontSize: Math.round(sq * 0.52), color: T.ink, letterSpacing: '-0.045em', lineHeight: 1, marginTop: Math.round(sq * 0.02) }, n));
  o += abs(sx + sq + 18, sy + sq - Math.round(sq * 0.115), 220, 50, { fontFamily: MONO, fontSize: Math.max(22, Math.round(sq * 0.07)), color: T.cream, opacity: 0.85, whiteSpace: 'nowrap', ...e }, '/ ' + total);
  o += abs(0, titleY, W, 60, { textAlign: 'center', fontFamily: MONO, fontWeight: 600, fontSize: 40, letterSpacing: '0.06em', textTransform: 'uppercase', color: T.cream, whiteSpace: 'nowrap' },
    typeLine(s.title, t, s.titleAt ?? s.from + 0.08, { cps: s.cps ?? 55 }).html);
  if (withCard) {
    const cr = MODE === 'full' ? { x: 66, y: 600, w: 948, h: 560 } : LAYOUT.panel.card;
    o += SCENES[s.card.type || 'stat']({ ...s.card, from: s.from }, t, cr);
  }
  return o;
};

// ---------- stat: an info card that fills in (skeleton -> text), a counting number, chips ----------
SCENES.stat = (s, t, r0) => {
  const hh = Math.min(r0.h, s.h ?? 520);
  const r = { ...r0, y: r0.y + Math.round((r0.h - hh) / 2), h: hh };
  const P = 44;
  let o = '';
  const ti = typeLine(s.title ?? '', t, s.titleAt, { cps: s.cps ?? 42 });
  o += abs(P, 40, r.w - 2 * P, 50, { display: 'flex', alignItems: 'center', gap: '18px' },
    icon(s.icon || 'repo', 38, T.cream, 2) + (shown(t, s.titleAt) ? span({ fontFamily: MONO, fontSize: 34, fontWeight: 500, color: T.cream, whiteSpace: 'nowrap' }, ti.html) : skel(380, 28)));
  if (s.desc === false) { /* no description line */ }
  else if (s.desc && shown(t, s.descAt)) o += abs(P, 108, r.w - 2 * P, 30, { fontFamily: MONO, fontSize: 21, color: T.dim, whiteSpace: 'nowrap', ...enter(t, s.descAt, 'flash') }, esc(s.desc));
  else o += abs(P, 116, 540, 13, { background: T.faint });
  o += abs(P, 162, r.w - 2 * P, 1.5, { background: T.line2 });
  let y = 206;
  if (s.number) {
    const nAt = s.number.at;
    if (!shown(t, nAt)) o += abs(P, y + 14, 250, 112, { background: T.faint });
    else o += abs(P, y, 640, 150, { fontFamily: SANS, fontWeight: 400, fontSize: s.number.size ?? 150, letterSpacing: '-0.035em', lineHeight: 1, color: T.cream, whiteSpace: 'nowrap' }, esc(countUp(t, nAt, s.number)));
    if (s.number.label) o += abs(P + 4, y + 160, 600, 24, { fontFamily: MONO, fontSize: 18, letterSpacing: '0.16em', color: T.dim, textTransform: 'uppercase', whiteSpace: 'nowrap', ...enter(t, s.number.labelAt ?? nAt, 'fade') }, esc(s.number.label));
    y += 210;
  }
  if (s.stars) {
    const c = s.stars.count ?? 5, at = s.stars.at, d = s.stars.dur ?? 0.6, size = s.stars.size ?? 74;
    let row = '';
    for (let k = 0; k < c; k++) {
      const sk = at + (k * d) / c, on = t >= sk, kk = prog(t, sk, 0.3, EASE.back);
      row += div({ transform: on ? `scale(${lerp(0.5, 1, kk)})` : 'none' }, starSvg(size, on, T.accent));
    }
    o += abs(P - 4, y + 4, r.w, size + 10, { display: 'flex', gap: '14px' }, row);
    if (s.stars.label) o += abs(P + 4, y + size + 28, 600, 24, { fontFamily: MONO, fontSize: 18, letterSpacing: '0.16em', color: T.dim, textTransform: 'uppercase', whiteSpace: 'nowrap', ...enter(t, s.stars.labelAt ?? at, 'fade') }, esc(s.stars.label));
  }
  (s.chips || []).forEach((c, k) => {
    o += abs(r.w - P - 380, 214 + k * 64, 380, 50, { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', transformOrigin: 'right center', ...enter(t, c.at, 'pop') }, chip(c.text, c.style || (k === 0 ? 'outline' : 'fill'), 19));
  });
  return cardFrame(r, o);
};

// ---------- annotate: a light screen (mock or screenshot), a scan line, marks with labels, a stamp ----------
SCENES.annotate = (s, t, r) => {
  const P = 24;
  let o = '';
  const after = !!(s.after && t >= s.after.at);
  if (s.label) o += abs(P + 4, 18, r.w - 2 * P, 30, { fontFamily: MONO, fontSize: 22, letterSpacing: '0.14em', color: T.accent, textTransform: 'uppercase', whiteSpace: 'nowrap' }, typeLine(s.label, t, s.labelAt, { cps: 50 }).html);
  const sx = P, sy = s.label ? 62 : P, sw = r.w - 2 * P, sh = r.h - sy - P;
  const src = after ? s.after : s;
  const mock = src.mock || {};
  const screen = src.image
    ? `<img src="${src.image}" style="width:100%;height:100%;object-fit:cover;object-position:${src.position || 'top'};display:block">`
    : mockPage({ ...mock, _t: t }, sw, sh);
  o += abs(sx, sy, sw, sh, { overflow: 'hidden', background: T.paper }, screen);
  // dim everything except the marks, when asked (the "highlight only what is named" look)
  if (!after && s.dim && s.dim.at != null && t >= s.dim.at) o += abs(sx, sy, sw, sh, { background: `rgba(20,19,17,${0.55 * prog(t, s.dim.at, 0.3)})` });
  if (s.scan && t >= s.scan.at && t <= s.scan.at + (s.scan.dur ?? 0.9)) {
    const k = EASE.inOut(clamp((t - s.scan.at) / (s.scan.dur ?? 0.9)));
    o += abs(sx - 6, sy + k * sh, sw + 12, 3, { background: T.accent, boxShadow: `0 0 16px 2px ${T.accent}` });
  }
  if (!after) for (const m of s.marks || []) {
    if (t < m.at) continue;
    const b = resolveBox(m.box, mock);
    const bx = sx + b[0] * sw, by = sy + b[1] * sh, bw = b[2] * sw, bh = b[3] * sh;
    const k = prog(t, m.at, 0.16);
    if (s.dim && s.dim.at != null && t >= s.dim.at) o += abs(bx, by, bw, bh, { overflow: 'hidden' },
      div({ position: 'absolute', left: -(bx - sx), top: -(by - sy), width: sw, height: sh }, src.image ? `<img src="${src.image}" style="width:100%;height:100%;object-fit:cover;object-position:${src.position || 'top'};display:block">` : mockPage({ ...mock, _t: t }, sw, sh)));
    o += abs(bx, by, bw, bh, { border: `3px solid ${T.accent}`, opacity: k });
    if (!m.label) continue;
    const side = m.side || 'right';
    const lab = chip(m.label, 'fill', m.size ?? 19);
    const LW = 640;
    let lx, ly, jc = 'flex-start', origin = 'left center';
    if (side === 'right') { lx = bx + bw - 1; ly = by + bh / 2 - 22; }
    else if (side === 'left') { lx = bx - LW + 1; ly = by + bh / 2 - 22; jc = 'flex-end'; origin = 'right center'; }
    else if (side === 'top') { lx = bx - 1.5; ly = by - 42; origin = 'left bottom'; }
    else { lx = bx - 1.5; ly = by + bh - 1; origin = 'left top'; }
    o += abs(lx, ly, LW, 44, { display: 'flex', justifyContent: jc, alignItems: side === 'top' ? 'flex-end' : side === 'bottom' ? 'flex-start' : 'center', transformOrigin: origin, ...enter(t, m.at, 'pop', 0.26) }, lab);
  }
  const stamps = Array.isArray(s.stamp) ? s.stamp : s.stamp ? [s.stamp] : [];
  const stp = after ? null : current(stamps, t);
  // a stamp sits at the bottom right unless it gives y (a fraction of the screen height) to clear other labels
  if (stp) o += abs(sx, stp.y != null ? sy + stp.y * sh : sy + sh - 92, sw - 18, 76, { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', transformOrigin: 'right center', ...enter(t, stp.at, 'slam') },
    span({ background: T.accent, color: '#fff6ef', fontFamily: SANS, fontWeight: 600, fontSize: 48, padding: '6px 18px 8px', lineHeight: 1.1, letterSpacing: '-0.01em', whiteSpace: 'nowrap' }, esc(stp.text)));
  if (after && s.after.chip) o += abs(r.w - 420, -20, 420 + 16, 44, { display: 'flex', justifyContent: 'flex-end', transformOrigin: 'right center', ...enter(t, s.after.chipAt ?? s.after.at + 0.25, 'pop') }, chip(s.after.chip, 'fill', 17));
  return cardFrame(r, o);
};

// ---------- nodes: two or three boxes that light on their words, a centre item, a loop, a verdict ----------
SCENES.nodes = (s, t, r) => {
  let o = '';
  const nodes = s.nodes || [];
  const n = nodes.length || 1;
  const bs = s.boxSize || 172;
  const cy = s.cy ?? Math.round(r.h * 0.4);
  const xs = n === 1 ? [(r.w - bs) / 2] : nodes.map((_, i) => 66 + i * ((r.w - 132 - bs) / (n - 1)));
  if (s.loop && n >= 2) {
    const x1 = xs[0] + bs, x2 = xs[n - 1], cx = (x1 + x2) / 2, rx = (x2 - x1) / 2, ry = s.loop.ry ?? 150;
    const len = Math.PI * Math.sqrt((rx * rx + ry * ry) / 2);
    const d = s.loop.dur ?? 0.55;
    const k1 = prog(t, s.loop.at, d, EASE.inOut), k2 = prog(t, (s.loop.at ?? 0) + d * 0.85, d, EASE.inOut);
    o += `<svg style="position:absolute;left:0;top:0;overflow:visible" width="${r.w}" height="${r.h}"><g fill="none" stroke="${T.accent}" stroke-width="3" stroke-linecap="round">
      <path d="M${x1} ${cy} A ${rx} ${ry} 0 0 1 ${x2} ${cy}" stroke-dasharray="${len}" stroke-dashoffset="${len * (1 - k1)}"/>
      <path d="M${x2} ${cy} A ${rx} ${ry} 0 0 1 ${x1} ${cy}" stroke-dasharray="${len}" stroke-dashoffset="${len * (1 - k2)}"/></g></svg>`;
    void cx;
  }
  (s.links || []).forEach(l => {
    const a = l.from ?? 0, b = l.to ?? a + 1;
    const xa = xs[a] + bs, xb = xs[b], k = prog(t, l.at, l.dur ?? 0.4, EASE.inOut);
    o += abs(xa + 10, cy - 1.5, Math.max(0, (xb - xa - 20) * k), 3, { background: T.accent });
    if (k >= 1) o += abs(xb - 22, cy - 9, 18, 18, {}, `<svg width="18" height="18" viewBox="0 0 18 18"><path d="M2 2l12 7-12 7" fill="none" stroke="${T.accent}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
  });
  if (s.center && shown(t, s.center.at)) {
    const c = s.center, cw = c.w ?? 120, ch = c.h ?? 150;
    if (c.kind === 'chip') o += abs(0, cy - 26, r.w, 52, { display: 'flex', justifyContent: 'center', ...enter(t, c.at, 'pop') }, chip(c.text, c.style || 'fill', 22));
    else {
      let lines = '';
      for (let i = 0; i < 5; i++) lines += div({ height: 5, background: '#b9b4a8', width: ['92%', '78%', '86%', '64%', '80%'][i], marginTop: 9 });
      o += abs((r.w - cw) / 2, cy - ch / 2, cw, ch, { background: '#ebe8df', padding: '14px 14px', ...enter(t, c.at, 'rise') },
        div({ fontFamily: MONO, fontSize: 13, fontWeight: 600, color: T.ink, marginBottom: 6, whiteSpace: 'nowrap', overflow: 'hidden' }, esc(c.text ?? 'PLAN.md')) + lines);
    }
  }
  nodes.forEach((nd, i) => {
    const x = xs[i], y = cy - bs / 2;
    if (!shown(t, nd.at)) {
      // an empty box holds the place until the word that names it (nothing readable early)
      if (s.slots !== false) o += abs(x, y, bs, bs, { border: `2px solid ${T.line2}` });
      return;
    }
    const lit = nd.lit === true || (nd.litAt != null && t >= nd.litAt);
    const pulse = lit && nd.litAt != null ? 1 + 0.06 * (1 - prog(t, nd.litAt, 0.3)) : 1;
    o += abs(x, y, bs, bs, { border: `2px solid ${lit ? T.accent : '#3a3934'}`, background: T.card, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '14px', transform: `scale(${pulse})`, ...enter(t, nd.at, 'fade') },
      icon(nd.icon || 'spark', 62, lit ? T.accent : T.dim2, 2.4) +
      span({ fontFamily: SANS, fontWeight: 500, fontSize: nd.size ?? 30, color: lit ? T.cream : T.dim, whiteSpace: 'nowrap' }, esc(nd.label)));
    if (nd.caption && shown(t, nd.captionAt ?? nd.litAt ?? nd.at)) o += abs(x - 60, y + bs + 20, bs + 120, 22, { textAlign: 'center', fontFamily: MONO, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: T.dim, ...enter(t, nd.captionAt ?? nd.litAt ?? nd.at, 'fade') }, esc(nd.caption));
  });
  if (s.verdict) {
    const st = current(s.verdict.states, t);
    if (st) o += abs(44, r.h - 92, r.w - 88, 50, { display: 'flex', alignItems: 'center', gap: '20px' },
      span({ fontFamily: MONO, fontSize: 17, letterSpacing: '0.16em', color: T.dim, textTransform: 'uppercase' }, esc(s.verdict.label ?? 'Verdict')) +
      div({ transformOrigin: 'left center', ...enter(t, st.at, 'pop') }, chip(st.text, st.style || 'outline', 18)));
  }
  return cardFrame(r, o);
};

// ---------- browser: a window with a page, a cursor that moves and clicks, a side panel ----------
function cursorPos(path, t) {
  if (!path || !path.length) return null;
  if (t < path[0].at) return null;
  let p = { x: path[0].x, y: path[0].y };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], move = b.move ?? 0.55, st = b.at - move;
    if (t >= b.at) { p = { x: b.x, y: b.y }; continue; }
    if (t > st) { const k = EASE.inOut((t - st) / move); p = { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }; }
    break;
  }
  return p;
}
SCENES.browser = (s, t, r) => {
  let o = '';
  let dots = '';
  for (let i = 0; i < 3; i++) dots += div({ width: 13, height: 13, background: '#3a3934' });
  o += abs(0, 0, r.w, 66, { borderBottom: `1.5px solid ${T.line}`, display: 'flex', alignItems: 'center', gap: '12px', padding: '0 26px' },
    dots + span({ marginLeft: 16, fontFamily: MONO, fontSize: 25, color: '#c9c6bd', whiteSpace: 'nowrap' }, typeLine(s.url ?? 'localhost:3000', t, s.urlAt, { cps: 40 }).html));
  const px = 22, py = 88, pw = Math.round(r.w * (s.pageW ?? 0.56)), ph = r.h - py - 22;
  const page = s.page || {};
  o += abs(px, py, pw, ph, { background: '#f1efea', overflow: 'hidden' },
    page.image ? `<img src="${page.image}" style="width:100%;height:100%;object-fit:cover;object-position:top;display:block">` : mockPage({ kind: 'form', ...page, _t: t }, pw, ph));
  const sx = px + pw + 30, sw = r.w - sx - 24;
  let sy = py + 6;
  (s.side || []).forEach(sec => {
    if (!shown(t, sec.at)) { sy += 44 + (sec.lines || sec.items || []).length * 30 + 26; return; }
    o += abs(sx, sy, sw, 24, { fontFamily: MONO, fontSize: 15, letterSpacing: '0.14em', color: T.accent, textTransform: 'uppercase', whiteSpace: 'nowrap', ...enter(t, sec.at, 'fade') }, esc(sec.title ?? ''));
    sy += 34;
    (sec.lines || []).forEach((ln, k) => {
      const at = (sec.at ?? 0) + k * (sec.stagger ?? 0.12);
      o += abs(sx + (ln.indent ? 22 : 0), sy, sw, 26, { fontFamily: MONO, fontSize: 17, color: ln.dim ? T.dim : '#cfccc3', whiteSpace: 'nowrap', overflow: 'hidden', ...enter(t, at, 'left', 0.18) }, esc(ln.text ?? ln));
      sy += 30;
    });
    (sec.items || []).forEach((it, k) => {
      const at = it.at ?? (sec.at ?? 0) + k * (sec.stagger ?? 0.2);
      const st = current(it.states || [{ at, state: it.state || 'ok' }], t) || { state: 'wait' };
      const mark = st.state === 'fail' ? span({ color: '#e5484d' }, '✗') : st.state === 'wait' ? span({ color: T.dim2 }, '·') : span({ color: T.accent }, '✓');
      o += abs(sx, sy, sw, 26, { display: 'flex', gap: '10px', fontFamily: MONO, fontSize: 17, color: st.state === 'fixed' ? T.accent : '#cfccc3', whiteSpace: 'nowrap', ...enter(t, at, 'left', 0.18) }, mark + span({}, esc(it.text) + (st.state === 'fixed' ? ' ' + esc(it.fixedText ?? 'fixed') : '')));
      sy += 30;
    });
    sy += 26;
  });
  if (s.cursor) {
    const c = s.cursor, p = cursorPos(c.path, t);
    if (p) {
      const cx = px + p.x * pw, cyy = py + p.y * ph;
      for (const pt of c.path) if (pt.click && t >= pt.at && t < pt.at + 0.4) {
        const k = (t - pt.at) / 0.4;
        o += abs(px + pt.x * pw - 34 * k, py + pt.y * ph - 34 * k, 68 * k, 68 * k, { border: `3px solid ${T.accent}`, borderRadius: '50%', opacity: 1 - k });
      }
      const press = c.path.some(pt => pt.click && t >= pt.at && t < pt.at + 0.12);
      o += abs(cx - 4, cyy - 3, 44, 44, { transform: press ? 'scale(0.86)' : 'none', transformOrigin: 'top left' },
        `<svg width="40" height="40" viewBox="0 0 24 24"><path d="M5 3l14 7.5-6.2 1.7L10.5 19z" fill="#141311" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>`);
      if (c.tag) o += abs(cx + 30, cyy + 16, 300, 36, {}, chip(c.tag, 'fill', 16));
    }
  }
  return cardFrame(r, o);
};

// ---------- grid: a typed command, then tiles that appear and light up on their words ----------
SCENES.grid = (s, t, r) => {
  const P = 42;
  let o = '';
  const hasCmd = s.command !== false;
  if (hasCmd) {
    const cm = s.command || {};
    const tl = typeLine(cm.text ?? '', t, cm.at, { cps: cm.cps ?? 30, cursor: true, size: 34 });
    o += abs(P, 34, r.w - 2 * P, 50, { display: 'flex', gap: '18px', fontFamily: MONO, fontSize: 34, color: T.cream, whiteSpace: 'nowrap' }, span({ color: T.accent }, '&gt;') + span({}, tl.html));
  }
  const tiles = s.tiles || [];
  const cols = s.cols ?? 3, gap = 18;
  const gy = hasCmd ? 122 : 44;
  const tw = (r.w - 2 * P - (cols - 1) * gap) / cols, th = s.tileH ?? 100;
  tiles.forEach((tl, i) => {
    const x = P + (i % cols) * (tw + gap), y = gy + Math.floor(i / cols) * (th + gap);
    if (tl.at != null && t < tl.at) { if (s.slots !== false) o += abs(x, y, tw, th, { border: `1.5px solid ${T.line}` }); return; }
    const lit = tl.litAt != null && t >= tl.litAt;
    o += abs(x, y, tw, th, { border: `1.5px solid ${lit ? T.accent : T.line2}`, background: lit ? T.accent : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', ...enter(t, tl.at, tl.enter || 'pop', 0.3) },
      (tl.icon ? icon(tl.icon, 32, lit ? T.ink : T.dim, 2.2) : '') +
      span({ fontFamily: MONO, fontSize: tl.size ?? 24, fontWeight: lit ? 600 : 400, color: lit ? T.ink : T.cream, whiteSpace: 'nowrap' }, esc(tl.text)));
  });
  const foot = s.footer || [];
  foot.forEach((f, i) => {
    const fy = r.h - 36 - (foot.length - i) * 42;
    o += abs(P, fy, r.w - 2 * P, 38, { fontFamily: MONO, fontSize: f.size ?? 24, color: f.accent ? T.accent : i === 0 && foot.length > 1 ? T.dim : T.cream, whiteSpace: 'nowrap' }, typeLine(f.text, t, f.at, { cps: f.cps ?? 45 }).html);
  });
  return cardFrame(r, o);
};

// ---------- list: a recap of numbered rows that light in turn ----------
SCENES.list = (s, t) => {
  const full = MODE === 'full';
  const rows = s.rows || [];
  const rowH = full ? 118 : 88, gap = full ? 34 : 20, rw = full ? 780 : 760;
  const titleY = full ? 220 : 52, y0 = full ? 360 : 140;
  const x0 = Math.round((W - rw) / 2);
  let o = '';
  if (s.title) o += abs(0, titleY, W, 70, { textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: full ? 56 : 46, color: T.cream, letterSpacing: '-0.015em', whiteSpace: 'nowrap', ...enter(t, s.titleAt ?? s.from, 'fade') }, esc(s.title));
  rows.forEach((row, k) => {
    const at = row.at ?? (s.at ?? s.from) + k * (s.stagger ?? 0.12);
    if (t < at) return;
    const lit = row.litAt != null && t >= row.litAt;
    const y = y0 + k * (rowH + gap);
    o += abs(x0, y, rw, rowH, { border: `1.5px solid ${T.line}`, background: T.card, display: 'flex', alignItems: 'center', ...enter(t, at, 'left', 0.22) },
      div({ width: rowH, height: rowH, flex: 'none', background: lit ? T.accent : '#24231f', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontWeight: 600, fontSize: Math.round(rowH * 0.34), color: lit ? T.ink : T.cream }, esc(row.n ?? String(k + 1).padStart(2, '0'))) +
      span({ marginLeft: 30, fontFamily: SANS, fontWeight: 500, fontSize: Math.round(rowH * 0.36), color: T.cream, whiteSpace: 'nowrap' }, esc(row.text)));
  });
  return o;
};

// ---------- cta: one or two big lines, the second in the accent, an optional bobbing arrow ----------
SCENES.cta = (s, t) => {
  const full = MODE === 'full';
  const lines = s.lines || [];
  const size = s.size ?? (full ? 78 : 70);
  const cy = s.cy ?? (full ? 780 : 380);
  const y0 = cy - (lines.length * size * 1.15) / 2;
  let o = '';
  lines.forEach((ln, k) => {
    o += abs(0, y0 + k * size * 1.15, W, size * 1.2, { textAlign: 'center', fontFamily: SANS, fontWeight: 500, fontSize: size, lineHeight: 1.15, letterSpacing: '-0.02em', color: ln.accent ? T.accent : T.cream, whiteSpace: 'nowrap', ...enter(t, ln.at, 'rise') }, esc(ln.text));
  });
  if (s.arrow && shown(t, s.arrow.at)) {
    const bob = Math.sin((t - s.arrow.at) * Math.PI * 2 * 0.9) * 10;
    o += abs(W / 2 - 34, y0 + lines.length * size * 1.15 + 40 + bob, 68, 68, enter(t, s.arrow.at, 'fade'), icon('down', 68, T.accent, 2.6));
  }
  return o;
};

// ---------- chat: a message thread in the dark style (them on the left, you in the accent) ----------
SCENES.chat = (s, t, r) => {
  let o = '';
  const msgs = s.messages || [];
  const typingNow = msgs.find(m => m.typingAt != null && t >= m.typingAt && t < m.at);
  o += abs(34, 22, 64, 64, { borderRadius: '50%', background: s.avatarColor || T.accent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontWeight: 700, fontSize: 26, color: T.ink },
    s.initials ? esc(s.initials) : icon(s.icon || 'user', 34, T.ink, 2.2));
  o += abs(116, 22, r.w - 300, 36, { fontFamily: SANS, fontWeight: 600, fontSize: 32, color: T.cream, whiteSpace: 'nowrap' }, esc(s.name ?? ''));
  o += abs(116, 62, r.w - 300, 24, { fontFamily: MONO, fontSize: 17, color: typingNow && typingNow.from !== 'me' ? T.accent : T.dim, letterSpacing: '0.04em' }, typingNow && typingNow.from !== 'me' ? 'typing…' : esc(s.status ?? 'online'));
  if (s.badge) o += abs(r.w - 300, 34, 266, 44, { display: 'flex', justifyContent: 'flex-end', transformOrigin: 'right center', ...enter(t, s.badge.at, 'pop') }, chip(s.badge.text, s.badge.style || 'fill', 17));
  o += abs(0, 106, r.w, 1.5, { background: T.line2 });
  let inner = '';
  for (const m of msgs) {
    const me = m.from === 'me';
    if (m.typingAt != null && t >= m.typingAt && t < m.at) {
      let d = '';
      for (let i = 0; i < 3; i++) d += div({ width: 12, height: 12, borderRadius: '50%', background: me ? T.ink : T.cream, opacity: 0.35 + 0.65 * Math.max(0, Math.sin((t - m.typingAt) * 7 - i * 0.9)) });
      inner += div({ alignSelf: me ? 'flex-end' : 'flex-start', background: me ? T.accent : '#24231f', border: me ? 'none' : `1.5px solid ${T.line}`, padding: '20px 24px', display: 'flex', gap: '8px' }, d);
      continue;
    }
    if (t < m.at) continue;
    const k = prog(t, m.at, 0.3, EASE.back);
    inner += div({ alignSelf: me ? 'flex-end' : 'flex-start', maxWidth: '74%', background: me ? T.accent : '#24231f', border: me ? 'none' : `1.5px solid ${T.line}`, color: me ? T.ink : T.cream, fontFamily: SANS, fontSize: 30, lineHeight: 1.3, padding: '16px 22px 14px', transform: `scale(${lerp(0.7, 1, k)})`, transformOrigin: me ? 'right bottom' : 'left bottom', opacity: clamp((t - m.at) / 0.07) },
      esc(m.text) + (m.time ? span({ display: 'block', textAlign: 'right', fontFamily: MONO, fontSize: 14, marginTop: 6, color: me ? 'rgba(20,19,17,.6)' : T.dim }, esc(m.time)) : ''));
  }
  o += abs(30, 124, r.w - 60, r.h - 146, { display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: '16px', overflow: 'hidden' }, inner);
  return cardFrame(r, o);
};

// ---------- code: an editor whose lines type on, with accent keywords ----------
SCENES.code = (s, t, r) => {
  const P = 40;
  let o = '';
  if (s.file) o += abs(P, 26, r.w - 2 * P, 26, { fontFamily: MONO, fontSize: 17, letterSpacing: '0.12em', color: T.dim, textTransform: 'uppercase' }, esc(s.file));
  let at = s.at ?? s.from;
  (s.lines || []).forEach((ln, k) => {
    const L = typeof ln === 'string' ? { text: ln } : ln;
    const start = L.at ?? at, cps = L.cps ?? s.cps ?? 55;
    at = start + L.text.length / cps + 0.05;
    const ty = typed(L.text, t, start, cps);
    // accent anything wrapped in [[double brackets]]
    let shownTxt = esc(ty.s).replace(/\[\[(.*?)(\]\]|$)/g, (m0, a) => `<span style="color:${T.accent}">${a}</span>`).replace(/\[\[|\]\]/g, '');
    o += abs(P + (L.indent || 0) * 30, (s.file ? 70 : 40) + k * 40, r.w - 2 * P, 38, { fontFamily: MONO, fontSize: 24, color: L.dim ? T.dim : '#cfccc3', whiteSpace: 'pre' }, shownTxt);
  });
  return cardFrame(r, o);
};
