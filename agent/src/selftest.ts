// Offline checks for the pure logic. Run: npm test
import assert from "node:assert/strict";
import { planTrade } from "./plan.ts";
import { rules } from "./brain.ts";
import type { State } from "./vault.ts";

const HBAR = 10n ** 8n;
const st = (hbarTradable: bigint, safeBal: bigint): State => {
  const oneHbar = 56_000_000n; // 56 SAUCE (6 dp) per HBAR
  const total = (hbarTradable * oneHbar) / HBAR + safeBal;
  return { hbar: hbarTradable + 5n * HBAR, tradable: hbarTradable, safeBal, oneHbar, total,
    safePct: total === 0n ? 0 : Number((safeBal * 10000n) / total) / 100, maxTradeBps: 3000n, dead: false };
};

// all HBAR, target 50% -> buy safe, capped at 30% of tradable HBAR
const a = planTrade(st(100n * HBAR, 0n), 50, 5)!;
assert.equal(a.hbarToSafe, true);
assert.equal(a.amountIn, 30n * HBAR);
// small drift -> hold
assert.equal(planTrade(st(100n * HBAR, 0n), 3, 5), null);
// half/half, target 30 -> wants 20% of total (1120 SAUCE), capped at 30% of safe balance (840)
const s = st(50n * HBAR, 2_800_000_000n);
const b = planTrade(s, 30, 5)!;
assert.equal(b.hbarToSafe, false);
assert.equal(b.amountIn, (s.safeBal * 3000n) / 10000n);
// half/half, target 40 -> 10% of total (560 SAUCE), under the cap
assert.equal(planTrade(s, 40, 5)!.amountIn, (s.total * 1000n) / 10000n);
// empty vault -> hold
assert.equal(planTrade(st(0n, 0n), 80, 5), null);
// rules
const m = { priceUsd: 0.2, vol1h: 1, vol24h: 0.5, volRatio: 2, mom1h: 0, mom24h: 0 };
assert.equal(rules(m, 40).targetSafePct, 70);
assert.equal(rules({ ...m, volRatio: 0.5, mom1h: 1 }, 40).targetSafePct, 20);
assert.equal(rules({ ...m, volRatio: 1 }, 40).targetSafePct, 40);
console.log("agent selftest: all passed");
