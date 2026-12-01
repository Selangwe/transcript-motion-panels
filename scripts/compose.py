"""Preview a rendered story on the real speaker, and make contact sheets.

  preview: the top-half panel over the speaker's bottom half, each full-screen clip on top at its time,
           and the clip's own sound. This is a check of timing and look, not the CapCut render.
      py -I compose.py preview <render dir>/story.resolved.json --video <clip> [--top 403]
                               [--offset 0] [--from S --to S] [--out preview.mp4]
      --top     where the bottom half's window starts in the clip scaled to 1080x1920 (pixels from the top).
                From a CapCut speaker_split at scale 1.0: top = 960 + y * 960 (y -0.582 -> 401). Other scales
                aren't reproduced here; the preview only checks timing and look.
      --offset  clip second at story second 0, when the story clock is not the clip clock.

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
    elif sys.argv[1] == "sheet":
        sheet(sys.argv[2], float(sys.argv[3]), sys.argv[4], int(sys.argv[5]), [float(x) for x in sys.argv[6:]])
    else:
        sys.exit(__doc__)
