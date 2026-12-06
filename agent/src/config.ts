try { process.loadEnvFile(new URL("../../.env", import.meta.url)); } catch { /* env may come from the shell */ }
const e = process.env;
const need = (k: string) => {
  if (!e[k]) throw new Error(`missing ${k} in will/.env`);
  return e[k]!;
};

export const cfg = {
  rpc: e.HEDERA_RPC_URL ?? "https://testnet.hashio.io/api",
  ownerId: e.OWNER_ACCOUNT_ID ?? "",
  ownerKey: e.OWNER_PRIVATE_KEY ?? "",
  agentId: () => need("AGENT_ACCOUNT_ID"),
  agentKey: () => need("AGENT_PRIVATE_KEY"),
  vault: () => need("VAULT_ADDRESS"),
  topic: () => need("HCS_TOPIC_ID"),
  router: e.ROUTER ?? "0x0000000000000000000000000000000000004b40",
  whbar: e.WHBAR ?? "0x0000000000000000000000000000000000003ad2",
  safe: e.SAFE_TOKEN ?? "0x0000000000000000000000000000000000120f46",
  llm: (e.LLM ?? "rules") as "gemini" | "ollama" | "rules",
  geminiKey: e.GEMINI_API_KEY ?? "",
  geminiModel: e.GEMINI_MODEL ?? "gemini-3.8-flash",
  ollamaModel: e.OLLAMA_MODEL ?? "llama3.1:8b",
  cgKey: e.COINGECKO_API_KEY ?? "",
  heartbeatS: Number(e.HEARTBEAT_SECONDS ?? 60),
  decisionS: Number(e.DECISION_SECONDS ?? 900),
  slippageBps: BigInt(e.SLIPPAGE_BPS ?? 100),
  minDriftPct: Number(e.MIN_DRIFT_PCT ?? 5),
};
