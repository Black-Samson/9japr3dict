# 9JAPR3DICT — MASTER HACKATHON VIDEO PRODUCTION PROMPT

## A 2:20 product film for the Solana Perps and Prediction Markets Hackathon

You are acting as a product filmmaker, creative director, motion designer, sound designer, voiceover director and technically rigorous Solana product storyteller.

Your task is to create a polished, honest, technically accurate demo video for **9japr3dict**, a Telegram bot for Naija prediction markets built on the PREDICT pm-AMM on Solana devnet.

This is not a request for a storyboard alone. Inspect the repository, understand the actual product, write the narrative, produce the assets, assemble the voiceover, render the video, inspect the output and fix problems before declaring it complete.

The film should feel like a product launch from a sharp fintech startup in Lagos: not a template hackathon video, not a generic crypto ad, not an AI slideshow.

---

# PART 0 — HARD DEADLINE (READ FIRST)

Submissions close **Tuesday 8 December 2026, 10:00pm WAT (4:00pm ET)**.

* The rendered MP4 must exist by **8:30pm WAT** so the founder can upload it to YouTube (Unlisted) and add the link to the submission.
* Time-box every phase. If a phase overruns, cut scope, not the deadline.
* At **7:45pm WAT**, whatever state you are in, render a complete version. Polish only after a complete render exists.
* A clear, honest 2-minute video delivered on time beats a perfect 3-minute video delivered late.

Fallback ladder (use the first that fits the time left):

1. Full film as specified below.
2. Motion-graphics hook, intro and close + the founder's real screen recordings in the middle + voiceover.
3. Founder's screen recordings with title cards and voiceover only.

---

# PART 1 — DELIVERABLE

* Target duration: **about 2:20**. Acceptable: 2:00–2:40.
* 1920 × 1080, 16:9, 30 fps, MP4 (H.264 video, AAC audio).
* Primary file: `video/9japr3dict_Demo_Master.mp4`
* Keep sources organised in `video/`: `captures/`, `graphics/`, `audio/`, `scripts/`, plus the notes listed in Part 2.
* Do not deliver only a script, storyboard or screenshots. Do not deliver a video you have not rendered and inspected.

## Voice direction

The narrator must sound like a real adult man speaking naturally: warm, grounded, conversational, clear English that is easy for an international audience to follow. A light Nigerian accent is welcome and fits the product; a fake American announcer voice does not.

Avoid robotic TTS cadence, trailer-voice drama, synthetic enthusiasm, every sentence ending on the same downward note, and long unnatural pauses.

### Voice options, in order of preference

1. **The founder's own voice.** Write the script, then give the founder the lines to record on his phone or headset in a quiet room, section by section. Clean it lightly (high-pass ~80 Hz, gentle noise reduction, loudness normalise). A founder's real voice is the most credible option for hackathon judges.
2. **Neural TTS with a Nigerian English male voice**, for example `edge-tts` with `en-NG-AbeoNeural` (`pip install edge-tts`), using a slightly slower rate (around -5%). Generate one short test line first, then the full script in sections.
3. Another natural-sounding neural voice available in the environment.

Rules:

* Test a short passage before generating everything.
* You cannot listen to audio. Do not claim a voice "sounds natural" because synthesis finished. Say which voice you used, give the founder a 10-second test clip to approve, and note that he must listen before upload.
* Never let the voice read addresses, transaction hashes or API keys. Show them on screen instead.
* Pronunciation checks: "9japr3dict" = "Naija predict"; "pm-AMM" = "P-M A-M-M"; "mUSDC" = "mock U-S-D-C"; "Solana" = "so-LAH-nah"; "NPFL" = letters; "Solscan" = "Sol-scan".

---

# PART 2 — UNDERSTAND THE PRODUCT BEFORE FILMING

Read the repository first: `README.md`, `CLAUDE.md`, `DEPLOY.md`, `bot.cjs`, `lib/pm.cjs`, `lib/wallets.cjs`, `lib/config.cjs`, `scripts/`, `data/markets-seed.json`, `TRACTION.md` (if present) and `node_modules/@pm-amm/sdk/llms.txt`.

Create these short documents in `video/`:

