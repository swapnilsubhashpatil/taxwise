import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { ToolDefinition } from "./tools.ts";

export interface McpServerOptions {
  host: string;
  port: number;
  token: string;
  tools: ToolDefinition[];
  log: (line: string) => void;
  onReset?: () => Promise<void>;
}

const MAX_BODY_BYTES = 1024 * 1024;

export async function startMcpServer(options: McpServerOptions): Promise<{ url: string; close(): Promise<void> }> {
  const expected = Buffer.from(`Bearer ${options.token}`);
  const authorized = (header: string | undefined) => {
    if (!header) return false;
    const given = Buffer.from(header);
    return given.length === expected.length && timingSafeEqual(given, expected);
  };

  const buildServer = () => {
    const server = new McpServer({ name: "kar-nirnay", version: "0.1.0" });
    for (const tool of options.tools) {
      server.registerTool(
        tool.name,
        { title: tool.title, description: tool.description, inputSchema: tool.inputSchema, annotations: tool.annotations },
        async (args: Record<string, unknown>) => {
          const started = Date.now();
          try {
            const result = await tool.run(args);
            options.log(`${tool.name} ok ${Date.now() - started}ms`);
            return { content: [{ type: "text" as const, text: typeof result === "string" ? result : JSON.stringify(result, null, 1) }] };
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            options.log(`${tool.name} failed: ${message}`);
            return { content: [{ type: "text" as const, text: `Error: ${message}` }], isError: true };
          }
        },
      );
    }
    return server;
  };

  const httpServer = http.createServer(async (request, response) => {
    try {
      if (request.url === "/health") {
        response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ok: true, tools: options.tools.length }));
        return;
      }
      if (request.url === "/admin/reset" && request.method === "POST" && options.onReset) {
        if (!authorized(request.headers.authorization)) {
          response.writeHead(401).end();
          return;
        }
        await options.onReset();
        options.log("desk reset: plans and ledger cleared");
        response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ok: true }));
        return;
      }
      if (!request.url?.startsWith("/mcp")) {
        response.writeHead(404).end();
        return;
      }
      if (!authorized(request.headers.authorization)) {
        response.writeHead(401).end();
        return;
      }
      const body = await readJsonBody(request);
      const server = buildServer();
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      response.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(request, response, body);
    } catch (error) {
      options.log(`request failed: ${error instanceof Error ? error.message : String(error)}`);
      if (!response.headersSent) response.writeHead(500).end();
    }
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(options.port, options.host, resolve);
  });
  return {
    url: `http://${options.host}:${options.port}/mcp`,
    close: () => new Promise<void>((resolve) => httpServer.close(() => resolve())),
  };
}

async function readJsonBody(request: http.IncomingMessage): Promise<unknown> {
  if (request.method !== "POST") return undefined;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new Error("Request body too large");
    chunks.push(chunk as Buffer);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : undefined;
}
