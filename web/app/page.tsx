"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { keccak256, toUtf8Bytes, hexlify, randomBytes } from "ethers";
import s from "./demo.module.css";
import { FluidAuraStats, type FluidStatItem } from "@/components/ui/fluid-aura-stats";
import { HEDERA_REFS, ENS_REFS, REPO_URL, link, type Ref } from "./refs";
import { FlowStory, Gallery, Lightbox, Terminals, SHOTS } from "./flow";
import { Eli5, HeartbeatTimeline, SealedEnvelopeTimeline, NameTag, Roles, BeforeAfter } from "./infographics";

// Client-only: the footer reads the clock and canvas APIs, which cannot run during prerender.
const AsciiEditorialShowcase = dynamic(() => import("@/components/ui/ascii-footer"), { ssr: false });

const ENS_NAME = "will.eth";
const TTL = 300;
const PIN_MODEL = "gemini-3.8-flash";
const HS = "https://hashscan.io/testnet";

const PROBLEM_STATS: FluidStatItem[] = [
  { id: "restart", value: "$440k", palette: "rose",
    description: "Assumption: the safety rules keep running. Reality: the Lobstar Wilde agent lost track of its balance after a restart and sent ~$440k to a stranger. Its limits lived inside the program that crashed." },
  { id: "leak", value: "1st", suffix: "to know", palette: "amber",
    description: "Assumption: a public log builds trust. Reality: agents post \u201cabout to buy X\u201d before they trade, so whoever reads the log learns the trade first and can act ahead of it." },
  { id: "swap", value: "$500k", palette: "violet",
    description: "Assumption: same name means same agent. Reality: a malicious LLM router silently swapped the model behind a wallet and drained ~$500k (Apr 2026). The name never changed." },
];

// ---------------- layout primitives (CAD rails) ----------------
function Stripe() {
  return <div className={s.rule}><div className={`${s.rail} ${s.stripe}`} aria-hidden="true" /></div>;
}

function Section({ id, n, label, mark, children }: { id?: string; n: string; label: string; mark?: string; children: ReactNode }) {
  return (
    <section id={id} className={`${s.rule} ${s.reveal}`}>
      <div className={s.rail}>
        <div className={s.head}>
          <span>{n} / {label}</span>
          <span aria-hidden="true">{mark ?? `SEC.${n}`} +</span>
        </div>
        <div className={s.body}>{children}</div>
      </div>
    </section>
  );
}

// ---------------- simulation ----------------
type Node = "market" | "brain" | "hcs" | "vault" | "ens" | "heir";
type Step = { node: Node; title: string; text: string };
const STEPS: Step[] = [
  { node: "market", title: "Read the market", text: "The agent pulls real HBAR/USD prices and measures how jumpy the market is right now compared with the last 24 hours." },
  { node: "brain", title: "Decide", text: "An LLM (Gemini) gets those numbers and answers in strict JSON: what % of the money should sit in the safe asset, how confident it is, and why." },
  { node: "hcs", title: "Commit: publish a sealed envelope", text: "Before trading, the agent publishes only a hash of the decision to Hedera Consensus Service. It proves the decision existed at this time, without telling anyone what it is." },
  { node: "vault", title: "Trade inside the vault", text: "The agent asks the vault contract to swap. The contract, not the AI, enforces the limits: at most 30% per trade, 2% slippage, 48 trades a day. The agent can never withdraw." },
  { node: "hcs", title: "Reveal: open the envelope", text: "After the trade settles, the agent publishes the full decision plus the secret salt. Anyone can re-hash it and check that it matches the commit." },
  { node: "vault", title: "Heartbeat: 'I'm still alive'", text: "The agent tells the vault it's alive. The vault cancels its old will and asks the Hedera network to run executeWill() 5 minutes from now. The countdown resets." },
];
const DECISIONS = [
  { t: 30, r: "volRatio 0.74, mom1h +0.6%: calm and rising, lower the safe share" },
  { t: 70, r: "volRatio 1.68, mom1h -0.95%: volatility spiking, move to safety" },
  { t: 50, r: "volRatio 1.02, mom1h +0.1%: no clear signal, hold the middle" },
];
type SimEntry = { seq: number; target: number; reason: string; model: string; commit: string; salt: string; payload: string; revealed: boolean };
type Phase = "alive" | "dying" | "fired" | "paid";

