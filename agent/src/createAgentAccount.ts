// Create the agent account from the owner account and write its ID + key into will/.env (key is never printed).
// Run: npm run agent-account
import { readFileSync, writeFileSync } from "node:fs";
import { AccountCreateTransaction, Client, Hbar, PrivateKey } from "@hashgraph/sdk";
import { cfg } from "./config.ts";

if (!cfg.ownerId || !cfg.ownerKey) throw new Error("set OWNER_ACCOUNT_ID and OWNER_PRIVATE_KEY in will/.env");
const envPath = new URL("../../.env", import.meta.url);
const env = readFileSync(envPath, "utf8");
if (/^AGENT_PRIVATE_KEY=0x[0-9a-fA-F]{64}\s*$/m.test(env)) throw new Error("AGENT_PRIVATE_KEY already set in will/.env; not overwriting");

const owner = Client.forTestnet().setOperator(cfg.ownerId, PrivateKey.fromStringECDSA(cfg.ownerKey.replace(/^0x/, "")));
const key = PrivateKey.generateECDSA();
const tx = await new AccountCreateTransaction().setECDSAKeyWithAlias(key).setInitialBalance(new Hbar(100)).execute(owner);
const id = (await tx.getReceipt(owner)).accountId!.toString();
owner.close();

const set = (s: string, k: string, v: string) =>
  new RegExp(`^${k}=.*$`, "m").test(s) ? s.replace(new RegExp(`^${k}=.*$`, "m"), `${k}=${v}`) : `${s.trimEnd()}\n${k}=${v}\n`;
writeFileSync(envPath, set(set(env, "AGENT_ACCOUNT_ID", id), "AGENT_PRIVATE_KEY", `0x${key.toStringRaw()}`));
console.log(`agent account ${id} (EVM 0x${key.publicKey.toEvmAddress()}) created with 100 HBAR; ID + key written to will/.env`);
console.log(`https://hashscan.io/testnet/account/${id}`);
