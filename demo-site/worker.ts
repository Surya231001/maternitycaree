/** Server side of the public demo: keeps each visitor's key in an HttpOnly cookie and talks to Supabase. */
import { danger, instructions, readTopic, type Understood } from "@/domain/assistant";
import {
  careSpaceSchema,
  careWriteSchema,
  impactSchema,
  type CareSpace,
} from "@/domain/care-foundation";
import { choicesFor, feelingInstructions, readFeelings } from "@/domain/feelings";
import { istDate, visitDateProblem } from "@/domain/care-view";

declare const __SUPABASE_URL__: string;
declare const __SUPABASE_KEY__: string;
/** The project address and its publishable key. Both are public by design; access is decided in the database. */
const API = { url: __SUPABASE_URL__, key: __SUPABASE_KEY__ };

type Env = {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  /** Cloudflare Workers AI, inside the free daily allowance. The demo works without it. */
  AI?: { run: (model: string, input: unknown) => Promise<{ response?: unknown }> };
};
const TOKEN = /^[a-f0-9]{64}$/;
const COOKIE = "care_visitor";
const MAX_BODY = 8_000;
class Shown extends Error {}

async function rpc(name: string, args: unknown): Promise<unknown> {
  const response = await fetch(`${API.url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: API.key, "content-type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`${name} ${response.status}`);
  return response.json();
}
const newToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

const MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
/** AI picks a topic from a fixed list. It gets her sentence only: no name, no record. It never writes an answer. */
async function topic(
  question: string,
  space: CareSpace,
  ai: Env["AI"],
): Promise<Understood | null> {
  // Danger is checked again here, so words like bleeding are never left to AI.
  if (!ai || danger(question, space.symptoms)) return null;
  try {
    const out = await Promise.race([
      ai.run(MODEL, {
        max_tokens: 12,
        temperature: 0,
        messages: [
          { role: "system", content: instructions(space.articles) },
          { role: "user", content: question },
        ],
      }),
      new Promise<never>((_, no) => setTimeout(() => no(new Error("slow")), 5_000)),
    ]);
    return readTopic(String(out.response ?? ""), space.articles);
  } catch {
    return null;
  }
}

/** AI turns her words into ticks from the hospital's list. She sees them, and can change them, before anything is sent. */
async function feelings(
  words: string,
  newborn: boolean,
  space: CareSpace,
  ai: Env["AI"],
): Promise<string[]> {
  if (!ai) return [];
  const pregnant = space.pregnancies.some(
    (p) => p["patient_id"] === space.activeId && p["status"] === "active",
  );
  const choices = choicesFor(space.symptoms, newborn ? "newborn" : "me", pregnant);
  try {
    const out = await Promise.race([
      ai.run(MODEL, {
        max_tokens: 60,
        temperature: 0,
        messages: [
          { role: "system", content: feelingInstructions(choices) },
          { role: "user", content: words },
        ],
      }),
      new Promise<never>((_, no) => setTimeout(() => no(new Error("slow")), 5_000)),
    ]);
    return readFeelings(String(out.response ?? ""), choices);
  } catch {
    return [];
  }
}

async function handle(
  name: string,
  data: Record<string, unknown>,
  cookie: string | null,
  ai: Env["AI"],
) {
  const token = cookie ?? newToken();
  const read = () => rpc("cc_ops", { p_token: token, p_action: "read" });
  const open = async () => {
    try {
      return careSpaceSchema.parse(await read());
    } catch {
      await rpc("cc_demo", { p_token: token, p_action: "create" });
      return careSpaceSchema.parse(await read());
    }
  };
  if (name === "change") {
    if (!cookie) throw new Shown("Your care space has expired. Reload the page.");
    const { action, ...payload } = careWriteSchema.parse(data);
    if (action === "request_visit" && "date" in payload) {
      const problem = visitDateProblem(String(payload.date), istDate(new Date()));
      if (problem) throw new Shown(problem);
    }
    const saved = await rpc("cc_ops", { p_token: token, p_action: action, p_payload: payload });
    return { token, result: careSpaceSchema.parse(saved) };
  }
  const space = await open();
  if (name === "access") {
    const action = data["action"];
    const profile = data["profile"];
    if (action === "story") {
      await rpc("cc_story", { p_token: token });
      return { token, result: careSpaceSchema.parse(await read()) };
    }
    if (action !== "switch" && action !== "reset") return { token, result: space };
    if (action === "switch" && (typeof profile !== "string" || profile.length > 40))
      throw new Shown("Choose a person.");
    await rpc("cc_demo", {
      p_token: token,
      p_action: action,
      p_profile: action === "switch" ? profile : null,
    });
    return { token, result: careSpaceSchema.parse(await read()) };
  }
  if (name === "ask") {
    const question = String(data["question"] ?? "")
      .trim()
      .slice(0, 300);
    if (!question || space.role !== "patient") throw new Shown("Write your question first.");
    return { token, result: await topic(question, space, ai) };
  }
  if (name === "feel") {
    const words = String(data["words"] ?? "")
      .trim()
      .slice(0, 300);
    if (!words || space.role !== "patient") throw new Shown("Write how you feel first.");
    return { token, result: await feelings(words, data["newborn"] === true, space, ai) };
  }
  if (name === "impact")
    return { token, result: impactSchema.parse(await rpc("cc_results", { p_token: token })) };
  throw new Shown("Not available.");
}

const SECURITY = {
  "content-security-policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "strict-transport-security": "max-age=31536000",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const name = /^\/api\/(access|change|impact|ask|feel)$/.exec(url.pathname)?.[1];
    if (!name) {
      const page = await env.ASSETS.fetch(request);
      const isAsset = url.pathname.startsWith("/assets/");
      // Pages answers an unknown path with index.html. For a file that must be a real, uncached 404.
      if (isAsset && (page.headers.get("content-type") ?? "").includes("text/html"))
        return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
      const headers = new Headers(page.headers);
      for (const [key, value] of Object.entries(SECURITY)) headers.set(key, value);
      if (isAsset && page.ok) headers.set("cache-control", "public, max-age=31536000, immutable");
      return new Response(page.body, { status: page.status, headers });
    }
    const reply = (status: number, body: unknown, extra: Record<string, string> = {}) =>
      Response.json(body, { status, headers: { "cache-control": "private, no-store", ...extra } });
    if (request.method !== "POST" || request.headers.get("origin") !== url.origin)
      return reply(403, { error: "Not allowed." });
    const cookie =
      new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(request.headers.get("cookie") ?? "")?.[1] ??
      "";
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) return reply(413, { error: "That is too long." });
      const data = JSON.parse(text || "{}") as Record<string, unknown>;
      const { token, result } = await handle(
        name,
        data,
        TOKEN.test(cookie) ? cookie : null,
        env.AI,
      );
      return reply(
        200,
        { result },
        {
          "set-cookie": `${COOKIE}=${token}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax`,
        },
      );
    } catch (error) {
      if (error instanceof Shown) return reply(400, { error: error.message });
      console.error(name, error instanceof Error ? error.message.slice(0, 200) : "failed");
      return reply(502, { error: "We couldn’t save this. Please try again." });
    }
  },
};
