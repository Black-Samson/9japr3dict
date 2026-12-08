// Prediction history: every successful bet, settle and claim, appended to DATA_DIR/history.json.
// Logging must NEVER break a bet, so every function here swallows its own errors.
const fs = require("fs");
const path = require("path");
const { DATA_DIR } = require("./config.cjs");

const HISTORY_FILE = path.join(DATA_DIR, "history.json");

function readAll() {
  try {
    if (!fs.existsSync(HISTORY_FILE)) return [];
    const rows = JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8"));
    return Array.isArray(rows) ? rows : [];
  } catch (e) {
    console.warn("Could not read history.json:", e.message);
    return [];
  }
}

// type: "bet" | "settle" | "claim". side: "yes" | "no" (for settle, the winning side).
function record({ type, telegramId, name, market, pda, side = null, amount = null, sig }) {
  try {
    const rows = readAll();
    rows.push({
      type,
      telegramId: String(telegramId),
      name: name || null,
      market: market || null,
      pda,
      side,
      amount,
      sig,
      time: new Date().toISOString(),
    });
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = HISTORY_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(rows, null, 2));
    fs.renameSync(tmp, HISTORY_FILE);
  } catch (e) {
    console.warn("Could not write history (bet itself is fine):", e.message);
  }
}

// A user's bets, newest first. claimed = set of market PDAs this user has claimed.
function userBets(telegramId, limit = 10) {
  const id = String(telegramId);
  const mine = readAll().filter((r) => r.telegramId === id);
  const claimed = new Set(mine.filter((r) => r.type === "claim").map((r) => r.pda));
  const bets = mine.filter((r) => r.type === "bet").reverse().slice(0, limit);
  return { bets, claimed };
}

// open / won / lost / claimed. market is a pm market view (or null if not found).
function betStatus(bet, market, claimed) {
  if (!market || !market.resolved) return "open";
  const winner = market.winningSide === 1 ? "yes" : "no";
  if (bet.side !== winner) return "lost";
  return claimed.has(bet.pda) ? "claimed" : "won";
}

function stats() {
  const bets = readAll().filter((r) => r.type === "bet");
  return {
    bets: bets.length,
    bettors: new Set(bets.map((r) => r.telegramId)).size,
    volume: bets.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
  };
}

module.exports = { HISTORY_FILE, readAll, record, userBets, betStatus, stats };
