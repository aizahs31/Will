# Will

A Hedera DeFi agent that **dies safely, logs privately, and pins its brain**.

1. **Last Will:** each agent heartbeat re-schedules an onchain `executeWill()` with Hedera HIP-1215 `scheduleCall`. If the agent crashes or is hijacked, the heartbeats stop, the schedule fires, and the vault unwinds to the beneficiary. No keeper and no server are involved.
2. **Commit-reveal decision log:** every decision is posted to HCS as a hash *before* the trade and revealed *after* it. The audit trail stays verifiable without telling everyone the trade in advance.
3. **Brain Pin:** the agent's ENS name (ENSv2, Sepolia) pins its model and prompt hash. The agent key cannot rewrite those records (it can write only `agent.status`), and the live page flags any decision whose model or prompt doesn't match.

## Layout

| Folder | What |
|---|---|
| `contracts/` | `WillVault.sol` (Hardhat 3), local tests with mocks, testnet scripts |
| `agent/` | Node 24 agent: market data, LLM decision, commit/trade/reveal, heartbeat |
| `ens/` | viem scripts: mint test USDC, set records, per-record permission for the agent |
| `web/` | Next.js live page: resolves everything from the ENS name |

## Setup

All secrets live in one file, `will/.env`. Copy `.env.example` to `.env` and fill it in. Never commit `.env`.

```bash
cd contracts && npm install && npx hardhat test mocha        # local logic tests
npx hardhat run scripts/whoami.ts --network testnet         # keys load, accounts funded
npx hardhat run scripts/selftest.ts --network testnet       # go/no-go: schedule fires executeWill
npx hardhat run scripts/associateOwner.ts --network testnet # beneficiary can receive the safe token
TTL=300 FUND_HBAR=50 npx hardhat run scripts/deploy.ts --network testnet

cd ../agent && npm install && npm test
npm run topic       # creates the HCS topic; put HCS_TOPIC_ID in .env
npm run once        # one decision + heartbeat
npm start           # run continuously

cd ../ens && npm install
npm run mint && npm run records && npm run grant && npm run status && npm run read

cd ../web && npm install && npm run dev   # http://localhost:3000/?name=<your-name>.eth
```

## How the agent decides

1. **Market data (`agent/src/market.ts`):** Fetches live HBAR/USD market data (CoinGecko, with Binance fallback) and computes short-term volatility ratio (`volRatio`) and 1-hour momentum (`mom1h`).
2. **Prompt & schema (`agent/src/brain.ts`, `agent/prompts/system.md`):** Sends `{ market, portfolio: { safePct } }` to Gemini (`temperature: 0`, `responseMimeType: "application/json"`) with a strict Zod schema requiring `targetSafePct` (`0–100`), `confidence` (`0–1`), and `reason`. The `keccak256` of `prompts/system.md` is pinned on ENS as `agent.prompt-hash`.
3. **Fallback (`rules-v1`):** If the LLM call fails after one retry (e.g. rate limit / 503), it falls back to deterministic rules: move to `70%` safe when `volRatio > 1.3`, `20%` safe when `volRatio < 0.8 && mom1h > 0`, otherwise hold.
4. **Onchain caps (`contracts/contracts/WillVault.sol`):** Regardless of what the model returns, `WillVault` enforces a `30%` max trade size per rebalance, `2%` max slippage, and `48` trades/day, and the agent can never withdraw.

## Notes

- Testnet only. The "safe" asset is SAUCE, because SaucerSwap V1 on testnet has no HBAR/USDC pool (`node contracts/scripts/checkPool.ts`). On mainnet it would be USDC.
- Decisions use real HBAR/USD data (CoinGecko, with a Binance fallback). Execution happens on the testnet pool.
- AI attribution: built with help from Claude Code (Anthropic) for code generation and research.
