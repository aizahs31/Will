// Mint free test USDC for ENS registration on Sepolia. Run: npm run mint
// MockUSDC from docs.ens.domains/learn/deployments (Sepolia ENSv2). Pass TOKEN=0x... to use another test token.
import { parseAbi, type Hex } from "viem";
import { pub, owner } from "./common.ts";

const token = (process.env.TOKEN ?? "0x240b0316df57887dbbe58b586508b19e633a14aa") as Hex;
const w = owner();
const hash = await w.writeContract({ address: token, abi: parseAbi(["function mint(address to, uint256 amount)"]),
  functionName: "mint", args: [w.account.address, BigInt(process.env.AMOUNT ?? "500") * 1_000_000n] });
await pub.waitForTransactionReceipt({ hash });
console.log(`minted ${process.env.AMOUNT ?? "500"} test USDC (${token}) to ${w.account.address}`);
