#!/usr/bin/env python3
"""Make video/9japr3dict_X_cut.mp4 (~71s) + .srt from the existing scene renders in video/build/ and the
narration in video/audio/. Burned-in captions are Pillow PNGs overlaid with ffmpeg (this ffmpeg has no drawtext).
Every cut is at a sentence boundary from the edge-tts VTT files, so no word is cut.
Run from anywhere: ~/tools/venv/bin/python video/scripts/make_x_cut.py   (ffmpeg on PATH)"""
import os, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

V = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
B, A = os.path.join(V, "build"), os.path.join(V, "audio")
XB = os.path.join(B, "x"); os.makedirs(XB, exist_ok=True)
LEAD = 0.4  # narration starts 0.4s into each scene
FONT = ImageFont.truetype(os.path.expanduser("~/tools/fonts/Poppins-SemiBold.ttf"), 42)
SHOW = [("P M A M M", "pm-AMM"), ("N P F L", "NPFL"), ("L M S R", "LMSR"), ("mock U S D C", "mUSDC"), ("Naija predict", "9japr3dict")]

# Caption regions (centre x, bottom y, max width px, max lines). Demo captions sit in the right-hand panel,
# above the "Solana devnet · mock USDC" label, so they never cover the bot's buttons.
WIDE = (960, 1040, 1500, 2)
LOW1 = (960, 1068, 1700, 1)    # scenes with content low on screen: one line, at the very bottom
DESK = (1440, 930, 700, 2)
PHONE = (1345, 930, 800, 2)

# (name, source mp4s, in, out, narration scene, caption region). Times are scene-local seconds.
PIECES = [
    ("hook", ["s1"], 0.0, LEAD + 10.539 + 0.5, "s1", WIDE),
    ("intro", ["s3"], LEAD + 2.552, LEAD + 6.723 + 0.4, "s3", WIDE),
    ("bet", ["s5a"], 0.0, 13.4, "s5a", DESK),
    ("settle", ["s5c"], 0.0, 12.5, "s5c", DESK),
    ("phone", ["s5d", "s5e"], 0.0, 13.0, "s5d", PHONE),
    ("why", ["s6"], LEAD + 19.342, 26.066, "s6", LOW1),
    ("end", ["s8"], LEAD + 5.276, 15.133, "s8", LOW1),
]

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: sys.exit(f"FAILED: {' '.join(cmd)}\n{r.stderr[-2500:]}")
    return r.stdout

def secs(s):
    h, m, rest = s.split(":"); return int(h) * 3600 + int(m) * 60 + float(rest.replace(",", "."))

def vtt(scene):
    raw = open(os.path.join(B, f"vo_{scene}.vtt"), encoding="utf8").read()
    out = []
    for a, b, text in re.findall(r"([\d:.,]+) --> ([\d:.,]+)\n(.+?)(?:\n\n|\Z)", raw, re.S):
        text = " ".join(text.split())
        for old, new in SHOW: text = text.replace(old, new)
        out.append((secs(a) + LEAD, secs(b) + LEAD, text))
    return out

def wrap(text, width):
    lines, cur = [], ""
    for w in text.split():
        t = f"{cur} {w}".strip()
        if cur and FONT.getlength(t) > width: lines.append(cur); cur = w
        else: cur = t
    return lines + [cur]

def caption_png(lines, path):
    lh = 58; pad = 24
    w = int(max(FONT.getlength(l) for l in lines)) + pad * 2; h = lh * len(lines) + pad * 2
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(shadow)
    for i, l in enumerate(lines):
        d.text(((w - FONT.getlength(l)) / 2, pad + i * lh), l, font=FONT, fill=(0, 0, 0, 255), stroke_width=4, stroke_fill=(0, 0, 0, 255))
    shadow = shadow.filter(ImageFilter.GaussianBlur(7))
    shadow.putalpha(shadow.getchannel("A").point(lambda v: min(255, int(v * 1.6))))
    d = ImageDraw.Draw(shadow)
    for i, l in enumerate(lines):
        d.text(((w - FONT.getlength(l)) / 2, pad + i * lh), l, font=FONT, fill="white")
    shadow.save(path)
    return w, h

def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"

def main():
    parts, srt, t_global = [], [], 0.0
    for name, srcs, t_in, t_out, scene, (cx, bottom, width, maxl) in PIECES:
        dur = t_out - t_in
        if len(srcs) == 1: src = os.path.join(B, srcs[0] + ".mp4")
        else:
            src = os.path.join(XB, name + "_src.mp4"); lst = os.path.join(XB, name + ".txt")
            open(lst, "w").write("".join(f"file '{os.path.join(B, s)}.mp4'\n" for s in srcs))
            run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", src])
        # captions: whole sentences inside [t_in, t_out], split into chunks of maxl lines, timed by characters
        caps = []
        for a, b, text in vtt(scene):
            if a < t_in - 0.05 or a >= t_out: continue
            lines = wrap(text, width); chunks = [lines[i:i + maxl] for i in range(0, len(lines), maxl)]
            total = sum(len(" ".join(c)) for c in chunks); t = a
            for c in chunks:
                d = (b - a) * len(" ".join(c)) / total; caps.append((t - t_in, t + d - t_in, c)); t += d
        caps = [(max(0, a), min(dur, b if i == len(caps) - 1 else min(b, caps[i + 1][0] - 0.01)), c) for i, (a, b, c) in enumerate(caps)]
        inputs, flt, last = [], [], "[0:v]"
        for i, (a, b, lines) in enumerate(caps):
            png = os.path.join(XB, f"{name}_cap{i}.png"); w, h = caption_png(lines, png)
            inputs += ["-i", png]
            flt.append(f"{last}[{i + 2}:v]overlay={cx - w // 2}:{bottom - h}:enable='between(t,{a:.3f},{b:.3f})'[v{i}]"); last = f"[v{i}]"
            srt.append((t_global + a, t_global + b, "\n".join(lines)))
        vo = os.path.join(A, f"vo_{scene}.mp3"); ms = int(LEAD * 1000)
        flt.append(f"[1:a]aresample=48000,adelay={ms}|{ms},apad,atrim=start={t_in:.3f}:end={t_out:.3f},asetpts=PTS-STARTPTS,"
                   f"afade=t=in:d=0.03,afade=t=out:st={dur - 0.05:.3f}:d=0.05[a]")
        vmap = last if caps else "0:v"
        out = os.path.join(XB, f"{len(parts):02}_{name}.mkv")
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t_in:.3f}", "-t", f"{dur:.3f}", "-i", src, "-i", vo, *inputs,
             "-filter_complex", ";".join(flt), "-map", vmap if vmap == "0:v" else vmap, "-map", "[a]",
             "-t", f"{dur:.3f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
             "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2", out])
        parts.append(out); print(f"{name}: {t_global:5.1f}s +{dur:.1f}s, {len(caps)} captions"); t_global += dur
    lst = os.path.join(XB, "concat.txt"); open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
    joined = os.path.join(XB, "joined.mkv")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", joined])
    final = os.path.join(V, "9japr3dict_X_cut.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-i", joined, "-map", "0:v", "-map", "0:a", "-c:v", "copy",
         "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000", "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
         "-t", f"{t_global:.3f}", "-movflags", "+faststart", final])
    with open(os.path.join(V, "9japr3dict_X_cut.srt"), "w", encoding="utf8") as f:
        for i, (a, b, text) in enumerate(srt, 1): f.write(f"{i}\n{srt_time(a)} --> {srt_time(b)}\n{text}\n\n")
    print("DONE", final, f"{t_global:.1f}s")

if __name__ == "__main__":
    main()
