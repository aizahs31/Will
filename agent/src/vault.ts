import { readFileSync } from "node:fs";
import { ethers } from "ethers";
import { cfg } from "./config.ts";

const abi = JSON.parse(readFileSync(new URL("../WillVault.abi.json", import.meta.url), "utf8"));
export const provider = new ethers.JsonRpcProvider(cfg.rpc, 296);
export const vault = () => new ethers.Contract(cfg.vault(), abi, new ethers.Wallet(cfg.agentKey(), provider));
const router = new ethers.Contract(cfg.router, ["function getAmountsOut(uint256,address[]) view returns (uint256[])"], provider);
const safe = new ethers.Contract(cfg.safe, ["function balanceOf(address) view returns (uint256)"], provider);

export const HBAR = 10n ** 8n; // tinybars per HBAR
export const HBAR_RESERVE = 5n * HBAR; // must match the contract

export const quote = async (amountIn: bigint, hbarToSafe: boolean): Promise<bigint> =>
  (await router.getAmountsOut(amountIn, hbarToSafe ? [cfg.whbar, cfg.safe] : [cfg.safe, cfg.whbar]))[1];

export async function getState() {
  const v = vault();
  const hbar = (await provider.getBalance(cfg.vault())) / 10n ** 10n; // weibar -> tinybar
  const safeBal: bigint = await safe.balanceOf(cfg.vault());
  const oneHbar = await quote(HBAR, true); // safe units per 1 HBAR
  const tradable = hbar > HBAR_RESERVE ? hbar - HBAR_RESERVE : 0n;
  const total = (tradable * oneHbar) / HBAR + safeBal; // in safe units
  const safePct = total === 0n ? 0 : Number((safeBal * 10000n) / total) / 100;
  return {
    hbar, tradable, safeBal, oneHbar, total, safePct,
    maxTradeBps: BigInt(await v.maxTradeBps()),
    dead: (await v.dead()) as boolean,
  };
}
export type State = Awaited<ReturnType<typeof getState>>;
