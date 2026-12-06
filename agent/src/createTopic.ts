// Run once: npm run topic. Creates the HCS decision topic; only the agent key can post.
import { readFileSync, writeFileSync } from "node:fs";
import { Client, PrivateKey, TopicCreateTransaction } from "@hashgraph/sdk";
import { cfg } from "./config.ts";

const key = PrivateKey.fromStringECDSA(cfg.agentKey().replace(/^0x/, ""));
const client = Client.forTestnet().setOperator(cfg.agentId(), key);
const tx = await new TopicCreateTransaction()
  .setTopicMemo("Will agent decisions (commit-reveal)")
  .setSubmitKey(key.publicKey)
  .execute(client);
const id = (await tx.getReceipt(client)).topicId;
const envPath = new URL("../../.env", import.meta.url);
const env = readFileSync(envPath, "utf8");
writeFileSync(envPath, /^HCS_TOPIC_ID=.*$/m.test(env) ? env.replace(/^HCS_TOPIC_ID=.*$/m, `HCS_TOPIC_ID=${id}`) : `${env.trimEnd()}\nHCS_TOPIC_ID=${id}\n`);
console.log(`HCS_TOPIC_ID=${id} (written to will/.env)\nhttps://hashscan.io/testnet/topic/${id}`);
client.close();
