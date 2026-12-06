// ELI5 infographics for the home page. Pure SVG/CSS, theme-aware via currentColor and CSS vars.
import type { ReactNode } from "react";
import g from "./infographics.module.css";

export function Eli5({ children }: { children: ReactNode }) {
  return (
    <p className={g.eli5}>
      <span className={g.eli5tag}>ELI5</span>
      {children}
    </p>
  );
}

function Lock() {
  return (
    <svg className={g.icon} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

function Pencil() {
  return (
    <svg className={g.icon} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 13l1-3.5L11 2.5l2.5 2.5L6.5 12 3 13z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

/** Heartbeat ECG on top, countdown sawtooth below. Heartbeats reset the timer; when they stop, the timer hits zero and the will fires. */
export function HeartbeatTimeline() {
  const beats = [40, 105, 170];
  const ecg =
    "M0 54 " +
    beats.map((x) => `L${x - 8} 54 L${x - 4} 46 L${x} 22 L${x + 4} 70 L${x + 8} 54`).join(" ") +
    " L190 54";
  // countdown: full at each beat, linear decay, then decays to 0 at fireX after the last beat
  const top = 144, bottom = 186, fireX = 290;
  const saw = `M0 ${top + 14} L${beats[0]} ${top + 22} L${beats[0]} ${top} L${beats[1]} ${top + 10} L${beats[1]} ${top} L${beats[2]} ${top + 10} L${beats[2]} ${top} L${fireX} ${bottom}`;
  return (
    <figure className={g.fig}>
      <svg viewBox="0 0 360 226" className={g.svg} role="img" aria-label="Heartbeats keep resetting the countdown; when they stop, the countdown reaches zero and the will fires.">
        <text x="0" y="10" className={g.axis}>AGENT HEARTBEAT</text>
        <path d={ecg} pathLength={100} className={g.ecg} />
        <line x1="190" y1="54" x2={fireX} y2="54" className={g.flat} />
        <text x="240" y="44" textAnchor="middle" className={g.badText}>crash · no pulse</text>
        {beats.map((x) => (
          <text key={x} x={x} y="92" textAnchor="middle" className={g.axis}>♥ reset</text>
        ))}
        <text x="0" y={top - 12} className={g.axis}>TIME LEFT</text>
        <line x1="0" y1={bottom} x2="360" y2={bottom} className={g.base} />
        <path d={saw} className={g.saw} />
        <g transform={`translate(${fireX - 11} ${bottom - 21}) scale(0.0215)`} fill="#ffffff">
          <path d="M193 796c0 17.7 14.3 32 32 32h574c17.7 0 32-14.3 32-32V563c0-176.2-142.8-319-319-319S193 386.8 193 563v233zm23.9-485.5l39.6-39.6c3.1-3.1 3.1-8.2 0-11.3l-67.9-67.9a8.03 8.03 0 0 0-11.3 0l-39.6 39.6a8.03 8.03 0 0 0 0 11.3l67.9 67.9c3.1 3.1 8.1 3.1 11.3 0zm669.6-79.2l-39.6-39.6a8.03 8.03 0 0 0-11.3 0l-67.9 67.9a8.03 8.03 0 0 0 0 11.3l39.6 39.6c3.1 3.1 8.2 3.1 11.3 0l67.9-67.9c3.1-3.2 3.1-8.2 0-11.3zM832 892H192c-17.7 0-32 14.3-32 32v24c0 4.4 3.6 8 8 8h688c4.4 0 8-3.6 8-8v-24c0-17.7-14.3-32-32-32zM484 180h56c4.4 0 8-3.6 8-8V76c0-4.4-3.6-8-8-8h-56c-4.4 0-8 3.6-8 8v96c0 4.4 3.6 8 8 8z" />
        </g>
        <text x={fireX} y="214" textAnchor="middle" className={g.axisStrong}>network fires executeWill()</text>
      </svg>
    </figure>
  );
}

/** Commit → trade → reveal timeline, with what the public can see at each moment. */
export function SealedEnvelopeTimeline() {
  const cols = [
    { x: 55, title: "1 · COMMIT", see: "0x9f3a…c21 (hash)", seal: true },
    { x: 180, title: "2 · TRADE", see: "still just the hash", seal: true },
    { x: 305, title: "3 · REVEAL", see: "“buy 30% safe” ✓", seal: false },
  ];
  return (
    <figure className={g.fig}>
      <svg viewBox="0 0 360 150" className={g.svg} role="img" aria-label="The decision is sealed as a hash before the trade and opened only after it settles.">
        <line x1="40" y1="52" x2="320" y2="52" className={g.base} />
        <circle r="5" cx="40" cy="52" className={g.runner} />
        {cols.map((c, i) => (
          <g key={c.title}>
            <text x={c.x} y="10" textAnchor="middle" className={g.axis}>{c.title}</text>
            {i === 1 ? (
              <g transform={`translate(${c.x - 17.6} 34) scale(2.2)`}>
                <rect x="-2" y="-2" width="20" height="20" rx="2" fill="var(--bg)" />
                <path fill="currentColor" d="M16 5v2h-13v2l-3-3 3-3v2z" />
                <path fill="currentColor" d="M0 12v-2h13v-2l3 3-3 3v-2z" />
              </g>
            ) : c.seal ? (
              <g transform={`translate(${c.x - 17.6} 34) scale(2.2)`}>
                <rect x="-2" y="-2" width="20" height="20" rx="2" fill="var(--bg)" />
                <path fill="currentColor" d="M0 3h16v2.4l-8 4-8-4z" />
                <path fill="currentColor" d="M0 14l5.5-4.8 2.5 1.4 2.5-1.4 5.5 4.8z" />
                <path fill="currentColor" d="M4.6 8.8l-4.6-2.3v6.5z" />
                <path fill="currentColor" d="M11.4 8.8l4.6-2.3v6.5z" />
              </g>
            ) : (
              <g transform={`translate(${c.x - 17.6} 34) scale(2.2)`}>
                <rect x="-2" y="-2" width="20" height="20" rx="2" fill="var(--bg)" />
                <path fill="currentColor" d="M14 3.7v3.7l2-1v-1.4z" />
                <path fill="currentColor" d="M2 3.8l-2 1.2v1.5l2 1z" />
                <path fill="currentColor" d="M11.2 2l-3.2-2-3.2 2z" />
                <path fill="currentColor" d="M13 3h-10v4.9l3.4 1.7 1.6-1.2 1.6 1.2 3.4-1.7z" />
                <path fill="currentColor" d="M16 7.6l-5.5 2.7 5.5 4.4z" />
                <path fill="currentColor" d="M8 9.6l-8 6.4h16z" />
                <path fill="currentColor" d="M5.5 10.3l-5.5-2.7v7.1z" />
              </g>
            )}
            <text x={c.x} y="92" textAnchor="middle" className={g.axis}>PUBLIC SEES</text>
            <text x={c.x} y="108" textAnchor="middle" className={i === 2 ? g.okText : g.mutedText}>{c.see}</text>
          </g>
        ))}
        <text x="180" y="140" textAnchor="middle" className={g.axisStrong}>nobody can trade ahead of a sealed decision</text>
      </svg>
    </figure>
  );
}

/** The ENS name as a name tag: owner-locked rows vs the one row the agent may write. */
export function NameTag({ name, model, promptHash, vault }: { name: string; model: string; promptHash: string; vault: string }) {
  const rows = [
    { k: "agent.model", v: model, agent: false },
    { k: "agent.prompt-hash", v: promptHash, agent: false },
    { k: "will.vault", v: vault, agent: false },
    { k: "agent.status", v: "alive ✓", agent: true },
  ];
  return (
    <figure className={g.tag}>
      <div className={g.tagHead}>
        <span>HELLO, MY NAME IS</span>
        <b>{name}</b>
      </div>
      {rows.map((r) => (
        <div key={r.k} className={g.tagRow}>
          <span className={g.tagKey}>{r.k}</span>
          <span className={g.tagVal}>{r.v}</span>
          <span className={r.agent ? g.who : g.whoLocked}>{r.agent ? <><Pencil /> agent</> : <><Lock /> owner</>}</span>
        </div>
      ))}
      <div className={g.stamp}>agent tries to edit agent.model → <b>reverted</b></div>
    </figure>
  );
}

/** Who can do what. */
export function Roles() {
  const roles = [
    { who: "Owner", sub: "you", can: ["fund the vault", "set the pin on ENS", "withdraw or revive"], cannot: [] as string[] },
    { who: "Agent", sub: "the AI bot", can: ["trade within caps", "send heartbeats", "write agent.status"], cannot: ["withdraw money", "raise its own limits", "edit its own pin"] },
    { who: "Hedera network", sub: "no server", can: ["run executeWill() at the deadline", "keep the decision log in order"], cannot: ["be switched off by the agent"] },
  ];
  return (
    <div className={g.roles}>
      {roles.map((r) => (
        <div key={r.who} className={g.role}>
          <div className={g.roleHead}><b>{r.who}</b><span>{r.sub}</span></div>
          <ul>
            {r.can.map((c) => <li key={c} className={g.can}>{c}</li>)}
            {r.cannot.map((c) => <li key={c} className={g.cannot}>{c}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** One-line summary strip: problem → fix, three times. */
export function BeforeAfter() {
  const rows = [
    { before: "Agent crashes → guardrails gone", after: "Chain unwinds by itself" },
    { before: "Log says what it will buy → front-run", after: "Log a hash first, reveal later" },
    { before: "Model swapped → nobody knows", after: "Name pins the brain; mismatch flagged" },
  ];
  return (
    <div className={g.ba}>
      <div className={g.baHead}><span>WITHOUT WILL</span><span /><span>WITH WILL</span></div>
      {rows.map((r) => (
        <div key={r.before} className={g.baRow}>
          <span className={g.baBefore}>{r.before}</span>
          <span className={g.baArrow} aria-hidden="true">→</span>
          <span className={g.baAfter}>{r.after}</span>
        </div>
      ))}
    </div>
  );
}
