// Go/no-go on testnet: does a HIP-1215 scheduled call fire executeWill with no keeper?
// Run: npx hardhat run scripts/selftest.ts --network testnet
import { network } from "hardhat";
import { ROUTER, WHBAR, SAFE, GAS } from "./constants.ts";

const { ethers } = await network.connect({ network: "testnet" });
const [owner, agent] = await ethers.getSigners();

const v = await ethers.deployContract("WillVault", [agent.address, owner.address, ROUTER, WHBAR, SAFE, 20], {
  value: ethers.parseEther("10"), // 10 HBAR (JSON-RPC values are weibars)
});
await v.waitForDeployment();
const addr = await v.getAddress();
console.log("test vault", addr, `https://hashscan.io/testnet/contract/${addr}`);

await (await v.associate(GAS)).wait();
console.log("vault associated with safe token");

try {
  await (await v.connect(owner).heartbeat(GAS)).wait();
  console.log("FAIL: owner heartbeat was allowed");
} catch {
  console.log("ok: owner cannot heartbeat");
}

await (await v.connect(agent).heartbeat(GAS)).wait();
console.log("heartbeat 1, deadline", await v.deadline(), "schedule", await v.schedule());
await (await v.connect(agent).heartbeat(GAS)).wait();
console.log("heartbeat 2 (delete + reschedule), deadline", await v.deadline(), "schedule", await v.schedule());

console.log("waiting 50s with no heartbeat...");
await new Promise((r) => setTimeout(r, 50_000));
const dead = await v.dead();
console.log(dead ? "PASS: dead = true, the schedule fired executeWill with no keeper" : "FAIL: dead = false");
