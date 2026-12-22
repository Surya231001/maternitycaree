import { createClient } from "@supabase/supabase-js";
import { getCookie, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { careSpaceSchema, impactSchema, type CareWrite } from "@/domain/care-foundation";
import { istDate, visitDateProblem } from "@/domain/care-view";

function client() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) throw new Error("Care storage is unavailable");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
const TOKEN = /^[a-f0-9]{64}$/;
const keep = (token: string) =>
  setCookie("care_visitor", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

type Open = "read" | "switch" | "reset" | "story";
/** Opens the visitor's space, creating it if needed, and returns the capability with the records. */
export async function openSpace(action: Open, profile?: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  let token = getCookie("care_visitor");
  const db = client();
  if (!token || !TOKEN.test(token))
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  let response = await db.rpc("cc_health", { p_token: token, p_action: "read" });
  if (response.error) {
    // A space can only be created by the server; it never accepts a caller's ownership ID.
    const created = await db.rpc("cc_demo", { p_token: token, p_action: "create" });
    if (created.error) throw new Error("We couldn’t open your care space. Please try again.");
    response = await db.rpc("cc_health", { p_token: token, p_action: "read" });
  }
  if (!response.error && (action !== "read" || profile)) {
    const changed =
      action === "story"
        ? await db.rpc("cc_story", { p_token: token })
        : await db.rpc("cc_demo", {
            p_token: token,
            p_action: action === "reset" ? "reset" : "switch",
            p_profile: profile ?? null,
          });
    if (changed.error) throw new Error("We couldn’t save this. Please try again.");
    response = await db.rpc("cc_health", { p_token: token, p_action: "read" });
  }
  if (response.error) throw new Error("We couldn’t save this. Please try again.");
  keep(token);
  return { token, space: careSpaceSchema.parse(response.data) };
}
export const accessSpace = async (action: Open, profile?: string) =>
  (await openSpace(action, profile)).space;

/** Totals for the Impact page, computed in the database. No names or records leave it. */
export async function impactTotals() {
  const { token } = await openSpace("read");
  const response = await client().rpc("cc_impact", { p_token: token });
  if (response.error) throw new Error("We couldn’t load the totals. Please try again.");
  return impactSchema.parse(response.data);
}

/** Runs one patient change. The database resolves who is acting from the visitor session. */
export async function writeSpace(input: CareWrite) {
  setResponseHeader("Cache-Control", "private, no-store");
  const token = getCookie("care_visitor");
  if (!token || !TOKEN.test(token))
    throw new Error("Your care space has expired. Reload the page.");
  if (input.action === "request_visit") {
    const problem = visitDateProblem(input.date, istDate(new Date()));
    if (problem) throw new Error(problem);
  }
  const { action, ...payload } = input;
  const response = await client().rpc("cc_health", {
    p_token: token,
    p_action: action,
    p_payload: payload,
  });
  if (response.error) throw new Error("We couldn’t save this. Please try again.");
  keep(token);
  return careSpaceSchema.parse(response.data);
}
