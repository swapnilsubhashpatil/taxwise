const STEPS = [
  { title: "Pick a case", text: "Each card is a taxpayer with a notice. Open one to see what the engine already found." },
  { title: "Run Taxwise", text: "Taxwise reads the documents, checks every figure and decides what to do. About 30 seconds." },
  { title: "Approve or deny each action", text: "Nothing happens on the portal until you approve it. You get a plain summary at the end." },
];

export function HowItWorks() {
  return (
    <ol aria-label="How it works" className="grid overflow-hidden rounded-card border border-line md:grid-cols-3">
      {STEPS.map((s, i) => (
        <li key={s.title} className="flex gap-4 border-line p-6 max-md:border-b max-md:last:border-b-0 md:border-r md:last:border-r-0">
          <span className="figure flex size-7 shrink-0 items-center justify-center rounded-button bg-frame text-sm text-text">{i + 1}</span>
          <span>
            <span className="block text-base text-text">{s.title}</span>
            <span className="mt-1 block text-sm text-hushed">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
