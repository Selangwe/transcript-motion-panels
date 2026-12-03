// Word cues. Any time field in a story can be a cue string instead of seconds:
//   "@verify"            the first "verify" spoken inside the scene
//   "@whatsapp#2"        the second "whatsapp" inside the scene
//   "@location pin"      the first place "location" is followed by "pin" (starts at "location")
//   "@pin$"              the END of the word "pin" (when it finishes)
//   "@verify+0.15"       a fixed offset after the word (or -0.1 before it)
//   "@75*"               a prefix match ("75*" matches "75", "75,000", "750")
// Time fields are: from, to, at, until, and any key ending in "At" (litAt, checkAt, titleAt, ...).
import fs from 'node:fs';

export function norm(w) {
  return String(w).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}*]+/gu, '');
}

// Reads the word file written by capcut-talking-head-style's transcribe.py ("start end prob word")
// and the older "W start end word" format.
export function loadWords(file) {
  const out = [];
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const c = line.split('\t');
    let s, e, w;
    if (c[0] === 'W') { s = +c[1]; e = +c[2]; w = c.slice(3).join(' '); }
    else if (c[0] === 'P') continue;
    else if (c.length >= 4 && !isNaN(+c[0]) && !isNaN(+c[1])) { s = +c[0]; e = +c[1]; w = c.slice(3).join(' '); }
    else if (c.length === 3 && !isNaN(+c[0])) { s = +c[0]; e = +c[1]; w = c[2]; }
    else continue;
    const n = norm(w);
    if (!n) continue;
    out.push({ s, e, w: w.trim(), n });
  }
  // Whisper splits numbers like "75" ",000"; cue the first part with a prefix match ("@75*").
  return out;
}

const CUE_RE = /^@(.+?)(\$)?(?:#(\d+))?(?:([+-]\d*\.?\d+))?$/;
export function isCue(v) { return typeof v === 'string' && v.startsWith('@'); }

export function findCue(words, q, lo, hi) {
  const m = CUE_RE.exec(q.trim());
  if (!m) throw new Error(`bad cue "${q}"`);
  const toks = m[1].trim().split(/\s+/).map(norm).filter(Boolean);
  const useEnd = !!m[2], occ = m[3] ? +m[3] : 1, off = m[4] ? +m[4] : 0;
  const match = (word, tok) => tok.endsWith('*') ? word.n.startsWith(tok.slice(0, -1)) : word.n === tok;
  let count = 0;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w.s < lo - 1e-6 || w.s > hi + 1e-6) continue;
    let ok = true;
    for (let j = 0; j < toks.length; j++) if (!words[i + j] || !match(words[i + j], toks[j])) { ok = false; break; }
    if (!ok) continue;
    if (++count === occ) {
      const last = words[i + toks.length - 1];
      return { t: +((useEnd ? last.e : w.s) + off).toFixed(3), word: words.slice(i, i + toks.length).map(x => x.w).join(' '), ws: w.s };
    }
  }
  throw new Error(`cue "${q}" not found between ${lo.toFixed(2)}s and ${hi.toFixed(2)}s`);
}

const TIME_KEY = k => ['from', 'to', 'at', 'until'].includes(k) || /At$/.test(k);
// Inside a scene, from/to are not times (links use them for node numbers, chat messages for who sent them).
const INNER_TIME_KEY = k => ['at', 'until'].includes(k) || /At$/.test(k);

// Resolves every cue in place and returns a log of [where, cue, word, seconds].
export function resolveStory(story, words) {
  const log = [];
  const need = () => { if (!words) throw new Error('the story uses word cues but has no "words" file'); };
  const R = (v, lo, hi, where) => {
    if (!isCue(v)) return v;
    need();
    const f = findCue(words, v, lo, hi);
    log.push([where, v, f.word, f.t]);
    return f.t;
  };
  const t0 = story.from ?? 0;
  const tEnd = story.to ?? Infinity;
  const scenes = story.scenes || [];
  // scene starts, in order: each searches after the previous scene's start
  let cursor = t0 - 0.3;
  scenes.forEach((s, i) => {
    s.id = s.id || `s${i + 1}`;
    s.from = R(s.from, cursor, tEnd, `${s.id}.from`);
    if (typeof s.from !== 'number') throw new Error(`scene ${s.id} has no "from"`);
    cursor = s.from;
  });
  scenes.forEach((s, i) => {
    const next = scenes.slice(i + 1).find(x => x.from > s.from);
    s.to = R(s.to, s.from, tEnd, `${s.id}.to`) ?? (next ? next.from : story.to);
    if (s.to == null) throw new Error(`scene ${s.id} has no end: give the story a "to"`);
    // everything inside the scene searches its own span (a little either side)
    const walk = (o, path) => {
      if (Array.isArray(o)) { o.forEach((x, k) => walk(x, `${path}[${k}]`)); return; }
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        if (o === s && (k === 'from' || k === 'to')) continue;
        if (INNER_TIME_KEY(k) && isCue(o[k])) o[k] = R(o[k], s.from - 0.35, s.to + 0.35, `${path}.${k}`);
        else if (typeof o[k] === 'object') walk(o[k], `${path}.${k}`);
      }
    };
    walk(s, s.id);
  });
  // HUD: shown time and steps, searched in order across the whole story
  if (story.hud) {
    let c = t0 - 0.3;
    if (isCue(story.hud.show)) { story.hud.show = R(story.hud.show, c, tEnd, 'hud.show'); c = story.hud.show; }
    (story.hud.steps || []).forEach((st, k) => {
      st.at = R(st.at, c, tEnd, `hud.steps[${k}].at`);
      c = st.at;
    });
  }
  return log;
}

// Sanity checks the cue table can't show by itself.
export function checkStory(story) {
  const warn = [];
  const scenes = story.scenes || [];
  scenes.forEach(s => {
    if (s.to <= s.from) warn.push(`${s.id}: ends (${s.to}) before it starts (${s.from})`);
    const times = [s.from];
    const walk = (o, path) => {
      if (Array.isArray(o)) { o.forEach((x, k) => walk(x, `${path}[${k}]`)); return; }
      if (!o || typeof o !== 'object') return;
      for (const k of Object.keys(o)) {
        if (o === s && (k === 'from' || k === 'to')) continue;
        const v = o[k];
        if (INNER_TIME_KEY(k) && typeof v === 'number') {
          if (v > s.to + 0.01) warn.push(`${path}.${k} = ${v} is after the scene ends (${s.to}), so it is never seen`);
          if (v < s.from - 0.4) warn.push(`${path}.${k} = ${v} is before the scene starts (${s.from})`);
          if (k !== 'until') times.push(v);
        } else if (typeof v === 'object') walk(v, `${path}.${k}`);
      }
    };
    walk(s, s.id);
    // dead air: the style puts something new on screen at least every ~3.5 s
    times.push(s.to);
    times.sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) {
      if (times[i] - times[i - 1] > 3.5) warn.push(`${s.id}: nothing new on screen for ${(times[i] - times[i - 1]).toFixed(1)} s (${times[i - 1].toFixed(2)}-${times[i].toFixed(2)}); add a beat or cut to a new scene`);
    }
  });
  return warn;
}
