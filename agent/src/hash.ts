// Prints the values to pin on ENS. Run: npm run hash
import { PROMPT_HASH } from "./brain.ts";
import { cfg } from "./config.ts";
console.log(`agent.prompt-hash=${PROMPT_HASH}`);
console.log(`agent.model=${cfg.geminiModel}`);
