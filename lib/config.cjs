// Central settings. Everything that might change lives here.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env"), quiet: true });
const { PublicKey } = require("@solana/web3.js");

const ROOT = path.join(__dirname, "..");
const RPC_URL = process.env.RPC_URL || "https://api.devnet.solana.com";

// Host only, for logs: the full RPC URL can contain a private API key (e.g. Helius ?api-key=...).
function hostOf(url) {
  try { return new URL(url).host; } catch { return "(invalid RPC_URL)"; }
}

module.exports = {
  ROOT,
  // Where wallets live. On Railway set DATA_DIR=/data (a mounted volume) so they survive restarts.
  DATA_DIR: path.resolve(ROOT, process.env.DATA_DIR || "data"),
  // The market list ships with the code, so it always comes from the repo's data/ folder.
  SEED_FILE: path.join(ROOT, "data", "markets-seed.json"),
  RPC_URL, // never log this; log RPC_HOST
  RPC_HOST: hostOf(RPC_URL),
  BOT_TOKEN: process.env.BOT_TOKEN || "",
  ADMIN_IDS: (process.env.ADMIN_TELEGRAM_IDS || "")
    .split(",").map((s) => s.trim()).filter(Boolean),

  // PREDICT pm-AMM — same program on devnet and mainnet; the mint decides the cluster.
  PROGRAM_ID: new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y"),
  USDC_MINT: new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ"), // devnet mock USDC
  USDC_DECIMALS: 6,
  FAUCET_URL: "https://pm-amm-devnet.vercel.app/api/faucet",

  // What each new player gets from the house wallet
  NEW_USER_SOL: 0.02,   // pays tx fees + token-account rent
  NEW_USER_USDC: 30,    // play money (mock USDC) if the faucet is rate-limited

  BET_SIZES: [5, 10, 25, 50],      // mUSDC buttons
  DEFAULT_LIQUIDITY: 50,           // mUSDC the house seeds into each new market
};
