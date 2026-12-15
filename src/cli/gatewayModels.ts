import { config } from "../config.ts";

config();
const env = process.env;
const base = (env.TFY_BASE_URL ?? "").replace(/\/+$/, "");
const key = env.TFY_API_KEY ?? "";
if (!base || !key) {
  console.error("Set TFY_BASE_URL (for example https://<your-tenant>.truefoundry.cloud/api/llm) and TFY_API_KEY in .env first.");
  process.exit(1);
}

const res = await fetch(`${base}/models`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) }).catch((e: unknown) => {
  console.error(`Could not reach ${base}/models: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
if (!res.ok) {
  console.error(`${base}/models answered ${res.status} ${res.statusText}. Check the key and the base URL.`);
  process.exit(1);
}
const body = (await res.json()) as { data?: { id: string }[] };
const ids = (body.data ?? []).map((m) => m.id).sort();
console.log(`${ids.length} models on the gateway:`);
for (const id of ids) console.log(`  ${id}`);
const claude = ids.filter((id) => /claude/i.test(id));
console.log(`\nGLM 5.3 Flash (the default), Claude Haiku and Sonnet, GPT-6 Luna and DeepSeek V4.1 Flash are registered automatically. To add others, list their ids in TFY_MODELS (comma separated) and set TW_MODEL=tfy-gateway/<name>, for example TW_MODEL=tfy-gateway/${claude[0]?.split("/").pop()?.toLowerCase().replace(/[^a-z0-9]+/g, "-") ?? "claude-sonnet-5-5"}.`);
