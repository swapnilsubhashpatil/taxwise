import { TRUEFORGE_URL } from "../data";
import { Anchor } from "./Button";
import { Container } from "./Layout";
import { Wordmark } from "./Wordmark";

const COLUMNS = [
  {
    head: "Taxwise",
    links: [
      { to: "/#story", label: "How it works" },
      { to: "/#approvals", label: "Approvals" },
      { to: "/#results", label: "Results" },
      { to: "/#notices", label: "Common notices" },
    ],
  },
  {
    head: "Start here",
    links: [
      { to: "/docs", label: "What is Taxwise" },
      { to: "/docs/getting-started", label: "Getting started" },
      { to: "/docs/reading-your-notice", label: "Reading your notice" },
      { to: "/docs/sample-cases", label: "Sample cases" },
    ],
  },
  {
    head: "Reference",
    links: [
      { to: "/docs/how-it-works", label: "Architecture" },
      { to: "/docs/tax-rules", label: "Tax rules covered" },
      { to: "/docs/benchmarks", label: "Benchmarks" },
      { to: "/docs/glossary", label: "Glossary" },
    ],
  },
  {
    head: "Built on",
    links: [
      { to: TRUEFORGE_URL, label: "TrueForge" },
      { to: "/docs/approvals", label: "Approvals and safety" },
      { to: "/docs/faq", label: "FAQ and disclaimer" },
    ],
  },
];

export function Footer() {
  return (
    <footer data-nav-theme="dark" className="bg-dark pt-24 pb-16 text-white lg:pt-32">
      <Container>
        <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4 lg:grid-cols-6">
          <div className="col-span-2 md:col-span-4 lg:col-span-2">
            <Wordmark dark />
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.head} aria-label={column.head}>
              <p className="text-sm text-white">{column.head}</p>
              <ul className="mt-2">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Anchor to={link.to} className="inline-flex min-h-[26px] items-center text-sm text-white/60 transition-colors duration-300 ease-standard hover:text-white">
                      {link.label}
                    </Anchor>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-24 border-t border-white/15 pt-12 text-[13px] leading-[19px] text-white/60">
          <p className="max-w-[640px]">
            Independent project, not affiliated with the Income Tax Department or any government body. Every case is synthetic data, and actions run on a mock
            portal, so nothing real is filed or paid. Not tax advice: a chartered accountant should sign off on disputed points of law.
          </p>
          <p className="mt-4">Benchmarks measured on 15 Dec 2026 with synthetic cases.</p>
        </div>
      </Container>
    </footer>
  );
}
