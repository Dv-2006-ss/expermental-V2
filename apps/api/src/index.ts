import { DurableObject } from "cloudflare:workers";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  DbTestRequestSchema,
  EchoRequestSchema,
  type HealthResponse,
} from "@exampulse/shared";
import { healthCheck } from "./db/schema";

export interface Env {
  DB: D1Database;
  BUCKET: R2Bucket;
  ATTEMPT_CLOCK: DurableObjectNamespace<AttemptClock>;
  AI: Ai;
  AI_MODEL: string;
}

export class AttemptClock extends DurableObject {
  async tick(): Promise<{ time: string; elapsedMs: number; counter: number }> {
    const now = Date.now();
    let startTime = await this.ctx.storage.get<number>("startTime");
    if (startTime === undefined) {
      startTime = now;
      await this.ctx.storage.put("startTime", startTime);
    }
    const prev = (await this.ctx.storage.get<number>("counter")) ?? 0;
    const counter = prev + 1;
    await this.ctx.storage.put("counter", counter);
    return {
      time: new Date(now).toISOString(),
      elapsedMs: now - startTime,
      counter,
    };
  }
}

const app = new Hono<{ Bindings: Env }>();

app.use("*", cors());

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

app.get("/do-test/:id", async (c) => {
  const id = c.req.param("id");
  const stub = c.env.ATTEMPT_CLOCK.get(c.env.ATTEMPT_CLOCK.idFromName(id));
  const state = await stub.tick();
  return c.json({ ok: true, id, ...state });
});

const R2_TEST_KEY = "r2-test.txt";

app.put("/r2-test", async (c) => {
  const body = await c.req.text();
  if (!body) {
    return c.json({ ok: false, error: "Empty body" }, 400);
  }
  await c.env.BUCKET.put(R2_TEST_KEY, body, {
    httpMetadata: { contentType: "text/plain; charset=utf-8" },
  });
  return c.json({ ok: true, key: R2_TEST_KEY, bytes: body.length });
});

app.get("/r2-test", async (c) => {
  const obj = await c.env.BUCKET.get(R2_TEST_KEY);
  if (!obj) {
    return c.json({ ok: false, error: "Not found" }, 404);
  }
  const content = await obj.text();
  return c.json({ ok: true, key: obj.key, size: obj.size, content });
});

app.get("/ai-test", async (c) => {
  const response = await c.env.AI.run(
    c.env.AI_MODEL as keyof AiModels,
    {
      messages: [
        { role: "user", content: "Write one MCQ about stacks, JSON only" },
      ],
    },
  );
  return c.json(response);
});

export default app;
