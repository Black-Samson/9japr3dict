// Thin wrapper around the PREDICT pm-AMM SDK for 9japr3dict.
const {
  Connection, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL, sendAndConfirmTransaction,
} = require("@solana/web3.js");
const {
  getAssociatedTokenAddressSync, createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction,
} = require("@solana/spl-token");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient, decodeName, mapAnchorError, solscanTxUrl, capitalPhi, phi } = require("@pm-amm/sdk");
const cfg = require("./config.cjs");

const connection = new Connection(cfg.RPC_URL, "confirmed");

// ---------- clients ----------
const clientCache = new Map();
function clientFor(keypair) {
  const k = keypair.publicKey.toBase58();
  if (!clientCache.has(k)) {
    const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
    clientCache.set(k, PmAmmClient.fromProvider(provider, cfg.PROGRAM_ID, cfg.USDC_MINT));
  }
  return clientCache.get(k);
}
const readClient = PmAmmClient.readOnly(connection, cfg.PROGRAM_ID, cfg.USDC_MINT);

// ---------- odds ----------
// pm-AMM price is P(YES) = Phi((y - x) / L_eff), x = YES reserve, y = NO reserve.
// On the curve y = L*(u*Phi(u)+phi(u)) and y - x = L*u, so x/y = 1 - u/(u*Phi(u)+phi(u)).
// That ratio does not depend on L (or on fixed-point scaling), so we solve for u from x/y alone.
function priceFromRatio(reserveYes, reserveNo) {
  const x = Number(reserveYes.toString());
  const y = Number(reserveNo.toString());
  if (!(x > 0) || !(y > 0)) return 0.5;
  const target = 1 - x / y; // = f(u)
  const f = (u) => u / (u * capitalPhi(u) + phi(u));
  let lo = -12, hi = 12;
  if (target <= f(lo)) return capitalPhi(lo);
  if (target >= f(hi)) return capitalPhi(hi);
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < target) lo = mid; else hi = mid;
  }
  return capitalPhi((lo + hi) / 2);
}

// ---------- markets ----------
function toMarketView(publicKey, a) {
  const now = Math.floor(Date.now() / 1000);
  const endTs = Number(a.endTs.toString());
  return {
    pda: publicKey.toBase58(),
    name: decodeName(a.name),
    endTs,
    open: !a.resolved && endTs > now,
    resolved: a.resolved,
    winningSide: a.winningSide, // 0 unresolved, 1 YES, 2 NO
    priceYes: priceFromRatio(a.reserveYes, a.reserveNo),
    yesMint: a.yesMint.toBase58(),
    noMint: a.noMint.toBase58(),
  };
}

let marketCache = { at: 0, owner: "", list: [] };
// Markets created by the house wallet (only the creator can resolve, so the bot creates them all).
async function listHouseMarkets(adminPubkey, { fresh = false } = {}) {
  const owner = adminPubkey.toBase58();
  if (!fresh && marketCache.owner === owner && Date.now() - marketCache.at < 20_000) return marketCache.list;
  let rows;
  try {
    // authority is the first field after the 8-byte Anchor discriminator
    rows = await readClient.program.account.market.all([{ memcmp: { offset: 8, bytes: owner } }]);
  } catch (e) {
    rows = (await readClient.fetchAllMarkets(443)).filter((r) => r.account.authority.toBase58() === owner);
  }
  const list = rows.map((r) => toMarketView(r.publicKey, r.account)).sort((a, b) => a.endTs - b.endTs);
  marketCache = { at: Date.now(), owner, list };
  return list;
}

async function getMarket(pda) {
  const a = await readClient.fetchMarket(new PublicKey(pda));
  return a ? toMarketView(new PublicKey(pda), a) : null;
}

function invalidateMarkets() { marketCache.at = 0; }

// ---------- balances ----------
async function tokenBalance(mint, owner) {
  const ata = getAssociatedTokenAddressSync(new PublicKey(mint), new PublicKey(owner), true);
  try {
    const b = await connection.getTokenAccountBalance(ata);
    return Number(b.value.uiAmountString || 0);
  } catch { return 0; } // account not created yet
}
const usdcBalance = (owner) => tokenBalance(cfg.USDC_MINT, owner);
async function solBalance(owner) { return (await connection.getBalance(new PublicKey(owner))) / LAMPORTS_PER_SOL; }

async function positions(owner, markets) {
  const out = [];
  for (const m of markets) {
    const [yes, no] = await Promise.all([tokenBalance(m.yesMint, owner), tokenBalance(m.noMint, owner)]);
    if (yes > 0.000001 || no > 0.000001) out.push({ market: m, yes, no });
  }
  return out;
}

// ---------- funding ----------
async function faucet(pubkey) {
  const res = await fetch(cfg.FAUCET_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: pubkey.toBase58() }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`faucet ${res.status}: ${text.slice(0, 200)}`);
  return text;
}

