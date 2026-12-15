import { DEFAULT_MODEL, GATEWAY_PROVIDER, providersFromEnv } from "./agent/providers.ts";
import { readFileSync } from "node:fs";

export function loadEnv(path = ".env"): void {
  let text = "";
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    const value = m?.[2]!.replace(/^["']|["']$/g, "");
    if (m && value && process.env[m[1]!] === undefined) process.env[m[1]!] = value;
  }
}

export function config() {
  loadEnv();
  const env = process.env;
  return {
    mcpHost: "127.0.0.1",
    mcpPort: Number(env.TW_MCP_PORT ?? 8765),
    consolePort: Number(env.TW_CONSOLE_PORT ?? 8780),
    mcpToken: env.TW_MCP_TOKEN ?? "",
    casesDir: env.TW_CASES_DIR ?? "cases/samples",
    uploadsDir: env.TW_UPLOADS_DIR ?? ".data/cases",
    libraryDir: env.TW_LIBRARY_DIR ?? "cases/tests",
    runsPath: env.TW_RUNS_PATH ?? ".data/runs.json",
    ledgerPath: env.TW_LEDGER_PATH ?? ".data/portal-ledger.json",
    asOf: () => env.TW_AS_OF || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()),
    trueforgeUrl: env.TRUEFORGE_BASE_URL ?? "http://127.0.0.1:8790",
    anthropicKey: env.ANTHROPIC_API_KEY ?? env.CLAUDE_KEY ?? "",
    providers: providersFromEnv(env),
    effort: env.TW_EFFORT || null,
    model: env.TW_MODEL || (providersFromEnv(env).custom.some((p) => p.name === GATEWAY_PROVIDER) ? DEFAULT_MODEL.gateway : DEFAULT_MODEL.anthropic),
  };
}
