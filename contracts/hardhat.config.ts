import type { HardhatUserConfig } from "hardhat/config";
import { configVariable } from "hardhat/config";
import hardhatToolboxMochaEthersPlugin from "@nomicfoundation/hardhat-toolbox-mocha-ethers";

// Secrets: will/.env (shared with agent/ and ens/), or env vars, or `npx hardhat keystore set <NAME>`.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // no .env: rely on env vars / keystore
}

const config: HardhatUserConfig = {
  plugins: [hardhatToolboxMochaEthersPlugin],
  solidity: {
    profiles: {
      // Hedera EVM: target cancun, not the 0.8.31 default (osaka)
      default: { version: "0.8.31", settings: { evmVersion: "cancun" } },
      production: { version: "0.8.31", settings: { evmVersion: "cancun", optimizer: { enabled: true, runs: 200 } } },
    },
  },
  networks: {
    testnet: {
      type: "http",
      chainId: 296,
      url: configVariable("HEDERA_RPC_URL"),
      accounts: [configVariable("OWNER_PRIVATE_KEY"), configVariable("AGENT_PRIVATE_KEY")],
    },
  },
};

export default config;
