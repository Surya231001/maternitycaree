import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Understood } from "@/domain/assistant";
import { careWriteSchema } from "@/domain/care-foundation";

export const accessCareSpace = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) =>
    z
      .object({
        action: z.enum(["read", "switch", "reset", "story"]),
        profile: z.string().min(1).max(40).optional(),
      })
      .parse(value),
  )
  .handler(async ({ data }) => {
    const { accessSpace } = await import("./care-space.server");
    return accessSpace(data.action, data.profile);
  });

/** A patient's change to their own records; returns the refreshed care space. */
export const changeCareSpace = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) => careWriteSchema.parse(value))
  .handler(async ({ data }) => {
    const { writeSpace } = await import("./care-space.server");
    return writeSpace(data);
  });

/** AI that sorts her words runs only in the public demo. Without it, the page uses simple word matching. */
export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) =>
    z.object({ question: z.string().trim().min(1).max(300) }).parse(value),
  )
  .handler(async (): Promise<Understood | null> => null);

/** The same for how she feels: AI may only add ticks from the hospital's list. */
export const readMyWords = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) =>
    z
      .object({ words: z.string().trim().min(1).max(300), newborn: z.boolean().optional() })
      .parse(value),
  )
  .handler(async (): Promise<string[]> => []);

/** Aggregate totals for the hospital page. */
export const getImpact = createServerFn({ method: "POST" }).handler(async () => {
  const { impactTotals } = await import("./care-space.server");
  return impactTotals();
});
