import type { TrueForge, TrueForgeApi } from "@truefoundry/trueforge-sdk";

export interface CustomProvider {
  name: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
}

export interface Providers {
  anthropicKey: string;
  openaiKey: string;
  openaiModels: string[];
  custom: CustomProvider[];
}

export const GATEWAY_PROVIDER = "tfy-gateway";

export const ANTHROPIC_MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"];

export const DEFAULT_GATEWAY_MODELS = [
  "tfy-managed/glm-5.3-flash",
  "tfy-managed/claude-haiku-5-5",
  "tfy-managed/claude-sonnet-5-5",
  "tfy-managed/gpt-6-luna",
  "tfy-managed/deepseek-v4.1-flash",
];

export const DEFAULT_MODEL = { gateway: `${GATEWAY_PROVIDER}/glm-5-3-flash`, anthropic: "anthropic/claude-haiku-5-5" };

export const modelName = (id: string) => id.split("/").pop()!.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);

const list = (value: string | undefined, fallback: string[] = []) => {
  const items = (value ?? "").split(",").map((m) => m.trim()).filter(Boolean);
  return items.length ? items : fallback;
};

export function providersFromEnv(env: NodeJS.ProcessEnv): Providers {
  const custom: CustomProvider[] = [];
  if (env.TFY_API_KEY && env.TFY_BASE_URL) custom.push({ name: GATEWAY_PROVIDER, baseUrl: env.TFY_BASE_URL.replace(/\/+$/, ""), apiKey: env.TFY_API_KEY, models: [...new Set([...DEFAULT_GATEWAY_MODELS, ...list(env.TFY_MODELS)])] });
  if (env.OPENROUTER_API_KEY && list(env.OPENROUTER_MODELS).length)
    custom.push({ name: "openrouter", baseUrl: (env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1").replace(/\/+$/, ""), apiKey: env.OPENROUTER_API_KEY, models: list(env.OPENROUTER_MODELS) });
  if (env.TW_MODAL_BASE_URL && list(env.TW_MODAL_MODELS).length)
    custom.push({ name: "modal", baseUrl: env.TW_MODAL_BASE_URL.replace(/\/+$/, ""), apiKey: env.TW_MODAL_API_KEY ?? "", models: list(env.TW_MODAL_MODELS) });
  return {
    anthropicKey: env.ANTHROPIC_API_KEY ?? env.CLAUDE_KEY ?? "",
    openaiKey: env.OPENAI_API_KEY ?? "",
    openaiModels: list(env.OPENAI_MODELS),
    custom,
  };
}

export const hasModelKey = (p: Providers) => Boolean(p.anthropicKey || p.openaiKey || p.custom.length);

export async function registerCustom(tf: TrueForge, p: CustomProvider): Promise<string[]> {
  const models = [...new Set(p.models)].map((modelId) => ({ modelId, name: modelName(modelId), properties: { contextLength: 200000, maxOutputTokens: 16384 } }));
  await tf.settings.modelProviders.createOrUpdate({
    manifest: { type: "custom", name: p.name, baseUrl: p.baseUrl, auth: { apiKey: p.apiKey }, models } as TrueForgeApi.ModelProviderManifest,
  });
  return models.map((m) => `${p.name}/${m.name}`);
}

async function registerCatalog(tf: TrueForge, type: "anthropic" | "openai", apiKey: string, want: string[]): Promise<string[]> {
  const catalog = (await tf.catalogs.modelProviders.list()).data.find((p) => p.type === type);
  const models = (catalog && "models" in catalog ? catalog.models : [])
    .filter((m) => !want.length || want.includes(m.modelId))
    .map(({ modelId, name, properties }) => ({ modelId, name, properties }));
  if (!models.length) throw new Error(`No ${type} models found in the TrueForge catalog`);
  await tf.settings.modelProviders.createOrUpdate({ manifest: { type, auth: { apiKey }, models } as TrueForgeApi.ModelProviderManifest });
  return models.map((m) => `${type}/${m.name ?? m.modelId}`);
}

export async function registerProviders(tf: TrueForge, p: Providers, log: (line: string) => void): Promise<void> {
  if (p.anthropicKey) log(`provider anthropic: ${(await registerCatalog(tf, "anthropic", p.anthropicKey, ANTHROPIC_MODELS)).join(", ")}`);
  if (p.openaiKey) log(`provider openai: ${(await registerCatalog(tf, "openai", p.openaiKey, p.openaiModels)).join(", ")}`);
  for (const c of p.custom) log(`provider ${c.name}: ${(await registerCustom(tf, c)).join(", ")}`);
}
