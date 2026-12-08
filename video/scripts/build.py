#!/usr/bin/env python3
"""Build video/9japr3dict_Demo_Master.mp4: TTS narration + Pillow motion graphics + real screen captures.
Run from the repo root:  ~/tools/venv/bin/python video/scripts/build.py   (needs ffmpeg on PATH, edge-tts in the venv)
Set FAST=1 for a quick draft encode. Traction numbers come from video/scripts/traction.json if present."""
import json, math, os, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
V = os.path.join(ROOT, "video")
AUD, GFX, BUILD = (os.path.join(V, d) for d in ("audio", "graphics", "build"))
for d in (AUD, GFX, BUILD): os.makedirs(d, exist_ok=True)
CAP = os.path.join(V, "captures")
DESK = os.path.join(CAP, "Recording 2026-12-08 095955.mp4")
PHONE = os.path.join(CAP, "ScreenRecording_12-08-2026 18-57-14_1.mp4")
FONTS = os.path.expanduser("~/tools/fonts")
EDGE = os.path.expanduser("~/tools/venv/bin/edge-tts")
W, H, FPS = 1920, 1080, 30
PRESET = ["-preset", "ultrafast", "-crf", "23"] if os.environ.get("FAST") else ["-preset", "veryfast", "-crf", "18"]

GREEN, BRIGHT, DEEP, MINT = "#008751", "#00A862", "#006B40", "#2BD488"
INK, OFF, RED, GREY = "#0F1A14", "#F4F7F5", "#E5484D", "#8FA39A"

def F(name, size):
    p = {"b": "Poppins-Bold.ttf", "m": "Poppins-Medium.ttf", "s": "Poppins-SemiBold.ttf", "mono": "JetBrainsMono.ttf"}[name]
    return ImageFont.truetype(os.path.join(FONTS, p), size)
CHECK_FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"

def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode: sys.exit(f"FAILED: {' '.join(cmd)}\n{r.stderr[-2000:]}")
    return r.stdout

def duration(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).strip())

# ---------------- narration ----------------
VO = {
 "s1": "Man City go beat Chelsea! Abeg, Chelsea go draw am. Your group chat already has opinions. Now it has odds.",
 "s2": "Nigeria talks football every weekend. But global prediction markets don't list the N P F L or the naira. Local sportsbooks set their own odds, hold your money, and you can't check how results get paid.",
 "s3": "So I built Naija predict. Prediction markets inside Telegram, settled on Solana.",
 "s4": "Here's how it works. A market is posted in the group. Tap YES or NO, and pick an amount. Your bet is a real swap on the PREDICT P M A M M, so the odds move for everyone. After the match, it's settled, and winners claim. Your first tap sets up a wallet with play money. No seed phrase, no app.",
 "s5a": "This is the real bot, on devnet. I pick the naira market, tap NO, then five. The bet lands on chain, and the odds move from fifty to forty-six.",
 "s5b": "Same on Doma United versus Kwara United. Every bet is posted to the chat, with a link to view it on Solana.",
 "s5c": "This SOL market has ended. I settle it: YES won, and the result goes to the group.",
 "s5d": "And on a phone: ten mock U S D C on Man City. Then, My predictions shows every bet, with its status and a Solscan link.",
 "s6": "Why the P M A M M? Order books need market makers that small local markets never get. L M S R makes the house subsidise every market. The P M A M M gives liquidity at every price from a small seed, and it shrinks toward expiry, so small, short markets are safe to run. And Solana's tiny fees and fast confirmations let the group watch the odds move live.",
 "s7": "To be clear: this is a devnet demo with play money. Wallets are custodial, and an admin settles markets, for now. And real money in Nigeria needs a licence first.",
 "s8": "Your group chat already has opinions. Now it has odds. Naija predict. Try it on Telegram today.",
}
TRACTION = None
tp = os.path.join(V, "scripts", "traction.json")
if os.path.exists(tp):
    TRACTION = json.load(open(tp))
    VO["s7"] = (f"In the first day, {TRACTION['bettors']} players placed {TRACTION['bets']} bets on devnet. " + VO["s7"])

def vtt_cues(path):
    cues = []
    for m in re.finditer(r"(\d+):(\d+):(\d+)[.,](\d+) --> ", open(path, encoding="utf8").read()):
        h, mi, s, ms = map(int, m.groups()); cues.append(h * 3600 + mi * 60 + s + ms / 1000)
    return cues

