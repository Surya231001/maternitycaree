import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { careWriteSchema } from "@/domain/care-foundation";

export const accessCareSpace = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) =>
    z
      .object({
        action: z.enum(["read", "switch", "reset"]),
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

/** Aggregate totals for the Impact page. */
export const getImpact = createServerFn({ method: "POST" }).handler(async () => {
  const { impactTotals } = await import("./care-space.server");
  return impactTotals();
});

/** One question to the AI guide; the visitor session decides whose articles are used. */
export const askPriya = createServerFn({ method: "POST" })
  .inputValidator((value: unknown) =>
    z.object({ question: z.string().trim().min(1).max(300) }).parse(value),
  )
  .handler(async ({ data }) => {
    const { askGuide } = await import("./care-guide.server");
    return askGuide(data.question);
  });
