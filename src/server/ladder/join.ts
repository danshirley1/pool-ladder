import { z } from "zod";

export const joinInput = z.object({
  displayName: z
    .string("Enter the name to show on the ladder")
    .trim()
    .min(1, "Enter the name to show on the ladder")
    .max(60, "Keep your name to 60 characters or fewer"),
});

export type JoinInput = z.infer<typeof joinInput>;

/** Parse the /join form. Pure: no server-only imports, so it's unit-testable. */
export function parseJoinInput(raw: { displayName: unknown }) {
  return joinInput.safeParse(raw);
}