def tts(key):
    mp3, vtt = os.path.join(AUD, f"vo_{key}.mp3"), os.path.join(BUILD, f"vo_{key}.vtt")
    stamp = os.path.join(BUILD, f"vo_{key}.txt")
    if not (os.path.exists(mp3) and os.path.exists(stamp) and open(stamp, encoding="utf8").read() == VO[key]):
        run([EDGE, "--voice", "en-NG-AbeoNeural", "--rate=-5%", "--text", VO[key], "--write-media", mp3, "--write-subtitles", vtt])
        open(stamp, "w", encoding="utf8").write(VO[key])
    cues = vtt_cues(vtt) if os.path.exists(vtt) else []
    return duration(mp3), cues

# ---------------- drawing helpers ----------------
def ease(t): t = max(0.0, min(1.0, t)); return 1 - (1 - t) ** 3

def gradient_bg(c1=BRIGHT, c2=DEEP):
    a, b = Image.new("RGB", (W, H), c1), Image.new("RGB", (W, H), c2)
    mask = Image.linear_gradient("L").resize((W, H)).rotate(0)
    return Image.composite(b, a, mask)

def ink_bg():
    img = Image.new("RGB", (W, H), INK)
    d = ImageDraw.Draw(img)
    for r in range(900, 0, -30):  # faint green glow, top-right
        d.ellipse((W - 300 - r, -300 - r, W - 300 + r, -300 + r), fill=tuple(int(x) for x in (15 + (900 - r) * 0.012, 26 + (900 - r) * 0.035, 20 + (900 - r) * 0.02)))
    return img

def layer(w, h):
    return Image.new("RGBA", (w, h), (0, 0, 0, 0))

def text_layer(txt, font, fill, max_w=None, spacing=10, align="left"):
    lines = wrap(txt, font, max_w) if max_w else txt.split("\n")
    d = ImageDraw.Draw(layer(1, 1))
    bbs = [d.textbbox((0, 0), l or " ", font=font) for l in lines]
    lh = font.size + spacing
    w = max(b[2] for b in bbs) + 4; h = lh * len(lines) + 8
    im = layer(w, h); d = ImageDraw.Draw(im)
    for i, l in enumerate(lines):
        x = (w - bbs[i][2]) / 2 if align == "center" else 0
        d.text((x, i * lh), l, font=font, fill=fill)
    return im

def wrap(txt, font, max_w):
    out = []
    for para in txt.split("\n"):
        line = ""
        for word in para.split(" "):
            t = (line + " " + word).strip()
            if font.getlength(t) <= max_w: line = t
            else: out.append(line); line = word
        out.append(line)
    return out

def bubble(txt, mine=False, font_size=44):
    f = F("m", font_size)
    t = text_layer(txt, f, INK if not mine else "#06301D", max_w=760)
    pad = 34
    im = layer(t.width + pad * 2, t.height + pad * 2 - 10)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=34, fill="#FFFFFF" if not mine else "#DFF7E9")
    im.alpha_composite(t, (pad, pad - 6))
    return im

def card(num, title, body, w=400, h=430, accent=MINT):
    im = layer(w, h); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), radius=28, fill="#16261D", outline="#2A4235", width=2)
    d.ellipse((32, 32, 104, 104), fill=GREEN)
    d.text((68, 70), str(num), font=F("b", 40), fill="white", anchor="mm")
    im.alpha_composite(text_layer(title, F("b", 34), OFF, max_w=w - 64, spacing=6), (32, 130))
    tl = text_layer(title, F("b", 34), OFF, max_w=w - 64, spacing=6)
    im.alpha_composite(text_layer(body, F("m", 26), "#B9CCC2", max_w=w - 64, spacing=8), (32, 140 + tl.height))
    return im

