// Read-only: does SaucerSwap V1 testnet have a WHBAR pool for USDC or SAUCE? Run: node scripts/checkPool.ts
import { ethers } from "ethers";

const provider = new ethers.JsonRpcProvider("https://testnet.hashio.io/api", 296);
const FACTORY = "0x00000000000000000000000000000000000026e7"; // 0.0.9959
const ROUTER = "0x0000000000000000000000000000000000004b40"; // 0.0.19264
const WHBAR = "0x0000000000000000000000000000000000003ad2"; // 0.0.15058
const tokens: Record<string, string> = {
  USDC: "0x0000000000000000000000000000000000068cda", // 0.0.429274
  SAUCE: "0x0000000000000000000000000000000000120f46", // 0.0.1183558
};
const factory = new ethers.Contract(FACTORY, ["function getPair(address,address) view returns (address)"], provider);
const router = new ethers.Contract(ROUTER, ["function getAmountsOut(uint256,address[]) view returns (uint256[])"], provider);
const pairAbi = ["function getReserves() view returns (uint112,uint112,uint32)", "function token0() view returns (address)"];

for (const [name, t] of Object.entries(tokens)) {
  const pair: string = await factory.getPair(WHBAR, t);
  console.log(`${name}: pair ${pair}`);
  if (pair === ethers.ZeroAddress) continue;
  const p = new ethers.Contract(pair, pairAbi, provider);
  const [r0, r1] = await p.getReserves();
  const whbarIs0 = (await p.token0()).toLowerCase() === WHBAR.toLowerCase();
  const [hbarRes, tokRes] = whbarIs0 ? [r0, r1] : [r1, r0];
  console.log(`  reserves: ${Number(hbarRes) / 1e8} HBAR / ${Number(tokRes) / 1e6} ${name}`);
  const out = await router.getAmountsOut(10n ** 8n, [WHBAR, t]);
  console.log(`  1 HBAR -> ${Number(out[1]) / 1e6} ${name}`);
}
