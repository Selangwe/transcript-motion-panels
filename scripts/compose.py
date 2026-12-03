"""Preview a rendered story on the real speaker, and make contact sheets.

  preview: the top-half panel over the speaker's bottom half, each full-screen clip on top at its time,
           and the clip's own sound. This is a check of timing and look, not the CapCut render.
      py -I compose.py preview <render dir>/story.resolved.json --video <clip> [--top 403]
                               [--offset 0] [--from S --to S] [--out preview.mp4]
      --top     where the bottom half's window starts in the clip scaled to 1080x1920 (pixels from the top).
                From a CapCut speaker_split at scale 1.0: top = 960 + y * 960 (y -0.582 -> 401). Other scales
                aren't reproduced here; the preview only checks timing and look.
      --offset  clip second at story second 0, when the story clock is not the clip clock.

  edit: apply a capcut-talking-head-style project.json's pause cuts and speeds to a preview, so it plays
        like the edited video. The panel and the speaker are cut together, so word sync holds.
      py -I compose.py edit <preview.mp4> <project.json> --start <clip s at preview 0> [--out edited.mp4]

  bake: an overlay-canvas render (story "canvas": "overlay", transparent cards) laid over the full-frame speaker,
        frame-exact, as a full-canvas clip for CapCut's overlay track (mute it; the sound stays on the main track).
      py -I compose.py bake <render dir>/story.resolved.json --video <speaker on the story clock> [--out file]

  sheet: frames of a video at given times (seconds on the video's own clock + start), labelled.
      py -I compose.py sheet <video> <video start s> <out.jpg> <cols> <t> <t> ...
"""
import json, os, subprocess, sys
from io import BytesIO


def ffmpeg():
    exe = os.environ.get("MOTION_FFMPEG")
    if exe and os.path.exists(exe):
        return exe
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


FF = ffmpeg()


def arg(name, default=None, cast=str):
    if "--" + name in sys.argv:
        return cast(sys.argv[sys.argv.index("--" + name) + 1])
    return default


def preview(resolved):
    st = json.load(open(resolved, encoding="utf-8"))
    sp = st.get("speaker", {})
    video = arg("video", sp.get("video"))
    if not video:
        sys.exit("no speaker clip: pass --video or set story.speaker.video")
    top = arg("top", sp.get("top", 403), float)
    offset = arg("offset", sp.get("offset", 0.0), float)
    rd = st.get("renders") or {}
    panel = rd.get("panel")
    t0 = arg("from", panel["from"] if panel else st["from"], float)
    t1 = arg("to", panel["to"] if panel else st["to"], float)
    dur = t1 - t0
    out = arg("out", os.path.join(os.path.dirname(resolved), "preview.mp4"))
    cmd = [FF, "-hide_banner", "-loglevel", "error", "-y",
           "-ss", f"{t0 + offset:.3f}", "-t", f"{dur:.3f}", "-i", video]
    g = [f"[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,crop=1080:960:0:{int(top)},setsar=1,fps={st.get('fps', 30)}[spk]"]
    if panel:
        cmd += ["-ss", f"{max(0.0, t0 - panel['from']):.3f}", "-t", f"{dur:.3f}", "-i", panel["file"]]
        g.append("[1:v]setsar=1[pan]")
        g.append("[pan][spk]vstack=inputs=2[b0]")
    else:
        g.append("color=c=0x1b1a18:s=1080x960:r=30[pan];[pan][spk]vstack=inputs=2:shortest=1[b0]")
    last, n = "b0", (2 if panel else 1)
    for i, f in enumerate(rd.get("full", [])):
        if f["to"] <= t0 or f["from"] >= t1:
            continue
        off = f["from"] - t0
        cmd += ["-itsoffset", f"{off:.3f}", "-i", f["file"]]
        g.append(f"[{last}][{n}:v]overlay=0:0:eof_action=pass:enable='between(t,{off:.3f},{f['to'] - t0 - 0.001:.3f})'[b{i + 1}]")
        last, n = f"b{i + 1}", n + 1
    g.append(f"[{last}]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]")
    cmd += ["-filter_complex", ";".join(g), "-map", "[v]", "-map", "0:a?", "-t", f"{dur:.3f}",
            "-c:v", "libx264", "-crf", "18", "-preset", "fast", "-color_range", "tv", "-colorspace", "bt709",
            "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out]
    subprocess.run(cmd, check=True)
    print("wrote", out)


def bake(resolved):
    """An overlay-canvas render (transparent cards) laid over the full-frame speaker, as one clip for CapCut's overlay track.
    Frame-exact: the speaker's frames from round(from*fps) are taken with trim (not select, whose skipped stretch the
    constant-rate muxer would fill with copies of the first frame). The clip is written the way the speaker is coded, so it
    meets the main track without a colour step: full-range untagged footage stays yuvj420p untagged, anything else BT.709."""
    st = json.load(open(resolved, encoding="utf-8"))
    ov = (st.get("renders") or {}).get("overlay")
    if not ov:
        sys.exit("no overlay render in this story; set \"canvas\": \"overlay\" and render it first")
    video = arg("video", (st.get("speaker") or {}).get("video"))
    if not video:
        sys.exit("no speaker clip: pass --video (on the story clock) or set story.speaker.video")
    fps = st.get("fps", 30)
    f0, f1 = round(ov["from"] * fps), round(ov["to"] * fps)
    out = arg("out", os.path.join(os.path.dirname(resolved), f"overlay_baked_{ov['from']:.2f}-{ov['to']:.2f}s.mp4"))
    info = next((l for l in subprocess.run([FF, "-hide_banner", "-i", video], capture_output=True, text=True).stderr.splitlines() if "Video:" in l), "")
    full_range = "yuvj" in info or "(pc" in info
    tagged = "bt709" in info
    g = (f"[0:v]trim=start_frame={f0}:end_frame={f1},setpts=PTS-STARTPTS,"
         f"scale=1080:1920:force_original_aspect_ratio=increase:in_range=auto:out_range=pc,crop=1080:1920,setsar=1,format=rgb24[s];"
         f"[1:v]format=rgba,setpts=PTS-STARTPTS[o];[s][o]overlay=0:0:format=rgb:eof_action=pass,")
    # packed rgb24, not planar gbrp: through gbrp the footage came back ~2 levels off (28 dB against the untouched clip);
    # through rgb24 it round-trips at 46 dB, so the baked clip meets the main track without a visible step
    if full_range and not tagged:
        g += "format=rgb24[v]"
        enc = ["-pix_fmt", "yuvj420p"]
    else:
        g += "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]"
        enc = ["-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
    subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-i", video, "-i", ov["file"], "-filter_complex", g, "-map", "[v]",
                    "-frames:v", str(f1 - f0), "-r", str(fps), "-c:v", "libx264", "-crf", "14", "-preset", "medium", *enc, "-an",
                    "-movflags", "+faststart", out], check=True)
    print(f"wrote {out}: frames {f0}-{f1 - 1} of {os.path.basename(video)}, {'yuvj420p untagged' if full_range and not tagged else 'BT.709'}")


