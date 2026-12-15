import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { TrueForge } from "@truefoundry/trueforge-sdk";
import { formatInr } from "../domain/money.ts";
import { argsInRupees } from "../engine/decide.ts";
import { REASON_LABEL, REASON_TEXT } from "../engine/reasonCodes.ts";
import { agentSpecs, AGENT_NAMES, SCHEDULE_NAME } from "../agent/agents.ts";
import { buildCaseFiles } from "../casegen/buildCase.ts";
import { caseSpecSchema } from "../casegen/caseSpec.ts";
import { MAX_FILE_BYTES } from "../io/caseDirectory.ts";
import { DOC_KINDS, DOC_LABEL, kindFromName, placeFiles, type DocKind, type IncomingFile, type PlacedFile } from "../io/sniff.ts";
import { maskPan } from "../parsers/assembleCase.ts";
import { GATED_TOOLS } from "../mcp/tools.ts";
import { isCaseId, type Desk } from "../mcp/desk.ts";
import { costUsd, PRICES_AS_OF, priceFor } from "./cost.ts";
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

const MAX_FILES = 15;
const SMALL_BODY = 64 * 1024;
const UPLOAD_BODY = 8 * 1024 * 1024;
const WATCHER_PROMPT = "Check every case for deadlines within 7 days and report them.";

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const bad = (message: string) => new HttpError(400, message);

const asBadRequest = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw bad(error instanceof Error ? error.message : String(error));
  }
};

const money = (v: { value: number; refs: string[] }) => ({ rupees: v.value / 100, inr: formatInr(v.value), refs: v.refs });

function incomingFiles(body: Record<string, unknown>): IncomingFile[] {
  const raw = body.files;
  if (!Array.isArray(raw) || raw.length === 0) throw bad("Send at least one document");
  if (raw.length > MAX_FILES) throw bad(`At most ${MAX_FILES} documents per case`);
  return raw.map((f, i) => {
    const file = f as Record<string, unknown>;
    if (typeof file.name !== "string" || !file.name.trim() || file.name.length > 200) throw bad(`Document ${i + 1} has no valid name`);
    if (typeof file.text !== "string") throw bad(`${file.name} is not a text document`);
    if (Buffer.byteLength(file.text) > MAX_FILE_BYTES) throw bad(`${file.name} is larger than 2 MB`);
    if (file.text.includes("\u0000")) throw bad(`${file.name} is a binary file; Taxwise reads text exports only`);
    const kind = file.kind === undefined || file.kind === null ? undefined : String(file.kind);
    if (kind !== undefined && !DOC_KINDS.includes(kind as DocKind)) throw bad(`Unknown document type "${kind}"`);
    return { name: file.name.trim(), text: file.text, kind: kind as DocKind | undefined };
  });
}

interface Intake {
  placed: PlacedFile[];
  unknown: string[];
  duplicates: string[];
  fromSpec: { caseId: string } | null;
}

function intake(files: IncomingFile[]): Intake {
  const { placed, unknown, duplicates } = placeFiles(files);
  const spec = placed.find((p) => p.kind === "spec");
  if (!spec) return { placed, unknown, duplicates, fromSpec: null };
  let json: unknown;
  try {
    json = JSON.parse(spec.text);
  } catch {
    throw bad("The case spec is not valid JSON");
  }
  const parsed = caseSpecSchema.safeParse(json);
  if (!parsed.success) throw bad(`The case spec is not valid: ${parsed.error.issues.slice(0, 4).map((i) => `${i.path.join(".") || "spec"}: ${i.message}`).join("; ")}`);
  const generated: PlacedFile[] = buildCaseFiles(parsed.data).map((f) => ({ originalName: spec.originalName, name: f.name, kind: kindFromName(f.name) ?? "nudge", text: f.text }));
  const extras = placed.filter((p) => p.kind !== "spec");
  const merged = [...generated.filter((g) => !extras.some((e) => e.name === g.name)), ...extras, spec];
  return { placed: merged, unknown, duplicates, fromSpec: { caseId: parsed.data.caseId } };
}

