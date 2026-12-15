import { TrueForge } from "@truefoundry/trueforge-sdk";
import { AGENT_NAMES, MCP_SERVER_NAME, SCHEDULE_NAME } from "../agent/agents.ts";
import { hasModelKey } from "../agent/providers.ts";
import { config } from "../config.ts";
import { analyseCase } from "../engine/decide.ts";
import { listCaseDirs, loadCaseDir } from "../io/caseDirectory.ts";
import { Ledger } from "../portal/ledger.ts";

const cfg = config();
const results: { check: string; ok: boolean; detail: string }[] = [];
const check = async (name: string, run: () => Promise<string>) => {
  try {
    results.push({ check: name, ok: true, detail: await run() });
  } catch (error) {
    results.push({ check: name, ok: false, detail: error instanceof Error ? error.message : String(error) });
  }
};
const must = (condition: unknown, message: string) => {
  if (!condition) throw new Error(message);
};

await check("Node version", async () => {
  const [major = 0, minor = 0] = process.versions.node.split(".").map(Number);
  must(major > 22 || (major === 22 && minor >= 18), `Node ${process.versions.node}; need 22.18 or newer`);
  return process.versions.node;
});
await check(".env keys", async () => {
  must(hasModelKey(cfg.providers), "No model key: set ANTHROPIC_API_KEY, OPENAI_API_KEY, or TFY_API_KEY with TFY_BASE_URL");
  must(cfg.mcpToken.length >= 16, "TW_MCP_TOKEN missing or shorter than 16 characters");
  return `model ${cfg.model}`;
});
for (const gw of cfg.providers.custom) {
  await check(`Provider ${gw.name}`, async () => {
    const r = await fetch(`${gw.baseUrl}/models`, { headers: { Authorization: `Bearer ${gw.apiKey}` }, signal: AbortSignal.timeout(15000) });
    must(r.ok, `${gw.baseUrl}/models returned ${r.status}`);
    const ids = new Set(((await r.json()) as { data?: { id: string }[] }).data?.map((m) => m.id) ?? []);
    const missing = ids.size ? gw.models.filter((m) => !ids.has(m)) : [];
    must(!missing.length, `Not on the gateway: ${missing.join(", ")}`);
    return `${gw.models.length} models reachable at ${new URL(gw.baseUrl).host}`;
  });
}
await check("Cases", async () => {
  const dirs = await listCaseDirs(cfg.casesDir);
  must(dirs.length, `No case folders in ${cfg.casesDir}`);
  const verdicts = [];
  for (const dir of dirs) verdicts.push(analyseCase(await loadCaseDir(dir, cfg.asOf())).plan.verdict);
  return `${dirs.length} cases analysed (${verdicts.join(", ")})`;
});
await check("Audit ledger", async () => {
  const v = await new Ledger(cfg.ledgerPath).verify();
  must(v.ok, `Hash chain broken at entry ${v.brokenAt}`);
  return "hash chain intact";
});
await check("MCP server", async () => {
  const health = await fetch(`http://${cfg.mcpHost}:${cfg.mcpPort}/health`).then((r) => r.json() as Promise<{ tools: number }>);
  return `${health.tools} tools on ${cfg.mcpHost}:${cfg.mcpPort}`;
});
await check("TrueForge", async () => {
  const r = await fetch(`${cfg.trueforgeUrl}/healthz`);
  must(r.ok, `healthz returned ${r.status}`);
  const body = (await r.json()) as { version?: string };
  return `${cfg.trueforgeUrl} version ${body.version ?? "?"}`;
});
await check("TrueForge setup", async () => {
  const tf = new TrueForge({ baseUrl: cfg.trueforgeUrl, timeoutInSeconds: 20, maxRetries: 0 });
  const tools = await tf.mcpServers.listTools(MCP_SERVER_NAME);
  const agents = new Set<string>();
  for await (const a of await tf.agents.list()) agents.add(a.name);
  const missing = Object.values(AGENT_NAMES).filter((n) => !agents.has(n));
  must(!missing.length, `Agents missing: ${missing.join(", ")}. Run npm start.`);
  let schedule = false;
  for await (const s of await tf.schedules.list()) if (s.name === SCHEDULE_NAME) schedule = true;
  must(schedule, `Schedule ${SCHEDULE_NAME} missing`);
  const models = (await tf.models.list()).data.map((m) => m.name);
  must(models.includes(cfg.model), `Model ${cfg.model} not registered (have: ${models.join(", ")})`);
  return `${tools.data.length} tools via TrueForge, 3 agents, schedule, ${cfg.model}`;
});

for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.check.padEnd(16)} ${r.detail}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} check(s) failed.` : "\nPREFLIGHT PASS: ready for a live run.");
process.exitCode = failed ? 1 : 0;