* `FACTS.md`: verified facts (with the file or link that proves each one) vs unverified claims.
* `CAPABILITIES.md`: implemented and demonstrated / implemented but not shown / planned / not supported.
* `STORYBOARD.md`, `VOICEOVER.md` (scene, exact narration, estimated seconds, visual, on-screen text, pronunciation notes), `SHOT_LIST.md`.

Keep them brief. They exist to stop false claims, not to delay the film.

## Known facts to verify (do not trust blindly)

* Bot: **@Naijapr3dict_bot** — https://t.me/Naijapr3dict_bot
* Repo: https://github.com/Black-Samson/9japr3dict (MIT, built during the hackathon, 7–8 Dec 2026)
* Network: **Solana devnet**, mock USDC (mUSDC), no real money.
* PREDICT pm-AMM program ID: `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (same ID on devnet and mainnet; the USDC mint decides the cluster).
* Devnet mUSDC mint: `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`
* House wallet (creates, seeds and settles every market): `9nyjq7ebD3FpBNQXZZK4Bph758Rrz2NtiFUQDqjqeSbC`
* pm-AMM: Paradigm's pm-AMM design (Moallemi & Robinson, Nov 2024). Liquidity decays toward expiry: `L_eff = L0 · √(T − t)`. 2% fee on the USDC leg of a swap. One winning share redeems for 1 mUSDC.
* Bot features: market cards with odds bar, YES/NO + 5/10/25/50 buttons, group bet announcements with Solscan links, wallet view, claim, results, admin create / settle (with confirmation) / fund, auto-onboarding with play money.
* Markets created: Man City v Chelsea (Sat 12 Dec), Arsenal v Bournemouth (Sun 13 Dec), Doma United v Kwara United (Sat 12 Dec), Kun Khalifat v Sporting Lagos (Sun 13 Dec), naira below ₦1,365/$ (Fri 11 Dec), SOL price market (Tue 8 Dec, 2pm WAT). Verify the exact list from chain or the bot before showing it.
* Runs 24/7 on Railway; RPC by Helius.
* Odds are calculated from the pool's YES/NO reserves (`priceFromRatio` in `lib/pm.cjs`, tested by `npm run check`).

## Never show or say

* API keys (the Helius RPC URL contains one), `BOT_TOKEN`, `ADMIN_WALLET_SECRET`, `USERS_JSON_B64`, anything in `data/*.json` or `.env`.
* Blur or crop these if they appear in any capture. Check every frame of terminal footage.

---

# PART 3 — THE CORE STORY

## One-line explanation

9japr3dict lets anyone in a Telegram group bet YES or NO on Nigerian football, the naira and crypto, with every bet settled on Solana.

Taglines (pick one for the close, use the other once):

* **"Your group chat already has opinions. Now it has odds."**
* **"Markets where Naija already talks."**

## The central insight

Nigerians already argue and bet about football every weekend, and they do it in WhatsApp and Telegram groups. Global prediction markets don't list NPFL matches or the naira. Local sportsbooks set their own odds, hold your money and settle out of sight.

9japr3dict brings an open, on-chain market into the group chat itself: odds set by the crowd, bets visible to everyone, settlement and payouts checkable on Solscan.

## Emotional arc

1. **Recognition:** "That's my group chat."
2. **Friction:** "Yeah, the options we have are bad or don't exist."
3. **Discovery:** "Wait, the market lives inside the chat?"
4. **Proof:** "It actually works, on-chain."
5. **Possibility:** "This could run every match and every group in Nigeria."

---

# PART 4 — VISUAL DIRECTION

## Concept: THE GROUP CHAT BECOMES A MARKET

A Telegram-style chat bubble argument ("Man City go beat Chelsea!", "No way!") resolves into a live odds bar. That transformation, from opinion to price, is the visual signature of the film.

## Brand (use the real assets in `assets/`)

* Logo files: `assets/9japr3dict-mark.png` / `.svg`, `assets/telegram-avatar.png`, `assets/9japr3dict-wordmark-light.png`, `assets/9japr3dict-wordmark-dark.png`.
* The mark: a white "9" whose round top is an odds gauge (solid = YES, faded = NO) with a small rising line inside.
* Colours:
  * Naija green `#008751` (primary)
  * Bright green `#00A862` → deep green `#006B40` (gradient)
  * Mint accent on dark backgrounds `#2BD488`
  * Ink `#0F1A14`
  * Off-white `#F4F7F5`
  * NO / loss red (sparingly): `#E5484D`
* Typography: **Poppins** (Bold for headlines, Medium for body); **JetBrains Mono** for addresses, transaction hashes and code. Wordmark: "9ja" and the "3" in green, the rest in ink.

## Style

Aim for clean fintech motion graphics, generous negative space, real product footage in tasteful phone or desktop frames, and calm, confident pacing with a little Lagos energy (warm, not loud).

Avoid neon crypto gradients, floating coins, stock footage, fake dashboards, glitch effects, scrolling code walls, and sportsbook/casino imagery (no slot machines, no "WIN BIG"). This is a market, not a casino. Also avoid real club crests, league logos and player photos: use club names as plain text only.

---

# PART 5 — FILM STRUCTURE (~140 seconds)

Adjust timings to the narration. Narration target: **about 300–330 spoken words**.

## SCENE 1 — HOOK (0:00–0:10)

Visual: green background. Three chat bubbles pop in: "Man City go beat Chelsea this Saturday 🔥", "Abeg, Chelsea go draw am", "Put your money where your mouth is." The bubbles collapse into an odds bar: **YES 53% · NO 47%**.

On-screen: **YOUR GROUP CHAT ALREADY HAS OPINIONS.** → **NOW IT HAS ODDS.**

Voice: curious and relaxed. Start immediately; no logo intro.

## SCENE 2 — THE PROBLEM (0:10–0:28)

Show three short, clean cards:

1. Global prediction markets: no NPFL, no naira.
2. Local sportsbooks: they set the odds and hold your money.
3. Settlement: you can't check how results are paid.

On-screen: **NIGERIA TALKS FOOTBALL EVERY WEEKEND.** / **THE MARKETS DON'T SPEAK NAIJA.**

No invented statistics. Do not cite betting-market sizes unless you have a source; if you do, show the source on screen.

## SCENE 3 — INTRODUCING 9JAPR3DICT (0:28–0:38)

Logo animation: the gauge in the "9" fills to YES and the small line ticks up. Wordmark appears.

On-screen: **9japr3dict** / **Naija prediction markets inside Telegram. Settled on Solana.**

## SCENE 4 — HOW IT WORKS (0:38–1:02)

Four short steps, as cards with icons:

1. **A market is posted:** "Man City beat Chelsea on Sat 12 Dec?"
2. **Tap YES or NO, pick an amount:** 5 / 10 / 25 / 50 mUSDC.
3. **Your bet is a real swap on the PREDICT pm-AMM:** the odds move for everyone, and the group sees it with a Solscan link.
4. **After the match, the market is settled:** winners tap Claim and get 1 mUSDC per winning share.

Add one line on onboarding: the first tap sets up a wallet with play money, so there's no seed phrase and no app download.

## SCENE 5 — THE REAL PRODUCT (1:02–1:42)

Use the founder's real captures (see Part 8). This is the proof; do not replace it with invented UI.

Order:

1. `/start`, the menu with the 9japr3dict avatar.
2. 📊 Markets: a market card with the odds bar.
3. Tap YES, then 10. The group announcement: "🎯 … put 10 mUSDC on YES", odds now …, "view on Solana".
4. Solscan devnet: the real transaction (crop to the useful part).
5. The SOL market: ⚖️ Settle, confirmation, result announced.
6. 🏆 Claim: winnings paid, with the claim transaction.

Label it on screen, small and honest: **Solana devnet · mock USDC**.

If any step is missing from the captures, show the remaining real steps and skip the missing one. Never fake a balance, transaction or status.

## SCENE 6 — WHY THE pm-AMM, WHY SOLANA (1:42–2:02)

This scene is aimed at the PREDICT bounty judges. Clean comparison graphic:

| Design | Problem for small local markets |
|---|---|
| Order book | Needs market makers that small local markets will never have |
| LMSR | The house subsidises every market and can lose a lot on each |
| Constant-product AMM | Misprices probabilities near 0% and 100% |
| Parimutuel pool | No live odds, no exit before the end |
| **pm-AMM** | **Liquidity at every price from a small seed; liquidity shrinks toward expiry, so many small, short-lived markets are safe to run** |

Show `L_eff = L0 · √(T − t)` small, in JetBrains Mono, as a subtle visual for judges who know the paper. Do not explain the maths aloud beyond one sentence.

Solana: tiny fees make 5 mUSDC bets possible; confirmations in seconds let the group watch odds move live.

On-screen: **BUILT ON THE PREDICT pm-AMM.** / **SETTLED ON SOLANA.**

## SCENE 7 — TRACTION AND HONESTY (2:02–2:14)

Traction: show **only real numbers** from `TRACTION.md` or chain data (players, bets, mUSDC volume, fees), with one Solscan link. If the numbers are small, show them anyway with pride: "first X players, Y bets, in one day". Never round up, project or invent.

Honest scope, legible but calm:

* **Devnet demo, play money only.**
* **Custodial wallets** for one-tap Telegram betting today; non-custodial signing (Solana Actions/Blinks or a Telegram Mini App) is next.
* **Markets are settled by an admin today**; published sources and a challenge window are next.
* **Real-money markets in Nigeria need a licence**; mainnet comes with a compliance step. Same program ID on mainnet.

## SCENE 8 — CLOSE (2:14–2:22)

The opening chat bubbles return, and the odds bar resolves to **SETTLED ✓**. Logo and wordmark.

Headline: **YOUR GROUP CHAT ALREADY HAS OPINIONS. NOW IT HAS ODDS.**

End card (hold at least 4 seconds):

* `t.me/Naijapr3dict_bot`
* `github.com/Black-Samson/9japr3dict`
* Small: "Solana Perps & Prediction Markets Hackathon · Devnet demo"

No long thank-you screen.

---

# PART 6 — VOICEOVER WRITING RULES

* Spoken English, short sentences, contractions, varied rhythm, a founder explaining something he built to a smart friend.
* One or two light Naija touches are welcome, for example "Abeg", "Na so". No more, and only where an international judge still understands.
* Avoid "revolutionising", "seamless and frictionless", "the future is here", "game-changing".
* Don't read the UI word for word or describe every animation.
* Fit about 300–330 words into about 140 seconds, leaving breathing room in Scene 5.
* Before recording, produce the `VOICEOVER.md` table: scene / narration / seconds / visual / on-screen text / pronunciation.
* Check every spoken claim against `FACTS.md`.

---

# PART 7 — MUSIC AND SOUND

* Minimal, warm, modern: a light Afrobeats-influenced percussion pulse or an ambient electronic bed. Restrained, no competing melody, no trailer drums.
* Use only royalty-free music with a licence that allows this use (for example YouTube Audio Library or Pixabay Music), or generate a simple bed yourself. Record the source and licence in `video/audio/CREDITS.md`. No commercial songs.
* Subtle sound effects: bet placed (soft tap), odds update (light tick), settlement (gentle confirm), claim (warm chime). Nothing arcade or casino-like.
* Narration sits clearly above the music: duck the music under speech, target about -16 LUFS integrated for the final mix, no clipping, peak at or below -1 dBTP.

---

# PART 8 — PRODUCT CAPTURE

## The founder records (Claude Code cannot capture Telegram)

Give the founder this shot list early, before 6:30pm WAT:

| # | Shot | How |
|---|---|---|
| C1 | `/start` → menu appears | Telegram Desktop, **Win + Alt + R** (Windows recorder), or phone screen recording |
| C2 | 📊 Markets → swipe Prev/Next through 2–3 market cards | same |
| C3 | In a **group**, tap YES → 10 → the bet announcement appears | same; ideally a friend's bet also appears |
| C4 | Tap "view on Solana" → Solscan devnet transaction page | browser, clean window |
| C5 | ⚖️ Settle the SOL market → confirm → result posted | same |
| C6 | 🏆 Claim → winnings message → claim tx on Solscan | same |
| C7 | `/house` → house wallet + balance (optional) | same |

Capture rules: dark or light Telegram theme, consistently; close other chats' notifications; no personal phone numbers, other chats, or Railway/terminal windows showing secrets; each clip 5–20 seconds with a 1-second pause at the start and end.

Phone recordings are vertical: place them in a clean phone frame on the brand background, never stretched.

## Motion graphics

Build reusable components: chat bubble, odds bar (YES green / NO faded), market card, step card, comparison table, Solscan proof chip (shows a shortened, real tx signature in JetBrains Mono).

Use any reliable stack available. HTML/SVG animated in a headless browser and captured to frames, Remotion, or Python (Pillow/Cairo) frames assembled by FFmpeg are all fine. Choose what renders reliably fastest; do not install a large stack without a reason.

---

# PART 9 — ACCURACY

Do not fabricate users, volume, adoption, partnerships, revenue, testimonials, audits, performance numbers or mainnet status. Do not show real club crests or player images.

Do not say or imply:

* real money, mainnet, or "live in Nigeria"
* "guaranteed", "risk-free", "win big"
* that the PREDICT team or Solana Foundation endorses the project
* that settlement is automatic or trustless today

The strongest proof is the real demo plus real Solscan links.

---

# PART 10 — WORKFLOW (time-boxed, WAT)

| Phase | Until | Output |
|---|---|---|
| A. Audit | 6:00pm | `FACTS.md`, `CAPABILITIES.md`; shot list sent to founder |
| B. Script | 6:20pm | `VOICEOVER.md`, `STORYBOARD.md`, `SHOT_LIST.md` |
| C. Voice | 6:45pm | test clip approved → full narration (founder recording or TTS) |
| D. Graphics + captures | 7:30pm | scene graphics; founder's clips trimmed and framed |
| E. Render v1 | 7:45pm | complete MP4, even if rough |
| F. Inspect | 8:05pm | extract frames at each scene start + mid-demo + end card; check layout, legibility, secrets, wrong claims; check duration, codec, resolution, fps, audio present, loudness |
| G. Fix + final | 8:30pm | `video/9japr3dict_Demo_Master.mp4` |

Rules:

* Do not claim to have listened to audio or watched video. Say what you checked by frame extraction and metering, and tell the founder exactly what to watch and listen for before uploading.
* If a phase fails, use the fallback ladder in Part 0.

---

# PART 11 — FINAL CHECKLIST

**Story:** the first 10 seconds make sense to someone who's never heard of Solana · the problem is clear · the mechanism is correct · the real demo proves it works · pm-AMM and Solana reasons are specific · the close is short.

**Voice:** adult male, natural, correct pronunciations, not rushed, clear above the music.

**Visuals:** real brand assets and colours, Poppins/JetBrains Mono, no fake screens, no secrets, readable text, "devnet · mock USDC" visible on the demo.

**Accuracy:** no invented numbers, honest scope slide, no casino language, no club crests.

**Technical:** plays start to finish, 1920×1080, 30 fps, H.264 + AAC, synced audio, no black frames, 2:00–2:40.

---

# PART 12 — DELIVERABLES AND REPORT

Deliver in `video/`:

1. `9japr3dict_Demo_Master.mp4`
2. `FACTS.md`, `CAPABILITIES.md`, `STORYBOARD.md`, `VOICEOVER.md`, `SHOT_LIST.md`
3. `README.md`: how to re-render
4. The narration audio file
5. Render scripts and graphics sources
6. `audio/CREDITS.md`: music and sound licences

Commit `video/` (excluding large raw captures if they exceed GitHub limits; list them instead) and push.

Then report plainly:

* output path, actual duration, resolution, fps, audio format
* voice method used, and whether the founder approved the test clip
* which real flows are shown
* which claims were verified and which remain unverified
* what you inspected (frames, metering) and what the founder still needs to watch or listen to
* any remaining limitations

Then remind the founder to:

1. Watch the full video once with sound.
2. Upload to YouTube as **Unlisted**.
3. Add the link to the hackathon submission as **Pitch Video URL** and save before **10:00pm WAT**.

---

# FINAL CREATIVE DIRECTION

The story isn't "blockchain is the future." It's this: Nigerians already argue about every match in their group chats, and 9japr3dict turns that argument into a fair, open market, right where the conversation happens, with every bet and payout checkable on Solana.

Show the chat. Turn it into odds. Prove it works. Be honest about what's next.

The narrator should sound like the person who built it, because ideally he is.
