// Step 1: create (or load) the house wallet and fund it with devnet mUSDC.
const { LAMPORTS_PER_SOL } = require("@solana/web3.js");
const { loadOrCreateAdmin } = require("../lib/wallets.cjs");
const pm = require("../lib/pm.cjs");
const cfg = require("../lib/config.cjs");

(async () => {
  const admin = loadOrCreateAdmin();
  const addr = admin.publicKey.toBase58();
  console.log(`\nHouse wallet: ${addr}`);
  console.log(`RPC: ${cfg.RPC_HOST}\n`);

  let sol = await pm.solBalance(admin.publicKey);
  console.log(`SOL balance: ${sol}`);
  if (sol < 0.5) {
    console.log("Low on devnet SOL - trying an airdrop of 1 SOL...");
    try {
      const sig = await pm.connection.requestAirdrop(admin.publicKey, LAMPORTS_PER_SOL);
      await pm.connection.confirmTransaction(sig, "confirmed");
      sol = await pm.solBalance(admin.publicKey);
      console.log(`Airdrop worked. SOL balance: ${sol}`);
    } catch (e) {
      console.log("Airdrop refused (normal - devnet limits it).");
      console.log(`=> Go to https://faucet.solana.com , paste ${addr}, choose devnet, request 2-5 SOL.`);
    }
  }

  console.log("\nClaiming 1,000 mUSDC from the pm-AMM faucet...");
  try {
    await pm.faucet(admin.publicKey);
    console.log("Faucet OK.");
  } catch (e) {
    console.log(`Faucet said: ${e.message}`);
    console.log("(The faucet allows one claim per wallet per hour.)");
  }
  await new Promise((r) => setTimeout(r, 3000));
  console.log(`\nmUSDC balance: ${await pm.usdcBalance(admin.publicKey)}`);
  console.log(`SOL balance:   ${await pm.solBalance(admin.publicKey)}`);
  console.log(`Explorer: https://solscan.io/account/${addr}?cluster=devnet\n`);
})().catch((e) => { console.error("Setup failed:", pm.friendlyError(e)); process.exit(1); });
