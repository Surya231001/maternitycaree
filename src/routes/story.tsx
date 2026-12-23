import { useCallback, useEffect, useRef } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { accessCareSpace } from "@/lib/care-space.functions";
import { demoHead } from "@/lib/demo-head";
import { STORY, setStory } from "@/lib/story";

/** Prepares a clean start for the guided story, then opens its first step. */
export const Route = createFileRoute("/story")({
  ssr: false,
  head: demoHead("See how it works", "Follow one morning at a small maternity hospital."),
  component: Start,
});

function Start() {
  const access = useServerFn(accessCareSpace);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { mutate, isError } = useMutation({
    mutationFn: async () => {
      await access({ data: { action: "story" } });
      return access({ data: { action: "switch", profile: STORY[0]?.as ?? "meera" } });
    },
    onSuccess: async (data) => {
      qc.setQueryData(["care-space"], data);
      setStory(0);
      await navigate({ to: "/demo", search: {}, replace: true });
    },
  });
  const started = useRef(false);
  const start = useCallback(() => mutate(), [mutate]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);
  return (
    <main id="main-content" className="care-container flex-1 py-16">
      {isError ? (
        <>
          <h1 className="text-3xl">The story didn’t open.</h1>
          <p className="mt-4 text-lg">Check your connection and try again.</p>
          <button className="care-button care-button-primary mt-6" onClick={start}>
            Try again
          </button>
        </>
      ) : (
        <p role="status" className="text-lg">
          Getting the story ready…
        </p>
      )}
    </main>
  );
}
