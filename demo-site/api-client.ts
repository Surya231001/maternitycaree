/** Browser side of the demo build: the same calls as src/lib/care-space.functions.ts, answered by worker.ts. */
import type { Understood } from "@/domain/assistant";
import type { CareSpace, CareWrite, Impact } from "@/domain/care-foundation";

async function call<T>(name: string, data: unknown): Promise<T> {
  const response = await fetch(`/api/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data ?? {}),
  });
  const body = (await response.json()) as { result?: T; error?: string };
  if (!response.ok || body.error) throw new Error(body.error ?? "Please try again.");
  return body.result as T;
}
export const accessCareSpace = (input: { data: { action: string; profile?: string } }) =>
  call<CareSpace>("access", input.data);
export const changeCareSpace = (input: { data: CareWrite }) =>
  call<CareSpace>("change", input.data);
export const askAssistant = (input: { data: { question: string } }) =>
  call<Understood | null>("ask", input.data);
export const readMyWords = (input: { data: { words: string; newborn?: boolean } }) =>
  call<string[]>("feel", input.data);
export const getImpact = () => call<Impact>("impact", {});
