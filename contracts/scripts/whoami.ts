// Check keys load and accounts are funded. Run: npx hardhat run scripts/whoami.ts --network testnet
import { network } from "hardhat";
const { ethers } = await network.connect({ network: "testnet" });
const [owner, agent] = await ethers.getSigners();
for (const [role, s] of [["owner", owner], ["agent", agent]] as const) {
  console.log(role, s.address, ethers.formatEther(await ethers.provider.getBalance(s.address)), "HBAR");
}
