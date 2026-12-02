import { DurableObject } from "cloudflare:workers";
import { Hono } from "hono";
import { EchoRequestSchema, type HealthResponse } from "@exampulse/shared";

export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
  ATTEMPT_CLOCK: DurableObjectNamespace;
  AI: Ai;
}

export class AttemptClock extends DurableObject {}

const app = new Hono<{ Bindings: Env }>();

app.get("/health", (c) => {
  const payload: HealthResponse = {
    ok: true,
    time: new Date().toISOString(),
  };
  return c.json(payload);
});

app.post("/echo", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = EchoRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, issues: parsed.error.issues }, 400);
  }
  return c.json({ ok: true, echo: parsed.data.message });
});

export default app;
