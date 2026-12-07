// Create the markets listed in data/markets-seed.json.
// Each entry: { "question": "...", "closesAt": "2026-12-12T18:30:00+01:00" (WAT), "initialPriceBps": 5000 }
// The market's duration is worked out from now to closesAt. Skips markets that already exist,
// have already closed, or close in under 10 minutes.
const fs = require("fs");
const path = require("path");
const { loadOrCreateAdmin } = require("../lib/wallets.cjs");
const pm = require("../lib/pm.cjs");
const cfg = require("../lib/config.cjs");

const MIN_LEAD_SECS = 10 * 60;

(async () => {
  const admin = loadOrCreateAdmin();
  const seeds = JSON.parse(fs.readFileSync(path.join(cfg.DATA_DIR, "markets-seed.json"), "utf8"));
  const existing = new Set((await pm.listHouseMarkets(admin.publicKey, { fresh: true })).filter((m) => m.open).map((m) => m.name));
  const created = [];
  let failed = 0;

  for (const s of seeds) {
    if (s.question.startsWith("EDIT ME")) { console.log(`skip (edit it first): ${s.question}`); continue; }
    if (existing.has(s.question)) { console.log(`exists: ${s.question}`); continue; }
    const closeMs = Date.parse(s.closesAt);
    if (Number.isNaN(closeMs)) { console.log(`skip (bad closesAt "${s.closesAt}"): ${s.question}`); failed++; continue; }
    const durationSecs = Math.floor((closeMs - Date.now()) / 1000);
    if (durationSecs < MIN_LEAD_SECS) {
      console.log(`skip (${durationSecs <= 0 ? "already closed" : "closes in under 10 min"}): ${s.question}`);
      continue;
    }
    const house = await pm.usdcBalance(admin.publicKey);
    if (house < cfg.DEFAULT_LIQUIDITY) {
      console.log(`stop: the house has ${house} mUSDC but each market needs ${cfg.DEFAULT_LIQUIDITY}. Top it up (npm run setup).`);
      failed++;
      break;
    }
    try {
      const r = await pm.createMarket(admin, { name: s.question, durationSecs, initialPriceBps: s.initialPriceBps });
      console.log(`created: ${s.question}\n  closes ${s.closesAt} · ${pm.txUrl(r.signature)}`);
      created.push(s.question);
    } catch (e) {
      console.log(`FAILED: ${s.question}\n  ${pm.friendlyError(e)}`);
      failed++;
    }
  }

  console.log(`\nCreated ${created.length} market(s)${created.length ? ":\n" + created.map((q) => `  • ${q}`).join("\n") : "."}`);
  if (failed) process.exit(1);
})().catch((e) => { console.error("Seeding failed:", pm.friendlyError(e)); process.exit(1); });
