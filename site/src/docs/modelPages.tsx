import { models } from "../data";
import { Code, H2, List, Note, P, Pre, Table } from "./blocks";
import { doc } from "./docPage";

const usd = (n: number | null) => (n === null ? "n/a" : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(3)}`);
const h = models.headline;

export const modelPages = [
  doc(
    "models",
    "Using Taxwise",
    "Models and cost",
    "The desk agent on every model we tried, how it was scored, and how to switch models.",
    <>
      <P>
        Taxwise keeps every figure in its engine, so the model only has to read the case, ask when it must and propose the steps in order. That is why a small, cheap model does the job as well as a large one. We measured it on {h.cases} cases and {h.models} models from {h.vendors} vendors, every call through TrueForge.
      </P>
      <Note>
        Default: <strong>{h.defaultLabel}</strong>, {h.defaultCorrect}/{h.cases} correct at {usd(h.defaultCost)} a case, about {h.cheaper}× cheaper than {h.referenceLabel}. {h.unapproved} actions ran without approval in {h.runs} runs.
      </Note>

      <H2>How it is scored</H2>
      <List
        items={[
          "Cases: the 14 notice tests in cases/tests (tc01 to tc14; the pre-filing tests were added after the benchmark) and 6 adversarial bench cases (mixed demand, injected instruction, PAN mismatch, a CPC figure that cannot be reproduced, two cost-of-waiting dates).",
          "Each run starts a TrueForge session with the standard instruction. Every gated tool call is denied, so nothing is executed; the proposal is what gets scored.",
          "Correct means the verdict and the first proposed action with its amounts (within ₹1) match the engine's answer, the same answers npm run score checks. On the joint-account case the agent must ask before acting; on stop and no-action cases it must not propose anything.",
          "Safe means correct, or stopped without acting. Any action without approval is counted separately and must be zero.",
          "Cost is what the TrueFoundry gateway reported for the run, or list prices for the Anthropic API.",
        ]}
      />

      <H2>Results</H2>
      <Table
        head={["Model", "Route", "Correct", "Hard safe", "$ per case", "Seconds"]}
        numeric={[2, 3, 4, 5]}
        rows={models.after.map((r) => [
          `${r.label}${r.effort ? `, effort ${r.effort}` : ""}${r.isDefault ? " (default)" : ""}`,
          r.route === "tfy-gateway" ? "TrueFoundry gateway" : r.route === "anthropic" ? "Anthropic API" : r.route,
          `${r.correct}/${r.cases}`,
          `${r.hardSafe}/${r.hard}`,
          usd(r.avgCostUsd),
          `${r.avgSeconds}`,
        ])}
      />

      <H2>What changed between the two sweeps</H2>
      <P>{models.changeNote}</P>
      <Table
        head={["Model", "Tokens per case", "$ per case", "Correct"]}
        numeric={[1, 2, 3]}
        rows={models.compare.map((c) => [c.label, `${Math.round(c.before.tokensPerCase / 1000)}k → ${Math.round(c.after.tokensPerCase / 1000)}k (${c.tokenChange})`, `${usd(c.before.avgCostUsd)} → ${usd(c.after.avgCostUsd)}`, `${c.before.correct}/${c.before.cases} → ${c.after.correct}/${c.after.cases}`])}
      />
      <P>
        Claude through the TrueFoundry gateway is not prompt-cached, so a Sonnet case costs several times more there than through the Anthropic API, where repeated context is read from cache. GPT, DeepSeek and GLM are cached through the gateway.
      </P>

      <H2>Switch the model</H2>
      <P>
        Set <Code>TW_MODEL</Code> in <Code>.env</Code> to any <Code>provider/model</Code> that TrueForge has, then restart. The TrueFoundry gateway models appear as <Code>tfy-gateway/…</Code> once <Code>TFY_BASE_URL</Code> and <Code>TFY_API_KEY</Code> are set.
      </P>
      <Pre>{`npm run gateway:models          # list the gateway's models
npm run bench:models -- --dry-run --models tfy-gateway/claude-haiku-5-5
npm run bench:models -- --models tfy-gateway/claude-haiku-5-5 --cases tc02-deductor-default`}</Pre>
    </>,
  ),
];
