import { createClient } from "@supabase/supabase-js";
import { getCookie, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { careSpaceSchema } from "@/domain/care-foundation";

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
export async function accessSpace(action: "read" | "switch" | "reset", profile?: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  let token = getCookie("care_visitor");
  const db = client();
  if (!token || !/^[a-f0-9]{64}$/.test(token))
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  let response = await db.rpc("cc_demo", { p_token: token, p_action: "read" });
  if (response.error) {
    // A space can only be created by the server; it never accepts a caller's ownership ID.
    const created = await db.rpc("cc_demo", { p_token: token, p_action: "create" });
    if (created.error) throw new Error("We couldn’t open your care space. Please try again.");
    response = created;
  }
  if (action !== "read" || profile) {
    response = await db.rpc("cc_demo", {
      p_token: token,
      p_action: action === "reset" ? "reset" : "switch",
      p_profile: profile ?? null,
    });
  }
  if (response.error) throw new Error("We couldn’t save this. Please try again.");
  setCookie("care_visitor", token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return careSpaceSchema.parse(response.data);
}