def odds_bar(p_yes, w=1100, h=110, label=True, settled=False):
    im = layer(w, h + 70); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w, h), radius=h // 2, fill=(255, 255, 255, 60))
    if settled:
        d.rounded_rectangle((0, 0, w, h), radius=h // 2, fill=MINT)
        d.text((w / 2, h / 2), "SETTLED  ✓", font=ImageFont.truetype(CHECK_FONT, 52), fill=INK, anchor="mm")
        return im
    yw = max(h, int(w * p_yes))
    d.rounded_rectangle((0, 0, yw, h), radius=h // 2, fill="#FFFFFF")
    if label:
        d.text((40, h / 2), f"YES {round(p_yes * 100)}%", font=F("b", 46), fill=GREEN, anchor="lm")
        d.text((w - 40, h / 2), f"NO {round((1 - p_yes) * 100)}%", font=F("b", 46), fill="#FFFFFF", anchor="rm")
    return im

def logo(size):
    im = Image.open(os.path.join(ROOT, "assets", "9japr3dict-mark.png")).convert("RGBA")
    return im.resize((size, int(im.height * size / im.width)), Image.LANCZOS)

def wordmark(width, dark_bg=True):
    p = os.path.join(ROOT, "assets", "9japr3dict-wordmark-dark.png" if dark_bg else "9japr3dict-wordmark-light.png")
    im = Image.open(p).convert("RGBA")
    return im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)

def wordmark_text(size, base=INK, accent="white"):
    f = F("b", size); parts = [("9ja", accent), ("pr", base), ("3", accent), ("dict", base)]
    w = int(sum(f.getlength(t) for t, _ in parts)) + 8
    im = layer(w, int(size * 1.35)); d = ImageDraw.Draw(im); x = 0
    for t, c in parts: d.text((x, 0), t, font=f, fill=c); x += f.getlength(t)
    return im

def pill(txt, fill=(255, 255, 255, 40), color=OFF, size=26):
    f = F("s", size); tw = f.getlength(txt)
    im = layer(int(tw + 48), size + 30); d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, im.width - 1, im.height - 1), radius=im.height // 2, fill=fill)
    d.text((24, im.height / 2), txt, font=f, fill=color, anchor="lm")
    return im

def with_alpha(im, a):
    if a >= 1: return im
    im = im.copy(); al = im.getchannel("A").point(lambda v: int(v * a)); im.putalpha(al); return im

class Scene:
    """Elements: (layer_or_fn, x, y, t_in, t_out, anim). anim: 'up' (fade+slide up), 'fade', 'pop'."""
    def __init__(self, bg, dur): self.bg, self.dur, self.els = bg, dur, []
    def add(self, im, x, y, t_in, t_out=None, anim="up"): self.els.append((im, x, y, t_in, t_out, anim)); return self
    def frame(self, t):
        img = self.bg.copy().convert("RGBA")
        for im, x, y, t_in, t_out, anim in self.els:
            if t < t_in or (t_out is not None and t > t_out + 0.4): continue
            a = ease((t - t_in) / 0.45)
            if t_out is not None and t > t_out: a *= 1 - ease((t - t_out) / 0.4)
            src = im(t - t_in) if callable(im) else im
            if src is None: continue
            dx, dy = 0, 0
            if anim == "up": dy = int((1 - ease((t - t_in) / 0.45)) * 40)
            if anim == "pop":
                s = 0.85 + 0.15 * ease((t - t_in) / 0.35)
                src = src.resize((max(1, int(src.width * s)), max(1, int(src.height * s))), Image.BILINEAR)
                dx, dy = (im.width - src.width) // 2 if not callable(im) else 0, (im.height - src.height) // 2 if not callable(im) else 0
            xx = int(x if x != "c" else (W - src.width) / 2)
            img.alpha_composite(with_alpha(src, a), (xx + dx, int(y + dy)))
        return img.convert("RGB")

def render(scene, name):
    out = os.path.join(BUILD, f"{name}.mp4")
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-c:v", "libx264", *PRESET, "-pix_fmt", "yuv420p", "-r", str(FPS), out], stdin=subprocess.PIPE)
    n = int(round(scene.dur * FPS))
    for i in range(n): p.stdin.write(scene.frame(i / FPS).tobytes())
    p.stdin.close(); p.wait()
    if p.returncode: sys.exit(f"render failed: {name}")
    return out

def cue(cues, i, dflt):
    return cues[i] + 0.3 if i < len(cues) else dflt

LEAD = 0.4  # narration starts this long after each scene starts

