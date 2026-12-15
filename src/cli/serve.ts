import { config } from "../config.ts";
import { Desk } from "../mcp/desk.ts";
import { startMcpServer } from "../mcp/httpServer.ts";
import { buildTools } from "../mcp/tools.ts";

const cfg = config();
if (!cfg.mcpToken) {
  console.error("TW_MCP_TOKEN is not set. Copy .env.example to .env and set it.");
  process.exit(1);
}
const desk = new Desk(cfg.casesDir, cfg.ledgerPath, cfg.asOf, { uploadsRoot: cfg.uploadsDir, libraryRoot: cfg.libraryDir });
const tools = buildTools(desk);
const server = await startMcpServer({
  host: cfg.mcpHost,
  port: cfg.mcpPort,
  token: cfg.mcpToken,
  tools,
  onReset: () => desk.reset(),
  log: (line) => console.log(`[mcp] ${new Date().toISOString().slice(11, 19)} ${line}`),
});
console.log(`Taxwise MCP server on ${server.url} (${tools.length} tools, cases from ${cfg.casesDir}, as of ${cfg.asOf()})`);
