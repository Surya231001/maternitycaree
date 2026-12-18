import { createFileRoute } from "@tanstack/react-router";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";

import {
  RATE_WINDOW_MS,
  cleanMessages,
  createRateLimiter,
  isAllowedOrigin,
} from "@/lib/learn-chat-guard";

// Public by the owner's choice: anyone in the demo can ask. Only requests from
// this app's own pages are accepted, input is bounded, each visitor is roughly
// rate limited, and nothing is stored server-side.
const SYSTEM = `You are the AI education assistant inside the "Manipal Maternity CARE Companion" demo.
You are an AI, not a clinician. Everything in this app is a demo with synthetic data, not for clinical use.
You may: give general, plain-language pregnancy, postpartum and newborn education; explain how to use the app.
App guide: the Demo workspace has five roles, chosen from "Viewing as" or "All workspaces".
Patient tabs: Home (pregnancy week, trimester and due date, or weeks since birth; to-dos), Symptoms (log or correct an entry with your own severity and when it started; a clinician sets triage later), Care plan (plans published after a second clinician approves), Appointments (send a request for yourself or your baby, or reschedule one; the operations team confirms it), Learn (short guides and this assistant), Family (linked records, caregivers, report a concern to pause sharing), Consent (turn sharing choices on or off, with history), Help (emergency number and what the app can't do).
Caregiver: sees the care plan and appointment requests a patient agreed to share. Clinician: Worklist of assigned patients and follow-up tasks, Alert queue (triage, escalation, safety review, close), Incidents. Operations: forward, confirm or decline appointment requests, finish follow-up tasks, set priority on escalations. Security admin: accounts, revoke access after a verification code, consent and content versions, incidents and the audit trail.
You must never: diagnose, decide urgency or triage, give medication names or doses, state numeric clinical thresholds, or give immunization schedules or screening cut-offs.
If someone describes possible emergency signs (heavy bleeding, seizures, severe pain, trouble breathing, baby not breathing or unresponsive), tell them to call 112 or go to the nearest hospital now, and contact their care team.
Always suggest confirming personal health questions with their doctor or nurse. Keep answers short and kind.`;

// One limiter per server instance (see createRateLimiter for its limits).
const allow = createRateLimiter();

export const Route = createFileRoute("/api/public/learn-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("The assistant is unavailable.", { status: 500 });
        const headers = request.headers;
        const ownHosts = [
          new URL(request.url).host,
          headers.get("host"),
          headers.get("x-forwarded-host"),
        ];
        if (!isAllowedOrigin(headers.get("origin"), ownHosts))
          return new Response("Forbidden.", { status: 403 });
        const ip =
          headers.get("cf-connecting-ip") ??
          headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          "unknown";
        if (!allow(ip, Date.now()))
          return new Response("Too many requests.", {
            status: 429,
            headers: { "Retry-After": String(RATE_WINDOW_MS / 1000) },
          });
        let messages: ReturnType<typeof cleanMessages>;
        try {
          messages = cleanMessages(((await request.json()) as { messages?: unknown }).messages);
        } catch {
          return new Response("Invalid request.", { status: 400 });
        }
        if (!messages.length) return new Response("Invalid request.", { status: 400 });
        const provider = createOpenAI({
          baseURL: "https://ai.gateway.lovable.dev/v1",
          apiKey,
          headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
        });
        const result = streamText({
          model: provider.responses("openai/gpt-6-astra"),
          system: SYSTEM,
          messages,
          abortSignal: request.signal,
          maxRetries: 0,
          providerOptions: {
            openai: {
              forceReasoning: true,
              reasoningEffort: "low",
              reasoningSummary: "auto",
              store: false,
              include: ["reasoning.encrypted_content"],
            },
          },
          onError: ({ error }) => console.error("learn-chat error", error),
        });
        return result.toTextStreamResponse({
          headers: { "Cache-Control": "no-cache, no-transform" },
        });
      },
    },
  },
});