# ---------------- scenes ----------------
def scene1(d, cues):
    s = Scene(gradient_bg(), d)
    s.add(pill("Telegram group  ·  Saturday banter", size=28), 160, 120, 0.1, cue(cues, 2, 6) + 0.3, "fade")
    b = [bubble("Man City go beat Chelsea this Saturday!"), bubble("Abeg, Chelsea go draw am.", mine=True), bubble("Put your money where your mouth is.")]
    t_out = cue(cues, 3, 6.5) - 0.2
    s.add(b[0], 160, 220, 0.2 + LEAD, t_out, "pop")
    s.add(b[1], W - 160 - b[1].width, 400, cue(cues, 2, 3), t_out, "pop")
    s.add(b[2], 160, 580, cue(cues, 2, 3) + 1.2, t_out, "pop")
    t_bar = t_out + 0.3
    s.add(lambda tt: odds_bar(0.5 + 0.03 * ease(tt / 1.2)), "c", 560, t_bar, None, "fade")
    s.add(text_layer("YOUR GROUP CHAT ALREADY HAS OPINIONS.", F("b", 64), "white"), "c", 320, t_bar, None, "up")
    s.add(text_layer("NOW IT HAS ODDS.", F("b", 96), INK), "c", 400, cue(cues, 4, t_bar + 1.5), None, "up")
    s.add(text_layer("Man City beat Chelsea on Sat 12 Dec?", F("m", 34), "#E6F5EC"), "c", 760, t_bar + 0.4, None, "fade")
    return s

def scene2(d, cues):
    s = Scene(ink_bg(), d)
    s.add(text_layer("NIGERIA TALKS FOOTBALL EVERY WEEKEND.", F("b", 62), OFF), 130, 110, LEAD)
    c = [card(1, "Global prediction markets", "No NPFL. No naira. Nothing local to trade.", w=520, h=360),
         card(2, "Local sportsbooks", "They set the odds and they hold your money.", w=520, h=360),
         card(3, "Settlement", "You can't check how results get paid.", w=520, h=360)]
    tc = [cue(cues, 1, 3), cue(cues, 2, 6), cue(cues, 2, 6) + 2.4]
    for i, im in enumerate(c): s.add(im, 130 + i * 570, 300, tc[i])
    s.add(text_layer("THE MARKETS DON'T SPEAK NAIJA.", F("b", 62), MINT), 130, 760, d - 2.6)
    return s

def scene3(d, cues):
    s = Scene(gradient_bg(GREEN, DEEP), d)
    lg = logo(300)
    s.add(lg, "c", 170, 0.1, None, "pop")
    s.add(wordmark_text(130), "c", 500, 0.9)
    s.add(text_layer("Naija prediction markets inside Telegram.\nSettled on Solana.", F("m", 44), "white", align="center"), "c", 730, cue(cues, 1, 2.2))
    return s

def scene4(d, cues):
    s = Scene(ink_bg(), d)
    s.add(text_layer("HOW IT WORKS", F("b", 60), OFF), 130, 90, LEAD)
    steps = [("A market is posted", "“Man City beat Chelsea on Sat 12 Dec?”"),
             ("Tap YES or NO", "Pick 5, 10, 25 or 50 mUSDC."),
             ("A real pm-AMM swap", "Odds move for everyone. The group sees the bet with a Solscan link."),
             ("Settle, then Claim", "Winners get 1 mUSDC per winning share.")]
    for i, (t, b) in enumerate(steps):
        s.add(card(i + 1, t, b, w=400, h=440), 130 + i * 425, 250, cue(cues, i + 1, 1 + 4 * i))
    s.add(pill("First tap = a wallet with play money.  No seed phrase.  No app download.", fill=(43, 212, 136, 40), color=MINT, size=32),
          130, 760, cue(cues, 5, d - 4))
    return s

