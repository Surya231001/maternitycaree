import { streamText } from "ai";
import { closestArticle, guideCheck, parseGuideReply, type GuideReply } from "@/domain/care-guide";
import { aiModel } from "./ai.server";
import { openSpace } from "./care-space.server";

const SYSTEM = `You are Priya, an AI guide inside a maternity care app. You are not a clinician.
Answer ONLY from the articles provided. Pick the one article that answers the question.
Reply with JSON only: {"article_id":"<id>","answer":"<one or two short plain sentences using only that article>"}.
If no article answers the question, or it asks for a diagnosis, a medicine, a dose, or to read a report or result, reply {"article_id":null,"answer":""}.
Never decide how urgent something is and never add facts that are not in the article.`;

/** One question to Priya. Fixed safety rules and refusals run first; the AI is called at most once. */
export async function askGuide(question: string): Promise<GuideReply> {
  const { space } = await openSpace("read");
  if (space.role !== "patient") throw new Error("Not available for this role");
  const fixed = guideCheck(question, space.symptoms);
  if (fixed) return fixed;
  if (space.articles.length === 0) return { kind: "none" };
  const fallback = (): GuideReply => {
    const article = closestArticle(question, space.articles);
    return article ? { kind: "match", article } : { kind: "none" };
  };
  const model = aiModel("guide");
  if (!model) return fallback();
  try {
    const result = streamText({
      model,
      system: SYSTEM,
      prompt: `Articles:\n${space.articles.map((a) => `[${a.id}] ${a.title}: ${a.body}`).join("\n")}\n\nQuestion: ${question}`,
      maxRetries: 0,
      providerOptions: { openai: { reasoningEffort: "low", store: false } },
      onError: ({ error }) => console.error("care-guide error", error),
    });
    const text = await result.text;
    if (!text.trim()) return fallback();
    return parseGuideReply(text, space.articles);
  } catch (error) {
    console.error("care-guide unavailable", error);
    return fallback();
  }
}
