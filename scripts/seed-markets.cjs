// Create the markets listed in data/markets-seed.json (skips any that already exist).
const fs = require("fs");
const path = require("path");
const { loadOrCreateAdmin } = require("../lib/wallets.cjs");
const pm = require("../lib/pm.cjs");
const cfg = require("../lib/config.cjs");

(async () => {
  const admin = loadOrCreateAdmin();
  const seeds = JSON.parse(fs.readFileSync(path.join(cfg.DATA_DIR, "markets-seed.json"), "utf8"));
  const existing = new Set((await pm.listHouseMarkets(admin.publicKey, { fresh: true })).filter((m) => m.open).map((m) => m.name));
  for (const s of seeds) {
    if (s.question.startsWith("EDIT ME")) { console.log(`skip (edit it first): ${s.question}`); continue; }
    if (existing.has(s.question)) { console.log(`exists: ${s.question}`); continue; }
    const r = await pm.createMarket(admin, { name: s.question, durationSecs: Math.round(s.hours * 3600), initialPriceBps: s.initialPriceBps });
    console.log(`created: ${s.question}\n  ${pm.txUrl(r.signature)}`);
  }
})().catch((e) => { console.error("Seeding failed:", pm.friendlyError(e)); process.exit(1); });
