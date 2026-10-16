import { createFileRoute } from "@tanstack/react-router";
import { Bot } from "lucide-react";

import { Gated, Panel, PageHeader, Pill } from "@/components/demo/kit";
import { btnGhost } from "@/components/demo/btn";
import { useDemo, run } from "@/domain/useDemo";

export const Route = createFileRoute("/demo/patient/learn")({ component: Learn });

function Learn() {
  const { state, me, store } = useDemo();
  return (
    <>
      <PageHeader
        title="Learn"
        intro="Only reviewed content is shown. Clinical topics stay hidden until clinicians approve them."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {state.content.map((c) => {
          const acked = state.contentAcks.some(
            (a) => a.contentId === c.id && a.version === c.version && a.patientId === me.patientId,
          );
          return (
            <Panel key={c.id} title={c.title} actions={<Pill>v{c.version}</Pill>}>
              {c.status === "awaiting_clinical_approval" ? (
                <Gated>Awaiting clinical approval — not available yet.</Gated>
              ) : (
                <>
                  <p>{c.body}</p>
                  {c.requiresAck &&
                    (acked ? (
                      <p className="mt-3">
                        <Pill tone="ok">You've read this version</Pill>
                      </p>
                    ) : (
                      <button
                        className={`${btnGhost} mt-3`}
                        onClick={() => run(() => store.acknowledgeContent(me.id, c.id), "Thanks")}
                      >
                        I've read this
                      </button>
                    ))}
                </>
              )}
            </Panel>
          );
        })}
        <Panel title="Immunization schedules">
          <p className="mb-2 text-sm text-muted-foreground">
            The government (UIP) and paediatric association (IAP) schedules are kept separate and
            never merged.
          </p>
          {state.immunizations.map((i) => (
            <div key={i.id} className="mb-2">
              <Pill>{i.schedule}</Pill> <Gated>{i.label}</Gated>
            </div>
          ))}
        </Panel>
        <Panel title="Ask a question (AI assistant)">
          <p className="flex items-center gap-2 text-sm">
            <Bot className="size-4" aria-hidden /> This assistant would be AI-powered and could only
            explain approved content. It can't diagnose or decide urgency.
          </p>
          <Gated>Not connected — awaiting approval. No AI requests are made.</Gated>
        </Panel>
      </div>
    </>
  );
}
