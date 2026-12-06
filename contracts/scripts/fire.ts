// Demo backup only: call executeWill by hand after the deadline (the point of Will is that you don't need this).
// Run: VAULT_ADDRESS=0x... npx hardhat run scripts/fire.ts --network testnet
import { network } from "hardhat";
import { GAS } from "./constants.ts";
const { ethers } = await network.connect({ network: "testnet" });
const v = await ethers.getContractAt("WillVault", process.env.VAULT_ADDRESS!);
await (await v.executeWill(GAS)).wait();
console.log("dead =", await v.dead());
