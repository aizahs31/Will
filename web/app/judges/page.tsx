"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import s from "../demo.module.css";
import { HEDERA_REFS, ENS_REFS, REPO_URL, link, type Ref } from "../refs";

const AsciiEditorialShowcase = dynamic(
  () => import("@/components/ui/ascii-footer"),
  { ssr: false },
);

const ENS_NAME = "will.eth";
const HS = "https://hashscan.io/testnet";

function RefList({ refs }: { refs: Ref[] }) {
  return (
    <div className={s.refs}>
      {refs.map((r, i) => (
        <details key={r.title} className={s.ref}>
          <summary>
            <i>{String(i + 1).padStart(2, "0")}</i>
            <b>{r.title}</b>
            <span>
              {r.path}:{r.line}
            </span>
          </summary>
          <p>{r.why}</p>
          <pre>
            <code>{r.code}</code>
          </pre>
          <a href={link(r.path, r.line)} target="_blank" rel="noreferrer">
            Open on GitHub ↗
          </a>
        </details>
      ))}
    </div>
  );
}

export default function JudgesPage() {
  return (
    <main className={s.page}>
      <nav className={`${s.rule} ${s.navwrap}`}>
        <div className={`${s.rail} ${s.nav}`}>
          <Link href="/">
            <b>WILL</b>
          </Link>
          <span className={s.navlinks}>
            <Link href="/#problem">Problem</Link>
            <Link href="/#idea">Idea</Link>
            <Link href="/#flow">Flow</Link>
            <Link href="/#how">Try</Link>
            <Link href="/#proof">Proof</Link>
            <Link href="/#live">Live</Link>
            <Link href={`/dashboard?name=${ENS_NAME}`}>Dashboard</Link>
          </span>
        </div>
      </nav>

      <section id="judges" className={s.rule}>
        <div className={s.rail}>
          <div className={s.head}>
            <span>07 / For ETHGlobal judges</span>
            <span aria-hidden="true">PRIZES +</span>
          </div>
          <div className={s.body}>
            <p className={s.lead}>
              Partner prizes we&apos;re targeting, what each asks for, and where
              it lives in the code.
            </p>

            <div className={s.track}>
              <div className={s.trackhead}>
                <span>Hedera</span>
                <span>Smartest DeFi Agent</span>
              </div>
              <ul className={s.check}>
                <li>
                  <b>
                    An AI agent decides and executes DeFi actions on Hedera:
                  </b>{" "}
                  swaps on SaucerSwap through the vault, sized from live market
                  volatility.
                </li>
                <li>
                  <b>Guardrails enforced onchain:</b> per-trade cap, slippage
                  limit, daily limit, and the agent can&apos;t withdraw.
                </li>
                <li>
                  <b>HCS audit trail</b>, made safe with commit-reveal so it
                  doesn&apos;t leak trades.
                </li>
                <li>
                  <b>Novel and Hedera-native:</b> the dead-man unwind uses
                  HIP-1215 scheduled contract calls. The network fires it, so no
                  keeper is needed.
                </li>
              </ul>
              <RefList refs={HEDERA_REFS} />
            </div>

            <div className={s.track}>
              <div className={s.trackhead}>
                <span>ENS</span>
                <span>Best Integration of AI Agents with ENSv2</span>
              </div>
              <ul className={s.check}>
                <li>
                  <b>ENS is the agent&apos;s identity and control plane</b>, not
                  decoration: vault, log topic, TTL, beneficiary and brain pin
                  all live in {ENS_NAME}&apos;s records.
                </li>
                <li>
                  <b>ENSv2 Permissioned Resolver, per-record roles:</b> the agent
                  can write <code>agent.status</code> and nothing else.
                </li>
                <li>
                  <b>No hard-coded values:</b> the live page and dashboard
                  resolve everything from the name.
                </li>
                <li>
                  <b>Live demo link:</b> this site.
                </li>
              </ul>
              <RefList refs={ENS_REFS} />
            </div>

            <div className={s.track}>
              <div className={s.trackhead}>
                <span>Honest limits</span>
                <span>Read before judging</span>
              </div>
              <ul className={s.check}>
                <li>
                  Testnet only. The safe asset is SAUCE because SaucerSwap
                  testnet has no HBAR/USDC pool; on mainnet it would be USDC.
                </li>
                <li>
                  Decisions use real market data, but execute against the
                  testnet pool.
                </li>
                <li>
                  Brain Pin checks the model the agent <i>reports</i>. Without a
                  TEE it&apos;s a strong signal, not cryptographic proof.
                </li>
                <li>
                  The slippage check uses the pool&apos;s spot price; production
                  would use a TWAP or oracle.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <AsciiEditorialShowcase
        brandName="WILL"
        tagline="An AI trading agent that dies safely, logs privately, and pins its brain. Built for ETHGlobal Agentic Markets."
        copyrightYear="2026"
        siteLinks={[
          { label: "Home", href: "/" },
          { label: "Dashboard", href: `/dashboard?name=${ENS_NAME}` },
          { label: "How it works", href: "/#how" },
          { label: "For judges", href: "/judges" },
        ]}
        connectLinks={[
          { label: "GitHub", href: REPO_URL, external: true },
          {
            label: "Vault · HashScan",
            href: `${HS}/contract/0x85bAD317aF465a4b3189868472CB0F29a6e2E39A`,
            external: true,
          },
          {
            label: "HCS topic",
            href: `${HS}/topic/0.0.11734590`,
            external: true,
          },
          {
            label: `${ENS_NAME} · ENS`,
            href: `https://sepolia.app.ens.domains/${ENS_NAME}`,
            external: true,
          },
        ]}
        endpointLinks={[
          {
            label: `api/status?name=${ENS_NAME}`,
            href: `/api/status?name=${ENS_NAME}`,
          },
        ]}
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
