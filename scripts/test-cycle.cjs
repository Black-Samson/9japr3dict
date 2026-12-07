// Step 2: prove the whole loop on devnet in ~7 minutes:
// create market -> fund a player -> buy YES and NO -> market ends -> resolve -> claim.
const fs = require("fs");
const path = require("path");
const { Keypair } = require("@solana/web3.js");
const { loadOrCreateAdmin } = require("../lib/wallets.cjs");
const pm = require("../lib/pm.cjs");
const cfg = require("../lib/config.cjs");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const show = (label, sig) => console.log(`  ${label}: ${pm.txUrl(sig)}`);

(async () => {
  const admin = loadOrCreateAdmin();
  console.log(`House wallet: ${admin.publicKey.toBase58()}`);
  console.log(`  SOL ${await pm.solBalance(admin.publicKey)} | mUSDC ${await pm.usdcBalance(admin.publicKey)}`);

  // 1. Create a 5-minute market
  console.log("\n[1/6] Creating a 6-minute test market...");
  const m = await pm.createMarket(admin, { name: "9japr3dict test: SOL above $70 today?", durationSecs: 360, depositUsdc: 50 });
  show("create", m.signature);
  console.log(`  market: ${m.marketPda}`);
  let view = await pm.getMarket(m.marketPda);
  console.log(`  odds: YES ${pm.pct(view.priceYes)} / NO ${pm.pct(1 - view.priceYes)}`);

  // 2. A fresh test player
  console.log("\n[2/6] Creating and funding a test player...");
  const player = Keypair.generate();
  fs.writeFileSync(path.join(cfg.DATA_DIR, "test-player.json"), JSON.stringify(Array.from(player.secretKey)));
  const steps = await pm.fundUser(admin, player.publicKey);
  steps.forEach((s) => (s.sig ? show(s.step, s.sig) : console.log(`  ${s.step}: ok`)));
  await sleep(2000);
  console.log(`  player ${player.publicKey.toBase58()} | mUSDC ${await pm.usdcBalance(player.publicKey)}`);

  // 3. Buy YES then NO
  console.log("\n[3/6] Player buys 5 mUSDC of YES...");
  show("buy YES", await pm.buy(player, m.marketPda, "yes", 5));
  view = await pm.getMarket(m.marketPda);
  console.log(`  odds now: YES ${pm.pct(view.priceYes)}`);

  console.log("\n[4/6] Player buys 5 mUSDC of NO...");
  show("buy NO", await pm.buy(player, m.marketPda, "no", 5));
  view = await pm.getMarket(m.marketPda);
  console.log(`  odds now: YES ${pm.pct(view.priceYes)}`);
  console.log(`  player holds YES ${await pm.tokenBalance(view.yesMint, player.publicKey)} | NO ${await pm.tokenBalance(view.noMint, player.publicKey)}`);

  // 4. Wait for expiry
  console.log("\n[5/6] Waiting for the market to end (resolve is only allowed after end time)...");
  while (Math.floor(Date.now() / 1000) < view.endTs + 5) {
    console.log(`  ${view.endTs + 5 - Math.floor(Date.now() / 1000)}s left`);
    await sleep(30_000);
  }
  show("resolve YES", await pm.resolve(admin, m.marketPda, "yes"));

  // 5. Claim
  console.log("\n[6/6] Player claims winnings...");
  const before = await pm.usdcBalance(player.publicKey);
  show("claim", await pm.claim(player, m.marketPda));
  await sleep(2000);
  const after = await pm.usdcBalance(player.publicKey);
  console.log(`  mUSDC before ${before} -> after ${after} (+${(after - before).toFixed(2)})`);
  console.log("\nFULL CYCLE WORKS. Next: npm run bot\n");
})().catch((e) => { console.error("\nTest cycle failed:", pm.friendlyError(e)); console.error(e); process.exit(1); });