async function sendSol(fromKp, toPubkey, sol) {
  const tx = new Transaction().add(SystemProgram.transfer({
    fromPubkey: fromKp.publicKey, toPubkey, lamports: Math.round(sol * LAMPORTS_PER_SOL),
  }));
  return sendAndConfirmTransaction(connection, tx, [fromKp]);
}

async function sendUsdc(fromKp, toPubkey, amount) {
  const fromAta = getAssociatedTokenAddressSync(cfg.USDC_MINT, fromKp.publicKey);
  const toAta = getAssociatedTokenAddressSync(cfg.USDC_MINT, toPubkey);
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(fromKp.publicKey, toAta, toPubkey, cfg.USDC_MINT),
    createTransferCheckedInstruction(fromAta, cfg.USDC_MINT, toAta, fromKp.publicKey,
      BigInt(Math.round(amount * 10 ** cfg.USDC_DECIMALS)), cfg.USDC_DECIMALS),
  );
  return sendAndConfirmTransaction(connection, tx, [fromKp]);
}

// Give a player gas + play money. Faucet first (free), house wallet as fallback.
// Safe to repeat: tops up only what is missing, so a retry after a failure never double-pays.
const MIN_USER_SOL = 0.01;
const MIN_USER_USDC = 5;
async function fundUser(adminKp, userPubkey) {
  const steps = [];
  const [sol, usdc] = await Promise.all([solBalance(userPubkey), usdcBalance(userPubkey)]);
  if (sol < MIN_USER_SOL) steps.push({ step: "sol", sig: await sendSol(adminKp, userPubkey, cfg.NEW_USER_SOL) });
  if (usdc >= MIN_USER_USDC) return steps;
  try {
    await faucet(userPubkey);
    steps.push({ step: "faucet" });
  } catch (e) {
    // Faucet refused (usually its shared daily cap). Only use the house if it can actually cover it,
    // otherwise the transfer fails on-chain with a confusing "Simulation failed".
    const house = await usdcBalance(adminKp.publicKey);
    if (house < cfg.NEW_USER_USDC) {
      const err = new Error(`Play money is out (faucet: ${e.message}; house has ${house} mUSDC)`);
      err.code = "PLAY_MONEY_OUT";
      throw err;
    }
    steps.push({ step: "house-usdc", sig: await sendUsdc(adminKp, userPubkey, cfg.NEW_USER_USDC), note: e.message });
  }
  return steps;
}

// ---------- trading ----------
// side: "yes" | "no"; amountUsdc in human units. minOutput 0 = accept any price (devnet demo).
async function buy(userKp, marketPda, side, amountUsdc) {
  const client = clientFor(userKp);
  const direction = side === "yes" ? "usdcToYes" : "usdcToNo";
  const raw = Math.round(amountUsdc * 10 ** cfg.USDC_DECIMALS);
  const sig = await client.send.swap(new PublicKey(marketPda), direction, raw, 0);
  invalidateMarkets();
  return sig;
}

async function claim(userKp, marketPda) {
  return clientFor(userKp).send.claimWinnings(new PublicKey(marketPda));
}

async function createMarket(adminKp, { name, durationSecs, initialPriceBps = 5000, depositUsdc = cfg.DEFAULT_LIQUIDITY }) {
  if (Buffer.byteLength(name, "utf8") > 64) throw new Error("Market question must be 64 bytes or less");
  // The program needs >= 300 s left when the transaction lands, but the SDK sets endTs = now + durationSecs
  // before sending, so exactly 300 always fails (InvalidDuration). Keep a 60 s margin.
  if (durationSecs < 360) throw new Error("Markets must run at least 6 minutes");
  const r = await clientFor(adminKp).send.createMarket({ name, durationSecs, initialPriceBps, depositUsdc });
  invalidateMarkets();
  return r;
}

async function resolve(adminKp, marketPda, side) {
  const sig = await clientFor(adminKp).send.resolveMarket(new PublicKey(marketPda), side);
  invalidateMarkets();
  return sig;
}

// ---------- helpers ----------
function friendlyError(e) {
  const mapped = mapAnchorError(e);
  if (mapped) return `${mapped.name}${mapped.msg ? `: ${mapped.msg}` : ""}`;
  const msg = (e && e.message) || String(e);
  if (/insufficient lamports|0x1\b/i.test(msg)) return "Not enough devnet SOL for fees.";
  if (/insufficient funds/i.test(msg)) return "Not enough mUSDC.";
  if (/429|Too Many Requests/i.test(msg)) return "Solana devnet is busy (rate limit). Try again in a few seconds.";
  return msg.split("\n")[0].replace(/api-key=[^&\s"']+/gi, "api-key=***").slice(0, 200);
}
const txUrl = (sig) => solscanTxUrl(sig, "devnet");
const pct = (p) => `${Math.round(p * 100)}%`;

module.exports = {
  connection, clientFor, priceFromRatio, listHouseMarkets, getMarket, invalidateMarkets,
  tokenBalance, usdcBalance, solBalance, positions, faucet, sendSol, sendUsdc, fundUser, MIN_USER_USDC,
  buy, claim, createMarket, resolve, friendlyError, txUrl, pct,
};
