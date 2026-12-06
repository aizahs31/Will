// Run: VAULT_ADDRESS=0x... npx hardhat run scripts/status.ts --network testnet
import { network } from "hardhat";
const { ethers } = await network.connect({ network: "testnet" });
const v = await ethers.getContractAt("WillVault", process.env.VAULT_ADDRESS!);
const now = Math.floor(Date.now() / 1000);
const deadline = Number(await v.deadline());
console.log({
  dead: await v.dead(),
  deadline,
  secondsLeft: deadline - now,
  schedule: await v.schedule(),
  hbar: ethers.formatEther(await ethers.provider.getBalance(await v.getAddress())),
  agent: await v.agent(),
  beneficiary: await v.beneficiary(),
});
