// Owner writes all text records in one multicall. Run: npm run records  (reads ens/records.json)
import { readFileSync } from "node:fs";
import { encodeFunctionData } from "viem";
import { pub, owner, dnsName, RESOLVER_ABI, resolverAddr, name } from "./common.ts";

const values: Record<string, string> = JSON.parse(readFileSync(new URL("../records.json", import.meta.url), "utf8"));
const bad = Object.entries(values).filter(([, v]) => v.includes("<"));
if (bad.length) throw new Error(`fill in records.json first: ${bad.map(([k]) => k).join(", ")}`);
const calls = Object.entries(values).map(([k, v]) =>
  encodeFunctionData({ abi: RESOLVER_ABI, functionName: "setText", args: [dnsName, k, v] }));
const hash = await owner().writeContract({ address: await resolverAddr(), abi: RESOLVER_ABI, functionName: "multicall", args: [calls] });
await pub.waitForTransactionReceipt({ hash });
console.log(`set ${calls.length} records on ${name}: https://sepolia.etherscan.io/tx/${hash}`);
