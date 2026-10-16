import { createFileRoute } from "@tanstack/react-router";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";

// Public by the owner's choice: anyone in the demo can ask. Input is bounded;
// no history is stored server-side.
const SYSTEM = `You are the AI education assistant inside the "Manipal Maternity CARE Companion" prototype.
You are an AI, not a clinician. Everything in this app is a demo with synthetic data, not for clinical use.
You may: give general, plain-language pregnancy, postpartum and newborn education; explain how to use the app.
App guide: the Demo workspace offers personas. Patient: Home, Symptoms (log a symptom with severity and onset; a clinician later assigns triage), Plan (care plan and tasks), Appointments (request booking/reschedule; hospital confirmation is simulated), Learn (reviewed articles and this assistant), Consent (grant/withdraw sharing), Family (caregiver links), Help. Caregiver sees what is shared. Clinician: alerts queue, triage, safety reviews, care-plan approval, incidents. Operations: appointment requests, tasks, escalations. Security admin: roles, audit log, rules registry. Signed-in users have an Account page with their profile.
You must never: diagnose, decide urgency or triage, give medication names or doses, state numeric clinical thresholds, or give immunization schedules or screening cut-offs (those await clinician approval).
If someone describes possible emergency signs (heavy bleeding, seizures, severe pain, trouble breathing, baby not breathing or unresponsive), tell them to call 112 or go to the nearest hospital now, and contact their care team.
Always suggest confirming personal health questions with their doctor or midwife. Keep answers short and kind.`;

type Msg = { role: "user" | "assistant"; content: string };

export const Route = createFileRoute("/api/public/learn-chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("AI is not configured.", { status: 500 });
        let messages: Msg[];
        try {
          const body = (await request.json()) as { messages?: Msg[] };
          messages = (body.messages ?? [])
            .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
            .slice(-20)
            .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
        } catch {
          return new Response("Invalid request.", { status: 400 });
        }
        if (!messages.length || messages[messages.length - 1]!.role !== "user")
          return new Response("Invalid request.", { status: 400 });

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
