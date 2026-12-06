// Deploy the real vault. Run: TTL=300 FUND_HBAR=50 npx hardhat run scripts/deploy.ts --network testnet
import hre, { network } from "hardhat";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { ROUTER, WHBAR, SAFE, GAS } from "./constants.ts";

const { ethers } = await network.connect({ network: "testnet" });
const [owner, agent] = await ethers.getSigners();
const ttl = Number(process.env.TTL ?? 300);

const v = await ethers.deployContract("WillVault", [agent.address, owner.address, ROUTER, WHBAR, SAFE, ttl], {
  value: ethers.parseEther(process.env.FUND_HBAR ?? "50"),
});
await v.waitForDeployment();
await (await v.associate(GAS)).wait();
const addr = await v.getAddress();

mkdirSync("../agent", { recursive: true });
writeFileSync("../agent/WillVault.abi.json", JSON.stringify((await hre.artifacts.readArtifact("WillVault")).abi, null, 2));
const envPath = new URL("../../.env", import.meta.url);
const env = readFileSync(envPath, "utf8");
writeFileSync(envPath, /^VAULT_ADDRESS=.*$/m.test(env) ? env.replace(/^VAULT_ADDRESS=.*$/m, `VAULT_ADDRESS=${addr}`) : `${env.trimEnd()}\nVAULT_ADDRESS=${addr}\n`);
console.log(`VAULT_ADDRESS=${addr} (written to will/.env)`);
console.log(`https://hashscan.io/testnet/contract/${addr}`);
console.log("ABI written to agent/WillVault.abi.json");
