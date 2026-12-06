// The beneficiary (owner) must be associated with the safe token or the will can't pay it.
// Run: npx hardhat run scripts/associateOwner.ts --network testnet
import { network } from "hardhat";
import { SAFE } from "./constants.ts";

const { ethers } = await network.connect({ network: "testnet" });
const [owner] = await ethers.getSigners();
const t = new ethers.Contract(SAFE, ["function associate() returns (uint256)"], owner);
try {
  await (await t.associate({ gasLimit: 1_000_000 })).wait();
  console.log("owner associated with", SAFE);
} catch (e) {
  console.log("associate reverted (fine if already associated):", (e as Error).message.split("\n")[0]);
}
