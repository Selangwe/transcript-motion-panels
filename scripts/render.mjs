#!/usr/bin/env node
// Renders a story (story.json) to video, frame by frame, in headless Chromium.
//   split scenes  -> one continuous top-half panel, 1080x960:   <out>/panel_<from>-<to>s.mp4
//   full scenes   -> one full-screen clip each, 1080x1920:      <out>/full_<id>.mp4
//   "canvas": "overlay" -> split scenes render as cards on a transparent 1080x1920 page instead: <out>/overlay_<from>-<to>s.mov (alpha)
// It first resolves every word cue against the transcript and prints the cue table.
//
// usage: node render.mjs <story.json> [--out DIR] [--workers 4] [--only panel|full|<scene id>]
//                        [--still 51.2,52.4,...] [--from S --to S] [--crf 14] [--keep-frames] [--check]
//   --still   renders just those moments to PNG and a contact sheet (fast; use it before a full render)
//   --check   resolves cues and prints the table and warnings, renders nothing
import { createRequire } from 'node:module';
import { execSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadWords, resolveStory, checkStory } from './cues.mjs';

const require = createRequire(import.meta.url);
function loadPlaywright() {
  try { return require('playwright'); } catch {
    const root = execSync('npm root -g').toString().trim();
    return require(path.join(root, 'playwright'));
  }
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
if (!argv[0] || argv[0].startsWith('--')) { console.error('usage: node render.mjs <story.json> [--out DIR] [--workers 4] [--only panel|full|<id>] [--still t1,t2] [--check]'); process.exit(2); }
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const flag = n => argv.includes('--' + n);

const STORY_FILE = path.resolve(argv[0]);
const STORY_DIR = path.dirname(STORY_FILE);
const OUT = path.resolve(opt('out', path.join(STORY_DIR, 'render')));
const WORKERS = Math.max(1, parseInt(opt('workers', '4'), 10));
const CRF = opt('crf', '14');
const ONLY = opt('only', null);

function findFfmpeg() {
  if (process.env.MOTION_FFMPEG && fs.existsSync(process.env.MOTION_FFMPEG)) return process.env.MOTION_FFMPEG;
  for (const py of ['py', 'python3', 'python']) {
    const r = spawnSync(py, ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim() && fs.existsSync(r.stdout.trim())) return r.stdout.trim();
  }
  return 'ffmpeg';
}
const fmt = x => (+x).toFixed(2).replace(/\.?0+$/, '');
const abspath = p => (path.isAbsolute(p) ? p : path.join(STORY_DIR, p));

// ---- load and resolve the story ----
const story = JSON.parse(fs.readFileSync(STORY_FILE, 'utf8'));
story.fps = story.fps || 30;
const words = story.words ? loadWords(abspath(story.words)) : null;
let log;
try { log = resolveStory(story, words); } catch (e) { console.error('cue error: ' + e.message); process.exit(1); }
if (story.from == null) story.from = Math.min(...story.scenes.map(s => s.from));
if (story.to == null) story.to = Math.max(...story.scenes.map(s => s.to));
// images: make them file URLs the page can load
JSON.stringify(story, function (k, v) {
  if ((k === 'image' || k === 'src') && typeof v === 'string' && !/^(file|data|https?):/.test(v)) this[k] = pathToFileURL(abspath(v)).href;
  return v;
});
fs.mkdirSync(OUT, { recursive: true });
const table = log.map(([where, cue, word, t]) => `${t.toFixed(3).padStart(8)}  ${cue.padEnd(26)} ${('"' + word + '"').padEnd(26)} ${where}`).join('\n');
fs.writeFileSync(path.join(OUT, 'cues.txt'), table + '\n');
console.log(`cues (${log.length}):\n${table}`);
const warnings = checkStory(story);
if (warnings.length) console.log('\nwarnings:\n  ' + warnings.join('\n  '));
console.log('\nscenes:\n' + story.scenes.map(s => `  ${s.id.padEnd(14)} ${s.type.padEnd(10)} ${fmt(s.from).padStart(7)} - ${fmt(s.to).padEnd(7)} ${s.full ? 'FULL SCREEN' : ''}`).join('\n'));
if (flag('check')) process.exit(0);
const OVERLAY = story.canvas === 'overlay';   // transparent 1080x1920 cards over the full-frame speaker

const { chromium } = loadPlaywright();
const FF = findFfmpeg();
const ENGINE = pathToFileURL(path.join(HERE, 'engine', 'index.html')).href;

async function openPage(browser, mode) {
  const h = mode === 'panel' ? 960 : 1920;
  const page = await browser.newPage({ viewport: { width: 1080, height: h }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto(ENGINE);
  await page.evaluate(async ([s, m]) => { await window.loadStory(s, m); }, [story, mode]);
  return page;
}
async function shoot(page, mode, t, sceneId, file) {
  await page.evaluate(([tt, id]) => window.renderFrame(tt, id), [t, sceneId]);
  await page.screenshot({ path: file, type: 'png', omitBackground: mode === 'overlay', clip: { x: 0, y: 0, width: 1080, height: mode === 'panel' ? 960 : 1920 } });
}

function encode(dir, out, alpha = false) {
  // overlay canvas: keep the alpha, lossless PNG in a .mov; compose.py bake puts it over the speaker for CapCut
  const r = alpha
    ? spawnSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(story.fps), '-i', path.join(dir, 'f_%05d.png'),
      '-c:v', 'png', '-pix_fmt', 'rgba', '-an', out], { stdio: 'inherit' })
    : spawnSync(FF, ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', String(story.fps), '-i', path.join(dir, 'f_%05d.png'),
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', CRF, '-preset', 'medium',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-an', out], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg failed on ' + out);
}

async function renderJob(browser, job) {
  const n = Math.max(1, Math.round((job.to - job.from) * story.fps));
  const dir = path.join(OUT, 'frames', job.name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const k = Math.min(WORKERS, n);
  const chunk = Math.ceil(n / k);
  const t0 = Date.now();
  let done = 0;
  await Promise.all(Array.from({ length: k }, async (_, w) => {
    const page = await openPage(browser, job.mode);
    for (let i = w * chunk; i < Math.min(n, (w + 1) * chunk); i++) {
      const t = job.from + i / story.fps;
      await shoot(page, job.mode, t, job.scene, path.join(dir, `f_${String(i).padStart(5, '0')}.png`));
      if (++done % 150 === 0) process.stdout.write(`  ${job.name}: ${done}/${n} frames\n`);
    }
    await page.close();
  }));
  encode(dir, job.file, job.mode === 'overlay');
  if (!flag('keep-frames')) fs.rmSync(dir, { recursive: true, force: true });
  console.log(`  wrote ${job.file}  (${n} frames, ${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}

// contact sheet of PNGs, laid out by the browser itself
async function sheet(browser, items, file, cols = 4) {
  const tiles = items.map(it => `<figure><img src="${pathToFileURL(it.file).href}"><figcaption>${it.label}</figcaption></figure>`).join('');
  const html = `<html><body style="margin:0;background:#000"><div style="display:grid;grid-template-columns:repeat(${cols},360px);gap:4px">${tiles}</div>
    <style>figure{margin:0;position:relative}img{width:360px;display:block}figcaption{position:absolute;left:6px;top:4px;font:bold 22px Arial;color:#ffe600;text-shadow:0 0 3px #000,0 0 3px #000}</style></body></html>`;
  const tmp = path.join(OUT, '_sheet.html');
  fs.writeFileSync(tmp, html);
  const page = await browser.newPage({ viewport: { width: cols * 364, height: 400 } });
  await page.goto(pathToFileURL(tmp).href);
  await page.waitForLoadState('load');
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
  fs.rmSync(tmp);
}

const browser = await chromium.launch();
try {
  if (opt('still')) {
    const times = opt('still').split(',').map(Number).filter(x => !isNaN(x));
    const dir = path.join(OUT, 'stills');
    fs.mkdirSync(dir, { recursive: true });
    const PM = OVERLAY ? 'overlay' : 'panel';
    const panel = await openPage(browser, PM);
    const full = story.scenes.some(s => s.full) ? await openPage(browser, 'full') : null;
    const items = [];
    for (const t of times) {
      const fs_ = story.scenes.find(s => s.full && t >= s.from && t < s.to);
      const file = path.join(dir, `t_${fmt(t)}${fs_ ? '_full' : ''}.png`);
      if (fs_) await shoot(full, 'full', t, fs_.id, file); else await shoot(panel, PM, t, null, file);
      items.push({ file, label: `${t.toFixed(2)}s${fs_ ? ' full' : ''}` });
    }
    const sheetFile = path.join(OUT, 'stills_sheet.png');
    await sheet(browser, items, sheetFile, Math.min(4, items.length));
    console.log(`\nstills: ${dir}\nsheet:  ${sheetFile}`);
  } else {
    const jobs = [];
    const from = +opt('from', story.from), to = +opt('to', story.to);
    if (story.scenes.some(s => !s.full) && (!ONLY || ONLY === 'panel')) {
      const kind = OVERLAY ? 'overlay' : 'panel';
      jobs.push({ name: `${kind}_${fmt(from)}-${fmt(to)}s`, mode: kind, from, to, scene: null, file: path.join(OUT, `${kind}_${fmt(from)}-${fmt(to)}s.${OVERLAY ? 'mov' : 'mp4'}`) });
    }
    for (const s of story.scenes.filter(s => s.full)) {
      if (ONLY && ONLY !== 'full' && ONLY !== s.id) continue;
      jobs.push({ name: `full_${s.id}`, mode: 'full', from: s.from, to: s.to, scene: s.id, file: path.join(OUT, `full_${s.id}.mp4`) });
    }
    console.log(`\nrendering ${jobs.length} clip(s) with ${WORKERS} worker(s), ffmpeg: ${FF}`);
    for (const j of jobs) await renderJob(browser, j);
    // hand-off files: the resolved story (for compose.py) and beats/overlays for the CapCut skill
    const panelJob = jobs.find(j => j.mode === 'panel');
    const overlayJob = jobs.find(j => j.mode === 'overlay');
    story.renders = {
      panel: panelJob ? { file: panelJob.file, from: panelJob.from, to: panelJob.to } : null,
      overlay: overlayJob ? { file: overlayJob.file, from: overlayJob.from, to: overlayJob.to } : null,
      full: jobs.filter(j => j.mode === 'full').map(j => ({ id: j.scene, file: j.file, from: j.from, to: j.to })),
    };
    fs.writeFileSync(path.join(OUT, 'story.resolved.json'), JSON.stringify(story, null, 1));
    const capcut = {
      note: 'Paste into the CapCut project.json (capcut-talking-head-style). Times are on the story clock. Split the beat wherever project.json has a cut, keeping panel_at.',
      beats: panelJob ? [{ from: +panelJob.from.toFixed(6), to: +panelJob.to.toFixed(6), panel: panelJob.file.replace(/\\/g, '/'), panel_at: +panelJob.from.toFixed(6) }] : [],
      overlays: story.renders.full.map(f => ({ from: +f.from.toFixed(6), file: f.file.replace(/\\/g, '/') })),
    };
    if (overlayJob) capcut.overlay_alpha = { from: +overlayJob.from.toFixed(6), to: +overlayJob.to.toFixed(6), file: overlayJob.file.replace(/\\/g, '/'),
      next: 'py -I compose.py bake <render dir>/story.resolved.json --video <speaker video on the story clock>; put the baked clip on the overlay track at from' };
    fs.writeFileSync(path.join(OUT, 'capcut.json'), JSON.stringify(capcut, null, 1));
    console.log(`\nresolved story: ${path.join(OUT, 'story.resolved.json')}\ncapcut beats:   ${path.join(OUT, 'capcut.json')}`);
  }
} finally {
  await browser.close();
}
