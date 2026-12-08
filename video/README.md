# Demo video

Output: `video/9japr3dict_Demo_Master.mp4` (1920x1080, 30 fps, H.264 + AAC 48 kHz, 2:29, -16 LUFS). Upload it to YouTube (Unlisted).

Sources: real screen recordings in `video/captures/` (gitignored, too big for GitHub):
- `Recording 2026-12-08 095955.mp4` (desktop): naira bet 1-17s, Doma bet 18-33s, SOL settle 76-96s. Cropped to the chat column only.
- `ScreenRecording_12-08-2026 18-57-14_1.mp4` (phone): Man City bet 37-43.5s, My predictions 46-52.5s, in a phone frame, not stretched.

Not in the captures, so not shown: Solscan page, Claim payout.

Re-render (needs ffmpeg on PATH and a venv with edge-tts + Pillow):
```
~/tools/venv/bin/python video/scripts/build.py      # ~8-20 min on this laptop; FAST=1 for a draft
# then, to reach ~2:29, the final cut was sped up 1.1x:
ffmpeg -i video/9japr3dict_Demo_Master.mp4 -filter_complex "[0:v]setpts=PTS/1.1[v];[0:a]atempo=1.1[a]" -map "[v]" -map "[a]" -c:v libx264 -crf 18 -c:a aac -shortest out.mp4
```
Traction numbers: put `{"players": N, "bettors": N, "bets": N, "volume": N}` (from /stats) in `video/scripts/traction.json` and re-render; scene 7 then shows them.

Narration text: the `VO` dict at the top of `video/scripts/build.py`. Every spoken claim matches the code or the captures; nothing about real money, mainnet, endorsements or user numbers.
