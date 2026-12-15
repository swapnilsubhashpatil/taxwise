import { TrueForge, type TrueForgeApi } from "@truefoundry/trueforge-sdk";
import { agentSpecs, AGENT_NAMES, MCP_SERVER_NAME, SCHEDULE_NAME } from "./agents.ts";

export interface SetupOptions {
  trueforgeUrl: string;
  mcpUrl: string;
  mcpToken: string;
  anthropicKey: string;
  gateway?: { baseUrl: string; apiKey: string; models: string[] } | null;
  model: string;
  log: (line: string) => void;
}

const ANTHROPIC_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];

export const GATEWAY_PROVIDER = "tfy-gateway";

export const gatewayModelName = (id: string) => id.split("/").pop()!.toLowerCase().replace(/[^a-z0-9.-]+/g, "-");

export function harnessError(error: unknown): string {
  const body = (error as { body?: { error?: { message?: unknown } } } | undefined)?.body;
  const message = typeof body?.error?.message === "string" ? body.error.message : error instanceof Error ? error.message : String(error);
  return message.slice(0, 300);
}

export async function setupTrueForge(o: SetupOptions): Promise<void> {
  const tf = new TrueForge({ baseUrl: o.trueforgeUrl, timeoutInSeconds: 60 });

  if (o.anthropicKey) {
    const catalog = (await tf.catalogs.modelProviders.list()).data.find((p) => p.type === "anthropic");
    const models = (catalog && "models" in catalog ? catalog.models : [])
      .filter((m) => ANTHROPIC_MODELS.includes(m.modelId))
      .map(({ modelId, name, properties }) => ({ modelId, name, properties }));
    if (!models.length) throw new Error("Anthropic models not found in the TrueForge catalog");
    await tf.settings.modelProviders.createOrUpdate({
      manifest: { type: "anthropic", auth: { apiKey: o.anthropicKey }, models } as TrueForgeApi.ModelProviderManifest,
    });
    o.log(`provider anthropic: ${models.map((m) => m.modelId).join(", ")}`);
  }

  if (o.gateway) {
    const models = o.gateway.models.map((modelId) => ({ modelId, name: gatewayModelName(modelId), properties: { contextLength: 200000, maxOutputTokens: 16384 } }));
    await tf.settings.modelProviders.createOrUpdate({
      manifest: { type: "custom", name: GATEWAY_PROVIDER, baseUrl: o.gateway.baseUrl, auth: { apiKey: o.gateway.apiKey }, models } as TrueForgeApi.ModelProviderManifest,
    });
    o.log(`provider ${GATEWAY_PROVIDER}: ${models.map((m) => `${GATEWAY_PROVIDER}/${m.name}`).join(", ")}`);
  }

  await tf.settings.mcpServers.createOrUpdate({
    manifest: {
      type: "remote",
      name: MCP_SERVER_NAME,
      description: "Taxwise income-tax notice desk tools (local)",
      url: o.mcpUrl,
      auth: { type: "header", headers: { Authorization: `Bearer ${o.mcpToken}` } },
    },
  });
  const tools = await tf.mcpServers.listTools(MCP_SERVER_NAME, { timeoutInSeconds: 15, maxRetries: 0 });
  o.log(`mcp ${MCP_SERVER_NAME}: ${tools.data.length} tools reachable`);

  const existing = new Map<string, string>();
  for await (const agent of await tf.agents.list()) existing.set(agent.name, agent.id);
  for (const agent of agentSpecs(o.model)) {
    const id = existing.get(agent.name);
    if (id) await tf.agents.update(id, { description: agent.description, manifest: agent.manifest });
    else await tf.agents.create(agent);
    o.log(`agent ${agent.name} (${o.model})`);
  }

  let scheduleExists = false;
  for await (const s of await tf.schedules.list()) if (s.name === SCHEDULE_NAME) scheduleExists = true;
  if (!scheduleExists) {
    await tf.schedules.create({
      agentName: AGENT_NAMES.watcher,
      name: SCHEDULE_NAME,
      manifest: { task: "Check every case for deadlines within 7 days and report them.", cron: "0 9 * * *", timezone: "Asia/Kolkata", status: "paused" },
    });
  }
  o.log(`schedule ${SCHEDULE_NAME}: daily 09:00 IST (paused)`);
}
