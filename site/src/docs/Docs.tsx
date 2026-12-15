import { useState } from "react";
import { Container } from "../components/Layout";
import { Page } from "../components/Page";
import { Icon, type IconName } from "../icons";
import { Link } from "../router";
import { pages } from "./pages";

const groups = [...new Set(pages.map((page) => page.group))];
const GROUP_ICON: Record<string, IconName> = { "Start here": "play", "Tax guide": "book", "Using Taxwise": "check" };
const href = (slug: string) => (slug ? `/docs/${slug}` : "/docs");

function Sidebar({ current, onPick }: { current: string; onPick?: () => void }) {
  return (
    <nav aria-label="Documentation">
      {groups.map((group) => (
        <div key={group} className="border-line not-first:mt-6 not-first:border-t not-first:pt-6">
          <p className="flex items-center gap-2 px-3 text-[12px] font-medium tracking-[0.01em] text-ink">
            <Icon name={GROUP_ICON[group] ?? "arrow"} size={13} className="text-accent" />
            {group}
          </p>
          <ul className="mt-2.5 space-y-0.5">
            {pages
              .filter((page) => page.group === group)
              .map((page) => {
                const active = page.slug === current;
                return (
                  <li key={page.slug}>
                    <Link
                      to={href(page.slug)}
                      onClick={onPick}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-11 w-full items-center rounded-[8px] px-3 text-sm transition-colors duration-200 ease-standard lg:min-h-9 ${active ? "bg-frame font-medium text-ink" : "text-hushed hover:bg-frame/60 hover:text-ink"}`}
                    >
                      {page.title}
                    </Link>
                  </li>
                );
              })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Pager({ index }: { index: number }) {
  const prev = pages[index - 1];
  const next = pages[index + 1];
  return (
    <nav aria-label="Pager" className="mt-16 grid gap-3 sm:grid-cols-2 lg:mt-24">
      {prev ? (
        <Link to={href(prev.slug)} className="rounded-xl border border-line px-5 py-4 transition-colors duration-300 hover:bg-frame">
          <span className="text-xs text-hushed">Previous</span>
          <span className="mt-1 block text-ink">{prev.title}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={href(next.slug)} className="group rounded-xl border border-line px-5 py-4 text-right transition-colors duration-300 hover:bg-frame">
          <span className="text-xs text-hushed">Next</span>
          <span className="mt-1 flex items-center justify-end gap-2 text-ink">
            {next.title}
            <Icon name="arrow" size={14} className="arrow-slide" />
          </span>
        </Link>
      )}
    </nav>
  );
}

export function Docs({ path }: { path: string }) {
  const slug = path.replace(/^\/docs\/?/, "").replace(/\/$/, "");
  const found = pages.findIndex((page) => page.slug === slug);
  const index = Math.max(0, found);
  const page = pages[index];
  const [menu, setMenu] = useState(false);

  return (
    <Page title={`${page.title} | Taxwise docs`}>
      <Container className="pt-[62px]">
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMenu(!menu)}
            aria-expanded={menu}
            aria-controls="docs-menu"
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-md bg-frame px-4 text-sm text-ink"
          >
            <Icon name={menu ? "close" : "menu"} size={14} />
            Docs pages
          </button>
          {menu && (
            <div id="docs-menu" className="mt-4 border-b border-line pb-8">
              <Sidebar current={page.slug} onPick={() => setMenu(false)} />
            </div>
          )}
        </div>
        <div className="flex gap-16">
          <aside className="sticky top-[62px] hidden h-[calc(100dvh-62px)] w-60 shrink-0 overflow-x-hidden overflow-y-auto overscroll-contain pt-12 pb-12 [scrollbar-width:none] lg:block [&::-webkit-scrollbar]:hidden">
            <Sidebar current={page.slug} />
          </aside>
          <article className="min-w-0 max-w-[720px] flex-1 pt-12 lg:pt-16">
            {found < 0 && slug && <p className="mb-8 rounded-xl bg-accent-soft px-5 py-4 text-sm text-ink">No page called “{slug}”. Showing the first page instead.</p>}
            <p className="text-hushed">{page.group}</p>
            <h1 className="headline-l mt-6 text-ink">{page.title}</h1>
            <p className="body-xl mt-6 text-hushed">{page.description}</p>
            <div className="mt-12 border-t border-line pt-12 lg:mt-16 lg:pt-16">{page.body}</div>
            <Pager index={index} />
          </article>
        </div>
      </Container>
    </Page>
  );
}
