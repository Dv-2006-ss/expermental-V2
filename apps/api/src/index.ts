import { DurableObject } from "cloudflare:workers";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import {
  DbTestRequestSchema,
  EchoRequestSchema,
  type HealthResponse,
} from "@exampulse/shared";
import { healthCheck } from "./db/schema";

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

app.post("/db-test", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = DbTestRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false, issues: parsed.error.issues }, 400);
  }

  const db = drizzle(c.env.DB);
  const [inserted] = await db
    .insert(healthCheck)
    .values({
      note: parsed.data.note,
      createdAt: new Date().toISOString(),
    })
    .returning();

  return c.json({ ok: true, row: inserted }, 201);
});

app.get("/db-test", async (c) => {
  const db = drizzle(c.env.DB);
  const rows = await db
    .select()
    .from(healthCheck)
    .orderBy(desc(healthCheck.id))
    .limit(20);

  return c.json({ ok: true, rows });
});

export default app;