const caseFilesOf = (placed: PlacedFile[]) => placed.map((p) => ({ name: p.name, text: p.text, originalName: p.originalName }));

export async function startApiServer(o: ApiServerOptions): Promise<{ url: string; close(): Promise<void> }> {
  const tf = new TrueForge({ baseUrl: o.trueforgeUrl, timeoutInSeconds: 10, maxRetries: 0 });
  const allowedOrigins = new Set([`http://localhost:${o.port}`, `http://127.0.0.1:${o.port}`, "http://localhost:5173", "http://127.0.0.1:5173"]);

  const json = (res: http.ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" }).end(JSON.stringify(body));
  };

  const lastRunByCase = () => {
    const map = new Map<string, { id: string; status: string; startedAt: number }>();
    for (const r of o.hub.runs()) if (r.caseId && !map.has(r.caseId)) map.set(r.caseId, { id: r.id, status: r.status, startedAt: r.startedAt });
    return map;
  };

  const caseSummary = async (id: string, lastRuns = lastRunByCase()) => {
    const entry = await o.desk.entry(id);
    const meta = await o.desk.meta(id);
    const common = { caseId: id, source: entry.source, title: meta?.title ?? null, lastRun: lastRuns.get(id) ?? null };
    try {
      const { analysis, model, files } = await o.desk.analyse(id);
      const p = analysis.plan;
      return {
        ...common,
        taxpayer: model.filed ? { name: model.filed.name, pan: maskPan(model.filed.pan), regime: model.filed.regime } : null,
        stage: model.filed?.stage ?? null,
        verdict: p.verdict,
        headline: p.headline,
        decisionRows: p.decisionRows,
        demand: money(p.money.demand),
        atStake: formatInr(Math.max(p.money.demand.value, p.preFiling ? Math.max(p.money.disputed.value, p.money.agreed.value) : 0, p.correction?.current?.totalCost ?? 0)),
        atStakeRupees: Math.max(p.money.demand.value, p.preFiling ? Math.max(p.money.disputed.value, p.money.agreed.value) : 0, p.correction?.current?.totalCost ?? 0) / 100,
        nextDeadline: p.steps.map((s) => s.deadline).filter((d): d is string => Boolean(d)).sort()[0] ?? null,
        steps: p.steps.length,
        files: files.length,
        stopReasons: p.stopReasons,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        ...common,
        taxpayer: null,
        stage: null,
        verdict: "STOP" as const,
        headline: `Taxwise could not read this case: ${message}`,
        decisionRows: ["D0"],
        demand: { rupees: 0, inr: formatInr(0), refs: [] },
        atStake: formatInr(0),
        atStakeRupees: 0,
        nextDeadline: null,
        steps: 0,
        files: 0,
        stopReasons: [message],
      };
    }
  };

  const caseDetail = async (id: string) => {
    const summary = await caseSummary(id);
    const { analysis, model, files } = await o.desk.analyse(id);
    const p = analysis.plan;
    const done = await o.desk.ledger.forCase(id);
    const meta = await o.desk.meta(id);
    return {
      ...summary,
      asOf: model.asOf,
      files: files.map((f) => ({ name: f.name, text: f.text })),
      documents: files.map((f) => {
        const m = meta?.files.find((x) => x.name === f.name);
        return { name: f.name, originalName: m?.originalName ?? f.name, addedAt: m?.addedAt ?? null, replaced: m?.replaced?.length ?? 0, sha256: model.fileHashes[f.name] ?? null };
      }),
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
      preFiling: p.preFiling && {
        section: p.preFiling.section,
        deadline: p.preFiling.deadline,
        fixes: p.preFiling.fixes.map((f) => ({ code: f.code, label: REASON_LABEL[f.code], text: REASON_TEXT[f.code], what: f.what, drafted: money(f.drafted), corrected: money(f.corrected) })),
        ifFiledAsIs: { demand: money(p.preFiling.ifFiledAsIs.demand), refund: money(p.preFiling.ifFiledAsIs.refund), refundDrafted: money(p.preFiling.ifFiledAsIs.refundDrafted) },
        toPay: money(p.preFiling.corrected.toPay),
        refund: money(p.preFiling.corrected.refund),
        atRisk: money(p.preFiling.tdsAtRisk),
      },
      correction: p.correction && {
        current: p.correction.current?.label ?? null,
        timeline: p.correction.timeline.map((t) => ({ label: t.label, from: t.from, until: t.until, total: t.totalCost / 100, current: t === p.correction!.current })),
      },
    };
  };

  const preview = async (files: IncomingFile[], wantedId: string | null) => {
    const i = intake(files);
    const nameHint = i.fromSpec?.caseId ?? wantedId;
    const checked = o.desk.preview(nameHint ?? "new-case", caseFilesOf(i.placed));
    const filed = checked.model.filed;
    const suggested = await o.desk.freeId(nameHint ?? (filed ? filed.name : "new-case"));
    const p = checked.analysis.plan;
    return {
      intake: i,
      body: {
        caseId: suggested,
        fromSpec: i.fromSpec !== null,
        files: i.placed.filter((f) => f.name !== "spec.json").map((f) => ({ originalName: f.originalName, name: f.name, kind: f.kind, label: DOC_LABEL[f.kind], bytes: Buffer.byteLength(f.text), lines: f.text.split("\n").length })),
        unknown: i.unknown,
        duplicates: i.duplicates,
        check: {
          taxpayer: filed ? { name: filed.name, pan: maskPan(filed.pan) } : null,
          verdict: p.verdict,
          headline: p.headline,
          demand: money(p.money.demand),
          issues: checked.model.issues.map((x) => ({ code: x.code, severity: x.severity, message: x.message })),
          ready: !checked.model.issues.some((x) => x.severity === "stop"),
        },
      },
    };
  };

  const libraryList = async () => {
    const onDesk = new Set(await o.desk.listCases());
    const out = [];
    for (const item of await o.desk.library()) {
      const read = async (name: string) => JSON.parse(await readFile(join(item.dir, name), "utf8").catch(() => "{}")) as Record<string, unknown>;
      const [expected, spec] = await Promise.all([read("expected.json"), read("spec.json")]);
      const name = [spec.firstName, spec.lastName].filter((x) => typeof x === "string").join(" ") || null;
      out.push({ id: item.id, name, what: typeof expected.what === "string" ? expected.what : null, kind: expected.kind === "hard" ? "hard" : "normal", onDesk: onDesk.has(item.id) });
    }
    return out;
  };

  const agentsInfo = async () => {
    let schedule: { name: string; cron: string | null; timezone: string | null; status: string | null; found: boolean } = { name: SCHEDULE_NAME, cron: null, timezone: null, status: null, found: false };
    try {
      for await (const s of await tf.schedules.list()) {
        if (s.name !== SCHEDULE_NAME) continue;
        const m = (s as { manifest?: { cron?: string; timezone?: string; status?: string } }).manifest ?? {};
        schedule = { name: s.name, cron: m.cron ?? null, timezone: m.timezone ?? null, status: m.status ?? (s as { status?: string }).status ?? null, found: true };
      }
    } catch {
      schedule.found = false;
    }
    const gated = new Set<string>(GATED_TOOLS);
    return {
      model: o.model,
      price: priceFor(o.model),
      pricesAsOf: PRICES_AS_OF,
      schedule,
      agents: agentSpecs(o.model).map((a) => {
        const mcp = a.manifest.mcpServers?.[0] as { enableTools?: string[]; disableTools?: string[]; preloadTools?: string[]; requireApprovalForTools?: string[] } | undefined;
        const config = a.manifest.config as { dynamicSubAgents?: { enabled?: boolean }; askUserQuestions?: { enabled?: boolean }; iterationLimit?: number } | undefined;
        const disabled = mcp?.disableTools ?? [];
        const enabled = mcp?.enableTools?.includes("@all") ? null : (mcp?.enableTools ?? []);
        const canAct = GATED_TOOLS.some((t) => !disabled.includes(t) && (enabled === null || enabled.includes(t)));
        return {
          name: a.name,
          key: (Object.entries(AGENT_NAMES).find(([, v]) => v === a.name)?.[0] ?? a.name) as string,
          description: a.description,
          canAct,
          approvalTools: canAct ? (mcp?.requireApprovalForTools ?? []).filter((t) => gated.has(t)) : [],
          disabledTools: disabled,
          enabledTools: enabled,
          subAgents: config?.dynamicSubAgents?.enabled === true,
          askUser: config?.askUserQuestions?.enabled === true,
          iterationLimit: config?.iterationLimit ?? null,
        };
      }),
    };
  };

  const readBody = async (req: http.IncomingMessage, limit = SMALL_BODY): Promise<Record<string, unknown>> => {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > limit) throw new HttpError(413, "Upload too large");
      chunks.push(chunk as Buffer);
    }
    if (!chunks.length) return {};
    try {
      return JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
    } catch {
      throw bad("Body is not valid JSON");
    }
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
    const parts = url.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p));
    try {
      if (parts[0] !== "api") return await serveStatic(res, url.pathname === "/" ? "index.html" : url.pathname);

      if (req.method !== "GET") {
        const origin = req.headers.origin;
        if (origin && !allowedOrigins.has(origin)) throw new HttpError(403, "Requests from other sites are not allowed");
        if (req.method === "POST" && !String(req.headers["content-type"] ?? "").startsWith("application/json")) throw new HttpError(415, "Send JSON");
      }

      if (req.method === "GET" && url.pathname === "/api/health") {
        const probe = (u: string) => fetch(u, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok).catch(() => false);
        const [trueforge, mcp] = await Promise.all([probe(`${o.trueforgeUrl}/healthz`), probe(o.mcpHealthUrl)]);
        return json(res, 200, { trueforge, mcp, model: o.model, trueforgeUrl: o.trueforgeUrl.replace("127.0.0.1", "localhost"), cases: (await o.desk.listCases()).length });
      }
      if (req.method === "GET" && url.pathname === "/api/overview") {
        const ids = await o.desk.listCases();
        const lastRuns = lastRunByCase();
        const cases = [];
        for (const id of ids) cases.push(await caseSummary(id, lastRuns));
        const ledger = await o.desk.ledger.all();
        return json(res, 200, { cases, actions: ledger.length, integrity: await o.desk.ledger.verify(), agents: AGENT_NAMES, uploads: o.desk.uploadsRoot !== null });
      }

      if (parts[1] === "intake" && parts[2] === "preview" && req.method === "POST") {
        const body = await readBody(req, UPLOAD_BODY);
        const result = await asBadRequest(() => preview(incomingFiles(body), typeof body.caseId === "string" ? body.caseId : null));
        return json(res, 200, result.body);
      }

      if (parts[1] === "library") {
        if (req.method === "GET" && !parts[2]) return json(res, 200, await libraryList());
        if (req.method === "POST" && parts[2] && parts[3] === "import") {
          const caseId = await asBadRequest(() => o.desk.importFromLibrary(parts[2]!));
          o.log(`imported ${parts[2]} as ${caseId}`);
          return json(res, 201, { caseId });
        }
      }

      if (parts[1] === "cases") {
        if (req.method === "POST" && !parts[2]) {
          const body = await readBody(req, UPLOAD_BODY);
          const files = incomingFiles(body);
          const result = await asBadRequest(async () => {
            const { intake: i, body: checked } = await preview(files, typeof body.caseId === "string" ? body.caseId : null);
            const wanted = typeof body.caseId === "string" && body.caseId.trim() ? body.caseId.trim() : checked.caseId;
            if (!isCaseId(wanted)) throw bad("Case name: use lowercase letters, numbers and hyphens (up to 64)");
            const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 80) : (checked.check.taxpayer?.name ?? null);
            await o.desk.createCase(wanted, caseFilesOf(i.placed), { title, source: i.fromSpec ? "spec" : "uploaded" });
            return { caseId: wanted, check: checked.check };
          });
          o.log(`case ${result.caseId} added (${files.length} documents)`);
          return json(res, 201, result);
        }
        const id = parts[2];
        if (id && req.method === "GET" && !parts[3]) return json(res, 200, await caseDetail(id));
        if (id && req.method === "DELETE" && !parts[3]) {
          await asBadRequest(() => o.desk.deleteCase(id));
          o.log(`case ${id} deleted`);
          return json(res, 200, { ok: true });
        }
        if (id && parts[3] === "files") {
          if (req.method === "POST" && !parts[4]) {
            const body = await readBody(req, UPLOAD_BODY);
            const files = incomingFiles(body);
            const i = await asBadRequest(async () => intake(files));
            if (i.fromSpec) throw bad("A spec makes a new case. Use New case instead.");
            if (!i.placed.length) throw bad(`Taxwise did not recognise ${i.unknown.join(", ")}. Pick the document type and try again.`);
            await asBadRequest(() => o.desk.putFiles(id, caseFilesOf(i.placed)));
            o.log(`case ${id}: ${i.placed.map((p) => p.name).join(", ")} added or replaced`);
            return json(res, 200, { ok: true, files: i.placed.map((p) => ({ originalName: p.originalName, name: p.name, kind: p.kind })), unknown: i.unknown });
          }
          if (req.method === "DELETE" && parts[4]) {
            await asBadRequest(() => o.desk.removeFile(id, parts[4]!));
            return json(res, 200, { ok: true });
          }
        }
      }

      if (req.method === "GET" && url.pathname === "/api/ledger") return json(res, 200, { integrity: await o.desk.ledger.verify(), entries: await o.desk.ledger.all() });
      if (req.method === "POST" && url.pathname === "/api/reset") {
        await o.desk.reset();
        return json(res, 200, { ok: true });
      }
      if (req.method === "GET" && url.pathname === "/api/runs") {
        return json(res, 200, { model: o.model, pricesAsOf: PRICES_AS_OF, runs: o.hub.runs().map((r) => ({ ...r, costUsd: r.metrics?.costUsd ?? (r.model ? costUsd(r.model, r.metrics) : null), costSource: typeof r.metrics?.costUsd === "number" ? "gateway" : r.model ? "list price" : "unknown" })) });
      }
      if (req.method === "GET" && url.pathname === "/api/agents") return json(res, 200, await agentsInfo());

      if (req.method === "GET" && url.pathname === "/api/sessions") return json(res, 200, o.hub.list());
      if (req.method === "POST" && url.pathname === "/api/sessions") {
        const body = await readBody(req);
        const key = body.agent === "batch" || body.agent === "watcher" ? body.agent : "desk";
        const caseId = typeof body.caseId === "string" ? body.caseId : null;
        if (key === "desk" && !caseId) throw bad("Pick a case for the desk agent");
        if (caseId) await asBadRequest(() => o.desk.entry(caseId));
        const prompt =
          key === "watcher"
            ? WATCHER_PROMPT
            : key === "batch"
              ? "Triage all my client cases and tell me what needs attention first."
              : `Case ${caseId}: what should I do about this? Take the actions you recommend.`;
        return json(res, 201, await o.hub.start(AGENT_NAMES[key], prompt, key === "desk" ? caseId : null, o.model));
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
          await asBadRequest(() => o.hub.approve(id, String(body.toolCallId), body.allow === true, typeof body.reason === "string" ? body.reason : undefined));
          return json(res, 200, { ok: true });
        }
        if (req.method === "POST" && parts[3] === "answer") {
          await asBadRequest(() => o.hub.answer(id, String(body.toolCallId), String(body.content ?? "")));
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
      const status = error instanceof HttpError ? error.status : 500;
      if (status >= 500) o.log(`${req.method} ${url.pathname} failed: ${message}`);
      if (!res.headersSent) json(res, status, { error: message });
    }
  });

  await new Promise<void>((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(o.port, o.host, resolveListen);
  });
  return { url: `http://${o.host === "127.0.0.1" ? "localhost" : o.host}:${o.port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

