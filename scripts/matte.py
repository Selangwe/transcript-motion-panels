"""Speaker cutout (alpha matte) with RobustVideoMatting, on this laptop. Nothing is uploaded.

Run with the whisper env's python (it has onnxruntime and numpy):
  "%USERPROFILE%\\Documents\\CapCut Assets\\_pipeline\\whisper\\env\\Scripts\\python.exe" -I matte.py <video> <out.mkv> [--from s] [--to s] [--ratio 0.4] [--sample fps]

--sample 0.67 matte only one frame every 1.5 s: a quick look at how high the head rises across a whole take, for the split framing
(the matte it writes is then a sampled sequence, not one to composite with).

Writes a lossless grey matte (FFV1 in .mkv, white = speaker) at the video's size and frame rate, for the stretch asked for,
plus <out>.tops.txt: for every frame, the highest row where the speaker is (the head top), to check a split framing.
The model is rvm_mobilenetv3_fp32.onnx (about 15 MB, the official PeterL1n/RobustVideoMatting v1.0.0 release) in
Documents\\CapCut Assets\\_pipeline\\matting. Ask the user before downloading it the first time.
RVM is recurrent: one continuous pass per stretch keeps the edges steady; it settles within a few frames after a jump cut.
"""
import os, re, subprocess, sys
import numpy as np
import onnxruntime as ort

MODEL = os.path.join(os.path.expanduser("~"), "Documents", "CapCut Assets", "_pipeline", "matting", "rvm_mobilenetv3_fp32.onnx")


def ffmpeg():
    import glob
    hits = glob.glob(os.path.expandvars(r"%LOCALAPPDATA%\Python\*\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg*.exe"))
    if not hits:
        sys.exit("ffmpeg from imageio_ffmpeg not found")
    return hits[0]


def main():
    a = sys.argv[1:]
    video, out = a[0], a[1]
    t0 = float(a[a.index("--from") + 1]) if "--from" in a else 0.0
    t1 = float(a[a.index("--to") + 1]) if "--to" in a else None
    ratio = float(a[a.index("--ratio") + 1]) if "--ratio" in a else 0.4
    sample = float(a[a.index("--sample") + 1]) if "--sample" in a else None   # frames per second, for a quick framing check
    FF = ffmpeg()
    info = subprocess.run([FF, "-hide_banner", "-i", video], capture_output=True, text=True).stderr
    w, h = map(int, re.search(r"Video:.*?(\d{3,5})x(\d{3,5})", info).groups())
    fps = float(re.search(r"(\d+(?:\.\d+)?) fps", info).group(1))
    # work at 720 wide (the footage's own size); the matte is scaled back up on writing
    ww, wh = 720, round(720 * h / w / 2) * 2
    cmd = [FF, "-v", "error", "-ss", f"{t0:.6f}", "-i", video]
    if t1 is not None:
        cmd += ["-frames:v", str(round((t1 - t0) * fps))]
    if sample:
        fps = sample
    dec = subprocess.Popen(cmd + ["-vf", (f"fps={sample}," if sample else "") + f"scale={ww}:{wh}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    enc = subprocess.Popen([FF, "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{ww}x{wh}", "-r", str(fps), "-i", "-",
                            "-vf", f"scale={w}:{h}:flags=bicubic", "-c:v", "ffv1", "-pix_fmt", "gray", out], stdin=subprocess.PIPE)
    sess = ort.InferenceSession(MODEL, providers=["CPUExecutionProvider"])
    rec = [np.zeros((1, 1, 1, 1), np.float32)] * 4
    dr = np.array([ratio], np.float32)
    tops, n = [], 0
    while True:
        buf = dec.stdout.read(ww * wh * 3)
        if len(buf) < ww * wh * 3:
            break
        src = np.frombuffer(buf, np.uint8).reshape(wh, ww, 3).transpose(2, 0, 1)[None].astype(np.float32) / 255
        fgr, pha, *rec = sess.run(None, {"src": src, "r1i": rec[0], "r2i": rec[1], "r3i": rec[2], "r4i": rec[3], "downsample_ratio": dr})
        m = (pha[0, 0] * 255 + 0.5).clip(0, 255).astype(np.uint8)
        enc.stdin.write(m.tobytes())
        rows = np.where((m > 128).sum(1) > ww * 0.02)[0]   # a row counts once 2% of it is speaker (ignores stray hairs)
        tops.append(rows[0] * h / wh if len(rows) else h)
        n += 1
        if n % 150 == 0:
            print(f"  {n} frames", flush=True)
    enc.stdin.close()
    enc.wait()
    dec.wait()
    with open(out + ".tops.txt", "w") as f:
        for i, t in enumerate(tops):
            f.write(f"{t0 + i / fps:.3f}\t{t:.0f}\n")
    arr = np.array(tops)
    k = int(arr.argmin())
    print(f"wrote {out}: {n} frames; head top highest at {arr.min():.0f} px (t {t0 + k / fps:.2f} s), "
          f"5th percentile {np.percentile(arr, 5):.0f} px, median {np.median(arr):.0f} px of {h}")


if __name__ == "__main__":
    main()
