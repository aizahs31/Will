# Accounts and deployed addresses

These are public addresses, so this file is safe to commit. **Private keys live only in `will/.env`, which is never committed.**
Everything here is a test account. Never send real funds to these accounts and never reuse their keys on mainnet.

## Who is who

| Role | Hedera ID | EVM address | Key in `.env` | What it can do |
|---|---|---|---|---|
| **Owner** (you, created in portal.hedera.com) | `0.0.11725184` | `0x8a3561d2196D8191860e95c67E6e56b566e3D115` | `OWNER_PRIVATE_KEY` | Funds the vault. It is also the **beneficiary** (the will pays it). It alone can `withdraw`, `revive`, `setLimits` and `setAgent`, and it owns the ENS name and records. |
| **Agent** (the bot, created by `npm run agent-account`) | `0.0.11734551` | `0x7cEcd996D1513a9F40b618991Bf52b36Da9eCf08` | `AGENT_PRIVATE_KEY` | Can only `rebalance` (within the caps) and `heartbeat`. It posts to the HCS topic, and on ENS it may write only `agent.status`. It can **never withdraw**. |

A `0.0.x` ID and its `0x…` address are the same account. The first is the native Hedera ID; the second is what EVM tools and MetaMask use.
The same keys give the same `0x` addresses on Sepolia (for ENS).

## Deployed (Hedera testnet)

| Thing | ID / address | Link |
|---|---|---|
| WillVault (current, set in ENS `will.vault`) | `0x85bAD317aF465a4b3189868472CB0F29a6e2E39A` | https://hashscan.io/testnet/contract/0x85bAD317aF465a4b3189868472CB0F29a6e2E39A |
| WillVault #1 (will already executed on Dec 4) | `0.0.11734583` / `0x0ba070c1127194f1a3763a9dfd7762e6b971252b` | https://hashscan.io/testnet/contract/0x0ba070c1127194f1a3763a9dfd7762e6b971252b |
| HCS decision topic | `0.0.11734590` | https://hashscan.io/testnet/topic/0.0.11734590 |
| Self-test vault (go/no-go, already executed) | `0x057BE9CF1B82f75412f898dd7f888329b3E62Ce2` | https://hashscan.io/testnet/contract/0x057BE9CF1B82f75412f898dd7f888329b3E62Ce2 |
| Safe token: SAUCE | `0.0.1183558` / `0x0000000000000000000000000000000000120f46` | https://hashscan.io/testnet/token/0.0.1183558 |
| SaucerSwap V1 router | `0.0.19264` / `0x0000000000000000000000000000000000004b40` | — |

## How to look at the wallets

- **Browser, no wallet needed:**
  - Owner: https://hashscan.io/testnet/account/0.0.11725184
  - Agent: https://hashscan.io/testnet/account/0.0.11734551
- **Terminal:** `cd contracts && npx hardhat run scripts/whoami.ts --network testnet` prints both addresses and balances.
- **MetaMask:** add the network (RPC `https://testnet.hashio.io/api`, chain ID `296`, symbol `HBAR`, explorer `https://hashscan.io/testnet`), then use **Import account** with the key from `.env`. HashPack also works.

## ENS (Sepolia)

| Thing | Value |
|---|---|
| Name | **`will.eth`** (registered in the Sepolia ENS app with the owner account) |
| Resolver (Permissioned Resolver) | `0x28886b5859ff9AB9cb65a5C0A0303C063d7a0D96` |
| Owner | `0x8a3561d2196D8191860e95c67E6e56b566e3D115` |
| Agent (may write `agent.status` only) | `0x7cEcd996D1513a9F40b618991Bf52b36Da9eCf08` |
| ENS app | https://sepolia.app.ens.domains/will.eth |

## Test USDC on Sepolia (pays for the ENS name; it is fake money)

ENSv2 on Sepolia charges the name fee in stablecoins. The test USDC contracts listed in the ENS docs have a public `mint(address to, uint256 amount)` with no access control, so anyone can mint for free.

**How it was added:** `cd ens && ENS_NAME=will.eth TOKEN=<token> AMOUNT=500 node src/mint.ts`. The owner signs a `mint(owner, 500 * 10^6)` call and pays only Sepolia gas (from a faucet). It was run once for each token below.

| Token | Address | Decimals | Note |
|---|---|---|---|
| MockUSDC (ENS deployments page) | `0x240b0316df57887dbbe58b586508b19e633a14aa` | 6 | Minted 500; the ENS app also accepts this one |
| Test USDC (ENS readiness page) | `0x16f95d91dba7da3aca778ec053df0ff6c6a8aa8e` | 6 | Minted 500 |

Need more? Run `cd ens && TOKEN=0x240b0316df57887dbbe58b586508b19e633a14aa AMOUNT=500 npm run mint`.

**To see it in MetaMask:**
1. Select the owner account and the **Sepolia** network.
2. Open the **Tokens** tab and click **Import tokens** (on some versions: ⋮ menu → Import tokens → **Custom token**).
3. Paste the token address from the table above. Symbol `USDC` and decimals `6` fill in automatically.
4. Click **Next**, then **Import**. Repeat for the second token if you want to see it.

You can also view it at https://sepolia.etherscan.io/address/0x8a3561d2196D8191860e95c67E6e56b566e3D115#tokentxns.
