// Custodial wallets. DEVNET ONLY: secret keys sit in plain JSON files under data/.
// Never point this at mainnet.
const fs = require("fs");
const path = require("path");
const { Keypair } = require("@solana/web3.js");
const { DATA_DIR } = require("./config.cjs");

const ADMIN_FILE = path.join(DATA_DIR, "admin-wallet.json");
const USERS_FILE = path.join(DATA_DIR, "users.json");

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  // First boot on a fresh server volume: restore players from USERS_JSON_B64 (base64 of users.json).
  // Only ever creates the file; once it exists on the volume, the volume copy wins.
  if (!fs.existsSync(USERS_FILE) && process.env.USERS_JSON_B64) {
    const json = Buffer.from(process.env.USERS_JSON_B64.trim(), "base64").toString("utf8");
    JSON.parse(json); // refuse to write a broken file
    fs.writeFileSync(USERS_FILE, json);
    console.log("Restored users.json from USERS_JSON_B64");
  }
}

function loadOrCreateAdmin() {
  // On a server, the house wallet comes from ADMIN_WALLET_SECRET (the JSON array in admin-wallet.json).
  if (process.env.ADMIN_WALLET_SECRET) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(process.env.ADMIN_WALLET_SECRET.trim())));
  }
  ensureDir();
  if (fs.existsSync(ADMIN_FILE)) {
    return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(ADMIN_FILE, "utf8"))));
  }
  const kp = Keypair.generate();
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

function readUsers() {
  ensureDir();
  if (!fs.existsSync(USERS_FILE)) return {};
  return JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
}

function writeUsers(users) {
  ensureDir();
  const tmp = USERS_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(users, null, 2));
  fs.renameSync(tmp, USERS_FILE);
}

// Returns { keypair, isNew, record }
function getOrCreateUser(telegramId, displayName) {
  const users = readUsers();
  const id = String(telegramId);
  if (users[id]) {
    return { keypair: Keypair.fromSecretKey(Uint8Array.from(users[id].secretKey)), isNew: false, record: users[id] };
  }
  const kp = Keypair.generate();
  users[id] = {
    name: displayName || id,
    pubkey: kp.publicKey.toBase58(),
    secretKey: Array.from(kp.secretKey),
    createdAt: new Date().toISOString(),
    funded: false,
  };
  writeUsers(users);
  return { keypair: kp, isNew: true, record: users[id] };
}

function markFunded(telegramId) {
  const users = readUsers();
  if (users[String(telegramId)]) { users[String(telegramId)].funded = true; writeUsers(users); }
}

function getUser(telegramId) {
  const u = readUsers()[String(telegramId)];
  return u ? { keypair: Keypair.fromSecretKey(Uint8Array.from(u.secretKey)), record: u } : null;
}

module.exports = { loadOrCreateAdmin, getOrCreateUser, getUser, markFunded, readUsers };
