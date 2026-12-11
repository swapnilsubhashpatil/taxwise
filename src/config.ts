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
    if (m && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
  }
}

export function config() {
  loadEnv();
  const env = process.env;
  return {
    mcpHost: "127.0.0.1",
    mcpPort: Number(env.KN_MCP_PORT ?? 8765),
    mcpToken: env.KN_MCP_TOKEN ?? "",
    casesDir: env.KN_CASES_DIR ?? "cases/samples",
    ledgerPath: env.KN_LEDGER_PATH ?? ".data/portal-ledger.json",
    asOf: () => env.KN_AS_OF ?? new Date().toISOString().slice(0, 10),
    trueforgeUrl: env.TRUEFORGE_BASE_URL ?? "http://127.0.0.1:8790",
    anthropicKey: env.ANTHROPIC_API_KEY ?? env.CLAUDE_KEY ?? "",
    model: env.KN_MODEL ?? "anthropic/claude-sonnet-5-5",
  };
}
