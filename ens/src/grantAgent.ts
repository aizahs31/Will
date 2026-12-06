// ENSv2 per-record permission: the agent may write ONLY agent.status. Run: npm run grant
import { encodeFunctionData } from "viem";
import { pub, owner, agent, RESOLVER_ABI, resolverAddr } from "./common.ts";

// Only the selector + key of this calldata matter (ENSv2 Permissioned Resolver docs)
const setter = encodeFunctionData({ abi: RESOLVER_ABI, functionName: "setText", args: ["0x", "agent.status", ""] });
const a = agent().account.address;
const hash = await owner().writeContract({ address: await resolverAddr(), abi: RESOLVER_ABI, functionName: "grantSetterRoles", args: [setter, a] });
await pub.waitForTransactionReceipt({ hash });
console.log(`agent ${a} may now write agent.status only`);
