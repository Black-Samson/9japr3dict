// 9japr3dict — Naija prediction markets inside Telegram, settled on Solana (PREDICT pm-AMM, devnet).
const { Bot, InlineKeyboard, GrammyError, HttpError } = require("grammy");
const cfg = require("./lib/config.cjs");
const wallets = require("./lib/wallets.cjs");
const pm = require("./lib/pm.cjs");
const history = require("./lib/history.cjs");

if (!cfg.BOT_TOKEN) { console.error("Missing BOT_TOKEN in .env"); process.exit(1); }

const bot = new Bot(cfg.BOT_TOKEN);
const admin = wallets.loadOrCreateAdmin();
const busy = new Set(); // one action per user at a time (stops double taps)

// ---------- formatting ----------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const nameOf = (from) => esc(from.first_name || from.username || "Someone");
const isAdmin = (ctx) => cfg.ADMIN_IDS.includes(String(ctx.from?.id));
const link = (url, text) => `<a href="${url}">${text}</a>`;
const money = (n) => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

function timeLeft(endTs) {
  let s = endTs - Math.floor(Date.now() / 1000);
  if (s <= 0) return "ended";
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : `${m}m left`;
}


const MAX_CALLBACK = 64;
function cb(...parts) {
  const s = parts.join(":");
  if (Buffer.byteLength(s) > MAX_CALLBACK) throw new Error("callback too long");
  return s;
}

// ---------- menu UI ----------
// Buttons edit the message they sit on (one tidy "app" message); commands send a new one.
async function show(ctx, text, kb) {
  const opts = { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } };
  if (ctx.callbackQuery?.message) {
    try { return await ctx.editMessageText(text, opts); }
    catch (e) {
      if (e instanceof GrammyError && /not modified/.test(e.description)) return; // Refresh with nothing new
      if (!(e instanceof GrammyError)) throw e;
      console.warn("Edit failed, sending a new message:", e.description);
    }
  }
  return ctx.reply(text, opts);
}

// Register a menu button. Errors become a pop-up instead of a crash; the spinner is always cleared.
function button(pattern, fn) {
  bot.callbackQuery(pattern, async (ctx) => {
    try { await fn(ctx); }
    catch (e) {
      console.error(e);
      return ctx.answerCallbackQuery({ text: `⚠️ ${pm.friendlyError(e)}`.slice(0, 190), show_alert: true }).catch(() => {});
    }
    await ctx.answerCallbackQuery().catch(() => {}); // already answered is fine
  });
}

const menuButton = (kb = new InlineKeyboard()) => kb.text("🏠 Menu", "mn").primary();

function menuKeyboard(ctx) {
  const kb = new InlineKeyboard()
    .text("📊 Markets", "mk:0").text("💼 My Wallet", "wl").row()
    .text("🏆 Claim", "cl").text("📜 Results", "rs").row()
    .text("📜 My predictions", "hi").text("❓ How it works", "hw");
  if (isAdmin(ctx)) kb.row().text("➕ New market", "nm").text("⚖️ Settle", "st:0");
  return kb;
}

async function showMenu(ctx) {
  const lines = [
    "<b>9japr3dict</b> · Naija prediction markets on Solana",
    "Bet YES or NO on football, the naira and crypto.",
  ];
  const u = ctx.chat?.type === "private" && wallets.getUser(ctx.from.id);
  if (u) {
    const usdc = await pm.usdcBalance(u.keypair.publicKey).catch(() => null);
    if (usdc !== null) lines.push("", `💵 Your balance: <b>${money(usdc)} mUSDC</b>`);
  }
  lines.push("", "<i>Solana devnet demo: mock USDC, no real money.</i>");
  await show(ctx, lines.join("\n"), menuKeyboard(ctx));
}

async function resultsText() {
  const done = (await pm.listHouseMarkets(admin.publicKey)).filter((m) => m.resolved).slice(-10).reverse();
  if (!done.length) return "No settled markets yet.";
  return "<b>📜 Recent results</b>\n" + done.map((m) => `• ${esc(m.name)} → <b>${m.winningSide === 1 ? "YES" : "NO"}</b>`).join("\n");
}