def probe_duration(video):
    p = subprocess.run([FF, "-hide_banner", "-i", video], capture_output=True, text=True)
    for line in p.stderr.splitlines():
        if "Duration:" in line:
            h, m, s = line.split("Duration:")[1].split(",")[0].strip().split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    sys.exit(f"could not read the length of {video}")


def edit_segments(project, start, end):
    """Kept pieces of [start, end] in clip seconds, each with its speed: the cuts removed, split where speed changes."""
    cuts = sorted((a, b) for a, b in project.get("cuts", []) if b > start and a < end)
    speeds = sorted(project.get("speeds", []) or [{"from": 0.0, "speed": 1.0}], key=lambda x: x["from"])
    keep, t = [], start
    for a, b in cuts:
        if a > t:
            keep.append((t, min(a, end)))
        t = max(t, b)
    if t < end:
        keep.append((t, end))
    marks = [s["from"] for s in speeds]
    out = []
    for a, b in keep:
        pts = [a] + [m for m in marks if a < m < b] + [b]
        for x, y in zip(pts, pts[1:]):
            sp = [s["speed"] for s in speeds if s["from"] <= x + 1e-6]
            out.append((x, y, sp[-1] if sp else 1.0))
    return [s for s in out if s[1] - s[0] > 0.02]


def edit(preview_file, project_file):
    import tempfile
    project = json.load(open(project_file, encoding="utf-8"))
    start = arg("start", 0.0, float)
    out = arg("out", os.path.splitext(preview_file)[0] + "_edited.mp4")
    dur = probe_duration(preview_file)
    segs = edit_segments(project, start, start + dur)
    tmp = tempfile.mkdtemp(prefix="motion_edit_")
    listing = []
    for i, (a, b, sp) in enumerate(segs):
        seg = os.path.join(tmp, f"seg{i:03d}.mp4")
        subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{a - start:.3f}", "-t", f"{b - a:.3f}",
                        "-i", preview_file, "-vf", f"setpts=(PTS-STARTPTS)/{sp},fps=30",
                        "-af", f"asetpts=PTS-STARTPTS,atempo={sp}", "-c:v", "libx264", "-crf", "18", "-preset", "fast",
                        "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709",
                        "-color_trc", "bt709", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", seg], check=True)
        listing.append(f"file '{seg.replace(os.sep, '/')}'")
    lst = os.path.join(tmp, "list.txt")
    open(lst, "w").write("\n".join(listing) + "\n")
    subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst,
                    "-c", "copy", "-movflags", "+faststart", out], check=True)
    total = sum((b - a) / sp for a, b, sp in segs)
    print(f"wrote {out}  ({len(segs)} pieces, {dur:.2f} s of clip -> {total:.2f} s edited)")


def sheet(video, start, out, cols, times, tile_w=360):
    from PIL import Image, ImageDraw, ImageFont
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 24)
    except OSError:
        font = ImageFont.load_default()
    tiles = []
    for t in times:
        p = subprocess.run([FF, "-hide_banner", "-loglevel", "error", "-ss", f"{t - start:.3f}", "-i", video,
                            "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True, check=True)
        im = Image.open(BytesIO(p.stdout)).convert("RGB")
        im = im.resize((tile_w, round(im.height * tile_w / im.width)))
        ImageDraw.Draw(im).text((6, 6), f"{t:.2f}s", font=font, fill=(255, 230, 0), stroke_width=3, stroke_fill="black")
        tiles.append(im)
    rows = (len(tiles) + cols - 1) // cols
    s = Image.new("RGB", (cols * tile_w, rows * tiles[0].height))
    for i, im in enumerate(tiles):
        s.paste(im, ((i % cols) * tile_w, (i // cols) * tiles[0].height))
    s.save(out, quality=88)
    print("wrote", out)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    if sys.argv[1] == "preview":
        preview(sys.argv[2])
    elif sys.argv[1] == "edit":
        edit(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "bake":
        bake(sys.argv[2])
    elif sys.argv[1] == "sheet":
        sheet(sys.argv[2], float(sys.argv[3]), sys.argv[4], int(sys.argv[5]), [float(x) for x in sys.argv[6:]])
    else:
        sys.exit(__doc__)
