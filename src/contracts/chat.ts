import { z } from "zod";
export const businessInputSchema = z
  .object({
    businessName: z.string().trim().max(160),
    category: z.string().trim().max(160),
    offer: z.string().trim().max(1000),
    audience: z.string().trim().max(1000),
    goals: z.string().trim().max(1000),
  })
  .strict();
export const businessContextSchema = businessInputSchema.extend({
  confirmed: z.boolean(),
  version: z.number().int().nonnegative(),
});
export type BusinessInput = z.infer<typeof businessInputSchema>;
export type BusinessContext = z.infer<typeof businessContextSchema>;
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  interrupted?: boolean;
};
export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "context"; context: BusinessContext }
  | { type: "done" }
  | { type: "error"; code: string; message: string };
export type SessionResponse = {
  messages: ChatMessage[];
  context: BusinessContext;
  availability: {
    chat: boolean;
    voice?: boolean;
    voiceMaxAudioSeconds?: number | null;
    provider?: "Cloudflare Workers AI" | "OpenAI";
  };
};
export const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(2000),
    requestId: z.string().uuid(),
  })
  .strict();
export const contextRequestSchema = z
  .object({
    context: businessInputSchema,
    version: z.number().int().nonnegative(),
    confirmed: z.boolean(),
  })
  .strict();
export const emptyBusinessContext = (): BusinessContext => ({
  businessName: "",
  category: "",
  offer: "",
  audience: "",
  goals: "",
  confirmed: false,
  version: 0,
});
