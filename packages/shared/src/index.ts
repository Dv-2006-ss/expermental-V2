import { z } from "zod";

export const HealthResponseSchema = z.object({
  ok: z.literal(true),
  time: z.string(),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const EchoRequestSchema = z.object({
  message: z.string().trim().min(1).max(200),
});

export type EchoRequest = z.infer<typeof EchoRequestSchema>;

export const DbTestRequestSchema = z.object({
  note: z.string().trim().min(1).max(200),
});

export type DbTestRequest = z.infer<typeof DbTestRequestSchema>;
