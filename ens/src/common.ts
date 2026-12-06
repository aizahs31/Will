try { process.loadEnvFile(new URL("../../.env", import.meta.url)); } catch { /* env from shell */ }
import { createPublicClient, createWalletClient, http, parseAbi, toHex, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { normalize, packetToBytes } from "viem/ens";

const need = (k: string) => {
  if (!process.env[k]) throw new Error(`missing ${k} in will/.env`);
  return process.env[k]!;
};
export const name = normalize(need("ENS_NAME"));
const transport = http(process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com");
export const pub = createPublicClient({ chain: sepolia, transport });
export const owner = () => createWalletClient({ account: privateKeyToAccount(need("OWNER_PRIVATE_KEY") as Hex), chain: sepolia, transport });
export const agent = () => createWalletClient({ account: privateKeyToAccount(need("AGENT_PRIVATE_KEY") as Hex), chain: sepolia, transport });
export const dnsName = toHex(packetToBytes(name)); // ENSv2 setters take the DNS-encoded name as `bytes`
export const RESOLVER_ABI = parseAbi([
  "function setText(bytes name, string key, string value)",
  "function multicall(bytes[] data) returns (bytes[])",
  "function grantSetterRoles(bytes setter, address account)",
]);
export async function resolverAddr() {
  const r = await pub.getEnsResolver({ name });
  if (!r) throw new Error(`${name} has no resolver; register it and set a resolver in the ENS app first`);
  return r;
}
// Keys the live page reads. Values come from will/.env + records.json.
export const KEYS = ["will.vault", "will.ttl", "will.beneficiary", "will.safe-token", "hcs.topic", "agent.model",
  "agent.model-fallback", "agent.prompt-hash", "agent.status", "agent-context", "agent-endpoint", "url"];
