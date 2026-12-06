// Code references shown on /demo. If you move code, update the line numbers here.
export const REPO_URL = "https://github.com/aizahs31/Wall";
export const BRANCH = "main";
export const link = (path: string, line?: number) => `${REPO_URL}/blob/${BRANCH}/${path}${line ? `#L${line}` : ""}`;

export type Ref = { title: string; why: string; path: string; line: number; code: string };

export const HEDERA_REFS: Ref[] = [
  {
    title: "HIP-1215 scheduled call: the Last Will",
    why: "Each heartbeat deletes the previous schedule and asks the Hedera network itself to call executeWill() at now + ttl. If heartbeats stop, the network fires it. No keeper or server.",
    path: "contracts/contracts/WillVault.sol",
    line: 138,
    code: `if (schedule != address(0)) deleteSchedule(schedule);
uint256 target = block.timestamp + ttl;
for (uint256 i; i < 10 && !hasScheduleCapacity(target, SCHEDULE_GAS); i++) target++;
(int64 rc, address s) = scheduleCall(address(this), target, SCHEDULE_GAS, 0,
    abi.encodeWithSelector(this.executeWill.selector));`,
  },
  {
    title: "executeWill(): onchain unwind to the beneficiary",
    why: "Runs after the deadline: swaps HBAR to the safe token on SaucerSwap (best effort, try/catch) and pays the beneficiary.",
    path: "contracts/contracts/WillVault.sol",
    line: 156,
    code: `function executeWill() external alive {
    require(deadline != 0 && block.timestamp + GRACE >= deadline, "still alive");
    dead = true;
    try router.swapExactETHForTokens{value: amountIn}(minOut, path, address(this), ...) { swapped = true; } catch {}
    IERC20(safeToken).transfer(beneficiary, safeBal);`,
  },
  {
    title: "Guardrails enforced by the contract, not the prompt",
    why: "Only the agent key can trade. Each trade is capped at 30% of the input side, slippage at 2%, and 48 trades a day. The agent can never withdraw.",
    path: "contracts/contracts/WillVault.sol",
    line: 101,
    code: `function rebalance(bool hbarToSafe, uint256 amountIn, uint256 minOut) external onlyAgent alive {
    require(++tradesToday <= maxTradesPerDay, "daily limit");
    require(amountIn > 0 && amountIn <= cap, "over cap");
    require(minOut >= quote * (BPS - maxSlippageBps) / BPS, "slippage");`,
  },
  {
    title: "HCS commit-reveal decision log",
    why: "Only a hash goes to Hedera Consensus Service before the trade. The full decision, salt, model and prompt hash are revealed after settlement, so the trail is verifiable without leaking the trade.",
    path: "agent/src/main.ts",
    line: 37,
    code: `await post({ v: 1, type: "commit", seq, hash: keccak256(toUtf8Bytes(decision + salt)) });
const tx = await vault().rebalance(trade.hbarToSafe, trade.amountIn, trade.minOut, GAS);
await post({ v: 1, type: "reveal", seq, decision, salt, txHash, model, promptHash: PROMPT_HASH });`,
  },
  {
    title: "AI decision from live market data",
    why: "Real HBAR/USD volatility and momentum go into Gemini with a JSON schema. The rules fallback keeps the agent alive if the LLM is down.",
    path: "agent/src/brain.ts",
    line: 30,
    code: `const call = () => ai.models.generateContent({
  model: cfg.geminiModel, contents: user,
  config: { systemInstruction: SYSTEM_PROMPT, temperature: 0,
            responseMimeType: "application/json", responseJsonSchema: SCHEMA } });`,
  },
  {
    title: "HTS token association (HIP-719)",
    why: "The vault associates itself with the HTS safe token so it can hold the token and receive swaps.",
    path: "contracts/contracts/WillVault.sol",
    line: 97,
    code: `function associate() external onlyOwner {
    require(IHRC719(safeToken).associate() == uint256(int256(HederaResponseCodes.SUCCESS)));
}`,
  },
];

export const ENS_REFS: Ref[] = [
  {
    title: "ENSv2 per-record permission: the agent may write only agent.status",
    why: "The owner grants the agent ROLE_SET_TEXT for one key on the Permissioned Resolver. The agent cannot touch its own model pin, prompt hash or vault pointer.",
    path: "ens/src/grantAgent.ts",
    line: 6,
    code: `const setter = encodeFunctionData({ abi: RESOLVER_ABI, functionName: "setText",
  args: ["0x", "agent.status", ""] });
await owner().writeContract({ address: await resolverAddr(), abi: RESOLVER_ABI,
  functionName: "grantSetterRoles", args: [setter, agentAddress] });`,
  },
  {
    title: "Brain Pin + agent identity as text records",
    why: "will.eth holds the vault address, HCS topic, TTL, beneficiary, model and prompt hash, written by the owner in one multicall.",
    path: "ens/src/records.ts",
    line: 10,
    code: `const calls = Object.entries(values).map(([k, v]) =>
  encodeFunctionData({ abi: RESOLVER_ABI, functionName: "setText", args: [dnsName, k, v] }));
await owner().writeContract({ address: await resolverAddr(), abi: RESOLVER_ABI,
  functionName: "multicall", args: [calls] });`,
  },
  {
    title: "No hard-coded values: everything resolves from the name",
    why: "The live page takes ?name=, resolves every record with viem, then reads the vault and the HCS log from what ENS says.",
    path: "web/app/api/status/route.ts",
    line: 24,
    code: `const rec = Object.fromEntries(await Promise.all(
  KEYS.map(async (key) => [key, await ens.getEnsText({ name, key })])));
const v = new ethers.Contract(rec["will.vault"], VAULT_ABI, hedera);`,
  },
  {
    title: "Pin check on every decision",
    why: "Each reveal must match its commit hash, and its model and prompt hash must match the ENS pin. Any mismatch raises a red banner.",
    path: "web/app/api/status/route.ts",
    line: 45,
    code: `verified: !!c && ethers.keccak256(ethers.toUtf8Bytes(r.decision + r.salt)) === c.hash,
pinOk: r.promptHash === rec["agent.prompt-hash"] && allowedModels.includes(r.model),`,
  },
  {
    title: "Proof the agent can't rewrite its pin",
    why: "The agent writes agent.status successfully; its attempt to set agent.model reverts (EACUnauthorizedAccountRoles).",
    path: "ens/src/agentStatus.ts",
    line: 11,
    code: `await pub.simulateContract({ account: agent, address, abi: RESOLVER_ABI,
  functionName: "setText", args: [dnsName, "agent.model", "evil-model"] }); // reverts`,
  },
];
