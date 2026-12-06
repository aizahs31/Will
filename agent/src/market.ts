// Real HBAR/USD market data (read-only). Decisions use real prices; execution is on the testnet pool.
import { cfg } from "./config.ts";

async function prices(): Promise<number[]> {
  try {
    const r = await fetch("https://api.coingecko.com/api/v3/coins/hedera-hashgraph/market_chart?vs_currency=usd&days=1", {
      headers: cfg.cgKey ? { "x-cg-demo-api-key": cfg.cgKey } : {},
    });
    if (!r.ok) throw new Error(`coingecko ${r.status}`);
    return (await r.json()).prices.map((p: [number, number]) => p[1]); // ~5-minute points
  } catch {
    const r = await fetch("https://data-api.binance.vision/api/v3/klines?symbol=HBARUSDT&interval=5m&limit=288");
    if (!r.ok) throw new Error(`binance ${r.status}`);
    return (await r.json()).map((k: string[]) => Number(k[4])); // close prices
  }
}

const sd = (a: number[]) => {
  const m = a.reduce((s, x) => s + x, 0) / a.length;
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length);
};
const r4 = (x: number) => Number(x.toFixed(4));

export type Market = Awaited<ReturnType<typeof getMarket>>;

export async function getMarket() {
  const p = await prices();
  if (p.length < 26) throw new Error(`not enough price points: ${p.length}`);
  const rets = p.slice(1).map((x, i) => Math.log(x / p[i]));
  const vol1h = sd(rets.slice(-12));
  const vol24h = sd(rets);
  return {
    priceUsd: r4(p.at(-1)!),
    vol1h: r4(vol1h * 100), // % per 5 minutes
    vol24h: r4(vol24h * 100),
    volRatio: r4(vol1h / vol24h),
    mom1h: r4((p.at(-1)! / p.at(-13)! - 1) * 100), // %
    mom24h: r4((p.at(-1)! / p[0] - 1) * 100),
  };
}