def scene6(d, cues):
    s = Scene(ink_bg(), d)
    s.add(text_layer("WHY THE PM-AMM?", F("b", 60), OFF), 130, 80, LEAD)
    rows = [("Order book", "Needs market makers small local markets never get"),
            ("LMSR", "The house subsidises every market and can lose a lot"),
            ("Constant-product AMM", "Misprices odds near 0% and 100%"),
            ("Parimutuel pool", "No live odds, no exit before the end"),
            ("pm-AMM", "Liquidity at every price from a small seed; it shrinks toward expiry, so many small, short markets are safe")]
    times = [cue(cues, 1, 2), cue(cues, 2, 5), cue(cues, 2, 5) + 1.0, cue(cues, 2, 5) + 1.8, cue(cues, 3, 9)]
    y = 200
    for i, (a, b) in enumerate(rows):
        hi = i == 4
        hgt = 130 if hi else 96
        im = layer(1660, hgt); dr = ImageDraw.Draw(im)
        dr.rounded_rectangle((0, 0, 1659, hgt - 1), radius=18, fill=GREEN if hi else "#16261D")
        dr.text((32, hgt / 2), a, font=F("b", 36), fill="white" if hi else OFF, anchor="lm")
        im.alpha_composite(text_layer(b, F("m", 29 if hi else 30), "white" if hi else "#B9CCC2", max_w=1100, spacing=4), (500, 20 if hi else 28))
        s.add(im, 130, y, times[i]); y += hgt + 16
    s.add(text_layer("L_eff = L0 · √(T − t)", F("mono", 34), MINT), 130, y + 14, times[4] + 0.8, None, "fade")
    t_sol = cue(cues, 4, d - 7)
    s.add(pill("SETTLED ON SOLANA  ·  tiny fees make 5 mUSDC bets possible  ·  odds update in seconds", fill=(255, 255, 255, 30), size=30), 130, y + 80, t_sol)
    return s

def scene7(d, cues):
    s = Scene(ink_bg(), d)
    y = 110; k = 0
    if TRACTION:
        s.add(text_layer("FIRST DAY ON DEVNET", F("b", 52), MINT), 130, y, LEAD)
        stats = [(str(TRACTION["players"]), "players"), (str(TRACTION["bets"]), "bets"), (f"{TRACTION['volume']}", "mUSDC volume")]
        for i, (n, l) in enumerate(stats):
            im = layer(500, 190); dr = ImageDraw.Draw(im)
            dr.rounded_rectangle((0, 0, 499, 189), radius=24, fill="#16261D")
            dr.text((32, 20), n, font=F("b", 84), fill="white"); dr.text((34, 128), l, font=F("m", 30), fill="#B9CCC2")
            s.add(im, 130 + i * 540, 200, LEAD + 0.3 + 0.3 * i)
        y = 450; k = 1
    s.add(text_layer("HONEST SCOPE", F("b", 52 if not TRACTION else 40), OFF), 130, y, cue(cues, k, LEAD))
    items = ["Devnet demo. Play money only (mock USDC).",
             "Custodial wallets today, for one-tap betting. Non-custodial signing (Blinks / Mini App) is next.",
             "An admin settles markets today. Published sources and a challenge window are next.",
             "Real-money markets in Nigeria need a licence. Mainnet comes with a compliance step."]
    yy = y + (110 if not TRACTION else 80)
    for i, it in enumerate(items):
        t = text_layer("•  " + it, F("m", 36 if not TRACTION else 30), "#D6E4DC", max_w=1600)
        s.add(t, 130, yy, cue(cues, k + i, 1 + 2.5 * i)); yy += t.height + (26 if not TRACTION else 12)
    return s

def scene8(d, cues):
    s = Scene(gradient_bg(), d)
    b1, b2 = bubble("Man City go beat Chelsea this Saturday!"), bubble("Abeg, Chelsea go draw am.", mine=True)
    s.add(b1, 160, 130, 0.0, 1.6, "pop"); s.add(b2, W - 160 - b2.width, 300, 0.3, 1.6, "pop")
    s.add(lambda tt: odds_bar(0.53, settled=tt > 0.9), "c", 200, 1.8, 4.8, "fade")
    s.add(text_layer("YOUR GROUP CHAT ALREADY HAS OPINIONS.", F("b", 58), "white"), "c", 400, 0.8, None, "up")
    s.add(text_layer("NOW IT HAS ODDS.", F("b", 84), INK), "c", 480, cue(cues, 1, 2.5), None, "up")
    t_end = 5.0
    s.add(logo(150), 160, 640, t_end, None, "pop")
    s.add(wordmark_text(84), 330, 660, t_end + 0.2, None, "fade")
    s.add(text_layer("t.me/Naijapr3dict_bot", F("b", 48), "white"), 980, 640, t_end + 0.4)
    s.add(text_layer("github.com/Black-Samson/9japr3dict", F("mono", 34), "#E6F5EC"), 980, 715, t_end + 0.6)
    s.add(text_layer("Solana Perps & Prediction Markets Hackathon  ·  Devnet demo", F("m", 28), "#CFEBDD"), "c", 960, t_end + 0.8, None, "fade")
    return s

