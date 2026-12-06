// Will agent: heartbeat loop + decision loop (commit -> trade -> reveal). Run: npm start, or npm run once
import { ethers, keccak256, toUtf8Bytes } from "ethers";
import { cfg } from "./config.ts";
import { getMarket } from "./market.ts";
import { vault, getState, quote } from "./vault.ts";
import { decide, PROMPT_HASH } from "./brain.ts";
import { planTrade } from "./plan.ts";
import { post } from "./hcs.ts";

const GAS = { gasLimit: 3_000_000 };
const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);
let chain: Promise<unknown> = Promise.resolve(); // one tx at a time, no nonce clashes
const run = (f: () => Promise<void>) => (chain = chain.then(f).catch((e) => console.error(new Date().toISOString(), e)));

async function heartbeat() {
  const v = vault();
  if (await v.dead()) return log("vault is dead; the owner must revive()");
  await (await v.heartbeat(GAS)).wait();
  log("heartbeat, will fires at", new Date(Number(await v.deadline()) * 1000).toISOString());
}

async function decisionCycle() {
  const st = await getState();
  if (st.dead) return log("vault is dead; skipping decision");
  const market = await getMarket();
  const { d, model } = await decide(market, st.safePct);
  const target = Math.min(90, Math.max(10, d.targetSafePct));
  const plan = planTrade(st, target, cfg.minDriftPct);
  const trade = plan && { ...plan, minOut: ((await quote(plan.amountIn, plan.hbarToSafe)) * (10000n - cfg.slippageBps)) / 10000n };

  const decision = JSON.stringify({
    t: target, c: d.confidence, r: d.reason.slice(0, 200), m: market, cur: st.safePct,
    trade: trade && { h2s: trade.hbarToSafe, in: trade.amountIn.toString(), min: trade.minOut.toString() },
  });
  const salt = ethers.hexlify(ethers.randomBytes(16));
  const seq = Date.now();
  await post({ v: 1, type: "commit", seq, hash: keccak256(toUtf8Bytes(decision + salt)) });

  let txHash: string | null = null;
  if (trade) {
    const tx = await vault().rebalance(trade.hbarToSafe, trade.amountIn, trade.minOut, GAS);
    txHash = (await tx.wait())!.hash;
  }
  await post({ v: 1, type: "reveal", seq, decision, salt, txHash, model, promptHash: PROMPT_HASH });
  log(`${model} -> target ${target}% safe (now ${st.safePct}%)`, trade ? `traded ${txHash}` : "hold", "|", d.reason);
}

if (process.argv.includes("--once")) {
  await decisionCycle();
  await heartbeat();
  process.exit(0);
}
log(`agent up: heartbeat every ${cfg.heartbeatS}s, decision every ${cfg.decisionS}s, llm=${cfg.llm}`);
run(heartbeat);
run(decisionCycle);
setInterval(() => run(heartbeat), cfg.heartbeatS * 1000);
setInterval(() => run(decisionCycle), cfg.decisionS * 1000);
