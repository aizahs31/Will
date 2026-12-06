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
    "M0 46 " +
    beats.map((x) => `L${x - 8} 46 L${x - 4} 38 L${x} 14 L${x + 4} 62 L${x + 8} 46`).join(" ") +
    " L360 46";
  // countdown: full at each beat, linear decay, then decays to 0 at x=300 after the last beat
  const top = 84, bottom = 118;
  const saw = `M0 ${top + 14} L${beats[0]} ${top + 22} L${beats[0]} ${top} L${beats[1]} ${top + 10} L${beats[1]} ${top} L${beats[2]} ${top + 10} L${beats[2]} ${top} L300 ${bottom}`;
  return (
    <figure className={g.fig}>
      <svg viewBox="0 0 360 150" className={g.svg} role="img" aria-label="Heartbeats keep resetting the countdown; when they stop, the countdown reaches zero and the will fires.">
        <text x="0" y="8" className={g.axis}>AGENT HEARTBEAT</text>
        <path d={ecg} className={g.ecg} />
        <line x1="190" y1="46" x2="300" y2="46" className={g.flat} />
        <text x="232" y="38" className={g.badText}>crash · no pulse</text>
        {beats.map((x) => (
          <text key={x} x={x} y="76" textAnchor="middle" className={g.axis}>♥ reset</text>
        ))}
        <text x="0" y={top - 2} className={g.axis}>TIME LEFT</text>
        <line x1="0" y1={bottom} x2="360" y2={bottom} className={g.base} />
        <path d={saw} className={g.saw} />
        <circle cx="300" cy={bottom} r="9" className={g.fire} />
        <text x="300" y={bottom + 4} textAnchor="middle" className={g.fireText}>⚡</text>
        <text x="300" y="144" textAnchor="middle" className={g.axisStrong}>network fires executeWill()</text>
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
              <g transform={`translate(${c.x - 18} 34)`} className={g.stroke}>
                <path d="M2 10h28l-6-6M34 26H6l6 6" fill="none" />
              </g>
            ) : (
              <g transform={`translate(${c.x - 20} 36)`} className={g.stroke}>
                <rect x="0" y="0" width="40" height="28" rx="2" fill="var(--bg)" />
                {c.seal ? <path d="M0 0l20 16L40 0" fill="none" /> : <path d="M0 0l20-14L40 0" fill="none" />}
                {c.seal && <circle cx="20" cy="16" r="4" className={g.sealDot} />}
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
