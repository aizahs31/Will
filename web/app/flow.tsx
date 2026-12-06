"use client";
// Scroll-driven flow diagram, real-screenshot proof gallery, and terminal replays of real runs.
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import f from "./flow.module.css";

const HS = "https://hashscan.io/testnet";

// ---------------- shared proof data (all real, captured Dec 5 2026) ----------------
export type Shot = { src: string; title: string; caption: string; href: string };
export const SHOTS: Record<string, Shot> = {
  fired: {
    src: "/shots/will-fired.png",
    title: "The will fired itself",
    caption: "A CONTRACT CALL on the vault with SCHEDULED = True. Nobody sent it: the Hedera network ran executeWill() at the deadline, and HBAR left the vault.",
    href: `${HS}/transaction/1796417566.029602823`,
  },
  trade: {
    src: "/shots/trade-tx.png",
    title: "A real agent trade",
    caption: "Sender 0.0.11734551 is the agent. Its child transactions mint WHBAR and swap it for SAUCE on SaucerSwap, all inside one vault call.",
    href: `${HS}/contract/0x0ba070c1127194f1a3763a9dfd7762e6b971252b`,
  },
  hcs: {
    src: "/shots/topic-messages.png",
    title: "Commit, then reveal",
    caption: "Message 1 is only a hash. Message 2, ten seconds later and after the trade, reveals the decision, salt, tx hash, model and prompt hash.",
    href: `${HS}/topic/0.0.11734590`,
  },
  ens: {
    src: "/shots/ens-records.png",
    title: "will.eth holds the identity",
    caption: "ENS records on Sepolia: the vault, HCS topic, TTL, beneficiary, pinned model and prompt hash, plus agent.status, the one record the agent may write.",
    href: "https://sepolia.app.ens.domains/will.eth",
  },
  name: {
    src: "/shots/ens-name.png",
    title: "will.eth is registered",
    caption: "The agent's public name, registered on the Sepolia ENSv2 app by the owner account. Expires Dec 5, 2027.",
    href: "https://sepolia.app.ens.domains/will.eth",
  },
  events: {
    src: "/shots/selftest-events.png",
    title: "Heartbeat, heartbeat, will",
    caption: "Self-test vault events: two Heartbeat events (each reschedules the will), then WillExecuted, emitted by the scheduled call with no keeper.",
    href: `${HS}/contract/0x057BE9CF1B82f75412f898dd7f888329b3E62Ce2`,
  },
};

// ---------------- flow diagram ----------------
type NodeId = "market" | "agent" | "hcs" | "swap" | "vault" | "sched" | "heir" | "web" | "ens";
const NODES: Record<NodeId, { x: number; y: number; label: string; sub: string }> = {
  market: { x: 90, y: 60, label: "Market data", sub: "real HBAR/USD" },
  agent: { x: 320, y: 60, label: "Agent + LLM", sub: "Gemini · rules fallback" },
  hcs: { x: 550, y: 60, label: "HCS topic", sub: "commit · reveal" },
  swap: { x: 90, y: 210, label: "SaucerSwap", sub: "HBAR ⇄ SAUCE" },
  vault: { x: 320, y: 210, label: "WillVault", sub: "caps · will" },
  sched: { x: 550, y: 210, label: "Hedera schedule", sub: "HIP-1215" },
  heir: { x: 90, y: 360, label: "Beneficiary", sub: "owner" },
  web: { x: 320, y: 360, label: "Anyone / this site", sub: "verifies" },
  ens: { x: 550, y: 360, label: "will.eth", sub: "ENSv2 · Sepolia" },
};
type EdgeId = `${NodeId}>${NodeId}`;
// Right-angle routes that start and end at box edges (boxes are 148x52, centred on NODES).
const PATHS: Record<string, string> = {
  "market>agent": "M164 60 H246",
  "agent>hcs": "M394 60 H476",
  "agent>vault": "M320 86 V184",
  "vault>swap": "M246 202 H164",
  "swap>vault": "M164 218 H246",
  "vault>sched": "M394 202 H476",
  "sched>vault": "M476 218 H394",
  "vault>heir": "M300 236 V300 H90 V334",
  "vault>web": "M340 236 V334",
  "ens>web": "M476 360 H394",
  "hcs>web": "M624 60 H632 V300 H360 V334",
};
const EDGES = Object.keys(PATHS) as EdgeId[];
const edgePath = (e: EdgeId) => PATHS[e];