const STATUS_LABEL = { open: "⏳ open", won: "✅ won", lost: "❌ lost", claimed: "🏆 claimed", unknown: "❔" };
const watTime = (iso) => new Date(iso).toLocaleString("en-GB",
  { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " WAT";

// The user's last 10 bets, newest first, with status from the live market state.
async function historyText(ctx) {
  const { bets, claimed } = history.userBets(ctx.from.id, 10);
  if (!bets.length) return "📜 No predictions yet. Tap 📊 Markets to place your first bet.";
  const markets = await pm.listHouseMarkets(admin.publicKey).catch(() => null);
  const byPda = new Map((markets || []).map((m) => [m.pda, m]));
  const rows = bets.map((b) => {
    const status = markets ? history.betStatus(b, byPda.get(b.pda), claimed) : "unknown";
    return `• <b>${esc(b.market || "Market")}</b>\n  ${b.side === "yes" ? "YES" : "NO"} · ${money(b.amount)} mUSDC · ` +
      `${watTime(b.time)} · ${STATUS_LABEL[status]} · ${link(pm.txUrl(b.sig), "Solscan")}`;
  });
  return `📜 <b>${nameOf(ctx.from)}'s last ${bets.length} prediction${bets.length > 1 ? "s" : ""}</b>\n\n` + rows.join("\n\n");
}

const howText = (ctx) => HELP + (isAdmin(ctx) ? "\n\n" + ADMIN_HELP : "");

// ---------- onboarding ----------
const PLAY_MONEY_OUT_MSG = "Play money is temporarily out, the faucet refills soon. Your wallet is ready; try /start again later.";

// Creates a custodial devnet wallet for this Telegram user and funds it on first use.
// Returns the keypair, or null if play money ran out (the user is told, and stays unfunded so a retry works).
async function ensurePlayer(ctx) {
  const { keypair, record } = wallets.getOrCreateUser(ctx.from.id, ctx.from.first_name || ctx.from.username);
  if (!record.funded) {
    await ctx.reply(`👋 Setting up a wallet for ${nameOf(ctx.from)} (devnet play money)…`, { parse_mode: "HTML" });
    try {
      await pm.fundUser(admin, keypair.publicKey);
    } catch (e) {
      if (e.code !== "PLAY_MONEY_OUT") throw e;
      console.warn(`Could not fund ${ctx.from.id}: ${e.message}`);
      await ctx.reply(PLAY_MONEY_OUT_MSG);
      return null;
    }
    wallets.markFunded(ctx.from.id);
  }
  return keypair;
}

async function withLock(ctx, fn) {
  const id = String(ctx.from.id);
  if (busy.has(id)) {
    if (ctx.callbackQuery) await ctx.answerCallbackQuery({ text: "Still working on your last action…" });
    return;
  }
  busy.add(id);
  try { await fn(); }
  catch (e) {
    console.error(e);
    await ctx.reply(`⚠️ ${esc(pm.friendlyError(e))}`, { parse_mode: "HTML" });
  } finally { busy.delete(id); }
}

// ---------- commands ----------
const HELP = [
  "<b>9japr3dict</b> — bet YES/NO on Naija football, naira and crypto, right here in Telegram.",
  "",
  "/start — main menu (buttons)",
  "/markets — open markets and live odds",
  "/me — your wallet, balance and bets",
  "/claim — collect winnings from settled markets",
  "/results — recently settled markets",
  "/history — your last 10 predictions",
  "/whoami — your Telegram ID",
  "",
  "Prices are probabilities: YES at 62% pays 1 mUSDC per share if YES wins, so you'd get ~1.6x your stake.",
  "⚠️ Solana <b>devnet</b> demo — mock USDC, no real money.",
].join("\n");

const ADMIN_HELP = [
  "<b>Admin</b>",
  "/create &lt;hours&gt; | &lt;question&gt; — e.g. <code>/create 48 | Enyimba beat Rivers United Sunday?</code>",
  "/resolve — settle ended markets",
  "/house — house wallet balance",
  "/stats — players, bets and volume",
  "/fund &lt;telegram id&gt; | all — send play money (or reply to someone with /fund)",
].join("\n");

bot.command("start", async (ctx) => {
  if (ctx.chat.type === "private") await withLock(ctx, () => ensurePlayer(ctx));
  await showMenu(ctx);
});
bot.command("help", (ctx) => show(ctx, howText(ctx), menuButton()));

button("mn", (ctx) => { pendingCreate.delete(ctx.from.id); return showMenu(ctx); });
button("hw", (ctx) => show(ctx, howText(ctx), menuButton()));
button("rs", async (ctx) => show(ctx, await resultsText(), menuButton()));

bot.command("whoami", (ctx) => ctx.reply(`Your Telegram ID: <code>${ctx.from.id}</code>`, { parse_mode: "HTML" }));

// ---------- market cards ----------
// Side each user picked per market ("y"/"n"), kept until they pick again. Lost on restart, which is fine.
const picks = new Map();
const pickKey = (ctx, pda) => `${ctx.from.id}:${pda}`;

function oddsBar(p) {
  const g = Math.max(0, Math.min(10, Math.round(p * 10)));
  return "🟩".repeat(g) + "⬜".repeat(10 - g);
}

// One market per card, with Prev/Next. Find it by pda (after a tap on it) or by position.
async function showMarketCard(ctx, { idx = 0, pda = null, fresh = false } = {}) {
  const open = (await pm.listHouseMarkets(admin.publicKey, { fresh })).filter((m) => m.open);
  if (!open.length) return show(ctx, "No open markets right now. Check back soon!", menuButton());
  const n = open.length;
  let i = pda ? open.findIndex((m) => m.pda === pda) : idx;
  if (i < 0) i = 0;
  i = ((i % n) + n) % n;
  const m = open[i];
  // In a group the card is shared, so a personal pick is shown only as a pop-up, not on the card.
  const pick = ctx.chat?.type === "private" ? picks.get(pickKey(ctx, m.pda)) : undefined;
  const text = [
    `📊 <b>Market ${i + 1} of ${n}</b>`,
    "",
    `<b>${esc(m.name)}</b>`,
    `YES ${pm.pct(m.priceYes)} ${oddsBar(m.priceYes)} NO ${pm.pct(1 - m.priceYes)}`,
    `⏳ ${timeLeft(m.endTs)}`,
    "",
    pick ? `Your pick: <b>${pick === "y" ? "YES" : "NO"}</b>. Now tap an amount.` : "Tap YES or NO, then an amount (mUSDC).",
  ].join("\n");
  const kb = new InlineKeyboard()
    .text(`${pick === "y" ? "👉 " : ""}✅ YES ${pm.pct(m.priceYes)}`, cb("sd", "y", m.pda)).success()
    .text(`${pick === "n" ? "👉 " : ""}❌ NO ${pm.pct(1 - m.priceYes)}`, cb("sd", "n", m.pda)).danger().row();
  cfg.BET_SIZES.forEach((a) => kb.text(String(a), cb("am", a, m.pda)));
  kb.row()
    .text("◀️ Prev", `mk:${(i - 1 + n) % n}`).primary()
    .text("🔄 Refresh", `mr:${i}`).primary()
    .text("Next ▶️", `mk:${(i + 1) % n}`).primary().row();
  menuButton(kb);
  return show(ctx, text, kb);
}

bot.command("markets", (ctx) => showMarketCard(ctx));
button(/^mk:(\d+)$/, (ctx) => showMarketCard(ctx, { idx: Number(ctx.match[1]) }));
button(/^mr:(\d+)$/, (ctx) => showMarketCard(ctx, { idx: Number(ctx.match[1]), fresh: true }));

// sd:<y|n>:<pda> -> remember the side
button(/^sd:(y|n):(\w+)$/, async (ctx) => {
  const [, s, pda] = ctx.match;
  picks.set(pickKey(ctx, pda), s);
  await ctx.answerCallbackQuery({ text: `${s === "y" ? "YES" : "NO"} selected. Now tap an amount.` });
  if (ctx.chat?.type === "private") await showMarketCard(ctx, { pda });
});

// am:<amount>:<pda> -> bet on the remembered side, then refresh the card with the new odds
button(/^am:(\d+):(\w+)$/, async (ctx) => {
  const [, amt, pda] = ctx.match;
  const s = picks.get(pickKey(ctx, pda));
  if (!s) return ctx.answerCallbackQuery({ text: "Pick ✅ YES or ❌ NO first." });
  const side = s === "y" ? "yes" : "no";
  await ctx.answerCallbackQuery({ text: `Placing ${amt} mUSDC on ${side.toUpperCase()}…` });
  await withLock(ctx, async () => {
    if (await placeBet(ctx, pda, side, Number(amt))) await showMarketCard(ctx, { pda, fresh: true });
  });
});

// Wallet text + claim buttons for whoever pressed the button / sent the command.
async function walletView(ctx) {
  const u = wallets.getUser(ctx.from.id);
  if (!u) return { text: "You don't have a wallet yet. Send /start to me in a private chat, or tap a bet button.", kb: new InlineKeyboard() };
  const owner = u.keypair.publicKey;
  const [usdc, sol, markets] = await Promise.all([
    pm.usdcBalance(owner), pm.solBalance(owner), pm.listHouseMarkets(admin.publicKey),
  ]);
  const pos = await pm.positions(owner, markets);
  const lines = [
    `<b>${nameOf(ctx.from)}'s wallet</b>`,
    `${link(`https://solscan.io/account/${owner.toBase58()}?cluster=devnet`, owner.toBase58().slice(0, 4) + "…" + owner.toBase58().slice(-4))}`,
    `💵 ${money(usdc)} mUSDC · ⛽ ${sol.toFixed(3)} SOL`,
  ];
  const kb = new InlineKeyboard();
  if (pos.length) {
    lines.push("", "<b>Your bets</b>");
    for (const p of pos) {
      const m = p.market;
      let status;
      if (m.resolved) {
        const won = m.winningSide === 1 ? p.yes : p.no;
        status = won > 0 ? `🏆 won — ${money(won)} mUSDC to claim` : "settled — no win";
        if (won > 0) kb.text(`Claim ${money(won)}: ${m.name.slice(0, 20)}`, cb("c", m.pda)).row();
      } else {
        status = `YES ${pm.pct(m.priceYes)} now · ${timeLeft(m.endTs)}`;
      }
      lines.push(`• ${esc(m.name)}\n  YES ${money(p.yes)} · NO ${money(p.no)} shares — ${status}`);
    }
  } else lines.push("", "No bets yet. Tap 📊 Markets or send /markets.");
  return { text: lines.join("\n"), kb };
}
bot.command(["me", "wallet", "balance"], async (ctx) => { const v = await walletView(ctx); await show(ctx, v.text, v.kb); });
button("wl", async (ctx) => { const v = await walletView(ctx); await show(ctx, v.text, menuButton(v.kb)); });

bot.command("results", async (ctx) => show(ctx, await resultsText()));
bot.command("history", async (ctx) => show(ctx, await historyText(ctx)));
button("hi", async (ctx) => show(ctx, await historyText(ctx), menuButton()));

async function claimMarket(ctx, kp, m) {
  const sig = await pm.claim(kp, m.pda);
  history.record({ type: "claim", telegramId: ctx.from.id, name: ctx.from.first_name || ctx.from.username,
    market: m.name, pda: m.pda, side: m.winningSide === 1 ? "yes" : "no", sig });
  return `🏆 ${nameOf(ctx.from)} claimed winnings on “${esc(m.name)}” — ${link(pm.txUrl(sig), "tx")}`;
}

// Claim every win; each claim is announced to the chat as its own message. Returns a short summary.
async function claimAll(ctx) {
  const u = wallets.getUser(ctx.from.id);
  if (!u) return "No wallet yet. Send /start first.";
  const markets = (await pm.listHouseMarkets(admin.publicKey, { fresh: true })).filter((m) => m.resolved);
  const pos = await pm.positions(u.keypair.publicKey, markets);
  const wins = pos.filter((p) => (p.market.winningSide === 1 ? p.yes : p.no) > 0);
  if (!wins.length) return "Nothing to claim right now.";
  for (const p of wins) await ctx.reply(await claimMarket(ctx, u.keypair, p.market), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  return `🏆 Claimed ${wins.length} win${wins.length > 1 ? "s" : ""}. Balance: ${money(await pm.usdcBalance(u.keypair.publicKey))} mUSDC`;
}

bot.command("claim", (ctx) => withLock(ctx, async () => ctx.reply(await claimAll(ctx))));
button("cl", async (ctx) => {
  await ctx.answerCallbackQuery({ text: "Checking for winnings…" });
  await withLock(ctx, async () => show(ctx, await claimAll(ctx), menuButton()));
});

// ---------- bet flow (buttons) ----------
// p:<side>:<pda>  -> choose amount
bot.callbackQuery(/^p:(y|n):(\w+)$/, async (ctx) => {
  const [, s, pda] = ctx.match;
  const kb = new InlineKeyboard();
  cfg.BET_SIZES.forEach((a) => kb.text(`${a} mUSDC`, cb("b", s, a, pda)));
  await ctx.answerCallbackQuery();
  await ctx.reply(`${nameOf(ctx.from)}, how much on <b>${s === "y" ? "YES" : "NO"}</b>?`, { parse_mode: "HTML", reply_markup: kb });
});

// Place a bet and announce it to the chat as its own message (so the group sees every bet).
// Returns true if the bet went through.
async function placeBet(ctx, pda, side, amt) {
  const m = await pm.getMarket(pda);
  if (!m || !m.open) { await ctx.reply("That market is closed."); return false; }
  const kp = await ensurePlayer(ctx);
  if (!kp) return false;
  const bal = await pm.usdcBalance(kp.publicKey);
  if (bal < amt) { await ctx.reply(`Not enough mUSDC (you have ${money(bal)}).`); return false; }
  const sig = await pm.buy(kp, pda, side, amt);
  history.record({ type: "bet", telegramId: ctx.from.id, name: ctx.from.first_name || ctx.from.username,
    market: m.name, pda, side, amount: amt, sig });
  const after = await pm.getMarket(pda);
  await ctx.reply(
    `🎯 <b>${nameOf(ctx.from)}</b> put <b>${amt} mUSDC on ${side.toUpperCase()}</b>\n“${esc(m.name)}”\n` +
    `Odds now: YES ${pm.pct(after.priceYes)} · NO ${pm.pct(1 - after.priceYes)} — ${link(pm.txUrl(sig), "view on Solana")}`,
    { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
  );
  return true;
}

// b:<side>:<amount>:<pda> -> place bet (older amount-picker messages)
bot.callbackQuery(/^b:(y|n):(\d+):(\w+)$/, async (ctx) => {
  const [, s, amt, pda] = ctx.match;
  const side = s === "y" ? "yes" : "no";
  await ctx.answerCallbackQuery({ text: `Placing ${amt} mUSDC on ${side.toUpperCase()}…` });
  await withLock(ctx, () => placeBet(ctx, pda, side, Number(amt)));
});

// c:<pda> -> claim one market
bot.callbackQuery(/^c:(\w+)$/, async (ctx) => {
  await ctx.answerCallbackQuery({ text: "Claiming…" });
  await withLock(ctx, async () => {
    const u = wallets.getUser(ctx.from.id);
    const m = await pm.getMarket(ctx.match[1]);
    if (!u || !m) return ctx.reply("Nothing to claim.");
    await ctx.reply(await claimMarket(ctx, u.keypair, m), { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
});

// ---------- admin ----------
const CREATE_HELP = "Send: <code>hours | question</code>, e.g. <code>48 | Enyimba beat Rivers United Sunday?</code>";

// Parse "hours | question", check the house can seed it, create the market and post it to the chat.
async function createFromInput(ctx, input) {
  const [hoursStr, ...rest] = (input || "").split("|");
  const hours = Number(hoursStr), question = rest.join("|").trim();
  if (!hours || !question) return ctx.reply(CREATE_HELP, { parse_mode: "HTML" });
  return withLock(ctx, async () => {
    const house = await pm.usdcBalance(admin.publicKey);
    if (house < cfg.DEFAULT_LIQUIDITY) {
      return ctx.reply(`The house needs ${cfg.DEFAULT_LIQUIDITY} mUSDC to open a market but has ${money(house)}. Top it up first (npm run setup).`);
    }
    const r = await pm.createMarket(admin, { name: question, durationSecs: Math.round(hours * 3600) });
    const kb = new InlineKeyboard()
      .text("✅ YES 50%", cb("p", "y", r.marketPda)).success()
      .text("❌ NO 50%", cb("p", "n", r.marketPda)).danger().row()
      .text("📊 All markets", "mk:0").primary();
    await ctx.reply(`🆕 New market: <b>${esc(question)}</b>\nCloses in ${hours}h — ${link(pm.txUrl(r.signature), "tx")}`,
      { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
  });
}

bot.command("create", (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("Admins only.");
  return createFromInput(ctx, ctx.match);
});

// ➕ New market: the admin's next text reply in this chat becomes the market.
// (In groups the bot only sees replies to its own messages, so the prompt asks for a reply.)
const pendingCreate = new Map(); // telegram id -> chat id
button("nm", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.answerCallbackQuery({ text: "Admins only." });
  pendingCreate.set(ctx.from.id, ctx.chat.id);
  await show(ctx, `➕ <b>New market</b>\n\nReply to this message with: <code>hours | question</code>\n` +
    `e.g. <code>48 | Enyimba beat Rivers United Sunday?</code>\n\nQuestion: 64 characters max. Shortest market: 0.1 hours (6 min). Tap 🏠 Menu to cancel.`,
    menuButton());
});

bot.on("message:text", async (ctx, next) => {
  if (pendingCreate.get(ctx.from.id) !== ctx.chat.id || ctx.message.text.startsWith("/")) return next();
  pendingCreate.delete(ctx.from.id);
  await createFromInput(ctx, ctx.message.text);
});

bot.command("resolve", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("Admins only.");
  const ended = (await pm.listHouseMarkets(admin.publicKey, { fresh: true })).filter((m) => !m.resolved && !m.open);
  if (!ended.length) return ctx.reply("No markets waiting to be settled (they must pass their end time first).");
  for (const m of ended) {
    const kb = new InlineKeyboard().text("YES won", cb("r", "y", m.pda)).success().text("NO won", cb("r", "n", m.pda)).danger();
    await ctx.reply(`Settle: <b>${esc(m.name)}</b>`, { parse_mode: "HTML", reply_markup: kb });
  }
});

// ⚖️ Settle: one ended market at a time, with Prev/Next.
button(/^st:(\d+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return ctx.answerCallbackQuery({ text: "Admins only." });
  const ended = (await pm.listHouseMarkets(admin.publicKey, { fresh: true })).filter((m) => !m.resolved && !m.open);
  if (!ended.length) return show(ctx, "⚖️ No markets waiting to be settled. A market can be settled once its end time has passed.", menuButton());
  const n = ended.length, i = Number(ctx.match[1]) % n, m = ended[i];
  const kb = new InlineKeyboard()
    .text("✅ YES won", cb("sc", "y", m.pda)).success()
    .text("❌ NO won", cb("sc", "n", m.pda)).danger().row();
  if (n > 1) kb.text("◀️ Prev", `st:${(i - 1 + n) % n}`).primary().text("Next ▶️", `st:${(i + 1) % n}`).primary().row();
  await show(ctx, `⚖️ <b>Settle ${i + 1} of ${n}</b>\n\n<b>${esc(m.name)}</b>\nEnded. Final odds: YES ${pm.pct(m.priceYes)} · NO ${pm.pct(1 - m.priceYes)}\n\nWhich side won?`,
    menuButton(kb));
});

// sc:<y|n>:<pda> -> confirm before settling (it can't be undone)
button(/^sc:(y|n):(\w+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return ctx.answerCallbackQuery({ text: "Admins only." });
  const [, s, pda] = ctx.match;
  const m = await pm.getMarket(pda);
  const side = s === "y" ? "YES" : "NO";
  const kb = new InlineKeyboard().text(`✔️ Yes, ${side} won`, cb("r", s, pda))[s === "y" ? "success" : "danger"]()
    .text("◀️ Back", "st:0").primary();
  await show(ctx, `⚖️ Settle <b>${esc(m.name)}</b> as <b>${side}</b>?\n\nThis can't be undone.`, kb);
});

bot.callbackQuery(/^r:(y|n):(\w+)$/, async (ctx) => {
  if (!isAdmin(ctx)) return ctx.answerCallbackQuery({ text: "Admins only." });
  const [, s, pda] = ctx.match;
  await ctx.answerCallbackQuery({ text: "Settling…" });
  await withLock(ctx, async () => {
    const m = await pm.getMarket(pda);
    if (m.resolved) return show(ctx, `Already settled: “${esc(m.name)}” → <b>${m.winningSide === 1 ? "YES" : "NO"}</b>`, menuButton());
    const side = s === "y" ? "YES" : "NO";
    const sig = await pm.resolve(admin, pda, s === "y" ? "yes" : "no");
    history.record({ type: "settle", telegramId: ctx.from.id, name: ctx.from.first_name || ctx.from.username,
      market: m.name, pda, side: s === "y" ? "yes" : "no", sig });
    await show(ctx, `✅ Settled “${esc(m.name)}” → <b>${side}</b>`,
      menuButton(new InlineKeyboard().text("⚖️ Settle more", "st:0").primary()));
    await ctx.reply(`📣 <b>Settled:</b> “${esc(m.name)}” → <b>${side}</b>\nWinners: send /claim to collect. ${link(pm.txUrl(sig), "tx")}`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  });
});

// Fund one player by Telegram ID. Returns "funded", "had-enough" or "no-wallet"; throws PLAY_MONEY_OUT.
async function fundPlayer(id) {
  const u = wallets.getUser(id);
  if (!u) return "no-wallet";
  const steps = await pm.fundUser(admin, u.keypair.publicKey);
  wallets.markFunded(id);
  const paid = steps.some((s) => s.step === "faucet" || s.step === "house-usdc");
  if (paid) await bot.api.sendMessage(id, "💵 Your play money has arrived! Send /markets to start betting.").catch(() => {});
  return paid ? "funded" : "had-enough";
}

// /fund <telegram id> | reply to someone's message with /fund | /fund all
bot.command("fund", (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("Admins only.");
  const arg = (ctx.match || "").trim();
  const replyId = ctx.message?.reply_to_message?.from?.id;
  if (!arg && !replyId) return ctx.reply("Usage: /fund <telegram id>, /fund all, or reply to someone's message with /fund");
  const OUT = "⚠️ The house is out of mUSDC. Top it up (npm run setup claims the faucet), then try again.";
  return withLock(ctx, async () => {
    if (arg.toLowerCase() === "all") {
      const ids = Object.keys(wallets.readUsers());
      const n = { funded: 0, "had-enough": 0, failed: 0 };
      let stopped = false;
      for (const id of ids) {
        try { n[await fundPlayer(id)]++; }
        catch (e) {
          if (e.code === "PLAY_MONEY_OUT") { stopped = true; break; }
          console.error(`fund ${id}:`, e.message); n.failed++;
        }
      }
      return ctx.reply(
        `Funded ${n.funded} · already had ≥${pm.MIN_USER_USDC} mUSDC ${n["had-enough"]}` +
        (n.failed ? ` · failed ${n.failed} (see console)` : "") + (stopped ? `\n${OUT}` : ""));
    }
    const id = arg || String(replyId);
    try {
      const r = await fundPlayer(id);
      if (r === "no-wallet") return ctx.reply("That user has no wallet yet. They need to send /start or tap a bet first.");
      return ctx.reply(r === "funded" ? "✅ Play money sent." : `They already have ≥${pm.MIN_USER_USDC} mUSDC; nothing sent.`);
    } catch (e) {
      if (e.code === "PLAY_MONEY_OUT") return ctx.reply(OUT);
      throw e;
    }
  });
});

bot.command("stats", (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("Admins only.");
  const st = history.stats();
  return ctx.reply([
    "📈 <b>9japr3dict stats</b>",
    `Players (wallets): <b>${Object.keys(wallets.readUsers()).length}</b>`,
    `Players who bet: <b>${st.bettors}</b>`,
    `Total bets: <b>${st.bets}</b>`,
    `Volume: <b>${money(st.volume)} mUSDC</b>`,
    "<i>Bets and volume count from when history logging started.</i>",
  ].join("\n"), { parse_mode: "HTML" });
});

bot.command("house", async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply("Admins only.");
  const [usdc, sol] = await Promise.all([pm.usdcBalance(admin.publicKey), pm.solBalance(admin.publicKey)]);
  const players = Object.keys(wallets.readUsers()).length;
  await ctx.reply(`House: <code>${admin.publicKey.toBase58()}</code>\n💵 ${money(usdc)} mUSDC · ⛽ ${sol.toFixed(3)} SOL · 👥 ${players} players`, { parse_mode: "HTML" });
});

// ---------- run ----------
bot.catch((err) => {
  const e = err.error;
  if (e instanceof GrammyError) console.error("Telegram error:", e.description);
  else if (e instanceof HttpError) console.error("Network error talking to Telegram:", e);
  else console.error("Unhandled:", e);
});

async function main() {
  await bot.api.setMyCommands([
    { command: "start", description: "Main menu" },
    { command: "markets", description: "Open markets and live odds" },
    { command: "me", description: "Your wallet and bets" },
    { command: "claim", description: "Collect winnings" },
    { command: "results", description: "Settled markets" },
    { command: "history", description: "My predictions" },
    { command: "help", description: "How it works" },
  ]).catch((e) => console.error("Could not set the command menu (will still run):", e.message));
  console.log(`9japr3dict running. House wallet ${admin.publicKey.toBase58()} on ${cfg.RPC_HOST}`);
  if (!cfg.ADMIN_IDS.length) console.log("Tip: send /whoami to the bot, then put your ID in ADMIN_TELEGRAM_IDS in .env");
  bot.start();
}

if (require.main === module) main();
module.exports = { bot }; // lets scripts drive the bot with fake updates (no Telegram needed)
