// Pure trade sizing: turn a target split into one capped trade (or hold).
import type { State } from "./vault.ts";

export type Trade = { hbarToSafe: boolean; amountIn: bigint };

export function planTrade(st: State, targetPct: number, minDriftPct: number): Trade | null {
  const drift = targetPct - st.safePct;
  if (Math.abs(drift) < minDriftPct || st.total === 0n || st.oneHbar === 0n) return null;
  const hbarToSafe = drift > 0;
  const move = (st.total * BigInt(Math.round(Math.abs(drift) * 100))) / 10000n; // safe units to move
  let amountIn = hbarToSafe ? (move * 10n ** 8n) / st.oneHbar : move; // tinybars or safe units
  const cap = ((hbarToSafe ? st.tradable : st.safeBal) * st.maxTradeBps) / 10000n;
  if (amountIn > cap) amountIn = cap;
  return amountIn > 0n ? { hbarToSafe, amountIn } : null;
}