type Step = {
  n: string; title: string; body: string; eli5: string;
  nodes: NodeId[]; edges: EdgeId[]; dead?: boolean; shot?: keyof typeof SHOTS; packet?: string;
};
const STEPS: Step[] = [
  { n: "01", title: "Read the real market", nodes: ["market", "agent"], edges: ["market>agent"], packet: "$",
    body: "Every cycle the agent pulls real HBAR/USD prices (CoinGecko, Binance fallback) and computes short- versus long-term volatility and momentum.",
    eli5: "The robot checks the weather before going outside." },
  { n: "02", title: "The LLM decides", nodes: ["agent"], edges: [],
    body: "Gemini receives the numbers and returns strict JSON: the target % in the safe asset, a confidence, and a reason that cites the numbers. If the LLM is down, a rules fallback answers.",
    eli5: "It decides how much to keep in the piggy bank versus play with." },
  { n: "03", title: "Seal the decision (commit)", nodes: ["agent", "hcs"], edges: ["agent>hcs"], packet: "#", shot: "hcs",
    body: "Before trading, the agent posts keccak256(decision + salt) to its HCS topic. It's timestamped and ordered by Hedera consensus, but reveals nothing.",
    eli5: "It writes its choice on paper and folds it shut." },
  { n: "04", title: "Trade through the vault", nodes: ["agent", "vault", "swap"], edges: ["agent>vault", "vault>swap", "swap>vault"], packet: "⇄", shot: "trade",
    body: "The agent calls vault.rebalance(). The contract enforces a 30% per-trade cap, 2% slippage and 48 trades/day, then swaps on SaucerSwap. The agent can never withdraw.",
    eli5: "The piggy bank has a lock: the robot can move coins around, but never take them out." },
  { n: "05", title: "Open the envelope (reveal)", nodes: ["agent", "hcs"], edges: ["agent>hcs"], packet: "✓", shot: "hcs",
    body: "After the swap settles, the agent posts the full decision, salt, tx hash, model and prompt hash. Anyone re-hashes it and checks it matches the commit.",
    eli5: "Now it unfolds the paper. Everyone can see it didn't cheat." },
  { n: "06", title: "Heartbeat: re-arm the will", nodes: ["agent", "vault", "sched"], edges: ["agent>vault", "vault>sched"], packet: "♥", shot: "events",
    body: "vault.heartbeat() deletes the old schedule and calls scheduleCall(executeWill, now + 5 min) on Hedera's Schedule Service. As long as heartbeats keep coming, the will never fires.",
    eli5: "Every minute the robot says “I'm OK”, and the alarm clock is pushed back." },
  { n: "07", title: "The agent dies", nodes: ["sched"], edges: [], dead: true,
    body: "A crash, a restart bug, or a hijack: the heartbeats stop. No one has to notice. The schedule already lives on the Hedera network, ticking toward its expiry second.",
    eli5: "The robot falls asleep. The alarm clock keeps ticking anyway." },
  { n: "08", title: "The network executes the will", nodes: ["sched", "vault", "heir", "swap"], edges: ["sched>vault", "vault>swap", "vault>heir"], packet: "⚡", dead: true, shot: "fired",
    body: "At the deadline, Hedera itself calls executeWill(): the vault swaps its HBAR to the safe asset and pays the beneficiary. The real transaction is marked SCHEDULED = True.",
    eli5: "The alarm rings and the piggy bank goes straight back to its owner." },
  { n: "09", title: "Anyone can verify, from one name", nodes: ["ens", "web", "hcs", "vault"], edges: ["ens>web", "hcs>web", "vault>web"], packet: "?", shot: "ens",
    body: "Type will.eth. Its ENS records point to the vault, the HCS topic and the pinned model and prompt hash. The page checks every commit/reveal pair and flags any brain swap.",
    eli5: "Read the robot's name tag and you can check everything it ever did." },
];