function Simulation() {
  const [step, setStep] = useState(-1);
  const [auto, setAuto] = useState(false);
  const [phase, setPhase] = useState<Phase>("alive");
  const [count, setCount] = useState(TTL);
  const [swapped, setSwapped] = useState(false);
  const [safePct, setSafePct] = useState(0);
  const [heirGot, setHeirGot] = useState(false);
  const [log, setLog] = useState<SimEntry[]>([]);
  const [round, setRound] = useState(0);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const advance = () => {
    if (phase !== "alive") return;
    const next = (step + 1) % STEPS.length;
    const d = DECISIONS[round % DECISIONS.length];
    if (next === 2) {
      const model = swapped ? "unknown-router-model" : PIN_MODEL;
      const salt = hexlify(randomBytes(16));
      const payload = JSON.stringify({ t: d.t, r: d.r });
      setLog((l) => [{ seq: Date.now(), target: d.t, reason: d.r, model, commit: keccak256(toUtf8Bytes(payload + salt)), salt, payload, revealed: false }, ...l].slice(0, 4));
    }
    if (next === 3) setSafePct(d.t);
    if (next === 4) setLog((l) => l.map((e, i) => (i === 0 ? { ...e, revealed: true } : e)));
    if (next === 5) { setCount(TTL); setRound((r) => r + 1); }
    setStep(next);
  };
  const advanceRef = useRef(advance);
  useEffect(() => { advanceRef.current = advance; });

  // alive: the clock ticks slowly between heartbeats; autoplay walks through the loop
  useEffect(() => {
    if (phase !== "alive") return;
    const tick = setInterval(() => setCount((c) => Math.max(c - 1, 1)), 1000);
    const play = auto ? setInterval(() => advanceRef.current(), 2200) : undefined;
    return () => { clearInterval(tick); if (play) clearInterval(play); };
  }, [phase, auto]);

  // dying: no more heartbeats, so the countdown runs out (sped up 30x for the demo)
  useEffect(() => {
    if (phase !== "dying") return;
    const t = setInterval(() => {
      setCount((c) => {
        if (c <= 10) {
          clearInterval(t);
          setPhase("fired");
          setTimeout(() => { setSafePct(100); setPhase("paid"); setHeirGot(true); }, 2200);
          return 0;
        }
        return c - 10;
      });
    }, 333);
    return () => clearInterval(t);
  }, [phase]);

  const kill = () => { setAuto(false); setPhase("dying"); };
  const reset = () => {
    setPhase("alive"); setCount(TTL); setStep(-1); setSafePct(0); setHeirGot(false); setLog([]); setRound(0); setSwapped(false); setChecked({});
  };

  const cur: Node | null = phase === "fired" ? "vault" : phase === "paid" ? "heir" : step >= 0 ? STEPS[step].node : null;
  const pinBad = log.some((e) => e.revealed && e.model !== PIN_MODEL);
  const mm = `${Math.floor(count / 60)}:${String(count % 60).padStart(2, "0")}`;
  const nodeCls = (n: Node) => [s.node, cur === n ? s.active : "", phase !== "alive" && (n === "brain" || n === "market") ? s.off : ""].join(" ");
  const status = phase === "alive" ? (auto ? "SIM.AUTO" : "SIM.STEP") : phase === "dying" ? "SIM.NO_HEARTBEAT" : "SIM.WILL_EXECUTED";

  return (
    <div className={s.sim}>
      <div className={s.controls}>
        <button onClick={advance} disabled={phase !== "alive"}>{step < 0 ? "Start" : "Next step"}</button>
        <button onClick={() => setAuto((a) => !a)} disabled={phase !== "alive"}>{auto ? "Pause" : "Auto-play"}</button>
        <button className={s.danger} onClick={kill} disabled={phase !== "alive"}>Kill the agent</button>
        <button onClick={() => setSwapped((x) => !x)} disabled={phase !== "alive"}>{swapped ? "Restore brain" : "Swap the brain"}</button>
        <button onClick={reset}>Reset</button>
        <span className={s.status}>{status}</span>
      </div>

      <div className={s.diagram}>
        <div className={nodeCls("market")}><i>01</i><b>Market data</b><span>real HBAR/USD</span></div>
        <div className={nodeCls("brain")}><i>02</i><b>Agent + LLM</b><span>{phase === "alive" ? (swapped ? "brain swapped" : PIN_MODEL) : "offline"}</span></div>
        <div className={nodeCls("hcs")}><i>03</i><b>HCS log</b><span>commit / reveal</span></div>
        <div className={nodeCls("vault")}>
          <i>04</i><b>WillVault</b>
          <span>{safePct}% safe · {100 - safePct}% HBAR</span>
          <span className={phase === "alive" ? "" : s.bad}>{phase === "paid" ? "will executed" : phase === "fired" ? "network fired executeWill()" : `will fires in ${mm}`}</span>
        </div>
        <div className={nodeCls("ens")}><i>05</i><b>{ENS_NAME}</b><span>pin: {PIN_MODEL}</span></div>
        <div className={nodeCls("heir")}><i>06</i><b>Beneficiary</b><span>{heirGot ? "received all as safe token" : "waiting"}</span></div>
      </div>

      <div className={s.narration} aria-live="polite">
        {phase === "alive" && step < 0 && <p>Press <b>Start</b> (or Auto-play) to watch one decision loop. Then try <b>Kill the agent</b> or <b>Swap the brain</b>.</p>}
        {phase === "alive" && step >= 0 && <p><span className={s.k}>Step {step + 1}/6</span> <b>{STEPS[step].title}.</b> {STEPS[step].text}</p>}
        {phase === "dying" && <p><span className={s.k}>No heartbeat</span> <b>The agent crashed.</b> Nobody needs to notice: the schedule already sits on the Hedera network, and the countdown keeps running (shown 30× faster).</p>}
        {phase === "fired" && <p><span className={s.k}>Deadline</span> The Hedera network itself calls <code>executeWill()</code>. There&apos;s no server and no keeper bot; the schedule was created by the vault&apos;s last heartbeat (HIP-1215).</p>}
        {phase === "paid" && <p><span className={s.k}>Unwound</span> The vault swapped its HBAR into the safe asset and sent everything to the beneficiary. The vault is now locked; only the owner can revive it.</p>}
        {pinBad && <p className={s.alert}>Brain pin mismatch. The last reveal came from <code>unknown-router-model</code>, but {ENS_NAME} pins <code>{PIN_MODEL}</code>. Anyone watching sees it instantly, and the agent can&apos;t edit the pin to hide it.</p>}
      </div>

      {log.length > 0 && (
        <div className={s.simlog}>
          <div className={s.loghead}><span>HCS topic: what the public sees</span><span>{log.length} msg</span></div>
          {log.map((e) => (
            <div key={e.seq} className={s.entry}>
              <div><span className={s.tag}>commit</span> <code>{e.commit.slice(0, 22)}…</code> <span className={s.muted}>just a hash; reveals nothing</span></div>
              {e.revealed ? (
                <div>
                  <span className={s.tag}>reveal</span> target <b>{e.target}% safe</b>: {e.reason} · model <code className={e.model === PIN_MODEL ? "" : s.bad}>{e.model}</code>
                  <button className={s.mini} onClick={() => setChecked((c) => ({ ...c, [e.seq]: keccak256(toUtf8Bytes(e.payload + e.salt)) === e.commit }))}>re-hash &amp; verify</button>
                  {e.seq in checked && <span className={checked[e.seq] ? s.ok : s.bad}>{checked[e.seq] ? " ✓ matches the commit" : " ✗ mismatch"}</span>}
                </div>
              ) : (
                <div className={s.muted}>reveal pending: the trade hasn&apos;t settled yet, so nobody can front-run it</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------- live panel ----------------
type Live = { error?: string; now: number; rec: Record<string, string | null>;
  vault: { address: string; dead: boolean; deadline: number; lastHeartbeat: number; hbar: number; safe: number };
  log: { seq: number; txHash: string | null; model: string; verified: boolean; pinOk: boolean; decision: { t: number; r: string; cur: number } }[] };

function LivePanel() {
  const [d, setD] = useState<Live | null>(null);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(0);
  useEffect(() => {
    const load = () => fetch(`/api/status?name=${ENS_NAME}`, { cache: "no-store" }).then((r) => r.json())
      .then((j) => (j.error ? setErr(j.error) : (setD(j), setErr("")))).catch((e) => setErr(String(e)));
    load();
    const a = setInterval(load, 8000);
    const b = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);

  if (!d) return <p className={s.muted}>{err ? `Couldn't load live data: ${err}` : `Resolving ${ENS_NAME} on Sepolia…`}</p>;
  const left = d.vault.deadline - (now || d.now);
  const state = d.vault.dead ? "dead" : d.vault.deadline === 0 ? "idle" : left > 0 ? "alive" : "firing";
  return (
    <div>
      <div className={s.cells}>
        <div className={s.cell}>
          <div className={s.k}>Will status</div>
          <div className={s.big}>{state === "dead" ? "Executed" : state === "idle" ? "Armed on first heartbeat" : state === "firing" ? "Firing…" : `${left}s`}</div>
          <p className={s.muted}>
            {state === "alive" && "The agent is running. If it stops, the network unwinds the vault when this reaches zero."}
            {state === "idle" && "The vault is deployed and funded, and waiting for the agent's first heartbeat to arm the will."}
            {state === "dead" && "The agent stopped heartbeating and the will fired: funds went to the beneficiary."}
            {state === "firing" && "Deadline passed: the scheduled executeWill() is running."}
          </p>
        </div>
        <div className={s.cell}>
          <div className={s.k}>Vault · Hedera testnet</div>
          <div className={s.big}>{d.vault.hbar.toFixed(2)} HBAR</div>
          <p className={s.muted}>{d.vault.safe.toFixed(2)} safe token · <a href={`${HS}/contract/${d.vault.address}`} target="_blank" rel="noreferrer">HashScan ↗</a></p>
        </div>
        <div className={s.cell}>
          <div className={s.k}>Pinned brain · {ENS_NAME}</div>
          <div className={s.mono}>{d.rec["agent.model"]}</div>
          <p className={s.muted}>prompt {d.rec["agent.prompt-hash"]?.slice(0, 12)}…<br />agent.status: {d.rec["agent.status"] ?? "—"}</p>
        </div>
      </div>
      <div className={s.loghead}><span>Latest decisions · HCS <a href={`${HS}/topic/${d.rec["hcs.topic"]}`} target="_blank" rel="noreferrer">{d.rec["hcs.topic"]} ↗</a></span><span>{d.log.length} total</span></div>
      {d.log.length === 0 ? <p className={s.muted}>No decisions logged yet.</p> : (
        <ul className={s.livelog}>
          {d.log.slice(0, 5).map((l) => (
            <li key={l.seq}>
              <span className={s.muted}>{new Date(l.seq).toLocaleString()}</span> target <b>{l.decision.t}% safe</b> (was {l.decision.cur}%): {l.decision.r}
              <span className={l.verified ? s.ok : s.bad}> · commit-reveal {l.verified ? "✓" : "✗"}</span>
              <span className={l.pinOk ? s.ok : s.bad}> · pin {l.pinOk ? "✓" : "✗"} {l.model}</span>
              {l.txHash && <> · trade <code>{l.txHash.slice(0, 10)}…</code></>}
            </li>
          ))}
        </ul>
      )}
      <p className={s.muted}>Everything above came from one input, the name <b>{ENS_NAME}</b>. The vault, topic and pin are all read from its records. <Link href={`/dashboard?name=${ENS_NAME}`}>Open the full dashboard →</Link></p>
    </div>
  );
}

// ---------------- code refs ----------------
function RefList({ refs }: { refs: Ref[] }) {
  return (
    <div className={s.refs}>
      {refs.map((r, i) => (
        <details key={r.title} className={s.ref}>
          <summary><i>{String(i + 1).padStart(2, "0")}</i><b>{r.title}</b><span>{r.path}:{r.line}</span></summary>
          <p>{r.why}</p>
          <pre><code>{r.code}</code></pre>
          <a href={link(r.path, r.line)} target="_blank" rel="noreferrer">Open on GitHub ↗</a>
        </details>
      ))}
    </div>
  );
}

const PROBLEM_CYCLE_MS = 5000;

// ---------------- page ----------------
export default function Demo() {
  const [shot, setShot] = useState<keyof typeof SHOTS | null>(null);
  const problemRef = useRef<HTMLElement | null>(null);
  const [problemInView, setProblemInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [problemActive, setProblemActive] = useState(0);
  const problemVisible = problemInView && tabVisible;
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add(s.in)), { threshold: 0.08 });
    document.querySelectorAll(`.${s.reveal}`).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = problemRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => setProblemInView(entry.isIntersecting),
      { threshold: 0.75 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  useEffect(() => {
    if (!problemVisible) return;
    const id = window.setTimeout(() => {
      setProblemActive((i) => (i + 1) % PROBLEM_STATS.length);
    }, PROBLEM_CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [problemVisible, problemActive]);

  return (
    <main className={s.page}>
      <nav className={`${s.rule} ${s.navwrap}`}>
        <div className={`${s.rail} ${s.nav}`}>
          <b>WILL</b>
          <span className={s.navlinks}><a href="#problem">Problem</a><a href="#idea">Idea</a><a href="#flow">Flow</a><a href="#how">Try</a><a href="#proof">Proof</a><a href="#live">Live</a><a href="#judges">Judges</a></span>
        </div>
      </nav>

      <header className={s.rule}>
        <div className={`${s.rail} ${s.hero}`}>
          <span className={s.mark} style={{ left: 12 }} aria-hidden="true">+ 00.HDR</span>
          <span className={s.mark} style={{ right: 12 }} aria-hidden="true">{ENS_NAME.toUpperCase()} +</span>
          <p className={s.kicker}>ETHGlobal Agentic Markets · Hedera × ENS</p>
          <h1 className={s.outline}>WILL</h1>
          <p className={s.lead}>An AI trading agent that <b>dies safely</b>, <b>logs privately</b>, and <b>pins its brain</b>.</p>
          <Eli5>A robot trades your money. If the robot ever goes quiet, the blockchain hands your money back by itself. Nobody has to notice, and no server has to be up.</Eli5>
          <BeforeAfter />
          <p className={s.muted} style={{ marginTop: 16 }}>A 3-minute scroll. No crypto background needed.</p>
        </div>
      </header>
      <Stripe />

      <Section id="problem" n="01" label="The problem">
        <p className={s.lead}>People are handing AI agents real money to trade with. Builders quietly assume three things that turn out to be false. Hover a card.</p>
        <FluidAuraStats
          ref={problemRef}
          className={s.stats}
          items={PROBLEM_STATS}
          defaultActiveIndex={problemVisible ? problemActive : -1}
        />
        <Eli5>You gave a robot your piggy bank. Three things can go wrong: it falls asleep with its hand on the money, it shouts its next move so others can cut in line, or someone secretly swaps its brain while it keeps the same name.</Eli5>
      </Section>
      <Stripe />

      <Section id="idea" n="02" label="The idea">
        <p className={s.lead}>Give the agent a <b>will</b>, like a person&apos;s.</p>
        <div className={s.cells}>
          <div className={s.cell}>
            <div className={s.k}>01 · Last Will</div>
            <p>The agent must check in every minute. If it ever stops, the blockchain itself, not a server we run, moves the money to safety and hands it back to the owner.</p>
            <HeartbeatTimeline />
            <Eli5>Like the pedal a train driver must keep pressing. Let go, and the train brakes on its own.</Eli5>
          </div>
          <div className={s.cell}>
            <div className={s.k}>02 · Sealed decisions</div>
            <p>Every decision is published as a sealed envelope first (a hash) and opened only after the trade is done. It&apos;s fully auditable, and nobody can trade ahead of it.</p>
            <SealedEnvelopeTimeline />
            <Eli5>Write your guess on paper, fold it, and hand it in. Open it only after the game ends, so nobody can copy you, but everyone can check you didn&apos;t change it.</Eli5>
          </div>
          <div className={s.cell}>
            <div className={s.k}>03 · Brain Pin</div>
            <p>The agent&apos;s public name, <b>{ENS_NAME}</b>, records which AI model and instructions it runs. The agent can&apos;t edit those records, so any brain swap shows instantly.</p>
            <NameTag name={ENS_NAME} model={PIN_MODEL} promptHash="0x830e14…4167" vault="0x85bA…E39A" />
            <Eli5>A name tag the agent wears, but only its parent can write on it. The agent may only update one line: &ldquo;I&apos;m alive.&rdquo;</Eli5>
          </div>
        </div>
        <div className={s.k} style={{ marginTop: 24 }}>Who can do what</div>
        <Roles />
        <dl className={s.gloss}>
          <div><dt>Hedera</dt><dd>a fast, cheap public blockchain</dd></div>
          <div><dt>HCS</dt><dd>Hedera&apos;s public, timestamped message log</dd></div>
          <div><dt>ENS</dt><dd>readable names for blockchain addresses, like {ENS_NAME}</dd></div>
          <div><dt>Vault</dt><dd>the smart contract that holds the money</dd></div>
        </dl>
      </Section>
      <Stripe />

      <Section id="flow" n="03" label="The flow, step by step" mark="SCROLL">
        <p className={s.lead}>Scroll. The diagram follows along, and each step links to a screenshot of it really happening on testnet.</p>
        <FlowStory onOpen={setShot} />
      </Section>
      <Stripe />

      <Section id="how" n="04" label="Try it yourself" mark="SIM.LIVE">
        <p className={s.lead}>A simulation of the real system. Step through one decision, then break things.</p>
        <Eli5>Press Start to watch the robot think, seal its choice, trade, open the envelope and say &ldquo;I&apos;m alive.&rdquo; Then press Kill and watch the blockchain take over.</Eli5>
        <Simulation />
      </Section>
      <Stripe />

      <Section id="proof" n="05" label="Proof: it really ran" mark="TESTNET">
        <p className={s.lead}>Not a mockup. These are real terminal runs from building this, and screenshots of the resulting transactions on HashScan and records on the ENS app. Click any screenshot to enlarge it.</p>
        <Eli5>Like the receipts after shopping: each picture is the official record that something really happened.</Eli5>
        <Terminals />
        <Gallery onOpen={setShot} />
      </Section>
      <Stripe />

      <Section id="live" n="06" label="Live on testnet" mark="HEDERA.296">
        <p className={s.lead}>This isn&apos;t a mock. The panel below reads the real vault on Hedera testnet and the real decision log, starting only from the name {ENS_NAME}.</p>
        <Eli5>This is the real piggy bank right now. We typed one name, and the page found everything else by itself.</Eli5>
        <LivePanel />
      </Section>
      <Stripe />

      <Section id="judges" n="07" label="For ETHGlobal judges" mark="PRIZES">
        <p className={s.lead}>Partner prizes we&apos;re targeting, what each asks for, and where it lives in the code.</p>

        <div className={s.track}>
          <div className={s.trackhead}><span>Hedera</span><span>Smartest DeFi Agent</span></div>
          <ul className={s.check}>
            <li><b>An AI agent decides and executes DeFi actions on Hedera:</b> swaps on SaucerSwap through the vault, sized from live market volatility.</li>
            <li><b>Guardrails enforced onchain:</b> per-trade cap, slippage limit, daily limit, and the agent can&apos;t withdraw.</li>
            <li><b>HCS audit trail</b>, made safe with commit-reveal so it doesn&apos;t leak trades.</li>
            <li><b>Novel and Hedera-native:</b> the dead-man unwind uses HIP-1215 scheduled contract calls. The network fires it, so no keeper is needed.</li>
          </ul>
          <RefList refs={HEDERA_REFS} />
        </div>

        <div className={s.track}>
          <div className={s.trackhead}><span>ENS</span><span>Best Integration of AI Agents with ENSv2</span></div>
          <ul className={s.check}>
            <li><b>ENS is the agent&apos;s identity and control plane</b>, not decoration: vault, log topic, TTL, beneficiary and brain pin all live in {ENS_NAME}&apos;s records.</li>
            <li><b>ENSv2 Permissioned Resolver, per-record roles:</b> the agent can write <code>agent.status</code> and nothing else.</li>
            <li><b>No hard-coded values:</b> the live page and dashboard resolve everything from the name.</li>
            <li><b>Live demo link:</b> this site.</li>
          </ul>
          <RefList refs={ENS_REFS} />
        </div>

        <div className={s.track}>
          <div className={s.trackhead}><span>Honest limits</span><span>Read before judging</span></div>
          <ul className={s.check}>
            <li>Testnet only. The safe asset is SAUCE because SaucerSwap testnet has no HBAR/USDC pool; on mainnet it would be USDC.</li>
            <li>Decisions use real market data, but execute against the testnet pool.</li>
            <li>Brain Pin checks the model the agent <i>reports</i>. Without a TEE it&apos;s a strong signal, not cryptographic proof.</li>
            <li>The slippage check uses the pool&apos;s spot price; production would use a TWAP or oracle.</li>
          </ul>
        </div>
      </Section>

      <Lightbox shot={shot} onClose={() => setShot(null)} />

      <AsciiEditorialShowcase
        brandName="WILL"
        tagline="An AI trading agent that dies safely, logs privately, and pins its brain. Built for ETHGlobal Agentic Markets."
        copyrightYear="2026"
        siteLinks={[
          { label: "Home", href: "/" },
          { label: "Dashboard", href: `/dashboard?name=${ENS_NAME}` },
          { label: "How it works", href: "#how" },
          { label: "For judges", href: "#judges" },
        ]}
        connectLinks={[
          { label: "GitHub", href: REPO_URL, external: true },
          { label: "Vault · HashScan", href: `${HS}/contract/0x85bAD317aF465a4b3189868472CB0F29a6e2E39A`, external: true },
          { label: "HCS topic", href: `${HS}/topic/0.0.11734590`, external: true },
          { label: `${ENS_NAME} · ENS`, href: `https://sepolia.app.ens.domains/${ENS_NAME}`, external: true },
        ]}
        endpointLinks={[{ label: `api/status?name=${ENS_NAME}`, href: `/api/status?name=${ENS_NAME}` }]}
        systemMeta={[
          { label: "Chain", value: "Hedera testnet · 296" },
          { label: "Scheduler", value: "HIP-1215 scheduleCall" },
          { label: "Log", value: "HCS commit-reveal" },
          { label: "Identity", value: "ENSv2 · Sepolia" },
        ]}
      />
    </main>
  );
}
