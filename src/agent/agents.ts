import { readFileSync } from "node:fs";
import type { TrueForgeApi } from "@truefoundry/trueforge-sdk";
import { GATED_TOOLS } from "../mcp/tools.ts";

export const MCP_SERVER_NAME = "kar-nirnay";

export const AGENT_NAMES = {
  desk: "kar-nirnay-desk",
  batch: "kar-nirnay-batch",
  watcher: "kar-nirnay-watcher",
} as const;

export const SCHEDULE_NAME = "kar-nirnay-deadline-watch";

const READ_TOOLS = [
  "list_cases", "load_case", "reconcile_tds", "reconcile_income", "replay_intimation", "decide_actions",
  "draft_document", "get_source_rows", "verify_text", "batch_triage", "get_playbook", "audit_log",
];

const instructions = (name: string) => readFileSync(new URL(`./instructions/${name}.md`, import.meta.url), "utf8");

function spec(model: string, prompt: string, mcp: TrueForgeApi.McpServer, extra: TrueForgeApi.RuntimeConfig = {}): TrueForgeApi.AgentSpec {
  return {
    model: { type: "fixed", name: model, params: { temperature: 0, parallelToolCalls: false } },
    instructions: prompt,
    mcpServers: [mcp],
    config: {
      iterationLimit: 40,
      generativeUi: { enabled: true },
      askUserQuestions: { enabled: true },
      dynamicSubAgents: { enabled: false },
      sandbox: { enabled: false },
      webSearch: { enabled: false },
      memory: { enabled: false },
      ...extra,
    },
  };
}

export function agentSpecs(model: string): { name: string; description: string; manifest: TrueForgeApi.AgentSpec }[] {
  return [
    {
      name: AGENT_NAMES.desk,
      description: "Kar Nirnay: reads a 143(1) intimation, demand or nudge, decides the remedy and acts on a mock portal with your approval.",
      manifest: spec(model, instructions("desk"), {
        name: MCP_SERVER_NAME,
        enableTools: ["@all"],
        preloadTools: [...READ_TOOLS, ...GATED_TOOLS],
        requireApprovalForTools: [...GATED_TOOLS, "@write", "@destructive"],
      }),
    },
    {
      name: AGENT_NAMES.batch,
      description: "Kar Nirnay CA desk: triages every client case with sub-agents. Analysis only; action tools are disabled.",
      manifest: spec(
        model,
        instructions("batch"),
        { name: MCP_SERVER_NAME, enableTools: ["@all"], disableTools: [...GATED_TOOLS], preloadTools: READ_TOOLS, requireApprovalForTools: ["@write", "@destructive"] },
        { dynamicSubAgents: { enabled: true }, iterationLimit: 80 },
      ),
    },
    {
      name: AGENT_NAMES.watcher,
      description: "Kar Nirnay deadline watcher for the daily schedule. Read-only.",
      manifest: spec(
        model,
        instructions("watcher"),
        { name: MCP_SERVER_NAME, enableTools: ["batch_triage", "decide_actions", "get_playbook"], preloadTools: ["batch_triage"], requireApprovalForTools: ["@write", "@destructive"] },
        { askUserQuestions: { enabled: false } },
      ),
    },
  ];
}
