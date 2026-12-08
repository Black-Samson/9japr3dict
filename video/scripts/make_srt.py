#!/usr/bin/env python3
"""Make video/9japr3dict_Demo_Master.srt from video/build/vo_<scene>.vtt + timeline.json.
Time = (scene start + 0.4s + cue time) / SPEED, because the final cut was sped up 1.1x.
Max 2 lines x 42 chars; longer sentences are split into several cues, timed by character count."""
import json, os, re
V = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
B = os.path.join(V, "build")
SPEED, LEAD, MAXC = 1.1, 0.4, 42
# The narration spells some words out for the voice; subtitles show them as written.
SHOW = [("P M A M M", "pm-AMM"), ("N P F L", "NPFL"), ("L M S R", "LMSR"), ("mock U S D C", "mUSDC"), ("Naija predict", "9japr3dict")]

def secs(s):
    h, m, rest = s.split(":"); return int(h) * 3600 + int(m) * 60 + float(rest.replace(",", "."))

def srt_time(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"

def wrap(text):
    lines, cur = [], ""
    for w in text.split():
        if cur and len(cur) + 1 + len(w) > MAXC: lines.append(cur); cur = w
        else: cur = f"{cur} {w}".strip()
    return lines + [cur]

cues = []
for scene, start in json.load(open(os.path.join(B, "timeline.json"))).items():
    raw = open(os.path.join(B, f"vo_{scene}.vtt"), encoding="utf8").read()
    for a, b, text in re.findall(r"([\d:.,]+) --> ([\d:.,]+)\n(.+?)(?:\n\n|\Z)", raw, re.S):
        text = " ".join(text.split())
        for old, new in SHOW: text = text.replace(old, new)
        t0, t1 = start + LEAD + secs(a), start + LEAD + secs(b)
        lines = wrap(text)
        chunks = [lines[i:i + 2] for i in range(0, len(lines), 2)]
        total = sum(len(" ".join(c)) for c in chunks); t = t0
        for c in chunks:
            d = (t1 - t0) * len(" ".join(c)) / total
            cues.append([t / SPEED, (t + d) / SPEED, "\n".join(c)]); t += d
cues.sort(key=lambda c: c[0])
for i in range(len(cues) - 1): cues[i][1] = min(cues[i][1], cues[i + 1][0] - 0.01)
out = os.path.join(V, "9japr3dict_Demo_Master.srt")
with open(out, "w", encoding="utf8") as f:
    for i, (a, b, text) in enumerate(cues, 1): f.write(f"{i}\n{srt_time(a)} --> {srt_time(b)}\n{text}\n\n")
print(out, len(cues), "cues")
