import { useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import { Dropdown } from "../../components/Dropdown.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import { api, type AgentInfo, type AgentKey, type Overview } from "../../lib/api.ts";
import { AGENT_LABEL, errorText } from "../../lib/format.ts";
import { useResource, type Resource } from "../../state/useResource.ts";
import { caseHref, runHref } from "../../state/useRoute.ts";

const WHAT: Record<AgentKey, string> = {
  desk: "Works one case end to end: reads the documents, checks every figure, decides, drafts and acts. Every action waits for your approval.",
  batch: "Checks every case on the desk at once, with one sub-agent per flagged case, and writes a brief for each. It cannot act.",
  watcher: "The agent behind the daily schedule. Lists every deadline in the next 7 days. Read-only; nobody needs to be watching.",
};

const ACTION_LABEL: Record<string, string> = {
  send_employer_email: "Email the employer",
  submit_ais_feedback: "Submit AIS feedback",
  respond_outstanding_demand: "Respond to the demand",
  file_rectification: "File a rectification",
  pay_challan: "Pay tax by challan",
  file_return: "File a revised or updated return",
};

const cronText = (cron: string | null, tz: string | null) => {
  const m = cron ? /^(\d+) (\d+) \* \* \*$/.exec(cron) : null;
  return m ? `Every day at ${m[2]!.padStart(2, "0")}:${m[1]!.padStart(2, "0")}${tz ? ` (${tz})` : ""}` : (cron ?? "Not set");
};

function AgentCard({ agent, overview }: { agent: AgentInfo; overview: Overview | null }) {
  const cases = overview?.cases ?? [];
  const [caseId, setCaseId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const s = await api.startSession(agent.key === "desk" ? { agent: "desk", caseId } : { agent: agent.key });
      location.hash = agent.key === "desk" ? caseHref(caseId) : agent.key === "batch" ? "#/triage" : runHref(s.id);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <article className="flex flex-col rounded-card border border-line">
      <div className="space-y-3 border-b border-line p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xl leading-[26px]">
            <Icon name="agent" size={20} className="text-hushed" />
            {AGENT_LABEL[agent.name] ?? agent.name}
          </h2>
          <Badge tone={agent.canAct ? "accent" : "good"}>{agent.canAct ? "Acts with your approval" : "Read-only"}</Badge>
        </div>
        <p className="figure text-xs text-hushed">{agent.name}</p>
        <p className="text-sm text-text">{WHAT[agent.key]}</p>
      </div>
      <dl className="flex-1 space-y-3 p-5 text-sm">
        <div>
          <dt className="text-hushed">{agent.canAct ? "Asks you before" : "Cannot"}</dt>
          <dd className="mt-1 flex flex-wrap gap-1">
            {(agent.canAct ? agent.approvalTools : Object.keys(ACTION_LABEL)).map((t) => (
              <span key={t} className="rounded-[4px] bg-frame px-1.5 py-0.5 text-xs">{ACTION_LABEL[t] ?? t}</span>
            ))}
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-hushed">
          <span>{agent.subAgents ? "Runs sub-agents" : "No sub-agents"}</span>
          <span>{agent.askUser ? "Can ask you questions" : "Never asks"}</span>
          {agent.iterationLimit && <span>Up to {agent.iterationLimit} steps</span>}
        </div>
      </dl>
      <div className="space-y-3 border-t border-line p-5">
        {agent.key === "desk" && (
          <Dropdown
            label="Case"
            value={caseId}
            onChange={setCaseId}
            placeholder="Pick a case"
            options={cases.map((c) => ({ value: c.caseId, label: c.taxpayer?.name ?? c.caseId, hint: c.caseId }))}
          />
        )}
        <button type="button" className="btn btn-primary w-full" disabled={busy || (agent.key === "desk" && !caseId)} onClick={() => void run()}>
          <Icon name={busy ? "running" : "run"} />
          {agent.key === "desk" ? "Run on this case" : agent.key === "batch" ? "Triage every case" : "Run the watcher now"}
        </button>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      </div>
    </article>
  );
}

export function AgentsPage({ overview }: { overview: Resource<Overview> }) {
  const info = useResource(api.agents, "agents");
  const d = info.data;
  return (
    <main className="space-y-8 pb-24">
      <header className="max-w-[760px]">
        <h1 className="text-[34px] leading-[38px]">Agents</h1>
        <p className="mt-2 text-base text-hushed">Three TrueForge agents share the same tax tools. What each one may do is set on the agent, and the portal checks every action again on its own.</p>
      </header>
      {info.loading && !d && <Message icon="running">Loading the agents.</Message>}
      {info.error && !d && <Message icon="alert" tone="text-bad">Could not load the agents: {info.error}</Message>}
      {d && (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            {d.agents.map((a) => <AgentCard key={a.name} agent={a} overview={overview.data} />)}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-card border border-line p-5">
              <h2 className="flex items-center gap-2 text-base"><Icon name="deadline" size={16} className="text-hushed" />Schedule</h2>
              {d.schedule.found ? (
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4"><dt className="text-hushed">Name</dt><dd className="figure">{d.schedule.name}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-hushed">When</dt><dd>{cronText(d.schedule.cron, d.schedule.timezone)}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-hushed">Agent</dt><dd>{AGENT_LABEL["taxwise-watcher"]}</dd></div>
                  <div className="flex justify-between gap-4"><dt className="text-hushed">State</dt><dd><Badge tone={d.schedule.status === "active" ? "good" : "neutral"}>{d.schedule.status === "paused" ? "Paused" : (d.schedule.status ?? "Unknown")}</Badge></dd></div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-hushed">The schedule is not visible right now. It is created by <code className="figure">npm start</code>.</p>
              )}
              <p className="mt-3 text-xs text-hushed">Kept paused so nothing runs unattended during a demo. Use Run the watcher now to see what it would report.</p>
            </section>
            <section className="rounded-card border border-line p-5">
              <h2 className="flex items-center gap-2 text-base"><Icon name="cost" size={16} className="text-hushed" />Model and price</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-4"><dt className="text-hushed">Model, through TrueForge</dt><dd className="figure">{d.model}</dd></div>
                {d.price ? (
                  <>
                    <div className="flex justify-between gap-4"><dt className="text-hushed">Input</dt><dd className="figure">${d.price.input} per million tokens</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-hushed">Cached input</dt><dd className="figure">${d.price.cacheRead} per million tokens</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-hushed">Output</dt><dd className="figure">${d.price.output} per million tokens</dd></div>
                  </>
                ) : (
                  <p className="text-hushed">No list price known for this model, so runs show tokens only.</p>
                )}
              </dl>
              <p className="mt-3 text-xs text-hushed">List prices as of {d.pricesAsOf}. Money is never computed by the model; it only reads engine output.</p>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
