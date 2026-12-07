# Deploy 9japr3dict on Railway (runs 24/7)

Your laptop can sleep; the bot keeps taking bets. Takes about 10 minutes.

## Before you start
- The code is on GitHub (github.com/Black-Samson/9japr3dict).
- On your laptop, `npm run bot` works.
- You have a Railway account (railway.com, sign in with GitHub).

## 1. Get your two secret values (on your laptop)
In the project folder, run:

```bash
echo "ADMIN_WALLET_SECRET:"; cat data/admin-wallet.json; echo
echo "USERS_JSON_B64:"; base64 -w0 data/users.json; echo
```

- **ADMIN_WALLET_SECRET** is the house wallet's private key, so the server uses the same wallet, SOL and mUSDC.
- **USERS_JSON_B64** is every player's wallet and record, squeezed into one line.

Treat both like passwords. Never paste them into a chat, an issue or a commit.

## 2. Create the service
1. Railway → **New Project** → **Deploy from GitHub repo** → pick `9japr3dict`.
2. Railway sees `package.json` and runs `npm start` (which is `node bot.cjs`). Nothing else to set.

## 3. Add a volume (the bot's hard drive)
Without a volume, the wallet files are wiped on every redeploy.
1. Open the service → right-click on the canvas or press `Ctrl/Cmd + K` → **Create Volume**, and attach it to the 9japr3dict service.
2. Set **Mount path** to `/data`.

## 4. Add the variables
Service → **Variables** → add each one:

| Name | Value |
|---|---|
| `BOT_TOKEN` | from @BotFather (same as your `.env`) |
| `RPC_URL` | your Helius devnet URL (same as your `.env`) |
| `ADMIN_TELEGRAM_IDS` | your Telegram ID (same as your `.env`) |
| `DATA_DIR` | `/data` |
| `ADMIN_WALLET_SECRET` | the `[12,34,...]` line from step 1 |
| `USERS_JSON_B64` | the long line from step 1 |

Saving the variables redeploys the bot.

## 5. Switch off the laptop bot
**Stop `npm run bot` on your laptop first.** Telegram allows only one copy of a bot at a time. With two running, both show `409 Conflict` errors.

## 6. Check it works
Service → **Deployments** → **View logs**. You should see:

```
Restored users.json from USERS_JSON_B64      (first boot only)
9japr3dict running. House wallet 9nyj... on devnet.helius-rpc.com
```

The house wallet address must match your laptop's. The log shows only the RPC host, never your API key.
Then send `/start` to the bot in Telegram.

## Good to know
- **From now on the server's copy of the players is the real one.** `USERS_JSON_B64` is used only the first time, when `/data/users.json` doesn't exist yet. Your laptop's `data/users.json` will fall behind, so don't run the bot locally again unless you stop Railway first.
- **New code:** push to GitHub and Railway redeploys by itself. Wallets on the volume are kept.
- **Seeding markets** (`npm run seed`) and `npm run test-cycle` can still run on your laptop. They use the same house wallet, which is the one that creates and settles markets.
- **Logs show errors?** `429` means RPC rate limits (check `RPC_URL` is Helius). `409 Conflict` means another copy of the bot is running.
- Devnet only. These are custodial wallets stored as plain files.
