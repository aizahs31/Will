import { readFileSync } from "node:fs";
import { keccak256, toUtf8Bytes } from "ethers";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { cfg } from "./config.ts";
import type { Market } from "./market.ts";

export const SYSTEM_PROMPT = readFileSync(new URL("../prompts/system.md", import.meta.url), "utf8");
export const PROMPT_HASH = keccak256(toUtf8Bytes(SYSTEM_PROMPT)); // pinned on ENS as agent.prompt-hash

const Decision = z.object({
  targetSafePct: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
});
export type Decision = z.infer<typeof Decision>;
const SCHEMA = {
  type: "object",
  properties: { targetSafePct: { type: "number" }, confidence: { type: "number" }, reason: { type: "string" } },
  required: ["targetSafePct", "confidence", "reason"],
};

export function rules(m: Market, curPct: number): Decision {
  let t = curPct;
  if (m.volRatio > 1.3) t = 70;
  else if (m.volRatio < 0.8 && m.mom1h > 0) t = 20;
  return { targetSafePct: t, confidence: 0.5, reason: `rules-v1: volRatio=${m.volRatio} mom1h=${m.mom1h}` };
}

export async function decide(market: Market, curPct: number): Promise<{ d: Decision; model: string }> {
  const user = JSON.stringify({ market, portfolio: { safePct: curPct } });
  try {
    if (cfg.llm === "gemini") {
      const ai = new GoogleGenAI({ apiKey: cfg.geminiKey });
      const call = () => ai.models.generateContent({
        model: cfg.geminiModel,
        contents: user,
        config: { systemInstruction: SYSTEM_PROMPT, temperature: 0, responseMimeType: "application/json", responseJsonSchema: SCHEMA },
      });
      // one retry: free-tier models often return 503 "high demand"
      const res = await call().catch(async () => (await new Promise((r) => setTimeout(r, 3000)), call()));
      return { d: Decision.parse(JSON.parse(res.text ?? "")), model: cfg.geminiModel };
    }
    if (cfg.llm === "ollama") {
      const r = await fetch("http://localhost:11434/api/chat", {
        method: "POST",
        body: JSON.stringify({
          model: cfg.ollamaModel, stream: false, format: SCHEMA, options: { temperature: 0 },
          messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: user }],
        }),
      });
      return { d: Decision.parse(JSON.parse((await r.json()).message.content)), model: `ollama:${cfg.ollamaModel}` };
    }
  } catch (err) {
    console.warn("LLM failed, falling back to rules:", (err as Error).message.slice(0, 200));
  }
  return { d: rules(market, curPct), model: "rules-v1" };
}
