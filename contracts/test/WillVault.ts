// Local logic test with mocks (the real Hedera system contracts only exist on testnet; see scripts/selftest.ts).
import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.connect();
const HSS = "0x000000000000000000000000000000000000016b";
const HBAR = 10n ** 8n; // the contract assumes 8-decimal native units, like tinybars
const TTL = 300n;

async function setup() {
  const [owner, agent, stranger] = await ethers.getSigners();
  const hss = await ethers.deployContract("MockHSS");
  await ethers.provider.send("hardhat_setCode", [HSS, await ethers.provider.getCode(await hss.getAddress())]);
  const token = await ethers.deployContract("MockToken");
  const router = await ethers.deployContract("MockRouter", [await token.getAddress(), 200_000n], { value: 1000n * HBAR });
  const vault = await ethers.deployContract(
    "WillVault",
    [agent.address, owner.address, await router.getAddress(), ethers.Wallet.createRandom().address, await token.getAddress(), TTL],
    { value: 100n * HBAR },
  );
  await vault.associate();
  await token.connect(owner).associate();
  return { owner, agent, stranger, token, router, vault, hss: await ethers.getContractAt("MockHSS", HSS) };
}

describe("WillVault", () => {
  it("only the agent can heartbeat and rebalance", async () => {
    const { owner, stranger, vault } = await setup();
    await expect(vault.connect(owner).heartbeat()).to.be.revertedWith("not agent");
    await expect(vault.connect(stranger).rebalance(true, 1n, 0n)).to.be.revertedWith("not agent");
    await expect(vault.connect(stranger).withdraw()).to.be.revertedWith("not owner");
  });

  it("heartbeat schedules at now+ttl and deletes the previous schedule", async () => {
    const { agent, vault, hss } = await setup();
    await vault.connect(agent).heartbeat();
    const first = await vault.schedule();
    expect(await vault.deadline()).to.equal(BigInt(await networkHelpers.time.latest()) + TTL);
    await vault.connect(agent).heartbeat();
    expect(await hss.lastDeleted()).to.equal(first);
    expect(await vault.schedule()).to.not.equal(first);
  });

  it("enforces the per-trade cap and the slippage floor", async () => {
    const { agent, vault } = await setup();
    const cap = (100n * HBAR - 5n * HBAR) * 3000n / 10000n; // 30% of balance above reserve
    await expect(vault.connect(agent).rebalance(true, cap + 1n, 0n)).to.be.revertedWith("over cap");
    const quote = cap * 200_000n / HBAR;
    await expect(vault.connect(agent).rebalance(true, cap, quote * 97n / 100n)).to.be.revertedWith("slippage");
    await expect(vault.connect(agent).rebalance(true, cap, quote * 99n / 100n)).to.emit(vault, "Rebalanced");
  });

  it("swaps safe token back to HBAR", async () => {
    const { agent, vault, token } = await setup();
    await vault.connect(agent).rebalance(true, 10n * HBAR, 0n + 10n * 200_000n * 99n / 100n);
    const safe = await token.balanceOf(await vault.getAddress());
    const amountIn = safe * 3000n / 10000n;
    await expect(vault.connect(agent).rebalance(false, amountIn, amountIn * HBAR / 200_000n * 99n / 100n)).to.emit(
      vault,
      "Rebalanced",
    );
  });

  it("executeWill only after the deadline, unwinds to the beneficiary, then the vault is dead", async () => {
    const { owner, agent, stranger, vault, token } = await setup();
    await expect(vault.connect(stranger).executeWill()).to.be.revertedWith("still alive"); // no heartbeat yet
    await vault.connect(agent).heartbeat();
    await expect(vault.connect(stranger).executeWill()).to.be.revertedWith("still alive");
    await networkHelpers.time.increase(Number(TTL));
    await expect(vault.connect(stranger).executeWill()).to.emit(vault, "WillExecuted");
    expect(await vault.dead()).to.equal(true);
    expect(await token.balanceOf(owner.address)).to.equal((100n * HBAR - 5n * HBAR) * 200_000n / HBAR);
    await expect(vault.connect(agent).heartbeat()).to.be.revertedWith("dead");
    await expect(vault.connect(agent).rebalance(true, 1n, 0n)).to.be.revertedWith("dead");
  });

  it("owner can revive after death", async () => {
    const { owner, agent, vault } = await setup();
    await vault.connect(agent).heartbeat();
    await networkHelpers.time.increase(Number(TTL));
    await vault.executeWill();
    await vault.connect(owner).revive();
    expect(await vault.dead()).to.equal(false);
    await vault.connect(agent).heartbeat();
  });
});
