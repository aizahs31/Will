// Demo: the agent can write agent.status but cannot rewrite its pinned model. Run: npm run status
import { pub, agent, dnsName, RESOLVER_ABI, resolverAddr } from "./common.ts";

const w = agent();
const address = await resolverAddr();
const hash = await w.writeContract({ address, abi: RESOLVER_ABI, functionName: "setText",
  args: [dnsName, "agent.status", `alive ${new Date().toISOString()}`] });
await pub.waitForTransactionReceipt({ hash });
console.log("ok: agent wrote agent.status");
try {
  await pub.simulateContract({ account: w.account, address, abi: RESOLVER_ABI, functionName: "setText",
    args: [dnsName, "agent.model", "evil-model"] });
  console.log("FAIL: agent could rewrite agent.model");
} catch (e) {
  console.log("ok: agent cannot rewrite agent.model ->", (e as Error).message.split("\n")[0]);
}
