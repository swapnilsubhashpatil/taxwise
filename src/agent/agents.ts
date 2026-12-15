import { readFileSync } from "node:fs";
import type { TrueForgeApi } from "@truefoundry/trueforge-sdk";
import { GATED_TOOLS } from "../mcp/tools.ts";

export const MCP_SERVER_NAME = "taxwise";

export const AGENT_NAMES = {
  desk: "taxwise-desk",
  batch: "taxwise-batch",
  watcher: "taxwise-watcher",
} as const;

export const SCHEDULE_NAME = "taxwise-deadline-watch";

const READ_TOOLS = [
  "analyse_case",
  "list_cases", "load_case", "reconcile_tds", "reconcile_income", "replay_intimation", "decide_actions",
  "draft_document", "get_source_rows", "verify_text", "batch_triage", "get_playbook", "audit_log",
];

const DESK_TOOLS = ["analyse_case", "decide_actions", "draft_document", "get_source_rows", "verify_text"];

const instructions = (name: string) => readFileSync(new URL(`./instructions/${name}.md`, import.meta.url), "utf8");

export interface ModelOptions {
  effort?: string | null;
  parallelReads?: boolean;
}

const NO_SAMPLING = /claude-(sonnet|haiku|opus)-5-5|claude-fable|gpt-6|\bo\d/i;

export function modelParams(model: string, o: ModelOptions = {}): TrueForgeApi.ModelParams {
  return {
    parallelToolCalls: o.parallelReads ?? false,
    ...(NO_SAMPLING.test(model) ? {} : { temperature: 0 }),
    ...(o.effort ? { reasoningEffort: o.effort } : {}),
  };
}

function spec(model: string, prompt: string, mcp: TrueForgeApi.McpServer, extra: TrueForgeApi.RuntimeConfig = {}, o: ModelOptions = {}): TrueForgeApi.AgentSpec {
  return {
    model: { type: "fixed", name: model, params: modelParams(model, o) },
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

export function agentSpecs(model: string, o: ModelOptions = {}): { name: string; description: string; manifest: TrueForgeApi.AgentSpec }[] {
  return [
    {
      name: AGENT_NAMES.desk,
      description: "Taxwise: reads a 143(1) intimation, demand or nudge, decides the remedy and acts on a mock portal with your approval.",
      manifest: spec(model, instructions("desk"), {
        name: MCP_SERVER_NAME,
        enableTools: ["@all"],
        preloadTools: [...DESK_TOOLS, ...GATED_TOOLS],
        requireApprovalForTools: [...GATED_TOOLS, "@write", "@destructive"],
      }, {}, o),
    },
    {
      name: AGENT_NAMES.batch,
      description: "Taxwise CA desk: triages every client case with sub-agents. Analysis only; action tools are disabled.",
      manifest: spec(
        model,
        instructions("batch"),
        { name: MCP_SERVER_NAME, enableTools: ["@all"], disableTools: [...GATED_TOOLS], preloadTools: READ_TOOLS, requireApprovalForTools: ["@write", "@destructive"] },
        { dynamicSubAgents: { enabled: true }, iterationLimit: 80 },
        o,
      ),
    },
    {
      name: AGENT_NAMES.watcher,
      description: "Taxwise deadline watcher for the daily schedule. Read-only.",
      manifest: spec(
        model,
        instructions("watcher"),
        { name: MCP_SERVER_NAME, enableTools: ["batch_triage", "decide_actions", "get_playbook"], preloadTools: ["batch_triage"], requireApprovalForTools: ["@write", "@destructive"] },
        { askUserQuestions: { enabled: false } },
        o,
      ),
    },
  ];
}
