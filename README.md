# 9japr3dict

**Naija prediction markets inside Telegram, settled on Solana.**

Bet YES or NO on Nigerian football, the naira and crypto from the group chats where people already argue about it. Every bet is a real swap on the [PREDICT pm-AMM](https://predict-pm-amm.dev) on Solana, and every bet message links to its transaction.

> Built for the **Solana Foundation Perps and Prediction Markets Hackathon** (1–8 Dec 2026).
> **Devnet demo:** mock USDC (mUSDC) only, no real money.

---

## The problem

Nigerians bet on football every weekend, and the arguments happen in WhatsApp and Telegram groups. The big prediction markets (Polymarket, Kalshi) don't list Nigerian topics such as NPFL matches, the naira rate or local events. Local sportsbooks set their own odds, hold your money, and you can't see how anything is settled.

## The solution

9japr3dict brings the market into the chat:

1. An admin posts a market: *"Enyimba beat Rivers United Sunday?"*
2. Anyone in the group taps **✅ YES** or **❌ NO**, then picks an amount.
3. The bot announces the bet and the new odds to the group, with a Solana transaction link.
4. When the event ends, the admin settles it and winners send `/claim` to collect **1 mUSDC per winning share**.

The odds are prices set by the crowd, not by a bookie. If YES trades at 62%, each YES share costs about 0.62 and pays 1.00 if YES wins.

## Why Solana

- **Fees that suit small bets:** a 5 mUSDC bet would be wiped out by Ethereum gas. On Solana the fee is a fraction of a cent.
- **Fast settlement:** a bet confirms in seconds, so the group sees the odds move while the conversation is still going.
- **Open and checkable:** every market, bet, settlement and payout is a public transaction on Solscan.

## Why the pm-AMM (and not an order book, LMSR, constant-product or parimutuel)

Local markets are **small, numerous and short-lived**: one per match, each lasting a few days.

| Design | Problem for small local markets |
|---|---|
| Order book | Needs market makers. A Super Eagles market won't have any, so nobody can trade. |
| LMSR | The house must subsidise each market and can lose a lot on every one. |
| Constant-product (x·y=k) | Built for tokens, not 0–1 probabilities: badly priced near 0% and 100%, and LPs lose most near expiry. |
| Parimutuel pool | No live odds and no exit: you only learn your payout at the end. |
| **pm-AMM** | A small seed gives liquidity at every price from the first bet. Liquidity shrinks toward expiry (`L_eff = L0·√(T−t)`), so LP losses stay even over time and the house can seed many small markets safely. |

The pm-AMM is how the app works, not an add-on: every market is a pm-AMM pool, every bet is a `swap` on it, and every payout goes through `claimWinnings`.

## Features

- `/markets`: open markets with live odds and tap-to-bet buttons
- Bets of **5 / 10 / 25 / 50 mUSDC** with one tap, announced to the group
- `/me`: wallet balance, open bets with current odds, and claim buttons for wins
- `/claim`: collect all winnings in one go
- `/results`: recently settled markets
- **Auto-onboarding:** the first time someone taps a bet, the bot creates their wallet and gives them gas plus play money
- **Admin:** `/create <hours> | <question>`, `/resolve` (settle with buttons), `/house` (house wallet and player count)

## Architecture

```
Telegram group / DM
        │  commands + button taps
        ▼
bot.cjs (grammY, long polling)
        │
        ├── lib/wallets.cjs   custodial devnet keypairs per Telegram user (data/users.json)
        ├── lib/pm.cjs        pm-AMM SDK wrapper: markets, odds, swaps, settle, claim, funding
        └── lib/config.cjs    program ID, mUSDC mint, RPC, bet sizes
        │
        ▼
Solana devnet ── PREDICT pm-AMM program GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
```

- **House wallet** (`data/admin-wallet.json`) creates every market and seeds it with liquidity. Only a market's creator can settle it, so the house is also the resolver.
- **Player wallets** are created per Telegram user and funded with 0.02 SOL for fees, plus mUSDC from the pm-AMM faucet (or from the house if the faucet is rate-limited).
- **Odds** are worked out from the pool's YES/NO balances. On the pm-AMM curve, the ratio of the two balances alone gives the price, so no extra data is needed (`lib/pm.cjs → priceFromRatio`, tested by `npm run check`).

### Honest trade-offs (demo scope)

- **Custodial wallets:** the bot holds player keys so betting is one tap inside Telegram. That's fine on devnet, but it's not how a mainnet version should work. The production plan is non-custodial: Solana Actions/Blinks or a Telegram Mini App with the wallet signing.
- **Central settlement:** an admin settles markets, because the pm-AMM has no oracle yet. Next step: post a source link for each result and add a challenge window before payouts.
- `minOutput = 0` on swaps (no slippage limit). That's acceptable for play money, but needs a real slippage guard on mainnet.

## Run it yourself (Windows, macOS or Linux)

You need **Node.js 18+** and a Telegram bot token from [@BotFather](https://t.me/BotFather).

```bash
git clone https://github.com/Black-Samson/9japr3dict.git
cd 9japr3dict
npm install
copy .env.example .env      # macOS/Linux: cp .env.example .env
```

Fill in `.env`:

| Key | What to put |
|---|---|
| `BOT_TOKEN` | The token from @BotFather |
| `ADMIN_TELEGRAM_IDS` | Your Telegram user ID (send `/whoami` to the bot to see it) |
| `RPC_URL` | A Helius devnet URL is recommended. The public `https://api.devnet.solana.com` works but often hits rate limits |

Then:

```bash
npm run check        # offline check of the odds maths
npm run setup        # creates the house wallet, gets mUSDC; follow its tip for devnet SOL
npm run test-cycle   # ~6 min: create market → bet YES & NO → settle → claim, all on devnet
npm run seed         # optional: create markets from data/markets-seed.json
npm run bot          # start the bot
```

## Project structure

```
9japr3dict/
├── bot.cjs                  Telegram bot (commands, buttons, admin)
├── lib/
│   ├── config.cjs           settings and addresses
│   ├── pm.cjs               pm-AMM wrapper
│   └── wallets.cjs          custodial devnet wallet store
├── scripts/
│   ├── setup-admin.cjs      house wallet + faucet
│   ├── test-cycle.cjs       end-to-end devnet proof
│   ├── seed-markets.cjs     bulk-create markets
│   └── selfcheck.cjs        offline odds test
├── data/markets-seed.json   example markets (wallet files here are gitignored)
└── .env.example
```

## Built during the hackathon

Everything in this repo was written from scratch during 7–8 Dec 2026 for this hackathon. Open-source building blocks used: [`@pm-amm/sdk`](https://www.npmjs.com/package/@pm-amm/sdk), [grammY](https://grammy.dev), `@solana/web3.js`, `@solana/spl-token`.

## Roadmap

- Non-custodial betting via Solana Actions/Blinks and a Telegram Mini App
- Multi-outcome markets (Home / Draw / Away) using pm-AMM groups
- Results posted with sources, plus a challenge window before payout
- WhatsApp version, and naira on-ramp for real-money markets where legal

## License

MIT
