// Everything is resolved from the ENS name: no hard-coded vault, topic, or pin.
import { createPublicClient, http } from "viem";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";
import { ethers } from "ethers";

const ens = createPublicClient({ chain: sepolia, transport: http(process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com") });
const hedera = new ethers.JsonRpcProvider("https://testnet.hashio.io/api", 296, { staticNetwork: true });
const MIRROR = "https://testnet.mirrornode.hedera.com";
const KEYS = ["will.vault", "will.ttl", "will.beneficiary", "will.safe-token", "hcs.topic", "agent.model",
  "agent.model-fallback", "agent.prompt-hash", "agent.status", "agent-context", "agent-endpoint", "url"];
const VAULT_ABI = ["function dead() view returns (bool)", "function deadline() view returns (uint256)",
  "function lastHeartbeat() view returns (uint256)", "function schedule() view returns (address)"];

type Msg = { ts: string; type: string; seq: number; hash?: string; decision?: string; salt?: string;
  txHash?: string | null; model?: string; promptHash?: string };

export async function GET(request: Request) {
  try {
    const raw = new URL(request.url).searchParams.get("name") ?? process.env.DEFAULT_ENS_NAME;
    if (!raw) return Response.json({ error: "pass ?name=<ens name>" }, { status: 400 });
    const name = normalize(raw);
    const rec: Record<string, string | null> = Object.fromEntries(
      await Promise.all(KEYS.map(async (key) => [key, await ens.getEnsText({ name, key })])));
    const vaultAddr = rec["will.vault"], topic = rec["hcs.topic"];
    if (!vaultAddr || !topic) return Response.json({ name, error: "ENS records will.vault / hcs.topic not set", rec }, { status: 404 });

    const v = new ethers.Contract(vaultAddr, VAULT_ABI, hedera);
    const safe = new ethers.Contract(rec["will.safe-token"] ?? ethers.ZeroAddress, ["function balanceOf(address) view returns (uint256)"], hedera);
    const [dead, deadline, lastHeartbeat, schedule, wei, safeBal] = await Promise.all([
      v.dead(), v.deadline(), v.lastHeartbeat(), v.schedule(), hedera.getBalance(vaultAddr),
      rec["will.safe-token"] ? safe.balanceOf(vaultAddr) : Promise.resolve(BigInt(0))]);

    const res = await fetch(`${MIRROR}/api/v1/topics/${topic}/messages?order=desc&limit=100`, { cache: "no-store" });
    const msgs: Msg[] = ((await res.json()).messages ?? []).flatMap((m: { consensus_timestamp: string; message: string }) => {
      try { return [{ ts: m.consensus_timestamp, ...JSON.parse(Buffer.from(m.message, "base64").toString()) }]; } catch { return []; }
    });
    const commits = new Map(msgs.filter((m) => m.type === "commit").map((m) => [m.seq, m]));
    const allowedModels = [rec["agent.model"], rec["agent.model-fallback"]].filter(Boolean);
    const log = msgs.filter((m) => m.type === "reveal" && m.decision && m.salt).map((r) => {
      const c = commits.get(r.seq);
      return {
        seq: r.seq, committedAt: c?.ts ?? null, revealedAt: r.ts, txHash: r.txHash ?? null, model: r.model,
        decision: JSON.parse(r.decision!),
        verified: !!c && ethers.keccak256(ethers.toUtf8Bytes(r.decision! + r.salt!)) === c.hash,
        pinOk: r.promptHash === rec["agent.prompt-hash"] && allowedModels.includes(r.model ?? ""),
      };
    });

    return Response.json({
      name, rec, now: Math.floor(Date.now() / 1000),
      vault: { address: vaultAddr, dead, deadline: Number(deadline), lastHeartbeat: Number(lastHeartbeat), schedule,
        hbar: Number(wei / BigInt(1e10)) / 1e8, safe: Number(safeBal) / 1e6 },
      log,
    }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ error: (e as Error).message.slice(0, 300) }, { status: 500 });
  }
}
