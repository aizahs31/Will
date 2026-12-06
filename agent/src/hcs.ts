import { Client, PrivateKey, TopicMessageSubmitTransaction } from "@hashgraph/sdk";
import { cfg } from "./config.ts";

let client: Client | undefined;
const getClient = () =>
  (client ??= Client.forTestnet().setOperator(cfg.agentId(), PrivateKey.fromStringECDSA(cfg.agentKey().replace(/^0x/, ""))));

export async function post(msg: object) {
  const body = JSON.stringify(msg);
  if (body.length > 1000) throw new Error(`HCS message too long: ${body.length} bytes`); // 1024-byte chunk limit
  const c = getClient();
  const tx = await new TopicMessageSubmitTransaction().setTopicId(cfg.topic()).setMessage(body).execute(c);
  await tx.getReceipt(c);
}
