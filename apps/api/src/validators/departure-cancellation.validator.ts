import { z } from "@hono/zod-openapi";

const NoteSchema = z.string().trim().min(5).max(500);

export const ApproveCancellationSchema = z.object({
  note: NoteSchema.optional().openapi({ description: "Sent to the vendor.", example: "Approved, the road is closed" }),
});

export const RejectCancellationSchema = z.object({
  note: NoteSchema.openapi({ description: "Why the departure must run. Sent to the vendor.", example: "The road reopens before this date" }),
});
