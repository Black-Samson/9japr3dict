# CLAUDE.md — handoff notes for 9japr3dict

## Who you're helping
Odefunso (GitHub: Black-Samson), a solo builder in Nigeria who is new to coding.
Explain every step briefly in plain language before doing it. Prefer small, conventional commits (feat:, fix:, docs:, chore:).

## Goal and deadline
Entry for the Solana Foundation **Perps and Prediction Markets Hackathon**.
Submissions close **Tue 8 Dec 2026, 4:00pm ET (10:00pm WAT)**. Submit by ~6pm WAT to leave buffer.
Submit at: https://hackathons.solana.com/hackathons/perps-and-prediction-markets/submit (needs repo link; demo video strongly recommended).
Judges' question: "Could this be a real product people will actually use?": real user + working end-to-end demo + why Solana.
Also eligible for the $1,000 PREDICT pm-AMM bounty, judged mostly on traction (real on-chain users, trades, volume). That's a bonus, not the plan.

## What it is
Telegram bot: Nigerians bet YES/NO on football, naira and crypto markets in group chats.
Every market is a PREDICT pm-AMM pool on Solana DEVNET with mock USDC (mUSDC). See README.md for the full pitch.

## Status (end of Claude chat session, 7 Dec 2026)
- DONE: all code written, offline checks pass (`npm run check`), every file passes a syntax check, 11 commits.
- NOT YET RUN AGAINST DEVNET OR TELEGRAM: the environment it was written in couldn't reach them. Expect a first-run bug or two.
- Repo not yet on GitHub. User creates github.com/Black-Samson/9japr3dict (empty), then:
  `git remote add origin https://github.com/Black-Samson/9japr3dict.git && git push -u origin main`

## Next steps, in order
1. `npm install`; copy `.env.example` to `.env`; fill in BOT_TOKEN and RPC_URL (a Helius devnet URL is recommended).
2. `npm run setup`: house wallet + mUSDC faucet. If airdrop is refused: faucet.solana.com (devnet), 2–5 SOL.
3. `npm run test-cycle`: must end with "FULL CYCLE WORKS". **Checkpoint:** if this can't be made to work by midnight WAT 7 Dec, fall back to a simpler Phoenix funding-rate alerts bot.
4. `npm run bot`; `/whoami`; put that ID in ADMIN_TELEGRAM_IDS; restart.
5. Create 3–5 real markets (/create or `npm run seed` after editing data/markets-seed.json):
   this weekend's NPFL / Premier League matches, a naira-rate market, plus one SHORT market (e.g. SOL price at 7pm WAT Tue) that can be settled on camera before the deadline.
   (BBNaija is not airing; don't use it.)
6. Get 10–20 friends betting in a Telegram group (traction proof; log the Solscan links in a TRACTION.md).
7. Record a 2–3 min demo video: problem → group taps bet → odds move → settle → /claim → Solscan.
8. Update README with bot username, video link, traction numbers. Submit.

## Key facts (don't re-derive)
- Program ID GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y; devnet mUSDC mint 3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ (6 decimals).
- SDK API reference ships in node_modules/@pm-amm/sdk/llms.txt. Read it before changing lib/pm.cjs.
- Use CommonJS (.cjs + require); ESM import of the SDK breaks on BN.
- send.swap takes RAW 6-decimal units; other send.* take human units. Market duration >= 360s (program wants 300s left on landing; SDK sets endTs before sending, so exactly 300 fails); names <= 64 bytes.
- Only the market creator can resolve, after endTs. So the house wallet (data/admin-wallet.json) creates and resolves all markets.
- Faucet: 1 claim per wallet per hour; that's why new players get mUSDC from faucet first, house wallet as fallback.
- Public devnet RPC rate-limits (429); use Helius.
- Wallets are custodial and plain JSON in data/ (gitignored). DEVNET ONLY; never commit data/*.json except markets-seed.json.

## Files
bot.cjs (Telegram) · lib/pm.cjs (pm-AMM wrapper, odds maths) · lib/wallets.cjs · lib/config.cjs · scripts/{setup-admin,test-cycle,seed-markets,selfcheck}.cjs
