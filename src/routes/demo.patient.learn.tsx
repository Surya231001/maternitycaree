import { createFileRoute } from "@tanstack/react-router";

import { LearnAssistant } from "@/components/demo/LearnAssistant";
import { Panel, PageHeader, Pill } from "@/components/demo/kit";
import { btnGhost } from "@/components/demo/btn";
import { useDemo, run } from "@/domain/useDemo";
import { demoHead } from "@/lib/demo-head";

export const Route = createFileRoute("/demo/patient/learn")({
  head: demoHead("Learn", "Short guides to the app and to visits, plus an AI assistant."),
  component: Learn,
});

function Learn() {
  const { state, me, store } = useDemo();
  return (
    <>
      <PageHeader
        title="Learn"
        intro="Short guides to using the app and getting ready for visits. They cover practical steps only, not medical advice."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {state.content.map((c) => {
          const acked = state.contentAcks.some(
            (a) => a.contentId === c.id && a.version === c.version && a.patientId === me.patientId,
          );
          return (
            <Panel key={c.id} title={c.title}>
              <p>{c.body}</p>
              {c.requiresAck &&
                (acked ? (
                  <p className="mt-3">
                    <Pill tone="ok">You've read this</Pill>
                  </p>
                ) : (
                  <button
                    className={`${btnGhost} mt-3`}
                    onClick={() => run(() => store.acknowledgeContent(me.id, c.id), "Thanks")}
                  >
                    I've read this
                  </button>
                ))}
            </Panel>
          );
        })}
        <Panel title="Ask a question (AI assistant)" className="md:col-span-2">
          <LearnAssistant />
        </Panel>
      </div>
    </>
  );
}