# ---------------- real-product segments ----------------
DESK_CROP = (560, 686, 150, 380)   # w, h, x, y in the 1918x1066 desktop capture: chat column only (no chat list)
DESK_BOX = (140, 43, 812, 994)     # where it sits on screen
PH_BOX = (300, 60, 430, 950)       # phone screen; 384x848 capture scaled to 430x950 (same 0.453 aspect)

def demo_bg(step, title, sub, phone=False):
    img = ink_bg().convert("RGBA"); d = ImageDraw.Draw(img)
    if phone:
        x, y, w, h = PH_BOX
        d.rounded_rectangle((x - 26, y - 26, x + w + 26, y + h + 26), radius=64, fill="#050807", outline="#33463C", width=4)
        d.rounded_rectangle((x + w / 2 - 70, y - 18, x + w / 2 + 70, y - 8), radius=5, fill="#1C2621")
    else:
        x, y, w, h = DESK_BOX
        d.rounded_rectangle((x - 14, y - 14, x + w + 14, y + h + 14), radius=26, fill="#050807", outline="#33463C", width=3)
    cx = 1080 if not phone else 900
    img.alpha_composite(pill("REAL PRODUCT  ·  RECORDED 8 DEC 2026", fill=(43, 212, 136, 40), color=MINT, size=26), (cx, 120))
    d.ellipse((cx, 230, cx + 84, 314), fill=GREEN)
    d.text((cx + 42, 272), str(step), font=F("b", 44), fill="white", anchor="mm")
    img.alpha_composite(text_layer(title, F("b", 54), OFF, max_w=1790 - cx, spacing=6), (cx, 340))
    tl = text_layer(title, F("b", 54), OFF, max_w=1790 - cx, spacing=6)
    img.alpha_composite(text_layer(sub, F("m", 34), "#B9CCC2", max_w=1790 - cx, spacing=10), (cx, 360 + tl.height))
    img.alpha_composite(pill("Solana devnet  ·  mock USDC", fill=(255, 255, 255, 30), size=28), (cx, 960))
    return img.convert("RGB")

def demo_segment(name, src, start, length, speed, vo_dur, bg, phone=False):
    bgp = os.path.join(GFX, f"{name}_bg.png"); bg.save(bgp)
    dur = max(length / speed, vo_dur + LEAD + 0.7)
    if phone:
        x, y, w, h = PH_BOX; vf = f"scale={w}:{h}"
    else:
        cw, ch, cx, cy = DESK_CROP; x, y, w, h = DESK_BOX; vf = f"crop={cw}:{ch}:{cx}:{cy},scale={w}:{h}:flags=lanczos"
    out = os.path.join(BUILD, f"{name}.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-loop", "1", "-framerate", str(FPS), "-i", bgp, "-ss", str(start), "-t", str(length), "-i", src,
         "-filter_complex", f"[1:v]{vf},setpts=(PTS-STARTPTS)/{speed},fps={FPS}[c];[0:v][c]overlay={x}:{y}:eof_action=repeat[o]",
         "-map", "[o]", "-t", f"{dur:.3f}", "-c:v", "libx264", *PRESET, "-pix_fmt", "yuv420p", "-r", str(FPS), out])
    return out, dur

BUILDERS = {}
def render_scene(k, dur, cues):
    BUILDERS.update(ALL_SCENES())
    return render(BUILDERS[k](dur, cues), k)

def ALL_SCENES():
    return {"s1": scene1, "s2": scene2, "s3": scene3, "s4": scene4, "s6": scene6, "s7": scene7, "s8": scene8}

