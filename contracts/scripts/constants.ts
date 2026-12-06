// Hedera testnet addresses (long-zero EVM form of the Hedera IDs).
export const ROUTER = "0x0000000000000000000000000000000000004b40"; // SaucerSwap V1 RouterV3 0.0.19264
export const WHBAR = "0x0000000000000000000000000000000000003ad2"; // WHBAR token 0.0.15058
// No WHBAR/USDC V1 pool on testnet (scripts/checkPool.ts), so the "safe" asset is SAUCE 0.0.1183558 (6 decimals).
export const SAFE = process.env.SAFE_TOKEN ?? "0x0000000000000000000000000000000000120f46";
export const GAS = { gasLimit: 3_000_000 }; // relay gas estimates are low for system-contract calls
