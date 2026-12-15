import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { harnessError, setupTrueForge } from "../agent/setup.ts";
import { hasModelKey } from "../agent/providers.ts";
import { config } from "../config.ts";
import { Desk } from "../mcp/desk.ts";
import { startMcpServer } from "../mcp/httpServer.ts";
import { buildTools } from "../mcp/tools.ts";
import { startApiServer } from "../web/apiServer.ts";
import { SessionHub } from "../web/sessionHub.ts";

const cfg = config();
const log = (scope: string) => (line: string) => console.log(`[${scope}] ${line}`);
const missing = [!cfg.mcpToken && "TW_MCP_TOKEN", !hasModelKey(cfg.providers) && "a model key (ANTHROPIC_API_KEY, OPENAI_API_KEY, TFY_API_KEY + TFY_BASE_URL, ...)"].filter(Boolean);
if (missing.length) {
  console.error(`Missing in .env: ${missing.join(", ")}. Copy .env.example to .env and fill it in.`);
  process.exit(1);
}

const desk = new Desk(cfg.casesDir, cfg.ledgerPath, cfg.asOf, { uploadsRoot: cfg.uploadsDir, libraryRoot: cfg.libraryDir });
const mcp = await startMcpServer({ host: cfg.mcpHost, port: cfg.mcpPort, token: cfg.mcpToken, tools: buildTools(desk), log: log("mcp"), onReset: () => desk.reset() });
log("mcp")(`listening on ${mcp.url}`);

const port = new URL(cfg.trueforgeUrl).port || "8790";
mkdirSync(".data", { recursive: true });
const cli = createRequire(import.meta.url).resolve("@truefoundry/trueforge/dist/cli.js");
const harness = spawn(process.execPath, [cli, "--port", port], {
  stdio: ["ignore", "inherit", "inherit"],
  windowsHide: true,
  env: {
    ...process.env,
    HOST: "127.0.0.1",
    PORT: port,
    SQLITE_PATH: resolve(".data/trueforge.sqlite"),
    OUTBOUND_URL_ALLOWED_HOSTS: JSON.stringify(["localhost", "127.0.0.1"]),
    NODE_OPTIONS: "--dns-result-order=ipv4first",
  },
});

const shutdown = async () => {
  harness.kill();
  await mcp.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
harness.on("exit", (code) => {
  console.error(`TrueForge exited (${code}).`);
  void mcp.close().then(() => process.exit(code ?? 1));
});

const deadline = Date.now() + 90_000;
while (Date.now() < deadline) {
  const ok = await fetch(`${cfg.trueforgeUrl}/healthz`).then((r) => r.ok).catch(() => false);
  if (ok) break;
  await new Promise((r) => setTimeout(r, 1000));
}

try {
  await setupTrueForge({ trueforgeUrl: cfg.trueforgeUrl, mcpUrl: mcp.url, mcpToken: cfg.mcpToken, providers: cfg.providers, model: cfg.model, effort: cfg.effort, log: log("setup") });
  const consoleServer = await startApiServer({ trueforgeUrl: cfg.trueforgeUrl, mcpHealthUrl: `http://${cfg.mcpHost}:${cfg.mcpPort}/health`, model: cfg.model, host: "127.0.0.1", port: cfg.consolePort, desk, hub: new SessionHub(cfg.trueforgeUrl, cfg.runsPath), staticDir: "console/dist", log: log("console") });
  console.log(`\nTaxwise console: ${consoleServer.url}`);
  console.log(`\nTaxwise is ready. Open ${cfg.trueforgeUrl.replace("127.0.0.1", "localhost")} and pick the agent taxwise-desk.`);
  console.log(`Try: "Case employer-default: what should I do about this intimation?"\n`);
} catch (error) {
  console.error(`Setup failed: ${harnessError(error)}`);
  await shutdown();
}
