import { z } from "zod";
const schema = z.object({
  APP_URL: z.string().refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }),
});
/** Validate only current-phase requirements; never include input values in errors. */
export function parseEnvironment(input: Record<string, string | undefined>) {
  const result = schema.safeParse({
    APP_URL: input.APP_URL ?? "http://localhost:3000",
  });
  if (!result.success)
    throw new Error(
      "Invalid application configuration: APP_URL must be an HTTP(S) URL.",
    );
  return result.data;
}
