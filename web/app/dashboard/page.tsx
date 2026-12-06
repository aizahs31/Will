"use client";
import { useEffect, useState } from "react";

type Entry = { seq: number; txHash: string | null; model: string; verified: boolean; pinOk: boolean;
  decision: { t: number; c: number; r: string; cur: number } };
type Status = { name: string; error?: string; now: number; rec: Record<string, string | null>;
  vault: { address: string; dead: boolean; deadline: number; lastHeartbeat: number; hbar: number; safe: number }; log: Entry[] };

export default function Page() {
  const [d, setD] = useState<Status | null>(null);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(0); // ticks after mount; no clock reads during prerender

  useEffect(() => {
    const name = new URLSearchParams(location.search).get("name");
    const load = () =>
      fetch(`/api/status${name ? `?name=${encodeURIComponent(name)}` : ""}`, { cache: "no-store" })
        .then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : (setD(j), setErr("")))).catch((e) => setErr(String(e)));
    load();
    const a = setInterval(load, 5000);
    const b = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);

  if (!d) return <main className="wrap"><p>{err ? `Error: ${err}` : "Resolving ENS name…"}</p></main>;
  const left = d.vault.deadline - (now || d.now);
  const pinBad = d.log.some((l) => !l.pinOk);
  const hs = "https://hashscan.io/testnet";
  return (
    <main className="wrap">
      <header>
        <h1>{d.name}</h1>
        <p className="muted">{d.rec["agent-context"]}</p>
      </header>
      {err && <p className="banner warn">Refresh failed: {err}</p>}
      {pinBad && <p className="banner bad">Brain pin mismatch: a decision came from a model or prompt that does not match the ENS pin.</p>}

      <section className="cards">
        <div className={`card ${d.vault.dead ? "dead" : "alive"}`}>
          <div className="label">Will</div>
          <div className="big">{d.vault.dead ? "Executed" : left > 0 ? `${left}s` : "firing…"}</div>
          <div className="muted">{d.vault.dead ? "Agent stopped heartbeating; vault unwound to beneficiary" : "until the will fires if heartbeats stop"}</div>
        </div>
        <div className="card">
          <div className="label">Vault</div>
          <div className="big">{d.vault.hbar.toFixed(2)} HBAR</div>
          <div className="muted">{d.vault.safe.toFixed(2)} safe token · <a href={`${hs}/contract/${d.vault.address}`}>HashScan</a></div>
        </div>
        <div className="card">
          <div className="label">Brain pin (ENS)</div>
          <div className="mono">{d.rec["agent.model"]}</div>
          <div className="muted mono">prompt {d.rec["agent.prompt-hash"]?.slice(0, 14)}…</div>
          <div className="muted">status: {d.rec["agent.status"] ?? "—"}</div>
        </div>
      </section>

      <h2>Decisions <a className="small" href={`${hs}/topic/${d.rec["hcs.topic"]}`}>HCS {d.rec["hcs.topic"]}</a></h2>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Time</th><th>Target</th><th>Reason</th><th>Trade</th><th>Commit-reveal</th><th>Pin</th></tr></thead>
          <tbody>
            {d.log.length === 0 && <tr><td colSpan={6} className="muted">No decisions yet.</td></tr>}
            {d.log.map((l) => (
              <tr key={l.seq}>
                <td>{new Date(l.seq).toLocaleTimeString()}</td>
                <td>{l.decision.t}% <span className="muted">(was {l.decision.cur}%)</span></td>
                <td>{l.decision.r}</td>
                <td className="mono">{l.txHash ? `${l.txHash.slice(0, 10)}…` : "hold"}</td>
                <td>{l.verified ? "✅ verified" : "❌ mismatch"}</td>
                <td>{l.pinOk ? "✅" : "❌"} <span className="mono">{l.model}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