# ---------------- build ----------------
def main():
    vo = {k: tts(k) for k in VO}
    for k, (dd, c) in vo.items(): print(f"VO {k}: {dd:.1f}s, {len(c)} cues")
    pad = {"s1": 1.0, "s2": 1.0, "s3": 1.0, "s4": 1.0, "s6": 1.0, "s7": 1.2, "s8": 5.0}
    builders = {"s1": scene1, "s2": scene2, "s3": scene3, "s4": scene4, "s6": scene6, "s7": scene7, "s8": scene8}
    order = ["s1", "s2", "s3", "s4", "s5a", "s5b", "s5c", "s5d", "s5e", "s6", "s7", "s8"]
    demos = {
        "s5a": (DESK, 1, 16, 1.4, demo_bg(1, "Pick a market, tap NO, then 5", "Naira below N1,365/$ on Fri 11 Dec?  The bet posts to the chat and the odds move: YES 50% to 46%.")),
        "s5b": (DESK, 18, 15, 1.7, demo_bg(2, "Every bet is announced", "Doma United v Kwara United: YES, 5 mUSDC, with a “view on Solana” link.")),
        "s5c": (DESK, 76, 20, 1.6, demo_bg(3, "Settle an ended market", "SOL above $60 at 2pm WAT: admin picks YES, confirms, and the result is posted for winners to claim.")),
        "s5d": (PHONE, 37, 6.5, 1.0, demo_bg(4, "Same bot on a phone", "Brain puts 10 mUSDC on YES: Man City beat Chelsea on Sat 12 Dec?", phone=True)),
        "s5e": (PHONE, 46, 6.5, 1.0, demo_bg(5, "“My predictions”", "Every bet with amount, time, status and a Solscan link.", phone=True)),
    }
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor() as ex:
        futs = {k: ex.submit(render_scene, k, vo[k][0] + LEAD + pad[k], [c + LEAD for c in vo[k][1]]) for k in builders}
        rendered = {k: f.result() for k, f in futs.items()}
    segs, t, timeline = [], 0.0, []
    for k in order:
        if k in demos:
            src, st, ln, sp, bg = demos[k]
            vd = vo[k][0] if k in vo else 0
            if k == "s5d": vd = 0  # the phone narration runs across both phone clips
            if k == "s5e": vd = max(0, vo["s5d"][0] - phone_d_dur)
            path, dur = demo_segment(k, src, st, ln, sp, vd, bg, phone=(src == PHONE))
        else:
            vd, cues = vo[k]
            dur = vd + LEAD + pad[k]
            path = rendered[k]
        if k == "s5d": phone_d_dur = dur
        segs.append(path)
        if k in vo: timeline.append((k, t))
        print(f"{k}: starts {t:6.1f}s, {dur:.1f}s"); t += dur
    lst = os.path.join(BUILD, "concat.txt")
    open(lst, "w").write("".join(f"file '{p}'\n" for p in segs))
    vid = os.path.join(BUILD, "video_only.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", vid])
    # narration track: each scene's voice placed LEAD seconds into its scene
    ins, flt = [], []
    for i, (k, st) in enumerate(timeline):
        ins += ["-i", os.path.join(AUD, f"vo_{k}.mp3")]
        ms = int((st + LEAD) * 1000); flt.append(f"[{i}:a]aresample=48000,adelay={ms}|{ms}[a{i}]")
    total = duration(vid)
    mix = "".join(f"[a{i}]" for i in range(len(timeline))) + f"amix=inputs={len(timeline)}:normalize=0,apad,atrim=0:{total:.3f}"
    music = os.path.join(AUD, "music_bed.wav")
    if os.path.exists(music):
        ins += ["-stream_loop", "-1", "-i", music]
        mix += f"[vo];[{len(timeline)}:a]aresample=48000,volume=0.12,atrim=0:{total:.3f},afade=t=out:st={total - 3:.3f}:d=3[m];[vo][m]amix=inputs=2:normalize=0"
    flt.append(mix + ",loudnorm=I=-16:TP=-1.5:LRA=11[out]")
    narr = os.path.join(AUD, "narration_mix.wav")
    run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", ";".join(flt), "-map", "[out]", "-ar", "48000", narr])
    out = os.path.join(V, "9japr3dict_Demo_Master.mp4")
    run(["ffmpeg", "-v", "error", "-y", "-i", vid, "-i", narr, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
         "-movflags", "+faststart", "-shortest", out])
    print(f"DONE {out}  {duration(out):.1f}s")
    json.dump({k: s for k, s in timeline}, open(os.path.join(BUILD, "timeline.json"), "w"), indent=1)

if __name__ == "__main__":
    main()