function Diagram({ step }: { step: Step }) {
  return (
    <svg viewBox="0 0 640 420" className={f.diagram} role="img" aria-label={`Flow step ${step.n}: ${step.title}`}>
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="currentColor" opacity="0.55" />
        </marker>
        <linearGradient id="beamGrad" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="640" y2="420">
          <stop offset="0%" stopColor={step.dead ? "#fb923c" : "#38bdf8"} />
          <stop offset="50%" stopColor={step.dead ? "#f43f5e" : "#818cf8"} />
          <stop offset="100%" stopColor={step.dead ? "#e11d48" : "#c084fc"} />
        </linearGradient>
        <filter id="beamGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {EDGES.map((e) => {
        const on = step.edges.includes(e);
        return <path key={e} d={edgePath(e)} className={on ? f.edgeTrackOn : f.edge} markerEnd={on ? "url(#arr)" : undefined} />;
      })}
      {step.edges.map((e, i) => {
        const d = edgePath(e);
        const delay = `${i * 0.25}s`;
        return (
          <g key={`${step.n}-${e}`}>
            <path d={d} pathLength={100} className={f.beamGlow} stroke="url(#beamGrad)" filter="url(#beamGlow)" style={{ animationDelay: delay }} />
            <path d={d} pathLength={100} className={f.beam} stroke="url(#beamGrad)" style={{ animationDelay: delay }} />
          </g>
        );
      })}
      {(Object.keys(NODES) as NodeId[]).map((id) => {
        const nd = NODES[id];
        const on = step.nodes.includes(id);
        const dead = step.dead && id === "agent";
        return (
          <g key={id} transform={`translate(${nd.x - 74} ${nd.y - 26})`} className={[f.node, on ? f.nodeOn : "", dead ? f.nodeDead : ""].join(" ")}>
            <rect width="148" height="52" rx="4" />
            <text x="74" y="22" textAnchor="middle" className={f.nodeLabel}>{dead ? "✗ " : ""}{nd.label}</text>
            <text x="74" y="38" textAnchor="middle" className={f.nodeSub}>{dead ? "offline" : nd.sub}</text>
            {on && id === "agent" && step.n === "02" && <circle cx="140" cy="8" r="4" className={f.think} />}
          </g>
        );
      })}
    </svg>
  );
}

