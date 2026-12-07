// Offline sanity checks (no network): the odds maths matches the pm-AMM curve.
const { capitalPhi, phi } = require("@pm-amm/sdk");
const { priceFromRatio } = require("../lib/pm.cjs");
let fail = 0;
for (const L of [5e7, 1e12, 3.2e20]) {
  for (const u of [-2.5, -1, -0.3, 0, 0.4, 1.2, 2.8]) {
    const y = L * (u * capitalPhi(u) + phi(u));
    const x = y - L * u;
    const want = capitalPhi(u), got = priceFromRatio(BigInt(Math.round(x)), BigInt(Math.round(y)));
    const ok = Math.abs(want - got) < 1e-4;
    if (!ok) fail++;
    console.log(`${ok ? "ok  " : "FAIL"} L=${L.toExponential(1)} u=${u} want=${want.toFixed(4)} got=${got.toFixed(4)}`);
  }
}
console.log(fail ? `${fail} checks failed` : "all odds checks passed");
process.exit(fail ? 1 : 0);
