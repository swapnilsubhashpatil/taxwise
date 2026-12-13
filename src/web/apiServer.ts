import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { formatInr } from "../domain/money.ts";
import { argsInRupees } from "../engine/decide.ts";
import { REASON_LABEL, REASON_TEXT } from "../engine/reasonCodes.ts";
import { AGENT_NAMES } from "../agent/agents.ts";
import { maskPan } from "../parsers/assembleCase.ts";
import type { Desk } from "../mcp/desk.ts";
import type { SessionHub } from "./sessionHub.ts";

export interface ApiServerOptions {
  trueforgeUrl: string;
  mcpHealthUrl: string;
  model: string;
  host: string;
  port: number;
  desk: Desk;
  hub: SessionHub;
  staticDir: string;
  log: (line: string) => void;
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".png": "image/png",
};

const money = (v: { value: number; refs: string[] }) => ({ rupees: v.value / 100, inr: formatInr(v.value), refs: v.refs });

export async function startApiServer(o: ApiServerOptions): Promise<{ url: string; close(): Promise<void> }> {
  const json = (res: http.ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
  };

  const caseSummary = async (id: string) => {
    const { analysis, model } = await o.desk.analyse(id);
    const p = analysis.plan;
    return {
      caseId: id,
      taxpayer: model.filed ? { name: model.filed.name, pan: maskPan(model.filed.pan), regime: model.filed.regime } : null,
      verdict: p.verdict,
      headline: p.headline,
      decisionRows: p.decisionRows,
      demand: money(p.money.demand),
      atStake: formatInr(Math.max(p.money.demand.value, p.correction?.current?.totalCost ?? 0)),
      nextDeadline: p.steps.map((s) => s.deadline).filter((d): d is string => Boolean(d)).sort()[0] ?? null,
      steps: p.steps.length,
    };
  };

  const caseDetail = async (id: string) => {
    const { analysis, model, files } = await o.desk.analyse(id);
    const p = analysis.plan;
    const done = await o.desk.ledger.forCase(id);
    return {
      ...(await caseSummary(id)),
      asOf: model.asOf,
      files: files.map((f) => ({ name: f.name, text: f.text })),
      issues: model.issues,
      reasons: p.reasons.map((r) => ({ code: r, label: REASON_LABEL[r], text: REASON_TEXT[r] })),
      money: Object.fromEntries(Object.entries(p.money).map(([k, v]) => [k, money(v)])),
      notes: p.notes,
      questions: p.questions,
      stopReasons: p.stopReasons,
      steps: p.steps.map((s) => ({ ...s, args: argsInRupees(s.args), done: done.find((e) => e.stepId === s.id) ?? null })),
      variances: (analysis.replay?.variances ?? []).map((v) => ({
        row: v.label,
        filed: money(v.taxpayer),
        cpc: money(v.cpc),
        engine: money(v.engine),
        reasons: v.reasons.map((r) => ({ code: r, label: REASON_LABEL[r] })),
      })),
      tds: analysis.tds.byTan.map((t) => ({ tan: t.tan, name: t.name, claimed: money(t.claimed), creditable26as: money(t.creditable26as), form16: t.form16Deducted && money(t.form16Deducted), shortfall: money(t.shortfall), reason: REASON_LABEL[t.reason] })),
      income: analysis.income.lines.map((l) => ({ category: l.category, ais: money(l.ais), filed: money(l.filed), underReported: money(l.underReported) })),
      correction: p.correction && {
        current: p.correction.current?.label ?? null,
        timeline: p.correction.timeline.map((t) => ({ label: t.label, from: t.from, until: t.until, total: t.totalCost / 100, current: t === p.correction!.current })),
      },
    };
  };

  const readBody = async (req: http.IncomingMessage): Promise<Record<string, unknown>> => {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > 64 * 1024) throw new Error("Body too large");
      chunks.push(chunk as Buffer);
    }
    return chunks.length ? (JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>) : {};
  };

  const serveStatic = async (res: http.ServerResponse, urlPath: string) => {
    const root = resolve(o.staticDir);
    const safe = normalize(urlPath).replace(/^([/\\])+/, "");
    let file = resolve(join(root, safe));
    if (!file.startsWith(root)) return json(res, 404, { error: "Not found" });
    let body: Buffer;
    try {
      body = await readFile(file);
    } catch {
      file = join(root, "index.html");
      try {
        body = await readFile(file);
      } catch {
        res.writeHead(200, { "content-type": "text/plain" }).end("Console is not built. Run: npm run console:build");
        return;
      }
    }
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" }).end(body);
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);
    try {
      if (parts[0] !== "api") return await serveStatic(res, url.pathname === "/" ? "index.html" : url.pathname);

      if (req.method === "GET" && url.pathname === "/api/health") {
        const probe = (u: string) => fetch(u, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok).catch(() => false);
        const [trueforge, mcp] = await Promise.all([probe(`${o.trueforgeUrl}/healthz`), probe(o.mcpHealthUrl)]);
        return json(res, 200, { trueforge, mcp, model: o.model, trueforgeUrl: o.trueforgeUrl.replace("127.0.0.1", "localhost"), cases: (await o.desk.listCases()).length });
      }
      if (req.method === "GET" && url.pathname === "/api/overview") {
        const ids = await o.desk.listCases();
        const cases = [];
        for (const id of ids) cases.push(await caseSummary(id));
        const ledger = await o.desk.ledger.all();
        return json(res, 200, { cases, actions: ledger.length, integrity: await o.desk.ledger.verify(), agents: AGENT_NAMES });
      }
      if (req.method === "GET" && parts[1] === "cases" && parts[2]) return json(res, 200, await caseDetail(parts[2]));
      if (req.method === "GET" && url.pathname === "/api/ledger") return json(res, 200, { integrity: await o.desk.ledger.verify(), entries: await o.desk.ledger.all() });
      if (req.method === "POST" && url.pathname === "/api/reset") {
        await o.desk.reset();
        return json(res, 200, { ok: true });
      }
      if (req.method === "GET" && url.pathname === "/api/sessions") return json(res, 200, o.hub.list());
      if (req.method === "POST" && url.pathname === "/api/sessions") {
        const body = await readBody(req);
        const agent = body.agent === "batch" ? AGENT_NAMES.batch : AGENT_NAMES.desk;
        const caseId = typeof body.caseId === "string" ? body.caseId : null;
        const prompt = typeof body.prompt === "string" && body.prompt.trim() ? body.prompt.trim() : caseId ? `Case ${caseId}: what should I do about this? Take the actions you recommend.` : "Triage all my client cases and tell me what needs attention first.";
        return json(res, 201, await o.hub.start(agent, prompt, caseId));
      }
      if (parts[1] === "sessions" && parts[2]) {
        const id = parts[2];
        if (req.method === "GET" && parts[3] === "stream") {
          res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
          const unsubscribe = o.hub.subscribe(id, (s) => res.write(`data: ${JSON.stringify(s)}\n\n`));
          const keepAlive = setInterval(() => res.write(": ping\n\n"), 15000);
          req.on("close", () => {
            clearInterval(keepAlive);
            unsubscribe();
          });
          return;
        }
        if (req.method === "GET" && !parts[3]) {
          const s = o.hub.get(id);
          return s ? json(res, 200, s) : json(res, 404, { error: "Unknown session" });
        }
        const body = await readBody(req);
        if (req.method === "POST" && parts[3] === "approve") {
          await o.hub.approve(id, String(body.toolCallId), body.allow === true, typeof body.reason === "string" ? body.reason : undefined);
          return json(res, 200, { ok: true });
        }
        if (req.method === "POST" && parts[3] === "answer") {
          await o.hub.answer(id, String(body.toolCallId), String(body.content ?? ""));
          return json(res, 200, { ok: true });
        }
        if (req.method === "POST" && parts[3] === "cancel") {
          await o.hub.cancel(id);
          return json(res, 200, { ok: true });
        }
      }
      return json(res, 404, { error: "Not found" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      o.log(`${req.method} ${url.pathname} failed: ${message}`);
      if (!res.headersSent) json(res, 500, { error: message });
    }
  });

  await new Promise<void>((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(o.port, o.host, resolveListen);
  });
  return { url: `http://${o.host === "127.0.0.1" ? "localhost" : o.host}:${o.port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}