export function FlowStory({ onOpen }: { onOpen: (k: keyof typeof SHOTS) => void }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i)); }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);
  const step = STEPS[active];
  return (
    <div className={f.story}>
      <div className={f.stage}>
        <div className={f.stageHead}><span>FLOW · STEP {step.n}/09</span><span>{step.dead ? "AGENT.OFFLINE" : "AGENT.LIVE"}</span></div>
        <Diagram step={step} />
        <div className={f.progress}><span style={{ width: `${((active + 1) / STEPS.length) * 100}%` }} /></div>
      </div>
      <div className={f.steps}>
        {STEPS.map((st, i) => (
          <div key={st.n} data-i={i} ref={(el) => { refs.current[i] = el; }} className={`${f.step} ${i === active ? f.stepOn : ""}`}>
            <div className={f.stepN}>{st.n}</div>
            <h3>{st.title}</h3>
            <p>{st.body}</p>
            <p className={f.eli}><b>ELI5</b> {st.eli5}</p>
            {st.shot && (
              <button className={f.thumb} onClick={() => onOpen(st.shot!)} aria-label={`Open screenshot: ${SHOTS[st.shot].title}`}>
                <Image src={SHOTS[st.shot].src} alt={SHOTS[st.shot].title} width={1400} height={900} sizes="(max-width: 900px) 100vw, 420px" />
                <span>Real proof · {SHOTS[st.shot].title} ↗</span>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- proof gallery + lightbox ----------------
export function Gallery({ onOpen }: { onOpen: (k: keyof typeof SHOTS) => void }) {
  return (
    <div className={f.gallery}>
      {(Object.keys(SHOTS) as (keyof typeof SHOTS)[]).map((k, i) => (
        <figure key={k} className={f.card} style={{ animationDelay: `${i * 80}ms` }}>
          <button className={f.cardImg} onClick={() => onOpen(k)} aria-label={`Enlarge: ${SHOTS[k].title}`}>
            <Image src={SHOTS[k].src} alt={SHOTS[k].title} width={1400} height={900} sizes="(max-width: 700px) 100vw, 360px" />
          </button>
          <figcaption>
            <b>{SHOTS[k].title}</b>
            <span>{SHOTS[k].caption}</span>
            <a href={SHOTS[k].href} target="_blank" rel="noreferrer">Open live ↗</a>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

export function Lightbox({ shot, onClose }: { shot: keyof typeof SHOTS | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (shot && !d.open) d.showModal();
    if (!shot && d.open) d.close();
  }, [shot]);
  const s = shot ? SHOTS[shot] : null;
  return (
    <dialog ref={ref} className={f.lightbox} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {s && (
        <div className={f.lbInner}>
          <div className={f.lbHead}><b>{s.title}</b><button onClick={onClose} aria-label="Close">Close ✕</button></div>
          <Image src={s.src} alt={s.title} width={1400} height={900} sizes="90vw" />
          <p>{s.caption} <a href={s.href} target="_blank" rel="noreferrer">Open live ↗</a></p>
        </div>
      )}
    </dialog>
  );
}

// ---------------- terminal replays (real output from this build) ----------------
const RUNS: { title: string; lines: string[] }[] = [
  {
    title: "contracts · go/no-go on testnet",
    lines: [
      "$ npx hardhat run scripts/selftest.ts --network testnet",
      "test vault 0x057BE9CF1B82f75412f898dd7f888329b3E62Ce2",
      "vault associated with safe token",
      "ok: owner cannot heartbeat",
      "heartbeat 1, deadline 1796417078n schedule 0x…b30E1D",
      "heartbeat 2 (delete + reschedule), deadline 1796417088n schedule 0x…b30e22",
      "waiting 50s with no heartbeat...",
      "PASS: dead = true, the schedule fired executeWill with no keeper",
    ],
  },
  {
    title: "agent · one live cycle",
    lines: [
      "$ npm run once",
      "LLM failed, falling back to rules: 503 \"high demand\"",
      "rules-v1 -> target 70% safe (now 0%) traded 0x3502446330d5…bf0e",
      "  | rules-v1: volRatio=1.679 mom1h=-0.9483",
      "heartbeat, will fires at 2026-12-04T20:52:46.000Z",
    ],
  },
  {
    title: "ens · per-record permission",
    lines: [
      "$ npm run grant",
      "agent 0x7cEcd996D1513a9F40b618991Bf52b36Da9eCf08 may now write agent.status only",
      "$ npm run status",
      "ok: agent wrote agent.status",
      "ok: agent cannot rewrite agent.model -> The contract function \"setText\" reverted",
    ],
  },
];

function Terminal({ title, lines }: { title: string; lines: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || started.current) return;
      started.current = true;
      let i = 0;
      const t = setInterval(() => { i += 1; setShown(i); if (i >= lines.length) clearInterval(t); }, 420);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [lines.length]);
  return (
    <div ref={ref} className={f.term}>
      <div className={f.termHead}><i /><i /><i /><span>{title}</span></div>
      <pre>
        {lines.slice(0, shown).map((l, i) => (
          <div key={i} className={l.startsWith("$") ? f.cmd : /PASS|ok:|traded|may now/.test(l) ? f.good : /fail|503/i.test(l) ? f.warn : ""}>{l}</div>
        ))}
        {shown < lines.length && <span className={f.cursor}>▋</span>}
      </pre>
    </div>
  );
}

export function Terminals() {
  return <div className={f.terms}>{RUNS.map((r) => <Terminal key={r.title} {...r} />)}</div>;
}
