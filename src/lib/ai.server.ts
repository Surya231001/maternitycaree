import { createOpenAI } from "@ai-sdk/openai";

const DEFAULT_MODELS = { guide: "gpt-6-luna", chat: "gpt-6-astra" } as const;
const MODEL_SETTINGS = { guide: "OPENAI_GUIDE_MODEL", chat: "OPENAI_CHAT_MODEL" } as const;

/** The model for a feature, or null when no AI key is configured. */
export function aiModel(feature: keyof typeof DEFAULT_MODELS) {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) return null;
  const name = process.env[MODEL_SETTINGS[feature]] || DEFAULT_MODELS[feature];
  return createOpenAI({ apiKey }).responses(name);
}
