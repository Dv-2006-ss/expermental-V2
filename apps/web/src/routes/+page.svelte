<script lang="ts">
  import type { HealthResponse } from "@exampulse/shared";

  const apiBase = import.meta.env.VITE_API_URL ?? "http://127.0.0.1:8787";

  let loading = $state(true);
  let error = $state<string | null>(null);
  let health = $state<HealthResponse | null>(null);
  let dbRows = $state<Array<{ id: number; note: string; createdAt: string }>>([]);
  let doState = $state<{
    ok: boolean;
    id: string;
    time: string;
    elapsedMs: number;
    counter: number;
  } | null>(null);

  const summary = $derived(
    loading
      ? "Checking API..."
      : error
        ? `Error: ${error}`
        : `Connected (${dbRows.length} DB row(s), DO counter #${doState?.counter ?? 0})`,
  );

  async function loadChecks() {
    loading = true;
    error = null;
    try {
      const [healthRes, dbRes, doRes] = await Promise.all([
        fetch(`${apiBase}/health`),
        fetch(`${apiBase}/db-test`),
        fetch(`${apiBase}/do-test/demo`),
      ]);

      if (!healthRes.ok || !dbRes.ok || !doRes.ok) {
        throw new Error(
          `HTTP ${healthRes.status} / ${dbRes.status} / ${doRes.status}`,
        );
      }

      health = (await healthRes.json()) as HealthResponse;
      const dbJson = (await dbRes.json()) as {
        rows: Array<{ id: number; note: string; createdAt: string }>;
      };
      dbRows = dbJson.rows;
      doState = await doRes.json();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    void loadChecks();
  });
</script>

<main class="mx-auto max-w-2xl p-6 font-sans text-slate-900">
  <h1 class="text-2xl font-bold">exampulse-v2 proof-of-life</h1>
  <p class="mt-1 text-sm text-slate-600">{summary}</p>

  <button
    type="button"
    onclick={loadChecks}
    class="mt-4 rounded bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
  >
    Refresh
  </button>

  <ul class="mt-6 list-disc space-y-3 pl-5 text-sm">
    <li>
      <strong>/health:</strong>
      {#if health}
        <code>ok={String(health.ok)}, time={health.time}</code>
      {:else}
        <span>—</span>
      {/if}
    </li>
    <li>
      <strong>/db-test:</strong>
      {#if dbRows.length > 0}
        <code>{JSON.stringify(dbRows)}</code>
      {:else}
        <span>no rows yet</span>
      {/if}
    </li>
    <li>
      <strong>/do-test/demo:</strong>
      {#if doState}
        <code>
          id={doState.id}, counter={doState.counter}, elapsedMs={doState.elapsedMs},
          time={doState.time}
        </code>
      {:else}
        <span>—</span>
      {/if}
    </li>
  </ul>
</main>
